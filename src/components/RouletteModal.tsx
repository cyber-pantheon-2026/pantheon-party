import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ROULETTE_SLICES, getCharacterDef } from '../../shared/index';
import type { GameState, Locale, RouletteSliceDef } from '../../shared/types';
import { UI_STRINGS, fmt, pickText } from '../i18n/translations';
import { partyAudio } from '../systems/audio';

interface RouletteModalProps {
  state: GameState;
  humanPlayerId: string;
  locale: Locale;
  speed: 1 | 2;
  onSpin: () => void;
  onAcknowledge: () => void;
}

const WHEEL_SIZE = 420;
const CX = WHEEL_SIZE / 2;
const CY = WHEEL_SIZE / 2;
const RADIUS = 178;

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function wedgePath(index: number, total: number): string {
  const sliceDeg = 360 / total;
  const startDeg = index * sliceDeg;
  const endDeg = startDeg + sliceDeg;
  const p1 = polarToCartesian(CX, CY, RADIUS, startDeg);
  const p2 = polarToCartesian(CX, CY, RADIUS, endDeg);
  const largeArc = sliceDeg > 180 ? 1 : 0;
  return `M ${CX} ${CY} L ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${RADIUS} ${RADIUS} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)} Z`;
}

export const RouletteModal: React.FC<RouletteModalProps> = ({
  state,
  humanPlayerId,
  locale,
  speed,
  onSpin,
  onAcknowledge,
}) => {
  const pending = state.pendingRoulette;
  const wheelGroupRef = useRef<SVGGElement | null>(null);
  const pointerRef = useRef<HTMLDivElement | null>(null);
  const [spinComplete, setSpinComplete] = useState(false);
  const lastWedgeRef = useRef<number>(-1);
  const prevOutcomeKeyRef = useRef<string>('');

  const slices: RouletteSliceDef[] = ROULETTE_SLICES;
  const sliceCount = Math.max(1, slices.length);
  const sliceDeg = 360 / sliceCount;

  // Reset wheel when a fresh roulette modal opens
  useEffect(() => {
    if (!pending) return;
    if (!pending.spun) {
      setSpinComplete(false);
      prevOutcomeKeyRef.current = '';
      if (wheelGroupRef.current) {
        gsap.set(wheelGroupRef.current, { rotation: 0, svgOrigin: `${CX} ${CY}` });
      }
    }
  }, [pending?.playerId, pending?.tileId, pending?.spun]);

  // Animate GSAP wheel spin accurately onto pending.outcomeIndex
  useEffect(() => {
    if (!pending || !pending.spun || pending.outcomeIndex === null) return undefined;
    const outcomeKey = `${pending.playerId}-${pending.tileId}-${pending.outcomeIndex}-${state.actionSeq}`;
    if (prevOutcomeKeyRef.current === outcomeKey) return undefined;
    prevOutcomeKeyRef.current = outcomeKey;

    setSpinComplete(false);
    const idx = ((pending.outcomeIndex % sliceCount) + sliceCount) % sliceCount;
    const centerOfWedge = idx * sliceDeg + sliceDeg / 2;
    const fullSpins = 5;
    const targetRotation = fullSpins * 360 + (360 - centerOfWedge);
    const spinDuration = speed === 2 ? 1.35 : 2.85;

    const animState = { deg: 0 };
    lastWedgeRef.current = -1;

    const tween = gsap.to(animState, {
      deg: targetRotation,
      duration: spinDuration,
      ease: 'power4.out',
      onUpdate: () => {
        if (wheelGroupRef.current) {
          wheelGroupRef.current.setAttribute(
            'transform',
            `rotate(${animState.deg.toFixed(2)} ${CX} ${CY})`,
          );
        }
        const passedWedge = Math.floor(animState.deg / sliceDeg);
        if (passedWedge !== lastWedgeRef.current) {
          lastWedgeRef.current = passedWedge;
          partyAudio.playSfx('roulette_tick');
          if (pointerRef.current) {
            gsap.fromTo(
              pointerRef.current,
              { rotate: -22 },
              { rotate: 0, duration: 0.14, ease: 'elastic.out(1.2, 0.4)' },
            );
          }
        }
      },
      onComplete: () => {
        setSpinComplete(true);
        partyAudio.playSfx('roulette_win');
      },
    });

    return () => {
      tween.kill();
    };
  }, [pending, sliceCount, sliceDeg, speed, state.actionSeq]);

  // Auto-advance Roulette result overlay smoothly after spin completes (no forced Skip click!)
  useEffect(() => {
    if (!pending || !spinComplete || pending.playerId !== humanPlayerId) return undefined;
    const delay = speed === 2 ? 1200 : 2100;
    const timer = window.setTimeout(() => {
      onAcknowledge();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [pending, spinComplete, humanPlayerId, speed, onAcknowledge]);

  if (state.phase !== 'roulette' || !pending) return null;

  const t = UI_STRINGS[locale];
  const actor = state.players.find((p) => p.id === pending.playerId);
  const actorDef = actor ? getCharacterDef(actor.characterId) : null;
  const actorName = actorDef ? pickText(actorDef.name, locale) : '';
  const isHuman = pending.playerId === humanPlayerId;

  const landedSlice =
    pending.outcomeIndex !== null && slices[pending.outcomeIndex]
      ? slices[pending.outcomeIndex]
      : null;

  // 20 decorative carnival bulbs around rim
  const rimBulbs = Array.from({ length: 20 }, (_, i) => {
    const pos = polarToCartesian(CX, CY, RADIUS + 16, i * 18);
    return { ...pos, even: i % 2 === 0, idx: i };
  });

  return (
    <div className="modal-backdrop pop-modal-backdrop" data-testid="roulette-modal">
      <div className="roulette-modal-card">
        <div className="roulette-header">
          <div className="roulette-title-badge">🎡 {t.rouletteTitle}</div>
          <div className="roulette-subtitle">
            {actorName ? `【${actorName}】 ` : ''}
            {t.rouletteSub}
          </div>
        </div>

        {/* Carnival Wheel Stage */}
        <div className="roulette-stage">
          {/* Top Gold Pointer Peg */}
          <div ref={pointerRef} className="roulette-pointer" aria-hidden="true">
            <svg viewBox="0 0 46 56" width="46" height="56">
              <path
                d="M23 52 L5 14 C3 8 8 3 14 3 L32 3 C38 3 43 8 41 14 Z"
                fill="#fde047"
                stroke="#121024"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <circle cx="23" cy="15" r="5.5" fill="#ff2e88" stroke="#121024" strokeWidth="2.5" />
            </svg>
          </div>

          <svg
            className="roulette-wheel-svg"
            viewBox={`0 0 ${WHEEL_SIZE} ${WHEEL_SIZE}`}
            role="img"
            aria-label={t.rouletteTitle}
          >
            {/* Outer Marquee Ring */}
            <circle
              cx={CX}
              cy={CY}
              r={RADIUS + 26}
              fill="#1b1438"
              stroke="#121024"
              strokeWidth="6"
            />
            <circle
              cx={CX}
              cy={CY}
              r={RADIUS + 22}
              fill="none"
              stroke="#fde047"
              strokeWidth="3.5"
            />

            {/* Blinking Marquee Bulbs */}
            {rimBulbs.map((b) => (
              <circle
                key={b.idx}
                cx={b.x}
                cy={b.y}
                r={5.2}
                className={`roulette-bulb ${b.even ? 'a' : 'b'}`}
              />
            ))}

            {/* Rotating Wedges Group */}
            <g ref={wheelGroupRef}>
              {slices.map((slice, idx) => {
                const midAngle = idx * sliceDeg + sliceDeg / 2;
                const iconPos = polarToCartesian(CX, CY, RADIUS * 0.72, midAngle);
                const labelPos = polarToCartesian(CX, CY, RADIUS * 0.45, midAngle);
                const isWinner =
                  spinComplete && pending.outcomeIndex === idx;
                return (
                  <g key={slice.id}>
                    <path
                      d={wedgePath(idx, sliceCount)}
                      fill={slice.color}
                      stroke="#121024"
                      strokeWidth={isWinner ? '5' : '3'}
                      opacity={spinComplete && !isWinner ? 0.65 : 1}
                    />
                    <text
                      x={iconPos.x}
                      y={iconPos.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="24"
                      transform={`rotate(${midAngle} ${iconPos.x} ${iconPos.y})`}
                    >
                      {slice.icon}
                    </text>
                    <text
                      x={labelPos.x}
                      y={labelPos.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontSize="10.5"
                      fontWeight="900"
                      fill="#ffffff"
                      stroke="#121024"
                      strokeWidth="3"
                      paintOrder="stroke"
                      transform={`rotate(${midAngle} ${labelPos.x} ${labelPos.y})`}
                    >
                      {pickText(slice.label, locale).slice(0, 7)}
                    </text>
                  </g>
                );
              })}

              {/* Center Star Hub */}
              <circle
                cx={CX}
                cy={CY}
                r="30"
                fill="#fde047"
                stroke="#121024"
                strokeWidth="4.5"
              />
              <text
                x={CX}
                y={CY + 1}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="24"
                fontWeight="900"
                fill="#121024"
              >
                ★
              </text>
            </g>
          </svg>
        </div>

        {/* Bottom CTA / Celebratory Readout */}
        <div className="roulette-footer">
          {!pending.spun ? (
            isHuman ? (
              <button
                type="button"
                className="pop-cta-btn pink pulse"
                onClick={() => {
                  partyAudio.unlock();
                  partyAudio.playSfx('skill');
                  onSpin();
                }}
                data-testid="roulette-spin-btn"
              >
                🎰 {t.rouletteSpinBtn}
              </button>
            ) : (
              <div className="roulette-status-pill">
                ⏳ {fmt(t.rouletteAiSpinning, { name: actorName })}
              </div>
            )
          ) : !spinComplete ? (
            <div className="roulette-status-pill spinning">
              ✨ {t.rouletteSpinning}
            </div>
          ) : (
            <div className="roulette-result-box" data-testid="roulette-result">
              <div className="roulette-result-head">
                <span className="roulette-result-icon">{landedSlice?.icon ?? '🎉'}</span>
                <div>
                  <div className="roulette-result-title">
                    {landedSlice ? pickText(landedSlice.label, locale) : ''}
                  </div>
                  <div className="roulette-result-desc">
                    {pending.resultText
                      ? pickText(pending.resultText, locale)
                      : landedSlice
                        ? pickText(landedSlice.description, locale)
                        : ''}
                  </div>
                </div>
              </div>
              {isHuman && (
                <button
                  type="button"
                  className="pop-cta-btn lime"
                  onClick={() => {
                    partyAudio.playSfx('click');
                    onAcknowledge();
                  }}
                  data-testid="roulette-continue-btn"
                >
                  ▶ {t.rouletteContinue}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
