import {
  findShortestPathDistance,
  getBoardForMap,
  getTileById,
} from './data/board';
import { getCardDef } from './data/cards';
import { getCharacterDef } from './data/characters';
import {
  getLevelUpCost,
  getMaxHandSize,
  getPlayableActionCards,
  getPlayableCombatCards,
} from './engine';
import type { CardId, ClientAction, GameState, MapId, PlayerState } from './types';

function findNearestHomeDistance(tileId: number, mapId?: MapId): number {
  let best = Number.POSITIVE_INFINITY;
  for (const homeId of getBoardForMap(mapId).homeTileIds) {
    const d = findShortestPathDistance(tileId, homeId, mapId);
    if (d < best) best = d;
  }
  return best;
}

function getRivals(state: GameState, playerId: string): PlayerState[] {
  return state.players.filter((p) => p.id !== playerId && !p.isKo);
}

export type RivalTargetKind = 'attack' | 'steal' | 'disrupt' | 'swap' | 'duel';

export interface PlayerStanding {
  playerId: string;
  /** 1-based rank (1 = Leader, larger = further behind; exact ties share rank) */
  rank: number;
  isLeader: boolean;
  /** True when the player is in last place (and not tied for 1st) */
  isUnderdog: boolean;
  /** True when the player is at Lv.2 and can already afford Lv.3 victory */
  isMatchPoint: boolean;
  /** Composite progress score combining Level (primary), Coins (secondary), Duels Won (tertiary) */
  progressScore: number;
  /** Positive gap ahead of the #2 player (only > 0 for the sole leader) */
  leadGap: number;
}

/**
 * Real-time standings & threat assessment aligned with engine victory rankings:
 * Level (stars/Norma) > Coins > Duels Won.
 */
export function assessPlayerStandings(
  state: GameState
): Record<string, PlayerStanding> {
  const mult = state.settings.levelUpCostMultiplier;
  const scored = state.players.map((p) => {
    const levelCost = getLevelUpCost(p, mult);
    const canAffordNext = p.level < 3 && p.coins >= levelCost;
    const isMatchPoint = p.level >= 2 && p.coins >= levelCost;
    const progressScore =
      p.level * 100 +
      p.coins +
      p.stats.duelsWon * 8 +
      (canAffordNext ? 30 : 0) +
      (isMatchPoint ? 60 : 0);
    return {
      player: p,
      isMatchPoint,
      progressScore,
    };
  });

  scored.sort((a, b) => {
    if (b.player.level !== a.player.level) return b.player.level - a.player.level;
    if (b.player.coins !== a.player.coins) return b.player.coins - a.player.coins;
    if (b.player.stats.duelsWon !== a.player.stats.duelsWon) {
      return b.player.stats.duelsWon - a.player.stats.duelsWon;
    }
    return a.player.seatIndex - b.player.seatIndex;
  });

  // Assign competition ranks (exact ties on level/coins/duelsWon share the same rank)
  const ranks: number[] = [];
  for (let i = 0; i < scored.length; i++) {
    if (i === 0) {
      ranks.push(1);
    } else {
      const prev = scored[i - 1].player;
      const curr = scored[i].player;
      const sameTier =
        prev.level === curr.level &&
        prev.coins === curr.coins &&
        prev.stats.duelsWon === curr.stats.duelsWon;
      ranks.push(sameTier ? ranks[i - 1] : i + 1);
    }
  }

  const maxRank = ranks.length > 0 ? Math.max(...ranks) : 1;
  const topScore = scored[0]?.progressScore ?? 0;
  const secondScore = scored[1]?.progressScore ?? topScore;

  const result: Record<string, PlayerStanding> = {};
  for (let i = 0; i < scored.length; i++) {
    const entry = scored[i];
    const rank = ranks[i];
    const isLeader = rank === 1;
    const isUnderdog = maxRank > 1 && rank === maxRank;
    const leadGap = isLeader ? Math.max(0, topScore - secondScore) : 0;
    result[entry.player.id] = {
      playerId: entry.player.id,
      rank,
      isLeader,
      isUnderdog,
      isMatchPoint: entry.isMatchPoint,
      progressScore: entry.progressScore,
      leadGap,
    };
  }

  return result;
}

