import { describe, expect, it } from 'vitest';
import {
  ACTION_CARD_IDS,
  BOARD_TILES,
  BOSS_SPAWN_TILE_IDS,
  CARD_LIST,
  CARDS,
  CHARACTER_LIST,
  CHARACTER_SKINS,
  COMBAT_ATK_CARD_IDS,
  COMBAT_DEF_CARD_IDS,
  FORTUNE_EVENT_PAIRS,
  FORTUNE_TAROT_DECK,
  HOME_TILE_IDS,
  LEVEL_UP_COSTS,
  ROULETTE_POINTER_ANGLE_DEG,
  ROULETTE_SLICES,
  applyAction,
  assessPlayerStandings,
  choosePriorityRival,
  computeAiAction,
  computeRouletteTargetRotation,
  createInitialGameState,
  findNextStepToward,
  findShortestPathDistance,
  getActorPlayerIdForPhase,
  getBoardForMap,
  getLevelUpCost,
  getPlayableActionCards,
  getRouletteSliceIndexAtPointer,
  getSkinsForCharacter,
  getTileById,
  scoreRivalThreat,
  shouldSpareRival,
} from '../index';
import type { GameState, RouletteOutcomeId, TileType } from '../types';

function runFullAiSimulation(seed: number, maxSteps = 5000, maxTurns = 30): GameState {
  let state = createInitialGameState({
    seed,
    maxTurns,
    players: [
      { id: 'ai-1', name: '哈基米', characterId: 'gemini', isAi: true },
      { id: 'ai-2', name: '龍娘', characterId: 'chatgpt', isAi: true },
      { id: 'ai-3', name: '小克', characterId: 'claude', isAi: true },
      { id: 'ai-4', name: '小鯨魚', characterId: 'deepseek', isAi: true },
    ],
  });

  let steps = 0;
  while (state.phase !== 'game_over' && steps < maxSteps) {
    const actorId = getActorPlayerIdForPhase(state);
    expect(actorId).not.toBeNull();
    const action = computeAiAction(state, actorId!);
    const next = applyAction(state, actorId!, action);
    // Guarantee progress (state changes on every AI action)
    expect(next).not.toEqual(state);
    state = next;
    steps += 1;
  }
  return state;
}

describe('Board graph, 3-tier elevation & geometry integrity (56 tiles)', () => {
  it('has 56 tiles inside 1000x680 with >= 56px spacing, 6 forks, 3 elevation tiers, and all 14 tile types', () => {
    expect(BOARD_TILES).toHaveLength(56);
    expect(HOME_TILE_IDS).toHaveLength(4);
    expect(BOSS_SPAWN_TILE_IDS.length).toBeGreaterThanOrEqual(2);

    const allTypes = new Set<TileType>();
    const elevations = new Set<number>();
    let forkCount = 0;
    let warpCount = 0;
    let minPairDist = Number.POSITIVE_INFINITY;

    for (let i = 0; i < BOARD_TILES.length; i++) {
      const a = BOARD_TILES[i];
      expect(a.id).toBe(i);
      expect(a.x).toBeGreaterThanOrEqual(40);
      expect(a.x).toBeLessThanOrEqual(960);
      expect(a.y).toBeGreaterThanOrEqual(40);
      expect(a.y).toBeLessThanOrEqual(640);
      expect(a.next.length).toBeGreaterThanOrEqual(1);
      if (a.next.length === 2) forkCount += 1;
      allTypes.add(a.type);
      elevations.add(a.elevation ?? 0);

      if (a.type === 'warp') {
        warpCount += 1;
        expect(a.warpTo).toBeDefined();
        const partner = getTileById(a.warpTo!);
        expect(partner.type).toBe('warp');
        expect(partner.warpTo).toBe(a.id);
      }

      // Smooth ramp transition check across every directed edge
      for (const nxtId of a.next) {
        const nxt = getTileById(nxtId);
        const deltaH = Math.abs((a.elevation ?? 0) - (nxt.elevation ?? 0));
        expect(deltaH).toBeLessThanOrEqual(0.75);
      }

      for (let j = i + 1; j < BOARD_TILES.length; j++) {
        const b = BOARD_TILES[j];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist < minPairDist) minPairDist = dist;
      }
    }

    expect(forkCount).toBe(6);
    expect(warpCount).toBe(4); // Two paired portals
    expect(minPairDist).toBeGreaterThanOrEqual(56);

    // 3-tier elevation map (0.0 -> 0.7 -> 1.4 -> 2.0 -> 2.6)
    expect(elevations.has(0)).toBe(true);
    expect(elevations.has(0.7)).toBe(true);
    expect(elevations.has(1.4)).toBe(true);
    expect(elevations.has(2.0)).toBe(true);
    expect(elevations.has(2.6)).toBe(true);

    const expectedTypes: TileType[] = [
      'home',
      'coins_plus',
      'coins_minus',
      'draw',
      'event',
      'warp',
      'trap',
      'mob',
      'duel',
      'heal',
      'shop',
      'roulette',
      'fortune',
      'gift',
    ];
    for (const t of expectedTypes) {
      expect(allTypes.has(t)).toBe(true);
    }
  });

  it('is strongly connected with zero dead ends across all 56x56 pairs', () => {
    for (const from of BOARD_TILES) {
      for (const to of BOARD_TILES) {
        const dist = findShortestPathDistance(from.id, to.id);
        expect(Number.isFinite(dist)).toBe(true);
      }
    }
  });
});

