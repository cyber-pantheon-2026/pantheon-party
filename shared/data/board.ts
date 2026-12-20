import type { TileNode } from '../types';

/**
 * 56-tile multi-loop, 3-tier elevated 3D Astral Party board inside normalized 1000 x 680 coordinates.
 *
 * Architectural Elevation Tiers (honored directly in 3D world Y):
 *   - Tier 0 (elevation: 0.0): Grand 34-tile Outer Astral Circuit (IDs 0..33) with 4 corner Home pads.
 *   - Ramp 0->1 (elevation: 0.7): 6 smooth sloped entry/exit bridge ramps (IDs 36, 39, 40, 49, 51, 52).
 *   - Tier 1 (elevation: 1.4): 8 mid-tier elevated Shop / Fortune / Gift / Mob overlook decks
 *                              (IDs 34, 35, 37, 43, 48, 50, 53, 55).
 *   - Ramp 1->2 (elevation: 2.0): 6 high overpass bridge transitions (IDs 38, 41, 42, 46, 47, 54).
 *   - Tier 2 (elevation: 2.6): 2 Central Starlight Sky-Plaza crowns (IDs 44, 45 — Fortune Roulette & Boss Throne).
 *
 * Strategic Graph Properties:
 *   - 6 Interactive Fork Intersections (next.length === 2): tiles 4, 13, 21, 30, 44, 45.
 *   - 2 Paired Warp Portals: 7 <-> 24 (Alpha/Beta) and 15 <-> 32 (Gamma/Delta).
 *   - Covers ALL 14 TileTypes (home, coins_plus, coins_minus, draw, event, warp, trap, mob, duel,
 *     heal, shop, roulette, fortune, gift).
 *   - Minimum horizontal Euclidean distance between ANY two tile centers >= 80px (strictly >= 56px).
 *   - 100% strongly connected directed graph with zero dead ends.
 */
