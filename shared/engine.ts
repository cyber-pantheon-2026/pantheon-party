import {
  findNextStepToward,
  findShortestPathDistance,
  getBoardForMap,
  getTileById,
} from './data/board';
import {
  ACTION_CARD_IDS,
  CARD_LIST,
  COMBAT_ATK_CARD_IDS,
  COMBAT_DEF_CARD_IDS,
  getCardDef,
} from './data/cards';
import { CHARACTER_LIST, getCharacterDef } from './data/characters';
import { FORTUNE_EVENT_PAIRS, FORTUNE_TAROT_DECK, ROULETTE_SLICES } from './data/roulette';
import { nextInt, normalizeSeed, pickOne, rollDie, shuffle } from './rng';
import type {
  ActiveCombat,
  CardId,
  CharacterId,
  ClientAction,
  CombatRollBreakdown,
  CutInEvent,
  FortuneChoiceOption,
  GameState,
  LocalizedText,
  LogEntry,
  MapId,
  MatchSettings,
  MiniGameKind,
  MobEntity,
  PendingMiniGameState,
  PlayerState,
  RouletteOutcomeId,
  RpsChoice,
  SkinId,
} from './types';
import type { FortuneTarotDef } from './data/roulette';

export const LEVEL_UP_COSTS = [0, 15, 30, 50] as const;
export const MAX_HAND_SIZE = 5;

const ALL_CARD_IDS: CardId[] = CARD_LIST.map((c) => c.id);
const RARE_GIFT_CARD_IDS: CardId[] = [
  'star_warp',
  'precision_dice',
  'dash_double',
  'atk_boost_3',
  'def_boost_3',
  'coin_heist',
  'smoke_escape',
  'draw_feast',
];
const MAX_LOG_ENTRIES = 300;
const BOSS_DEFEAT_MARKER_EN = 'defeated Leather-Jacket Jensen';

export interface InitialPlayerConfig {
  id: string;
  name: string;
  characterId: CharacterId;
  skinId?: SkinId;
  isAi: boolean;
  connected?: boolean;
}

export interface InitialGameConfig {
  seed?: number;
  roomCode?: string;
  maxTurns?: number;
  mapId?: MapId;
  settings?: Partial<MatchSettings>;
  players: InitialPlayerConfig[];
}

export const DEFAULT_MATCH_SETTINGS: MatchSettings = {
  mapId: 'starlight-temple',
  bossEnabled: true,
  levelUpCostMultiplier: 1,
};

function cloneState(state: GameState): GameState {
  return JSON.parse(JSON.stringify(state)) as GameState;
}

export function getMaxHandSize(player: PlayerState): number {
  return player.characterId === 'gemini' ? 6 : MAX_HAND_SIZE;
}

export function getLevelUpCost(player: PlayerState, multiplier = 1): number {
  const nextLevel = player.level + 1;
  if (nextLevel >= LEVEL_UP_COSTS.length) return 0;
  const scaled = Math.max(1, Math.round(LEVEL_UP_COSTS[nextLevel] * multiplier));
  if (player.levelUpDiscountPct > 0) {
    return Math.max(1, Math.round(scaled * (1 - player.levelUpDiscountPct / 100)));
  }
  return scaled;
}

function getShopPrice(player: PlayerState, cardId: CardId): number {
  const base = getCardDef(cardId).cost;
  if (player.characterId === 'deepseek') {
    return Math.max(1, Math.round(base * 0.7));
  }
  return base;
}

function getPlayer(state: GameState, playerId: string): PlayerState | undefined {
  return state.players.find((p) => p.id === playerId);
}

function getMob(state: GameState, mobId: string): MobEntity | undefined {
  return state.mobs.find((m) => m.id === mobId);
}

function getActivePlayer(state: GameState): PlayerState {
  return state.players[state.activePlayerIndex];
}

function getLiveRivals(state: GameState, playerId: string): PlayerState[] {
  return state.players.filter((p) => p.id !== playerId && !p.isKo);
}

function emitCutIn(
  state: GameState,
  kind: CutInEvent['kind'],
  actorId: string,
  headline: LocalizedText,
  subline: LocalizedText,
  accentColor: string,
  targetId?: string
): void {
  const seq = (state.lastCutIn?.seq ?? 0) + 1;
  state.lastCutIn = {
    seq,
    kind,
    actorId,
    targetId,
    headline,
    subline,
    accentColor,
  };
}

function pushLog(
  state: GameState,
  tone: LogEntry['tone'],
  text: LocalizedText
): void {
  const nextId = state.log.length > 0 ? state.log[state.log.length - 1].id + 1 : 1;
  state.log.push({
    id: nextId,
    turn: state.turn,
    timestamp: state.turn * 10000 + state.actionSeq * 10 + state.log.length,
    tone,
    text,
  });
  if (state.log.length > MAX_LOG_ENTRIES) {
    // Preserve boss defeat history entries even if log grows long
    const trimmed: LogEntry[] = [];
    const bossLogs = state.log.filter((e) => e.tone === 'boss');
    const tail = state.log.slice(-240);
    const seen = new Set<number>();
    for (const b of bossLogs) {
      if (!seen.has(b.id)) {
        seen.add(b.id);
        trimmed.push(b);
      }
    }
    for (const entry of tail) {
      if (!seen.has(entry.id)) {
        seen.add(entry.id);
        trimmed.push(entry);
      }
    }
    trimmed.sort((a, b) => a.id - b.id);
    state.log = trimmed;
  }
}

function drawCards(state: GameState, player: PlayerState, count: number): CardId[] {
  const cap = getMaxHandSize(player);
  const drawn: CardId[] = [];
  for (let i = 0; i < count; i++) {
    if (player.hand.length >= cap) break;
    const cardId = pickOne(state, ALL_CARD_IDS);
    player.hand.push(cardId);
    drawn.push(cardId);
  }
  return drawn;
}

function removeCardFromHand(player: PlayerState, cardId: CardId): boolean {
  const idx = player.hand.indexOf(cardId);
  if (idx === -1) return false;
  player.hand.splice(idx, 1);
  return true;
}

function discardRandomCard(state: GameState, target: PlayerState): CardId | null {
  if (target.hand.length === 0) return null;
  const idx = nextInt(state, 0, target.hand.length - 1);
  const [removed] = target.hand.splice(idx, 1);
  return removed;
}

function applyDamageToPlayer(
  victim: PlayerState,
  rawDamage: number,
  killerPlayer?: PlayerState
): { hpDamage: number; ko: boolean; coinsTransferred: number } {
  const dmg = Math.max(0, rawDamage);
  const absorbed = Math.min(victim.shield, dmg);
  victim.shield -= absorbed;
  const hpDamage = dmg - absorbed;
  victim.hp = Math.max(0, victim.hp - hpDamage);

  if (victim.hp === 0 && !victim.isKo) {
    victim.isKo = true;
    victim.koRecoveryTarget = 4;
    victim.koTurnsSpent = 0;
    victim.stats.koCount += 1;

    const baseDrop = Math.floor(victim.coins * 0.5);
    if (killerPlayer) {
      const totalSteal = Math.min(victim.coins, baseDrop + killerPlayer.bonusWinSteal);
      victim.coins -= totalSteal;
      killerPlayer.coins += totalSteal;
      killerPlayer.stats.coinsEarned += totalSteal;
      return { hpDamage, ko: true, coinsTransferred: totalSteal };
    }
    victim.coins -= baseDrop;
    return { hpDamage, ko: true, coinsTransferred: baseDrop };
  }

  return { hpDamage, ko: false, coinsTransferred: 0 };
}

function applyGrokNat6Bonus(
  grokPlayer: PlayerState,
  opponentPlayer?: PlayerState
): number {
  if (opponentPlayer) {
    const stolen = Math.min(4, opponentPlayer.coins);
    opponentPlayer.coins -= stolen;
    grokPlayer.coins += stolen;
    grokPlayer.stats.coinsEarned += stolen;
    return stolen;
  }
  grokPlayer.coins += 4;
  grokPlayer.stats.coinsEarned += 4;
  return 4;
}

function computeRankings(players: PlayerState[]): string[] {
  return [...players]
    .sort((a, b) => {
      if (b.level !== a.level) return b.level - a.level;
      if (b.coins !== a.coins) return b.coins - a.coins;
      if (b.stats.duelsWon !== a.stats.duelsWon) {
        return b.stats.duelsWon - a.stats.duelsWon;
      }
      return a.seatIndex - b.seatIndex;
    })
    .map((p) => p.id);
}

function finishGame(state: GameState, explicitWinnerId?: string): void {
  const rankings = computeRankings(state.players);
  if (explicitWinnerId) {
    const idx = rankings.indexOf(explicitWinnerId);
    if (idx > 0) {
      rankings.splice(idx, 1);
      rankings.unshift(explicitWinnerId);
    }
  }
  state.rankings = rankings;
  state.winnerId = rankings[0] ?? null;
  state.phase = 'game_over';
  state.stepsRemaining = 0;
  state.pendingBranch = null;
  state.pendingLevelUp = null;
  state.pendingDuel = null;
  state.pendingShop = null;
  state.pendingTarget = null;
  state.pendingRoulette = null;
  state.pendingFortune = null;
  state.pendingGiftBox = null;
  state.pendingMiniGame = null;
  state.statusBanner = null;
  state.activeCombat = null;

  const winner = state.winnerId ? getPlayer(state, state.winnerId) : undefined;
  if (winner) {
    pushLog(state, 'win', {
      'zh-TW': `🏆 ${winner.name} 榮登星穹冠軍（Lv.${winner.level} / ${winner.coins} 星幣）！`,
      en: `🏆 ${winner.name} wins Pantheon Party (Lv.${winner.level} / ${winner.coins} coins)!`,
      ja: `🏆 ${winner.name} が星穹チャンピオンに輝きました（Lv.${winner.level} / ${winner.coins} コイン）！`,
    });
  }
}

export function createInitialGameState(config: InitialGameConfig): GameState {
  const seed = normalizeSeed(config.seed);
  const mapId: MapId = config.settings?.mapId ?? config.mapId ?? DEFAULT_MATCH_SETTINGS.mapId;
  const settings: MatchSettings = {
    mapId,
    bossEnabled: config.settings?.bossEnabled ?? DEFAULT_MATCH_SETTINGS.bossEnabled,
    levelUpCostMultiplier:
      config.settings?.levelUpCostMultiplier ?? DEFAULT_MATCH_SETTINGS.levelUpCostMultiplier,
  };
  const state: GameState = {
    seed,
    rngState: seed,
    roomCode: config.roomCode ?? 'SOLO',
    mapId,
    settings,
    turn: 1,
    maxTurns: config.maxTurns ?? 30,
    activePlayerIndex: 0,
    phase: 'turn_start',
    players: [],
    mobs: [],
    traps: [],
    stepsRemaining: 0,
    lastMovePath: [],
    lastDiceRoll: null,
    pendingBranch: null,
    pendingLevelUp: null,
    pendingDuel: null,
    pendingShop: null,
    pendingTarget: null,
    pendingRoulette: null,
    pendingFortune: null,
    pendingGiftBox: null,
    pendingMiniGame: null,
    lastCutIn: null,
    statusBanner: null,
    activeCombat: null,
    bossSpawned: false,
    winnerId: null,
    rankings: [],
    log: [],
    actionSeq: 0,
  };

  const basePlayers = config.players.slice(0, 4);
  const usedChars = new Set<CharacterId>(basePlayers.map((p) => p.characterId));
  const remainingChars = CHARACTER_LIST.map((c) => c.id).filter(
    (id) => !usedChars.has(id)
  );

  const fullConfigs: InitialPlayerConfig[] = [...basePlayers];
  let aiCounter = 1;
  while (fullConfigs.length < 4) {
    const charId =
      remainingChars.shift() ??
      CHARACTER_LIST[(fullConfigs.length + aiCounter) % CHARACTER_LIST.length].id;
    const charDef = getCharacterDef(charId);
    fullConfigs.push({
      id: `ai-${fullConfigs.length + 1}`,
      name: `${charDef.name['zh-TW']} (AI)`,
      characterId: charId,
      isAi: true,
      connected: true,
    });
    aiCounter += 1;
  }

  const board = getBoardForMap(state.mapId);
  state.players = fullConfigs.map((cfg, seatIndex) => {
    const charDef = getCharacterDef(cfg.characterId);
    const homeTileId = board.homeTileIds[seatIndex % board.homeTileIds.length];
    const player: PlayerState = {
      id: cfg.id,
      seatIndex,
      name: cfg.name,
      characterId: cfg.characterId,
      skinId: cfg.skinId ?? 'default',
      isAi: cfg.isAi,
      connected: cfg.connected ?? true,
      tileId: homeTileId,
      hp: charDef.maxHp,
      maxHp: charDef.maxHp,
      shield: 0,
      coins: 8,
      level: 0,
      hand: [],
      skillCooldownLeft: 0,
      isKo: false,
      koRecoveryTarget: 4,
      koTurnsSpent: 0,
      extraRollDice: 0,
      fixedMoveValue: null,
      movePenalty: 0,
      tempAtkBonus: 0,
      bonusWinSteal: 0,
      levelUpDiscountPct: 0,
      hasUsedSkillThisTurn: false,
      hasPlayedActionCardThisTurn: false,
      extraTurnQueued: false,
      stats: {
        duelsWon: 0,
        koCount: 0,
        coinsEarned: 8,
        bossHits: 0,
        cardsPlayed: 0,
        trapsTriggered: 0,
      },
    };
    drawCards(state, player, 3);
    return player;
  });

  pushLog(state, 'info', {
    'zh-TW': '✨ 歡迎來到《Pantheon Party》！率先升至 Lv.3 即可奪冠！',
    en: '✨ Welcome to Pantheon Party! First to reach Lv.3 claims victory!',
    ja: '✨ 《Pantheon Party》へようこそ！最初にLv.3到達で優勝！',
  });

  return state;
}

export function getActorPlayerIdForPhase(state: GameState): string | null {
  if (state.phase === 'game_over') return null;

  if (state.phase === 'roulette' && state.pendingRoulette) {
    return state.pendingRoulette.playerId;
  }
  if (state.phase === 'fortune' && state.pendingFortune) {
    return state.pendingFortune.playerId;
  }
  if (state.phase === 'gift_box' && state.pendingGiftBox) {
    return state.pendingGiftBox.playerId;
  }
  if (state.phase === 'minigame' && state.pendingMiniGame) {
    return state.pendingMiniGame.playerId;
  }

  if (state.phase === 'combat' && state.activeCombat) {
    const combat = state.activeCombat;
    if (combat.step === 'attacker_card') {
      return combat.attackerIsMob ? null : combat.attackerId;
    }
    if (combat.step === 'defender_choice') {
      return combat.defenderIsMob ? null : combat.defenderId;
    }
    // step === 'resolved': prefer human participant so they can inspect & click Continue
    const atkPlayer = combat.attackerIsMob
      ? undefined
      : getPlayer(state, combat.attackerId);
    const defPlayer = combat.defenderIsMob
      ? undefined
      : getPlayer(state, combat.defenderId);
    if (atkPlayer && !atkPlayer.isAi) return atkPlayer.id;
    if (defPlayer && !defPlayer.isAi) return defPlayer.id;
    if (atkPlayer) return atkPlayer.id;
    if (defPlayer) return defPlayer.id;
  }

  return state.players[state.activePlayerIndex]?.id ?? null;
}

export function getPlayableActionCards(
  state: GameState,
  playerId: string
): CardId[] {
  if (state.phase !== 'turn_start') return [];
  const active = getActivePlayer(state);
  if (!active || active.id !== playerId || active.isKo) return [];
  if (active.hasPlayedActionCardThisTurn) return [];

  const liveRivals = getLiveRivals(state, playerId);
  const playable: CardId[] = [];
  const seen = new Set<CardId>();

  for (const cardId of active.hand) {
    if (seen.has(cardId)) continue;
    if (!ACTION_CARD_IDS.includes(cardId)) continue;
    const def = getCardDef(cardId);
    if (def.targetMode === 'rival' && liveRivals.length === 0) continue;
    seen.add(cardId);
    playable.push(cardId);
  }
  return playable;
}

export function getPlayableCombatCards(
  state: GameState,
  playerId: string,
  role: 'attacker' | 'defender'
): CardId[] {
  if (state.phase !== 'combat' || !state.activeCombat) return [];
  const player = getPlayer(state, playerId);
  if (!player) return [];

  const allowed = role === 'attacker' ? COMBAT_ATK_CARD_IDS : COMBAT_DEF_CARD_IDS;
  const seen = new Set<CardId>();
  const playable: CardId[] = [];
  for (const cardId of player.hand) {
    if (seen.has(cardId)) continue;
    if (!allowed.includes(cardId)) continue;
    seen.add(cardId);
    playable.push(cardId);
  }
  return playable;
}

