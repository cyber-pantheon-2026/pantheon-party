/**
 * Pantheon Party 3D — Shared Deterministic Types & Multiplayer Protocol Contract
 * Used by:
 *   1) shared/ (56-tile multi-loop board, roulette/fortune/gift/shop/combat/AI rule engine)
 *   2) src/    (Three.js 3D board + Post-Processing + Astral Party Pop HUD + 2D Cut-Ins)
 *   3) worker/ (Cloudflare Workers + Durable Objects room server)
 */

export type Locale = 'zh-TW' | 'en' | 'ja';

export interface LocalizedText {
  'zh-TW': string;
  en: string;
  ja: string;
}

export type CharacterId = 'gemini' | 'chatgpt' | 'claude' | 'grok' | 'deepseek';

export type MapId = 'starlight-temple' | 'quantum-lab';

export type LevelUpCostMultiplier = 0.5 | 1 | 2 | 3;

export interface MatchSettings {
  mapId: MapId;
  bossEnabled: boolean;
  levelUpCostMultiplier: LevelUpCostMultiplier;
}

export type SkinId =
  | 'default'
  | 'gemini_astral_sovereign'
  | 'gemini_celestial_archon'
  | 'chatgpt_gilded_empress'
  | 'chatgpt_cyber_valkyrie'
  | 'claude_golden_seraph'
  | 'claude_void_saintess'
  | 'grok_crimson_eclipse'
  | 'grok_phantom_monarch'
  | 'deepseek_quantum_oracle'
  | 'deepseek_abyssal_singularity';

export interface CharacterDef {
  id: CharacterId;
  name: LocalizedText;
  title: LocalizedText;
  accentColor: string;
  secondaryColor: string;
  portrait: string;
  chibi: string;
  /** Optional v2 Astral Party pop-art assets (gracefully fall back to portrait/chibi) */
  standeeV2?: string;
  avatarV2?: string;
  hudPortraitV2?: string;
  maxHp: number;
  atk: number;
  def: number;
  eva: number;
  skillCooldown: number;
  activeSkillName: LocalizedText;
  activeSkillDesc: LocalizedText;
  passiveSkillName: LocalizedText;
  passiveSkillDesc: LocalizedText;
}

export type TileType =
  | 'home'        // 升星之家 (Level-Up Pad)
  | 'coins_plus'  // 星幣+ 格
  | 'coins_minus' // 星幣- 扣錢格
  | 'draw'        // 抽牌格
  | 'event'       // 隨機事件格
  | 'warp'        // 傳送門格
  | 'trap'        // 陷阱格 (自然陷阱或玩家埋設)
  | 'mob'         // 野怪遭遇格
  | 'duel'        // 強襲決鬥格
  | 'heal'        // 恢復神社格
  | 'shop'        // 商店格
  | 'roulette'    // 命運大輪盤格 (NEW 3D v2!)
  | 'fortune'     // 占卜塔羅格 (NEW 3D v2!)
  | 'gift';       // 派對禮物箱格 (NEW 3D v2!)

export type BoardZone = 'astral_ring' | 'inner_sanctum' | 'chaos_bridge' | 'starlight_plaza';

export interface TileNode {
  id: number;
  /** Normalized board X coordinate in [0..1000] (mapped cleanly into 3D world X) */
  x: number;
  /** Normalized board Y coordinate in [0..680] (mapped cleanly into 3D world Z) */
  y: number;
  /** Optional 3D elevation offset in world units (0 = main deck, >0 = overpass bridge!) */
  elevation?: number;
  type: TileType;
  /** Outgoing directed tile IDs. Length >= 2 marks an interactive fork/branch! */
  next: number[];
  /** Optional warp destination tile ID for 'warp' tiles */
  warpTo?: number;
  /** Home seat owner index (0..3) for visual flair on home tiles */
  homeSeat?: number;
  zone: BoardZone;
  label?: LocalizedText;
}

export type CardCategory = 'action' | 'trap' | 'combat_atk' | 'combat_def' | 'combat_util';

export type CardTargetMode = 'none' | 'rival' | 'tile' | 'dice_value';