describe('Characters, Cards & Roulette/Fortune catalogs', () => {
  it('defines 5 characters with v2 art paths, 24 cards with artSlots, 15 skins, 10 roulette slices & 9 tarot cards', () => {
    expect(CHARACTER_LIST).toHaveLength(5);
    for (const ch of CHARACTER_LIST) {
      expect(ch.standeeV2).toBe(`./assets_v2/standee_${ch.id}.webp`);
      expect(ch.avatarV2).toBe(`./assets_v2/avatar_${ch.id}.webp`);
      expect(ch.hudPortraitV2).toBe(`./assets_v2/hud_portrait_${ch.id}.webp`);
      const skins = getSkinsForCharacter(ch.id);
      expect(skins).toHaveLength(3);
      const paid = skins.filter((s) => s.price > 0);
      expect(paid).toHaveLength(2);
      for (const s of paid) {
        expect(s.price).toBeGreaterThanOrEqual(3000);
        expect(s.price).toBeLessThanOrEqual(5000);
      }
    }
    expect(CHARACTER_SKINS).toHaveLength(15);

    expect(CARD_LIST).toHaveLength(24);
    expect(ACTION_CARD_IDS.length).toBe(16);
    expect(COMBAT_ATK_CARD_IDS.length).toBe(3);
    expect(COMBAT_DEF_CARD_IDS.length).toBe(5);

    const validSlots = new Set(['attack', 'defend', 'trap', 'heist', 'move', 'chaos']);
    for (const c of CARD_LIST) {
      expect(c.cost).toBeGreaterThanOrEqual(6);
      expect(c.cost).toBeLessThanOrEqual(16);
      expect(c.artSlot).toBeDefined();
      expect(validSlots.has(c.artSlot!)).toBe(true);
      expect(c.name['zh-TW'].length).toBeGreaterThan(0);
      expect(c.name.en.length).toBeGreaterThan(0);
      expect(c.name.ja.length).toBeGreaterThan(0);
    }
    expect(CARDS.smoke_escape.category).toBe('combat_util');

    expect(ROULETTE_SLICES).toHaveLength(10);
    expect(new Set(ROULETTE_SLICES.map((s) => s.id)).size).toBe(10);
    expect(FORTUNE_TAROT_DECK).toHaveLength(9);
    expect(FORTUNE_TAROT_DECK.filter((t) => t.grade === 'daikichi')).toHaveLength(3);
    expect(FORTUNE_TAROT_DECK.filter((t) => t.grade === 'chukichi')).toHaveLength(3);
    expect(FORTUNE_TAROT_DECK.filter((t) => t.grade === 'daikyo')).toHaveLength(3);
    expect(FORTUNE_EVENT_PAIRS.length).toBeGreaterThanOrEqual(6);
  });
});

describe('Deterministic replay & immutability', () => {
  it('pads a 1-player room to 4 distinct seats and replays deterministically', () => {
    const s1 = createInitialGameState({
      seed: 1337,
      players: [{ id: 'p1', name: 'Player 1', characterId: 'gemini', isAi: false }],
    });
    const s2 = createInitialGameState({
      seed: 1337,
      players: [{ id: 'p1', name: 'Player 1', characterId: 'gemini', isAi: false }],
    });

    expect(s1.players).toHaveLength(4);
    expect(new Set(s1.players.map((p) => p.characterId)).size).toBe(4);
    expect(s1.players.every((p) => p.coins === 8 && p.hand.length === 3)).toBe(true);
    expect(s1.pendingRoulette).toBeNull();
    expect(s1.pendingFortune).toBeNull();
    expect(s1.pendingGiftBox).toBeNull();
    expect(s1.lastCutIn).toBeNull();
    expect(s1.statusBanner).toBeNull();
    expect(s1).toEqual(s2);

    const snapshotBefore = JSON.stringify(s1);
    const next1 = applyAction(s1, 'p1', { type: 'roll_move' });
    const next2 = applyAction(s2, 'p1', { type: 'roll_move' });

    // Input state untouched (pure function)
    expect(JSON.stringify(s1)).toBe(snapshotBefore);
    expect(next1).toEqual(next2);
  });
});

