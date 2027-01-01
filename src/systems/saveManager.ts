import type {
  CharacterId,
  LevelUpCostMultiplier,
  Locale,
  MapId,
  MatchSettings,
  SkinId,
} from '../../shared/types';
import { CHARACTER_SKINS } from '../../shared/data/skins';
import { detectDefaultLocale } from '../i18n/translations';
import {
  soloMatchSave,
  validateSoloMatchSnapshot,
  type SoloMatchSnapshot,
} from './soloMatchSave';

export interface MatchPlayerRecord {
  id: string;
  name: string;
  characterId: CharacterId;
  skinId: SkinId;
  isAi: boolean;
  level: number;
  coins: number;
  duelsWon: number;
  koCount: number;
  bossHits: number;
  placement: number; // 1..4
}

export interface MatchRecord {
  id: string;
  timestamp: number;
  mode: 'solo' | 'online';
  mapId: MapId;
  roomCode: string;
  turns: number;
  winnerId: string | null;
  myPlayerId: string;
  myPlacement: number; // 1..4
  starCoinsAwarded: number;
  players: MatchPlayerRecord[];
}

export interface PartySaveData {
  version: number;
  updatedAt: number;
  locale: Locale;
  muted: boolean;
  fxMuted: boolean;
  voiceMuted: boolean;
  speed: 1 | 2;
  selectedCharacter: CharacterId;
  aiOpponents: [CharacterId, CharacterId, CharacterId];
  matchSettings: MatchSettings;
  starCoins: number;
  ownedSkins: SkinId[];
  equippedSkins: Partial<Record<CharacterId, SkinId>>;
  playerName?: string;
  soloMatch?: SoloMatchSnapshot | null;
  career: {
    matchesPlayed: number;
    wins: number;
    totalCoinsEarned: number;
    totalDuelsWon: number;
    bossHits: number;
    characterPlays: Partial<Record<CharacterId, number>>;
  };
  matchHistory: MatchRecord[];
}

const STORAGE_KEY = 'pantheon_party_save_v1';
const MAX_HISTORY = 50;
const VALID_CHARACTERS: CharacterId[] = ['gemini', 'chatgpt', 'claude', 'grok', 'deepseek'];
const VALID_LOCALES: Locale[] = ['zh-TW', 'en', 'ja'];
const VALID_MAPS: MapId[] = ['starlight-temple', 'quantum-lab'];
const VALID_MULTIPLIERS: LevelUpCostMultiplier[] = [0.5, 1, 2, 3];
const VALID_SKIN_IDS = new Set<string>(CHARACTER_SKINS.map((s) => s.id));

