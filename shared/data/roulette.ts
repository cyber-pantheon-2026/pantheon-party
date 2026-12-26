import type {
  EventHostKey,
  FortuneChoiceOption,
  FortuneGrade,
  LocalizedText,
  RouletteSliceDef,
} from '../types';

/** Right-side (3 o'clock) pointer angle in standard SVG coordinates (0° = +X right, clockwise). */
export const ROULETTE_POINTER_ANGLE_DEG = 0;

/**
 * Computes the clockwise SVG rotation (in degrees) needed so that the center of
 * `outcomeIndex` lands directly under the right-side (3 o'clock / 0°) pointer.
 */
export function computeRouletteTargetRotation(
  outcomeIndex: number,
  sliceCount: number,
  fullSpins = 5
): number {
  const safeCount = Math.max(1, sliceCount);
  const idx = ((outcomeIndex % safeCount) + safeCount) % safeCount;
  const sliceDeg = 360 / safeCount;
  const centerOfWedge = idx * sliceDeg + sliceDeg / 2;
  const alignOffset =
    (((ROULETTE_POINTER_ANGLE_DEG - centerOfWedge) % 360) + 360) % 360;
  return fullSpins * 360 + alignOffset;
}

/**
 * Given a clockwise wheel rotation (in degrees), returns the slice index
 * currently positioned directly under the right-side (3 o'clock / 0°) pointer.
 */
export function getRouletteSliceIndexAtPointer(
  rotationDeg: number,
  sliceCount: number
): number {
  const safeCount = Math.max(1, sliceCount);
  const sliceDeg = 360 / safeCount;
  const localAngleAtPointer =
    (((ROULETTE_POINTER_ANGLE_DEG - rotationDeg) % 360) + 360) % 360;
  return Math.floor(localAngleAtPointer / sliceDeg) % safeCount;
}

/**
 * 10 hilarious, balanced, trilingual Fortune Roulette slices for Pantheon Party 3D.
 */
