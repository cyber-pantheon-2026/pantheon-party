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

function chooseBestRivalForAttack(
  rivals: PlayerState[]
): PlayerState | undefined {
  if (rivals.length === 0) return undefined;
  return [...rivals].sort((a, b) => {
    // Prefer low HP target that can be KO'd, or richest leader
    const aKill = a.hp + a.shield <= 2 ? 100 : 0;
    const bKill = b.hp + b.shield <= 2 ? 100 : 0;
    const aScore = aKill + a.level * 25 + a.coins;
    const bScore = bKill + b.level * 25 + b.coins;
    return bScore - aScore;
  })[0];
}

function chooseTurnStartAction(
  state: GameState,
  player: PlayerState
): ClientAction {
  const rivals = getRivals(state, player.id);
  const levelCost = getLevelUpCost(player, state.settings.levelUpCostMultiplier);
  const canAffordLevelUp = player.level < 3 && player.coins >= levelCost;
  const distToHome = findNearestHomeDistance(player.tileId, state.mapId);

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
        const target = [...rivals].sort(
          (a, b) => b.hand.length - a.hand.length || b.coins - a.coins
        )[0];
        return { type: 'use_skill', targetId: target?.id };
      }
      case 'grok': {
        const target = chooseBestRivalForAttack(rivals);
        if (target) {
          // If AI can level up and rival is right next to a Home while AI is far, swap!
          const targetHomeDist = findNearestHomeDistance(target.tileId, state.mapId);
          if (canAffordLevelUp && distToHome > 6 && targetHomeDist <= 3) {
            return { type: 'use_skill', mode: 'swap', targetId: target.id };
          }
          return { type: 'use_skill', mode: 'damage', targetId: target.id };
        }
        break;
      }
      case 'chatgpt': {
        // Use when a rival is within 6 steps ahead or player has healthy HP
        const closeRival = rivals.some(
          (r) => findShortestPathDistance(player.tileId, r.tileId, state.mapId) <= 6
        );
        if (closeRival || player.hp >= 6) {
          return { type: 'use_skill' };
        }
        break;
      }
    }
  }

  // 2. Smart Action / Trap Cards
  const playable = getPlayableActionCards(state, player.id);
  if (playable.length > 0) {
    // Immediate high-value cards first
    if (playable.includes('heal_elixir') && player.hp <= player.maxHp - 4) {
      return { type: 'play_card', cardId: 'heal_elixir' };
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
      const richest = [...rivals].sort((a, b) => b.coins - a.coins)[0];
      if (richest && richest.coins >= 6) {
        return { type: 'play_card', cardId: 'coin_heist', targetId: richest.id };
      }
    }
    if (playable.includes('snipe_bolt') && rivals.length > 0) {
      const target = chooseBestRivalForAttack(rivals);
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
    if (playable.includes('emp_jam') && rivals.length > 0) {
      const leader = [...rivals].sort(
        (a, b) => b.level - a.level || b.coins - a.coins
      )[0];
      if (leader) {
        return { type: 'play_card', cardId: 'emp_jam', targetId: leader.id };
      }
    }
    if (playable.includes('global_tax') && rivals.some((r) => r.coins >= 8)) {
      return { type: 'play_card', cardId: 'global_tax' };
    }
    if (playable.includes('star_shield') && player.shield < 4) {
      return { type: 'play_card', cardId: 'star_shield' };
    }
    if (playable.includes('mirror_drain') && rivals.length > 0) {
      const target = [...rivals].sort((a, b) => b.coins - a.coins)[0];
      if (target) {
        return { type: 'play_card', cardId: 'mirror_drain', targetId: target.id };
      }
    }
    if (playable.includes('freeze_trap')) {
      return { type: 'play_card', cardId: 'freeze_trap', tileId: player.tileId };
    }
    if (playable.includes('quantum_tunnel') && rivals.length > 0 && player.hp >= 7) {
      const target = chooseBestRivalForAttack(rivals);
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
      const bestSwap = [...rivals].sort(
        (a, b) =>
          findNearestHomeDistance(a.tileId) - findNearestHomeDistance(b.tileId)
      )[0];
      if (bestSwap && findNearestHomeDistance(bestSwap.tileId) + 3 < distToHome) {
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

  const levelCost = getLevelUpCost(player, state.settings.levelUpCostMultiplier);
  const canLevelUp = player.level < 3 && player.coins >= levelCost;

  // Don't risk a duel when low HP and carrying enough coins to level up
  if (canLevelUp && player.hp <= 4) {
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

    const highStakes =
      (defenderMob && defenderMob.isBoss) ||
      (defenderPlayer && (defenderPlayer.coins >= 12 || defenderPlayer.hp <= 5));

    if (highStakes && atkCards.includes('atk_boost_3')) {
      chosen = 'atk_boost_3';
    } else if (player.hp <= player.maxHp - 2 && atkCards.includes('vampiric_blade')) {
      chosen = 'vampiric_blade';
    } else if (atkCards.includes('atk_boost_2')) {
      chosen = 'atk_boost_2';
    } else if (atkCards.includes('vampiric_blade')) {
      chosen = 'vampiric_blade';
    } else if (atkCards.includes('atk_boost_3')) {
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