function createMob(
  state: GameState,
  kind: 'slime_bug' | 'rogue_drone' | 'boss_jensen',
  tileId: number,
  bonusMaxHp = 0
): MobEntity {
  state.actionSeq += 1;
  if (kind === 'boss_jensen') {
    const maxHp = 14 + bonusMaxHp;
    return {
      id: `mob-boss-${state.turn}-${state.actionSeq}`,
      kind: 'boss_jensen',
      isBoss: true,
      name: {
        'zh-TW': '黑皮衣老黃',
        en: 'Leather-Jacket Jensen',
        ja: '革ジャン黄CEO',
      },
      sprite: './sprites/jensen_huang.webp',
      tileId,
      hp: maxHp,
      maxHp,
      atk: 3,
      def: 1,
      eva: 0,
      rewardCoins: 28,
      rewardCards: 2,
    };
  }
  if (kind === 'rogue_drone') {
    return {
      id: `mob-drone-${state.turn}-${state.actionSeq}`,
      kind: 'rogue_drone',
      isBoss: false,
      name: {
        'zh-TW': '算力暴走機',
        en: 'Rogue Compute Bot',
        ja: '算力暴走機',
      },
      sprite: './sprites/sam_altman.webp',
      tileId,
      hp: 7,
      maxHp: 7,
      atk: 2,
      def: 1,
      eva: 0,
      rewardCoins: 14,
      rewardCards: 1,
    };
  }
  return {
    id: `mob-bug-${state.turn}-${state.actionSeq}`,
    kind: 'slime_bug',
    isBoss: false,
    name: {
      'zh-TW': '巨型蟲蟲',
      en: 'Giant Bug',
      ja: '巨大バグ',
    },
    sprite: './sprites/giant_cockroach.webp',
    tileId,
    hp: 6,
    maxHp: 6,
    atk: 1,
    def: 0,
    eva: 1,
    rewardCoins: 12,
    rewardCards: 1,
  };
}

function startPlayerCombat(
  state: GameState,
  attacker: PlayerState,
  defenderId: string,
  defenderIsMob: boolean
): void {
  state.actionSeq += 1;
  state.phase = 'combat';
  state.pendingBranch = null;
  state.pendingLevelUp = null;
  state.pendingDuel = null;
  state.pendingShop = null;
  state.pendingTarget = null;
  state.pendingRoulette = null;
  state.pendingFortune = null;
  state.pendingGiftBox = null;
  state.activeCombat = {
    id: `combat-${state.turn}-${state.actionSeq}`,
    attackerId: attacker.id,
    defenderId,
    attackerIsMob: false,
    defenderIsMob,
    tileId: attacker.tileId,
    step: 'attacker_card',
    damageToDefender: 0,
    damageToAttacker: 0,
    coinsTransferred: 0,
    cardsRewarded: 0,
    summary: { 'zh-TW': '', en: '', ja: '' },
  };

  if (defenderIsMob) {
    const mob = getMob(state, defenderId);
    if (mob?.isBoss) {
      emitCutIn(
        state,
        'boss',
        mob.id,
        {
          'zh-TW': 'BOSS 激戰！',
          en: 'BOSS CLASH!',
          ja: 'ボス激突！',
        },
        {
          'zh-TW': `${attacker.name} 迎戰黑皮衣老黃！`,
          en: `${attacker.name} challenges Leather-Jacket Jensen!`,
          ja: `${attacker.name} が革ジャン黄CEOに挑む！`,
        },
        '#22c55e',
        attacker.id
      );
    }
  } else {
    const defender = getPlayer(state, defenderId);
    const atkChar = getCharacterDef(attacker.characterId);
    emitCutIn(
      state,
      'duel',
      attacker.id,
      {
        'zh-TW': '星穹決鬥！',
        en: 'FIGHT!',
        ja: '決闘開始！',
      },
      {
        'zh-TW': `${attacker.name} VS ${defender?.name ?? '對手'}`,
        en: `${attacker.name} VS ${defender?.name ?? 'Rival'}`,
        ja: `${attacker.name} VS ${defender?.name ?? 'ライバル'}`,
      },
      atkChar.accentColor,
      defenderId
    );
  }
}

function startBossAmbushCombat(
  state: GameState,
  boss: MobEntity,
  victim: PlayerState
): void {
  state.actionSeq += 1;
  const baseDice = rollDie(state, 6);
  const total = Math.max(1, baseDice + boss.atk);
  const attackRoll: CombatRollBreakdown = {
    baseDice,
    statBonus: boss.atk,
    cardBonus: 0,
    skillBonus: 0,
    total,
    naturalSix: baseDice === 6,
  };
  state.lastDiceRoll = {
    seq: state.actionSeq,
    rollerId: boss.id,
    purpose: 'combat_atk',
    dice: [baseDice],
    total,
  };
  state.phase = 'combat';
  state.pendingBranch = null;
  state.pendingLevelUp = null;
  state.pendingDuel = null;
  state.pendingShop = null;
  state.pendingTarget = null;
  state.pendingRoulette = null;
  state.pendingFortune = null;
  state.pendingGiftBox = null;
  state.activeCombat = {
    id: `combat-boss-${state.turn}-${state.actionSeq}`,
    attackerId: boss.id,
    defenderId: victim.id,
    attackerIsMob: true,
    defenderIsMob: false,
    tileId: boss.tileId,
    step: 'defender_choice',
    attackRoll,
    damageToDefender: 0,
    damageToAttacker: 0,
    coinsTransferred: 0,
    cardsRewarded: 0,
    summary: { 'zh-TW': '', en: '', ja: '' },
  };
  emitCutIn(
    state,
    'boss',
    boss.id,
    {
      'zh-TW': '老黃突襲！',
      en: 'BOSS AMBUSH!',
      ja: 'ボス強襲！',
    },
    {
      'zh-TW': `黑皮衣老黃鎖定 ${victim.name}（攻擊骰 ${total}）！`,
      en: `Leather-Jacket Jensen ambushes ${victim.name} (ATK ${total})!`,
      ja: `革ジャン黄CEOが ${victim.name} を強襲（攻撃 ${total}）！`,
    },
    '#22c55e',
    victim.id
  );
  pushLog(state, 'boss', {
    'zh-TW': `🔥 ${boss.name['zh-TW']} 追上了 ${victim.name}，發起 BOSS 突襲（攻擊骰 ${total}）！`,
    en: `🔥 ${boss.name.en} caught ${victim.name} in a Boss Ambush (ATK roll ${total})!`,
    ja: `🔥 ${boss.name.ja} が ${victim.name} に追いつきボス強襲（攻撃 ${total}）！`,
  });
}

function pickRichestLivePlayer(
  state: GameState,
  fromTileId: number
): PlayerState | undefined {
  const alive = state.players.filter((p) => !p.isKo);
  if (alive.length === 0) return undefined;
  return [...alive].sort((a, b) => {
    if (b.coins !== a.coins) return b.coins - a.coins;
    if (b.level !== a.level) return b.level - a.level;
    return (
      findShortestPathDistance(fromTileId, a.tileId, state.mapId) -
      findShortestPathDistance(fromTileId, b.tileId, state.mapId)
    );
  })[0];
}

function processRoundEndWorldEvents(state: GameState): boolean {
  const board = getBoardForMap(state.mapId);
  // 1. Spawn wandering normal mobs at Turn 6+ (max 2)
  const normalMobs = state.mobs.filter((m) => !m.isBoss);
  if (state.turn >= 6 && normalMobs.length < 2) {
    const occupied = new Set<number>([
      ...state.players.map((p) => p.tileId),
      ...state.mobs.map((m) => m.tileId),
    ]);
    const candidates = board.tiles.filter(
      (t) => t.type !== 'home' && !occupied.has(t.id)
    );
    const fallback = board.tiles.filter((t) => t.type !== 'home');
    const spawnTile = pickOne(
      state,
      candidates.length > 0 ? candidates : fallback
    );
    const kind = pickOne(state, ['slime_bug', 'rogue_drone'] as const);
    const mob = createMob(state, kind, spawnTile.id);
    state.mobs.push(mob);
    pushLog(state, 'event', {
      'zh-TW': `👾 遊蕩野怪【${mob.name['zh-TW']}】出沒於第 #${mob.tileId} 格！`,
      en: `👾 Wandering mob [${mob.name.en}] appeared on tile #${mob.tileId}!`,
      ja: `👾 徘徊モンスター【${mob.name.ja}】がマス#${mob.tileId}に出現！`,
    });
  }

  // 2. Move wandering normal mobs 1..2 steps
  for (const mob of state.mobs) {
    if (mob.isBoss) continue;
    const steps = nextInt(state, 1, 2);
    for (let s = 0; s < steps; s++) {
      const tile = getTileById(mob.tileId, state.mapId);
      mob.tileId = tile.next.length > 1 ? pickOne(state, tile.next) : tile.next[0];
    }
  }

  // 3. Spawn or Respawn Boss Jensen at Turn 10+ (only when bossEnabled is true)
  let boss = state.mobs.find((m) => m.isBoss);
  if (!boss && state.settings.bossEnabled) {
    if (!state.bossSpawned && state.turn >= 10) {
      const spawnTileId =
        board.bossSpawnTileIds.find((id) => !state.players.some((p) => p.tileId === id)) ??
        board.bossSpawnTileIds[0];
      boss = createMob(state, 'boss_jensen', spawnTileId, 0);
      const target = pickRichestLivePlayer(state, boss.tileId);
      boss.targetPlayerId = target?.id;
      state.mobs.push(boss);
      state.bossSpawned = true;
      emitCutIn(
        state,
        'boss',
        boss.id,
        {
          'zh-TW': '老黃來襲！',
          en: 'BOSS ALERT!',
          ja: 'ボス降臨！',
        },
        {
          'zh-TW': `黑皮衣老黃降臨中央天橋廣場（HP ${boss.maxHp}）！`,
          en: `Leather-Jacket Jensen descends onto the Sky-Plaza (HP ${boss.maxHp})!`,
          ja: `革ジャン黄CEOが中央スカイ広場に降臨（HP ${boss.maxHp}）！`,
        },
        '#22c55e',
        target?.id
      );
      pushLog(state, 'boss', {
        'zh-TW': `🚨 BOSS 降臨！黑皮衣老黃現身中央星光廣場（HP ${boss.maxHp}），鎖定最富有玩家！`,
        en: `🚨 BOSS ALERT! Leather-Jacket Jensen enters the board (HP ${boss.maxHp}), hunting the richest player!`,
        ja: `🚨 ボス降臨！革ジャン黄CEOが中央に出現（HP ${boss.maxHp}）、最富裕プレイヤーを追跡！`,
      });
    } else if (state.bossSpawned) {
      const defeats = state.log.filter(
        (e) => e.tone === 'boss' && e.text.en.includes(BOSS_DEFEAT_MARKER_EN)
      );
      if (defeats.length > 0) {
        const lastDefeatTurn = defeats[defeats.length - 1].turn;
        if (state.turn >= lastDefeatTurn + 5) {
          const spawnTileId =
            board.bossSpawnTileIds.find((id) => !state.players.some((p) => p.tileId === id)) ??
            board.bossSpawnTileIds[0];
          boss = createMob(state, 'boss_jensen', spawnTileId, defeats.length * 2);
          const target = pickRichestLivePlayer(state, boss.tileId);
          boss.targetPlayerId = target?.id;
          state.mobs.push(boss);
          emitCutIn(
            state,
            'boss',
            boss.id,
            {
              'zh-TW': '老黃強化重生！',
              en: 'BOSS RESPAWN!',
              ja: 'ボス強化復活！',
            },
            {
              'zh-TW': `黑皮衣老黃攜更強算力回歸（HP ${boss.maxHp}）！`,
              en: `Leather-Jacket Jensen returns stronger (HP ${boss.maxHp})!`,
              ja: `革ジャン黄CEOがさらに強化されて復活（HP ${boss.maxHp}）！`,
            },
            '#22c55e',
            target?.id
          );
          pushLog(state, 'boss', {
            'zh-TW': `🚨 黑皮衣老黃攜更強算力重生（HP ${boss.maxHp}）！`,
            en: `🚨 Leather-Jacket Jensen respawned stronger than ever (HP ${boss.maxHp})!`,
            ja: `🚨 革ジャン黄CEOが強化されて復活（HP ${boss.maxHp}）！`,
          });
        }
      }
    }
  }

  // 4. Boss Jensen chases richest live player 2 tiles along BFS shortest path
  if (boss) {
    const target = pickRichestLivePlayer(state, boss.tileId);
    if (target) {
      boss.targetPlayerId = target.id;
      for (let step = 0; step < 2; step++) {
        if (boss.tileId === target.tileId) break;
        boss.tileId = findNextStepToward(boss.tileId, target.tileId, state.mapId);
        if (boss.tileId === target.tileId) break;
      }
      const victim =
        boss.tileId === target.tileId
          ? target
          : state.players.find((p) => !p.isKo && p.tileId === boss!.tileId);
      if (victim) {
        startBossAmbushCombat(state, boss, victim);
        return true;
      }
    }
  }

  return false;
}

function advanceToNextTurn(state: GameState): void {
  if (state.phase === 'game_over') return;

  state.stepsRemaining = 0;
  state.lastMovePath = [];
  state.pendingBranch = null;
  state.pendingLevelUp = null;
  state.pendingDuel = null;
  state.pendingShop = null;
  state.pendingTarget = null;
  state.pendingRoulette = null;
  state.pendingFortune = null;
  state.pendingGiftBox = null;
  state.pendingMiniGame = null;
  state.statusBanner = null;
  state.activeCombat = null;

  // Check if active player earned a bonus turn (e.g., Fortune Roulette extra_roll)
  const currentPlayer = getActivePlayer(state);
  if (currentPlayer && currentPlayer.extraTurnQueued && !currentPlayer.isKo) {
    currentPlayer.extraTurnQueued = false;
    currentPlayer.hasUsedSkillThisTurn = false;
    currentPlayer.hasPlayedActionCardThisTurn = false;
    currentPlayer.tempAtkBonus = 0;
    currentPlayer.bonusWinSteal = 0;
    currentPlayer.extraRollDice = 0;
    currentPlayer.fixedMoveValue = null;
    state.phase = 'turn_start';
    state.statusBanner = {
      'zh-TW': `🎲 【${currentPlayer.name}】命運恩賜：再獲得一個額外回合！`,
      en: `🎲 【${currentPlayer.name}】Bonus Turn Activated!`,
      ja: `🎲 【${currentPlayer.name}】追加ターン発動！`,
    };
    pushLog(state, 'event', {
      'zh-TW': `🎲 ${currentPlayer.name} 觸發命運恩賜，連續進行一個額外回合！`,
      en: `🎲 ${currentPlayer.name} takes a Bonus Turn!`,
      ja: `🎲 ${currentPlayer.name} が追加ターンを獲得！`,
    });
    return;
  }

  const nextIndex = (state.activePlayerIndex + 1) % state.players.length;
  const wrappedRound = nextIndex === 0;
  state.activePlayerIndex = nextIndex;

  if (wrappedRound) {
    state.turn += 1;
    if (state.turn > state.maxTurns) {
      finishGame(state);
      return;
    }
  }

  const nextPlayer = getActivePlayer(state);
  nextPlayer.hasUsedSkillThisTurn = false;
  nextPlayer.hasPlayedActionCardThisTurn = false;
  nextPlayer.tempAtkBonus = 0;
  nextPlayer.bonusWinSteal = 0;
  nextPlayer.extraRollDice = 0;
  nextPlayer.fixedMoveValue = null;
  if (nextPlayer.skillCooldownLeft > 0) {
    nextPlayer.skillCooldownLeft -= 1;
  }

  if (wrappedRound) {
    const ambushTriggered = processRoundEndWorldEvents(state);
    if (ambushTriggered) {
      return;
    }
  }

  state.phase = nextPlayer.isKo ? 'recovery_roll' : 'turn_start';
}