export const ROULETTE_SLICES: RouletteSliceDef[] = [
  {
    id: 'jackpot_25',
    color: '#facc15',
    icon: '💎',
    label: {
      'zh-TW': '星穹頭獎 +25',
      en: 'Jackpot +25',
      ja: '大当たり +25',
    },
    description: {
      'zh-TW': '天降星幣大頭獎！立刻獲得 +25 星幣！',
      en: 'Hit the astral jackpot and claim +25 coins immediately!',
      ja: '星穹ジャックポット！即座に+25スターコイン獲得！',
    },
  },
  {
    id: 'swap_leader',
    color: '#f472b6',
    icon: '🔀',
    label: {
      'zh-TW': '榜首換位',
      en: 'Swap Leader',
      ja: '首位スワップ',
    },
    description: {
      'zh-TW': '與目前第 1 名對手強制互換棋盤位置！',
      en: 'Force a board position swap with the 1st-place rival!',
      ja: '現在1位のライバルとボード位置を強制交換！',
    },
  },
  {
    id: 'robin_hood',
    color: '#34d399',
    icon: '⚖️',
    label: {
      'zh-TW': '均富徵稅',
      en: 'Robin Hood',
      ja: '均等分配',
    },
    description: {
      'zh-TW': '全員星幣大洗牌：把場上所有人星幣平均分配！',
      en: 'Redistribute everyone’s coins evenly across all 4 players!',
      ja: '全員のスターコインを集めて4人で均等に再分配！',
    },
  },
  {
    id: 'card_rain_3',
    color: '#60a5fa',
    icon: '🃏',
    label: {
      'zh-TW': '天降 3 卡',
      en: 'Card Rain ×3',
      ja: 'カード雨 ×3',
    },
    description: {
      'zh-TW': '靈感爆發！立刻免費抽取最多 3 張戰術卡！',
      en: 'Tactical inspiration! Immediately draw up to 3 cards!',
      ja: '戦術の雨！即座に最大3枚のカードを引く！',
    },
  },
  {
    id: 'summon_jensen',
    color: '#22c55e',
    icon: '🧥',
    label: {
      'zh-TW': '召喚老黃',
      en: 'Summon Jensen',
      ja: '黄CEO召喚',
    },
    description: {
      'zh-TW': '召喚或傳送黑皮衣老黃空降至最富有對手身邊！',
      en: 'Summon or warp Leather-Jacket Jensen straight onto the richest rival!',
      ja: '革ジャン黄CEOを最も裕福なライバルの元へ召喚・転送！',
    },
  },
  {
    id: 'meteor_all',
    color: '#ef4444',
    icon: '☄️',
    label: {
      'zh-TW': '星穹隕石雨',
      en: 'Meteor Rain',
      ja: 'メテオレイン',
    },
    description: {
      'zh-TW': '全場對手遭受星穹隕石轟炸，每人損失 2 HP！',
      en: 'Meteors strike every live rival for 2 damage!',
      ja: '全ライバルに隕石が降り注ぎ、2ダメージ！',
    },
  },
  {
    id: 'aegis_shield',
    color: '#38bdf8',
    icon: '🛡️',
    label: {
      'zh-TW': '無敵星盾 +4',
      en: 'Aegis +4',
      ja: '聖盾 +4',
    },
    description: {
      'zh-TW': '展開神諭防護力場，立刻獲得 +4 護盾！',
      en: 'Deploy an astral barrier and gain +4 Shield!',
      ja: '星穹バリアを展開し、シールド+4を獲得！',
    },
  },
  {
    id: 'extra_roll',
    color: '#a78bfa',
    icon: '🎲',
    label: {
      'zh-TW': '命運再一輪',
      en: 'Extra Turn!',
      ja: '追加ターン！',
    },
    description: {
      'zh-TW': '命運恩賜：本回合結束後立刻再獲得一個額外回合！',
      en: 'Blessing of Fate: take an immediate bonus turn after this one!',
      ja: '運命の恩寵：このターン終了後にもう1ターン連続行動！',
    },
  },
  {
    id: 'party_coins_12',
    color: '#fb923c',
    icon: '🎉',
    label: {
      'zh-TW': '派對灑幣',
      en: 'Party Coins',
      ja: 'コイン祭り',
    },
    description: {
      'zh-TW': '派對狂歡大灑幣！自己 +14 幣、其餘玩家各 +4 幣！',
      en: 'Party coin shower! You gain +14 coins and everyone else gets +4!',
      ja: 'パーティ大盤振る舞い！自分+14コイン、他の全員も+4コイン！',
    },
  },
  {
    id: 'trap_frenzy',
    color: '#f43f5e',
    icon: '💣',
    label: {
      'zh-TW': '陷阱狂潮',
      en: 'Trap Frenzy',
      ja: 'トラップ乱舞',
    },
    description: {
      'zh-TW': '在棋盤隨機 3 格埋設屬於你的專屬陷阱！',
      en: 'Plant 3 of your own traps on random board tiles!',
      ja: 'ボード上のランダム3マスに自分のトラップを設置！',
    },
  },
];

export interface FortuneTarotDef {
  id: string;
  grade: FortuneGrade;
  icon: string;
  color: string;
  tarotName: LocalizedText;
  effectText: LocalizedText;
  coinsDelta: number;
  hpDelta: number;
  shieldDelta: number;
  drawCards: number;
  movePenalty: number;
  cleansePenalty?: boolean;
}

/**
 * 9 trilingual Fortune Tarot outcomes across Daikichi (大吉), Chukichi (中吉), and Daikyo (大凶).
 */