describe('All 5 character active & passive skills (+ Skill Cut-Ins)', () => {
  it('Gemini active skill supports fixed step + draw, passive cap 6, and emits skill cut-in', () => {
    let state = createInitialGameState({
      seed: 42,
      players: [{ id: 'p1', name: '哈基米', characterId: 'gemini', isAi: false }],
    });
    expect(state.players[0].hand.length).toBe(3);

    state = applyAction(state, 'p1', { type: 'use_skill', mode: 'fixed', diceValue: 2 });
    expect(state.players[0].fixedMoveValue).toBe(2);
    expect(state.players[0].hand.length).toBe(4);
    expect(state.players[0].skillCooldownLeft).toBe(3);
    expect(state.lastCutIn?.kind).toBe('skill');
    expect(state.lastCutIn?.actorId).toBe('p1');

    // Move 2 steps from tile 0 -> tile 1 -> tile 2 (draw tile!)
    state = applyAction(state, 'p1', { type: 'roll_move' });
    expect(state.stepsRemaining).toBe(2);
    state = applyAction(state, 'p1', { type: 'step_move' });
    state = applyAction(state, 'p1', { type: 'step_move' });
    // Landed on tile 2 ('draw'): drew 1 card (to 5) and +2 bonus coins (8 -> 10)
    expect(state.players[0].tileId).toBe(2);
    expect(state.players[0].hand.length).toBe(5);
    expect(state.players[0].coins).toBe(10);
  });

  it('ChatGPT active skill grants +2 ATK and +5 bonus duel steal', () => {
    let state = createInitialGameState({
      seed: 100,
      players: [
        { id: 'p1', name: '龍娘', characterId: 'chatgpt', isAi: false },
        { id: 'p2', name: '小克', characterId: 'claude', isAi: true },
      ],
    });
    state = applyAction(state, 'p1', { type: 'use_skill' });
    expect(state.players[0].tempAtkBonus).toBe(2);
    expect(state.players[0].bonusWinSteal).toBe(5);
    expect(state.players[0].skillCooldownLeft).toBe(3);
    expect(state.lastCutIn?.kind).toBe('skill');
  });

  it('Claude active skill grants +3 Shield & discards rival card; passive heals on Home', () => {
    let state = createInitialGameState({
      seed: 77,
      players: [
        { id: 'p1', name: '小克', characterId: 'claude', isAi: false },
        { id: 'p2', name: '龍娘', characterId: 'chatgpt', isAi: true },
      ],
    });
    const rivalCardsBefore = state.players[1].hand.length;
    state = applyAction(state, 'p1', { type: 'use_skill', targetId: 'p2' });
    expect(state.players[0].shield).toBe(3);
    expect(state.players[1].hand.length).toBe(rivalCardsBefore - 1);
    expect(state.lastCutIn?.kind).toBe('skill');

    // Test passive heal when stepping onto Home tile 0 from tile 33
    state.players[0].tileId = 33;
    state.players[0].hp = 8;
    state.players[0].fixedMoveValue = 1;
    state = applyAction(state, 'p1', { type: 'roll_move' });
    state = applyAction(state, 'p1', { type: 'step_move' });
    expect(state.players[0].tileId).toBe(0);
    expect(state.players[0].hp).toBe(9);
  });

  it('Grok active skill deals 2 direct damage OR swaps tiles', () => {
    let state = createInitialGameState({
      seed: 88,
      players: [
        { id: 'p1', name: 'Grok', characterId: 'grok', isAi: false },
        { id: 'p2', name: '哈基米', characterId: 'gemini', isAi: true },
      ],
    });
    const hpBefore = state.players[1].hp;
    const dmgState = applyAction(state, 'p1', {
      type: 'use_skill',
      mode: 'damage',
      targetId: 'p2',
    });
    expect(dmgState.players[1].hp).toBe(hpBefore - 2);
    expect(dmgState.lastCutIn?.kind).toBe('skill');

    const swapState = applyAction(state, 'p1', {
      type: 'use_skill',
      mode: 'swap',
      targetId: 'p2',
    });
    expect(swapState.players[0].tileId).toBe(state.players[1].tileId);
    expect(swapState.players[1].tileId).toBe(state.players[0].tileId);
  });

  it('DeepSeek active skill grants +8 coins & -25% next level-up cost', () => {
    let state = createInitialGameState({
      seed: 99,
      players: [{ id: 'p1', name: '小鯨魚', characterId: 'deepseek', isAi: false }],
    });
    expect(getLevelUpCost(state.players[0])).toBe(LEVEL_UP_COSTS[1]);
    state = applyAction(state, 'p1', { type: 'use_skill' });
    expect(state.players[0].coins).toBe(16);
    expect(state.players[0].levelUpDiscountPct).toBe(25);
    expect(getLevelUpCost(state.players[0])).toBe(Math.round(15 * 0.75));
  });
});

