import type { TileNode } from '../types';

/**
 * 38-tile multi-branch Astral Party board inside normalized 1000 x 680 coordinates.
 * - Outer Astral Ring: 26 tiles (IDs 0..25), clockwise loop with 4 corner Home pads.
 * - Inner Scenic Bridges: 12 tiles (IDs 26..37) forming:
 *     1) North-South Sanctum Bridge (3 -> 26 -> 27 -> 28 -> 29 -> 30 -> 17)
 *     2) East-West Chaos Bridge (10 -> 32 -> 33 -> 31 -> 28 -> 35 -> 36 -> 23)
 *     3) Northeast Shrine Ascent (31 -> 34 -> 37 -> 4)
 * - 4 Interactive Fork Intersections (next.length === 2): tiles 3, 10, 28, 31.
 * - Minimum Euclidean distance between ANY two tile centers is 90px (>= 72px guarantee).
 * - Strongly connected directed graph: every tile is reachable and has next.length >= 1.
 */
export const BOARD_TILES: TileNode[] = [
  // === OUTER ASTRAL RING: TOP ROW (0..7) ===
  {
    id: 0,
    x: 120,
    y: 70,
    type: 'home',
    next: [1],
    homeSeat: 0,
    zone: 'starlight_plaza',
    label: { 'zh-TW': '西北升星之家', en: 'NW Star Home', ja: '北西スターホーム' },
  },
  { id: 1, x: 228, y: 70, type: 'coins_plus', next: [2], zone: 'astral_ring' },
  { id: 2, x: 336, y: 70, type: 'draw', next: [3], zone: 'astral_ring' },
  {
    id: 3,
    x: 444,
    y: 70,
    type: 'event',
    next: [4, 26], // FORK #1: Outer Top vs Sanctum Bridge South
    zone: 'astral_ring',
    label: { 'zh-TW': '北門分岔口', en: 'North Gate Fork', ja: '北門分岐' },
  },
  { id: 4, x: 556, y: 70, type: 'mob', next: [5], zone: 'astral_ring' },
  { id: 5, x: 664, y: 70, type: 'coins_plus', next: [6], zone: 'astral_ring' },
  {
    id: 6,
    x: 772,
    y: 70,
    type: 'warp',
    next: [7],
    warpTo: 19,
    zone: 'astral_ring',
    label: { 'zh-TW': '星門α', en: 'Warp Gate α', ja: 'ワープ門α' },
  },
  {
    id: 7,
    x: 880,
    y: 70,
    type: 'home',
    next: [8],
    homeSeat: 1,
    zone: 'starlight_plaza',
    label: { 'zh-TW': '東北升星之家', en: 'NE Star Home', ja: '北東スターホーム' },
  },

  // === OUTER ASTRAL RING: RIGHT COLUMN (8..12) ===
  { id: 8, x: 924, y: 160, type: 'draw', next: [9], zone: 'astral_ring' },
  { id: 9, x: 924, y: 250, type: 'coins_minus', next: [10], zone: 'astral_ring' },
  {
    id: 10,
    x: 924,
    y: 340,
    type: 'duel',
    next: [11, 32], // FORK #2: Outer Right vs Chaos Bridge West
    zone: 'astral_ring',
    label: { 'zh-TW': '東門分岔口', en: 'East Gate Fork', ja: '東門分岐' },
  },
  { id: 11, x: 924, y: 430, type: 'coins_plus', next: [12], zone: 'astral_ring' },
  { id: 12, x: 924, y: 520, type: 'trap', next: [13], zone: 'astral_ring' },

  // === OUTER ASTRAL RING: BOTTOM ROW (13..20, right to left) ===
  {
    id: 13,
    x: 880,
    y: 610,
    type: 'home',
    next: [14],
    homeSeat: 2,
    zone: 'starlight_plaza',
    label: { 'zh-TW': '東南升星之家', en: 'SE Star Home', ja: '南東スターホーム' },
  },
  { id: 14, x: 772, y: 610, type: 'coins_plus', next: [15], zone: 'astral_ring' },
  { id: 15, x: 664, y: 610, type: 'event', next: [16], zone: 'astral_ring' },
  { id: 16, x: 556, y: 610, type: 'shop', next: [17], zone: 'astral_ring' },
  { id: 17, x: 444, y: 610, type: 'mob', next: [18], zone: 'astral_ring' },
  { id: 18, x: 336, y: 610, type: 'draw', next: [19], zone: 'astral_ring' },
  {
    id: 19,
    x: 228,
    y: 610,
    type: 'warp',
    next: [20],
    warpTo: 6,
    zone: 'astral_ring',
    label: { 'zh-TW': '星門β', en: 'Warp Gate β', ja: 'ワープ門β' },
  },
  {
    id: 20,
    x: 120,
    y: 610,
    type: 'home',
    next: [21],
    homeSeat: 3,
    zone: 'starlight_plaza',
    label: { 'zh-TW': '西南升星之家', en: 'SW Star Home', ja: '南西スターホーム' },
  },

  // === OUTER ASTRAL RING: LEFT COLUMN (21..25, bottom to top) ===
  { id: 21, x: 76, y: 520, type: 'coins_plus', next: [22], zone: 'astral_ring' },
  { id: 22, x: 76, y: 430, type: 'heal', next: [23], zone: 'astral_ring' },
  { id: 23, x: 76, y: 340, type: 'event', next: [24], zone: 'astral_ring' },
  { id: 24, x: 76, y: 250, type: 'coins_minus', next: [25], zone: 'astral_ring' },
  { id: 25, x: 76, y: 160, type: 'duel', next: [0], zone: 'astral_ring' },

  // === INNER BRIDGE 1: NORTH-SOUTH SANCTUM BRIDGE (26..30) ===
  { id: 26, x: 444, y: 160, type: 'shop', next: [27], zone: 'inner_sanctum' },
  { id: 27, x: 444, y: 250, type: 'heal', next: [28], zone: 'inner_sanctum' },
  {
    id: 28,
    x: 444,
    y: 340,
    type: 'coins_plus',
    next: [29, 35], // FORK #3: South toward SW Home vs West toward NW Home
    zone: 'starlight_plaza',
    label: { 'zh-TW': '星光西十字', en: 'West Plaza Cross', ja: '西星光クロス' },
  },
  { id: 29, x: 444, y: 430, type: 'draw', next: [30], zone: 'inner_sanctum' },
  { id: 30, x: 444, y: 520, type: 'event', next: [17], zone: 'inner_sanctum' },

  // === INNER BRIDGE 2: EAST-WEST CHAOS BRIDGE & NE SHRINE ASCENT (31..37) ===
  {
    id: 31,
    x: 556,
    y: 340,
    type: 'shop',
    next: [28, 34], // FORK #4: West across Plaza vs North Shrine Ascent
    zone: 'starlight_plaza',
    label: { 'zh-TW': '星光東十字', en: 'East Plaza Cross', ja: '東星光クロス' },
  },
  { id: 32, x: 802, y: 340, type: 'coins_plus', next: [33], zone: 'chaos_bridge' },
  { id: 33, x: 680, y: 340, type: 'mob', next: [31], zone: 'chaos_bridge' },
  { id: 34, x: 556, y: 250, type: 'heal', next: [37], zone: 'inner_sanctum' },
  { id: 35, x: 320, y: 340, type: 'trap', next: [36], zone: 'chaos_bridge' },
  { id: 36, x: 198, y: 340, type: 'coins_plus', next: [23], zone: 'chaos_bridge' },
  { id: 37, x: 556, y: 160, type: 'draw', next: [4], zone: 'inner_sanctum' },
];