export type CardId =
  | 'dash_double'     // 雙倍移動骰 (2d6)
  | 'precision_dice'  // 指定步數骰 (1~6 任選)
  | 'star_warp'       // 跨格傳送至最近升星之家
  | 'chaos_swap'      // 強制與對手換位
  | 'coin_heist'      // 搶劫指定對手 6~10 星幣
  | 'bomb_trap'       // 埋設高爆炸彈陷阱 (-3 HP)
  | 'tax_trap'        // 埋設星幣扣稅陷阱 (-10 幣給埋設者)
  | 'global_tax'      // 全場大混亂：全體扣 5 幣或位置重洗
  | 'heal_elixir'     // 恢復 +4 HP 並淨化狀態
  | 'draw_feast'      // 立刻抽 2 張牌並獲得 4 星幣
  | 'snipe_bolt'      // 遠程狙擊指定對手 -2 HP
  | 'emp_jam'         // 干擾對手：棄掉目標 1 張牌並使其下回合移動 -2
  | 'atk_boost_2'     // 戰鬥攻擊骰 +2
  | 'atk_boost_3'     // 戰鬥攻擊骰 +3（超載）
  | 'def_boost_2'     // 戰鬥防禦骰 +2
  | 'def_boost_3'     // 戰鬥防禦骰 +3（聖盾）
  | 'counter_surge'   // 戰鬥反擊強化：若存活反擊時 ATK +3
  | 'smoke_escape'    // 煙霧脫逃：直接脫離戰鬥免傷
  | 'quantum_tunnel'  // 量子穿隧：傳送至指定對手所在格並獲得本回合 ATK +1
  | 'star_shield'     // 星殿壁壘：立刻獲得 +4 護盾並抽 1 張牌
  | 'mirror_drain'    // 鏡像汲取：複製指定對手 1 張手牌並奪取 4 星幣
  | 'freeze_trap'     // 急凍量子陷阱：埋設陷阱，對手踩中 -1 HP 且下回合移動 -3
  | 'vampiric_blade'  // 汲血光刃：戰鬥進攻 +2，造成傷害時回復 +2 HP
  | 'quantum_dodge';  // 量子折躍閃避：戰鬥防禦/閃避 +2，存活獲得 +5 星幣

export type CardArtSlot = 'attack' | 'defend' | 'trap' | 'heist' | 'move' | 'chaos';

export interface CardDef {
  id: CardId;
  category: CardCategory;
  targetMode: CardTargetMode;
  artSlot?: CardArtSlot;
  cost: number;
  icon: string;
  color: string;
  name: LocalizedText;
  description: LocalizedText;
}

export interface TrapState {
  id: string;
  tileId: number;
  ownerPlayerId: string;
  kind: 'bomb' | 'tax' | 'freeze';
  damage?: number;
  coinSteal?: number;
  movePenalty?: number;
}

export interface MobEntity {
  id: string;
  kind: 'slime_bug' | 'rogue_drone' | 'boss_jensen';
  isBoss: boolean;
  name: LocalizedText;
  sprite: string;
  tileId: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  eva: number;
  rewardCoins: number;
  rewardCards: number;
  targetPlayerId?: string;
}

export interface PlayerState {
  id: string;
  seatIndex: number; // 0..3 (always 4-player full room)
  name: string;
  characterId: CharacterId;
  skinId?: SkinId;
  isAi: boolean;
  connected: boolean;
  tileId: number;
  hp: number;
  maxHp: number;
  shield: number;
  coins: number;
  level: number; // 0 -> 1 -> 2 -> 3 (Win!)
  hand: CardId[];
  skillCooldownLeft: number;
  isKo: boolean;
  koRecoveryTarget: number;
  koTurnsSpent: number;
  extraRollDice: number;
  fixedMoveValue: number | null;
  movePenalty: number;
  tempAtkBonus: number;
  bonusWinSteal: number;
  levelUpDiscountPct: number;
  hasUsedSkillThisTurn: boolean;
  hasPlayedActionCardThisTurn: boolean;
  /** Extra turn queued by Fortune Roulette */
  extraTurnQueued?: boolean;
  stats: {
    duelsWon: number;
    koCount: number;
    coinsEarned: number;
    bossHits: number;
    cardsPlayed: number;
    trapsTriggered: number;
  };
}

export type CombatStep = 'attacker_card' | 'defender_choice' | 'resolved';

export interface CombatRollBreakdown {
  baseDice: number;
  statBonus: number;
  cardBonus: number;
  skillBonus: number;
  total: number;
  naturalSix?: boolean;
}

export interface ActiveCombat {
  id: string;
  attackerId: string;
  defenderId: string;
  attackerIsMob: boolean;
  defenderIsMob: boolean;
  tileId: number;
  step: CombatStep;
  attackerCard?: CardId;
  defenderCard?: CardId;
  defenderAction?: 'defend' | 'evade' | 'escape';
  attackRoll?: CombatRollBreakdown;
  defenseRoll?: CombatRollBreakdown;
  damageToDefender: number;
  counterAttackRoll?: CombatRollBreakdown;
  counterDefenseRoll?: CombatRollBreakdown;
  damageToAttacker: number;
  koVictimId?: string;
  coinsTransferred: number;
  cardsRewarded: number;
  escaped?: boolean;
  summary: LocalizedText;
}