function resolveLandingTile(state: GameState, player: PlayerState): void {
  const tile = getTileById(player.tileId, state.mapId);

  switch (tile.type) {
    case 'home': {
      // Passive + Level-Up already offered on entering tile
      advanceToNextTurn(state);
      return;
    }
    case 'coins_plus': {
      const base = nextInt(state, 6, 10);
      const bonus = player.characterId === 'deepseek' ? 3 : 0;
      const total = base + bonus;
      player.coins += total;
      player.stats.coinsEarned += total;
      pushLog(state, 'coin', {
        'zh-TW': `💰 ${player.name} 踩到星幣+格，獲得 +${total} 星幣${bonus > 0 ? '（含低價推論+3）' : ''}！`,
        en: `💰 ${player.name} landed on Coins+ and gained +${total} coins${bonus > 0 ? ' (incl. +3 passive)' : ''}!`,
        ja: `💰 ${player.name} がコイン+マスで +${total} コイン獲得！`,
      });
      advanceToNextTurn(state);
      return;
    }
    case 'coins_minus': {
      const loss = nextInt(state, 5, 8);
      const actual = Math.min(player.coins, loss);
      player.coins -= actual;
      pushLog(state, 'coin', {
        'zh-TW': `💸 ${player.name} 誤觸算力帳單格，損失 -${actual} 星幣！`,
        en: `💸 ${player.name} hit a Compute Bill tile and lost -${actual} coins!`,
        ja: `💸 ${player.name} が課金マスで -${actual} コイン失った！`,
      });
      advanceToNextTurn(state);
      return;
    }
    case 'draw': {
      const drawn = drawCards(state, player, 1);
      const bonus = player.characterId === 'gemini' ? 2 : 0;
      if (bonus > 0) {
        player.coins += bonus;
        player.stats.coinsEarned += bonus;
      }
      pushLog(state, 'info', {
        'zh-TW': `🃏 ${player.name} 抵達抽牌格，抽到 ${drawn.length} 張牌${bonus > 0 ? '並觸發多模態 +2 星幣' : ''}！`,
        en: `🃏 ${player.name} landed on Draw and drew ${drawn.length} card${bonus > 0 ? ' (+2 passive coins)' : ''}!`,
        ja: `🃏 ${player.name} がドローマスで${drawn.length}枚ドロー${bonus > 0 ? '＆+2コイン' : ''}！`,
      });
      advanceToNextTurn(state);
      return;
    }
    case 'event': {
      if (player.characterId === 'deepseek') {
        player.coins += 3;
        player.stats.coinsEarned += 3;
      }
      // 45% chance to trigger an interactive Event Mini-Game (Rock-Paper-Scissors or OOXX)
      const triggerMini = nextInt(state, 0, 99) < 45;
      if (triggerMini) {
        const kind: MiniGameKind = nextInt(state, 0, 1) === 0 ? 'rps' : 'ooxx';
        const opponentPool = CHARACTER_LIST.filter((c) => c.id !== player.characterId);
        const oppDef = pickOne(state, opponentPool);
        const pending: PendingMiniGameState = {
          playerId: player.id,
          tileId: player.tileId,
          kind,
          opponentName: oppDef.name,
          opponentCharacterId: oppDef.id,
          playerRps: null,
          opponentRps: null,
          board: kind === 'ooxx' ? Array(9).fill(null) : undefined,
          outcome: 'pending',
          coinsDelta: 0,
          cardsRewarded: 0,
          summary: null,
        };
        state.pendingMiniGame = pending;
        state.phase = 'minigame';
        state.statusBanner =
          kind === 'rps'
            ? {
                'zh-TW': `✊✌️✋ 【${player.name}】觸發星穹猜拳對決！`,
                en: `✊✌️✋ [${player.name}] Rock-Paper-Scissors Showdown!`,
                ja: `✊✌️✋ 【${player.name}】じゃんけん対決！`,
              }
            : {
                'zh-TW': `⭕❌ 【${player.name}】觸發量子井字棋挑戰！`,
                en: `⭕❌ [${player.name}] Quantum Tic-Tac-Toe Challenge!`,
                ja: `⭕❌ 【${player.name}】量子○×ゲーム対決！`,
              };
        return;
      }
      const ev = nextInt(state, 0, 5);
      if (ev === 0) {
        player.coins += 10;
        player.stats.coinsEarned += 10;
        pushLog(state, 'event', {
          'zh-TW': `✨ 隨機事件【GPU 算力分紅】：${player.name} 獲得 +10 星幣！`,
          en: `✨ Event [GPU Dividend]: ${player.name} received +10 coins!`,
          ja: `✨ イベント【GPU配当】：${player.name} は +10 コイン獲得！`,
        });
      } else if (ev === 1) {
        const lost = Math.min(player.coins, 5);
        player.coins -= lost;
        pushLog(state, 'event', {
          'zh-TW': `⚠️ 隨機事件【Token 限流罰款】：${player.name} 損失 -${lost} 星幣！`,
          en: `⚠️ Event [Token Rate-Limit]: ${player.name} lost -${lost} coins!`,
          ja: `⚠️ イベント【トークン制限】：${player.name} は -${lost} コイン失った！`,
        });
      } else if (ev === 2) {
        player.hp = Math.min(player.maxHp, player.hp + 3);
        player.shield += 1;
        pushLog(state, 'event', {
          'zh-TW': `🛡️ 隨機事件【緊急熱修補丁】：${player.name} 恢復 +3 HP 並獲得 +1 護盾！`,
          en: `🛡️ Event [Hotfix Patch]: ${player.name} healed +3 HP and gained +1 Shield!`,
          ja: `🛡️ イベント【緊急パッチ】：${player.name} はHP+3＆シールド+1獲得！`,
        });
      } else if (ev === 3) {
        const drawn = drawCards(state, player, 2);
        pushLog(state, 'event', {
          'zh-TW': `📚 隨機事件【無限上下文擴容】：${player.name} 額外抽取 ${drawn.length} 張牌！`,
          en: `📚 Event [Context Window Expansion]: ${player.name} drew ${drawn.length} cards!`,
          ja: `📚 イベント【コンテキスト拡張】：${player.name} は${drawn.length}枚ドロー！`,
        });
      } else if (ev === 4) {
        for (const p of state.players) {
          p.coins += 6;
          p.stats.coinsEarned += 6;
        }
        pushLog(state, 'event', {
          'zh-TW': `🎁 隨機事件【開源雲端空投】：全體玩家皆獲得 +6 星幣！`,
          en: `🎁 Event [Open-Source Airdrop]: All players gained +6 coins!`,
          ja: `🎁 イベント【クラウド空投】：全プレイヤーに +6 コイン！`,
        });
      } else {
        const dest = pickOne(
          state,
          getBoardForMap(state.mapId).tiles.filter((t) => t.id !== player.tileId && t.type !== 'trap')
        );
        player.tileId = dest.id;
        state.lastMovePath.push(dest.id);
        pushLog(state, 'event', {
          'zh-TW': `🌌 隨機事件【量子傳送波動】：${player.name} 被傳送至第 #${dest.id} 格！`,
          en: `🌌 Event [Quantum Glitch]: ${player.name} warped to tile #${dest.id}!`,
          ja: `🌌 イベント【量子ゆらぎ】：${player.name} はマス#${dest.id}へ転送！`,
        });
      }
      advanceToNextTurn(state);
      return;
    }
    case 'warp': {
      if (tile.warpTo !== undefined) {
        player.tileId = tile.warpTo;
        state.lastMovePath.push(tile.warpTo);
        pushLog(state, 'event', {
          'zh-TW': `🌀 ${player.name} 穿越星穹傳送門，抵達第 #${tile.warpTo} 格！`,
          en: `🌀 ${player.name} warped through the portal to tile #${tile.warpTo}!`,
          ja: `🌀 ${player.name} がワープ門を通過しマス#${tile.warpTo}へ！`,
        });
      }
      advanceToNextTurn(state);
      return;
    }
    case 'trap': {
      const res = applyDamageToPlayer(player, 2);
      player.stats.trapsTriggered += 1;
      pushLog(state, 'combat', {
        'zh-TW': `💥 ${player.name} 誤踩星域自然陷阱，受到 2 點傷害${res.ko ? '並被擊倒！' : '！'}`,
        en: `💥 ${player.name} triggered a hazard trap for 2 damage${res.ko ? ' and was KO’d!' : '!'}`,
        ja: `💥 ${player.name} が自然トラップで2ダメージ${res.ko ? '・KO！' : '！'}`,
      });
      advanceToNextTurn(state);
      return;
    }
    case 'mob': {
      let mob = state.mobs.find((m) => m.tileId === player.tileId);
      if (!mob) {
        const kind = pickOne(state, ['slime_bug', 'rogue_drone'] as const);
        mob = createMob(state, kind, player.tileId);
        state.mobs.push(mob);
      }
      pushLog(state, 'combat', {
        'zh-TW': `👾 ${player.name} 遭遇野怪【${mob.name['zh-TW']}】，戰鬥開始！`,
        en: `👾 ${player.name} encountered [${mob.name.en}] — battle begins!`,
        ja: `👾 ${player.name} が【${mob.name.ja}】と遭遇、バトル開始！`,
      });
      startPlayerCombat(state, player, mob.id, true);
      return;
    }
    case 'duel': {
      const rivals = getLiveRivals(state, player.id);
      if (rivals.length === 0) {
        player.coins += 6;
        player.stats.coinsEarned += 6;
        pushLog(state, 'coin', {
          'zh-TW': `⚔️ 決鬥格無人可戰，${player.name} 獲得 +6 戰備星幣！`,
          en: `⚔️ No live rivals for Duel tile — ${player.name} collects +6 coins!`,
          ja: `⚔️ 対戦可能な相手がおらず、${player.name} は+6コイン獲得！`,
        });
        advanceToNextTurn(state);
        return;
      }
      const target = [...rivals].sort((a, b) => {
        if (b.coins !== a.coins) return b.coins - a.coins;
        return (
          findShortestPathDistance(player.tileId, a.tileId, state.mapId) -
          findShortestPathDistance(player.tileId, b.tileId, state.mapId)
        );
      })[0];
      pushLog(state, 'combat', {
        'zh-TW': `⚔️ 強襲決鬥格觸發！${player.name} 遠距挑戰 ${target.name}！`,
        en: `⚔️ Duel tile triggered! ${player.name} challenges ${target.name}!`,
        ja: `⚔️ 強襲決闘マス発動！${player.name} が ${target.name} に挑む！`,
      });
      startPlayerCombat(state, player, target.id, false);
      return;
    }
    case 'heal': {
      const before = player.hp;
      player.hp = Math.min(player.maxHp, player.hp + 4);
      player.movePenalty = 0;
      pushLog(state, 'info', {
        'zh-TW': `💚 ${player.name} 在恢復神社恢復了 +${player.hp - before} HP！`,
        en: `💚 ${player.name} rested at the Heal Shrine (+${player.hp - before} HP)!`,
        ja: `💚 ${player.name} が回復神社でHP+${player.hp - before}回復！`,
      });
      advanceToNextTurn(state);
      return;
    }
    case 'shop': {
      const pool = shuffle(state, ALL_CARD_IDS).slice(0, 3);
      state.phase = 'choose_shop';
      state.pendingShop = {
        playerId: player.id,
        tileId: player.tileId,
        items: pool.map((cardId) => ({
          cardId,
          price: getShopPrice(player, cardId),
        })),
      };
      return;
    }
    case 'roulette': {
      state.phase = 'roulette';
      state.pendingRoulette = {
        playerId: player.id,
        tileId: player.tileId,
        spun: false,
        outcomeIndex: null,
        outcomeId: null,
        resultText: null,
      };
      state.statusBanner = {
        'zh-TW': `【${player.name}】命運大輪盤啟動！`,
        en: `【${player.name}】Spinning Fortune Wheel...`,
        ja: `【${player.name}】運命ルーレット起動！`,
      };
      pushLog(state, 'event', {
        'zh-TW': `🎡 ${player.name} 踏上命運大輪盤，準備轉動命運！`,
        en: `🎡 ${player.name} landed on the Fortune Roulette wheel!`,
        ja: `🎡 ${player.name} が運命ルーレットに停車！`,
      });
      return;
    }
    case 'fortune': {
      const tarot = pickOne(state, FORTUNE_TAROT_DECK);
      const pair = pickOne(state, FORTUNE_EVENT_PAIRS);
      state.phase = 'fortune';
      state.pendingFortune = {
        playerId: player.id,
        tileId: player.tileId,
        hostKey: pair.hostKey,
        eventTitle: pair.eventTitle,
        grade: tarot.grade,
        tarotName: tarot.tarotName,
        effectText: tarot.effectText,
        icon: tarot.icon,
        color: tarot.color,
        options: [pair.options[0], pair.options[1]],
        chosenIndex: null,
      };
      state.statusBanner = {
        'zh-TW': `【${player.name}】占卜中...`,
        en: `【${player.name}】Fortunetelling...`,
        ja: `【${player.name}】占い中...`,
      };
      pushLog(state, 'event', {
        'zh-TW': `🔮 ${player.name} 抵達占卜塔羅台，面臨命運二選一！`,
        en: `🔮 ${player.name} reached the Fortune Deck — choosing fate!`,
        ja: `🔮 ${player.name} が占いデッキに到達、運命の二択！`,
      });
      return;
    }
    case 'gift': {
      const roll = nextInt(state, 1, 100);
      state.phase = 'gift_box';
      state.statusBanner = {
        'zh-TW': `【${player.name}】開啟派對禮物箱！`,
        en: `【${player.name}】Opening Party Gift Box!`,
        ja: `【${player.name}】パーティギフト開封！`,
      };

      if (roll <= 45) {
        const coinsGain = nextInt(state, 10, 16);
        player.coins += coinsGain;
        player.stats.coinsEarned += coinsGain;
        state.pendingGiftBox = {
          playerId: player.id,
          tileId: player.tileId,
          rewardKind: 'coins',
          coinsDelta: coinsGain,
          hpDelta: 0,
          title: {
            'zh-TW': `🎁 豪華星幣禮盒 (+${coinsGain} 幣)`,
            en: `🎁 Star Coin Jackpot (+${coinsGain} Coins)`,
            ja: `🎁 豪華コインギフト (+${coinsGain} コイン)`,
          },
          description: {
            'zh-TW': `彩帶炸開！${player.name} 開出閃亮亮 +${coinsGain} 星幣！`,
            en: `Confetti pop! ${player.name} unwrapped +${coinsGain} shining coins!`,
            ja: `紙吹雪が舞う！${player.name} は +${coinsGain} コイン獲得！`,
          },
        };
        pushLog(state, 'coin', {
          'zh-TW': `🎁 ${player.name} 開啟派對禮物箱，獲得 +${coinsGain} 星幣！`,
          en: `🎁 ${player.name} opened a Party Gift Box and won +${coinsGain} coins!`,
          ja: `🎁 ${player.name} がギフト箱から +${coinsGain} コイン獲得！`,
        });
      } else if (roll <= 85) {
        const rareCardId = pickOne(state, RARE_GIFT_CARD_IDS);
        const cardDef = getCardDef(rareCardId);
        const hasSpace = player.hand.length < getMaxHandSize(player);
        let coinsDelta = 0;
        if (hasSpace) {
          player.hand.push(rareCardId);
        } else {
          coinsDelta = 10;
          player.coins += coinsDelta;
          player.stats.coinsEarned += coinsDelta;
        }
        state.pendingGiftBox = {
          playerId: player.id,
          tileId: player.tileId,
          rewardKind: 'card',
          coinsDelta,
          cardId: rareCardId,
          hpDelta: 0,
          title: {
            'zh-TW': `🎁 稀有戰術卡禮盒：【${cardDef.name['zh-TW']}】`,
            en: `🎁 Rare Tactical Card: [${cardDef.name.en}]`,
            ja: `🎁 レア戦術カード：【${cardDef.name.ja}】`,
          },
          description: hasSpace
            ? {
                'zh-TW': `${player.name} 免費入手稀有卡【${cardDef.name['zh-TW']}】！`,
                en: `${player.name} received a free rare [${cardDef.name.en}] card!`,
                ja: `${player.name} がレアカード【${cardDef.name.ja}】を無料獲得！`,
              }
            : {
                'zh-TW': `手牌已滿，稀有卡【${cardDef.name['zh-TW']}】自動折現為 +10 星幣！`,
                en: `Hand full — [${cardDef.name.en}] converted into +10 bonus coins!`,
                ja: `手札上限のため【${cardDef.name.ja}】は +10 コインに換金！`,
              },
        };
        pushLog(state, 'event', {
          'zh-TW': hasSpace
            ? `🎁 ${player.name} 開啟派對禮物箱，抽中稀有卡【${cardDef.name['zh-TW']}】！`
            : `🎁 ${player.name} 手牌已滿，禮物箱自動折現 +10 星幣！`,
          en: hasSpace
            ? `🎁 ${player.name} unwrapped a rare [${cardDef.name.en}] card from the Gift Box!`
            : `🎁 ${player.name}'s hand was full — Gift Box paid +10 coins!`,
          ja: hasSpace
            ? `🎁 ${player.name} がギフト箱から【${cardDef.name.ja}】を獲得！`
            : `🎁 ${player.name} は手札満杯のため +10 コイン獲得！`,
        });
      } else {
        const res = applyDamageToPlayer(player, 2);
        state.pendingGiftBox = {
          playerId: player.id,
          tileId: player.tileId,
          rewardKind: 'funny_bomb',
          coinsDelta: 0,
          hpDelta: -2,
          title: {
            'zh-TW': '🤡 驚嚇彈簧炸彈！(-2 HP)',
            en: '🤡 Jack-in-the-Box Bomb! (-2 HP)',
            ja: '🤡 びっくり爆弾箱！(-2 HP)',
          },
          description: {
            'zh-TW': `砰！盒裡跳出一顆卡通炸彈，${player.name} 被炸飛 -2 HP${res.ko ? '並慘遭擊倒！' : '！'}`,
            en: `BOING! A cartoon bomb popped out — ${player.name} took -2 HP${res.ko ? ' (KO!)' : '!'}`,
            ja: `ボーン！びっくり爆弾が飛び出し ${player.name} に -2 HP${res.ko ? '（KO！）' : '！'}`,
          },
        };
        pushLog(state, 'combat', {
          'zh-TW': `🤡 ${player.name} 開到驚嚇炸彈禮物箱，受到 2 點傷害${res.ko ? '並被擊倒！' : '！'}`,
          en: `🤡 ${player.name} opened a Jack-in-the-Box Bomb for 2 damage${res.ko ? ' (KO!)' : '!'}`,
          ja: `🤡 ${player.name} がびっくり爆弾箱を引き2ダメージ${res.ko ? '・KO！' : '！'}`,
        });
      }
      return;
    }
  }
}

