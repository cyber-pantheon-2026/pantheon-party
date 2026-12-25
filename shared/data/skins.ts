import type { CharacterId, LocalizedText, SkinId } from '../types';

export interface CharacterSkinDef {
  id: SkinId;
  characterId: CharacterId;
  price: number;
  tier: 'default' | 'epic' | 'legendary';
  name: LocalizedText;
  tagline: LocalizedText;
  auraColor: string;
  secondaryColor: string;
  ringHex: number;
  cssFilter: string;
  canvasFilter: string;
  emblem: string;
}

export const CHARACTER_SKINS: CharacterSkinDef[] = [
  // === GEMINI (哈基米) ===
  {
    id: 'default',
    characterId: 'gemini',
    price: 0,
    tier: 'default',
    name: { 'zh-TW': '星穹原典', en: 'Starlight Classic', ja: '星穹クラシック' },
    tagline: { 'zh-TW': '標準星穹多模態禮服', en: 'Signature astral attire', ja: '定番の星穹ドレス' },
    auraColor: '#a78bfa',
    secondaryColor: '#f472b6',
    ringHex: 0xc084fc,
    cssFilter: 'none',
    canvasFilter: 'none',
    emblem: '✦',
  },
  {
    id: 'gemini_astral_sovereign',
    characterId: 'gemini',
    price: 3500,
    tier: 'epic',
    name: { 'zh-TW': '蒼穹星皇', en: 'Astral Sovereign', ja: '蒼穹の星皇' },
    tagline: { 'zh-TW': '極光藍金星冠禮裝', en: 'Aurora sapphire & gold regalia', ja: '蒼金オーロラ礼装' },
    auraColor: '#38bdf8',
    secondaryColor: '#fbbf24',
    ringHex: 0x38bdf8,
    cssFilter: 'hue-rotate(-24deg) saturate(1.22) brightness(1.06)',
    canvasFilter: 'hue-rotate(-24deg) saturate(1.22) brightness(1.06)',
    emblem: '♛',
  },
  {
    id: 'gemini_celestial_archon',
    characterId: 'gemini',
    price: 5000,
    tier: 'legendary',
    name: { 'zh-TW': '緋月聖律', en: 'Crimson Moon Archon', ja: '緋月の聖律' },
    tagline: { 'zh-TW': '星殿典藏・緋金冠冕流光', en: 'Temple Vault · Crimson-gold radiance', ja: '星殿秘蔵・緋金オーラ' },
    auraColor: '#f43f5e',
    secondaryColor: '#fde047',
    ringHex: 0xf43f5e,
    cssFilter: 'hue-rotate(48deg) saturate(1.3) contrast(1.06)',
    canvasFilter: 'hue-rotate(48deg) saturate(1.3) contrast(1.06)',
    emblem: '❖',
  },

  // === CHATGPT (龍娘) ===
  {
    id: 'default',
    characterId: 'chatgpt',
    price: 0,
    tier: 'default',
    name: { 'zh-TW': '白龍原典', en: 'Ivory Classic', ja: '白龍クラシック' },
    tagline: { 'zh-TW': '經典白龍算力女帝禮服', en: 'Signature ivory dragon dress', ja: '定番の白龍ドレス' },
    auraColor: '#38bdf8',
    secondaryColor: '#e0f2fe',
    ringHex: 0x38bdf8,
    cssFilter: 'none',
    canvasFilter: 'none',
    emblem: '✦',
  },
  {
    id: 'chatgpt_gilded_empress',
    characterId: 'chatgpt',
    price: 3500,
    tier: 'epic',
    name: { 'zh-TW': '曜金龍皇', en: 'Gilded Dragon Empress', ja: '曜金の龍皇' },
    tagline: { 'zh-TW': '星殿金箔羽翼・尊榮輝煌', en: 'Gilded temple wings & warm radiance', ja: '星殿金箔ウィング' },
    auraColor: '#f59e0b',
    secondaryColor: '#fef3c7',
    ringHex: 0xf59e0b,
    cssFilter: 'sepia(0.28) saturate(1.35) brightness(1.05)',
    canvasFilter: 'sepia(0.28) saturate(1.35) brightness(1.05)',
    emblem: '♛',
  },
  {
    id: 'chatgpt_cyber_valkyrie',
    characterId: 'chatgpt',
    price: 5000,
    tier: 'legendary',
    name: { 'zh-TW': '量子蒼龍', en: 'Quantum Valkyrie', ja: '量子蒼龍' },
    tagline: { 'zh-TW': '超導量子核心・極寒電漿翼', en: 'Cryo-quantum plasma wings', ja: '超伝導量子プラズマ翼' },
    auraColor: '#22d3ee',
    secondaryColor: '#818cf8',
    ringHex: 0x22d3ee,
    cssFilter: 'hue-rotate(18deg) saturate(1.35) contrast(1.08)',
    canvasFilter: 'hue-rotate(18deg) saturate(1.35) contrast(1.08)',
    emblem: '◈',
  },

  // === CLAUDE (小克) ===
  {
    id: 'default',
    characterId: 'claude',
    price: 0,
    tier: 'default',
    name: { 'zh-TW': '聖典原典', en: 'Codex Classic', ja: '聖典クラシック' },
    tagline: { 'zh-TW': '經典向日葵聖女禮服', en: 'Signature constitutional vestment', ja: '定番の聖女装束' },
    auraColor: '#fb923c',
    secondaryColor: '#fef3c7',
    ringHex: 0xfb923c,
    cssFilter: 'none',
    canvasFilter: 'none',
    emblem: '✦',
  },
  {
    id: 'claude_golden_seraph',
    characterId: 'claude',
    price: 3500,
    tier: 'epic',
    name: { 'zh-TW': '晨曦熾天使', en: 'Golden Seraph', ja: '晨曦の熾天使' },
    tagline: { 'zh-TW': '聖殿金輝頭紗・晨光加護', en: 'Sunlit gilded veil & halo glow', ja: '聖殿ゴールドヴェール' },
    auraColor: '#facc15',
    secondaryColor: '#fde68a',
    ringHex: 0xfacc15,
    cssFilter: 'hue-rotate(14deg) saturate(1.26) brightness(1.08)',
    canvasFilter: 'hue-rotate(14deg) saturate(1.26) brightness(1.08)',
    emblem: '♛',
  },
  {
    id: 'claude_void_saintess',
    characterId: 'claude',
    price: 5000,
    tier: 'legendary',
    name: { 'zh-TW': '星夜詠聖女', en: 'Nocturne Saintess', ja: '星夜の聖女' },
    tagline: { 'zh-TW': '深穹紫金法典・靜謐星辰', en: 'Deep astral violet & gold liturgy', ja: '星夜紫金の聖典装束' },
    auraColor: '#a855f7',
    secondaryColor: '#e9d5ff',
    ringHex: 0xa855f7,
    cssFilter: 'hue-rotate(-72deg) saturate(1.22) contrast(1.06)',
    canvasFilter: 'hue-rotate(-72deg) saturate(1.22) contrast(1.06)',
    emblem: '❖',
  },

  // === GROK ===
  {
    id: 'default',
    characterId: 'grok',
    price: 0,
    tier: 'default',
    name: { 'zh-TW': '哥德原典', en: 'Gothic Classic', ja: 'ゴシッククラシック' },
    tagline: { 'zh-TW': '經典黑絨雙馬尾哥德洋裝', en: 'Signature gothic lace dress', ja: '定番ゴシックドレス' },
    auraColor: '#f43f5e',
    secondaryColor: '#6366f1',
    ringHex: 0xf43f5e,
    cssFilter: 'none',
    canvasFilter: 'none',
    emblem: '✦',
  },
  {
    id: 'grok_crimson_eclipse',
    characterId: 'grok',
    price: 3500,
    tier: 'epic',
    name: { 'zh-TW': '赤蝕薔薇', en: 'Crimson Eclipse', ja: '赤蝕の薔薇' },
    tagline: { 'zh-TW': '緋紅月蝕蕾絲・致命優雅', en: 'Scarlet eclipse velvet & lace', ja: '深紅月蝕ベルベット' },
    auraColor: '#e11d48',
    secondaryColor: '#fda4af',
    ringHex: 0xe11d48,
    cssFilter: 'hue-rotate(-14deg) saturate(1.38) contrast(1.08)',
    canvasFilter: 'hue-rotate(-14deg) saturate(1.38) contrast(1.08)',
    emblem: '♛',
  },
  {
    id: 'grok_phantom_monarch',
    characterId: 'grok',
    price: 5000,
    tier: 'legendary',
    name: { 'zh-TW': '幽影幻皇', en: 'Phantom Monarch', ja: '幽影の幻皇' },
    tagline: { 'zh-TW': '冰藍幽焰・星殿暗影君王', en: 'Frost-blue phantom flame regalia', ja: '氷藍幽炎の君主礼装' },
    auraColor: '#38bdf8',
    secondaryColor: '#c084fc',
    ringHex: 0x38bdf8,
    cssFilter: 'hue-rotate(165deg) saturate(1.24) brightness(1.04)',
    canvasFilter: 'hue-rotate(165deg) saturate(1.24) brightness(1.04)',
    emblem: '◈',
  },

  // === DEEPSEEK (小鯨魚) ===
  {
    id: 'default',
    characterId: 'deepseek',
    price: 0,
    tier: 'default',
    name: { 'zh-TW': '深海原典', en: 'Abyssal Classic', ja: '深海クラシック' },
    tagline: { 'zh-TW': '經典深藍極致省算魔導服', en: 'Signature frugal compute robe', ja: '定番の省算魔導服' },
    auraColor: '#22d3ee',
    secondaryColor: '#3b82f6',
    ringHex: 0x60a5fa,
    cssFilter: 'none',
    canvasFilter: 'none',
    emblem: '✦',
  },
  {
    id: 'deepseek_quantum_oracle',
    characterId: 'deepseek',
    price: 3500,
    tier: 'epic',
    name: { 'zh-TW': '量子先知', en: 'Quantum Oracle', ja: '量子オラクル' },
    tagline: { 'zh-TW': '翡翠量子矩陣・零耗推論', en: 'Emerald quantum matrix vestments', ja: '翠玉量子マトリクス' },
    auraColor: '#10b981',
    secondaryColor: '#6ee7b7',
    ringHex: 0x10b981,
    cssFilter: 'hue-rotate(-42deg) saturate(1.28) brightness(1.05)',
    canvasFilter: 'hue-rotate(-42deg) saturate(1.28) brightness(1.05)',
    emblem: '♛',
  },
  {
    id: 'deepseek_abyssal_singularity',
    characterId: 'deepseek',
    price: 5000,
    tier: 'legendary',
    name: { 'zh-TW': '奇點星鯨', en: 'Abyssal Singularity', ja: '特異点の星鯨' },
    tagline: { 'zh-TW': '星殿秘藏・紫金奇點輝光', en: 'Temple Vault · Violet-gold singularity', ja: '星殿秘蔵・紫金シンギュラリティ' },
    auraColor: '#c084fc',
    secondaryColor: '#facc15',
    ringHex: 0xc084fc,
    cssFilter: 'hue-rotate(64deg) saturate(1.34) contrast(1.07)',
    canvasFilter: 'hue-rotate(64deg) saturate(1.34) contrast(1.07)',
    emblem: '❖',
  },
];

export function getSkinsForCharacter(charId: CharacterId): CharacterSkinDef[] {
  return CHARACTER_SKINS.filter((s) => s.characterId === charId);
}

export function getSkinDef(charId: CharacterId, skinId?: SkinId | string): CharacterSkinDef {
  if (skinId && skinId !== 'default') {
    const found = CHARACTER_SKINS.find((s) => s.id === skinId && s.characterId === charId);
    if (found) return found;
  }
  return (
    CHARACTER_SKINS.find((s) => s.characterId === charId && s.id === 'default') ??
    CHARACTER_SKINS[0]
  );
}
