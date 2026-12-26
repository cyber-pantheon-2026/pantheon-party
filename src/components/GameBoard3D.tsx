import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getBoardForMap } from '../../shared/data/board';
import type { GameState, Locale, TileType } from '../../shared/types';
import { UI_STRINGS } from '../i18n/translations';
import {
  BoardScene3D,
  type ForkScreenPosition,
  type GraphicsQuality,
  type ScenePerfMetrics,
} from '../three/BoardScene3D';

export interface GameBoard3DProps {
  state: GameState;
  locale: Locale;
  humanPlayerId: string;
  quality: GraphicsQuality;
  speed: 1 | 2;
  recenterSeq: number;
  v2ArtRevision?: number;
  onChooseBranch: (nextTileId: number) => void;
  onRegisterCameraApi?: (
    api: {
      recenter: () => void;
      pan: (dx: number, dz: number) => void;
      zoom: (delta: number) => void;
      focusCloseUp?: (seatIndex?: number) => void;
      previewExpression?: (
        seatIndex: number,
        expr: 'normal' | 'angry' | 'defeated' | 'happy'
      ) => void;
      getPerfMetrics?: () => ScenePerfMetrics;
    } | null
  ) => void;
}

const FALLBACK_TILE_NAMES: Record<Locale, Partial<Record<TileType, string>>> = {
  'zh-TW': {
    roulette: '命運輪盤',
    fortune: '占卜塔羅',
    gift: '派對禮物',
  },
  en: {
    roulette: 'Fortune Wheel',
    fortune: 'Tarot Oracle',
    gift: 'Gift Box',
  },
  ja: {
    roulette: '運命ルーレット',
    fortune: 'タロット占い',
    gift: 'ギフト箱',
  },
};

function getTileLabel(type: TileType, locale: Locale): string {
  const map = UI_STRINGS[locale]?.tileNames as
    | Partial<Record<TileType, string>>
    | undefined;
  return (
    map?.[type] ??
    FALLBACK_TILE_NAMES[locale]?.[type] ??
    FALLBACK_TILE_NAMES.en[type] ??
    type
  );
}

