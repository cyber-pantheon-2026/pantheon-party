import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  ROULETTE_SLICES,
  computeRouletteTargetRotation,
  getCharacterDef,
} from '../../shared/index';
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

const WHEEL_SIZE = 540;
const CX = WHEEL_SIZE / 2;
const CY = WHEEL_SIZE / 2;
const RADIUS = 232;

/** Standard SVG polar coordinates: 0° = right (3 o'clock), increasing clockwise. */
function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = (angleDeg * Math.PI) / 180;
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
        wheelGroupRef.current.setAttribute('transform', `rotate(0 ${CX} ${CY})`);
      }
    }
  }, [pending?.playerId, pending?.tileId, pending?.spun]);

  // Animate GSAP wheel spin accurately onto pending.outcomeIndex aligned with right (3 o'clock / 0°) pointer
  useEffect(() => {
    if (!pending || !pending.spun || pending.outcomeIndex === null) return undefined;
    const outcomeKey = `${pending.playerId}-${pending.tileId}-${pending.outcomeIndex}-${state.actionSeq}`;
    if (prevOutcomeKeyRef.current === outcomeKey) return undefined;
    prevOutcomeKeyRef.current = outcomeKey;

    setSpinComplete(false);
    const targetRotation = computeRouletteTargetRotation(
      pending.outcomeIndex,
      sliceCount,
      5
    );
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
              { rotate: -18 },
              { rotate: 0, duration: 0.14, ease: 'elastic.out(1.2, 0.4)' },
            );
          }
        }
      },
      onComplete: () => {
        if (wheelGroupRef.current) {
          wheelGroupRef.current.setAttribute(
            'transform',
            `rotate(${targetRotation.toFixed(2)} ${CX} ${CY})`,
          );
        }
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
    const pos = polarToCartesian(CX, CY, RADIUS + 18, i * 18);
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
          {/* Right-Side (3 o'clock / 0°) Gold Pointer Peg */}
          <div
            ref={pointerRef}
            className="roulette-pointer roulette-pointer-right"
            data-testid="roulette-pointer"
            aria-hidden="true"
          >
            <svg viewBox="0 0 64 50" width="64" height="50">
              <path
                d="M4 25 L48 6 C54 4 60 9 60 15 L60 35 C60 41 54 46 48 44 Z"
                fill="#fde047"
                stroke="#121024"
                strokeWidth="4.5"
                strokeLinejoin="round"
              />
              <circle cx="44" cy="25" r="6" fill="#ff2e88" stroke="#121024" strokeWidth="2.8" />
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
              r={RADIUS + 30}
              fill="#1b1438"
              stroke="#121024"
              strokeWidth="7"
            />
            <circle
              cx={CX}
              cy={CY}
              r={RADIUS + 25}
              fill="none"
              stroke="#fde047"
              strokeWidth="4"
            />

            {/* Blinking Marquee Bulbs */}
            {rimBulbs.map((b) => (
              <circle
                key={b.idx}
                cx={b.x}
                cy={b.y}
                r={5.8}
                className={`roulette-bulb ${b.even ? 'a' : 'b'}`}
              />
            ))}

            {/* Rotating Wedges Group */}
            <g ref={wheelGroupRef} data-testid="roulette-wheel-group">
              {slices.map((slice, idx) => {
                const midAngle = idx * sliceDeg + sliceDeg / 2;
                const isWinner =
                  spinComplete && pending.outcomeIndex === idx;
                const labelText = pickText(slice.label, locale);
                return (
                  <g key={slice.id} data-slice-index={idx}>
                    <path
                      d={wedgePath(idx, sliceCount)}
                      fill={slice.color}
                      stroke="#121024"
                      strokeWidth={isWinner ? '5.5' : '3.5'}
                      opacity={spinComplete && !isWinner ? 0.62 : 1}
                    />
                    {/* Radial Label + Icon aligned along sector radius (horizontal at 3 o'clock pointer!) */}
                    <g transform={`rotate(${midAngle} ${CX} ${CY})`}>
                      <text
                        x={CX + RADIUS * 0.50}
                        y={CY}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize={locale === 'en' ? '15.5' : '17'}
                        fontWeight="900"
                        fill="#ffffff"
                        stroke="#121024"
                        strokeWidth="4.8"
                        strokeLinejoin="round"
                        paintOrder="stroke"
                        className="roulette-slice-label"
                      >
                        {labelText}
                      </text>
                      <text
                        x={CX + RADIUS * 0.84}
                        y={CY}
                        textAnchor="middle"
                        dominantBaseline="central"
                        fontSize="26"
                      >
                        {slice.icon}
                      </text>
                    </g>
                  </g>
                );
              })}

              {/* Center Star Hub */}
              <circle
                cx={CX}
                cy={CY}
                r="38"
                fill="#fde047"
                stroke="#121024"
                strokeWidth="5"
              />
              <text
                x={CX}
                y={CY + 1}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize="28"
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