/**
 * Returns true if `rival` is an underdog / clearly trailing behind `actor`
 * and should be spared from optional aggression when possible.
 */
export function shouldSpareRival(
  state: GameState,
  actor: PlayerState,
  rival: PlayerState,
  standings?: Record<string, PlayerStanding>
): boolean {
  const table = standings ?? assessPlayerStandings(state);
  const myInfo = table[actor.id];
  const rivalInfo = table[rival.id];
  if (!myInfo || !rivalInfo) return false;

  // Never spare the leader or anyone at match point!
  if (rivalInfo.isLeader || rivalInfo.isMatchPoint) return false;

  // Spare last-place players who are trailing behind us (or behind the field)
  const levelBehindMe = rival.level < actor.level;
  const scoreGapBehindMe = myInfo.progressScore - rivalInfo.progressScore;

  if (rivalInfo.isUnderdog && scoreGapBehindMe >= 15) {
    return true;
  }
  if (levelBehindMe && scoreGapBehindMe >= 65) {
    return true;
  }
  return false;
}

/**
 * Scores how attractive `rival` is as a target for `actor` under party-game
 * "target the 1st-place leader, spare the underdog" politics.
 */
export function scoreRivalThreat(
  state: GameState,
  actor: PlayerState,
  rival: PlayerState,
  kind: RivalTargetKind,
  standings?: Record<string, PlayerStanding>
): number {
  const table = standings ?? assessPlayerStandings(state);
  const myInfo = table[actor.id];
  const rivalInfo = table[rival.id];
  if (!myInfo || !rivalInfo) return 0;

  let score = 0;

  // 1. Rank-based Leader-Targeting Priority (strongest signal!)
  if (rivalInfo.isLeader) {
    score += 180 + Math.min(80, rivalInfo.leadGap * 0.6);
  } else if (rivalInfo.rank === 2) {
    // If actor is the leader, #2 is our closest challenger; otherwise mild priority
    score += myInfo.isLeader ? 75 : 35;
  }

  // Emergency bonus against anyone on Match Point (Lv.2 with Lv.3 coins)
  if (rivalInfo.isMatchPoint) {
    score += 110;
  }

  // Reward targeting players ahead of us in Level / Coins
  const levelDiff = rival.level - actor.level;
  if (levelDiff > 0) {
    score += levelDiff * 60;
  }
  if (rival.coins > actor.coins) {
    score += Math.min(50, (rival.coins - actor.coins) * 1.1);
  }

  // 2. Spare-the-Underdog Mercy Penalty (heavy down-weight so AI doesn't bully last place!)
  if (rivalInfo.isUnderdog) {
    score -= 150;
  }
  if (levelDiff < 0) {
    score += levelDiff * 45; // negative penalty
  }
  if (shouldSpareRival(state, actor, rival, table)) {
    score -= 70;
  }

  // 3. Action-specific tactical tie-breakers (kept below Leader vs Underdog gap)
  switch (kind) {
    case 'attack': {
      const canKo = rival.hp + rival.shield <= 2;
      // Only grant full KO-chase bonus on non-underdogs so a dying last-place rival
      // doesn't steal focus away from stopping the 1st-place Leader!
      if (canKo) {
        score += rivalInfo.isUnderdog ? 18 : 42;
      }
      score += rival.level * 12 + Math.min(35, rival.coins * 0.7);
      break;
    }
    case 'steal': {
      score += Math.min(60, rival.coins * 1.6);
      if (rival.coins < 4) score -= 40;
      break;
    }
    case 'disrupt': {
      const homeDist = findNearestHomeDistance(rival.tileId, state.mapId);
      score += rival.hand.length * 9 + (homeDist <= 4 ? 26 : 0);
      break;
    }
    case 'swap': {
      const myHomeDist = findNearestHomeDistance(actor.tileId, state.mapId);
      const rivalHomeDist = findNearestHomeDistance(rival.tileId, state.mapId);
      score += (myHomeDist - rivalHomeDist) * 14;
      break;
    }
    case 'duel': {
      const myChar = getCharacterDef(actor.characterId);
      const defChar = getCharacterDef(rival.characterId);
      const atkAdv = myChar.atk + actor.tempAtkBonus - defChar.def;
      score += atkAdv * 12 + Math.min(40, rival.coins * 0.9);
      if (rival.hp <= 4 && !rivalInfo.isUnderdog) score += 25;
      break;
    }
  }

  return score;
}