export function GameBoard3D({
  state,
  locale,
  humanPlayerId,
  quality,
  speed,
  recenterSeq,
  v2ArtRevision = 0,
  onChooseBranch,
  onRegisterCameraApi,
}: GameBoard3DProps): React.JSX.Element {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<BoardScene3D | null>(null);
  const onChooseBranchRef = useRef(onChooseBranch);
  const onRegisterCameraApiRef = useRef(onRegisterCameraApi);
  const badgeRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const prevRecenterSeqRef = useRef(recenterSeq);
  const [webglError, setWebglError] = useState<string | null>(null);

  onChooseBranchRef.current = onChooseBranch;
  onRegisterCameraApiRef.current = onRegisterCameraApi;

  const t = UI_STRINGS[locale];

  const isHumanBranching =
    state.phase === 'choose_branch' &&
    state.pendingBranch !== null &&
    state.pendingBranch.playerId === humanPlayerId;

  const branchOptions = useMemo(() => {
    if (!isHumanBranching || !state.pendingBranch) return [];
    return state.pendingBranch.options;
  }, [isHumanBranching, state.pendingBranch]);

  // Mount & dispose Three.js 3D scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const handleForkProjections = (positions: ForkScreenPosition[]) => {
      for (const p of positions) {
        const el = badgeRefs.current.get(p.tileId);
        if (!el) continue;
        if (!p.visible) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
        } else {
          el.style.opacity = '1';
          el.style.pointerEvents = 'auto';
          el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0) translate(-50%, -115%)`;
        }
      }
    };

    try {
      const scene3d = new BoardScene3D(
        container,
        {
          onChooseBranch: (tileId) => onChooseBranchRef.current(tileId),
          onForkProjections: handleForkProjections,
        },
        quality,
        state.mapId
      );
      sceneRef.current = scene3d;
      setWebglError(null);
      onRegisterCameraApiRef.current?.(scene3d.getCameraApi());
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setWebglError(msg);
      onRegisterCameraApiRef.current?.(null);
    }

    return () => {
      onRegisterCameraApiRef.current?.(null);
      if (sceneRef.current) {
        sceneRef.current.dispose();
        sceneRef.current = null;
      }
    };
    // Rebuild 3D world cleanly if mapId changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.mapId]);

  // Sync game state, speed, and v2 art revision
  useEffect(() => {
    sceneRef.current?.syncState(state, humanPlayerId, speed, v2ArtRevision);
  }, [state, humanPlayerId, speed, v2ArtRevision]);

  // Sync post-processing quality mode
  useEffect(() => {
    sceneRef.current?.setQuality(quality);
  }, [quality]);

  // Trigger smooth camera recenter when recenterSeq increments
  useEffect(() => {
    if (recenterSeq !== prevRecenterSeqRef.current) {
      prevRecenterSeqRef.current = recenterSeq;
      sceneRef.current?.recenter();
    }
  }, [recenterSeq]);

  return (
    <div
      className="board-3d-root"
      data-testid="game-board"
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        userSelect: 'none',
        touchAction: 'none',
        background:
          'radial-gradient(circle at 50% 45%, #2f1d5e 0%, #191038 75%)',
      }}
    >
      {/* WebGL Canvas Mount */}
      <div
        ref={mountRef}
        data-testid="game-board-3d-mount"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          touchAction: 'none',
        }}
      />

      {/* Graceful WebGL fallback if graphics context unavailable */}
      {webglError && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#f5d0fe',
            padding: '24px',
            textAlign: 'center',
            background: 'rgba(25, 16, 56, 0.9)',
          }}
        >
          <div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800 }}>
              3D Stage Unavailable
            </div>
            <div style={{ fontSize: '0.85rem', opacity: 0.8, marginTop: 6 }}>
              {webglError}
            </div>
          </div>
        </div>
      )}

      {/* Interactive Fork Hint Banner */}
      {isHumanBranching && (
        <div
          className="branch-hint-banner"
          data-testid="branch-hint"
          style={{
            position: 'absolute',
            top: 66,
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 25,
            pointerEvents: 'none',
            padding: '8px 18px',
            borderRadius: 999,
            background:
              'linear-gradient(135deg, rgba(14, 165, 233, 0.92), rgba(124, 58, 237, 0.92))',
            border: '2px solid #fef08a',
            boxShadow: '0 6px 24px rgba(56, 189, 248, 0.45)',
            color: '#ffffff',
            fontWeight: 900,
            fontSize: '0.92rem',
            letterSpacing: '0.02em',
            whiteSpace: 'nowrap',
          }}
        >
          🔀 {t.chooseBranchHint}
        </div>
      )}

      {/* Projected Floating Clickable Arrow Badges over 3D Fork Tiles */}
      {isHumanBranching && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            pointerEvents: 'none',
            zIndex: 24,
            overflow: 'hidden',
          }}
        >
          {branchOptions.map((tileId) => {
            const tile = getBoardForMap(state.mapId).tileMap.get(tileId);
            const label = tile ? getTileLabel(tile.type, locale) : `#${tileId}`;
            return (
              <button
                key={tileId}
                ref={(el) => {
                  if (el) badgeRefs.current.set(tileId, el);
                  else badgeRefs.current.delete(tileId);
                }}
                type="button"
                data-testid={`branch-tile-${tileId}`}
                onClick={() => onChooseBranch(tileId)}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  opacity: 0,
                  pointerEvents: 'auto',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 2,
                  padding: '6px 12px',
                  borderRadius: 14,
                  border: '2.5px solid #fef08a',
                  background:
                    'linear-gradient(180deg, rgba(14, 165, 233, 0.96), rgba(37, 99, 235, 0.96))',
                  color: '#ffffff',
                  fontWeight: 900,
                  fontSize: '0.82rem',
                  lineHeight: 1.1,
                  boxShadow:
                    '0 6px 18px rgba(14, 165, 233, 0.65), 0 0 0 3px rgba(254, 240, 138, 0.28)',
                  transition: 'filter 120ms ease',
                  willChange: 'transform',
                }}
              >
                <span style={{ whiteSpace: 'nowrap' }}>{label}</span>
                <span
                  style={{
                    fontSize: '1rem',
                    lineHeight: 1,
                    color: '#fef08a',
                  }}
                >
                  ▼
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