function checkLandingOrContinue(state: GameState, player: PlayerState): void {
  if (player.isKo) {
    advanceToNextTurn(state);
    return;
  }
  if (state.stepsRemaining > 0) {
    state.phase = 'moving';
    return;
  }
  resolveLandingTile(state, player);
}

function checkPostDuelTriggers(state: GameState, player: PlayerState): void {
  const mobHere = state.mobs.find((m) => m.tileId === player.tileId);
  if (mobHere) {
    pushLog(state, mobHere.isBoss ? 'boss' : 'combat', {
      'zh-TW': `⚔️ ${player.name} 與【${mobHere.name['zh-TW']}】狹路相逢！`,
      en: `⚔️ ${player.name} clashed with [${mobHere.name.en}]!`,
      ja: `⚔️ ${player.name} が【${mobHere.name.ja}】と激突！`,
    });
    startPlayerCombat(state, player, mobHere.id, true);
    return;
  }
  checkLandingOrContinue(state, player);
}

function checkPostHomeTriggers(state: GameState, player: PlayerState): void {
  const rivalsHere = state.players.filter(
    (p) => !p.isKo && p.id !== player.id && p.tileId === player.tileId
  );
  if (rivalsHere.length > 0) {
    const target = [...rivalsHere].sort((a, b) => b.coins - a.coins)[0];
    state.phase = 'prompt_duel';
    state.pendingDuel = {
      attackerId: player.id,
      defenderId: target.id,
      tileId: player.tileId,
      stepsRemaining: state.stepsRemaining,
    };
    const atkChar = getCharacterDef(player.characterId);
    emitCutIn(
      state,
      'duel',
      player.id,
      {
        'zh-TW': '狹路相逢！',
        en: 'FIGHT!',
        ja: '戦い！',
      },
      {
        'zh-TW': `${player.name} 遇上 ${target.name} — 要開打嗎？`,
        en: `${player.name} met ${target.name} — Attack or Let Go?`,
        ja: `${player.name} が ${target.name} と遭遇 — 決闘する？`,
      },
      atkChar.accentColor,
      target.id
    );
    return;
  }
  checkPostDuelTriggers(state, player);
}

function enterTileStep(
  state: GameState,
  player: PlayerState,
  nextTileId: number
): void {
  player.tileId = nextTileId;
  state.stepsRemaining = Math.max(0, state.stepsRemaining - 1);
  state.lastMovePath.push(nextTileId);

  // Priority 1: Rival-owned placed trap
  const trapIdx = state.traps.findIndex(
    (t) => t.tileId === nextTileId && t.ownerPlayerId !== player.id
  );
  if (trapIdx !== -1) {
    const [trap] = state.traps.splice(trapIdx, 1);
    const owner = getPlayer(state, trap.ownerPlayerId);
    player.stats.trapsTriggered += 1;

    if (trap.kind === 'bomb') {
      const dmg = trap.damage ?? 3;
      const res = applyDamageToPlayer(player, dmg, owner);
      pushLog(state, 'combat', {
        'zh-TW': `💣 ${player.name} 踩中 ${owner?.name ?? '對手'} 的高爆炸彈（-${dmg} HP）${res.ko ? `並被擊倒掉落 ${res.coinsTransferred} 幣！` : '！'}`,
        en: `💣 ${player.name} stepped on ${owner?.name ?? 'a rival'}'s Bomb Trap (-${dmg} HP)${res.ko ? ` and dropped ${res.coinsTransferred} coins!` : '!'}`,
        ja: `💣 ${player.name} が爆弾トラップ発動（-${dmg} HP）${res.ko ? '・KO！' : '！'}`,
      });
      if (res.ko) {
        state.stepsRemaining = 0;
        advanceToNextTurn(state);
        return;
      }
    } else if (trap.kind === 'freeze') {
      const dmg = trap.damage ?? 1;
      const pen = trap.movePenalty ?? 3;
      player.movePenalty += pen;
      const res = applyDamageToPlayer(player, dmg, owner);
      pushLog(state, 'event', {
        'zh-TW': `❄️ ${player.name} 踩中 ${owner?.name ?? '對手'} 的極寒陷阱（-${dmg} HP、移動 -${pen}）${res.ko ? '並被擊倒！' : '！'}`,
        en: `❄️ ${player.name} hit ${owner?.name ?? 'a rival'}'s Cryo Trap (-${dmg} HP, -${pen} move)${res.ko ? ' and was KO’d!' : '!'}`,
        ja: `❄️ ${player.name} が極寒トラップ発動（-${dmg} HP・移動-${pen}）！`,
      });
      if (res.ko) {
        state.stepsRemaining = 0;
        advanceToNextTurn(state);
        return;
      }
    } else {
      const amount = Math.min(player.coins, trap.coinSteal ?? 10);
      player.coins -= amount;
      if (owner) {
        owner.coins += amount;
        owner.stats.coinsEarned += amount;
      }
      pushLog(state, 'coin', {
        'zh-TW': `🧾 ${player.name} 踩中課稅陷阱，繳交 ${amount} 星幣給 ${owner?.name ?? '對手'}！`,
        en: `🧾 ${player.name} triggered a Tax Trap and paid ${amount} coins to ${owner?.name ?? 'owner'}!`,
        ja: `🧾 ${player.name} が課税トラップを踏み、${amount} コイン徴収された！`,
      });
    }
  }

  // Priority 2: Passing or landing on Home tile
  const tile = getTileById(nextTileId, state.mapId);
  if (tile.type === 'home') {
    if (player.characterId === 'claude' && player.hp < player.maxHp) {
      player.hp = Math.min(player.maxHp, player.hp + 1);
      pushLog(state, 'skill', {
        'zh-TW': `✨ 小克被動【法典秩序】觸發，經過升星之家恢復 +1 HP！`,
        en: `✨ Claude's [Order of the Codex] healed +1 HP at the Home pad!`,
        ja: `✨ クロードの【法典の秩序】発動、HP+1回復！`,
      });
    }
    const cost = getLevelUpCost(player, state.settings.levelUpCostMultiplier);
    if (player.level < 3 && player.coins >= cost) {
      state.phase = 'prompt_levelup';
      state.pendingLevelUp = {
        playerId: player.id,
        tileId: nextTileId,
        nextLevel: player.level + 1,
        cost,
        stepsRemaining: state.stepsRemaining,
      };
      return;
    }
  }

  // Priority 3..5: Rival duel -> Mob -> Continue / Landing
  checkPostHomeTriggers(state, player);
}

function resolveCombatAgainstMob(
  state: GameState,
  combat: ActiveCombat,
  attacker: PlayerState,
  mob: MobEntity
): void {
  const atkRoll = combat.attackRoll!;
  const defDice = rollDie(state, 6);
  const defTotal = Math.max(1, defDice + mob.def);
  combat.defenderAction = 'defend';
  combat.defenseRoll = {
    baseDice: defDice,
    statBonus: mob.def,
    cardBonus: 0,
    skillBonus: 0,
    total: defTotal,
    naturalSix: defDice === 6,
  };

  const dmgToMob = Math.max(1, atkRoll.total - defTotal);
  combat.damageToDefender = dmgToMob;
  mob.hp = Math.max(0, mob.hp - dmgToMob);
  if (mob.isBoss) {
    attacker.stats.bossHits += 1;
  }

  if (mob.hp === 0) {
    combat.koVictimId = mob.id;
    attacker.coins += mob.rewardCoins;
    attacker.stats.coinsEarned += mob.rewardCoins;
    attacker.stats.duelsWon += 1;
    const drawn = drawCards(state, attacker, mob.rewardCards);
    combat.coinsTransferred += mob.rewardCoins;
    combat.cardsRewarded = drawn.length;
    state.mobs = state.mobs.filter((m) => m.id !== mob.id);
    combat.step = 'resolved';
    combat.summary = {
      'zh-TW': `${attacker.name} 擊敗【${mob.name['zh-TW']}】，獲得 +${mob.rewardCoins} 星幣與 ${drawn.length} 張牌！`,
      en: `${attacker.name} ${mob.isBoss ? BOSS_DEFEAT_MARKER_EN : `defeated ${mob.name.en}`}, earning +${mob.rewardCoins} coins & ${drawn.length} card(s)!`,
      ja: `${attacker.name} が【${mob.name.ja}】を撃破！+${mob.rewardCoins}コイン＆${drawn.length}枚獲得！`,
    };
    pushLog(state, mob.isBoss ? 'boss' : 'combat', combat.summary);
    return;
  }

  // Mob survives -> counter-attack!
  const counterAtkDice = rollDie(state, 6);
  const counterAtkTotal = Math.max(1, counterAtkDice + mob.atk);
  combat.counterAttackRoll = {
    baseDice: counterAtkDice,
    statBonus: mob.atk,
    cardBonus: 0,
    skillBonus: 0,
    total: counterAtkTotal,
    naturalSix: counterAtkDice === 6,
  };

  const atkChar = getCharacterDef(attacker.characterId);
  const counterDefDice = rollDie(state, 6);
  let counterDefSkillBonus = 0;
  if (attacker.characterId === 'grok' && counterDefDice === 6) {
    counterDefSkillBonus += 2;
    combat.coinsTransferred += applyGrokNat6Bonus(attacker);
  }
  const counterDefTotal = Math.max(
    1,
    counterDefDice + atkChar.def + counterDefSkillBonus
  );
  combat.counterDefenseRoll = {
    baseDice: counterDefDice,
    statBonus: atkChar.def,
    cardBonus: 0,
    skillBonus: counterDefSkillBonus,
    total: counterDefTotal,
    naturalSix: counterDefDice === 6,
  };

  const dmgToPlayer = Math.max(1, counterAtkTotal - counterDefTotal);
  combat.damageToAttacker = dmgToPlayer;
  const res = applyDamageToPlayer(attacker, dmgToPlayer);
  if (res.ko) {
    combat.koVictimId = attacker.id;
    combat.coinsTransferred = res.coinsTransferred;
  }

  combat.step = 'resolved';
  combat.summary = {
    'zh-TW': `${attacker.name} 對【${mob.name['zh-TW']}】造成 ${dmgToMob} 傷，遭受反擊 ${dmgToPlayer} 傷${res.ko ? '並被擊倒！' : '！'}`,
    en: `${attacker.name} dealt ${dmgToMob} to ${mob.name.en} and took ${dmgToPlayer} counter damage${res.ko ? ' (KO!)' : '!'}`,
    ja: `${attacker.name} が${dmgToMob}ダメージを与え、反撃で${dmgToPlayer}ダメージ${res.ko ? '（KO！）' : '！'}`,
  };
  pushLog(state, mob.isBoss ? 'boss' : 'combat', combat.summary);
}