/**
 * Selects the highest-priority rival target for offensive / disruptive actions,
 * strongly favoring the 1st-place leader and avoiding underdogs whenever possible.
 */
export function choosePriorityRival(
  state: GameState,
  actor: PlayerState,
  rivals: PlayerState[],
  kind: RivalTargetKind,
  standings?: Record<string, PlayerStanding>
): PlayerState | undefined {
  if (rivals.length === 0) return undefined;
  const table = standings ?? assessPlayerStandings(state);
  return [...rivals].sort((a, b) => {
    const scoreDiff =
      scoreRivalThreat(state, actor, b, kind, table) -
      scoreRivalThreat(state, actor, a, kind, table);
    if (scoreDiff !== 0) return scoreDiff;
    if (b.level !== a.level) return b.level - a.level;
    if (b.coins !== a.coins) return b.coins - a.coins;
    return a.seatIndex - b.seatIndex;
  })[0];
}

function chooseTurnStartAction(
  state: GameState,
  player: PlayerState
): ClientAction {
  const rivals = getRivals(state, player.id);
  const standings = assessPlayerStandings(state);
  const myStanding = standings[player.id];
  const levelCost = getLevelUpCost(player, state.settings.levelUpCostMultiplier);
  const canAffordLevelUp = player.level < 3 && player.coins >= levelCost;
  const distToHome = findNearestHomeDistance(player.tileId, state.mapId);

  // Filter out rivals we prefer to spare when checking optional hostile plays
  const nonSparedRivals = rivals.filter(
    (r) => !shouldSpareRival(state, player, r, standings)
  );
  const leaderRival = rivals.find((r) => standings[r.id]?.isLeader);

  // 1. Character Active Skill when off cooldown & advantageous
  if (!player.hasUsedSkillThisTurn && player.skillCooldownLeft === 0) {
    switch (player.characterId) {
      case 'deepseek': {
        // Always huge value (+8 coins & -25% next level-up)
        return { type: 'use_skill' };
      }
      case 'gemini': {
        // If within 1..6 steps of a Home and can level up, nail exact distance!
        if (canAffordLevelUp && distToHome >= 1 && distToHome <= 6) {
          return { type: 'use_skill', mode: 'fixed', diceValue: distToHome };
        }
        return { type: 'use_skill', mode: 'double' };
      }
      case 'claude': {
        const target = choosePriorityRival(
          state,
          player,
          rivals,
          'disrupt',
          standings
        );
        return { type: 'use_skill', targetId: target?.id };
      }
      case 'grok': {
        const swapCandidate = choosePriorityRival(
          state,
          player,
          rivals,
          'swap',
          standings
        );
        if (swapCandidate) {
          const targetHomeDist = findNearestHomeDistance(
            swapCandidate.tileId,
            state.mapId
          );
          if (canAffordLevelUp && distToHome > 6 && targetHomeDist <= 3) {
            return { type: 'use_skill', mode: 'swap', targetId: swapCandidate.id };
          }
        }
        const atkTarget = choosePriorityRival(
          state,
          player,
          nonSparedRivals.length > 0 ? nonSparedRivals : rivals,
          'attack',
          standings
        );
        if (atkTarget && !shouldSpareRival(state, player, atkTarget, standings)) {
          return { type: 'use_skill', mode: 'damage', targetId: atkTarget.id };
        }
        break;
      }
      case 'chatgpt': {
        // Especially eager when the 1st-place Leader is within strike range
        const closeLeader =
          leaderRival &&
          findShortestPathDistance(player.tileId, leaderRival.tileId, state.mapId) <= 6;
        const closeNonSpared = nonSparedRivals.some(
          (r) => findShortestPathDistance(player.tileId, r.tileId, state.mapId) <= 6
        );
        if (closeLeader || closeNonSpared || player.hp >= 6) {
          return { type: 'use_skill' };
        }
        break;
      }
    }
  }

  // 2. Smart Action / Trap Cards
  const playable = getPlayableActionCards(state, player.id);
  if (playable.length > 0) {
    // Defensive self-protection gets extra priority when AI is #1 (expecting heat!)
    const healThreshold = myStanding?.isLeader ? player.maxHp - 3 : player.maxHp - 4;
    if (playable.includes('heal_elixir') && player.hp <= healThreshold) {
      return { type: 'play_card', cardId: 'heal_elixir' };
    }
    if (
      playable.includes('star_shield') &&
      myStanding?.isLeader &&
      player.shield < 4
    ) {
      return { type: 'play_card', cardId: 'star_shield' };
    }
    if (
      playable.includes('star_warp') &&
      canAffordLevelUp &&
      distToHome >= 4
    ) {
      return { type: 'play_card', cardId: 'star_warp' };
    }
    if (playable.includes('draw_feast') && player.hand.length < getMaxHandSize(player)) {
      return { type: 'play_card', cardId: 'draw_feast' };
    }
    if (playable.includes('coin_heist') && rivals.length > 0) {
      const preferredPool = nonSparedRivals.filter((r) => r.coins >= 6);
      const target = choosePriorityRival(
        state,
        player,
        preferredPool,
        'steal',
        standings
      );
      if (target) {
        return { type: 'play_card', cardId: 'coin_heist', targetId: target.id };
      }
    }
    if (playable.includes('snipe_bolt') && nonSparedRivals.length > 0) {
      const target = choosePriorityRival(
        state,
        player,
        nonSparedRivals,
        'attack',
        standings
      );
      if (target) {
        return { type: 'play_card', cardId: 'snipe_bolt', targetId: target.id };
      }
    }
    if (playable.includes('precision_dice') && canAffordLevelUp && distToHome >= 1 && distToHome <= 6) {
      return { type: 'play_card', cardId: 'precision_dice', diceValue: distToHome };
    }
    if (playable.includes('dash_double') && player.fixedMoveValue === null && distToHome >= 5) {
      return { type: 'play_card', cardId: 'dash_double' };
    }
    if (playable.includes('emp_jam') && nonSparedRivals.length > 0) {
      const target = choosePriorityRival(
        state,
        player,
        nonSparedRivals,
        'disrupt',
        standings
      );
      if (target) {
        return { type: 'play_card', cardId: 'emp_jam', targetId: target.id };
      }
    }
    if (
      playable.includes('global_tax') &&
      ((leaderRival && leaderRival.coins >= 8) ||
        nonSparedRivals.some((r) => r.coins >= 8))
    ) {
      return { type: 'play_card', cardId: 'global_tax' };
    }
    if (playable.includes('star_shield') && player.shield < 4) {
      return { type: 'play_card', cardId: 'star_shield' };
    }
    if (playable.includes('mirror_drain') && nonSparedRivals.length > 0) {
      const target = choosePriorityRival(
        state,
        player,
        nonSparedRivals,
        'steal',
        standings
      );
      if (target) {
        return { type: 'play_card', cardId: 'mirror_drain', targetId: target.id };
      }
    }
    if (playable.includes('freeze_trap')) {
      return { type: 'play_card', cardId: 'freeze_trap', tileId: player.tileId };
    }
    if (playable.includes('quantum_tunnel') && rivals.length > 0 && player.hp >= 7) {
      const pool = nonSparedRivals.length > 0 ? nonSparedRivals : [];
      const target = choosePriorityRival(state, player, pool, 'attack', standings);
      if (target) {
        return { type: 'play_card', cardId: 'quantum_tunnel', targetId: target.id };
      }
    }
    if (playable.includes('bomb_trap')) {
      return { type: 'play_card', cardId: 'bomb_trap', tileId: player.tileId };
    }
    if (playable.includes('tax_trap')) {
      return { type: 'play_card', cardId: 'tax_trap', tileId: player.tileId };
    }
    if (playable.includes('chaos_swap') && canAffordLevelUp && distToHome > 6) {
      const swapCandidates = rivals.filter(
        (r) => findNearestHomeDistance(r.tileId, state.mapId) + 3 < distToHome
      );
      const bestSwap = choosePriorityRival(
        state,
        player,
        swapCandidates,
        'swap',
        standings
      );
      if (bestSwap) {
        return { type: 'play_card', cardId: 'chaos_swap', targetId: bestSwap.id };
      }
    }
  }

  // 3. Default: roll movement dice
  return { type: 'roll_move' };
}