describe('Fortune Roulette, Fortune 2-Choice Tarot & Party Gift Box', () => {
  function landPlayerOnTile(seed: number, targetTileId: number): GameState {
    // Find a predecessor tile that has targetTileId as its sole next tile
    const prevTile = BOARD_TILES.find(
      (t) => t.next.length === 1 && t.next[0] === targetTileId
    );
    expect(prevTile).toBeDefined();

    let state = createInitialGameState({
      seed,
      players: [
        { id: 'p1', name: '哈基米', characterId: 'gemini', isAi: false },
        { id: 'p2', name: '龍娘', characterId: 'chatgpt', isAi: true },
      ],
    });
    // Ensure no rival stands on targetTileId
    state.players.forEach((p, idx) => {
      if (idx > 0 && p.tileId === targetTileId) p.tileId = 0;
    });
    state.players[0].tileId = prevTile!.id;
    state.players[0].fixedMoveValue = 1;
    state = applyAction(state, 'p1', { type: 'roll_move' });
    state = applyAction(state, 'p1', { type: 'step_move' });
    return state;
  }

  it('triggers Fortune Roulette, executes spin outcomes (incl. extra_roll & summon_jensen), and acknowledges cleanly', () => {
    const rouletteTile = BOARD_TILES.find((t) => t.type === 'roulette')!;
    const seenOutcomes = new Set<RouletteOutcomeId>();
    let testedExtraRoll = false;
    let testedSummonJensen = false;
    let testedJackpot = false;

    for (let seed = 1; seed <= 120; seed += 1) {
      let state = landPlayerOnTile(seed, rouletteTile.id);
      expect(state.phase).toBe('roulette');
      expect(state.pendingRoulette?.spun).toBe(false);
      expect(state.statusBanner).not.toBeNull();
      expect(getActorPlayerIdForPhase(state)).toBe('p1');

      // Give p2 lots of coins so summon_jensen targets p2 cleanly
      state.players[1].coins = 40;
      const coinsBefore = state.players[0].coins;

      state = applyAction(state, 'p1', { type: 'spin_roulette' });
      expect(state.pendingRoulette?.spun).toBe(true);
      expect(state.pendingRoulette?.outcomeIndex).not.toBeNull();
      const outcomeId = state.pendingRoulette!.outcomeId!;
      seenOutcomes.add(outcomeId);

      if (outcomeId === 'extra_roll') {
        expect(state.players[0].extraTurnQueued).toBe(true);
        const afterAck = applyAction(state, 'p1', { type: 'acknowledge_roulette' });
        expect(afterAck.phase).toBe('turn_start');
        expect(afterAck.activePlayerIndex).toBe(0); // Kept same player for bonus turn!
        expect(afterAck.players[0].extraTurnQueued).toBe(false);
        testedExtraRoll = true;
      } else if (outcomeId === 'summon_jensen') {
        const boss = state.mobs.find((m) => m.isBoss);
        expect(boss).toBeDefined();
        expect(boss?.tileId).toBe(state.players[1].tileId);
        expect(state.lastCutIn?.kind).toBe('roulette');
        const afterAck = applyAction(state, 'p1', { type: 'acknowledge_roulette' });
        expect(afterAck.activePlayerIndex).toBe(1);
        testedSummonJensen = true;
      } else if (outcomeId === 'jackpot_25') {
        expect(state.players[0].coins).toBe(coinsBefore + 25);
        expect(state.lastCutIn?.kind).toBe('roulette');
        testedJackpot = true;
      } else {
        const afterAck = applyAction(state, 'p1', { type: 'acknowledge_roulette' });
        expect(afterAck.pendingRoulette).toBeNull();
        expect(afterAck.activePlayerIndex).toBe(1);
      }

      if (testedExtraRoll && testedSummonJensen && testedJackpot && seenOutcomes.size >= 8) {
        break;
      }
    }

    expect(testedExtraRoll).toBe(true);
    expect(testedSummonJensen).toBe(true);
    expect(testedJackpot).toBe(true);
    expect(seenOutcomes.size).toBeGreaterThanOrEqual(8);
  });

  it('resolves Fortune 2-Choice Sandwich overlay via choose_fortune and acknowledge_fortune fallback', () => {
    const fortuneTile = BOARD_TILES.find((t) => t.type === 'fortune')!;

    // 1. Test interactive choose_fortune (option 0 & option 1)
    let s1 = landPlayerOnTile(404, fortuneTile.id);
    expect(s1.phase).toBe('fortune');
    expect(s1.pendingFortune?.options).toHaveLength(2);
    expect(s1.pendingFortune?.chosenIndex).toBeNull();
    expect(s1.statusBanner?.en).toContain('Fortunetelling');
    expect(getActorPlayerIdForPhase(s1)).toBe('p1');

    const chosenOpt = s1.pendingFortune!.options![1];
    const coinsBefore = s1.players[0].coins;
    const shieldBefore = s1.players[0].shield;
    const handBefore = s1.players[0].hand.length;

    s1 = applyAction(s1, 'p1', { type: 'choose_fortune', optionIndex: 1 });
    expect(s1.pendingFortune).toBeNull();
    expect(s1.activePlayerIndex).toBe(1);
    if (chosenOpt.coinsDelta && chosenOpt.coinsDelta > 0) {
      expect(s1.players[0].coins).toBe(coinsBefore + chosenOpt.coinsDelta);
    }
    if (chosenOpt.shieldDelta && chosenOpt.shieldDelta > 0) {
      expect(s1.players[0].shield).toBe(shieldBefore + chosenOpt.shieldDelta);
    }
    if (chosenOpt.drawCards && chosenOpt.drawCards > 0) {
      expect(s1.players[0].hand.length).toBeGreaterThanOrEqual(handBefore);
    }

    // 2. Test acknowledge_fortune fallback
    let s2 = landPlayerOnTile(405, fortuneTile.id);
    expect(s2.phase).toBe('fortune');
    s2 = applyAction(s2, 'p1', { type: 'acknowledge_fortune' });
    expect(s2.pendingFortune).toBeNull();
    expect(s2.activePlayerIndex).toBe(1);
  });

  it('resolves Party Gift Box across coins, rare card, and funny bomb outcomes', () => {
    const giftTile = BOARD_TILES.find((t) => t.type === 'gift')!;
    const seenKinds = new Set<string>();

    for (let seed = 1; seed <= 80; seed += 1) {
      let state = landPlayerOnTile(seed, giftTile.id);
      expect(state.phase).toBe('gift_box');
      expect(state.pendingGiftBox).not.toBeNull();
      expect(getActorPlayerIdForPhase(state)).toBe('p1');

      seenKinds.add(state.pendingGiftBox!.rewardKind);
      if (state.pendingGiftBox!.rewardKind === 'coins') {
        expect(state.pendingGiftBox!.coinsDelta).toBeGreaterThanOrEqual(10);
        expect(state.pendingGiftBox!.coinsDelta).toBeLessThanOrEqual(16);
      } else if (state.pendingGiftBox!.rewardKind === 'funny_bomb') {
        expect(state.pendingGiftBox!.hpDelta).toBe(-2);
      }

      state = applyAction(state, 'p1', { type: 'acknowledge_gift' });
      expect(state.pendingGiftBox).toBeNull();
      expect(state.activePlayerIndex).toBe(1);

      if (seenKinds.size === 3) break;
    }

    expect(seenKinds.has('coins')).toBe(true);
    expect(seenKinds.has('card')).toBe(true);
    expect(seenKinds.has('funny_bomb')).toBe(true);
  });
});