function handleUseSkill(
  state: GameState,
  player: PlayerState,
  action: Extract<ClientAction, { type: 'use_skill' }>
): boolean {
  if (
    state.phase !== 'turn_start' &&
    !(state.phase === 'choose_target' && state.pendingTarget?.source === 'skill')
  ) {
    return false;
  }
  if (player.isKo || player.hasUsedSkillThisTurn || player.skillCooldownLeft > 0) {
    return false;
  }

  const charDef = getCharacterDef(player.characterId);
  const liveRivals = getLiveRivals(state, player.id);

  switch (player.characterId) {
    case 'gemini': {
      if (!action.mode) {
        state.phase = 'choose_target';
        state.pendingTarget = {
          playerId: player.id,
          source: 'skill',
          mode: 'dice_value',
          validTargetIds: ['double', '1', '2', '3', '4', '5', '6'],
        };
        return true;
      }
      if (action.mode === 'fixed') {
        const val = Math.min(6, Math.max(1, Math.floor(action.diceValue ?? 4)));
        player.fixedMoveValue = val;
      } else {
        player.extraRollDice += 1;
      }
      drawCards(state, player, 1);
      player.skillCooldownLeft = charDef.skillCooldown;
      player.hasUsedSkillThisTurn = true;
      state.phase = 'turn_start';
      state.pendingTarget = null;
      emitCutIn(
        state,
        'skill',
        player.id,
        charDef.activeSkillName,
        {
          'zh-TW': `${player.name} 發動奧義（${action.mode === 'fixed' ? `精準 ${player.fixedMoveValue} 步` : '2d6 衝刺'}）！`,
          en: `${player.name} activates ${charDef.activeSkillName.en}!`,
          ja: `${player.name} の必殺【${charDef.activeSkillName.ja}】発動！`,
        },
        charDef.accentColor
      );
      pushLog(state, 'skill', {
        'zh-TW': `🌟 ${player.name} 發動【雙子星躍遷】(${action.mode === 'fixed' ? `指定 ${player.fixedMoveValue} 步` : '2d6 衝刺'}) 並抽 1 張牌！`,
        en: `🌟 ${player.name} used [Gemini Leap] (${action.mode === 'fixed' ? `exact ${player.fixedMoveValue}` : '2d6 dash'}) and drew 1 card!`,
        ja: `🌟 ${player.name} が【ジェミニ・リープ】発動＆1枚ドロー！`,
      });
      return true;
    }

    case 'chatgpt': {
      player.tempAtkBonus += 2;
      player.bonusWinSteal += 5;
      player.skillCooldownLeft = charDef.skillCooldown;
      player.hasUsedSkillThisTurn = true;
      state.phase = 'turn_start';
      state.pendingTarget = null;
      emitCutIn(
        state,
        'skill',
        player.id,
        charDef.activeSkillName,
        {
          'zh-TW': `${player.name} 白龍熾焰燃起：ATK +2 & 勝場 +5 幣！`,
          en: `${player.name} ignites +2 ATK & +5 bonus steal!`,
          ja: `${player.name} の白龍熾焔：ATK+2＆+5コイン強奪！`,
        },
        charDef.accentColor
      );
      pushLog(state, 'skill', {
        'zh-TW': `🐉 ${player.name} 發動【白龍熾焰】：本回合 ATK +2，勝場額外搶 +5 星幣！`,
        en: `🐉 ${player.name} used [Ivory Dragon Flame]: +2 ATK this turn & +5 bonus steal on duel win!`,
        ja: `🐉 ${player.name} が【白龍熾焔】発動：ATK+2＆勝利時+5コイン強奪！`,
      });
      return true;
    }

    case 'claude': {
      if (!action.targetId && liveRivals.length > 0 && state.phase === 'turn_start') {
        state.phase = 'choose_target';
        state.pendingTarget = {
          playerId: player.id,
          source: 'skill',
          mode: 'rival',
          validTargetIds: liveRivals.map((r) => r.id),
        };
        return true;
      }
      player.shield += 3;
      const target = action.targetId
        ? getPlayer(state, action.targetId)
        : liveRivals[0];
      let discarded: CardId | null = null;
      if (target && target.id !== player.id) {
        discarded = discardRandomCard(state, target);
      }
      player.skillCooldownLeft = charDef.skillCooldown;
      player.hasUsedSkillThisTurn = true;
      state.phase = 'turn_start';
      state.pendingTarget = null;
      emitCutIn(
        state,
        'skill',
        player.id,
        charDef.activeSkillName,
        {
          'zh-TW': `${player.name} 展開聖典結界 +3 護盾！`,
          en: `${player.name} raises Constitutional Ward (+3 Shield)!`,
          ja: `${player.name} が聖典結界（シールド+3）展開！`,
        },
        charDef.accentColor,
        target?.id
      );
      pushLog(state, 'skill', {
        'zh-TW': `✝️ ${player.name} 發動【聖典結界】：獲得 +3 護盾${discarded && target ? `，並棄掉 ${target.name} 1 張牌` : ''}！`,
        en: `✝️ ${player.name} used [Constitutional Ward]: +3 Shield${discarded && target ? ` & discarded 1 card from ${target.name}` : ''}!`,
        ja: `✝️ ${player.name} が【聖典結界】発動：シールド+3${discarded && target ? `＆${target.name}の手札1枚破棄` : ''}！`,
      });
      return true;
    }

    case 'grok': {
      if (liveRivals.length === 0) return false;
      if (!action.mode || !action.targetId) {
        state.phase = 'choose_target';
        state.pendingTarget = {
          playerId: player.id,
          source: 'skill',
          mode: 'grok_mode',
          validTargetIds: liveRivals.map((r) => r.id),
        };
        return true;
      }
      const target = getPlayer(state, action.targetId);
      if (!target || target.id === player.id || target.isKo) return false;

      player.skillCooldownLeft = charDef.skillCooldown;
      player.hasUsedSkillThisTurn = true;
      state.phase = 'turn_start';
      state.pendingTarget = null;

      emitCutIn(
        state,
        'skill',
        player.id,
        charDef.activeSkillName,
        {
          'zh-TW': `${player.name} 鎖定 ${target.name} 發動毒舌反擊！`,
          en: `${player.name} targets ${target.name} with Venom Retort!`,
          ja: `${player.name} が ${target.name} に毒舌カウンター発動！`,
        },
        charDef.accentColor,
        target.id
      );

      if (action.mode === 'swap') {
        const tmp = player.tileId;
        player.tileId = target.tileId;
        target.tileId = tmp;
        pushLog(state, 'skill', {
          'zh-TW': `😈 ${player.name} 發動【毒舌反擊・換位】，與 ${target.name} 互換棋盤位置！`,
          en: `😈 ${player.name} used [Venom Retort: Swap] and traded tiles with ${target.name}!`,
          ja: `😈 ${player.name} が【毒舌カウンター・交換】で ${target.name} と位置交換！`,
        });
      } else {
        const res = applyDamageToPlayer(target, 2, player);
        if (res.ko) {
          player.stats.duelsWon += 1;
        }
        pushLog(state, 'skill', {
          'zh-TW': `😈 ${player.name} 發動【毒舌反擊・直傷】，對 ${target.name} 造成 2 點傷害${res.ko ? `並擊倒奪取 ${res.coinsTransferred} 幣！` : '！'}`,
          en: `😈 ${player.name} used [Venom Retort: Strike], dealing 2 damage to ${target.name}${res.ko ? ` (KO! +${res.coinsTransferred} coins)` : '!'}`,
          ja: `😈 ${player.name} が【毒舌カウンター】で ${target.name} に2ダメージ${res.ko ? '・KO！' : '！'}`,
        });
      }
      return true;
    }

    case 'deepseek': {
      player.coins += 8;
      player.stats.coinsEarned += 8;
      player.levelUpDiscountPct = 25;
      player.skillCooldownLeft = charDef.skillCooldown;
      player.hasUsedSkillThisTurn = true;
      state.phase = 'turn_start';
      state.pendingTarget = null;
      emitCutIn(
        state,
        'skill',
        player.id,
        charDef.activeSkillName,
        {
          'zh-TW': `${player.name} 極致省算：+8 幣 & 升星 -25%！`,
          en: `${player.name} activates Frugal Compute (+8 Coins & -25% Level-Up)!`,
          ja: `${player.name} の極致省算：+8コイン＆25%割引！`,
        },
        charDef.accentColor
      );
      pushLog(state, 'skill', {
        'zh-TW': `🐳 ${player.name} 發動【極致省算】：立刻 +8 星幣，下次升星費用 -25%！`,
        en: `🐳 ${player.name} used [Frugal Compute]: +8 coins & -25% next Level-Up cost!`,
        ja: `🐳 ${player.name} が【極致省算】発動：+8コイン＆次レベルアップ25%OFF！`,
      });
      return true;
    }
  }
}

function handlePlayCard(
  state: GameState,
  player: PlayerState,
  action: Extract<ClientAction, { type: 'play_card' }>
): boolean {
  if (
    state.phase !== 'turn_start' &&
    !(state.phase === 'choose_target' && state.pendingTarget?.source === 'card')
  ) {
    return false;
  }
  if (player.isKo || player.hasPlayedActionCardThisTurn) return false;
  if (!ACTION_CARD_IDS.includes(action.cardId)) return false;
  if (!player.hand.includes(action.cardId)) return false;

  const cardDef = getCardDef(action.cardId);
  const liveRivals = getLiveRivals(state, player.id);

  // Interactive target selection when omitted
  if (cardDef.targetMode === 'rival' && !action.targetId) {
    if (liveRivals.length === 0) return false;
    state.phase = 'choose_target';
    state.pendingTarget = {
      playerId: player.id,
      source: 'card',
      cardId: action.cardId,
      mode: 'rival',
      validTargetIds: liveRivals.map((r) => r.id),
    };
    return true;
  }

  if (cardDef.targetMode === 'dice_value' && action.diceValue === undefined) {
    state.phase = 'choose_target';
    state.pendingTarget = {
      playerId: player.id,
      source: 'card',
      cardId: action.cardId,
      mode: 'dice_value',
      validTargetIds: ['1', '2', '3', '4', '5', '6'],
    };
    return true;
  }

  // Validate target rival if required
  let targetRival: PlayerState | undefined;
  if (cardDef.targetMode === 'rival') {
    targetRival = action.targetId ? getPlayer(state, action.targetId) : undefined;
    if (!targetRival || targetRival.id === player.id || targetRival.isKo) return false;
  }

  // Consume card
  removeCardFromHand(player, action.cardId);
  player.hasPlayedActionCardThisTurn = true;
  player.stats.cardsPlayed += 1;
  state.phase = 'turn_start';
  state.pendingTarget = null;

  switch (action.cardId) {
    case 'dash_double': {
      player.extraRollDice += 1;
      pushLog(state, 'info', {
        'zh-TW': `⚡ ${player.name} 打出【${cardDef.name['zh-TW']}】：本回合 2d6 雙倍移動！`,
        en: `⚡ ${player.name} played [${cardDef.name.en}]: 2d6 movement this turn!`,
        ja: `⚡ ${player.name} が【${cardDef.name.ja}】を使用：2d6移動！`,
      });
      return true;
    }
    case 'precision_dice': {
      const val = Math.min(6, Math.max(1, Math.floor(action.diceValue ?? 6)));
      player.fixedMoveValue = val;
      pushLog(state, 'info', {
        'zh-TW': `🎯 ${player.name} 打出【${cardDef.name['zh-TW']}】，鎖定本回合前進 ${val} 步！`,
        en: `🎯 ${player.name} played [${cardDef.name.en}] and locked movement to ${val}!`,
        ja: `🎯 ${player.name} が【${cardDef.name.ja}】で移動歩数を${val}に固定！`,
      });
      return true;
    }
    case 'star_warp': {
      const homes = getBoardForMap(state.mapId).homeTileIds;
      const candidateHomes = homes.filter((id) => id !== player.tileId);
      const nearestHome = [...(candidateHomes.length > 0 ? candidateHomes : homes)].sort(
        (a, b) =>
          findShortestPathDistance(player.tileId, a, state.mapId) -
          findShortestPathDistance(player.tileId, b, state.mapId)
      )[0];
      player.tileId = nearestHome;
      if (player.characterId === 'claude' && player.hp < player.maxHp) {
        player.hp = Math.min(player.maxHp, player.hp + 1);
      }
      pushLog(state, 'event', {
        'zh-TW': `🌀 ${player.name} 打出【${cardDef.name['zh-TW']}】，瞬間傳送至升星之家 #${nearestHome}！`,
        en: `🌀 ${player.name} played [${cardDef.name.en}] and warped to Home #${nearestHome}!`,
        ja: `🌀 ${player.name} が【${cardDef.name.ja}】でホーム#${nearestHome}へワープ！`,
      });
      const cost = getLevelUpCost(player, state.settings.levelUpCostMultiplier);
      if (player.level < 3 && player.coins >= cost) {
        state.phase = 'prompt_levelup';
        state.pendingLevelUp = {
          playerId: player.id,
          tileId: nearestHome,
          nextLevel: player.level + 1,
          cost,
          stepsRemaining: 0,
        };
      }
      return true;
    }
    case 'chaos_swap': {
      const target = targetRival!;
      const tmp = player.tileId;
      player.tileId = target.tileId;
      target.tileId = tmp;
      pushLog(state, 'event', {
        'zh-TW': `🔀 ${player.name} 打出【${cardDef.name['zh-TW']}】，與 ${target.name} 互換位置！`,
        en: `🔀 ${player.name} played [${cardDef.name.en}] and swapped tiles with ${target.name}!`,
        ja: `🔀 ${player.name} が【${cardDef.name.ja}】で ${target.name} と位置交換！`,
      });
      return true;
    }
    case 'coin_heist': {
      const target = targetRival!;
      const rollAmt = nextInt(state, 6, 10);
      const stolen = Math.min(target.coins, rollAmt);
      target.coins -= stolen;
      player.coins += stolen;
      player.stats.coinsEarned += stolen;
      pushLog(state, 'coin', {
        'zh-TW': `💰 ${player.name} 打出【${cardDef.name['zh-TW']}】，從 ${target.name} 搶走 ${stolen} 星幣！`,
        en: `💰 ${player.name} played [${cardDef.name.en}] and stole ${stolen} coins from ${target.name}!`,
        ja: `💰 ${player.name} が【${cardDef.name.ja}】で ${target.name} から${stolen}コイン強奪！`,
      });
      return true;
    }
    case 'bomb_trap':
    case 'tax_trap':
    case 'freeze_trap': {
      const tileId = action.tileId !== undefined ? action.tileId : player.tileId;
      const isBomb = action.cardId === 'bomb_trap';
      const isFreeze = action.cardId === 'freeze_trap';
      state.traps.push({
        id: `trap-${state.turn}-${state.actionSeq + 1}-${state.traps.length}`,
        tileId,
        ownerPlayerId: player.id,
        kind: isBomb ? 'bomb' : isFreeze ? 'freeze' : 'tax',
        damage: isBomb ? 3 : isFreeze ? 1 : undefined,
        coinSteal: isBomb || isFreeze ? undefined : 10,
        movePenalty: isFreeze ? 3 : undefined,
      });
      pushLog(state, 'event', {
        'zh-TW': `${cardDef.icon} ${player.name} 在第 #${tileId} 格埋設了【${cardDef.name['zh-TW']}】！`,
        en: `${cardDef.icon} ${player.name} planted [${cardDef.name.en}] on tile #${tileId}!`,
        ja: `${cardDef.icon} ${player.name} がマス#${tileId}に【${cardDef.name.ja}】を設置！`,
      });
      return true;
    }
    case 'global_tax': {
      const mode = nextInt(state, 0, 1);
      if (mode === 0) {
        for (const rival of state.players) {
          if (rival.id === player.id) continue;
          rival.coins = Math.max(0, rival.coins - 5);
        }
        player.coins += 6;
        player.stats.coinsEarned += 6;
        pushLog(state, 'event', {
          'zh-TW': `🌪️ ${player.name} 發動【全場大混亂・星域稅】：全體對手 -5 幣，${player.name} 收稅 +6 幣！`,
          en: `🌪️ ${player.name} triggered [Pantheon Chaos: Tax]: all rivals -5 coins, ${player.name} +6 coins!`,
          ja: `🌪️ ${player.name} が【カオス・ストーム】発動：全ライバル-5コイン！`,
        });
      } else {
        const positions = state.players.map((p) => p.tileId);
        const shuffled = shuffle(state, positions);
        state.players.forEach((p, idx) => {
          p.tileId = shuffled[idx];
        });
        pushLog(state, 'event', {
          'zh-TW': `🌪️ ${player.name} 發動【全場大混亂・空間洗牌】：全體玩家位置大重組！`,
          en: `🌪️ ${player.name} triggered [Pantheon Chaos: Shuffle]: all player positions scrambled!`,
          ja: `🌪️ ${player.name} が【カオス・ストーム】発動：全員の位置シャッフル！`,
        });
      }
      return true;
    }
    case 'heal_elixir': {
      const before = player.hp;
      player.hp = Math.min(player.maxHp, player.hp + 4);
      player.movePenalty = 0;
      pushLog(state, 'info', {
        'zh-TW': `🧪 ${player.name} 使用【${cardDef.name['zh-TW']}】，恢復 +${player.hp - before} HP！`,
        en: `🧪 ${player.name} used [${cardDef.name.en}] and healed +${player.hp - before} HP!`,
        ja: `🧪 ${player.name} が【${cardDef.name.ja}】でHP+${player.hp - before}回復！`,
      });
      return true;
    }
    case 'draw_feast': {
      const drawn = drawCards(state, player, 2);
      player.coins += 4;
      player.stats.coinsEarned += 4;
      pushLog(state, 'coin', {
        'zh-TW': `🃏 ${player.name} 打出【${cardDef.name['zh-TW']}】，抽 ${drawn.length} 張牌並獲得 +4 星幣！`,
        en: `🃏 ${player.name} played [${cardDef.name.en}], drawing ${drawn.length} card(s) and gaining +4 coins!`,
        ja: `🃏 ${player.name} が【${cardDef.name.ja}】で${drawn.length}枚ドロー＆+4コイン！`,
      });
      return true;
    }
    case 'snipe_bolt': {
      const target = targetRival!;
      const res = applyDamageToPlayer(target, 2, player);
      if (res.ko) {
        player.stats.duelsWon += 1;
      }
      pushLog(state, 'combat', {
        'zh-TW': `🏹 ${player.name} 狙擊 ${target.name} 造成 2 點傷害${res.ko ? `並擊倒奪取 ${res.coinsTransferred} 幣！` : '！'}`,
        en: `🏹 ${player.name} sniped ${target.name} for 2 damage${res.ko ? ` (KO! +${res.coinsTransferred} coins)` : '!'}`,
        ja: `🏹 ${player.name} が ${target.name} を狙撃し2ダメージ${res.ko ? '・KO！' : '！'}`,
      });
      return true;
    }
    case 'emp_jam': {
      const target = targetRival!;
      const discarded = discardRandomCard(state, target);
      target.movePenalty += 2;
      pushLog(state, 'event', {
        'zh-TW': `📡 ${player.name} 對 ${target.name} 施放【${cardDef.name['zh-TW']}】${discarded ? '棄掉 1 張牌且' : ''}下回合移動 -2！`,
        en: `📡 ${player.name} hit ${target.name} with [${cardDef.name.en}]${discarded ? ' (discarded 1 card & -2 move)' : ' (-2 move)'}!`,
        ja: `📡 ${player.name} が ${target.name} に【${cardDef.name.ja}】発動（次移動-2）！`,
      });
      return true;
    }
    case 'quantum_tunnel': {
      const target = targetRival!;
      player.tileId = target.tileId;
      player.tempAtkBonus += 1;
      state.lastMovePath.push(target.tileId);
      pushLog(state, 'skill', {
        'zh-TW': `⚛️ ${player.name} 發動【量子穿隧】瞬移至 ${target.name} 身邊（#${target.tileId}），本回合 ATK +1！`,
        en: `⚛️ ${player.name} used [Quantum Tunnel] to warp onto ${target.name} (#${target.tileId}) with +1 ATK!`,
        ja: `⚛️ ${player.name} が【量子トンネル】で ${target.name} のマスへ瞬移＆ATK+1！`,
      });
      return true;
    }
    case 'star_shield': {
      player.shield += 4;
      const drawn = drawCards(state, player, 1);
      pushLog(state, 'info', {
        'zh-TW': `💠 ${player.name} 展開【星殿壁壘】，獲得 +4 護盾並抽 ${drawn.length} 張牌！`,
        en: `💠 ${player.name} activated [Temple Aegis]: +4 Shield & drew ${drawn.length} card!`,
        ja: `💠 ${player.name} が【星殿バリア】発動：シールド+4＆${drawn.length}枚ドロー！`,
      });
      return true;
    }
    case 'mirror_drain': {
      const target = targetRival!;
      const stolen = Math.min(4, target.coins);
      target.coins -= stolen;
      player.coins += stolen;
      player.stats.coinsEarned += stolen;
      let copiedCard: CardId | null = null;
      if (target.hand.length > 0 && player.hand.length < getMaxHandSize(player)) {
        copiedCard = pickOne(state, target.hand);
        player.hand.push(copiedCard);
      }
      pushLog(state, 'coin', {
        'zh-TW': `🪞 ${player.name} 施放【鏡像汲取】，奪取 ${target.name} ${stolen} 星幣${copiedCard ? '並複製 1 張手牌' : ''}！`,
        en: `🪞 ${player.name} cast [Mirror Drain] on ${target.name}: stole ${stolen} coins${copiedCard ? ' & copied 1 card' : ''}!`,
        ja: `🪞 ${player.name} が【ミラードレイン】で ${target.name} から${stolen}コイン奪取${copiedCard ? '＆1枚コピー' : ''}！`,
      });
      return true;
    }
    default:
      return false;
  }
}