function chooseBranchAction(
  state: GameState,
  player: PlayerState
): ClientAction {
  const pending = state.pendingBranch;
  if (!pending || pending.options.length === 0) {
    return { type: 'step_move' };
  }

  const levelCost = getLevelUpCost(player, state.settings.levelUpCostMultiplier);
  const canLevelUp = player.level < 3 && player.coins >= levelCost;
  const boss = state.mobs.find((m) => m.isBoss);
  const standings = assessPlayerStandings(state);
  const leaderRival = getRivals(state, player.id).find(
    (r) => standings[r.id]?.isLeader
  );

  let bestOption = pending.options[0];
  let bestScore = Number.NEGATIVE_INFINITY;

  for (const optionId of pending.options) {
    let score = 0;
    const tile = getTileById(optionId, state.mapId);
    const homeDist = findNearestHomeDistance(optionId, state.mapId);

    // 1. Strongly prioritize nearest Home when ready to Level Up
    if (canLevelUp) {
      score += 120 - homeDist * 14;
    } else {
      score += 20 - homeDist * 2;
    }

    // 1b. Intercept the 1st-place Leader when healthy and not rushing Home
    if (leaderRival && !canLevelUp && player.hp >= 6) {
      const distToLeader = findShortestPathDistance(
        optionId,
        leaderRival.tileId,
        state.mapId
      );
      if (distToLeader <= 3) {
        score += (4 - distToLeader) * 9;
      }
    }

    // 2. Avoid Boss Jensen if carrying lots of coins or low HP
    if (boss) {
      const bossDist = findShortestPathDistance(optionId, boss.tileId, state.mapId);
      if (bossDist <= 2 && (player.coins >= 14 || player.hp <= 5)) {
        score -= 45;
      }
    }

    // 3. Avoid enemy traps
    const enemyTrap = state.traps.find(
      (t) => t.tileId === optionId && t.ownerPlayerId !== player.id
    );
    if (enemyTrap) {
      score -= 35;
    }

    // 4. Evaluate immediate tile value
    switch (tile.type) {
      case 'home':
        score += canLevelUp ? 80 : 12;
        break;
      case 'coins_plus':
        score += 28;
        break;
      case 'draw':
        score += player.hand.length < getMaxHandSize(player) ? 20 : 6;
        break;
      case 'heal':
        score += player.hp <= player.maxHp * 0.6 ? 34 : 8;
        break;
      case 'shop':
        score += player.coins >= 12 && !canLevelUp ? 16 : 6;
        break;
      case 'event':
        score += 12;
        break;
      case 'coins_minus':
      case 'trap':
        score -= 22;
        break;
      case 'mob':
        score += player.hp >= 7 ? 10 : -20;
        break;
      case 'duel':
        score += player.hp >= 7 ? 12 : -18;
        break;
      case 'warp':
        score += 8;
        break;
      case 'roulette':
        score += 24;
        break;
      case 'fortune':
        score += 20;
        break;
      case 'gift':
        score += 26;
        break;
    }

    if (score > bestScore) {
      bestScore = score;
      bestOption = optionId;
    }
  }

  return { type: 'choose_branch', nextTileId: bestOption };
}