export type RouletteOutcomeId =
  | 'jackpot_25'      // 頭獎 +25 星幣
  | 'swap_leader'     // 與第一名強制換位
  | 'robin_hood'      // 全員徵稅均富
  | 'card_rain_3'     // 天降 3 張戰術卡
  | 'summon_jensen'   // 召喚黑皮衣老黃傳送到某人身邊
  | 'meteor_all'      // 隕石雨全場隨機掉血 (-2 HP)
  | 'aegis_shield'    // 獲得 +4 無敵星盾
  | 'extra_roll'      // 命運恩賜：本回合再擲一次骰子！
  | 'party_coins_12'  // 派對灑幣：自己 +14 幣、其餘各 +4 幣
  | 'trap_frenzy';    // 陷阱狂潮：棋盤隨機埋設 3 個陷阱！

export interface RouletteSliceDef {
  id: RouletteOutcomeId;
  color: string;
  icon: string;
  label: LocalizedText;
  description: LocalizedText;
}

export interface PendingRouletteState {
  playerId: string;
  tileId: number;
  spun: boolean;
  outcomeIndex: number | null;
  outcomeId: RouletteOutcomeId | null;
  resultText: LocalizedText | null;
}

export type FortuneGrade = 'daikichi' | 'chukichi' | 'daikyo';

export type EventHostKey = 'oracle_deepseek' | 'dealer_chatgpt' | 'gothic_grok';

export interface FortuneChoiceOption {
  id: string;
  omen: 'good' | 'risk'; // 吉 / 凶
  badge: LocalizedText;  // e.g. '+HP', '+Card', '+15 Coins'
  title: LocalizedText;
  description: LocalizedText;
  artSlot: CardArtSlot;
  icon: string;
  color: string;
  coinsDelta?: number;
  hpDelta?: number;
  shieldDelta?: number;
  drawCards?: number;
}

export interface PendingFortuneState {
  playerId: string;
  tileId: number;
  hostKey: EventHostKey;
  eventTitle: LocalizedText;
  grade: FortuneGrade;
  tarotName: LocalizedText;
  effectText: LocalizedText;
  icon: string;
  color: string;
  /** Interactive 2-choice sandwich cards (Astral Party Fortunetelling / Mystery Deal!) */
  options?: [FortuneChoiceOption, FortuneChoiceOption];
  chosenIndex?: 0 | 1 | null;
}

export type MiniGameKind = 'rps' | 'ooxx';
export type RpsChoice = 'rock' | 'paper' | 'scissors';

export interface PendingMiniGameState {
  playerId: string;
  tileId: number;
  kind: MiniGameKind;
  opponentName: LocalizedText;
  opponentCharacterId: CharacterId;
  // RPS fields
  playerRps?: RpsChoice | null;
  opponentRps?: RpsChoice | null;
  // OOXX (Tic-Tac-Toe) fields: 9 cells, null | 'O' (player) | 'X' (opponent)
  board?: Array<'O' | 'X' | null>;
  // Resolution
  outcome: 'pending' | 'win' | 'draw' | 'lose';
  coinsDelta: number;
  cardsRewarded: number;
  summary: LocalizedText | null;
}

export interface PendingGiftBoxState {
  playerId: string;
  tileId: number;
  rewardKind: 'coins' | 'card' | 'funny_bomb';
  coinsDelta: number;
  cardId?: CardId;
  hpDelta: number;
  title: LocalizedText;
  description: LocalizedText;
}

export interface CutInEvent {
  seq: number;
  kind: 'duel' | 'boss' | 'skill' | 'roulette' | 'fortune';
  actorId: string;
  targetId?: string;
  headline: LocalizedText;
  subline: LocalizedText;
  accentColor: string;
}

export interface PendingBranchChoice {
  playerId: string;
  fromTileId: number;
  options: number[];
  stepsRemaining: number;
}

export interface PendingLevelUpPrompt {
  playerId: string;
  tileId: number;
  nextLevel: number;
  cost: number;
  stepsRemaining: number;
}

export interface PendingDuelPrompt {
  attackerId: string;
  defenderId: string;
  tileId: number;
  stepsRemaining: number;
}

export interface PendingShopOffer {
  playerId: string;
  tileId: number;
  items: { cardId: CardId; price: number }[];
}

export interface PendingTargetSelection {
  playerId: string;
  source: 'card' | 'skill';
  cardId?: CardId;
  mode: 'rival' | 'tile' | 'dice_value' | 'grok_mode';
  validTargetIds: string[];
}