function applyFortuneOptionEffect(
  state: GameState,
  player: PlayerState,
  option: FortuneChoiceOption
): void {
  const coinsDelta = option.coinsDelta ?? 0;
  const hpDelta = option.hpDelta ?? 0;
  const shieldDelta = option.shieldDelta ?? 0;
  const drawCount = option.drawCards ?? 0;

  if (coinsDelta > 0) {
    player.coins += coinsDelta;
    player.stats.coinsEarned += coinsDelta;
  } else if (coinsDelta < 0) {
    player.coins = Math.max(0, player.coins + coinsDelta);
  }

  if (shieldDelta > 0) {
    player.shield += shieldDelta;
  }

  if (drawCount > 0) {
    drawCards(state, player, drawCount);
  }

  let koTriggered = false;
  if (hpDelta > 0) {
    player.hp = Math.min(player.maxHp, player.hp + hpDelta);
  } else if (hpDelta < 0) {
    const res = applyDamageToPlayer(player, -hpDelta);
    koTriggered = res.ko;
  }

  if (option.omen === 'risk' || coinsDelta >= 15) {
    emitCutIn(
      state,
      'fortune',
      player.id,
      option.title,
      {
        'zh-TW': `${player.name} 選擇【${option.badge['zh-TW']}】！`,
        en: `${player.name} chose [${option.badge.en}]!`,
        ja: `${player.name} が【${option.badge.ja}】を選択！`,
      },
      option.color
    );
  }

  pushLog(state, koTriggered ? 'combat' : 'event', {
    'zh-TW': `🔮 ${player.name} 占卜選擇【${option.title['zh-TW']}】（${option.badge['zh-TW']}）${koTriggered ? '，反噬遭擊倒！' : '！'}`,
    en: `🔮 ${player.name} chose [${option.title.en}] (${option.badge.en})${koTriggered ? ' and was KO’d!' : '!'}`,
    ja: `🔮 ${player.name} は【${option.title.ja}】（${option.badge.ja}）を選択${koTriggered ? '・KO！' : '！'}`,
  });
}

function applyTarotFallbackEffect(
  state: GameState,
  player: PlayerState,
  tarot: FortuneTarotDef
): void {
  if (tarot.coinsDelta > 0) {
    player.coins += tarot.coinsDelta;
    player.stats.coinsEarned += tarot.coinsDelta;
  } else if (tarot.coinsDelta < 0) {
    player.coins = Math.max(0, player.coins + tarot.coinsDelta);
  }
  if (tarot.shieldDelta > 0) {
    player.shield += tarot.shieldDelta;
  }
  if (tarot.drawCards > 0) {
    drawCards(state, player, tarot.drawCards);
  }
  if (tarot.cleansePenalty) {
    player.movePenalty = 0;
  }
  if (tarot.movePenalty > 0) {
    player.movePenalty += tarot.movePenalty;
  }
  if (tarot.hpDelta > 0) {
    player.hp = Math.min(player.maxHp, player.hp + tarot.hpDelta);
  } else if (tarot.hpDelta < 0) {
    applyDamageToPlayer(player, -tarot.hpDelta);
  }
  if (tarot.grade === 'daikichi' || tarot.grade === 'daikyo') {
    emitCutIn(
      state,
      'fortune',
      player.id,
      tarot.tarotName,
      tarot.effectText,
      tarot.color
    );
  }
  pushLog(state, 'event', {
    'zh-TW': `🔮 ${player.name} 占卜翻開【${tarot.tarotName['zh-TW']}】：${tarot.effectText['zh-TW']}`,
    en: `🔮 ${player.name} drew [${tarot.tarotName.en}]: ${tarot.effectText.en}`,
    ja: `🔮 ${player.name} の占い【${tarot.tarotName.ja}】：${tarot.effectText.ja}`,
  });
}

function executeRouletteOutcome(
  state: GameState,
  player: PlayerState,
  outcomeId: RouletteOutcomeId
): LocalizedText {
  switch (outcomeId) {
    case 'jackpot_25': {
      player.coins += 25;
      player.stats.coinsEarned += 25;
      emitCutIn(
        state,
        'roulette',
        player.id,
        {
          'zh-TW': '命運頭獎 +25！',
          en: 'JACKPOT +25!',
          ja: '大当たり +25！',
        },
        {
          'zh-TW': `${player.name} 轉出星穹大頭獎，狂賺 +25 星幣！`,
          en: `${player.name} hit the Fortune Jackpot for +25 coins!`,
          ja: `${player.name} がジャックポットで+25コイン獲得！`,
        },
        '#facc15'
      );
      return {
        'zh-TW': `💎 命運大輪盤【頭獎】：${player.name} 狂賺 +25 星幣！`,
        en: `💎 Fortune Roulette [Jackpot]: ${player.name} won +25 coins!`,
        ja: `💎 ルーレット【大当たり】：${player.name} が+25コイン獲得！`,
      };
    }

    case 'swap_leader': {
      const others = state.players.filter((p) => p.id !== player.id);
      const leader = [...others].sort(
        (a, b) => b.level - a.level || b.coins - a.coins || a.seatIndex - b.seatIndex
      )[0];
      if (leader) {
        const tmp = player.tileId;
        player.tileId = leader.tileId;
        leader.tileId = tmp;
        return {
          'zh-TW': `🔀 命運大輪盤【榜首換位】：${player.name} 與第 1 名對手 ${leader.name} 強制互換位置！`,
          en: `🔀 Fortune Roulette [Swap Leader]: ${player.name} swapped tiles with leader ${leader.name}!`,
          ja: `🔀 ルーレット【首位スワップ】：${player.name} が ${leader.name} と位置交換！`,
        };
      }
      return {
        'zh-TW': `🔀 命運大輪盤【榜首換位】：場上無人可換！`,
        en: `🔀 Fortune Roulette [Swap Leader]: No rival available to swap!`,
        ja: `🔀 ルーレット【首位スワップ】：交換対象なし！`,
      };
    }

    case 'robin_hood': {
      const totalCoins = state.players.reduce((sum, p) => sum + p.coins, 0);
      const share = Math.floor(totalCoins / state.players.length);
      const remainder = totalCoins % state.players.length;
      for (const p of state.players) {
        p.coins = share + (p.id === player.id ? remainder : 0);
      }
      emitCutIn(
        state,
        'roulette',
        player.id,
        {
          'zh-TW': '全員徵稅均富！',
          en: 'ROBIN HOOD TAX!',
          ja: '全員均等分配！',
        },
        {
          'zh-TW': `全員星幣平均分配，每人持有 ${share} 星幣！`,
          en: `All coins redistributed evenly (${share} coins each)!`,
          ja: `全員のコインを均等分配（1人${share}コイン）！`,
        },
        '#34d399'
      );
      return {
        'zh-TW': `⚖️ 命運大輪盤【均富徵稅】：全場星幣平均分配，每人 ${share} 星幣！`,
        en: `⚖️ Fortune Roulette [Robin Hood]: Everyone’s coins redistributed to ${share} each!`,
        ja: `⚖️ ルーレット【均等分配】：全員のコインが${share}コインに再分配！`,
      };
    }

    case 'card_rain_3': {
      const drawn = drawCards(state, player, 3);
      if (drawn.length === 0) {
        player.coins += 6;
        player.stats.coinsEarned += 6;
        return {
          'zh-TW': `🃏 命運大輪盤【天降 3 卡】：${player.name} 手牌已滿，改領 +6 星幣！`,
          en: `🃏 Fortune Roulette [Card Rain]: Hand full — ${player.name} got +6 bonus coins!`,
          ja: `🃏 ルーレット【カード雨】：手札満杯のため+6コイン獲得！`,
        };
      }
      return {
        'zh-TW': `🃏 命運大輪盤【天降 3 卡】：${player.name} 免費獲得 ${drawn.length} 張戰術卡！`,
        en: `🃏 Fortune Roulette [Card Rain]: ${player.name} drew ${drawn.length} tactical card(s)!`,
        ja: `🃏 ルーレット【カード雨】：${player.name} が${drawn.length}枚ドロー！`,
      };
    }

    case 'summon_jensen': {
      if (!state.settings.bossEnabled) {
        player.coins += 12;
        player.stats.coinsEarned += 12;
        const drawn = drawCards(state, player, 1);
        return {
          'zh-TW': `⚡ 命運大輪盤【算力湧流】（老黃已關閉）：${player.name} 獲得 +12 星幣與 ${drawn.length} 張牌！`,
          en: `⚡ Fortune Roulette [Compute Surge] (Boss Off): ${player.name} gained +12 coins & ${drawn.length} card!`,
          ja: `⚡ ルーレット【算力サージ】（ボスOFF）：${player.name} は+12コイン＆${drawn.length}枚獲得！`,
        };
      }
      const rivals = getLiveRivals(state, player.id);
      const target =
        [...rivals].sort((a, b) => b.coins - a.coins || b.level - a.level)[0] ??
        pickRichestLivePlayer(state, player.tileId);
      const destTileId = target ? target.tileId : getBoardForMap(state.mapId).bossSpawnTileIds[0];
      let boss = state.mobs.find((m) => m.isBoss);
      if (boss) {
        boss.tileId = destTileId;
        boss.targetPlayerId = target?.id;
      } else {
        boss = createMob(state, 'boss_jensen', destTileId, 0);
        boss.targetPlayerId = target?.id;
        state.mobs.push(boss);
        state.bossSpawned = true;
      }
      emitCutIn(
        state,
        'roulette',
        boss.id,
        {
          'zh-TW': '召喚黑皮衣老黃！',
          en: 'JENSEN SUMMONED!',
          ja: '革ジャン黄CEO召喚！',
        },
        {
          'zh-TW': `黑皮衣老黃空降至 ${target?.name ?? '中央廣場'}（#${destTileId}）身邊！`,
          en: `Leather-Jacket Jensen warped straight to ${target?.name ?? 'Sky-Plaza'} (#${destTileId})!`,
          ja: `革ジャン黄CEOが ${target?.name ?? '中央広場'}（#${destTileId}）に緊急転送！`,
        },
        '#22c55e',
        target?.id
      );
      return {
        'zh-TW': `🧥 命運大輪盤【召喚老黃】：黑皮衣老黃空降至 ${target?.name ?? '場上'} 身邊（#${destTileId}）！`,
        en: `🧥 Fortune Roulette [Summon Jensen]: Boss Jensen warped onto ${target?.name ?? 'the board'} (#${destTileId})!`,
        ja: `🧥 ルーレット【黄CEO召喚】：革ジャン黄CEOが ${target?.name ?? 'ボード'}（#${destTileId}）に降臨！`,
      };
    }

    case 'meteor_all': {
      const rivals = getLiveRivals(state, player.id);
      let koCount = 0;
      for (const rival of rivals) {
        const res = applyDamageToPlayer(rival, 2, player);
        if (res.ko) {
          koCount += 1;
          player.stats.duelsWon += 1;
        }
      }
      return {
        'zh-TW': `☄️ 命運大輪盤【星穹隕石雨】：全場 ${rivals.length} 名對手遭受 2 點傷害${koCount > 0 ? `（擊倒 ${koCount} 人！）` : '！'}`,
        en: `☄️ Fortune Roulette [Meteor Rain]: ${rivals.length} rival(s) hit for 2 damage${koCount > 0 ? ` (${koCount} KO!)` : '!'}`,
        ja: `☄️ ルーレット【メテオレイン】：全ライバルに2ダメージ${koCount > 0 ? `（${koCount}名KO！）` : '！'}`,
      };
    }

    case 'aegis_shield': {
      player.shield += 4;
      return {
        'zh-TW': `🛡️ 命運大輪盤【無敵星盾】：${player.name} 獲得 +4 護盾！`,
        en: `🛡️ Fortune Roulette [Aegis +4]: ${player.name} gained +4 Shield!`,
        ja: `🛡️ ルーレット【聖盾】：${player.name} がシールド+4獲得！`,
      };
    }

    case 'extra_roll': {
      player.extraTurnQueued = true;
      return {
        'zh-TW': `🎲 命運大輪盤【命運再一輪】：${player.name} 本回合結束後再獲得一個額外回合！`,
        en: `🎲 Fortune Roulette [Extra Turn]: ${player.name} earned a bonus turn!`,
        ja: `🎲 ルーレット【追加ターン】：${player.name} はもう1ターン連続行動！`,
      };
    }

    case 'party_coins_12': {
      player.coins += 14;
      player.stats.coinsEarned += 14;
      for (const other of state.players) {
        if (other.id === player.id) continue;
        other.coins += 4;
        other.stats.coinsEarned += 4;
      }
      return {
        'zh-TW': `🎉 命運大輪盤【派對灑幣】：${player.name} +14 星幣，其餘全員各 +4 星幣！`,
        en: `🎉 Fortune Roulette [Party Coins]: ${player.name} +14 coins, everyone else +4!`,
        ja: `🎉 ルーレット【コイン祭り】：${player.name} +14コイン、他全員+4コイン！`,
      };
    }

    case 'trap_frenzy': {
      const boardTiles = getBoardForMap(state.mapId).tiles;
      const existingTrapTiles = new Set(state.traps.map((t) => t.tileId));
      const preferred = boardTiles.filter(
        (t) => t.type !== 'home' && t.id !== player.tileId && !existingTrapTiles.has(t.id)
      );
      const fallback = boardTiles.filter(
        (t) => t.type !== 'home' && t.id !== player.tileId
      );
      const pool = shuffle(state, preferred.length >= 3 ? preferred : fallback).slice(0, 3);
      pool.forEach((tile, idx) => {
        const isBomb = idx % 2 === 0;
        state.traps.push({
          id: `trap-roulette-${state.turn}-${state.actionSeq}-${idx}`,
          tileId: tile.id,
          ownerPlayerId: player.id,
          kind: isBomb ? 'bomb' : 'tax',
          damage: isBomb ? 3 : undefined,
          coinSteal: isBomb ? undefined : 10,
        });
      });
      return {
        'zh-TW': `💣 命運大輪盤【陷阱狂潮】：${player.name} 在棋盤隨機 ${pool.length} 格埋設了陷阱！`,
        en: `💣 Fortune Roulette [Trap Frenzy]: ${player.name} planted ${pool.length} random traps across the board!`,
        ja: `💣 ルーレット【トラップ乱舞】：ランダム${pool.length}マスにトラップを設置！`,
      };
    }
  }
}