function chooseDuelPromptAction(
  state: GameState,
  player: PlayerState
): ClientAction {
  const prompt = state.pendingDuel;
  if (!prompt) return { type: 'respond_duel', accept: false };
  const defender = state.players.find((p) => p.id === prompt.defenderId);
  if (!defender) return { type: 'respond_duel', accept: false };

  const standings = assessPlayerStandings(state);
  const defStanding = standings[defender.id];
  const levelCost = getLevelUpCost(player, state.settings.levelUpCostMultiplier);
  const canLevelUp = player.level < 3 && player.coins >= levelCost;

  // Don't risk a duel when critically low HP and carrying enough coins to level up
  if (canLevelUp && player.hp <= 4) {
    return { type: 'respond_duel', accept: false };
  }

  // 1. Always try to stop the 1st-place Leader or Match-Point rival (unless near-KO)!
  if (defStanding?.isLeader || defStanding?.isMatchPoint) {
    if (player.hp >= 4 || player.shield >= 2) {
      return { type: 'respond_duel', accept: true };
    }
  }

  // 2. Spare the Underdog: don't kick a trailing / last-place player while they're down!
  if (shouldSpareRival(state, player, defender, standings)) {
    return { type: 'respond_duel', accept: false };
  }

  const myChar = getCharacterDef(player.characterId);
  const defChar = getCharacterDef(defender.characterId);
  const atkAdvantage = myChar.atk + player.tempAtkBonus - defChar.def;

  if (
    defender.coins >= 14 ||
    defender.hp <= 4 ||
    atkAdvantage >= 2 ||
    player.bonusWinSteal > 0
  ) {
    return { type: 'respond_duel', accept: true };
  }

  return { type: 'respond_duel', accept: false };
}