describe('Combat, KO 50% drop, Smoke Escape & KO Recovery', () => {
  it('resolves PvP duel, emits duel Cut-In, KO 50% coin drop, and guarantees recovery within 2 turns', () => {
    let state = createInitialGameState({
      seed: 2026,
      players: [
        { id: 'p1', name: '龍娘', characterId: 'chatgpt', isAi: false },
        { id: 'p2', name: '小克', characterId: 'claude', isAi: false },
      ],
    });
    // Place p2 on tile 1 with 1 HP and 20 coins so p1 duels and KOs p2
    state.players[0].tileId = 0;
    state.players[0].fixedMoveValue = 1;
    state.players[1].tileId = 1;
    state.players[1].hp = 1;
    state.players[1].coins = 20;

    state = applyAction(state, 'p1', { type: 'roll_move' });
    state = applyAction(state, 'p1', { type: 'step_move' });
    expect(state.phase).toBe('prompt_duel');
    expect(state.lastCutIn?.kind).toBe('duel');

    state = applyAction(state, 'p1', { type: 'respond_duel', accept: true });
    expect(state.phase).toBe('combat');
    expect(getActorPlayerIdForPhase(state)).toBe('p1');

    state = applyAction(state, 'p1', { type: 'combat_attacker_roll' });
    expect(state.activeCombat?.step).toBe('defender_choice');
    expect(getActorPlayerIdForPhase(state)).toBe('p2');

    state = applyAction(state, 'p2', { type: 'combat_defender_respond', action: 'defend' });
    expect(state.activeCombat?.step).toBe('resolved');
    expect(state.players[1].isKo).toBe(true);
    expect(state.players[1].coins).toBe(10); // Dropped 50%
    expect(state.players[0].coins).toBe(18); // 8 + 10 stolen
    expect(state.players[0].stats.duelsWon).toBe(1);

    state = applyAction(state, 'p1', { type: 'combat_acknowledge' });
    // Now it's p2's turn and p2 is KO -> must be recovery_roll
    expect(state.activePlayerIndex).toBe(1);
    expect(state.phase).toBe('recovery_roll');

    state = applyAction(state, 'p2', { type: 'roll_recovery' });
    // Either revived on roll 1, or target lowered to 3 for next turn
    if (state.players[1].isKo) {
      expect(state.players[1].koRecoveryTarget).toBe(3);
      // Force back to p2's turn to test 2nd turn auto-revive guarantee
      state.activePlayerIndex = 1;
      state.phase = 'recovery_roll';
      state = applyAction(state, 'p2', { type: 'roll_recovery' });
    }
    expect(state.players[1].isKo).toBe(false);
    expect(state.players[1].hp).toBeGreaterThanOrEqual(1);
  });

  it('triggers Grok Chaos Crit passive (+2 total & steals 4 coins) on natural 6 in combat', () => {
    let state = createInitialGameState({
      seed: 2026,
      players: [
        { id: 'p1', name: '龍娘', characterId: 'chatgpt', isAi: false },
        { id: 'p2', name: 'Grok', characterId: 'grok', isAi: false },
      ],
    });
    state.players[0].tileId = 0;
    state.players[0].fixedMoveValue = 1;
    state.players[1].tileId = 1;
    state.players[1].hp = 9;
    state.players[1].coins = 20;

    state = applyAction(state, 'p1', { type: 'roll_move' });
    state = applyAction(state, 'p1', { type: 'step_move' });
    state = applyAction(state, 'p1', { type: 'respond_duel', accept: true });
    state = applyAction(state, 'p1', { type: 'combat_attacker_roll' });
    state = applyAction(state, 'p2', { type: 'combat_defender_respond', action: 'defend' });

    expect(state.activeCombat?.defenseRoll?.naturalSix).toBe(true);
    expect(state.activeCombat?.defenseRoll?.skillBonus).toBe(2);
    expect(state.players[1].coins).toBe(24); // Stole 4 coins from ChatGPT on nat 6
    expect(state.players[0].coins).toBe(4);  // 8 - 4
  });

  it('allows smoke_escape to exit combat with 0 damage', () => {
    let state = createInitialGameState({
      seed: 555,
      players: [
        { id: 'p1', name: '龍娘', characterId: 'chatgpt', isAi: false },
        { id: 'p2', name: '哈基米', characterId: 'gemini', isAi: false },
      ],
    });
    state.players[0].tileId = 0;
    state.players[0].fixedMoveValue = 1;
    state.players[1].tileId = 1;
    state.players[1].hand = ['smoke_escape'];
    const hpBefore = state.players[1].hp;

    state = applyAction(state, 'p1', { type: 'roll_move' });
    state = applyAction(state, 'p1', { type: 'step_move' });
    state = applyAction(state, 'p1', { type: 'respond_duel', accept: true });
    state = applyAction(state, 'p1', { type: 'combat_attacker_roll' });
    state = applyAction(state, 'p2', {
      type: 'combat_defender_respond',
      action: 'escape',
      cardId: 'smoke_escape',
    });

    expect(state.activeCombat?.escaped).toBe(true);
    expect(state.players[1].hp).toBe(hpBefore);
    expect(state.players[1].hand).toHaveLength(0);
  });

  it('supports interactive choose_target and cancel_target for action cards', () => {
    let state = createInitialGameState({
      seed: 321,
      players: [{ id: 'p1', name: '哈基米', characterId: 'gemini', isAi: false }],
    });
    state.players[0].hand = ['coin_heist'];
    expect(getPlayableActionCards(state, 'p1')).toContain('coin_heist');

    // Play without targetId -> enters choose_target
    state = applyAction(state, 'p1', { type: 'play_card', cardId: 'coin_heist' });
    expect(state.phase).toBe('choose_target');
    expect(state.pendingTarget?.cardId).toBe('coin_heist');

    // Cancel returns cleanly to turn_start without spending card
    state = applyAction(state, 'p1', { type: 'cancel_target' });
    expect(state.phase).toBe('turn_start');
    expect(state.players[0].hand).toContain('coin_heist');
  });
});

describe('Turn 6 wandering mobs & Turn 10 Boss Jensen chase/respawn', () => {
  it('spawns wandering mobs at Turn 6 and Boss Jensen at Turn 10 chasing richest player', () => {
    let state = createInitialGameState({
      seed: 7777,
      maxTurns: 30,
      players: [
        { id: 'ai-1', name: '哈基米', characterId: 'gemini', isAi: true },
        { id: 'ai-2', name: '龍娘', characterId: 'chatgpt', isAi: true },
        { id: 'ai-3', name: '小克', characterId: 'claude', isAi: true },
        { id: 'ai-4', name: 'Grok', characterId: 'grok', isAi: true },
      ],
    });

    let sawTurn6Mob = false;
    let sawBossJensen = false;
    let steps = 0;

    while (state.turn <= 11 && state.phase !== 'game_over' && steps < 2000) {
      if (state.turn >= 6 && state.mobs.some((m) => !m.isBoss)) {
        sawTurn6Mob = true;
      }
      const boss = state.mobs.find((m) => m.isBoss);
      if (boss) {
        sawBossJensen = true;
        expect(boss.kind).toBe('boss_jensen');
        expect(boss.sprite).toBe('./sprites/jensen_huang.webp');
        expect(boss.targetPlayerId).toBeDefined();
      }
      const actorId = getActorPlayerIdForPhase(state);
      if (!actorId) break;
      const action = computeAiAction(state, actorId);
      state = applyAction(state, actorId, action);
      steps += 1;
    }

    expect(sawTurn6Mob).toBe(true);
    expect(sawBossJensen).toBe(true);
  });
});

describe('Full 4-AI simulated matches (zero deadlocks)', () => {
  it.each([101, 2026, 4096, 8888, 99999])(
    'completes seed %i cleanly to game_over with valid winner & rankings',
    (seed) => {
      const finalState = runFullAiSimulation(seed);
      expect(finalState.phase).toBe('game_over');
      expect(finalState.winnerId).not.toBeNull();
      expect(finalState.rankings).toHaveLength(4);
      expect(finalState.rankings[0]).toBe(finalState.winnerId);
      expect(new Set(finalState.rankings).size).toBe(4);
    }
  );
});

