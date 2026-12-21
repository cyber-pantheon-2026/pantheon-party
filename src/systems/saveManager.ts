import type { CharacterId, Locale } from '../../shared/types';
import { detectDefaultLocale } from '../i18n/translations';

export interface PartySaveData {
  version: number;
  updatedAt: number;
  locale: Locale;
  muted: boolean;
  speed: 1 | 2;
  selectedCharacter: CharacterId;
  playerName?: string;
  career: {
    matchesPlayed: number;
    wins: number;
    totalCoinsEarned: number;
    totalDuelsWon: number;
    bossHits: number;
    characterPlays: Partial<Record<CharacterId, number>>;
  };
}

const STORAGE_KEY = 'pantheon_party_save_v1';
const VALID_CHARACTERS: CharacterId[] = ['gemini', 'chatgpt', 'claude', 'grok', 'deepseek'];
const VALID_LOCALES: Locale[] = ['zh-TW', 'en', 'ja'];

export function createDefaultSave(): PartySaveData {
  return {
    version: 1,
    updatedAt: Date.now(),
    locale: detectDefaultLocale(),
    muted: false,
    speed: 1,
    selectedCharacter: 'gemini',
    career: {
      matchesPlayed: 0,
      wins: 0,
      totalCoinsEarned: 0,
      totalDuelsWon: 0,
      bossHits: 0,
      characterPlays: {},
    },
  };
}

function sanitizeSave(raw: unknown): PartySaveData {
  const base = createDefaultSave();
  if (!raw || typeof raw !== 'object') return base;
  const obj = raw as Record<string, unknown>;
  const locale = VALID_LOCALES.includes(obj.locale as Locale)
    ? (obj.locale as Locale)
    : base.locale;
  const selectedCharacter = VALID_CHARACTERS.includes(obj.selectedCharacter as CharacterId)
    ? (obj.selectedCharacter as CharacterId)
    : base.selectedCharacter;
  const speed = obj.speed === 2 ? 2 : 1;
  const muted = Boolean(obj.muted);
  const updatedAt = typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
    ? obj.updatedAt
    : Date.now();
  const playerName =
    typeof obj.playerName === 'string' && obj.playerName.trim().length > 0
      ? obj.playerName.trim().slice(0, 16)
      : undefined;

  const rawCareer = (obj.career && typeof obj.career === 'object')
    ? (obj.career as Record<string, unknown>)
    : {};
  const rawPlays = (rawCareer.characterPlays && typeof rawCareer.characterPlays === 'object')
    ? (rawCareer.characterPlays as Record<string, unknown>)
    : {};
  const characterPlays: Partial<Record<CharacterId, number>> = {};
  for (const c of VALID_CHARACTERS) {
    const val = Number(rawPlays[c] ?? 0);
    if (Number.isFinite(val) && val > 0) characterPlays[c] = Math.floor(val);
  }

  return {
    version: 1,
    updatedAt,
    locale,
    muted,
    speed,
    selectedCharacter,
    ...(playerName ? { playerName } : {}),
    career: {
      matchesPlayed: Math.max(0, Math.floor(Number(rawCareer.matchesPlayed ?? 0) || 0)),
      wins: Math.max(0, Math.floor(Number(rawCareer.wins ?? 0) || 0)),
      totalCoinsEarned: Math.max(0, Math.floor(Number(rawCareer.totalCoinsEarned ?? 0) || 0)),
      totalDuelsWon: Math.max(0, Math.floor(Number(rawCareer.totalDuelsWon ?? 0) || 0)),
      bossHits: Math.max(0, Math.floor(Number(rawCareer.bossHits ?? 0) || 0)),
      characterPlays,
    },
  };
}

export function loadLocalSave(): PartySaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    return sanitizeSave(JSON.parse(raw));
  } catch {
    return createDefaultSave();
  }
}

export function saveLocalSave(save: PartySaveData): void {
  try {
    const payload: PartySaveData = { ...save, updatedAt: Date.now() };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota/private-mode storage errors
  }
}

export function recordMatchResult(
  prev: PartySaveData,
  result: {
    characterId: CharacterId;
    won: boolean;
    coinsEarned: number;
    duelsWon: number;
    bossHits: number;
  },
): PartySaveData {
  const nextPlays = { ...prev.career.characterPlays };
  nextPlays[result.characterId] = (nextPlays[result.characterId] ?? 0) + 1;
  const next: PartySaveData = {
    ...prev,
    updatedAt: Date.now(),
    career: {
      matchesPlayed: prev.career.matchesPlayed + 1,
      wins: prev.career.wins + (result.won ? 1 : 0),
      totalCoinsEarned: prev.career.totalCoinsEarned + Math.max(0, result.coinsEarned),
      totalDuelsWon: prev.career.totalDuelsWon + Math.max(0, result.duelsWon),
      bossHits: prev.career.bossHits + Math.max(0, result.bossHits),
      characterPlays: nextPlays,
    },
  };
  saveLocalSave(next);
  return next;
}

export function exportSaveJson(save: PartySaveData): string {
  return JSON.stringify(save, null, 2);
}

export function importSaveJson(
  jsonText: string,
): { ok: true; save: PartySaveData } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'Invalid JSON object.' };
    }
    return { ok: true, save: sanitizeSave(parsed) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Unable to parse JSON.',
    };
  }
}

export function getFavoriteCharacter(save: PartySaveData): CharacterId {
  let best: CharacterId = save.selectedCharacter;
  let maxPlays = -1;
  for (const c of VALID_CHARACTERS) {
    const count = save.career.characterPlays[c] ?? 0;
    if (count > maxPlays) {
      maxPlays = count;
      best = c;
    }
  }
  return best;
}