function chooseCombatAction(
  state: GameState,
  player: PlayerState
): ClientAction {
  const combat = state.activeCombat;
  if (!combat) return { type: 'combat_acknowledge' };

  if (combat.step === 'resolved') {
    return { type: 'combat_acknowledge' };
  }

  if (combat.step === 'attacker_card') {
    const atkCards = getPlayableCombatCards(state, player.id, 'attacker');
    let chosen: CardId | undefined;
    const defenderPlayer = combat.defenderIsMob
      ? undefined
      : state.players.find((p) => p.id === combat.defenderId);
    const defenderMob = combat.defenderIsMob
      ? state.mobs.find((m) => m.id === combat.defenderId)
      : undefined;

    const standings = defenderPlayer ? assessPlayerStandings(state) : undefined;
    const defStanding =
      defenderPlayer && standings ? standings[defenderPlayer.id] : undefined;
    const isDefenderSparedUnderdog =
      defenderPlayer && standings
        ? shouldSpareRival(state, player, defenderPlayer, standings)
        : false;

    const highStakes =
      (defenderMob && defenderMob.isBoss) ||
      Boolean(defStanding?.isLeader || defStanding?.isMatchPoint) ||
      (!isDefenderSparedUnderdog &&
        defenderPlayer &&
        (defenderPlayer.coins >= 12 || defenderPlayer.hp <= 5));

    if (highStakes && atkCards.includes('atk_boost_3')) {
      chosen = 'atk_boost_3';
    } else if (player.hp <= player.maxHp - 2 && atkCards.includes('vampiric_blade')) {
      chosen = 'vampiric_blade';
    } else if (!isDefenderSparedUnderdog && atkCards.includes('atk_boost_2')) {
      chosen = 'atk_boost_2';
    } else if (!isDefenderSparedUnderdog && atkCards.includes('vampiric_blade')) {
      chosen = 'vampiric_blade';
    } else if (!isDefenderSparedUnderdog && atkCards.includes('atk_boost_3')) {
      chosen = 'atk_boost_3';
    }

    return { type: 'combat_attacker_roll', cardId: chosen };
  }

  // step === 'defender_choice'
  const defCards = getPlayableCombatCards(state, player.id, 'defender');
  const myChar = getCharacterDef(player.characterId);
  const incomingAtk = combat.attackRoll?.total ?? 6;
  const effectiveHp = player.hp + player.shield;

  // Smoke escape if attack looks lethal or carrying big coins against Boss
  if (
    defCards.includes('smoke_escape') &&
    (incomingAtk >= effectiveHp + myChar.def + 2 ||
      (combat.attackerIsMob && player.coins >= 16))
  ) {
    return {
      type: 'combat_defender_respond',
      action: 'escape',
      cardId: 'smoke_escape',
    };
  }

  // Evade when EVA strongly beats DEF or defense is likely lethal anyway
  const expectedDefDmg = Math.max(1, incomingAtk - (3.5 + myChar.def));
  const lethalThroughDef =
    expectedDefDmg >= effectiveHp &&
    !defCards.includes('def_boost_3') &&
    !defCards.includes('def_boost_2');

  if (myChar.eva > myChar.def + 1 || lethalThroughDef) {
    return { type: 'combat_defender_respond', action: 'evade' };
  }

  // Defend with smart card choice
  let defCard: CardId | undefined;
  if (incomingAtk >= effectiveHp + myChar.def && defCards.includes('def_boost_3')) {
    defCard = 'def_boost_3';
  } else if (
    incomingAtk >= 6 &&
    defCards.includes('quantum_dodge')
  ) {
    defCard = 'quantum_dodge';
  } else if (
    incomingAtk >= 6 &&
    defCards.includes('def_boost_2')
  ) {
    defCard = 'def_boost_2';
  } else if (
    effectiveHp >= 6 &&
    defCards.includes('counter_surge')
  ) {
    defCard = 'counter_surge';
  } else if (incomingAtk >= 7 && defCards.includes('def_boost_3')) {
    defCard = 'def_boost_3';
  }

  return {
    type: 'combat_defender_respond',
    action: 'defend',
    cardId: defCard,
  };
}

