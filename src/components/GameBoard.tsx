import React, { useMemo } from 'react';
import { BOARD_TILES, BOARD_TILE_MAP, getCharacterDef } from '../../shared/index';
import type { GameState, Locale, TileNode, TileType } from '../../shared/types';
import { UI_STRINGS, pickText } from '../i18n/translations';

interface GameBoardProps {
  state: GameState;
  locale: Locale;
  humanPlayerId: string;
  speed: 1 | 2;
  onChooseBranch: (nextTileId: number) => void;
}

const TILE_VISUALS: Record<
  TileType,
  { icon: string; fill: string; stroke: string; glow: string }
> = {
  home: { icon: '★', fill: '#5b3a10', stroke: '#fde047', glow: 'rgba(253, 224, 71, 0.72)' },
  coins_plus: { icon: '🪙', fill: '#47360d', stroke: '#fbbf24', glow: 'rgba(251, 191, 36, 0.5)' },
  coins_minus: { icon: '💸', fill: '#4a1b2b', stroke: '#fb7185', glow: 'rgba(251, 113, 133, 0.45)' },
  draw: { icon: '🃏', fill: '#173859', stroke: '#38bdf8', glow: 'rgba(56, 189, 248, 0.55)' },
  event: { icon: '❔', fill: '#3b1d66', stroke: '#c084fc', glow: 'rgba(192, 132, 252, 0.55)' },
  warp: { icon: '🌀', fill: '#13424c', stroke: '#2dd4bf', glow: 'rgba(45, 212, 191, 0.6)' },
  trap: { icon: '💣', fill: '#4f1e15', stroke: '#fb923c', glow: 'rgba(251, 146, 60, 0.5)' },
  mob: { icon: '👾', fill: '#4c1438', stroke: '#f472b6', glow: 'rgba(244, 114, 182, 0.55)' },
  duel: { icon: '⚔️', fill: '#541323', stroke: '#ff4d6d', glow: 'rgba(255, 77, 109, 0.6)' },
  heal: { icon: '💚', fill: '#114432', stroke: '#34d399', glow: 'rgba(52, 211, 153, 0.55)' },
  shop: { icon: '🛍️', fill: '#2a225e', stroke: '#f9a8d4', glow: 'rgba(249, 168, 212, 0.55)' },
};

const STACK_OFFSETS: Array<[number, number]> = [
  [-1.6, -1.6],
  [1.6, -1.6],
  [-1.6, 1.5],
  [1.6, 1.5],
];

function computeCurvePath(from: TileNode, to: TileNode): {
  d: string;
  midX: number;
  midY: number;
  angleDeg: number;
} {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy) || 1;
  // Subtle outward bow for jewel-like curved tabletop paths
  const nx = -dy / dist;
  const ny = dx / dist;
  const bow = Math.min(18, dist * 0.12);
  const cx = (from.x + to.x) / 2 + nx * bow;
  const cy = (from.y + to.y) / 2 + ny * bow;
  const midX = 0.25 * from.x + 0.5 * cx + 0.25 * to.x;
  const midY = 0.25 * from.y + 0.5 * cy + 0.25 * to.y;
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  return {
    d: `M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`,
    midX,
    midY,
    angleDeg,
  };
}