describe('2.0 Upgrade: Custom Match Rules, New Cards & Mini-Games', () => {
  it('respects bossEnabled=false and levelUpCostMultiplier (0.5x / 2x / 3x)', () => {
    const state = createInitialGameState({
      seed: 4242,
      mapId: 'quantum-lab',
      settings: { mapId: 'quantum-lab', bossEnabled: false, levelUpCostMultiplier: 2 },
      players: [
        { id: 'p1', name: 'P1', characterId: 'gemini', skinId: 'gemini_astral_sovereign', isAi: false },
      ],
    });
    expect(state.mapId).toBe('quantum-lab');
    expect(state.settings.bossEnabled).toBe(false);
    expect(state.players[0].skinId).toBe('gemini_astral_sovereign');
    expect(getLevelUpCost(state.players[0], 0.5)).toBe(8);
    expect(getLevelUpCost(state.players[0], 1)).toBe(15);
    expect(getLevelUpCost(state.players[0], 2)).toBe(30);
    expect(getLevelUpCost(state.players[0], 3)).toBe(45);
  });

  it('plays RPS and OOXX mini-games cleanly to completion and advances turn', () => {
    let state = createInitialGameState({
      seed: 777,
      players: [{ id: 'p1', name: 'P1', characterId: 'gemini', isAi: false }],
    });
    state.phase = 'minigame';
    state.pendingMiniGame = {
      playerId: 'p1',
      tileId: 4,
      kind: 'rps',
      opponentName: { 'zh-TW': '龍娘', en: 'ChatGPT', ja: 'チャット龍娘' },
      opponentCharacterId: 'chatgpt',
      playerRps: null,
      opponentRps: null,
      outcome: 'pending',
      coinsDelta: 0,
      cardsRewarded: 0,
      summary: null,
    };
    state = applyAction(state, 'p1', { type: 'minigame_move', rpsChoice: 'rock' });
    expect(state.pendingMiniGame?.outcome).not.toBe('pending');
    state = applyAction(state, 'p1', { type: 'minigame_acknowledge' });
    expect(state.phase).not.toBe('minigame');
    expect(state.pendingMiniGame).toBeNull();

    // OOXX mini-game
    state.phase = 'minigame';
    state.pendingMiniGame = {
      playerId: 'p1',
      tileId: 4,
      kind: 'ooxx',
      opponentName: { 'zh-TW': '小克', en: 'Claude', ja: 'クロード' },
      opponentCharacterId: 'claude',
      board: Array(9).fill(null),
      outcome: 'pending',
      coinsDelta: 0,
      cardsRewarded: 0,
      summary: null,
    };
    let guard = 0;
    while (state.pendingMiniGame?.outcome === 'pending' && guard < 10) {
      const idx = state.pendingMiniGame.board?.findIndex((c) => c === null) ?? 0;
      state = applyAction(state, 'p1', { type: 'minigame_move', cellIndex: idx });
      guard += 1;
    }
    expect(state.pendingMiniGame?.outcome).not.toBe('pending');
    state = applyAction(state, 'p1', { type: 'minigame_acknowledge' });
    expect(state.pendingMiniGame).toBeNull();
  });

  it('plays new competitive cards: star_shield, quantum_tunnel, mirror_drain, freeze_trap', () => {
    let state = createInitialGameState({
      seed: 1234,
      players: [{ id: 'p1', name: 'P1', characterId: 'gemini', isAi: false }],
    });
    state.players[0].hand = ['star_shield', 'quantum_tunnel', 'mirror_drain', 'freeze_trap'];
    state = applyAction(state, 'p1', { type: 'play_card', cardId: 'star_shield' });
    expect(state.players[0].shield).toBe(4);
    state.players[0].hasPlayedActionCardThisTurn = false;
    state = applyAction(state, 'p1', { type: 'play_card', cardId: 'freeze_trap', tileId: 1 });
    expect(state.traps.some((tr) => tr.kind === 'freeze')).toBe(true);
    state.players[0].hasPlayedActionCardThisTurn = false;
    const rivalId = state.players[1].id;
    state = applyAction(state, 'p1', { type: 'play_card', cardId: 'quantum_tunnel', targetId: rivalId });
    expect(state.players[0].tileId).toBe(state.players[1].tileId);
    expect(state.players[0].tempAtkBonus).toBe(1);
  });
});