function chooseShopAction(
  state: GameState,
  player: PlayerState
): ClientAction {
  const shop = state.pendingShop;
  if (!shop || player.hand.length >= getMaxHandSize(player)) {
    return { type: 'shop_close' };
  }

  const levelCost = getLevelUpCost(player, state.settings.levelUpCostMultiplier);
  const priority: CardId[] = [
    'star_warp',
    'precision_dice',
    'dash_double',
    'atk_boost_3',
    'def_boost_3',
    'smoke_escape',
    'coin_heist',
    'draw_feast',
    'heal_elixir',
    'atk_boost_2',
    'def_boost_2',
    'snipe_bolt',
  ];

  const affordable = shop.items.filter((item) => {
    if (player.coins < item.price) return false;
    // Don't dip below next level-up cost if already able to level up
    if (
      player.level < 3 &&
      player.coins >= levelCost &&
      player.coins - item.price < levelCost
    ) {
      return false;
    }
    return true;
  });

  if (affordable.length === 0) {
    return { type: 'shop_close' };
  }

  affordable.sort((a, b) => {
    const ai = priority.indexOf(a.cardId);
    const bi = priority.indexOf(b.cardId);
    const rankA = ai === -1 ? 99 : ai;
    const rankB = bi === -1 ? 99 : bi;
    if (rankA !== rankB) return rankA - rankB;
    return getCardDef(a.cardId).cost - getCardDef(b.cardId).cost;
  });

  return { type: 'shop_buy', cardId: affordable[0].cardId };
}

