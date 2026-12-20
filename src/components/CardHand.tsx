import React, { useState } from 'react';
import {
  getCardDef,
  getCharacterDef,
  getPlayableActionCards,
} from '../../shared/index';
import type {
  CardId,
  ClientAction,
  GameState,
  Locale,
  PlayerState,
} from '../../shared/types';
import { UI_STRINGS, pickText } from '../i18n/translations';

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
  picker: PendingPickerState;
  onSetPicker: (next: PendingPickerState) => void;
  onDispatch: (action: ClientAction) => void;
}

export const CardHand: React.FC<CardHandProps> = ({
  state,
  humanPlayer,
  isHumanTurn,
  locale,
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
      <div className="target-picker-popover" data-testid="target-picker">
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
                  <img
                    src={`./sprites/${rival.characterId}-portrait.webp`}
                    alt=""
                  />
                  <div style={{ textAlign: 'left' }}>
                    <div style={{ fontWeight: 900, fontSize: 13, color: rDef.accentColor }}>
                      {pickText(rDef.name, locale)}
                    </div>
                    <div style={{ fontSize: 11, color: '#b6aed4' }}>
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

  return (
    <div className="hand-dock" data-testid="card-hand">
      {renderPickerPopover()}

      {/* Deck Pile */}
      <div className="deck-pile">
        <div className="deck-pile-card">
          <img src="./assets/card_back.webp" alt={t.deckLabel} draggable={false} />
        </div>
        <span className="deck-pile-label">{t.deckLabel}</span>
      </div>

      {/* Fanned Cards */}
      <div className="hand-cards-fan">
        {humanPlayer.hand.length === 0 ? (
          <div style={{ color: '#8f87b3', fontSize: 13, fontWeight: 700, alignSelf: 'center' }}>
            {t.emptyHand}
          </div>
        ) : (
          humanPlayer.hand.map((cardId, idx) => {
            const def = getCardDef(cardId);
            const isPlayable = playableIds.has(cardId);
            const isCombatOnly =
              def.category === 'combat_atk' ||
              def.category === 'combat_def' ||
              def.category === 'combat_util';
            const center = (humanPlayer.hand.length - 1) / 2;
            const tiltDeg = (idx - center) * 2.4;

            return (
              <button
                key={`${cardId}-${idx}`}
                type="button"
                className={`hand-card-item ${isPlayable ? 'playable' : ''}`}
                disabled={!isPlayable}
                style={{
                  borderColor: isPlayable ? def.color : 'rgba(255,255,255,0.16)',
                  transform:
                    hoveredIdx === idx
                      ? 'translateY(-18px) scale(1.07)'
                      : `rotate(${tiltDeg}deg)`,
                }}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => handleCardClick(cardId)}
                data-testid={`hand-card-${idx}`}
              >
                {hoveredIdx === idx && (
                  <div className="hand-card-tooltip">
                    <div
                      style={{
                        fontWeight: 900,
                        fontSize: 13,
                        color: def.color,
                        marginBottom: 4,
                      }}
                    >
                      {def.icon} {pickText(def.name, locale)}
                    </div>
                    <div style={{ fontSize: 11, color: '#e9e4ff', lineHeight: 1.45 }}>
                      {pickText(def.description, locale)}
                    </div>
                  </div>
                )}

                <div className="hand-card-top">
                  <span className="hand-card-icon">{def.icon}</span>
                  <span
                    className="hand-card-tag"
                    style={{
                      color: isPlayable
                        ? '#ffeaa7'
                        : isCombatOnly
                          ? '#93c5fd'
                          : '#9ca3af',
                    }}
                  >
                    {isPlayable
                      ? t.playableBadge
                      : isCombatOnly
                        ? t.combatOnlyBadge
                        : '—'}
                  </span>
                </div>
                <div className="hand-card-name">{pickText(def.name, locale)}</div>
                <div className="hand-card-desc">{pickText(def.description, locale)}</div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
