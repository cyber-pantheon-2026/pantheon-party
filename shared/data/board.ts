import type { MapId, TileNode } from '../types';

export interface BoardDefinition {
  mapId: MapId;
  tiles: readonly TileNode[];
  tileMap: ReadonlyMap<number, TileNode>;
  homeTileIds: readonly number[];
  bossSpawnTileIds: readonly number[];
}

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

/**
 * Map 2 ("quantum-lab") — 42-tile Dual-Concentric Quantum Circuit × Cardinal Overpass Bridges
 * × Diagonal Fiber-Optic Ascent Ramps × Cross-Board Wormhole Warps.
 *
 * Distinct Layout & Strategic Flow vs Map 1 ("starlight-temple"):
 *   - Outer Octagonal Server Ring (IDs 0..23, Tier 0 elevation 0.0, CLOCKWISE):
 *       4 Cardinal Star Homes at N (0), E (6), S (12), W (18) — rotated 45° from Temple!
 *       4 Diagonal Entrance Forks at NE (2), SE (8), SW (14), NW (20) ascending into the Core.
 *       2 Cross-Board Quantum Wormhole pairs: 3 <-> 15 (NE <-> SW) and 9 <-> 21 (SE <-> NW).
 *   - 4 Diagonal Fiber-Optic Ascent Bridges (IDs 38..41, Tier 1 elevation 1.3):
 *       Fast single-hop ramps climbing from the outer ring into the elevated Cryo Core.
 *   - Elevated Central Cryo-Core Ring (IDs 30..37, Tier 2 elevation 2.6, COUNTER-CLOCKWISE):
 *       High-risk, high-reward 8-tile ring orbiting the central Quantum Dilution Chandelier
 *       (Roulette, Shop, Gift, Fortune, Duel, Boss Jensen drop-in at tiles 32 & 36).
 *       4 Cardinal Exit Forks at N (30), E (32), S (34), W (36).
 *   - 4 Cardinal Overpass Exit Bridges (IDs 24..29, elevation 1.7 / 1.3 / 0.8):
 *       Direct express descents straight onto the 4 Cardinal Star Homes!
 */