export const BOARD_TILES: TileNode[] = [
  // === OUTER ASTRAL CIRCUIT: TOP ROW (0..10, y = 58, Tier 0) ===
  {
    id: 0,
    x: 70,
    y: 58,
    elevation: 0.0,
    type: 'home',
    next: [1],
    homeSeat: 0,
    zone: 'starlight_plaza',
    label: { 'zh-TW': '西北升星之家', en: 'NW Star Home', ja: '北西スターホーム' },
  },
  { id: 1, x: 156, y: 58, elevation: 0.0, type: 'coins_plus', next: [2], zone: 'astral_ring' },
  { id: 2, x: 242, y: 58, elevation: 0.0, type: 'draw', next: [3], zone: 'astral_ring' },
  { id: 3, x: 328, y: 58, elevation: 0.0, type: 'coins_plus', next: [4], zone: 'astral_ring' },
  {
    id: 4,
    x: 414,
    y: 58,
    elevation: 0.0,
    type: 'event',
    next: [5, 40], // FORK #1: Outer North vs NW Sky-Ramp Ascent
    zone: 'astral_ring',
    label: { 'zh-TW': '北門分岔口', en: 'North Gate Fork', ja: '北門分岐' },
  },
  { id: 5, x: 500, y: 58, elevation: 0.0, type: 'mob', next: [6], zone: 'astral_ring' },
  { id: 6, x: 586, y: 58, elevation: 0.0, type: 'coins_plus', next: [7], zone: 'astral_ring' },
  {
    id: 7,
    x: 672,
    y: 58,
    elevation: 0.0,
    type: 'warp',
    next: [8],
    warpTo: 24,
    zone: 'astral_ring',
    label: { 'zh-TW': '星門α', en: 'Warp Gate α', ja: 'ワープ門α' },
  },
  { id: 8, x: 758, y: 58, elevation: 0.0, type: 'gift', next: [9], zone: 'astral_ring' },
  { id: 9, x: 844, y: 58, elevation: 0.0, type: 'coins_minus', next: [10], zone: 'astral_ring' },
  {
    id: 10,
    x: 930,
    y: 58,
    elevation: 0.0,
    type: 'home',
    next: [11],
    homeSeat: 1,
    zone: 'starlight_plaza',
    label: { 'zh-TW': '東北升星之家', en: 'NE Star Home', ja: '北東スターホーム' },
  },

  // === OUTER ASTRAL CIRCUIT: RIGHT COLUMN (11..16, x = 948, Tier 0) ===
  { id: 11, x: 948, y: 138, elevation: 0.0, type: 'draw', next: [12], zone: 'astral_ring' },
  { id: 12, x: 948, y: 219, elevation: 0.0, type: 'shop', next: [13], zone: 'astral_ring' },
  {
    id: 13,
    x: 948,
    y: 300,
    elevation: 0.0,
    type: 'duel',
    next: [14, 52], // FORK #2: Outer East vs East Overlook Ascent
    zone: 'astral_ring',
    label: { 'zh-TW': '東門分岔口', en: 'East Gate Fork', ja: '東門分岐' },
  },
  { id: 14, x: 948, y: 381, elevation: 0.0, type: 'coins_plus', next: [15], zone: 'astral_ring' },
  {
    id: 15,
    x: 948,
    y: 462,
    elevation: 0.0,
    type: 'warp',
    next: [16],
    warpTo: 32,
    zone: 'astral_ring',
    label: { 'zh-TW': '星門γ', en: 'Warp Gate γ', ja: 'ワープ門γ' },
  },
  { id: 16, x: 948, y: 543, elevation: 0.0, type: 'heal', next: [17], zone: 'astral_ring' },

  // === OUTER ASTRAL CIRCUIT: BOTTOM ROW (17..27, right to left, y = 622, Tier 0) ===
  {
    id: 17,
    x: 930,
    y: 622,
    elevation: 0.0,
    type: 'home',
    next: [18],
    homeSeat: 2,
    zone: 'starlight_plaza',
    label: { 'zh-TW': '東南升星之家', en: 'SE Star Home', ja: '南東スターホーム' },
  },
  { id: 18, x: 844, y: 622, elevation: 0.0, type: 'coins_plus', next: [19], zone: 'astral_ring' },
  {
    id: 19,
    x: 758,
    y: 622,
    elevation: 0.0,
    type: 'roulette',
    next: [20],
    zone: 'astral_ring',
    label: { 'zh-TW': '南岸輪盤', en: 'South Roulette', ja: '南ルーレット' },
  },
  { id: 20, x: 672, y: 622, elevation: 0.0, type: 'fortune', next: [21], zone: 'astral_ring' },
  {
    id: 21,
    x: 586,
    y: 622,
    elevation: 0.0,
    type: 'event',
    next: [22, 49], // FORK #3: Outer South vs SE Sky-Ramp Ascent
    zone: 'astral_ring',
    label: { 'zh-TW': '南門分岔口', en: 'South Gate Fork', ja: '南門分岐' },
  },
  { id: 22, x: 500, y: 622, elevation: 0.0, type: 'mob', next: [23], zone: 'astral_ring' },
  { id: 23, x: 414, y: 622, elevation: 0.0, type: 'coins_plus', next: [24], zone: 'astral_ring' },
  {
    id: 24,
    x: 328,
    y: 622,
    elevation: 0.0,
    type: 'warp',
    next: [25],
    warpTo: 7,
    zone: 'astral_ring',
    label: { 'zh-TW': '星門β', en: 'Warp Gate β', ja: 'ワープ門β' },
  },
  { id: 25, x: 242, y: 622, elevation: 0.0, type: 'gift', next: [26], zone: 'astral_ring' },
  { id: 26, x: 156, y: 622, elevation: 0.0, type: 'coins_minus', next: [27], zone: 'astral_ring' },
  {
    id: 27,
    x: 70,
    y: 622,
    elevation: 0.0,
    type: 'home',
    next: [28],
    homeSeat: 3,
    zone: 'starlight_plaza',
    label: { 'zh-TW': '西南升星之家', en: 'SW Star Home', ja: '南西スターホーム' },
  },

  // === OUTER ASTRAL CIRCUIT: LEFT COLUMN (28..33, bottom to top, x = 52, Tier 0) ===
  { id: 28, x: 52, y: 543, elevation: 0.0, type: 'draw', next: [29], zone: 'astral_ring' },
  { id: 29, x: 52, y: 462, elevation: 0.0, type: 'shop', next: [30], zone: 'astral_ring' },
  {
    id: 30,
    x: 52,
    y: 381,
    elevation: 0.0,
    type: 'duel',
    next: [31, 36], // FORK #4: Outer West vs West Overlook Ascent
    zone: 'astral_ring',
    label: { 'zh-TW': '西門分岔口', en: 'West Gate Fork', ja: '西門分岐' },
  },
  { id: 31, x: 52, y: 300, elevation: 0.0, type: 'coins_plus', next: [32], zone: 'astral_ring' },
  {
    id: 32,
    x: 52,
    y: 219,
    elevation: 0.0,
    type: 'warp',
    next: [33],
    warpTo: 15,
    zone: 'astral_ring',
    label: { 'zh-TW': '星門δ', en: 'Warp Gate δ', ja: 'ワープ門δ' },
  },
  { id: 33, x: 52, y: 138, elevation: 0.0, type: 'trap', next: [0], zone: 'astral_ring' },

  // === INNER SANCTUM & SKY-BRIDGE: WEST WING & OVERLOOKS (34..41, 44, 46, 48) ===
  {
    id: 34,
    x: 340,
    y: 215,
    elevation: 1.4,
    type: 'shop',
    next: [41],
    zone: 'inner_sanctum',
    label: { 'zh-TW': '西北高台商店', en: 'NW Overlook Shop', ja: '北西高台ショップ' },
  },
  {
    id: 35,
    x: 235,
    y: 240,
    elevation: 1.4,
    type: 'fortune',
    next: [34],
    zone: 'inner_sanctum',
    label: { 'zh-TW': '西穹占卜台', en: 'West Fortune Deck', ja: '西占いデッキ' },
  },
  { id: 36, x: 156, y: 330, elevation: 0.7, type: 'coins_plus', next: [35], zone: 'inner_sanctum' },
  {
    id: 37,
    x: 258,
    y: 395,
    elevation: 1.4,
    type: 'gift',
    next: [39],
    zone: 'chaos_bridge',
    label: { 'zh-TW': '西翼禮物台', en: 'West Gift Deck', ja: '西ギフトデッキ' },
  },
  { id: 38, x: 356, y: 340, elevation: 2.0, type: 'trap', next: [37], zone: 'chaos_bridge' },
  { id: 39, x: 258, y: 518, elevation: 0.7, type: 'event', next: [25], zone: 'chaos_bridge' },
  { id: 40, x: 414, y: 148, elevation: 0.7, type: 'draw', next: [34], zone: 'inner_sanctum' },
  { id: 41, x: 452, y: 245, elevation: 2.0, type: 'heal', next: [44], zone: 'inner_sanctum' },

  // === CENTRAL TIER-2 SKY-PLAZA & HIGH BRIDGES (42..49) ===
  { id: 42, x: 548, y: 244, elevation: 2.0, type: 'coins_minus', next: [43], zone: 'inner_sanctum' },
  { id: 43, x: 625, y: 168, elevation: 1.4, type: 'draw', next: [51], zone: 'inner_sanctum' },
  {
    id: 44,
    x: 452,
    y: 340,
    elevation: 2.6,
    type: 'roulette',
    next: [46, 38], // FORK #5: South High Bridge vs West Chaos Descent
    zone: 'starlight_plaza',
    label: { 'zh-TW': '星光西天橋輪盤', en: 'West Sky-Plaza Roulette', ja: '西スカイ輪盤' },
  },
  {
    id: 45,
    x: 548,
    y: 340,
    elevation: 2.6,
    type: 'roulette',
    next: [42, 54], // FORK #6: North High Bridge vs East Chaos Descent
    zone: 'starlight_plaza',
    label: { 'zh-TW': '星光東天橋輪盤', en: 'East Sky-Plaza Roulette', ja: '東スカイ輪盤' },
  },
  { id: 46, x: 452, y: 436, elevation: 2.0, type: 'duel', next: [48], zone: 'inner_sanctum' },
  { id: 47, x: 548, y: 435, elevation: 2.0, type: 'heal', next: [45], zone: 'inner_sanctum' },
  { id: 48, x: 375, y: 512, elevation: 1.4, type: 'mob', next: [39], zone: 'inner_sanctum' },
  { id: 49, x: 586, y: 532, elevation: 0.7, type: 'mob', next: [50], zone: 'inner_sanctum' },

  // === INNER SANCTUM & SKY-BRIDGE: EAST WING & OVERLOOKS (50..55) ===
  {
    id: 50,
    x: 660,
    y: 465,
    elevation: 1.4,
    type: 'shop',
    next: [47],
    zone: 'inner_sanctum',
    label: { 'zh-TW': '東南高台商店', en: 'SE Overlook Shop', ja: '南東高台ショップ' },
  },
  { id: 51, x: 742, y: 162, elevation: 0.7, type: 'event', next: [8], zone: 'chaos_bridge' },
  { id: 52, x: 844, y: 350, elevation: 0.7, type: 'coins_plus', next: [55], zone: 'inner_sanctum' },
  {
    id: 53,
    x: 742,
    y: 285,
    elevation: 1.4,
    type: 'gift',
    next: [51],
    zone: 'chaos_bridge',
    label: { 'zh-TW': '東翼禮物台', en: 'East Gift Deck', ja: '東ギフトデッキ' },
  },
  { id: 54, x: 644, y: 340, elevation: 2.0, type: 'trap', next: [53], zone: 'chaos_bridge' },
  {
    id: 55,
    x: 765,
    y: 440,
    elevation: 1.4,
    type: 'fortune',
    next: [50],
    zone: 'inner_sanctum',
    label: { 'zh-TW': '東穹占卜台', en: 'East Fortune Deck', ja: '東占いデッキ' },
  },
];

export const BOARD_TILE_MAP: Map<number, TileNode> = new Map(
  BOARD_TILES.map((tile) => [tile.id, tile])
);

export const HOME_TILE_IDS: number[] = BOARD_TILES.filter(
  (t) => t.type === 'home'
)
  .sort((a, b) => (a.homeSeat ?? 0) - (b.homeSeat ?? 0))
  .map((t) => t.id);

/** Central Tier-2 Starlight Sky-Plaza tiles where Boss Jensen descends */
export const BOSS_SPAWN_TILE_IDS: readonly number[] = [44, 45];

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