export const FORTUNE_TAROT_DECK: FortuneTarotDef[] = [
  // === 大吉 (Daikichi) ===
  {
    id: 'the_star_empress',
    grade: 'daikichi',
    icon: '🌟',
    color: '#facc15',
    tarotName: {
      'zh-TW': '大吉・星穹女皇',
      en: 'Great Luck · Star Empress',
      ja: '大吉・星穹の女帝',
    },
    effectText: {
      'zh-TW': '星輝加護！獲得 +15 星幣與 +2 護盾！',
      en: 'Blessed by starlight! Gain +15 coins and +2 Shield!',
      ja: '星の加護！+15スターコイン＆シールド+2獲得！',
    },
    coinsDelta: 15,
    hpDelta: 0,
    shieldDelta: 2,
    drawCards: 0,
    movePenalty: 0,
  },
  {
    id: 'golden_sun',
    grade: 'daikichi',
    icon: '☀️',
    color: '#f59e0b',
    tarotName: {
      'zh-TW': '大吉・黃金太陽',
      en: 'Great Luck · Golden Sun',
      ja: '大吉・黄金の太陽',
    },
    effectText: {
      'zh-TW': '萬丈光芒！獲得 +12 星幣、恢復 +3 HP 並抽 1 張牌！',
      en: 'Radiant fortune! Gain +12 coins, heal +3 HP, and draw 1 card!',
      ja: 'まばゆい幸運！+12コイン、HP+3回復、さらに1枚ドロー！',
    },
    coinsDelta: 12,
    hpDelta: 3,
    shieldDelta: 0,
    drawCards: 1,
    movePenalty: 0,
  },
  {
    id: 'wheel_of_fortune',
    grade: 'daikichi',
    icon: '🎡',
    color: '#eab308',
    tarotName: {
      'zh-TW': '大吉・命運之輪',
      en: 'Great Luck · Wheel of Fate',
      ja: '大吉・運命の輪',
    },
    effectText: {
      'zh-TW': '氣運逆天！立刻進帳 +18 星幣並抽 1 張戰術卡！',
      en: 'Destiny smiles! Claim +18 coins and draw 1 tactical card!',
      ja: '豪運到来！+18スターコイン獲得＆カード1枚ドロー！',
    },
    coinsDelta: 18,
    hpDelta: 0,
    shieldDelta: 0,
    drawCards: 1,
    movePenalty: 0,
  },

  // === 中吉 (Chukichi) ===
  {
    id: 'the_magician',
    grade: 'chukichi',
    icon: '🪄',
    color: '#a78bfa',
    tarotName: {
      'zh-TW': '中吉・靈感魔術師',
      en: 'Good Luck · The Magician',
      ja: '中吉・魔術師',
    },
    effectText: {
      'zh-TW': '算力順暢！抽取 2 張戰術卡並恢復 +2 HP！',
      en: 'Smooth inference! Draw 2 cards and restore +2 HP!',
      ja: '推論絶好調！カードを2枚引き、HP+2回復！',
    },
    coinsDelta: 0,
    hpDelta: 2,
    shieldDelta: 0,
    drawCards: 2,
    movePenalty: 0,
  },
  {
    id: 'the_chariot',
    grade: 'chukichi',
    icon: '🛡️',
    color: '#38bdf8',
    tarotName: {
      'zh-TW': '中吉・星際戰車',
      en: 'Good Luck · The Chariot',
      ja: '中吉・星間戦車',
    },
    effectText: {
      'zh-TW': '穩步前行！獲得 +8 星幣與 +2 護盾！',
      en: 'Steady momentum! Gain +8 coins and +2 Shield!',
      ja: '順風満帆！+8スターコイン＆シールド+2獲得！',
    },
    coinsDelta: 8,
    hpDelta: 0,
    shieldDelta: 2,
    drawCards: 0,
    movePenalty: 0,
  },
  {
    id: 'temperance',
    grade: 'chukichi',
    icon: '🏺',
    color: '#34d399',
    tarotName: {
      'zh-TW': '中吉・節制聖杯',
      en: 'Good Luck · Temperance',
      ja: '中吉・節制の聖杯',
    },
    effectText: {
      'zh-TW': '身心平衡！獲得 +6 星幣、+3 HP 並清除移動減益！',
      en: 'Harmonic balance! +6 coins, +3 HP, and cleanse move penalties!',
      ja: '調和の恵み！+6コイン、HP+3回復、移動デバフ解除！',
    },
    coinsDelta: 6,
    hpDelta: 3,
    shieldDelta: 0,
    drawCards: 0,
    movePenalty: 0,
    cleansePenalty: true,
  },

  // === 大凶 (Daikyo) ===
  {
    id: 'the_tower',
    grade: 'daikyo',
    icon: '🌩️',
    color: '#ef4444',
    tarotName: {
      'zh-TW': '大凶・崩塌高塔',
      en: 'Cursed · The Tower',
      ja: '大凶・崩壊の塔',
    },
    effectText: {
      'zh-TW': '帳單爆炸！星幣蒸發 -8 幣！',
      en: 'Cloud bill shock! Lose 8 coins immediately!',
      ja: 'クラウド請求書爆発！-8スターコイン損失！',
    },
    coinsDelta: -8,
    hpDelta: 0,
    shieldDelta: 0,
    drawCards: 0,
    movePenalty: 0,
  },
  {
    id: 'the_devil',
    grade: 'daikyo',
    icon: '😈',
    color: '#dc2626',
    tarotName: {
      'zh-TW': '大凶・算力惡魔',
      en: 'Cursed · Compute Devil',
      ja: '大凶・算力の悪魔',
    },
    effectText: {
      'zh-TW': '過熱降頻！損失 2 HP 且下回合移動步數 -2！',
      en: 'Thermal throttle! Take 2 damage and suffer -2 move next turn!',
      ja: '過熱スロットリング！2ダメージ＆次ターン移動-2！',
    },
    coinsDelta: 0,
    hpDelta: -2,
    shieldDelta: 0,
    drawCards: 0,
    movePenalty: 2,
  },
  {
    id: 'the_hanged_bot',
    grade: 'daikyo',
    icon: '💀',
    color: '#be123c',
    tarotName: {
      'zh-TW': '大凶・當機吊人',
      en: 'Cursed · Hanged Bot',
      ja: '大凶・フリーズ吊人',
    },
    effectText: {
      'zh-TW': '藍屏重開！損失 6 星幣與 1 HP！',
      en: 'Blue-screen reboot! Lose 6 coins and take 1 damage!',
      ja: 'ブルースクリーン再起動！-6コイン＆1ダメージ！',
    },
    coinsDelta: -6,
    hpDelta: -1,
    shieldDelta: 0,
    drawCards: 0,
    movePenalty: 0,
  },
];

