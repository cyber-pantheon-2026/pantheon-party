/**
 * Pantheon Party — Shared Deterministic Types & Multiplayer Protocol Contract
 * Used by:
 *   1) shared/ (deterministic board/combat/card/AI rule engine)
 *   2) src/    (React 2.5D anime party frontend)
 *   3) worker/ (Cloudflare Workers + Durable Objects room server)
 */

export type Locale = 'zh-TW' | 'en' | 'ja';

export interface LocalizedText {
  'zh-TW': string;
  en: string;
  ja: string;
}

export type CharacterId = 'gemini' | 'chatgpt' | 'claude' | 'grok' | 'deepseek';

export interface CharacterDef {
  id: CharacterId;
  name: LocalizedText;
  title: LocalizedText;
  accentColor: string;
  secondaryColor: string;
  portrait: string;
  chibi: string;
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
  | 'shop';       // 商店格

export type BoardZone = 'astral_ring' | 'inner_sanctum' | 'chaos_bridge' | 'starlight_plaza';

export interface TileNode {
  id: number;
  /** Normalized board X coordinate in [0..1000] */
  x: number;
  /** Normalized board Y coordinate in [0..680] */
  y: number;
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
  | 'smoke_escape';   // 煙霧脫逃：直接脫離戰鬥免傷

export interface CardDef {
  id: CardId;
  category: CardCategory;
  targetMode: CardTargetMode;
  cost: number; // Shop purchase price in coins
  icon: string;
  color: string;
  name: LocalizedText;
  description: LocalizedText;
}

export interface TrapState {
  id: string;
  tileId: number;
  ownerPlayerId: string;
  kind: 'bomb' | 'tax';
  damage?: number;
  coinSteal?: number;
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
  /** Boss AI tracks the richest player's ID */
  targetPlayerId?: string;
}

export interface PlayerState {
  id: string;
  seatIndex: number; // 0..3 (always 4-player full room)
  name: string;
  characterId: CharacterId;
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
  /** KO state: must roll recovery threshold (e.g. >= 4) or auto-revive after recoveryTurnsLeft */
  isKo: boolean;
  koRecoveryTarget: number;
  koTurnsSpent: number;
  /** Temporary per-turn / persistent buffs */
  extraRollDice: number;          // e.g. +1 dice (2d6)
  fixedMoveValue: number | null;  // e.g. precision dice 1..6
  movePenalty: number;            // e.g. -2 from EMP jam
  tempAtkBonus: number;           // e.g. ChatGPT active skill +2 ATK this turn
  bonusWinSteal: number;          // e.g. ChatGPT active +5 steal on duel win
  levelUpDiscountPct: number;     // e.g. DeepSeek active -25% next level-up
  hasUsedSkillThisTurn: boolean;
  hasPlayedActionCardThisTurn: boolean;
  /** Telemetry / MVP stats */
  stats: {
    duelsWon: number;
    koCount: number;
    coinsEarned: number;
    bossHits: number;
    cardsPlayed: number;
    trapsTriggered: number;
  };
}

export type CombatStep =
  | 'attacker_card'   // Attacker may play 1 combat_atk card or roll directly
  | 'defender_choice' // Defender chooses Defend (+ optional combat_def card) OR Evade OR Smoke Escape
  | 'resolved';       // Final damage/counter/KO calculation done, waiting for acknowledge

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
  attackerId: string; // Player ID or Mob ID
  defenderId: string; // Player ID or Mob ID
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
  | 'turn_start'      // Active player can use skill, play action/trap card, or roll movement dice
  | 'recovery_roll'   // Active player is KO'd and must roll recovery dice
  | 'choose_target'   // Active player picking target rival / tile / fixed dice value for a card or skill
  | 'moving'          // Step-by-step movement animation / resolution
  | 'choose_branch'   // Fork intersection choice
  | 'prompt_levelup'  // Passing/landing on Home with enough coins to Level Up
  | 'prompt_duel'     // Passing/landing on another live player -> Challenge or Pass?
  | 'choose_shop'     // Landed on Shop tile -> buy card or leave
  | 'combat'          // Active Dice Duel modal (PvP / Mob / Boss)
  | 'game_over';      // Someone reached Lv.3 (or Turn 30 tiebreaker)

export interface GameState {
  seed: number;
  rngState: number;
  roomCode: string;
  turn: number;
  maxTurns: number;
  activePlayerIndex: number; // 0..3
  phase: GamePhase;
  players: PlayerState[];
  mobs: MobEntity[];
  traps: TrapState[];
  /** Movement state during 'moving' / prompts */
  stepsRemaining: number;
  lastMovePath: number[];
  lastDiceRoll: DiceRollEvent | null;
  pendingBranch: PendingBranchChoice | null;
  pendingLevelUp: PendingLevelUpPrompt | null;
  pendingDuel: PendingDuelPrompt | null;
  pendingShop: PendingShopOffer | null;
  pendingTarget: PendingTargetSelection | null;
  activeCombat: ActiveCombat | null;
  bossSpawned: boolean;
  winnerId: string | null;
  rankings: string[]; // Player IDs sorted 1st -> 4th
  log: LogEntry[];
  actionSeq: number;
}

export interface RoomSeatInfo {
  seatIndex: number;
  playerId: string;
  name: string;
  characterId: CharacterId;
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