export interface DiceRollEvent {
  seq: number;
  rollerId: string;
  purpose: 'move' | 'recovery' | 'combat_atk' | 'combat_def' | 'combat_eva';
  dice: number[];
  total: number;
}

export interface LogEntry {
  id: number;
  turn: number;
  timestamp: number;
  tone: 'info' | 'coin' | 'combat' | 'skill' | 'event' | 'boss' | 'win';
  text: LocalizedText;
}

export type GamePhase =
  | 'turn_start'
  | 'recovery_roll'
  | 'choose_target'
  | 'moving'
  | 'choose_branch'
  | 'prompt_levelup'
  | 'prompt_duel'
  | 'choose_shop'
  | 'roulette'       // NEW: Fortune Roulette Wheel modal!
  | 'fortune'        // NEW: Fortunetelling Tarot modal!
  | 'gift_box'       // NEW: Party Gift Box reveal modal!
  | 'minigame'       // NEW 2.0: Interactive RPS / OOXX mini-game modal!
  | 'combat'
  | 'game_over';

export interface GameState {
  seed: number;
  rngState: number;
  roomCode: string;
  mapId: MapId;
  settings: MatchSettings;
  turn: number;
  maxTurns: number;
  activePlayerIndex: number; // 0..3
  phase: GamePhase;
  players: PlayerState[];
  mobs: MobEntity[];
  traps: TrapState[];
  stepsRemaining: number;
  lastMovePath: number[];
  lastDiceRoll: DiceRollEvent | null;
  pendingBranch: PendingBranchChoice | null;
  pendingLevelUp: PendingLevelUpPrompt | null;
  pendingDuel: PendingDuelPrompt | null;
  pendingShop: PendingShopOffer | null;
  pendingTarget: PendingTargetSelection | null;
  pendingRoulette: PendingRouletteState | null;
  pendingFortune: PendingFortuneState | null;
  pendingGiftBox: PendingGiftBoxState | null;
  pendingMiniGame: PendingMiniGameState | null;
  lastCutIn: CutInEvent | null;
  statusBanner: LocalizedText | null;
  activeCombat: ActiveCombat | null;
  bossSpawned: boolean;
  winnerId: string | null;
  rankings: string[];
  log: LogEntry[];
  actionSeq: number;
}

export interface RoomSeatInfo {
  seatIndex: number;
  playerId: string;
  name: string;
  characterId: CharacterId;
  skinId?: SkinId;
  isAi: boolean;
  ready: boolean;
  connected: boolean;
}

export interface RoomLobbyState {
  roomCode: string;
  hostPlayerId: string;
  started: boolean;
  seats: RoomSeatInfo[];
}

export type ClientAction =
  | { type: 'roll_move' }
  | { type: 'roll_recovery' }
  | { type: 'use_skill'; targetId?: string; mode?: 'damage' | 'swap' | 'double' | 'fixed'; diceValue?: number }
  | { type: 'play_card'; cardId: CardId; targetId?: string; tileId?: number; diceValue?: number }
  | { type: 'cancel_target' }
  | { type: 'choose_branch'; nextTileId: number }
  | { type: 'step_move' }
  | { type: 'respond_levelup'; accept: boolean }
  | { type: 'respond_duel'; accept: boolean }
  | { type: 'shop_buy'; cardId: CardId }
  | { type: 'shop_close' }
  | { type: 'spin_roulette' }
  | { type: 'acknowledge_roulette' }
  | { type: 'choose_fortune'; optionIndex: 0 | 1 }
  | { type: 'acknowledge_fortune' }
  | { type: 'acknowledge_gift' }
  | { type: 'minigame_move'; rpsChoice?: RpsChoice; cellIndex?: number }
  | { type: 'minigame_acknowledge' }
  | { type: 'combat_attacker_roll'; cardId?: CardId }
  | { type: 'combat_defender_respond'; action: 'defend' | 'evade' | 'escape'; cardId?: CardId }
  | { type: 'combat_acknowledge' };

export type ClientWireMessage =
  | { type: 'join'; name: string; characterId: CharacterId; playerId?: string }
  | { type: 'select_character'; characterId: CharacterId }
  | { type: 'toggle_ready' }
  | { type: 'start_game' }
  | { type: 'action'; action: ClientAction }
  | { type: 'ping' };

export type ServerWireMessage =
  | { type: 'welcome'; playerId: string; roomCode: string }
  | { type: 'lobby_state'; lobby: RoomLobbyState }
  | { type: 'game_state'; state: GameState }
  | { type: 'error'; message: string }
  | { type: 'pong'; ts: number };
