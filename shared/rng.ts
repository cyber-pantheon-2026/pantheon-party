/**
 * Deterministic PRNG utilities (Mulberry32) for Pantheon Party.
 * Pure TypeScript with zero DOM/Node-only APIs and zero Math.random() calls,
 * ensuring bit-exact reproducibility across browser and Cloudflare Workers.
 */

export interface RngCarrier {
  rngState: number;
}

export function normalizeSeed(seed?: number): number {
  const s = (seed ?? 20261220) >>> 0;
  return s === 0 ? 0x9e3779b9 : s;
}

export function nextUint32(state: RngCarrier): number {
  state.rngState = (state.rngState + 0x6d2b79f5) >>> 0;
  let t = state.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return (t ^ (t >>> 14)) >>> 0;
}

/** Returns a deterministic float in [0, 1). */
export function nextFloat(state: RngCarrier): number {
  return nextUint32(state) / 0x100000000;
}

/** Returns a deterministic integer in [min, max] (inclusive). */
export function nextInt(state: RngCarrier, min: number, max: number): number {
  if (max <= min) return min;
  const span = max - min + 1;
  return min + (nextUint32(state) % span);
}

/** Rolls a fair die with `sides` faces (default 6), returning [1..sides]. */
export function rollDie(state: RngCarrier, sides = 6): number {
  const s = Math.max(1, Math.floor(sides));
  return 1 + (nextUint32(state) % s);
}

/** Picks one element deterministically from a non-empty array. */
export function pickOne<T>(state: RngCarrier, arr: readonly T[]): T {
  if (arr.length === 0) {
    throw new Error('pickOne called on empty array');
  }
  const idx = nextUint32(state) % arr.length;
  return arr[idx];
}

/** Returns a deterministically shuffled shallow copy of an array. */
export function shuffle<T>(state: RngCarrier, arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = nextUint32(state) % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}