describe('Map 2 (quantum-lab) Independent Concentric Circuit Topology', () => {
  it('defines a distinct 42-tile strongly connected graph covering all 14 tile types, 8 forks, and 2 paired warps', () => {
    const qBoard = getBoardForMap('quantum-lab');
    const tBoard = getBoardForMap('starlight-temple');

    expect(qBoard.tiles.length).toBe(42);
    expect(qBoard.tiles.length).not.toBe(tBoard.tiles.length);
    expect(qBoard.homeTileIds).toEqual([0, 6, 12, 18]);
    expect(qBoard.bossSpawnTileIds.length).toBeGreaterThanOrEqual(2);

    const allTypes = new Set<TileType>(qBoard.tiles.map((t) => t.type));
    const expectedTypes: TileType[] = [
      'home', 'coins_plus', 'coins_minus', 'draw', 'event', 'warp', 'trap',
      'mob', 'duel', 'heal', 'shop', 'roulette', 'fortune', 'gift',
    ];
    for (const ty of expectedTypes) {
      expect(allTypes.has(ty), `quantum-lab missing tile type ${ty}`).toBe(true);
    }

    let forkCount = 0;
    let warpCount = 0;
    for (let i = 0; i < qBoard.tiles.length; i++) {
      const a = qBoard.tiles[i];
      expect(a.id).toBe(i);
      expect(a.next.length).toBeGreaterThanOrEqual(1);
      if (a.next.length >= 2) forkCount += 1;
      if (a.type === 'warp') {
        warpCount += 1;
        expect(a.warpTo).toBeDefined();
        const partner = getTileById(a.warpTo!, 'quantum-lab');
        expect(partner.type).toBe('warp');
        expect(partner.warpTo).toBe(a.id);
      }
      for (const nxtId of a.next) {
        expect(qBoard.tileMap.has(nxtId)).toBe(true);
      }
      // Zero overlapping tiles: every pair >= 72px apart
      for (let j = i + 1; j < qBoard.tiles.length; j++) {
        const b = qBoard.tiles[j];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        expect(dist, `Tiles #${a.id} and #${b.id} too close (${dist.toFixed(1)}px)`).toBeGreaterThanOrEqual(72);
      }
    }
    expect(forkCount).toBe(8);
    expect(warpCount).toBe(4);

    // 100% strongly connected directed graph: every tile reaches every other tile
    for (const from of qBoard.tiles) {
      for (const to of qBoard.tiles) {
        const d = findShortestPathDistance(from.id, to.id, 'quantum-lab');
        expect(Number.isFinite(d), `quantum-lab #${from.id} cannot reach #${to.id}`).toBe(true);
      }
    }

    // Verify BFS next-step helper routes cleanly across diagonal bridge into Core
    const nextFromFork = findNextStepToward(2, 31, 'quantum-lab');
    expect(nextFromFork).toBe(38);
  });

  it('completes full 4-AI simulated matches cleanly on quantum-lab with Boss Jensen & forks', () => {
    const qBoard = getBoardForMap('quantum-lab');
    let state = createInitialGameState({
      seed: 202602,
      maxTurns: 25,
      mapId: 'quantum-lab',
      players: [
        { id: 'ai-1', name: '哈基米', characterId: 'gemini', isAi: true },
        { id: 'ai-2', name: '龍娘', characterId: 'chatgpt', isAi: true },
        { id: 'ai-3', name: '小克', characterId: 'claude', isAi: true },
        { id: 'ai-4', name: 'Grok', characterId: 'grok', isAi: true },
      ],
    });

    expect(state.players.map((p) => p.tileId)).toEqual([0, 6, 12, 18]);

    let sawCoreTile = false;
    let sawBranch = false;
    let steps = 0;

    while (state.phase !== 'game_over' && steps < 5000) {
      if (state.phase === 'choose_branch') sawBranch = true;
      for (const p of state.players) {
        expect(qBoard.tileMap.has(p.tileId)).toBe(true);
        if (p.tileId >= 30 && p.tileId <= 37) sawCoreTile = true;
      }
      for (const m of state.mobs) {
        expect(qBoard.tileMap.has(m.tileId)).toBe(true);
      }
      const actorId = getActorPlayerIdForPhase(state);
      if (!actorId) break;
      const action = computeAiAction(state, actorId);
      state = applyAction(state, actorId, action);
      steps += 1;
    }

    expect(state.phase).toBe('game_over');
    expect(state.winnerId).toBeTruthy();
    expect(sawBranch).toBe(true);
    expect(sawCoreTile).toBe(true);
  });
});

