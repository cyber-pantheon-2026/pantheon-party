import { getCharacterDef } from '../../shared/index';
import type { CharacterId, Locale } from '../../shared/types';
import { pickText } from '../i18n/translations';

const ADJ_ZH = [
  '星穹', '金蝶', '霓虹', '極光', '紫羅蘭', '幻月', '雙子星', '銀河', '微光', '千禧', '深海', '白龍',
];
const NOUN_ZH = [
  '旅人', '骰王', '星官', '領航員', '魔導士', '觀測者', '派對王', '星語者', '幸運星', '棋手',
];

const ADJ_EN = [
  'Astral', 'Starlight', 'Neon', 'Aurora', 'Celestial', 'Lunar', 'Velvet', 'Prism', 'Nova', 'Aether',
];
const NOUN_EN = [
  'Voyager', 'Roller', 'Ace', 'Oracle', 'Nomad', 'Drifter', 'Tactician', 'Spark', 'Star', 'Keeper',
];

const ADJ_JA = [
  '星穹の', '金蝶の', '極光の', '幻月の', '星界の', '銀河の', '霓虹の', '双子星の',
];
const NOUN_JA = [
  '旅人', 'ダイサー', '観測者', '星読み', 'エース', '棋士', '幸運星', '案内人',
];

export function generateRandomNickname(locale: Locale): string {
  const num = Math.floor(10 + Math.random() * 89);
  if (locale === 'en') {
    const a = ADJ_EN[Math.floor(Math.random() * ADJ_EN.length)];
    const n = NOUN_EN[Math.floor(Math.random() * NOUN_EN.length)];
    return `${a}${n}${num}`.slice(0, 16);
  }
  if (locale === 'ja') {
    const a = ADJ_JA[Math.floor(Math.random() * ADJ_JA.length)];
    const n = NOUN_JA[Math.floor(Math.random() * NOUN_JA.length)];
    return `${a}${n}`.slice(0, 16);
  }
  const a = ADJ_ZH[Math.floor(Math.random() * ADJ_ZH.length)];
  const n = NOUN_ZH[Math.floor(Math.random() * NOUN_ZH.length)];
  return `${a}${n}${num}`.slice(0, 16);
}

/**
 * Ensures every participant has a clear, non-confusing display name:
 * - Human players always keep their chosen nickname (trimmed, fallback to character name).
 * - Whenever multiple AIs share the same heroine OR an AI shares a heroine with a human,
 *   append a clear suffix code (`#2`, `#3` or `-A`, `-B`) so no two participants look identical.
 */
export function assignUniqueParticipantNames<
  T extends { id: string; name: string; characterId: CharacterId; isAi: boolean },
>(participants: T[], locale: Locale): T[] {
  const charTotal = new Map<CharacterId, number>();
  for (const p of participants) {
    charTotal.set(p.characterId, (charTotal.get(p.characterId) ?? 0) + 1);
  }

  const aiCharSeen = new Map<CharacterId, number>();
  const usedNames = new Set<string>();
  const suffixes = ['A', 'B', 'C', 'D'];

  // Register human names first so AIs never collide with human nicknames
  for (const p of participants) {
    if (!p.isAi) {
      const clean = p.name.trim() || pickText(getCharacterDef(p.characterId).name, locale);
      usedNames.add(clean);
    }
  }

  return participants.map((p) => {
    const baseCharName = pickText(getCharacterDef(p.characterId).name, locale);
    if (!p.isAi) {
      return {
        ...p,
        name: p.name.trim() || baseCharName,
      };
    }

    const totalOfChar = charTotal.get(p.characterId) ?? 1;
    const rawName = p.name.trim() || baseCharName;
    if (totalOfChar <= 1 && !usedNames.has(rawName)) {
      usedNames.add(rawName);
      return { ...p, name: rawName };
    }

    const idx = aiCharSeen.get(p.characterId) ?? 0;
    aiCharSeen.set(p.characterId, idx + 1);
    const code = suffixes[idx] ?? String(idx + 1);
    let candidate = `${baseCharName}-${code}`;
    let bump = 2;
    while (usedNames.has(candidate)) {
      candidate = `${baseCharName} #${bump++}`;
    }
    usedNames.add(candidate);
    return { ...p, name: candidate };
  });
}
