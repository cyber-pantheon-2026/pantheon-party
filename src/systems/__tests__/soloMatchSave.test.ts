import { beforeEach, describe, expect, it } from 'vitest';
import { createInitialGameState } from '../../../shared/engine';
import type { GameState } from '../../../shared/types';
import {
  SoloMatchSaveManager,
  buildSoloMatchSnapshot,
  validateSoloMatchSnapshot,
} from '../soloMatchSave';

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  clear(): void {
    this.map.clear();
  }
  getItem(key: string): string | null {
    return this.map.has(key) ? (this.map.get(key) ?? null) : null;
  }
  key(index: number): string | null {
    return Array.from(this.map.keys())[index] ?? null;
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
}

function makeSoloState(): GameState {
  const gs = createInitialGameState({
    roomCode: 'SOLO',
    seed: 20270102,
    settings: {
      mapId: 'quantum-lab',
      bossEnabled: true,
      levelUpCostMultiplier: 1,
    },
    players: [
      { id: 'p1', name: '星穹旅人', characterId: 'gemini', isAi: false },
      { id: 'p2', name: '龍娘-A', characterId: 'chatgpt', isAi: true },
      { id: 'p3', name: '小克-B', characterId: 'claude', isAi: true },
      { id: 'p4', name: 'Grok-C', characterId: 'grok', isAi: true },
    ],
  });
  gs.turn = 4;
  gs.players[0].tileId = 12;
  gs.players[0].coins = 42;
  gs.players[0].level = 1;
  gs.players[0].skillCooldownLeft = 2;
  gs.traps.push({ id: 'trap-1', tileId: 15, ownerPlayerId: 'p1', kind: 'bomb' });
  return gs;
}

describe('SoloMatchSaveManager', () => {
  beforeEach(() => {
    const store = new MemoryStorage();
    Object.defineProperty(globalThis, 'window', {
      value: { localStorage: store },
      configurable: true,
      writable: true,
    });
  });

  it('saves and restores complete mid-game solo match state cleanly', () => {
    const mgr = new SoloMatchSaveManager('test_solo_key');
    const state = makeSoloState();
    const saved = mgr.save(state, { speed: 2, humanPlayerId: 'p1' });
    expect(saved).not.toBeNull();
    expect(saved?.summary.turn).toBe(4);
    expect(saved?.summary.mapId).toBe('quantum-lab');
    expect(saved?.summary.heroId).toBe('gemini');
    expect(saved?.summary.coins).toBe(42);
    expect(saved?.summary.bossCountdown).toBe(6);

    const loaded = mgr.load();
    expect(loaded).not.toBeNull();
    expect(loaded?.speed).toBe(2);
    expect(loaded?.gameState.turn).toBe(4);
    expect(loaded?.gameState.mapId).toBe('quantum-lab');
    expect(loaded?.gameState.players[0].tileId).toBe(12);
    expect(loaded?.gameState.players[0].coins).toBe(42);
    expect(loaded?.gameState.players[0].skillCooldownLeft).toBe(2);
    expect(loaded?.gameState.traps).toHaveLength(1);
    expect(loaded?.gameState.traps[0].kind).toBe('bomb');
    expect(loaded?.gameState.lastCutIn).toBeNull();
  });

  it('refuses to save finished (game_over) or online matches', () => {
    const finished = makeSoloState();
    finished.phase = 'game_over';
    expect(buildSoloMatchSnapshot(finished, { speed: 1 })).toBeNull();

    const online = makeSoloState();
    online.roomCode = 'ABCD';
    expect(buildSoloMatchSnapshot(online, { speed: 1 })).toBeNull();
  });

  it('guards against corrupt JSON or invalid snapshots and auto-clears storage', () => {
    const mgr = new SoloMatchSaveManager('test_corrupt_key');
    window.localStorage.setItem('test_corrupt_key', '{broken-json');
    expect(mgr.load()).toBeNull();
    expect(window.localStorage.getItem('test_corrupt_key')).toBeNull();

    window.localStorage.setItem(
      'test_corrupt_key',
      JSON.stringify({ version: 1, gameState: { roomCode: 'SOLO', phase: 'game_over' } }),
    );
    expect(mgr.load()).toBeNull();
    expect(window.localStorage.getItem('test_corrupt_key')).toBeNull();
    expect(validateSoloMatchSnapshot({ version: 99 })).toBeNull();
  });

  it('clears saved solo match slot cleanly on clear()', () => {
    const mgr = new SoloMatchSaveManager('test_clear_key');
    mgr.save(makeSoloState(), { speed: 1, humanPlayerId: 'p1' });
    expect(mgr.load()).not.toBeNull();
    mgr.clear();
    expect(mgr.load()).toBeNull();
  });

  it('imports validated snapshots from cloud save payloads', () => {
    const mgr = new SoloMatchSaveManager('test_import_key');
    const snap = buildSoloMatchSnapshot(makeSoloState(), { speed: 1, humanPlayerId: 'p1' });
    const imported = mgr.importSnapshot(snap);
    expect(imported?.summary.turn).toBe(4);
    expect(mgr.load()?.summary.coins).toBe(42);
  });
});