export const GameBoard: React.FC<GameBoardProps> = ({
  state,
  locale,
  humanPlayerId,
  speed,
  onChooseBranch,
}) => {
  const t = UI_STRINGS[locale];
  const activePlayer = state.players[state.activePlayerIndex];

  const isHumanBranching =
    state.phase === 'choose_branch' &&
    state.pendingBranch !== null &&
    state.pendingBranch.playerId === humanPlayerId;

  const branchOptionSet = useMemo(() => {
    if (!isHumanBranching || !state.pendingBranch) return new Set<number>();
    return new Set(state.pendingBranch.options);
  }, [isHumanBranching, state.pendingBranch]);

  // Identify current leader (highest level, then coins)
  const leaderId = useMemo(() => {
    const sorted = [...state.players].sort((a, b) => {
      if (b.level !== a.level) return b.level - a.level;
      return b.coins - a.coins;
    });
    return sorted[0]?.id ?? '';
  }, [state.players]);

  // Group players on same tile for gentle stack offset
  const playersByTile = useMemo(() => {
    const map = new Map<number, string[]>();
    for (const p of state.players) {
      const arr = map.get(p.tileId) ?? [];
      arr.push(p.id);
      map.set(p.tileId, arr);
    }
    return map;
  }, [state.players]);

  // Build warp pair labels (A, B, ...)
  const warpLabels = useMemo(() => {
    const map = new Map<number, string>();
    let idx = 0;
    for (const tile of BOARD_TILES) {
      if (tile.type === 'warp' && !map.has(tile.id)) {
        const letter = String.fromCharCode(65 + idx);
        idx += 1;
        map.set(tile.id, letter);
        if (tile.warpTo !== undefined) {
          map.set(tile.warpTo, letter);
        }
      }
    }
    return map;
  }, []);

  // Precompute directed edges
  const edges = useMemo(() => {
    const list: Array<{
      key: string;
      from: TileNode;
      to: TileNode;
      d: string;
      midX: number;
      midY: number;
      angleDeg: number;
    }> = [];
    for (const tile of BOARD_TILES) {
      for (const nextId of tile.next) {
        const nextTile = BOARD_TILE_MAP.get(nextId);
        if (!nextTile) continue;
        const curve = computeCurvePath(tile, nextTile);
        list.push({
          key: `${tile.id}-${nextId}`,
          from: tile,
          to: nextTile,
          ...curve,
        });
      }
    }
    return list;
  }, []);

  // Boss hunting line
  const bossEntity = state.mobs.find((m) => m.isBoss);
  const bossTargetPlayer = bossEntity?.targetPlayerId
    ? state.players.find((p) => p.id === bossEntity.targetPlayerId && !p.isKo)
    : undefined;
  const bossTile = bossEntity ? BOARD_TILE_MAP.get(bossEntity.tileId) : undefined;
  const bossTargetTile = bossTargetPlayer
    ? BOARD_TILE_MAP.get(bossTargetPlayer.tileId)
    : undefined;

  return (
    <div className="board-viewport" data-testid="game-board">
      {isHumanBranching && (
        <div className="branch-hint-banner" data-testid="branch-hint">
          🔀 {t.chooseBranchHint}
        </div>
      )}

      <div className="board-tilt-plane">
        {/* Background Starlight Plaza Illustration */}
        <div className="board-bg-frame">
          <img
            className="board-bg-img"
            src="./assets/board_starlight_plaza.webp"
            alt=""
            draggable={false}
          />
          <div className="board-bg-vignette" />
        </div>

        {/* SVG Graph Layer: Paths, Chevrons, Tiles, Branch Arrows, Boss Reticle */}
        <svg
          className="board-svg-layer"
          viewBox="0 0 1000 680"
          preserveAspectRatio="none"
        >
          <defs>
            <filter id="pp-glow" x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="3.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <linearGradient id="pathGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#f6d379" stopOpacity="0.65" />
              <stop offset="50%" stopColor="#b89cff" stopOpacity="0.72" />
              <stop offset="100%" stopColor="#66e8ff" stopOpacity="0.65" />
            </linearGradient>
          </defs>

          {/* Connecting Glowing Paths */}
          {edges.map((edge) => {
            const isHighlightedBranch =
              isHumanBranching &&
              state.pendingBranch?.fromTileId === edge.from.id &&
              branchOptionSet.has(edge.to.id);

            return (
              <g key={edge.key}>
                <path
                  d={edge.d}
                  fill="none"
                  stroke={isHighlightedBranch ? '#ffeaa7' : 'rgba(13, 10, 34, 0.85)'}
                  strokeWidth={isHighlightedBranch ? 12 : 9}
                  strokeLinecap="round"
                  opacity={isHighlightedBranch ? 0.55 : 0.75}
                />
                <path
                  d={edge.d}
                  fill="none"
                  stroke={isHighlightedBranch ? '#ffeaa7' : 'url(#pathGrad)'}
                  strokeWidth={isHighlightedBranch ? 5 : 3.2}
                  strokeLinecap="round"
                  strokeDasharray={isHighlightedBranch ? '10 6' : undefined}
                  filter={isHighlightedBranch ? 'url(#pp-glow)' : undefined}
                />
                {/* Directional Chevron */}
                <g
                  transform={`translate(${edge.midX}, ${edge.midY}) rotate(${edge.angleDeg})`}
                  className={isHighlightedBranch ? 'interactive-branch' : undefined}
                  onClick={
                    isHighlightedBranch
                      ? () => onChooseBranch(edge.to.id)
                      : undefined
                  }
                >
                  {isHighlightedBranch ? (
                    <polygon
                      points="-11,-10 13,0 -11,10 -5,0"
                      fill="#ffeaa7"
                      stroke="#1c1233"
                      strokeWidth="2"
                      filter="url(#pp-glow)"
                    />
                  ) : (
                    <polyline
                      points="-4,-4 4,0 -4,4"
                      fill="none"
                      stroke="#ffeaa7"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity="0.72"
                    />
                  )}
                </g>
              </g>
            );
          })}

          {/* Boss Hunting Target Line */}
          {bossTile && bossTargetTile && bossTile.id !== bossTargetTile.id && (
            <g>
              <line
                x1={bossTile.x}
                y1={bossTile.y}
                x2={bossTargetTile.x}
                y2={bossTargetTile.y}
                stroke="#ff4d6d"
                strokeWidth="3"
                strokeDasharray="8 6"
                opacity="0.85"
                filter="url(#pp-glow)"
              />
              <circle
                cx={bossTargetTile.x}
                cy={bossTargetTile.y}
                r="31"
                fill="none"
                stroke="#ff4d6d"
                strokeWidth="2.5"
                strokeDasharray="6 4"
              />
            </g>
          )}

          {/* 38 Tile Pads */}
          {BOARD_TILES.map((tile) => {
            const vis = TILE_VISUALS[tile.type];
            const isHome = tile.type === 'home';
            const isBranchOption = branchOptionSet.has(tile.id);
            const isLastPath = state.lastMovePath.includes(tile.id);
            const trapOnTile = state.traps.find((tr) => tr.tileId === tile.id);
            const warpPair = warpLabels.get(tile.id);
            const r = isHome ? 25 : 20;

            return (
              <g key={tile.id} transform={`translate(${tile.x}, ${tile.y})`}>
                {/* Drop shadow base */}
                <ellipse cx="0" cy="7" rx={r + 2} ry={r * 0.72} fill="rgba(5, 3, 18, 0.75)" />

                {/* Outer glowing ring when branch option or home */}
                {(isBranchOption || isHome) && (
                  <circle
                    r={r + 5}
                    fill="none"
                    stroke={isBranchOption ? '#ffeaa7' : vis.stroke}
                    strokeWidth={isBranchOption ? 3.2 : 2}
                    opacity={isBranchOption ? 0.95 : 0.65}
                    filter="url(#pp-glow)"
                  />
                )}

                {/* Main tile pad */}
                <circle
                  r={r}
                  fill={vis.fill}
                  stroke={isBranchOption ? '#fff7cc' : isLastPath ? '#ffeaa7' : vis.stroke}
                  strokeWidth={isHome || isBranchOption ? 3.2 : 2.4}
                />

                {/* Inner bevel highlight */}
                <circle
                  r={r - 4}
                  fill="none"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="1"
                />

                {/* Center Tile Icon */}
                <text
                  x="0"
                  y={isHome ? 6 : 5}
                  textAnchor="middle"
                  fontSize={isHome ? 20 : 16}
                  fill="#ffffff"
                >
                  {vis.icon}
                </text>

                {/* Home seat tag or Warp pair badge */}
                {isHome && tile.homeSeat !== undefined && (
                  <g transform="translate(0, -25)">
                    <rect
                      x="-18"
                      y="-9"
                      width="36"
                      height="15"
                      rx="7"
                      fill="#1b1236"
                      stroke="#fde047"
                      strokeWidth="1.2"
                    />
                    <text
                      x="0"
                      y="2"
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="900"
                      fill="#fde047"
                    >
                      HOME
                    </text>
                  </g>
                )}

                {warpPair && (
                  <g transform="translate(17, -15)">
                    <circle r="9" fill="#0f2f38" stroke="#2dd4bf" strokeWidth="1.5" />
                    <text
                      x="0"
                      y="3.5"
                      textAnchor="middle"
                      fontSize="9.5"
                      fontWeight="900"
                      fill="#5eead4"
                    >
                      {warpPair}
                    </text>
                  </g>
                )}

                {/* Player-placed trap marker */}
                {trapOnTile && (
                  <g transform="translate(-17, -15)">
                    <circle
                      r="10"
                      fill={trapOnTile.kind === 'bomb' ? '#991b1b' : '#92400e'}
                      stroke="#fde047"
                      strokeWidth="1.5"
                    />
                    <text x="0" y="3.5" textAnchor="middle" fontSize="10">
                      {trapOnTile.kind === 'bomb' ? '💥' : '💰'}
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {/* HTML Overlay Layer: Interactive Tile Hitboxes, Mobs, Boss, Acrylic Character Pieces */}
        <div className="board-entities-layer">
          {/* Interactive Branch Option Buttons & Tile Hover Titles */}
          {BOARD_TILES.map((tile) => {
            const isBranchOption = branchOptionSet.has(tile.id);
            const leftPct = (tile.x / 1000) * 100;
            const topPct = (tile.y / 680) * 100;
            const tileTitle = `${t.tileNames[tile.type]} (#${tile.id})`;
            return (
              <button
                key={`hit-${tile.id}`}
                type="button"
                className={`board-tile-hitbox ${isBranchOption ? 'branch-option' : ''}`}
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                title={tileTitle}
                onClick={isBranchOption ? () => onChooseBranch(tile.id) : undefined}
                disabled={!isBranchOption}
                data-testid={isBranchOption ? `branch-tile-${tile.id}` : `tile-${tile.id}`}
                aria-label={tileTitle}
              />
            );
          })}

          {/* Wandering Mobs & Boss Jensen */}
          {state.mobs.map((mob) => {
            const tile = BOARD_TILE_MAP.get(mob.tileId);
            if (!tile) return null;
            const leftPct = (tile.x / 1000) * 100 + (mob.isBoss ? 0 : 2.1);
            const topPct = (tile.y / 680) * 100 - (mob.isBoss ? 1.5 : 2.2);
            const mobImg = mob.isBoss
              ? './assets/boss_jensen_token.webp'
              : mob.sprite || './sprites/giant_cockroach.webp';

            return (
              <div
                key={mob.id}
                className={`board-mob ${mob.isBoss ? 'is-boss' : ''}`}
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                data-testid={mob.isBoss ? 'board-boss-jensen' : `board-mob-${mob.id}`}
              >
                {mob.isBoss && <div className="board-mob-aura" />}
                <span className="board-mob-badge">
                  {mob.isBoss ? `👑 BOSS ${mob.hp}HP` : `${mob.hp}HP`}
                </span>
                <img
                  className="board-mob-img"
                  src={mobImg}
                  alt={pickText(mob.name, locale)}
                  draggable={false}
                />
              </div>
            );
          })}

          {/* 4 Character Acrylic Standee Pieces */}
          {state.players.map((player) => {
            const tile = BOARD_TILE_MAP.get(player.tileId);
            if (!tile) return null;
            const def = getCharacterDef(player.characterId);
            const group = playersByTile.get(player.tileId) ?? [player.id];
            const stackIdx = group.indexOf(player.id);
            const [ox, oy] =
              group.length > 1
                ? STACK_OFFSETS[stackIdx % STACK_OFFSETS.length]
                : [0, 0];

            const leftPct = (tile.x / 1000) * 100 + ox;
            const topPct = (tile.y / 680) * 100 + oy;
            const isActive = activePlayer?.id === player.id;
            const isLeader = leaderId === player.id && (player.level > 0 || player.coins > 10);

            return (
              <div
                key={player.id}
                className={`board-piece ${isActive ? 'active' : ''} ${player.isKo ? 'ko' : ''} ${speed === 2 ? 'fast' : ''}`}
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                data-testid={`board-piece-${player.characterId}`}
              >
                <div className="board-piece-inner">
                  {isActive && <div className="board-piece-spotlight" />}
                  {isLeader && <span className="board-piece-crown">👑</span>}
                  {player.isKo && <span className="board-piece-ko-tag">KO</span>}
                  <div
                    className="board-piece-ring"
                    style={{ borderColor: def.accentColor, color: def.accentColor }}
                  />
                  <img
                    className="board-piece-img"
                    src={`./assets/piece_${player.characterId}.webp`}
                    alt={pickText(def.name, locale)}
                    draggable={false}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
