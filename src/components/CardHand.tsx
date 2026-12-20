import React, { useState } from 'react';
import {
  getCardDef,
  getCharacterDef,
  getPlayableActionCards,
} from '../../shared/index';
import type {
  CardArtSlot,
  CardCategory,
  CardDef,
  CardId,
  ClientAction,
  GameState,
  Locale,
  PlayerState,
} from '../../shared/types';
import { UI_STRINGS, pickText } from '../i18n/translations';
import { getAvatarUrl, getCardArtUrl } from '../systems/artAssets';

export type PendingPickerState =
  | null
  | { kind: 'card_rival'; cardId: CardId }
  | { kind: 'card_dice'; cardId: CardId }
  | { kind: 'skill_gemini' }
  | { kind: 'skill_gemini_dice' }
  | { kind: 'skill_claude' }
  | { kind: 'skill_grok_mode' }
  | { kind: 'skill_grok_target'; mode: 'damage' | 'swap' };

interface CardHandProps {
  state: GameState;
  humanPlayer: PlayerState;
  isHumanTurn: boolean;
  locale: Locale;
  v2ArtRevision: number;
  picker: PendingPickerState;
  onSetPicker: (next: PendingPickerState) => void;
  onDispatch: (action: ClientAction) => void;
}

function resolveArtSlot(def: CardDef): CardArtSlot {
  if (def.artSlot) return def.artSlot;
  if (def.category === 'combat_atk' || def.id === 'snipe_bolt') return 'attack';
  if (def.category === 'combat_def' || def.category === 'combat_util' || def.id === 'heal_elixir') {
    return 'defend';
  }
  if (def.category === 'trap' || def.id === 'emp_jam') return 'trap';
  if (def.id === 'coin_heist' || def.id === 'draw_feast') return 'heist';
  if (def.id === 'dash_double' || def.id === 'precision_dice' || def.id === 'star_warp') {
    return 'move';
  }
  return 'chaos';
}

const CATEGORY_BADGE: Record<CardCategory, { bg: string; glyph: string }> = {
  action: { bg: '#38bdf8', glyph: '★' },
  trap: { bg: '#f97316', glyph: '💣' },
  combat_atk: { bg: '#ef4444', glyph: '⚔' },
  combat_def: { bg: '#0ea5e9', glyph: '🛡' },
  combat_util: { bg: '#a855f7', glyph: '💨' },
};