export const QUANTUM_LAB_BOARD_TILES: TileNode[] = [
  // === OUTER OCTAGONAL SERVER RING (0..23, CLOCKWISE, Tier 0 elevation 0.0) ===
  // Quadrant 1: North Home (0) -> East Home (6)
  {
    id: 0,
    x: 500,
    y: 56,
    elevation: 0.0,
    type: 'home',
    next: [1],
    homeSeat: 0,
    zone: 'starlight_plaza',
    label: { 'zh-TW': '北極超導主控站', en: 'North Cryo Home', ja: '北極超電導ホーム' },
  },
  { id: 1, x: 602, y: 62, elevation: 0.0, type: 'coins_plus', next: [2], zone: 'astral_ring' },
  {
    id: 2,
    x: 702,
    y: 86,
    elevation: 0.0,
    type: 'event',
    next: [3, 38], // FORK #1: Outer Ring vs NE Fiber-Optic Ramp -> Core
    zone: 'astral_ring',
    label: { 'zh-TW': '東北光纜分岔', en: 'NE Fiber Fork', ja: '北東光ファイバー分岐' },
  },
  {
    id: 3,
    x: 792,
    y: 134,
    elevation: 0.0,
    type: 'warp',
    next: [4],
    warpTo: 15,
    zone: 'astral_ring',
    label: { 'zh-TW': '量子蟲洞α', en: 'Quantum Warp α', ja: '量子ワープα' },
  },
  { id: 4, x: 862, y: 192, elevation: 0.0, type: 'draw', next: [5], zone: 'astral_ring' },
  { id: 5, x: 912, y: 266, elevation: 0.0, type: 'trap', next: [6], zone: 'astral_ring' },

  // Quadrant 2: East Home (6) -> South Home (12)
  {
    id: 6,
    x: 936,
    y: 340,
    elevation: 0.0,
    type: 'home',
    next: [7],
    homeSeat: 1,
    zone: 'starlight_plaza',
    label: { 'zh-TW': '東區算力主控站', en: 'East Compute Home', ja: '東演算ホーム' },
  },
  { id: 7, x: 912, y: 414, elevation: 0.0, type: 'coins_plus', next: [8], zone: 'astral_ring' },
  {
    id: 8,
    x: 862,
    y: 488,
    elevation: 0.0,
    type: 'duel',
    next: [9, 39], // FORK #2: Outer Ring vs SE Fiber-Optic Ramp -> Core
    zone: 'astral_ring',
    label: { 'zh-TW': '東南光纜分岔', en: 'SE Fiber Fork', ja: '南東光ファイバー分岐' },
  },
  {
    id: 9,
    x: 792,
    y: 546,
    elevation: 0.0,
    type: 'warp',
    next: [10],
    warpTo: 21,
    zone: 'astral_ring',
    label: { 'zh-TW': '量子蟲洞γ', en: 'Quantum Warp γ', ja: '量子ワープγ' },
  },
  { id: 10, x: 702, y: 594, elevation: 0.0, type: 'shop', next: [11], zone: 'astral_ring' },
  { id: 11, x: 602, y: 618, elevation: 0.0, type: 'coins_minus', next: [12], zone: 'astral_ring' },

  // Quadrant 3: South Home (12) -> West Home (18)
  {
    id: 12,
    x: 500,
    y: 624,
    elevation: 0.0,
    type: 'home',
    next: [13],
    homeSeat: 2,
    zone: 'starlight_plaza',
    label: { 'zh-TW': '南極冷卻主控站', en: 'South Cryo Home', ja: '南極冷却ホーム' },
  },
  { id: 13, x: 398, y: 618, elevation: 0.0, type: 'draw', next: [14], zone: 'astral_ring' },
  {
    id: 14,
    x: 298,
    y: 594,
    elevation: 0.0,
    type: 'event',
    next: [15, 40], // FORK #3: Outer Ring vs SW Fiber-Optic Ramp -> Core
    zone: 'astral_ring',
    label: { 'zh-TW': '西南光纜分岔', en: 'SW Fiber Fork', ja: '南西光ファイバー分岐' },
  },
  {
    id: 15,
    x: 208,
    y: 546,
    elevation: 0.0,
    type: 'warp',
    next: [16],
    warpTo: 3,
    zone: 'astral_ring',
    label: { 'zh-TW': '量子蟲洞β', en: 'Quantum Warp β', ja: '量子ワープβ' },
  },
  { id: 16, x: 138, y: 488, elevation: 0.0, type: 'gift', next: [17], zone: 'astral_ring' },
  { id: 17, x: 88, y: 414, elevation: 0.0, type: 'mob', next: [18], zone: 'astral_ring' },

  // Quadrant 4: West Home (18) -> North Home (0)
  {
    id: 18,
    x: 64,
    y: 340,
    elevation: 0.0,
    type: 'home',
    next: [19],
    homeSeat: 3,
    zone: 'starlight_plaza',
    label: { 'zh-TW': '西區量子主控站', en: 'West Quantum Home', ja: '西量子ホーム' },
  },
  { id: 19, x: 88, y: 266, elevation: 0.0, type: 'heal', next: [20], zone: 'astral_ring' },
  {
    id: 20,
    x: 138,
    y: 192,
    elevation: 0.0,
    type: 'duel',
    next: [21, 41], // FORK #4: Outer Ring vs NW Fiber-Optic Ramp -> Core
    zone: 'astral_ring',
    label: { 'zh-TW': '西北光纜分岔', en: 'NW Fiber Fork', ja: '北西光ファイバー分岐' },
  },
  {
    id: 21,
    x: 208,
    y: 134,
    elevation: 0.0,
    type: 'warp',
    next: [22],
    warpTo: 9,
    zone: 'astral_ring',
    label: { 'zh-TW': '量子蟲洞δ', en: 'Quantum Warp δ', ja: '量子ワープδ' },
  },
  { id: 22, x: 298, y: 86, elevation: 0.0, type: 'fortune', next: [23], zone: 'astral_ring' },
  { id: 23, x: 398, y: 62, elevation: 0.0, type: 'coins_minus', next: [0], zone: 'astral_ring' },

  // === 4 CARDINAL EXPRESS OVERPASS EXIT BRIDGES (Core -> Cardinal Homes, IDs 24..29) ===
  {
    id: 24,
    x: 500,
    y: 139,
    elevation: 1.3,
    type: 'coins_plus',
    next: [0],
    zone: 'chaos_bridge',
    label: { 'zh-TW': '北向光纜天橋', en: 'North Overpass', ja: '北光纜ブリッジ' },
  },
  {
    id: 25,
    x: 756,
    y: 340,
    elevation: 1.7,
    type: 'trap',
    next: [26],
    zone: 'chaos_bridge',
    label: { 'zh-TW': '東向高壓光橋', en: 'East High Bridge', ja: '東高圧ブリッジ' },
  },
  {
    id: 26,
    x: 846,
    y: 340,
    elevation: 0.8,
    type: 'heal',
    next: [6],
    zone: 'chaos_bridge',
  },
  {
    id: 27,
    x: 500,
    y: 541,
    elevation: 1.3,
    type: 'coins_plus',
    next: [12],
    zone: 'chaos_bridge',
    label: { 'zh-TW': '南向光纜天橋', en: 'South Overpass', ja: '南光纜ブリッジ' },
  },
  {
    id: 28,
    x: 244,
    y: 340,
    elevation: 1.7,
    type: 'mob',
    next: [29],
    zone: 'chaos_bridge',
    label: { 'zh-TW': '西向高壓光橋', en: 'West High Bridge', ja: '西高圧ブリッジ' },
  },
  {
    id: 29,
    x: 154,
    y: 340,
    elevation: 0.8,
    type: 'draw',
    next: [18],
    zone: 'chaos_bridge',
  },

  // === CENTRAL ELEVATED CRYO-CORE RING (30..37, COUNTER-CLOCKWISE, Tier 2 elevation 2.6) ===
  {
    id: 30,
    x: 500,
    y: 222,
    elevation: 2.6,
    type: 'roulette',
    next: [37, 24], // FORK #5: Stay on Core Ring (CCW) vs North Express Exit to Home N!
    zone: 'starlight_plaza',
    label: { 'zh-TW': '核心北輪盤節點', en: 'Core North Roulette', ja: 'コア北ルーレット' },
  },
  {
    id: 31,
    x: 618,
    y: 256,
    elevation: 2.6,
    type: 'gift',
    next: [30],
    zone: 'inner_sanctum',
    label: { 'zh-TW': '核心東北補給艙', en: 'Core NE Gift Pod', ja: 'コア北東ギフトポッド' },
  },
  {
    id: 32,
    x: 665,
    y: 340,
    elevation: 2.6,
    type: 'duel',
    next: [31, 25], // FORK #6: Stay on Core Ring (CCW) vs East Express Exit to Home E!
    zone: 'starlight_plaza',
    label: { 'zh-TW': '核心東決鬥平台', en: 'Core East Duel Pad', ja: 'コア東デュエル台' },
  },
  {
    id: 33,
    x: 618,
    y: 424,
    elevation: 2.6,
    type: 'shop',
    next: [32],
    zone: 'inner_sanctum',
    label: { 'zh-TW': '量子核心黑市', en: 'Quantum Core Shop', ja: '量子コアショップ' },
  },
  {
    id: 34,
    x: 500,
    y: 458,
    elevation: 2.6,
    type: 'roulette',
    next: [33, 27], // FORK #7: Stay on Core Ring (CCW) vs South Express Exit to Home S!
    zone: 'starlight_plaza',
    label: { 'zh-TW': '核心南輪盤節點', en: 'Core South Roulette', ja: 'コア南ルーレット' },
  },
  {
    id: 35,
    x: 382,
    y: 424,
    elevation: 2.6,
    type: 'fortune',
    next: [34],
    zone: 'inner_sanctum',
    label: { 'zh-TW': '量子占卜演算台', en: 'Quantum Oracle Deck', ja: '量子占いデッキ' },
  },
  {
    id: 36,
    x: 335,
    y: 340,
    elevation: 2.6,
    type: 'duel',
    next: [35, 28], // FORK #8: Stay on Core Ring (CCW) vs West Express Exit to Home W!
    zone: 'starlight_plaza',
    label: { 'zh-TW': '核心西決鬥平台', en: 'Core West Duel Pad', ja: 'コア西デュエル台' },
  },
  {
    id: 37,
    x: 382,
    y: 256,
    elevation: 2.6,
    type: 'coins_plus',
    next: [36],
    zone: 'inner_sanctum',
    label: { 'zh-TW': '量子超導金庫', en: 'Cryo Vault Node', ja: '超電導金庫ノード' },
  },

  // === 4 DIAGONAL FIBER-OPTIC ASCENT RAMPS (Outer Ring Forks -> Elevated Core, IDs 38..41) ===
  {
    id: 38,
    x: 660,
    y: 171,
    elevation: 1.3,
    type: 'mob',
    next: [31],
    zone: 'inner_sanctum',
    label: { 'zh-TW': '東北躍升光道', en: 'NE Ascent Fiber', ja: '北東上昇ファイバー' },
  },
  {
    id: 39,
    x: 740,
    y: 456,
    elevation: 1.3,
    type: 'coins_plus',
    next: [33],
    zone: 'inner_sanctum',
    label: { 'zh-TW': '東南躍升光道', en: 'SE Ascent Fiber', ja: '南東上昇ファイバー' },
  },
  {
    id: 40,
    x: 340,
    y: 509,
    elevation: 1.3,
    type: 'trap',
    next: [35],
    zone: 'inner_sanctum',
    label: { 'zh-TW': '西南躍升光道', en: 'SW Ascent Fiber', ja: '南西上昇ファイバー' },
  },
  {
    id: 41,
    x: 260,
    y: 224,
    elevation: 1.3,
    type: 'event',
    next: [37],
    zone: 'inner_sanctum',
    label: { 'zh-TW': '西北躍升光道', en: 'NW Ascent Fiber', ja: '北西上昇ファイバー' },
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

const STARLIGHT_BOARD_DEF: BoardDefinition = {
  mapId: 'starlight-temple',
  tiles: BOARD_TILES,
  tileMap: BOARD_TILE_MAP,
  homeTileIds: HOME_TILE_IDS,
  bossSpawnTileIds: BOSS_SPAWN_TILE_IDS,
};

const QUANTUM_LAB_TILE_MAP: Map<number, TileNode> = new Map(
  QUANTUM_LAB_BOARD_TILES.map((tile) => [tile.id, tile])
);

const QUANTUM_LAB_HOME_TILE_IDS: number[] = QUANTUM_LAB_BOARD_TILES.filter(
  (t) => t.type === 'home'
)
  .sort((a, b) => (a.homeSeat ?? 0) - (b.homeSeat ?? 0))
  .map((t) => t.id);

const QUANTUM_LAB_BOARD_DEF: BoardDefinition = {
  mapId: 'quantum-lab',
  tiles: QUANTUM_LAB_BOARD_TILES,
  tileMap: QUANTUM_LAB_TILE_MAP,
  homeTileIds: QUANTUM_LAB_HOME_TILE_IDS,
  bossSpawnTileIds: [32, 36],
};

export function getBoardForMap(mapId?: MapId): BoardDefinition {
  return mapId === 'quantum-lab' ? QUANTUM_LAB_BOARD_DEF : STARLIGHT_BOARD_DEF;
}

export function getTileById(tileId: number, mapId?: MapId): TileNode {
  const found = getBoardForMap(mapId).tileMap.get(tileId);
  if (!found) {
    throw new Error(`Invalid tile ID: ${tileId} for map ${mapId ?? 'starlight-temple'}`);
  }
  return found;
}

/**
 * BFS shortest directed path distance (in steps) from `fromId` to `toId`.
 * Returns Infinity if unreachable.
 */
export function findShortestPathDistance(
  fromId: number,
  toId: number,
  mapId?: MapId
): number {
  if (fromId === toId) return 0;
  const tileMap = getBoardForMap(mapId).tileMap;
  const visited = new Set<number>([fromId]);
  const queue: [number, number][] = [[fromId, 0]];
  let head = 0;

  while (head < queue.length) {
    const [cur, dist] = queue[head++];
    const node = tileMap.get(cur);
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
export function findNextStepToward(
  fromId: number,
  toId: number,
  mapId?: MapId
): number {
  const start = getTileById(fromId, mapId);
  if (fromId === toId || start.next.length === 0) return fromId;
  if (start.next.length === 1) return start.next[0];

  let bestNext = start.next[0];
  let bestDist = Number.POSITIVE_INFINITY;
  for (const candidate of start.next) {
    const d = findShortestPathDistance(candidate, toId, mapId);
    if (d < bestDist) {
      bestDist = d;
      bestNext = candidate;
    }
  }
  return bestNext;
}