export function createDefaultSave(): PartySaveData {
  return {
    version: 2,
    updatedAt: Date.now(),
    locale: detectDefaultLocale(),
    muted: false,
    fxMuted: false,
    voiceMuted: false,
    speed: 1,
    selectedCharacter: 'gemini',
    aiOpponents: ['chatgpt', 'claude', 'grok'],
    matchSettings: {
      mapId: 'starlight-temple',
      bossEnabled: true,
      levelUpCostMultiplier: 1,
    },
    starCoins: 500,
    ownedSkins: ['default'],
    equippedSkins: {},
    career: {
      matchesPlayed: 0,
      wins: 0,
      totalCoinsEarned: 0,
      totalDuelsWon: 0,
      bossHits: 0,
      characterPlays: {},
    },
    matchHistory: [],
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
  const fxMuted = Boolean(obj.fxMuted);
  const voiceMuted = Boolean(obj.voiceMuted);
  const updatedAt =
    typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt)
      ? obj.updatedAt
      : Date.now();
  const playerName =
    typeof obj.playerName === 'string' && obj.playerName.trim().length > 0
      ? obj.playerName.trim().slice(0, 16)
      : undefined;
  const soloMatch = validateSoloMatchSnapshot(obj.soloMatch);

  // AI Opponents
  let aiOpponents: [CharacterId, CharacterId, CharacterId] = [...base.aiOpponents];
  if (Array.isArray(obj.aiOpponents) && obj.aiOpponents.length === 3) {
    const cleaned = obj.aiOpponents.map((c, idx) =>
      VALID_CHARACTERS.includes(c as CharacterId)
        ? (c as CharacterId)
        : base.aiOpponents[idx],
    ) as [CharacterId, CharacterId, CharacterId];
    aiOpponents = cleaned;
  }

  // Match settings
  const rawSettings =
    obj.matchSettings && typeof obj.matchSettings === 'object'
      ? (obj.matchSettings as Record<string, unknown>)
      : {};
  const mapId = VALID_MAPS.includes(rawSettings.mapId as MapId)
    ? (rawSettings.mapId as MapId)
    : 'starlight-temple';
  const bossEnabled = rawSettings.bossEnabled !== false;
  const rawMult = Number(rawSettings.levelUpCostMultiplier);
  const levelUpCostMultiplier: LevelUpCostMultiplier = VALID_MULTIPLIERS.includes(
    rawMult as LevelUpCostMultiplier,
  )
    ? (rawMult as LevelUpCostMultiplier)
    : 1;

  // Career
  const rawCareer =
    obj.career && typeof obj.career === 'object'
      ? (obj.career as Record<string, unknown>)
      : {};
  const rawPlays =
    rawCareer.characterPlays && typeof rawCareer.characterPlays === 'object'
      ? (rawCareer.characterPlays as Record<string, unknown>)
      : {};
  const characterPlays: Partial<Record<CharacterId, number>> = {};
  for (const c of VALID_CHARACTERS) {
    const val = Number(rawPlays[c] ?? 0);
    if (Number.isFinite(val) && val > 0) characterPlays[c] = Math.floor(val);
  }
  const totalCoinsEarned = Math.max(
    0,
    Math.floor(Number(rawCareer.totalCoinsEarned ?? 0) || 0),
  );

  // Star Coins wallet (migrate v1 saves gracefully)
  const rawStarCoins = Number(obj.starCoins);
  const starCoins =
    Number.isFinite(rawStarCoins) && rawStarCoins >= 0
      ? Math.floor(rawStarCoins)
      : Math.max(500, totalCoinsEarned);

  // Owned & equipped skins
  const ownedSet = new Set<SkinId>(['default']);
  if (Array.isArray(obj.ownedSkins)) {
    for (const s of obj.ownedSkins) {
      if (typeof s === 'string' && VALID_SKIN_IDS.has(s)) {
        ownedSet.add(s as SkinId);
      }
    }
  }
  const equippedSkins: Partial<Record<CharacterId, SkinId>> = {};
  if (obj.equippedSkins && typeof obj.equippedSkins === 'object') {
    const eqObj = obj.equippedSkins as Record<string, unknown>;
    for (const c of VALID_CHARACTERS) {
      const s = eqObj[c];
      if (typeof s === 'string' && VALID_SKIN_IDS.has(s) && ownedSet.has(s as SkinId)) {
        equippedSkins[c] = s as SkinId;
      }
    }
  }

  // Match history
  const matchHistory: MatchRecord[] = [];
  if (Array.isArray(obj.matchHistory)) {
    for (const item of obj.matchHistory.slice(0, MAX_HISTORY)) {
      if (!item || typeof item !== 'object') continue;
      const m = item as Record<string, unknown>;
      if (typeof m.id !== 'string' || !Array.isArray(m.players)) continue;
      const players: MatchPlayerRecord[] = m.players
        .slice(0, 4)
        .map((p, idx) => {
          const po = (p && typeof p === 'object' ? p : {}) as Record<string, unknown>;
          const charId = VALID_CHARACTERS.includes(po.characterId as CharacterId)
            ? (po.characterId as CharacterId)
            : VALID_CHARACTERS[idx % VALID_CHARACTERS.length];
          const skinId =
            typeof po.skinId === 'string' && VALID_SKIN_IDS.has(po.skinId)
              ? (po.skinId as SkinId)
              : 'default';
          return {
            id: typeof po.id === 'string' ? po.id : `p-${idx + 1}`,
            name: typeof po.name === 'string' ? po.name : charId,
            characterId: charId,
            skinId,
            isAi: Boolean(po.isAi),
            level: Math.max(0, Math.floor(Number(po.level ?? 0) || 0)),
            coins: Math.max(0, Math.floor(Number(po.coins ?? 0) || 0)),
            duelsWon: Math.max(0, Math.floor(Number(po.duelsWon ?? 0) || 0)),
            koCount: Math.max(0, Math.floor(Number(po.koCount ?? 0) || 0)),
            bossHits: Math.max(0, Math.floor(Number(po.bossHits ?? 0) || 0)),
            placement: Math.max(1, Math.min(4, Math.floor(Number(po.placement ?? idx + 1) || idx + 1))),
          };
        });
      matchHistory.push({
        id: m.id,
        timestamp:
          typeof m.timestamp === 'number' && Number.isFinite(m.timestamp)
            ? m.timestamp
            : Date.now(),
        mode: m.mode === 'online' ? 'online' : 'solo',
        mapId: VALID_MAPS.includes(m.mapId as MapId) ? (m.mapId as MapId) : 'starlight-temple',
        roomCode: typeof m.roomCode === 'string' ? m.roomCode : 'SOLO',
        turns: Math.max(1, Math.floor(Number(m.turns ?? 1) || 1)),
        winnerId: typeof m.winnerId === 'string' ? m.winnerId : null,
        myPlayerId: typeof m.myPlayerId === 'string' ? m.myPlayerId : 'player-1',
        myPlacement: Math.max(1, Math.min(4, Math.floor(Number(m.myPlacement ?? 4) || 4))),
        starCoinsAwarded: Math.max(0, Math.floor(Number(m.starCoinsAwarded ?? 0) || 0)),
        players,
      });
    }
  }

  return {
    version: 2,
    updatedAt,
    locale,
    muted,
    fxMuted,
    voiceMuted,
    speed,
    selectedCharacter,
    aiOpponents,
    matchSettings: { mapId, bossEnabled, levelUpCostMultiplier },
    starCoins,
    ownedSkins: Array.from(ownedSet),
    equippedSkins,
    ...(playerName ? { playerName } : {}),
    ...(soloMatch ? { soloMatch } : {}),
    career: {
      matchesPlayed: Math.max(0, Math.floor(Number(rawCareer.matchesPlayed ?? 0) || 0)),
      wins: Math.max(0, Math.floor(Number(rawCareer.wins ?? 0) || 0)),
      totalCoinsEarned,
      totalDuelsWon: Math.max(0, Math.floor(Number(rawCareer.totalDuelsWon ?? 0) || 0)),
      bossHits: Math.max(0, Math.floor(Number(rawCareer.bossHits ?? 0) || 0)),
      characterPlays,
    },
    matchHistory,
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
    const payload: PartySaveData = { ...save, version: 2, updatedAt: Date.now() };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota/private-mode storage errors
  }
}