export interface FortuneEventPairDef {
  id: string;
  hostKey: EventHostKey;
  eventTitle: LocalizedText;
  options: [FortuneChoiceOption, FortuneChoiceOption];
}

/**
 * 6 Astral Party-style Center AI-Girl Sandwich 2-Choice Fortune Events.
 */
export const FORTUNE_EVENT_PAIRS: FortuneEventPairDef[] = [
  {
    id: 'oracle_vitality_or_cards',
    hostKey: 'oracle_deepseek',
    eventTitle: {
      'zh-TW': '深海占卜：命運二選一',
      en: 'DeepSeek Oracle: Predetermined Fortune',
      ja: 'ディープシーク占い：運命の二択',
    },
    options: [
      {
        id: 'opt_heal_ward',
        omen: 'good',
        badge: { 'zh-TW': '+3 HP & 盾', en: '+3 HP & Shield', ja: 'HP+3＆盾' },
        title: { 'zh-TW': '星海治癒祈禱', en: 'Starlight Recovery', ja: '星海の癒し' },
        description: {
          'zh-TW': '恢復 +3 HP 並獲得 +1 星穹護盾，穩健保命。',
          en: 'Restore +3 HP and gain +1 Shield for safe momentum.',
          ja: 'HP+3回復＆シールド+1獲得で堅実に守る。',
        },
        artSlot: 'defend',
        icon: '💚',
        color: '#34d399',
        hpDelta: 3,
        shieldDelta: 1,
      },
      {
        id: 'opt_card_boost',
        omen: 'good',
        badge: { 'zh-TW': '+2 卡 & +4 幣', en: '+2 Cards & +4 Coins', ja: '+2枚＆+4コイン' },
        title: { 'zh-TW': '靈感湧現魔典', en: 'Context Overflow', ja: '閃きの魔導書' },
        description: {
          'zh-TW': '立刻抽 2 張戰術卡並獲得 +4 星幣。',
          en: 'Draw 2 tactical cards immediately and pocket +4 coins.',
          ja: '戦術カードを2枚引き、さらに+4スターコイン獲得。',
        },
        artSlot: 'heist',
        icon: '🃏',
        color: '#60a5fa',
        drawCards: 2,
        coinsDelta: 4,
      },
    ],
  },
  {
    id: 'dealer_jackpot_or_aegis',
    hostKey: 'dealer_chatgpt',
    eventTitle: {
      'zh-TW': '白龍荷官：高壓算力交易',
      en: 'Dragon Dealer: High-Stakes Bargain',
      ja: '白龍ディーラー：高リスク取引',
    },
    options: [
      {
        id: 'opt_blood_coins',
        omen: 'risk',
        badge: { 'zh-TW': '+16 幣 / -2 HP', en: '+16 Coins / -2 HP', ja: '+16コイン/-2HP' },
        title: { 'zh-TW': '超頻挖礦紅利', en: 'Overclock Payout', ja: 'オーバークロック報酬' },
        description: {
          'zh-TW': '承受 2 點算力反噬，直接抱走 +16 星幣！',
          en: 'Take 2 backlash damage to claim a hefty +16 coin payout!',
          ja: '2ダメージの代償で+16スターコインを即座に獲得！',
        },
        artSlot: 'heist',
        icon: '💰',
        color: '#facc15',
        coinsDelta: 16,
        hpDelta: -2,
      },
      {
        id: 'opt_safe_shield',
        omen: 'good',
        badge: { 'zh-TW': '+3 盾 & +6 幣', en: '+3 Shield & +6 Coins', ja: '盾+3＆+6コイン' },
        title: { 'zh-TW': '白龍結界保單', en: 'Ivory Aegis Policy', ja: '白龍バリア保険' },
        description: {
          'zh-TW': '安全領取 +3 無敵星盾與 +6 零用星幣。',
          en: 'Play it safe with +3 Shield and +6 bonus coins.',
          ja: '安全策でシールド+3と+6スターコインを受け取る。',
        },
        artSlot: 'defend',
        icon: '🛡️',
        color: '#38bdf8',
        shieldDelta: 3,
        coinsDelta: 6,
      },
    ],
  },
  {
    id: 'gothic_chaos_or_grace',
    hostKey: 'gothic_grok',
    eventTitle: {
      'zh-TW': '哥德魔典：混沌抉擇',
      en: 'Gothic Grok: Chaos Pact',
      ja: 'ゴシック契約：混沌の選択',
    },
    options: [
      {
        id: 'opt_cursed_gold',
        omen: 'risk',
        badge: { 'zh-TW': '+18 幣 / -3 HP', en: '+18 Coins / -3 HP', ja: '+18コイン/-3HP' },
        title: { 'zh-TW': '惡魔毒舌懸賞', en: 'Devil’s Bounty', ja: '毒舌悪魔の懸賞金' },
        description: {
          'zh-TW': '簽下高危契約掉 3 HP，換取暴富 +18 星幣！',
          en: 'Sign a risky pact (-3 HP) for a massive +18 coin windfall!',
          ja: '3ダメージの危険な契約で一気に+18スターコイン獲得！',
        },
        artSlot: 'chaos',
        icon: '😈',
        color: '#f43f5e',
        coinsDelta: 18,
        hpDelta: -3,
      },
      {
        id: 'opt_grace_draw',
        omen: 'good',
        badge: { 'zh-TW': '+2 HP & +1 卡', en: '+2 HP & +1 Card', ja: 'HP+2＆+1枚' },
        title: { 'zh-TW': '午夜紅茶小憩', en: 'Midnight Tea Break', ja: '真夜中のティータイム' },
        description: {
          'zh-TW': '恢復 +2 HP 並從牌庫抽取 1 張戰術卡。',
          en: 'Recover +2 HP and draw 1 fresh tactical card.',
          ja: 'HP+2回復＆戦術カードを1枚ドロー。',
        },
        artSlot: 'move',
        icon: '🫖',
        color: '#a78bfa',
        hpDelta: 2,
        drawCards: 1,
      },
    ],
  },
  {
    id: 'oracle_vault_or_aegis',
    hostKey: 'oracle_deepseek',
    eventTitle: {
      'zh-TW': '星穹占卜：資源分配',
      en: 'DeepSeek Oracle: Resource Allocation',
      ja: 'ディープシーク占い：リソース配分',
    },
    options: [
      {
        id: 'opt_coin_vault',
        omen: 'good',
        badge: { 'zh-TW': '+12 星幣', en: '+12 Coins', ja: '+12コイン' },
        title: { 'zh-TW': '省算金庫分紅', en: 'Frugal Vault Bonus', ja: '省算金庫ボーナス' },
        description: {
          'zh-TW': '無條件獲得 +12 星幣，加速直衝升星之家！',
          en: 'Gain +12 coins with zero strings attached!',
          ja: '無条件で+12スターコイン獲得、レベルアップへ加速！',
        },
        artSlot: 'heist',
        icon: '💎',
        color: '#f59e0b',
        coinsDelta: 12,
      },
      {
        id: 'opt_aegis_4',
        omen: 'good',
        badge: { 'zh-TW': '+4 星盾', en: '+4 Shield', ja: 'シールド+4' },
        title: { 'zh-TW': '深藍絕對防壁', en: 'Abyssal Firewall', ja: '深藍ファイアウォール' },
        description: {
          'zh-TW': '展開 +4 護盾，無懼老黃與對手強襲！',
          en: 'Deploy +4 Shield to shrug off duels and Boss ambushes!',
          ja: 'シールド+4を展開し、決闘やボス強襲に備える！',
        },
        artSlot: 'defend',
        icon: '💠',
        color: '#22d3ee',
        shieldDelta: 4,
      },
    ],
  },
  {
    id: 'dealer_overclock_or_steady',
    hostKey: 'dealer_chatgpt',
    eventTitle: {
      'zh-TW': '白龍荷官：底牌加注',
      en: 'Dragon Dealer: Double Down',
      ja: '白龍ディーラー：ダブルダウン',
    },
    options: [
      {
        id: 'opt_draw_3_risk',
        omen: 'risk',
        badge: { 'zh-TW': '+3 卡 / -2 HP', en: '+3 Cards / -2 HP', ja: '+3枚/-2HP' },
        title: { 'zh-TW': '滿手超載狂抽', en: 'Overclock Draw ×3', ja: '過負荷3連ドロー' },
        description: {
          'zh-TW': '承受 2 點傷害，直接補滿最多 3 張手牌！',
          en: 'Take 2 damage to draw up to 3 tactical cards at once!',
          ja: '2ダメージを受けて戦術カードを一気に最大3枚ドロー！',
        },
        artSlot: 'attack',
        icon: '🔥',
        color: '#fb7185',
        drawCards: 3,
        hpDelta: -2,
      },
      {
        id: 'opt_steady_10',
        omen: 'good',
        badge: { 'zh-TW': '+10 幣 & +2 HP', en: '+10 Coins & +2 HP', ja: '+10コイン＆HP+2' },
        title: { 'zh-TW': '微笑收割紅利', en: 'Steady Dividend', ja: '堅実ボーナス' },
        description: {
          'zh-TW': '輕鬆入帳 +10 星幣並恢復 +2 HP。',
          en: 'Collect +10 coins and heal +2 HP with zero risk.',
          ja: 'ノーリスクで+10コイン獲得＆HP+2回復。',
        },
        artSlot: 'heist',
        icon: '✨',
        color: '#fbbf24',
        coinsDelta: 10,
        hpDelta: 2,
      },
    ],
  },
  {
    id: 'gothic_gamble_or_tactics',
    hostKey: 'gothic_grok',
    eventTitle: {
      'zh-TW': '哥德魔典：星域豪賭',
      en: 'Gothic Grok: Astral Gamble',
      ja: 'ゴシック契約：星穹ギャンブル',
    },
    options: [
      {
        id: 'opt_mega_gold',
        omen: 'risk',
        badge: { 'zh-TW': '+20 幣 / -3 HP', en: '+20 Coins / -3 HP', ja: '+20コイン/-3HP' },
        title: { 'zh-TW': '深淵黃金寶箱', en: 'Abyssal Jackpot', ja: '深淵の黄金箱' },
        description: {
          'zh-TW': '冒險觸發陷阱掉 3 HP，豪奪 +20 星幣！',
          en: 'Brave a -3 HP trap to seize +20 shining coins!',
          ja: '3ダメージの罠を乗り越えて+20コインを強奪！',
        },
        artSlot: 'trap',
        icon: '👑',
        color: '#ec4899',
        coinsDelta: 20,
        hpDelta: -3,
      },
      {
        id: 'opt_cards_shield',
        omen: 'good',
        badge: { 'zh-TW': '+2 卡 & +2 盾', en: '+2 Cards & +2 Shield', ja: '+2枚＆盾+2' },
        title: { 'zh-TW': '哥德戰術整備', en: 'Gothic Arsenal', ja: 'ゴシック戦術整備' },
        description: {
          'zh-TW': '免費補充 2 張戰術卡並獲得 +2 護盾。',
          en: 'Stock up with 2 tactical cards and +2 Shield.',
          ja: '戦術カード2枚補充＆シールド+2獲得。',
        },
        artSlot: 'defend',
        icon: '🎀',
        color: '#818cf8',
        drawCards: 2,
        shieldDelta: 2,
      },
    ],
  },
];