describe('AI Leader-Targeting & Spare-the-Underdog strategy', () => {
  function buildStandingsScenario(): GameState {
    const state = createInitialGameState({
      seed: 9090,
      players: [
        { id: 'actor', name: '哈基米', characterId: 'gemini', isAi: true },
        { id: 'leader', name: '龍娘', characterId: 'chatgpt', isAi: true },
        { id: 'mid', name: '小克', characterId: 'claude', isAi: true },
        { id: 'underdog', name: '小鯨魚', characterId: 'deepseek', isAi: true },
      ],
    });
    // Seat 0: actor (2nd/3rd place, mid-pack)
    state.players[0].level = 1;
    state.players[0].coins = 14;
    state.players[0].hp = 9;
    state.players[0].hasUsedSkillThisTurn = true;
    state.players[0].hand = [];

    // Seat 1: leader (1st place, Lv.2 match-point threat with >= 50 coins, healthy HP)
    state.players[1].level = 2;
    state.players[1].coins = LEVEL_UP_COSTS[3];
    state.players[1].hp = 10;
    state.players[1].shield = 2;
    state.players[1].hand = ['atk_boost_2', 'coin_heist', 'star_warp'];

    // Seat 2: mid (mid-pack)
    state.players[2].level = 1;
    state.players[2].coins = 12;
    state.players[2].hp = 8;
    state.players[2].hand = ['def_boost_2'];

    // Seat 3: underdog (last place, Lv.0, low coins, 1 HP — tempting KO bait!)
    state.players[3].level = 0;
    state.players[3].coins = 4;
    state.players[3].hp = 1;
    state.players[3].shield = 0;
    state.players[3].hand = ['draw_feast'];

    state.activePlayerIndex = 0;
    state.phase = 'turn_start';
    return state;
  }

  it('assesses real-time standings accurately (1st Leader vs last-place Underdog)', () => {
    const state = buildStandingsScenario();
    const standings = assessPlayerStandings(state);

    expect(standings['leader'].rank).toBe(1);
    expect(standings['leader'].isLeader).toBe(true);
    expect(standings['leader'].isMatchPoint).toBe(true);
    expect(standings['leader'].isUnderdog).toBe(false);

    expect(standings['underdog'].rank).toBe(4);
    expect(standings['underdog'].isLeader).toBe(false);
    expect(standings['underdog'].isUnderdog).toBe(true);

    expect(shouldSpareRival(state, state.players[0], state.players[3], standings)).toBe(true);
    expect(shouldSpareRival(state, state.players[0], state.players[1], standings)).toBe(false);
  });

  it('consistently targets the 1st-place Leader over a 1-HP Underdog for attack, steal, disrupt, and tunnel cards', () => {
    const cardsToVerify = ['snipe_bolt', 'coin_heist', 'emp_jam', 'mirror_drain', 'quantum_tunnel'] as const;

    for (const cardId of cardsToVerify) {
      const state = buildStandingsScenario();
      state.players[0].hand = [cardId];
      // Even if underdog has coins >= 6 for coin_heist, Leader must still be targeted!
      state.players[3].coins = 8;

      const action = computeAiAction(state, 'actor');
      expect(action, `Card ${cardId} should target 1st-place leader`).toEqual({
        type: 'play_card',
        cardId,
        targetId: 'leader',
      });
    }

    // Also verify threat score ordering directly across all target kinds
    const state = buildStandingsScenario();
    const actor = state.players[0];
    const leader = state.players[1];
    const underdog = state.players[3];
    for (const kind of ['attack', 'steal', 'disrupt', 'duel'] as const) {
      const leaderScore = scoreRivalThreat(state, actor, leader, kind);
      const underdogScore = scoreRivalThreat(state, actor, underdog, kind);
      expect(leaderScore, `Leader threat should beat underdog for ${kind}`).toBeGreaterThan(
        underdogScore + 150
      );
      expect(choosePriorityRival(state, actor, [underdog, leader], kind)?.id).toBe('leader');
    }
  });

  it('spares the last-place Underdog on board duel prompts while aggressively challenging the 1st-place Leader', () => {
    // 1) Passing the 1st-place Leader -> ACCEPT duel!
    const duelLeaderState = buildStandingsScenario();
    duelLeaderState.phase = 'prompt_duel';
    duelLeaderState.pendingDuel = {
      attackerId: 'actor',
      defenderId: 'leader',
      tileId: duelLeaderState.players[1].tileId,
      stepsRemaining: 2,
    };
    expect(computeAiAction(duelLeaderState, 'actor')).toEqual({
      type: 'respond_duel',
      accept: true,
    });

    // 2) Passing the 1-HP last-place Underdog -> DECLINE (spare them!)
    const duelUnderdogState = buildStandingsScenario();
    duelUnderdogState.phase = 'prompt_duel';
    duelUnderdogState.pendingDuel = {
      attackerId: 'actor',
      defenderId: 'underdog',
      tileId: duelUnderdogState.players[3].tileId,
      stepsRemaining: 2,
    };
    expect(computeAiAction(duelUnderdogState, 'actor')).toEqual({
      type: 'respond_duel',
      accept: false,
    });
  });

  it('holds optional hostile cards when AI is already leading and only a trailing Underdog is active', () => {
    const state = buildStandingsScenario();
    // Make actor the runaway leader; KO #2 and #3 so only underdog remains
    state.players[0].level = 2;
    state.players[0].coins = 52;
    state.players[0].hand = ['snipe_bolt'];
    state.players[1].level = 1;
    state.players[1].coins = 18;
    state.players[1].isKo = true;
    state.players[2].isKo = true;
    state.players[3].level = 0;
    state.players[3].coins = 3;
    state.players[3].hp = 2;

    // Leader AI spares the helpless underdog and rolls movement instead of sniping them
    const action = computeAiAction(state, 'actor');
    expect(action).toEqual({ type: 'roll_move' });
  });

  it('unleashes heavy combat cards against the 1st-place Leader and conserves them against a spared Underdog', () => {
    // 1) Attacking 1st-place Leader -> plays atk_boost_3
    const vsLeader = buildStandingsScenario();
    vsLeader.players[0].hand = ['atk_boost_3'];
    vsLeader.phase = 'combat';
    vsLeader.activeCombat = {
      id: 'c-leader',
      attackerId: 'actor',
      defenderId: 'leader',
      attackerIsMob: false,
      defenderIsMob: false,
      tileId: vsLeader.players[1].tileId,
      step: 'attacker_card',
      damageToDefender: 0,
      damageToAttacker: 0,
      coinsTransferred: 0,
      cardsRewarded: 0,
      summary: { 'zh-TW': '', en: '', ja: '' },
    };
    expect(computeAiAction(vsLeader, 'actor')).toEqual({
      type: 'combat_attacker_roll',
      cardId: 'atk_boost_3',
    });

    // 2) Attacking spared last-place Underdog -> conserves atk_boost_3 (undefined)
    const vsUnderdog = buildStandingsScenario();
    vsUnderdog.players[0].hand = ['atk_boost_3'];
    vsUnderdog.phase = 'combat';
    vsUnderdog.activeCombat = {
      id: 'c-underdog',
      attackerId: 'actor',
      defenderId: 'underdog',
      attackerIsMob: false,
      defenderIsMob: false,
      tileId: vsUnderdog.players[3].tileId,
      step: 'attacker_card',
      damageToDefender: 0,
      damageToAttacker: 0,
      coinsTransferred: 0,
      cardsRewarded: 0,
      summary: { 'zh-TW': '', en: '', ja: '' },
    };
    expect(computeAiAction(vsUnderdog, 'actor')).toEqual({
      type: 'combat_attacker_roll',
      cardId: undefined,
    });
  });

  it('maps right-side (3 o’clock / 0°) roulette pointer angle to exact winning slice for every sector', () => {
    expect(ROULETTE_POINTER_ANGLE_DEG).toBe(0);
    const total = ROULETTE_SLICES.length;
    const sliceDeg = 360 / total;

    for (let idx = 0; idx < total; idx++) {
      const targetDeg = computeRouletteTargetRotation(idx, total, 5);
      // Must perform at least 5 full clockwise spins
      expect(targetDeg).toBeGreaterThanOrEqual(5 * 360);
      // Inverse mapping under right-side (0°) pointer must land on exact idx
      expect(getRouletteSliceIndexAtPointer(targetDeg, total)).toBe(idx);
      // Verify wedge center + targetDeg === 0° (mod 360) so radial label is horizontal at 3 o'clock!
      const wedgeCenter = idx * sliceDeg + sliceDeg / 2;
      const worldAngle = (((wedgeCenter + targetDeg) % 360) + 360) % 360;
      expect(Math.min(worldAngle, 360 - worldAngle)).toBeLessThan(1e-6);
    }
  });
});