export function applyAction(
  inputState: GameState,
  playerId: string,
  action: ClientAction
): GameState {
  const state = cloneState(inputState);
  if (state.phase === 'game_over') return state;

  const activePlayer = getActivePlayer(state);

  switch (action.type) {
    case 'roll_recovery': {
      if (state.phase !== 'recovery_roll' || activePlayer.id !== playerId || !activePlayer.isKo) {
        return state;
      }
      state.actionSeq += 1;
      const roll = rollDie(state, 6);
      state.lastDiceRoll = {
        seq: state.actionSeq,
        rollerId: activePlayer.id,
        purpose: 'recovery',
        dice: [roll],
        total: roll,
      };
      activePlayer.koTurnsSpent += 1;

      if (roll >= activePlayer.koRecoveryTarget || activePlayer.koTurnsSpent >= 2) {
        activePlayer.isKo = false;
        activePlayer.hp = Math.max(1, Math.ceil(activePlayer.maxHp * 0.7));
        activePlayer.koRecoveryTarget = 4;
        activePlayer.koTurnsSpent = 0;
        pushLog(state, 'info', {
          'zh-TW': `💫 ${activePlayer.name} 復甦判定骰出 ${roll}，滿血七成復活（HP ${activePlayer.hp}）！`,
          en: `💫 ${activePlayer.name} rolled ${roll} and revived with ${activePlayer.hp} HP!`,
          ja: `💫 ${activePlayer.name} が復活ダイス${roll}で復帰（HP ${activePlayer.hp}）！`,
        });
      } else {
        activePlayer.koRecoveryTarget = Math.max(3, activePlayer.koRecoveryTarget - 1);
        pushLog(state, 'info', {
          'zh-TW': `💤 ${activePlayer.name} 復甦判定骰出 ${roll}（未達門檻），下回合門檻降至 ${activePlayer.koRecoveryTarget}+！`,
          en: `💤 ${activePlayer.name} rolled ${roll} (failed recovery; next threshold ${activePlayer.koRecoveryTarget}+).`,
          ja: `💤 ${activePlayer.name} の復活判定は${roll}で失敗（次回目標 ${activePlayer.koRecoveryTarget}+）。`,
        });
      }
      advanceToNextTurn(state);
      return state;
    }

    case 'use_skill': {
      if (activePlayer.id !== playerId) return state;
      if (handleUseSkill(state, activePlayer, action)) {
        state.actionSeq += 1;
      }
      return state;
    }

    case 'play_card': {
      if (activePlayer.id !== playerId) return state;
      if (handlePlayCard(state, activePlayer, action)) {
        state.actionSeq += 1;
      }
      return state;
    }

    case 'cancel_target': {
      if (state.phase !== 'choose_target' || activePlayer.id !== playerId) return state;
      state.actionSeq += 1;
      state.pendingTarget = null;
      state.phase = 'turn_start';
      return state;
    }

    case 'roll_move': {
      if (state.phase !== 'turn_start' || activePlayer.id !== playerId || activePlayer.isKo) {
        return state;
      }
      state.actionSeq += 1;
      state.statusBanner = null;
      let dice: number[];
      if (activePlayer.fixedMoveValue !== null) {
        dice = [activePlayer.fixedMoveValue];
        activePlayer.fixedMoveValue = null;
      } else {
        const diceCount = 1 + activePlayer.extraRollDice;
        activePlayer.extraRollDice = 0;
        dice = [];
        for (let i = 0; i < diceCount; i++) {
          dice.push(rollDie(state, 6));
        }
      }
      const rawTotal = dice.reduce((sum, d) => sum + d, 0);
      const steps = Math.max(1, rawTotal - activePlayer.movePenalty);
      activePlayer.movePenalty = 0;

      state.lastDiceRoll = {
        seq: state.actionSeq,
        rollerId: activePlayer.id,
        purpose: 'move',
        dice,
        total: steps,
      };
      state.stepsRemaining = steps;
      state.lastMovePath = [activePlayer.tileId];
      state.phase = 'moving';
      return state;
    }

    case 'step_move': {
      if (state.phase !== 'moving' || activePlayer.id !== playerId) return state;
      state.actionSeq += 1;
      if (state.stepsRemaining <= 0) {
        resolveLandingTile(state, activePlayer);
        return state;
      }
      const curTile = getTileById(activePlayer.tileId, state.mapId);
      if (curTile.next.length >= 2) {
        state.phase = 'choose_branch';
        state.pendingBranch = {
          playerId: activePlayer.id,
          fromTileId: curTile.id,
          options: [...curTile.next],
          stepsRemaining: state.stepsRemaining,
        };
        return state;
      }
      enterTileStep(state, activePlayer, curTile.next[0]);
      return state;
    }

    case 'choose_branch': {
      if (
        state.phase !== 'choose_branch' ||
        !state.pendingBranch ||
        activePlayer.id !== playerId
      ) {
        return state;
      }
      if (!state.pendingBranch.options.includes(action.nextTileId)) {
        return state;
      }
      state.actionSeq += 1;
      state.pendingBranch = null;
      state.phase = 'moving';
      enterTileStep(state, activePlayer, action.nextTileId);
      return state;
    }

    case 'respond_levelup': {
      if (
        state.phase !== 'prompt_levelup' ||
        !state.pendingLevelUp ||
        activePlayer.id !== playerId
      ) {
        return state;
      }
      state.actionSeq += 1;
      const prompt = state.pendingLevelUp;
      state.pendingLevelUp = null;

      if (action.accept && activePlayer.coins >= prompt.cost && activePlayer.level < 3) {
        activePlayer.coins -= prompt.cost;
        activePlayer.level += 1;
        activePlayer.levelUpDiscountPct = 0;
        pushLog(state, 'coin', {
          'zh-TW': `⭐ ${activePlayer.name} 消耗 ${prompt.cost} 星幣升星成功，晉升至 Lv.${activePlayer.level}！`,
          en: `⭐ ${activePlayer.name} spent ${prompt.cost} coins to reach Lv.${activePlayer.level}!`,
          ja: `⭐ ${activePlayer.name} が${prompt.cost}コインで Lv.${activePlayer.level} にレベルアップ！`,
        });
        if (activePlayer.level >= 3) {
          finishGame(state, activePlayer.id);
          return state;
        }
      }

      // If triggered before roll_move (via star_warp), return to turn_start so player still rolls!
      if (state.lastMovePath.length === 0) {
        state.phase = 'turn_start';
        return state;
      }
      checkPostHomeTriggers(state, activePlayer);
      return state;
    }

    case 'respond_duel': {
      if (
        state.phase !== 'prompt_duel' ||
        !state.pendingDuel ||
        activePlayer.id !== playerId
      ) {
        return state;
      }
      state.actionSeq += 1;
      const prompt = state.pendingDuel;
      state.pendingDuel = null;
      if (action.accept) {
        const defender = getPlayer(state, prompt.defenderId);
        if (defender && !defender.isKo) {
          pushLog(state, 'combat', {
            'zh-TW': `⚔️ ${activePlayer.name} 向 ${defender.name} 發起星穹決鬥！`,
            en: `⚔️ ${activePlayer.name} challenged ${defender.name} to a Dice Duel!`,
            ja: `⚔️ ${activePlayer.name} が ${defender.name} にダイス決闘を挑んだ！`,
          });
          startPlayerCombat(state, activePlayer, defender.id, false);
          return state;
        }
      }
      checkPostDuelTriggers(state, activePlayer);
      return state;
    }

    case 'shop_buy': {
      if (
        state.phase !== 'choose_shop' ||
        !state.pendingShop ||
        activePlayer.id !== playerId
      ) {
        return state;
      }
      const offer = state.pendingShop.items.find((i) => i.cardId === action.cardId);
      if (
        !offer ||
        activePlayer.coins < offer.price ||
        activePlayer.hand.length >= getMaxHandSize(activePlayer)
      ) {
        return state;
      }
      state.actionSeq += 1;
      activePlayer.coins -= offer.price;
      activePlayer.hand.push(offer.cardId);
      const cardDef = getCardDef(offer.cardId);
      pushLog(state, 'coin', {
        'zh-TW': `🛍️ ${activePlayer.name} 花費 ${offer.price} 星幣購入【${cardDef.name['zh-TW']}】！`,
        en: `🛍️ ${activePlayer.name} bought [${cardDef.name.en}] for ${offer.price} coins!`,
        ja: `🛍️ ${activePlayer.name} が${offer.price}コインで【${cardDef.name.ja}】を購入！`,
      });
      state.pendingShop = null;
      advanceToNextTurn(state);
      return state;
    }

    case 'shop_close': {
      if (state.phase !== 'choose_shop' || activePlayer.id !== playerId) return state;
      state.actionSeq += 1;
      state.pendingShop = null;
      advanceToNextTurn(state);
      return state;
    }

    case 'spin_roulette': {
      if (
        state.phase !== 'roulette' ||
        !state.pendingRoulette ||
        state.pendingRoulette.spun ||
        state.pendingRoulette.playerId !== playerId
      ) {
        return state;
      }
      state.actionSeq += 1;
      const outcomeIndex = nextInt(state, 0, ROULETTE_SLICES.length - 1);
      const slice = ROULETTE_SLICES[outcomeIndex];
      const resultText = executeRouletteOutcome(state, activePlayer, slice.id);
      state.pendingRoulette.spun = true;
      state.pendingRoulette.outcomeIndex = outcomeIndex;
      state.pendingRoulette.outcomeId = slice.id;
      state.pendingRoulette.resultText = resultText;
      state.statusBanner = {
        'zh-TW': `【${activePlayer.name}】輪盤開出：${slice.icon} ${slice.label['zh-TW']}！`,
        en: `【${activePlayer.name}】Roulette: ${slice.icon} ${slice.label.en}!`,
        ja: `【${activePlayer.name}】ルーレット：${slice.icon} ${slice.label.ja}！`,
      };
      pushLog(state, 'event', resultText);
      return state;
    }

    case 'acknowledge_roulette': {
      if (
        state.phase !== 'roulette' ||
        !state.pendingRoulette ||
        !state.pendingRoulette.spun ||
        state.pendingRoulette.playerId !== playerId
      ) {
        return state;
      }
      state.actionSeq += 1;
      state.pendingRoulette = null;
      state.statusBanner = null;
      advanceToNextTurn(state);
      return state;
    }

    case 'choose_fortune': {
      if (
        state.phase !== 'fortune' ||
        !state.pendingFortune ||
        state.pendingFortune.playerId !== playerId ||
        state.pendingFortune.chosenIndex !== null
      ) {
        return state;
      }
      const option = state.pendingFortune.options?.[action.optionIndex];
      if (!option) return state;
      state.actionSeq += 1;
      applyFortuneOptionEffect(state, activePlayer, option);
      state.pendingFortune.chosenIndex = action.optionIndex;
      state.pendingFortune = null;
      state.statusBanner = null;
      advanceToNextTurn(state);
      return state;
    }

    case 'acknowledge_fortune': {
      if (
        state.phase !== 'fortune' ||
        !state.pendingFortune ||
        state.pendingFortune.playerId !== playerId
      ) {
        return state;
      }
      state.actionSeq += 1;
      if (state.pendingFortune.chosenIndex === null) {
        const tarot = FORTUNE_TAROT_DECK.find(
          (t) => t.tarotName.en === state.pendingFortune!.tarotName.en
        );
        if (tarot) {
          applyTarotFallbackEffect(state, activePlayer, tarot);
        } else if (state.pendingFortune.options?.[0]) {
          applyFortuneOptionEffect(state, activePlayer, state.pendingFortune.options[0]);
        }
      }
      state.pendingFortune = null;
      state.statusBanner = null;
      advanceToNextTurn(state);
      return state;
    }

    case 'acknowledge_gift': {
      if (
        state.phase !== 'gift_box' ||
        !state.pendingGiftBox ||
        state.pendingGiftBox.playerId !== playerId
      ) {
        return state;
      }
      state.actionSeq += 1;
      state.pendingGiftBox = null;
      state.statusBanner = null;
      advanceToNextTurn(state);
      return state;
    }

    case 'minigame_move': {
      if (state.phase !== 'minigame' || !state.pendingMiniGame) return state;
      const mg = state.pendingMiniGame;
      if (mg.playerId !== playerId || mg.outcome !== 'pending') return state;
      const actor = getPlayer(state, mg.playerId);
      if (!actor) return state;

      state.actionSeq += 1;

      if (mg.kind === 'rps') {
        const validRps: RpsChoice[] = ['rock', 'paper', 'scissors'];
        const pChoice: RpsChoice =
          action.rpsChoice && validRps.includes(action.rpsChoice)
            ? action.rpsChoice
            : pickOne(state, validRps);
        const oChoice = pickOne(state, validRps);
        mg.playerRps = pChoice;
        mg.opponentRps = oChoice;

        const wins =
          (pChoice === 'rock' && oChoice === 'scissors') ||
          (pChoice === 'paper' && oChoice === 'rock') ||
          (pChoice === 'scissors' && oChoice === 'paper');

        if (pChoice === oChoice) {
          mg.outcome = 'draw';
          mg.coinsDelta = 6;
          actor.coins += 6;
          actor.stats.coinsEarned += 6;
          mg.summary = {
            'zh-TW': `🤝 平手！${actor.name} 獲得安慰獎 +6 星幣！`,
            en: `🤝 It's a draw! ${actor.name} pocketed +6 coins!`,
            ja: `🤝 あいこ！${actor.name} は+6コイン獲得！`,
          };
        } else if (wins) {
          mg.outcome = 'win';
          mg.coinsDelta = 14;
          actor.coins += 14;
          actor.stats.coinsEarned += 14;
          const drawn = drawCards(state, actor, 1);
          mg.cardsRewarded = drawn.length;
          mg.summary = {
            'zh-TW': `🏆 猜拳勝利！${actor.name} 贏得 +14 星幣${drawn.length > 0 ? '與 1 張牌' : ''}！`,
            en: `🏆 Victory! ${actor.name} won +14 coins${drawn.length > 0 ? ' & 1 card' : ''}!`,
            ja: `🏆 じゃんけん勝利！${actor.name} は+14コイン${drawn.length > 0 ? '＆1枚' : ''}獲得！`,
          };
        } else {
          mg.outcome = 'lose';
          const lost = Math.min(actor.coins, 4);
          mg.coinsDelta = -lost;
          actor.coins -= lost;
          mg.summary = {
            'zh-TW': `💦 猜拳落敗！${actor.name} 支付 -${lost} 星幣！`,
            en: `💦 Defeat! ${actor.name} lost -${lost} coins!`,
            ja: `💦 敗北… ${actor.name} は-${lost}コイン失った！`,
          };
        }
        pushLog(state, 'event', mg.summary);
        return state;
      }

      // OOXX (Tic-Tac-Toe)
      if (mg.kind === 'ooxx' && mg.board) {
        const board = mg.board;
        const lines: [number, number, number][] = [
          [0, 1, 2], [3, 4, 5], [6, 7, 8],
          [0, 3, 6], [1, 4, 7], [2, 5, 8],
          [0, 4, 8], [2, 4, 6],
        ];
        const checkWinner = (b: Array<'O' | 'X' | null>): 'O' | 'X' | null => {
          for (const [a, bb, c] of lines) {
            if (b[a] && b[a] === b[bb] && b[a] === b[c]) return b[a];
          }
          return null;
        };

        const emptyCells = board
          .map((v, i) => (v === null ? i : -1))
          .filter((i) => i >= 0);
        if (emptyCells.length === 0) return state;

        const chosenCell =
          typeof action.cellIndex === 'number' &&
          action.cellIndex >= 0 &&
          action.cellIndex < 9 &&
          board[action.cellIndex] === null
            ? action.cellIndex
            : pickOne(state, emptyCells);

        board[chosenCell] = 'O';

        const resolveOoxx = (outcome: 'win' | 'draw' | 'lose') => {
          mg.outcome = outcome;
          if (outcome === 'win') {
            mg.coinsDelta = 18;
            actor.coins += 18;
            actor.stats.coinsEarned += 18;
            const drawn = drawCards(state, actor, 1);
            mg.cardsRewarded = drawn.length;
            mg.summary = {
              'zh-TW': `🏆 井字棋完勝！${actor.name} 豪取 +18 星幣${drawn.length > 0 ? '與 1 張牌' : ''}！`,
              en: `🏆 Tic-Tac-Toe Victory! ${actor.name} won +18 coins${drawn.length > 0 ? ' & 1 card' : ''}!`,
              ja: `🏆 ○×ゲーム勝利！${actor.name} は+18コイン${drawn.length > 0 ? '＆1枚' : ''}獲得！`,
            };
          } else if (outcome === 'draw') {
            mg.coinsDelta = 8;
            actor.coins += 8;
            actor.stats.coinsEarned += 8;
            mg.summary = {
              'zh-TW': `🤝 井字棋平局！${actor.name} 獲得 +8 星幣！`,
              en: `🤝 Tic-Tac-Toe Draw! ${actor.name} gained +8 coins!`,
              ja: `🤝 ○×ゲーム引き分け！${actor.name} は+8コイン獲得！`,
            };
          } else {
            const lost = Math.min(actor.coins, 4);
            mg.coinsDelta = -lost;
            actor.coins -= lost;
            mg.summary = {
              'zh-TW': `💦 井字棋落敗！${actor.name} 失去 -${lost} 星幣！`,
              en: `💦 Tic-Tac-Toe Defeat! ${actor.name} lost -${lost} coins!`,
              ja: `💦 ○×ゲーム敗北… ${actor.name} は-${lost}コイン失った！`,
            };
          }
          pushLog(state, 'event', mg.summary);
        };

        if (checkWinner(board) === 'O') {
          resolveOoxx('win');
          return state;
        }
        const remAfterPlayer = board
          .map((v, i) => (v === null ? i : -1))
          .filter((i) => i >= 0);
        if (remAfterPlayer.length === 0) {
          resolveOoxx('draw');
          return state;
        }

        let aiCell: number | null = null;
        for (const c of remAfterPlayer) {
          board[c] = 'X';
          if (checkWinner(board) === 'X') {
            aiCell = c;
            board[c] = null;
            break;
          }
          board[c] = null;
        }
        if (aiCell === null && nextInt(state, 0, 99) < 65) {
          for (const c of remAfterPlayer) {
            board[c] = 'O';
            if (checkWinner(board) === 'O') {
              aiCell = c;
              board[c] = null;
              break;
            }
            board[c] = null;
          }
        }
        if (aiCell === null) {
          aiCell = pickOne(state, remAfterPlayer);
        }
        board[aiCell] = 'X';

        if (checkWinner(board) === 'X') {
          resolveOoxx('lose');
          return state;
        }
        if (board.every((v) => v !== null)) {
          resolveOoxx('draw');
          return state;
        }
      }
      return state;
    }

    case 'minigame_acknowledge': {
      if (state.phase !== 'minigame' || !state.pendingMiniGame) return state;
      if (state.pendingMiniGame.playerId !== playerId) return state;
      if (state.pendingMiniGame.outcome === 'pending') return state;
      state.actionSeq += 1;
      state.pendingMiniGame = null;
      state.statusBanner = null;
      advanceToNextTurn(state);
      return state;
    }

    case 'combat_attacker_roll': {
      if (state.phase !== 'combat' || !state.activeCombat) return state;
      const combat = state.activeCombat;
      if (
        combat.step !== 'attacker_card' ||
        combat.attackerIsMob ||
        combat.attackerId !== playerId
      ) {
        return state;
      }
      const attacker = getPlayer(state, combat.attackerId);
      if (!attacker) return state;

      let cardBonus = 0;
      if (action.cardId && COMBAT_ATK_CARD_IDS.includes(action.cardId)) {
        if (removeCardFromHand(attacker, action.cardId)) {
          combat.attackerCard = action.cardId;
          attacker.stats.cardsPlayed += 1;
          cardBonus = action.cardId === 'atk_boost_3' ? 3 : 2;
        }
      }

      const atkChar = getCharacterDef(attacker.characterId);
      state.actionSeq += 1;
      const baseDice = rollDie(state, 6);
      let skillBonus = attacker.tempAtkBonus;

      const defenderPlayer = combat.defenderIsMob
        ? undefined
        : getPlayer(state, combat.defenderId);

      // ChatGPT Passive: +1 ATK when attacking a player with more coins
      if (
        attacker.characterId === 'chatgpt' &&
        defenderPlayer &&
        defenderPlayer.coins > attacker.coins
      ) {
        skillBonus += 1;
      }

      // Grok Passive: natural 6 grants +2 total & steals 4 coins!
      if (attacker.characterId === 'grok' && baseDice === 6) {
        skillBonus += 2;
        combat.coinsTransferred += applyGrokNat6Bonus(attacker, defenderPlayer);
      }

      const total = Math.max(1, baseDice + atkChar.atk + cardBonus + skillBonus);
      combat.attackRoll = {
        baseDice,
        statBonus: atkChar.atk,
        cardBonus,
        skillBonus,
        total,
        naturalSix: baseDice === 6,
      };
      state.lastDiceRoll = {
        seq: state.actionSeq,
        rollerId: attacker.id,
        purpose: 'combat_atk',
        dice: [baseDice],
        total,
      };

      if (combat.defenderIsMob) {
        const mob = getMob(state, combat.defenderId);
        if (mob) {
          resolveCombatAgainstMob(state, combat, attacker, mob);
        } else {
          combat.step = 'resolved';
        }
      } else {
        combat.step = 'defender_choice';
      }
      return state;
    }

    case 'combat_defender_respond': {
      if (state.phase !== 'combat' || !state.activeCombat) return state;
      const combat = state.activeCombat;
      if (
        combat.step !== 'defender_choice' ||
        combat.defenderIsMob ||
        combat.defenderId !== playerId ||
        !combat.attackRoll
      ) {
        return state;
      }
      const defender = getPlayer(state, combat.defenderId);
      if (!defender) return state;

      const attackerPlayer = combat.attackerIsMob
        ? undefined
        : getPlayer(state, combat.attackerId);
      const attackerMob = combat.attackerIsMob
        ? getMob(state, combat.attackerId)
        : undefined;
      const attackerName = attackerPlayer
        ? attackerPlayer.name
        : attackerMob?.name['zh-TW'] ?? 'Boss';
      const attackerNameEn = attackerPlayer
        ? attackerPlayer.name
        : attackerMob?.name.en ?? 'Boss';
      const attackerNameJa = attackerPlayer
        ? attackerPlayer.name
        : attackerMob?.name.ja ?? 'ボス';

      // Option 1: Smoke Escape
      if (action.action === 'escape') {
        if (!removeCardFromHand(defender, 'smoke_escape')) {
          return state;
        }
        state.actionSeq += 1;
        combat.defenderAction = 'escape';
        combat.defenderCard = 'smoke_escape';
        defender.stats.cardsPlayed += 1;
        combat.escaped = true;
        combat.damageToDefender = 0;
        combat.damageToAttacker = 0;
        combat.step = 'resolved';
        combat.summary = {
          'zh-TW': `💨 ${defender.name} 使用【煙霧脫逃】全身而退！`,
          en: `💨 ${defender.name} used [Smoke Escape] and slipped away unharmed!`,
          ja: `💨 ${defender.name} が【煙幕エスケープ】で無傷離脱！`,
        };
        pushLog(state, 'combat', combat.summary);
        return state;
      }

      const defChar = getCharacterDef(defender.characterId);
      state.actionSeq += 1;

      if (action.action === 'evade') {
        combat.defenderAction = 'evade';
        const baseDice = rollDie(state, 6);
        let skillBonus = 0;
        if (defender.characterId === 'grok' && baseDice === 6) {
          skillBonus += 2;
          combat.coinsTransferred += applyGrokNat6Bonus(defender, attackerPlayer);
        }
        const evaTotal = baseDice + defChar.eva + skillBonus;
        combat.defenseRoll = {
          baseDice,
          statBonus: defChar.eva,
          cardBonus: 0,
          skillBonus,
          total: evaTotal,
          naturalSix: baseDice === 6,
        };
        state.lastDiceRoll = {
          seq: state.actionSeq,
          rollerId: defender.id,
          purpose: 'combat_eva',
          dice: [baseDice],
          total: evaTotal,
        };
        combat.damageToDefender =
          evaTotal > combat.attackRoll.total ? 0 : combat.attackRoll.total;
      } else {
        // Defend
        combat.defenderAction = 'defend';
        let cardBonus = 0;
        if (
          action.cardId &&
          (action.cardId === 'def_boost_2' ||
            action.cardId === 'def_boost_3' ||
            action.cardId === 'counter_surge' ||
            action.cardId === 'quantum_dodge')
        ) {
          if (removeCardFromHand(defender, action.cardId)) {
            combat.defenderCard = action.cardId;
            defender.stats.cardsPlayed += 1;
            if (action.cardId === 'def_boost_2' || action.cardId === 'quantum_dodge') cardBonus = 2;
            if (action.cardId === 'def_boost_3') cardBonus = 3;
          }
        }
        const baseDice = rollDie(state, 6);
        let skillBonus = 0;
        if (defender.characterId === 'grok' && baseDice === 6) {
          skillBonus += 2;
          combat.coinsTransferred += applyGrokNat6Bonus(defender, attackerPlayer);
        }
        const defTotal = baseDice + defChar.def + cardBonus + skillBonus;
        combat.defenseRoll = {
          baseDice,
          statBonus: defChar.def,
          cardBonus,
          skillBonus,
          total: defTotal,
          naturalSix: baseDice === 6,
        };
        state.lastDiceRoll = {
          seq: state.actionSeq,
          rollerId: defender.id,
          purpose: 'combat_def',
          dice: [baseDice],
          total: defTotal,
        };
        combat.damageToDefender = Math.max(1, combat.attackRoll.total - defTotal);
      }

      // Apply damage to defender
      const defRes = applyDamageToPlayer(
        defender,
        combat.damageToDefender,
        attackerPlayer
      );
      if (
        attackerPlayer &&
        combat.attackerCard === 'vampiric_blade' &&
        combat.damageToDefender > 0
      ) {
        attackerPlayer.hp = Math.min(attackerPlayer.maxHp, attackerPlayer.hp + 2);
      }
      if (!defRes.ko && combat.defenderCard === 'quantum_dodge') {
        defender.coins += 5;
        defender.stats.coinsEarned += 5;
      }
      if (defRes.ko) {
        combat.koVictimId = defender.id;
        combat.coinsTransferred += defRes.coinsTransferred;
        if (attackerPlayer) {
          attackerPlayer.stats.duelsWon += 1;
        }
        combat.step = 'resolved';
        combat.summary = {
          'zh-TW': `💥 ${attackerName} 擊倒了 ${defender.name}（-${combat.damageToDefender} HP），奪取 ${defRes.coinsTransferred} 星幣！`,
          en: `💥 ${attackerNameEn} KO’d ${defender.name} (-${combat.damageToDefender} HP), taking ${defRes.coinsTransferred} coins!`,
          ja: `💥 ${attackerNameJa} が ${defender.name} をKO（-${combat.damageToDefender} HP）、${defRes.coinsTransferred}コイン奪取！`,
        };
        pushLog(state, attackerMob?.isBoss ? 'boss' : 'combat', combat.summary);
        return state;
      }

      // Defender survived -> Counter-Attack!
      const counterAtkDice = rollDie(state, 6);
      const counterCardBonus = combat.defenderCard === 'counter_surge' ? 3 : 0;
      let counterSkillBonus = 0;
      if (defender.characterId === 'grok' && counterAtkDice === 6) {
        counterSkillBonus += 2;
        combat.coinsTransferred += applyGrokNat6Bonus(defender, attackerPlayer);
      }
      const counterAtkTotal = Math.max(
        1,
        counterAtkDice + defChar.atk + counterCardBonus + counterSkillBonus
      );
      combat.counterAttackRoll = {
        baseDice: counterAtkDice,
        statBonus: defChar.atk,
        cardBonus: counterCardBonus,
        skillBonus: counterSkillBonus,
        total: counterAtkTotal,
        naturalSix: counterAtkDice === 6,
      };

      const counterDefDice = rollDie(state, 6);
      let attackerDefStat = attackerMob ? attackerMob.def : 0;
      let attackerCounterSkill = 0;
      if (attackerPlayer) {
        attackerDefStat = getCharacterDef(attackerPlayer.characterId).def;
        if (attackerPlayer.characterId === 'grok' && counterDefDice === 6) {
          attackerCounterSkill += 2;
          combat.coinsTransferred += applyGrokNat6Bonus(attackerPlayer, defender);
        }
      }
      const counterDefTotal = counterDefDice + attackerDefStat + attackerCounterSkill;
      combat.counterDefenseRoll = {
        baseDice: counterDefDice,
        statBonus: attackerDefStat,
        cardBonus: 0,
        skillBonus: attackerCounterSkill,
        total: counterDefTotal,
        naturalSix: counterDefDice === 6,
      };

      const counterDmg = Math.max(1, counterAtkTotal - counterDefTotal);
      combat.damageToAttacker = counterDmg;

      if (attackerPlayer) {
        const atkRes = applyDamageToPlayer(attackerPlayer, counterDmg, defender);
        if (atkRes.ko) {
          combat.koVictimId = attackerPlayer.id;
          combat.coinsTransferred += atkRes.coinsTransferred;
          defender.stats.duelsWon += 1;
          combat.summary = {
            'zh-TW': `⚡ ${defender.name} 精彩反殺 ${attackerPlayer.name}（反擊 ${counterDmg} 傷），反奪 ${atkRes.coinsTransferred} 星幣！`,
            en: `⚡ ${defender.name} counter-KO’d ${attackerPlayer.name} (${counterDmg} dmg) and seized ${atkRes.coinsTransferred} coins!`,
            ja: `⚡ ${defender.name} が逆襲KO（${counterDmg}ダメージ）で${atkRes.coinsTransferred}コイン獲得！`,
          };
        } else {
          combat.summary = {
            'zh-TW': `⚔️ 決鬥交鋒：${defender.name} 受傷 ${combat.damageToDefender}，反擊 ${attackerPlayer.name} ${counterDmg} 傷！`,
            en: `⚔️ Clash settled: ${defender.name} took ${combat.damageToDefender} dmg, countered ${attackerPlayer.name} for ${counterDmg} dmg!`,
            ja: `⚔️ 決闘決着：${defender.name} -${combat.damageToDefender} HP、反撃で -${counterDmg} HP！`,
          };
        }
      } else if (attackerMob) {
        attackerMob.hp = Math.max(0, attackerMob.hp - counterDmg);
        if (attackerMob.isBoss) {
          defender.stats.bossHits += 1;
        }
        if (attackerMob.hp === 0) {
          combat.koVictimId = attackerMob.id;
          defender.coins += attackerMob.rewardCoins;
          defender.stats.coinsEarned += attackerMob.rewardCoins;
          defender.stats.duelsWon += 1;
          const drawn = drawCards(state, defender, attackerMob.rewardCards);
          combat.coinsTransferred += attackerMob.rewardCoins;
          combat.cardsRewarded = drawn.length;
          state.mobs = state.mobs.filter((m) => m.id !== attackerMob.id);
          combat.summary = {
            'zh-TW': `🏆 ${defender.name} 反擊擊敗【${attackerMob.name['zh-TW']}】，獲得 +${attackerMob.rewardCoins} 星幣與 ${drawn.length} 張牌！`,
            en: `🏆 ${defender.name} ${attackerMob.isBoss ? BOSS_DEFEAT_MARKER_EN : `defeated ${attackerMob.name.en}`} on counter, winning +${attackerMob.rewardCoins} coins & ${drawn.length} card(s)!`,
            ja: `🏆 ${defender.name} が反撃で【${attackerMob.name.ja}】を撃破！+${attackerMob.rewardCoins}コイン！`,
          };
        } else {
          combat.summary = {
            'zh-TW': `🔥 ${defender.name} 頂住 ${attackerName} 突襲（-${combat.damageToDefender} HP）並反擊 ${counterDmg} 傷！`,
            en: `🔥 ${defender.name} survived ${attackerNameEn} (-${combat.damageToDefender} HP) and countered for ${counterDmg} dmg!`,
            ja: `🔥 ${defender.name} が${attackerNameJa}の襲撃を耐え（-${combat.damageToDefender} HP）、${counterDmg}反撃！`,
          };
        }
      }

      combat.step = 'resolved';
      pushLog(state, attackerMob?.isBoss ? 'boss' : 'combat', combat.summary);
      return state;
    }

    case 'combat_acknowledge': {
      if (state.phase !== 'combat' || !state.activeCombat) return state;
      const combat = state.activeCombat;
      if (combat.step !== 'resolved') return state;

      const actor = getActorPlayerIdForPhase(state);
      const allowedAck =
        playerId === actor ||
        playerId === activePlayer.id ||
        playerId === combat.attackerId ||
        playerId === combat.defenderId;
      if (!allowedAck) return state;

      state.actionSeq += 1;
      const wasBossAmbush = combat.attackerIsMob;
      state.activeCombat = null;

      if (wasBossAmbush) {
        // Round-end Boss Ambush already transitioned activePlayerIndex for the new turn
        state.phase = activePlayer.isKo ? 'recovery_roll' : 'turn_start';
        return state;
      }

      if (!activePlayer.isKo && state.stepsRemaining > 0) {
        state.phase = 'moving';
        return state;
      }

      advanceToNextTurn(state);
      return state;
    }

    default:
      return state;
  }
}