function chooseFortuneAction(
  state: GameState,
  player: PlayerState
): ClientAction {
  const pending = state.pendingFortune;
  if (!pending?.options || pending.chosenIndex !== null) {
    return { type: 'acknowledge_fortune' };
  }

  const levelCost = getLevelUpCost(player, state.settings.levelUpCostMultiplier);
  const effectiveHp = player.hp + player.shield;
  const handSpace = Math.max(0, getMaxHandSize(player) - player.hand.length);

  const scoreOption = (opt: (typeof pending.options)[number]): number => {
    let score = 0;
    const coinsDelta = opt.coinsDelta ?? 0;
    const hpDelta = opt.hpDelta ?? 0;
    const shieldDelta = opt.shieldDelta ?? 0;
    const drawCards = opt.drawCards ?? 0;

    // Never voluntarily KO ourselves with a risky HP sacrifice
    if (hpDelta < 0 && effectiveHp + hpDelta <= 1) {
      score -= 200;
    }

    // Coins value (extra high when crossing level-up threshold!)
    if (coinsDelta > 0) {
      score += coinsDelta * 2.5;
      if (
        player.level < 3 &&
        player.coins < levelCost &&
        player.coins + coinsDelta >= levelCost
      ) {
        score += 35;
      }
    } else if (coinsDelta < 0) {
      score += coinsDelta * 3;
    }

    // HP value (huge when injured)
    if (hpDelta > 0) {
      const missingHp = player.maxHp - player.hp;
      score += Math.min(missingHp, hpDelta) * (player.hp <= player.maxHp * 0.55 ? 16 : 6);
    } else if (hpDelta < 0) {
      score += hpDelta * (player.hp <= 5 ? 14 : 6);
    }

    // Shield value
    score += shieldDelta * (player.hp <= 6 ? 10 : 6);

    // Card draw value
    score += Math.min(handSpace, drawCards) * 11;

    return score;
  };

  const s0 = scoreOption(pending.options[0]);
  const s1 = scoreOption(pending.options[1]);
  return { type: 'choose_fortune', optionIndex: s1 > s0 ? 1 : 0 };
}

export function computeAiAction(
  state: GameState,
  playerId: string
): ClientAction {
  const player = state.players.find((p) => p.id === playerId);
  if (!player) {
    return { type: 'step_move' };
  }

  switch (state.phase) {
    case 'recovery_roll':
      return { type: 'roll_recovery' };
    case 'turn_start':
      return chooseTurnStartAction(state, player);
    case 'choose_target':
      return { type: 'cancel_target' };
    case 'moving':
      return { type: 'step_move' };
    case 'choose_branch':
      return chooseBranchAction(state, player);
    case 'prompt_levelup':
      // Always accept Level-Up!
      return { type: 'respond_levelup', accept: true };
    case 'prompt_duel':
      return chooseDuelPromptAction(state, player);
    case 'choose_shop':
      return chooseShopAction(state, player);
    case 'roulette':
      return state.pendingRoulette && !state.pendingRoulette.spun
        ? { type: 'spin_roulette' }
        : { type: 'acknowledge_roulette' };
    case 'fortune':
      return chooseFortuneAction(state, player);
    case 'gift_box':
      return { type: 'acknowledge_gift' };
    case 'minigame': {
      const mg = state.pendingMiniGame;
      if (!mg) return { type: 'minigame_acknowledge' };
      if (mg.outcome !== 'pending') return { type: 'minigame_acknowledge' };
      if (mg.kind === 'rps') {
        const choices = ['rock', 'paper', 'scissors'] as const;
        return {
          type: 'minigame_move',
          rpsChoice: choices[(state.turn + state.actionSeq) % 3],
        };
      }
      const emptyIdx = mg.board?.findIndex((c) => c === null) ?? 0;
      return { type: 'minigame_move', cellIndex: Math.max(0, emptyIdx) };
    }
    case 'combat':
      return chooseCombatAction(state, player);
    case 'game_over':
    default:
      return { type: 'combat_acknowledge' };
  }
}