export const BOARD_TILE_MAP: Map<number, TileNode> = new Map(
  BOARD_TILES.map((tile) => [tile.id, tile])
);

export const HOME_TILE_IDS: number[] = BOARD_TILES.filter(
  (t) => t.type === 'home'
)
  .sort((a, b) => (a.homeSeat ?? 0) - (b.homeSeat ?? 0))
  .map((t) => t.id);

export function getTileById(tileId: number): TileNode {
  const found = BOARD_TILE_MAP.get(tileId);
  if (!found) {
    throw new Error(`Invalid tile ID: ${tileId}`);
  }
  return found;
}

/**
 * BFS shortest directed path distance (in steps) from `fromId` to `toId`.
 * Returns Infinity if unreachable.
 */
export function findShortestPathDistance(fromId: number, toId: number): number {
  if (fromId === toId) return 0;
  const visited = new Set<number>([fromId]);
  const queue: [number, number][] = [[fromId, 0]];
  let head = 0;

  while (head < queue.length) {
    const [cur, dist] = queue[head++];
    const node = BOARD_TILE_MAP.get(cur);
    if (!node) continue;
    for (const nxt of node.next) {
      if (nxt === toId) return dist + 1;
      if (!visited.has(nxt)) {
        visited.add(nxt);
        queue.push([nxt, dist + 1]);
      }
    }
  }
  return Number.POSITIVE_INFINITY;
}

/**
 * Returns the next tile ID along a shortest directed path from `fromId` to `toId`.
 * Useful for Boss Jensen BFS chasing and AI route planning.
 */
export function findNextStepToward(fromId: number, toId: number): number {
  const start = getTileById(fromId);
  if (fromId === toId || start.next.length === 0) return fromId;
  if (start.next.length === 1) return start.next[0];

  let bestNext = start.next[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const candidate of start.next) {
    const d = findShortestPathDistance(candidate, toId);
    if (d < bestDist) {
      bestDist = d;
      bestNext = candidate;
    }
  }
  return bestNext;
}