/** Vivid pop-comic SVG fallback illustration when v2 card art is not yet installed */
const CardComicArtSvg: React.FC<{ slot: CardArtSlot; accent: string; icon: string }> = ({
  slot,
  accent,
  icon,
}) => {
  const palettes: Record<CardArtSlot, [string, string, string]> = {
    attack: ['#ff3b6b', '#fb923c', '#fde047'],
    defend: ['#0ea5e9', '#38bdf8', '#a5f3fc'],
    trap: ['#f59e0b', '#ef4444', '#fef08a'],
    heist: ['#eab308', '#a855f7', '#fef08a'],
    move: ['#6366f1', '#22d3ee', '#e0f2fe'],
    chaos: ['#ec4899', '#8b5cf6', '#fbcfe8'],
  };
  const [c1, c2, c3] = palettes[slot];
  return (
    <svg className="pop-card-svg-art" viewBox="0 0 120 82" aria-hidden="true">
      <defs>
        <linearGradient id={`cg-${slot}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={c1} />
          <stop offset="100%" stopColor={c2} />
        </linearGradient>
      </defs>
      <rect width="120" height="82" fill={`url(#cg-${slot})`} />
      {/* Comic starburst rays */}
      <polygon
        points="60,4 70,28 98,16 82,40 112,50 82,58 96,78 68,66 60,82 52,66 24,78 38,58 8,50 38,40 22,16 50,28"
        fill={c3}
        opacity="0.34"
      />
      {/* Diagonal speed bands */}
      <path d="M-10 70 L45 -5 L58 -5 L3 70 Z" fill="#fff" opacity="0.16" />
      <path d="M72 86 L124 12 L134 12 L82 86 Z" fill="#121024" opacity="0.16" />
      {/* Bold comic medallion behind icon */}
      <circle cx="60" cy="42" r="24" fill="#121024" opacity="0.28" />
      <circle cx="60" cy="40" r="22" fill={accent} stroke="#121024" strokeWidth="3" />
      <text
        x="60"
        y="42"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="24"
      >
        {icon}
      </text>
    </svg>
  );
};

export const CardHand: React.FC<CardHandProps> = ({
  state,
  humanPlayer,
  isHumanTurn,
  locale,
  v2ArtRevision,
  picker,
  onSetPicker,
  onDispatch,
}) => {
  const t = UI_STRINGS[locale];
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const playableIds = new Set(
    isHumanTurn && state.phase === 'turn_start' && !humanPlayer.isKo
      ? getPlayableActionCards(state, humanPlayer.id)
      : [],
  );

  const rivals = state.players.filter((p) => p.id !== humanPlayer.id);
  const liveRivals = rivals.filter((p) => !p.isKo);
  const targetCandidates = liveRivals.length > 0 ? liveRivals : rivals;

  const handleCardClick = (cardId: CardId) => {
    if (!playableIds.has(cardId)) return;
    const def = getCardDef(cardId);
    if (def.targetMode === 'rival') {
      onSetPicker({ kind: 'card_rival', cardId });
      return;
    }
    if (def.targetMode === 'dice_value') {
      onSetPicker({ kind: 'card_dice', cardId });
      return;
    }
    if (def.targetMode === 'tile') {
      onDispatch({ type: 'play_card', cardId, tileId: humanPlayer.tileId });
      return;
    }
    onDispatch({ type: 'play_card', cardId });
  };

  const renderPickerPopover = () => {
    if (!picker) return null;

    return (
      <div className="target-picker-popover pop-picker" data-testid="target-picker">
        <div className="target-picker-head">
          <span>
            {picker.kind === 'card_rival' ||
            picker.kind === 'skill_claude' ||
            picker.kind === 'skill_grok_target'
              ? `🎯 ${t.chooseTargetTitle}`
              : picker.kind === 'card_dice' || picker.kind === 'skill_gemini_dice'
                ? `🎲 ${t.chooseDiceTitle}`
                : picker.kind === 'skill_grok_mode'
                  ? `⚡ ${t.chooseGrokMode}`
                  : `🌠 ${pickText(getCharacterDef('gemini').activeSkillName, locale)}`}
          </span>
          <button
            type="button"
            className="pp-btn pp-btn-glass"
            style={{ padding: '4px 10px', fontSize: 12 }}
            onClick={() => onSetPicker(null)}
          >
            {t.cancelBtn}
          </button>
        </div>

        {/* Rival Picker */}
        {(picker.kind === 'card_rival' ||
          picker.kind === 'skill_claude' ||
          picker.kind === 'skill_grok_target') && (
          <div className="target-picker-grid">
            {targetCandidates.map((rival) => {
              const rDef = getCharacterDef(rival.characterId);
              return (
                <button
                  key={rival.id}
                  type="button"
                  className="target-rival-btn"
                  onClick={() => {
                    if (picker.kind === 'card_rival') {
                      onDispatch({
                        type: 'play_card',
                        cardId: picker.cardId,
                        targetId: rival.id,
                      });
                    } else if (picker.kind === 'skill_claude') {
                      onDispatch({ type: 'use_skill', targetId: rival.id });
                    } else {
                      onDispatch({
                        type: 'use_skill',
                        mode: picker.mode,
                        targetId: rival.id,
                      });
                    }
                    onSetPicker(null);
                  }}
                >
                  <img src={getAvatarUrl(rival.characterId)} alt="" />
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontWeight: 900, fontSize: 13, color: rDef.accentColor }}>
                      {pickText(rDef.name, locale)}
                    </div>
                    <div style={{ fontSize: 11, color: '#e9e4ff' }}>
                      ❤️{rival.hp}/{rival.maxHp} · 🪙{rival.coins}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Dice 1-6 Picker */}
        {(picker.kind === 'card_dice' || picker.kind === 'skill_gemini_dice') && (
          <div className="target-picker-grid">
            {[1, 2, 3, 4, 5, 6].map((val) => (
              <button
                key={val}
                type="button"
                className="pp-btn dice-pick-btn"
                onClick={() => {
                  if (picker.kind === 'card_dice') {
                    onDispatch({
                      type: 'play_card',
                      cardId: picker.cardId,
                      diceValue: val,
                    });
                  } else {
                    onDispatch({
                      type: 'use_skill',
                      mode: 'fixed',
                      diceValue: val,
                    });
                  }
                  onSetPicker(null);
                }}
              >
                {val}
              </button>
            ))}
          </div>
        )}

        {/* Gemini Skill Mode Picker */}
        {picker.kind === 'skill_gemini' && (
          <div className="target-picker-grid">
            <button
              type="button"
              className="pp-btn pp-btn-gold"
              onClick={() => {
                onDispatch({ type: 'use_skill', mode: 'double' });
                onSetPicker(null);
              }}
            >
              ⚡ {t.geminiDoubleBtn}
            </button>
            <button
              type="button"
              className="pp-btn pp-btn-violet"
              onClick={() => onSetPicker({ kind: 'skill_gemini_dice' })}
            >
              🎯 {t.geminiFixedBtn}
            </button>
          </div>
        )}

        {/* Grok Skill Mode Picker */}
        {picker.kind === 'skill_grok_mode' && (
          <div className="target-picker-grid">
            <button
              type="button"
              className="pp-btn pp-btn-crimson"
              onClick={() =>
                onSetPicker({ kind: 'skill_grok_target', mode: 'damage' })
              }
            >
              💥 {t.grokDamageBtn}
            </button>
            <button
              type="button"
              className="pp-btn pp-btn-cyan"
              onClick={() =>
                onSetPicker({ kind: 'skill_grok_target', mode: 'swap' })
              }
            >
              🔄 {t.grokSwapBtn}
            </button>
          </div>
        )}
      </div>
    );
  };

  const count = humanPlayer.hand.length;
  const maxFanDeg = count <= 1 ? 0 : Math.min(14, (count - 1) * 3.4);

  return (
    <div
      className="pop-hand-stage"
      data-testid="card-hand"
      data-v2-rev={v2ArtRevision}
    >
      {renderPickerPopover()}

      <div className="pop-hand-arc">
        {count === 0 ? (
          <div className="pop-empty-hand-pill">{t.emptyHand}</div>
        ) : (
          humanPlayer.hand.map((cardId, idx) => {
            const def = getCardDef(cardId);
            const isPlayable = playableIds.has(cardId);
            const isCombatOnly =
              def.category === 'combat_atk' ||
              def.category === 'combat_def' ||
              def.category === 'combat_util';
            const isHovered = hoveredIdx === idx;

            const norm = count === 1 ? 0 : (idx / (count - 1)) * 2 - 1; // -1 .. +1
            const angleDeg = norm * maxFanDeg;
            const arcY = norm * norm * 16; // gentle curved arc dip at edges

            const slot = resolveArtSlot(def);
            const artUrl = getCardArtUrl(slot);
            const catBadge = CATEGORY_BADGE[def.category];

            return (
              <button
                key={`${cardId}-${idx}`}
                type="button"
                className={`pop-hand-card ${isPlayable ? 'playable' : ''} ${isHovered ? 'hovered' : ''}`}
                disabled={!isPlayable}
                style={{
                  '--card-color': def.color,
                  transform: isHovered
                    ? 'translateY(-44px) scale(1.18) rotate(0deg)'
                    : `translateY(${arcY.toFixed(1)}px) rotate(${angleDeg.toFixed(1)}deg)`,
                  zIndex: isHovered ? 65 : 10 + idx,
                } as React.CSSProperties}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => handleCardClick(cardId)}
                data-testid={`hand-card-${idx}`}
              >
                {/* Top-Left Category Badge Icon */}
                <span
                  className="pop-card-badge"
                  style={{ background: catBadge.bg }}
                >
                  {catBadge.glyph}
                </span>

                {/* Playable / Combat Status Pill */}
                <span
                  className={`pop-card-status ${isPlayable ? 'playable' : isCombatOnly ? 'combat' : 'locked'}`}
                >
                  {isPlayable
                    ? t.playableBadge
                    : isCombatOnly
                      ? t.combatOnlyBadge
                      : '—'}
                </span>

                {/* Pop Illustration Window */}
                <div className="pop-card-art-frame">
                  {artUrl ? (
                    <img
                      src={artUrl}
                      alt={pickText(def.name, locale)}
                      draggable={false}
                    />
                  ) : (
                    <CardComicArtSvg
                      slot={slot}
                      accent={def.color}
                      icon={def.icon}
                    />
                  )}
                </div>

                {/* Colored Title Ribbon */}
                <div
                  className="pop-card-title-bar"
                  style={{ background: def.color }}
                >
                  {pickText(def.name, locale)}
                </div>

                {/* Crisp Description Box */}
                <div className="pop-card-desc-box">
                  {pickText(def.description, locale)}
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
