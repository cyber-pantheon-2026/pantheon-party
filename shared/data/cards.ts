import type { CardDef, CardId } from '../types';

export const CARDS: Record<CardId, CardDef> = {
  dash_double: {
    id: 'dash_double',
    category: 'action',
    targetMode: 'none',
    artSlot: 'move',
    cost: 8,
    icon: '⚡',
    color: '#38bdf8',
    name: {
      'zh-TW': '星穹衝刺',
      en: 'Starlight Dash',
      ja: '星穹ダッシュ',
    },
    description: {
      'zh-TW': '本回合移動改為投擲 2 顆骰子（2d6）。',
      en: 'Roll an extra movement die (2d6) this turn.',
      ja: 'このターンの移動ダイスが2個（2d6）になる。',
    },
  },
  precision_dice: {
    id: 'precision_dice',
    category: 'action',
    targetMode: 'dice_value',
    artSlot: 'move',
    cost: 10,
    icon: '🎯',
    color: '#a78bfa',
    name: {
      'zh-TW': '精密控骰',
      en: 'Precision Die',
      ja: '精密コントロール',
    },
    description: {
      'zh-TW': '指定本回合移動步數（1~6 任選）。',
      en: 'Choose your exact movement roll (1 to 6) this turn.',
      ja: 'このターンの移動歩数を1〜6から指定する。',
    },
  },
  star_warp: {
    id: 'star_warp',
    category: 'action',
    targetMode: 'none',
    artSlot: 'move',
    cost: 14,
    icon: '🌀',
    color: '#c084fc',
    name: {
      'zh-TW': '升星折躍',
      en: 'Starlight Warp',
      ja: '星屑ワープ',
    },
    description: {
      'zh-TW': '立刻傳送至距離最近的升星之家。',
      en: 'Instantly teleport to the nearest Home pad.',
      ja: '最も近いホームマスへ即座にワープする。',
    },
  },
  chaos_swap: {
    id: 'chaos_swap',
    category: 'action',
    targetMode: 'rival',
    artSlot: 'chaos',
    cost: 12,
    icon: '🔀',
    color: '#f472b6',
    name: {
      'zh-TW': '空間置換',
      en: 'Chaos Swap',
      ja: '空間スワップ',
    },
    description: {
      'zh-TW': '與指定的對手強制互換棋盤位置。',
      en: 'Swap board positions with a chosen rival.',
      ja: '指定したライバルとボード上の位置を強制交換。',
    },
  },
  coin_heist: {
    id: 'coin_heist',
    category: 'action',
    targetMode: 'rival',
    artSlot: 'heist',
    cost: 10,
    icon: '💰',
    color: '#facc15',
    name: {
      'zh-TW': '星幣劫案',
      en: 'Coin Heist',
      ja: 'コイン強奪',
    },
    description: {
      'zh-TW': '從指定對手身上直接搶奪 6~10 星幣。',
      en: 'Steal 6 to 10 coins directly from a chosen rival.',
      ja: '指定ライバルから6〜10スターコインを直接奪う。',
    },
  },
  bomb_trap: {
    id: 'bomb_trap',
    category: 'trap',
    targetMode: 'tile',
    artSlot: 'trap',
    cost: 8,
    icon: '💣',
    color: '#ef4444',
    name: {
      'zh-TW': '高爆炸彈',
      en: 'Nova Bomb Trap',
      ja: '高爆トラップ',
    },
    description: {
      'zh-TW': '在目前格或指定格埋設炸彈，對手踩中立即 -3 HP。',
      en: 'Place a bomb trap (-3 HP to the first rival who steps on it).',
      ja: '現在マスに爆弾を設置。踏んだライバルに-3 HP。',
    },
  },
  tax_trap: {
    id: 'tax_trap',
    category: 'trap',
    targetMode: 'tile',
    artSlot: 'trap',
    cost: 9,
    icon: '🧾',
    color: '#f59e0b',
    name: {
      'zh-TW': '算力課稅陷阱',
      en: 'Compute Tax Trap',
      ja: '算力課税トラップ',
    },
    description: {
      'zh-TW': '埋設扣稅陷阱，對手踩中時強制繳交 10 星幣給你。',
      en: 'Place a tax trap that transfers 10 coins from a rival to you.',
      ja: '課税トラップを設置。踏んだライバルから10コイン徴収。',
    },
  },
  global_tax: {
    id: 'global_tax',
    category: 'action',
    targetMode: 'none',
    artSlot: 'chaos',
    cost: 12,
    icon: '🌪️',
    color: '#ec4899',
    name: {
      'zh-TW': '全場大混亂',
      en: 'Pantheon Chaos',
      ja: 'カオス・ストーム',
    },
    description: {
      'zh-TW': '隨機觸發：所有對手扣 5 幣（你收稅 +6），或全場玩家位置大洗牌！',
      en: '50/50 Chaos: tax all rivals 5 coins (+6 to you) OR shuffle all players!',
      ja: 'ランダム発動：全ライバル-5コイン（自分+6）または全員の位置シャッフル！',
    },
  },
  heal_elixir: {
    id: 'heal_elixir',
    category: 'action',
    targetMode: 'none',
    artSlot: 'defend',
    cost: 8,
    icon: '🧪',
    color: '#34d399',
    name: {
      'zh-TW': '星露靈藥',
      en: 'Astral Elixir',
      ja: '星露エリクサー',
    },
    description: {
      'zh-TW': '恢復 +4 HP 並清除移動減益狀態。',
      en: 'Restore +4 HP and cleanse movement penalties.',
      ja: 'HPを+4回復し、移動デバフを浄化する。',
    },
  },
  draw_feast: {
    id: 'draw_feast',
    category: 'action',
    targetMode: 'none',
    artSlot: 'heist',
    cost: 9,
    icon: '🃏',
    color: '#60a5fa',
    name: {
      'zh-TW': '靈感盛宴',
      en: 'Prompt Feast',
      ja: 'インスピレーション祭',
    },
    description: {
      'zh-TW': '立刻抽 2 張牌並獲得 +4 星幣。',
      en: 'Immediately draw 2 cards and gain +4 coins.',
      ja: '即座にカードを2枚引き、+4スターコイン獲得。',
    },
  },
  snipe_bolt: {
    id: 'snipe_bolt',
    category: 'action',
    targetMode: 'rival',
    artSlot: 'attack',
    cost: 11,
    icon: '🏹',
    color: '#fb7185',
    name: {
      'zh-TW': '軌道狙擊',
      en: 'Orbital Snipe',
      ja: '軌道スナイプ',
    },
    description: {
      'zh-TW': '遠程狙擊指定對手造成 2 點直接傷害（可擊倒並收割星幣）。',
      en: 'Deal 2 direct damage to a chosen rival (can trigger KO!).',
      ja: '指定ライバルに2直接ダメージ（撃破時はコイン奪取）。',
    },
  },
  emp_jam: {
    id: 'emp_jam',
    category: 'action',
    targetMode: 'rival',
    artSlot: 'chaos',
    cost: 10,
    icon: '📡',
    color: '#818cf8',
    name: {
      'zh-TW': '電磁干擾',
      en: 'EMP Jammer',
      ja: 'EMPジャマー',
    },
    description: {
      'zh-TW': '棄掉目標 1 張隨機手牌，並使其下回合移動步數 -2。',
      en: 'Discard 1 random card from target rival and apply -2 move penalty.',
      ja: '対象のランダム手札を1枚破棄し、次ターンの移動歩数-2。',
    },
  },
  atk_boost_2: {
    id: 'atk_boost_2',
    category: 'combat_atk',
    targetMode: 'none',
    artSlot: 'attack',
    cost: 6,
    icon: '⚔️',
    color: '#f97316',
    name: {
      'zh-TW': '算力增幅',
      en: 'Compute Boost',
      ja: '算力ブースト',
    },
    description: {
      'zh-TW': '戰鬥進攻時打出，本場攻擊骰 +2。',
      en: 'Play when attacking: +2 to your Attack roll.',
      ja: '攻撃時に使用：攻撃ダイス+2。',
    },
  },
  atk_boost_3: {
    id: 'atk_boost_3',
    category: 'combat_atk',
    targetMode: 'none',
    artSlot: 'attack',
    cost: 11,
    icon: '🔥',
    color: '#dc2626',
    name: {
      'zh-TW': '超載猛擊',
      en: 'Overclock Strike',
      ja: 'オーバークロック撃',
    },
    description: {
      'zh-TW': '戰鬥進攻時打出，本場攻擊骰 +3。',
      en: 'Play when attacking: +3 to your Attack roll.',
      ja: '攻撃時に使用：攻撃ダイス+3。',
    },
  },
  def_boost_2: {
    id: 'def_boost_2',
    category: 'combat_def',
    targetMode: 'none',
    artSlot: 'defend',
    cost: 6,
    icon: '🛡️',
    color: '#0ea5e9',
    name: {
      'zh-TW': '防火牆護壁',
      en: 'Firewall Guard',
      ja: 'ファイアウォール',
    },
    description: {
      'zh-TW': '戰鬥防禦時打出，本場防禦骰 +2。',
      en: 'Play when defending: +2 to your Defense roll.',
      ja: '防御時に使用：防御ダイス+2。',
    },
  },
  def_boost_3: {
    id: 'def_boost_3',
    category: 'combat_def',
    targetMode: 'none',
    artSlot: 'defend',
    cost: 11,
    icon: '✨',
    color: '#0284c7',
    name: {
      'zh-TW': '神諭聖盾',
      en: 'Oracle Aegis',
      ja: 'オラクル聖盾',
    },
    description: {
      'zh-TW': '戰鬥防禦時打出，本場防禦骰 +3。',
      en: 'Play when defending: +3 to your Defense roll.',
      ja: '防御時に使用：防御ダイス+3。',
    },
  },
  counter_surge: {
    id: 'counter_surge',
    category: 'combat_def',
    targetMode: 'none',
    artSlot: 'attack',
    cost: 10,
    icon: '⚡',
    color: '#eab308',
    name: {
      'zh-TW': '逆轉反擊',
      en: 'Counter Surge',
      ja: 'カウンターサージ',
    },
    description: {
      'zh-TW': '戰鬥防禦時打出：若承受攻擊後存活，反擊攻擊骰額外 +3！',
      en: 'Play when defending: if you survive, your counter-attack gains +3 ATK!',
      ja: '防御時に使用：生存して反撃する際、反撃ATK+3！',
    },
  },
  smoke_escape: {
    id: 'smoke_escape',
    category: 'combat_util',
    targetMode: 'none',
    artSlot: 'move',
    cost: 9,
    icon: '💨',
    color: '#94a3b8',
    name: {
      'zh-TW': '煙霧脫逃',
      en: 'Smoke Escape',
      ja: '煙幕エスケープ',
    },
    description: {
      'zh-TW': '戰鬥防禦時打出：立刻安全脫離戰鬥，不受任何傷害。',
      en: 'Play when defending: escape combat immediately with 0 damage.',
      ja: '防御時に使用：即座に戦闘から離脱しダメージを受けない。',
    },
  },
};

export const CARD_LIST: CardDef[] = Object.values(CARDS);

export const ACTION_CARD_IDS: CardId[] = CARD_LIST.filter(
  (c) => c.category === 'action' || c.category === 'trap'
).map((c) => c.id);

export const COMBAT_ATK_CARD_IDS: CardId[] = CARD_LIST.filter(
  (c) => c.category === 'combat_atk'
).map((c) => c.id);

export const COMBAT_DEF_CARD_IDS: CardId[] = CARD_LIST.filter(
  (c) => c.category === 'combat_def' || c.category === 'combat_util'
).map((c) => c.id);

export function getCardDef(id: CardId): CardDef {
  return CARDS[id];
}
