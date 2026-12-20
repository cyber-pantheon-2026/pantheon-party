import { describe, expect, it } from 'vitest';
import {
  ACTION_CARD_IDS,
  BOARD_TILES,
  CARD_LIST,
  CARDS,
  CHARACTER_LIST,
  COMBAT_ATK_CARD_IDS,
  COMBAT_DEF_CARD_IDS,
  HOME_TILE_IDS,
  LEVEL_UP_COSTS,
  applyAction,
  computeAiAction,
  createInitialGameState,
  findShortestPathDistance,
  getActorPlayerIdForPhase,
  getLevelUpCost,
  getPlayableActionCards,
  getTileById,
} from '../index';
import type { GameState, TileType } from '../types';

function runFullAiSimulation(seed: number, maxSteps = 4000, maxTurns = 30): GameState {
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

describe('Board graph & geometry integrity', () => {
  it('has 38 tiles inside 1000x680 with >= 72px spacing and all 11 tile types', () => {
    expect(BOARD_TILES).toHaveLength(38);
    expect(HOME_TILE_IDS).toHaveLength(4);

    const allTypes = new Set<TileType>();
    let forkCount = 0;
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

      if (a.type === 'warp') {
        expect(a.warpTo).toBeDefined();
        const partner = getTileById(a.warpTo!);
        expect(partner.type).toBe('warp');
        expect(partner.warpTo).toBe(a.id);
      }

      for (let j = i + 1; j < BOARD_TILES.length; j++) {
        const b = BOARD_TILES[j];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);
        if (dist < minPairDist) minPairDist = dist;
      }
    }

    expect(forkCount).toBe(4);
    expect(minPairDist).toBeGreaterThanOrEqual(72);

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
    ];
    for (const t of expectedTypes) {
      expect(allTypes.has(t)).toBe(true);
    }
  });

  it('is strongly connected with zero dead ends', () => {
    for (const from of BOARD_TILES) {
      for (const to of BOARD_TILES) {
        const dist = findShortestPathDistance(from.id, to.id);
        expect(Number.isFinite(dist)).toBe(true);
      }
    }
  });
});

describe('Characters & Cards catalog', () => {
  it('defines 5 playable characters and 18 balanced cards', () => {
    expect(CHARACTER_LIST).toHaveLength(5);
    expect(CARD_LIST).toHaveLength(18);
    expect(ACTION_CARD_IDS.length).toBe(12);
    expect(COMBAT_ATK_CARD_IDS.length).toBe(2);
    expect(COMBAT_DEF_CARD_IDS.length).toBe(4);

    for (const c of CARD_LIST) {
      expect(c.cost).toBeGreaterThanOrEqual(6);
      expect(c.cost).toBeLessThanOrEqual(16);
      expect(c.name['zh-TW'].length).toBeGreaterThan(0);
      expect(c.name.en.length).toBeGreaterThan(0);
      expect(c.name.ja.length).toBeGreaterThan(0);
    }
    expect(CARDS.smoke_escape.category).toBe('combat_util');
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
    expect(s1).toEqual(s2);

    const snapshotBefore = JSON.stringify(s1);
    const next1 = applyAction(s1, 'p1', { type: 'roll_move' });
    const next2 = applyAction(s2, 'p1', { type: 'roll_move' });

    // Input state untouched (pure function)
    expect(JSON.stringify(s1)).toBe(snapshotBefore);
    expect(next1).toEqual(next2);
  });
});

describe('All 5 character active & passive skills', () => {
  it('Gemini active skill supports fixed step + draw and passive cap 6', () => {
    let state = createInitialGameState({
      seed: 42,
      players: [{ id: 'p1', name: '哈基米', characterId: 'gemini', isAi: false }],
    });
    expect(state.players[0].hand.length).toBe(3);

    state = applyAction(state, 'p1', { type: 'use_skill', mode: 'fixed', diceValue: 2 });
    expect(state.players[0].fixedMoveValue).toBe(2);
    expect(state.players[0].hand.length).toBe(4);
    expect(state.players[0].skillCooldownLeft).toBe(3);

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

    // Test passive heal when stepping onto Home tile 0 from tile 25
    state.players[0].tileId = 25;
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

describe('Combat, KO 50% drop, Smoke Escape & KO Recovery', () => {
  it('resolves PvP duel, KO 50% coin drop, and guarantees recovery within 2 turns', () => {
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

    // Give nobody enough coins to end early before Turn 11
    let sawTurn6Mob = false;
    let sawBossJensen = false;
    let steps = 0;

    while (state.turn <= 11 && state.phase !== 'game_over' && steps < 1500) {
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
