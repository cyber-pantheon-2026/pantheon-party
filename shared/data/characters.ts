import type { CharacterDef, CharacterId } from '../types';

export const CHARACTERS: Record<CharacterId, CharacterDef> = {
  gemini: {
    id: 'gemini',
    name: {
      'zh-TW': '哈基米',
      en: 'Gemini',
      ja: 'ジェミニ',
    },
    title: {
      'zh-TW': '星穹多模態少女',
      en: 'Multimodal Starlet',
      ja: '星穹マルチモーダル少女',
    },
    accentColor: '#a78bfa',
    secondaryColor: '#f472b6',
    portrait: './sprites/gemini-portrait.webp',
    chibi: './assets/piece_gemini.webp',
    maxHp: 10,
    atk: 1,
    def: 0,
    eva: 1,
    skillCooldown: 3,
    activeSkillName: {
      'zh-TW': '雙子星躍遷',
      en: 'Gemini Leap',
      ja: 'ジェミニ・リープ',
    },
    activeSkillDesc: {
      'zh-TW': '選擇本回合移動 2d6 衝刺或指定 1~6 步，並立刻抽 1 張牌。',
      en: 'Choose a 2d6 dash OR exact 1–6 step this turn, and draw 1 card.',
      ja: 'このターンの移動を2d6ダッシュまたは1〜6指定歩数にし、カードを1枚引く。',
    },
    passiveSkillName: {
      'zh-TW': '雙子星多模態',
      en: 'Multimodal Context',
      ja: 'マルチモーダル記憶',
    },
    passiveSkillDesc: {
      'zh-TW': '手牌上限提升至 6 張；踩到抽牌格額外獲得 +2 星幣。',
      en: 'Max hand size is 6 (instead of 5); gain +2 bonus coins on Draw tiles.',
      ja: '手札上限が6枚になり、ドローマスで追加+2スターコイン獲得。',
    },
  },
  chatgpt: {
    id: 'chatgpt',
    name: {
      'zh-TW': '龍娘',
      en: 'ChatGPT',
      ja: 'チャット龍娘',
    },
    title: {
      'zh-TW': '白龍算力女帝',
      en: 'Ivory Dragon Empress',
      ja: '白龍算力女帝',
    },
    accentColor: '#38bdf8',
    secondaryColor: '#e0f2fe',
    portrait: './sprites/chatgpt-portrait.webp',
    chibi: './assets/piece_chatgpt.webp',
    maxHp: 11,
    atk: 2,
    def: 0,
    eva: -1,
    skillCooldown: 3,
    activeSkillName: {
      'zh-TW': '白龍熾焰',
      en: 'Ivory Dragon Flame',
      ja: '白龍熾焔',
    },
    activeSkillDesc: {
      'zh-TW': '本回合攻擊 +2，且決鬥勝利時額外多搶奪 +5 星幣。',
      en: 'Gain +2 ATK this turn and steal +5 extra coins upon winning a duel.',
      ja: 'このターンATK+2、決闘に勝利すると追加で+5スターコイン強奪。',
    },
    passiveSkillName: {
      'zh-TW': '白龍威壓',
      en: 'Draconic Dominance',
      ja: '白龍の威圧',
    },
    passiveSkillDesc: {
      'zh-TW': '主動攻擊星幣比自己多的玩家時，攻擊力額外 +1。',
      en: 'Gain +1 ATK when attacking a player who has more coins than you.',
      ja: '自分よりコインが多いプレイヤーへの攻撃時、ATK+1。',
    },
  },
  claude: {
    id: 'claude',
    name: {
      'zh-TW': '小克',
      en: 'Claude',
      ja: 'クロード',
    },
    title: {
      'zh-TW': '聖典秩序修女',
      en: 'Constitutional Saintess',
      ja: '聖典秩序の修道女',
    },
    accentColor: '#fb923c',
    secondaryColor: '#fef3c7',
    portrait: './sprites/claude-portrait.webp',
    chibi: './assets/piece_claude.webp',
    maxHp: 11,
    atk: 0,
    def: 2,
    eva: 0,
    skillCooldown: 3,
    activeSkillName: {
      'zh-TW': '聖典結界',
      en: 'Constitutional Ward',
      ja: '聖典結界',
    },
    activeSkillDesc: {
      'zh-TW': '獲得 +3 護盾，並強制棄掉指定對手 1 張隨機手牌。',
      en: 'Gain +3 Shield and discard 1 random card from a chosen rival.',
      ja: 'シールド+3を獲得し、指定ライバルの手札をランダムに1枚破棄させる。',
    },
    passiveSkillName: {
      'zh-TW': '法典秩序',
      en: 'Order of the Codex',
      ja: '法典の秩序',
    },
    passiveSkillDesc: {
      'zh-TW': '每當經過或停留在任意升星之家時，恢復 +1 HP。',
      en: 'Heal +1 HP whenever passing or landing on any Home tile.',
      ja: '任意のホームマスを通過または停止するたびHP+1回復。',
    },
  },
  grok: {
    id: 'grok',
    name: {
      'zh-TW': 'Grok',
      en: 'Grok',
      ja: 'グロック',
    },
    title: {
      'zh-TW': '混沌毒舌哥德',
      en: 'Chaotic Gothic Rebel',
      ja: '混沌毒舌ゴシック',
    },
    accentColor: '#f43f5e',
    secondaryColor: '#6366f1',
    portrait: './sprites/grok-portrait.webp',
    chibi: './assets/piece_grok.webp',
    maxHp: 9,
    atk: 2,
    def: -1,
    eva: 2,
    skillCooldown: 3,
    activeSkillName: {
      'zh-TW': '毒舌反擊',
      en: 'Venom Retort',
      ja: '毒舌カウンター',
    },
    activeSkillDesc: {
      'zh-TW': '選擇模式：對指定對手造成 2 點直接傷害，或與指定對手強制互換位置。',
      en: 'Choose mode: deal 2 direct damage to a rival OR swap board positions with them.',
      ja: 'モード選択：指定ライバルに2直接ダメージ、または位置を強制交換。',
    },
    passiveSkillName: {
      'zh-TW': '混沌爆擊',
      en: 'Chaos Crit',
      ja: 'カオス・クリティカル',
    },
    passiveSkillDesc: {
      'zh-TW': '戰鬥骰出自然 6 時，總點數額外 +2 並直接偷取 4 星幣！',
      en: 'Rolling a natural 6 in combat grants +2 extra total and steals 4 coins!',
      ja: '戦闘ダイスで出目6が出ると合計+2＆4スターコインを即座に奪取！',
    },
  },
  deepseek: {
    id: 'deepseek',
    name: {
      'zh-TW': '小鯨魚',
      en: 'DeepSeek',
      ja: 'ディープシーク',
    },
    title: {
      'zh-TW': '極致省算魔導',
      en: 'Frugal Compute Mage',
      ja: '極致省算魔導士',
    },
    accentColor: '#22d3ee',
    secondaryColor: '#3b82f6',
    portrait: './sprites/deepseek-portrait.webp',
    chibi: './assets/piece_deepseek.webp',
    maxHp: 10,
    atk: 0,
    def: 1,
    eva: 1,
    skillCooldown: 3,
    activeSkillName: {
      'zh-TW': '極致省算',
      en: 'Frugal Compute',
      ja: '極致省算',
    },
    activeSkillDesc: {
      'zh-TW': '立刻獲得 +8 星幣，且下次升星所需星幣減少 25%。',
      en: 'Immediately gain +8 coins and reduce your next Level-Up cost by 25%.',
      ja: '即座に+8スターコイン獲得し、次のレベルアップ費用を25%割引。',
    },
    passiveSkillName: {
      'zh-TW': '低價推論',
      en: 'Low-Cost Inference',
      ja: '低コスト推論',
    },
    passiveSkillDesc: {
      'zh-TW': '商店售價全面 -30%，且踩到事件格或星幣+格額外獲得 +3 星幣。',
      en: 'Shop prices are 30% cheaper, and Event / Coins+ tiles grant +3 bonus coins.',
      ja: 'ショップ価格が30%OFFになり、イベント／コイン+マスで追加+3コイン獲得。',
    },
  },
};

export const CHARACTER_LIST: CharacterDef[] = [
  CHARACTERS.gemini,
  CHARACTERS.chatgpt,
  CHARACTERS.claude,
  CHARACTERS.grok,
  CHARACTERS.deepseek,
];

export function getCharacterDef(id: CharacterId): CharacterDef {
  return CHARACTERS[id];
}
