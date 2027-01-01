import type { CharacterId, GameState, MapId } from '../../shared/types';

export interface SoloMatchSummary {
  turn: number;
  mapId: MapId;
  heroId: CharacterId;
  heroName: string;
  level: number;
  coins: number;
  bossSpawned: boolean;
  bossCountdown: number;
}

export interface SoloMatchSnapshot {
  version: 1;
  savedAt: number;
  speed: 1 | 2;
  humanPlayerId: string;
  summary: SoloMatchSummary;
  gameState: GameState;
}

const SOLO_SAVE_STORAGE_KEY = 'pantheon_party_solo_match_v1';
const VALID_CHARACTERS = new Set<string>(['gemini', 'chatgpt', 'claude', 'grok', 'deepseek']);
const VALID_MAPS = new Set<string>(['starlight-temple', 'quantum-lab']);
const VALID_PHASES = new Set<string>([
  'turn_start',
  'recovery_roll',
  'choose_target',
  'moving',
  'choose_branch',
  'prompt_levelup',
  'prompt_duel',
  'choose_shop',
  'roulette',
  'fortune',
  'gift_box',
  'minigame',
  'combat',
]);

export function buildSoloMatchSnapshot(
  state: GameState,
  opts: { speed: 1 | 2; humanPlayerId?: string; savedAt?: number },
): SoloMatchSnapshot | null {
  if (!state || state.roomCode !== 'SOLO' || state.phase === 'game_over') {
    return null;
  }
  if (!Array.isArray(state.players) || state.players.length !== 4) {
    return null;
  }

  const humanPlayer =
    (opts.humanPlayerId
      ? state.players.find((p) => p.id === opts.humanPlayerId)
      : undefined) ??
    state.players.find((p) => !p.isAi) ??
    state.players[0];

  if (!humanPlayer) return null;

  // Deep clone pure JSON state, strip transient cut-in banners & cap log length cleanly
  const clonedState: GameState = JSON.parse(JSON.stringify(state)) as GameState;
  clonedState.lastCutIn = null;
  if (Array.isArray(clonedState.log) && clonedState.log.length > 40) {
    clonedState.log = clonedState.log.slice(-40);
  }

  const bossCountdown =
    !clonedState.settings?.bossEnabled || clonedState.bossSpawned
      ? 0
      : Math.max(0, 10 - clonedState.turn);

  return {
    version: 1,
    savedAt: opts.savedAt ?? Date.now(),
    speed: opts.speed === 2 ? 2 : 1,
    humanPlayerId: humanPlayer.id,
    summary: {
      turn: clonedState.turn,
      mapId: clonedState.mapId,
      heroId: humanPlayer.characterId,
      heroName: humanPlayer.name,
      level: humanPlayer.level,
      coins: humanPlayer.coins,
      bossSpawned: Boolean(clonedState.bossSpawned),
      bossCountdown,
    },
    gameState: clonedState,
  };
}

export function validateSoloMatchSnapshot(raw: unknown): SoloMatchSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (obj.version !== 1) return null;

  const gs = obj.gameState as Record<string, unknown> | undefined;
  if (!gs || typeof gs !== 'object') return null;
  if (gs.roomCode !== 'SOLO') return null;
  if (typeof gs.mapId !== 'string' || !VALID_MAPS.has(gs.mapId)) return null;
  if (typeof gs.phase !== 'string' || !VALID_PHASES.has(gs.phase)) return null;
  if (typeof gs.turn !== 'number' || !Number.isFinite(gs.turn) || gs.turn < 1) return null;
  if (
    typeof gs.activePlayerIndex !== 'number' ||
    gs.activePlayerIndex < 0 ||
    gs.activePlayerIndex > 3
  ) {
    return null;
  }
  if (!Array.isArray(gs.players) || gs.players.length !== 4) return null;
  if (!Array.isArray(gs.traps) || !Array.isArray(gs.mobs) || !Array.isArray(gs.log)) {
    return null;
  }

  for (const p of gs.players) {
    if (!p || typeof p !== 'object') return null;
    const po = p as Record<string, unknown>;
    if (typeof po.id !== 'string' || typeof po.name !== 'string') return null;
    if (typeof po.characterId !== 'string' || !VALID_CHARACTERS.has(po.characterId)) {
      return null;
    }
    if (typeof po.tileId !== 'number' || typeof po.hp !== 'number') return null;
    if (!Array.isArray(po.hand)) return null;
  }

  const speed: 1 | 2 = obj.speed === 2 ? 2 : 1;
  const savedAt =
    typeof obj.savedAt === 'number' && Number.isFinite(obj.savedAt)
      ? obj.savedAt
      : Date.now();
  const humanPlayerId =
    typeof obj.humanPlayerId === 'string' && obj.humanPlayerId.length > 0
      ? obj.humanPlayerId
      : (gs.players[0] as { id: string }).id;

  return buildSoloMatchSnapshot(gs as unknown as GameState, {
    speed,
    humanPlayerId,
    savedAt,
  });
}

export class SoloMatchSaveManager {
  private readonly storageKey: string;

  constructor(storageKey: string = SOLO_SAVE_STORAGE_KEY) {
    this.storageKey = storageKey;
  }

  private getStorage(): Storage | null {
    if (typeof window === 'undefined') return null;
    try {
      return window.localStorage;
    } catch {
      return null;
    }
  }

  save(
    state: GameState,
    opts: { speed: 1 | 2; humanPlayerId?: string },
  ): SoloMatchSnapshot | null {
    const snapshot = buildSoloMatchSnapshot(state, opts);
    if (!snapshot) return null;
    const storage = this.getStorage();
    if (storage) {
      try {
        storage.setItem(this.storageKey, JSON.stringify(snapshot));
      } catch {
        // Ignore storage quota / privacy mode errors cleanly
      }
    }
    return snapshot;
  }

  load(): SoloMatchSnapshot | null {
    const storage = this.getStorage();
    if (!storage) return null;
    let rawText: string | null = null;
    try {
      rawText = storage.getItem(this.storageKey);
    } catch {
      return null;
    }
    if (!rawText) return null;
    try {
      const parsed = JSON.parse(rawText);
      const valid = validateSoloMatchSnapshot(parsed);
      if (!valid) {
        this.clear();
        return null;
      }
      return valid;
    } catch {
      this.clear();
      return null;
    }
  }

  importSnapshot(raw: unknown): SoloMatchSnapshot | null {
    const valid = validateSoloMatchSnapshot(raw);
    if (!valid) return null;
    const storage = this.getStorage();
    if (storage) {
      try {
        storage.setItem(this.storageKey, JSON.stringify(valid));
      } catch {
        // ignore
      }
    }
    return valid;
  }

  clear(): void {
    const storage = this.getStorage();
    if (!storage) return;
    try {
      storage.removeItem(this.storageKey);
    } catch {
      // ignore
    }
  }
}

export const soloMatchSave = new SoloMatchSaveManager();