export function getEquippedSkin(save: PartySaveData, charId: CharacterId): SkinId {
  return save.equippedSkins[charId] ?? 'default';
}

export function purchaseSkin(
  prev: PartySaveData,
  charId: CharacterId,
  skinId: SkinId,
  price: number,
): PartySaveData {
  if (prev.ownedSkins.includes(skinId)) return prev;
  if (prev.starCoins < price) return prev;
  const next: PartySaveData = {
    ...prev,
    updatedAt: Date.now(),
    starCoins: prev.starCoins - price,
    ownedSkins: [...prev.ownedSkins, skinId],
    equippedSkins: { ...prev.equippedSkins, [charId]: skinId },
  };
  saveLocalSave(next);
  return next;
}

export function equipSkin(
  prev: PartySaveData,
  charId: CharacterId,
  skinId: SkinId,
): PartySaveData {
  if (skinId !== 'default' && !prev.ownedSkins.includes(skinId)) return prev;
  const next: PartySaveData = {
    ...prev,
    updatedAt: Date.now(),
    equippedSkins: { ...prev.equippedSkins, [charId]: skinId },
  };
  saveLocalSave(next);
  return next;
}

export function computeStarCoinReward(placement: number, matchCoinsEarned: number, duelsWon: number): number {
  const placementBonus =
    placement === 1 ? 450 : placement === 2 ? 280 : placement === 3 ? 180 : 120;
  return placementBonus + Math.max(0, matchCoinsEarned) * 2 + Math.max(0, duelsWon) * 35;
}

export function recordMatchResult(
  prev: PartySaveData,
  result: {
    characterId: CharacterId;
    won: boolean;
    coinsEarned: number;
    duelsWon: number;
    bossHits: number;
    matchRecord?: MatchRecord;
  },
): PartySaveData {
  const nextPlays = { ...prev.career.characterPlays };
  nextPlays[result.characterId] = (nextPlays[result.characterId] ?? 0) + 1;
  const starCoinsEarned =
    result.matchRecord?.starCoinsAwarded ??
    computeStarCoinReward(result.won ? 1 : 2, result.coinsEarned, result.duelsWon);

  const nextHistory = result.matchRecord
    ? [result.matchRecord, ...prev.matchHistory.filter((m) => m.id !== result.matchRecord!.id)].slice(
        0,
        MAX_HISTORY,
      )
    : prev.matchHistory;

  const next: PartySaveData = {
    ...prev,
    updatedAt: Date.now(),
    starCoins: prev.starCoins + starCoinsEarned,
    career: {
      matchesPlayed: prev.career.matchesPlayed + 1,
      wins: prev.career.wins + (result.won ? 1 : 0),
      totalCoinsEarned: prev.career.totalCoinsEarned + Math.max(0, result.coinsEarned),
      totalDuelsWon: prev.career.totalDuelsWon + Math.max(0, result.duelsWon),
      bossHits: prev.career.bossHits + Math.max(0, result.bossHits),
      characterPlays: nextPlays,
    },
    matchHistory: nextHistory,
  };
  saveLocalSave(next);
  return next;
}

export function exportSaveJson(save: PartySaveData): string {
  const activeSolo = soloMatchSave.load() ?? save.soloMatch ?? null;
  const payload: PartySaveData = activeSolo
    ? { ...save, soloMatch: activeSolo }
    : { ...save, soloMatch: undefined };
  return JSON.stringify(payload, null, 2);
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
