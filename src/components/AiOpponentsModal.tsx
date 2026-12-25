import React from 'react';
import { CHARACTER_LIST } from '../../shared/index';
import type { CharacterId, Locale } from '../../shared/types';
import { UI_STRINGS, fmt, pickText } from '../i18n/translations';
import { getAvatarUrl } from '../systems/artAssets';
import { partyAudio } from '../systems/audio';

interface AiOpponentsModalProps {
  locale: Locale;
  selectedCharacter: CharacterId;
  aiOpponents: [CharacterId, CharacterId, CharacterId];
  onChangeOpponents: (next: [CharacterId, CharacterId, CharacterId]) => void;
  onClose: () => void;
}

export const AiOpponentsModal: React.FC<AiOpponentsModalProps> = ({
  locale,
  selectedCharacter,
  aiOpponents,
  onChangeOpponents,
  onClose,
}) => {
  const t = UI_STRINGS[locale];

  const handleSetSlot = (slotIdx: 0 | 1 | 2, charId: CharacterId) => {
    partyAudio.playSfx('click');
    const next: [CharacterId, CharacterId, CharacterId] = [...aiOpponents];
    next[slotIdx] = charId;
    onChangeOpponents(next);
  };

  const handleRandomize = () => {
    partyAudio.playSfx('dice');
    const pool = CHARACTER_LIST.map((c) => c.id).filter((id) => id !== selectedCharacter);
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    onChangeOpponents([pool[0], pool[1], pool[2]]);
  };

  return (
    <div
      className="modal-backdrop temple-backdrop"
      onClick={onClose}
      data-testid="ai-opponents-modal"
    >
      <div
        className="modal-card temple-panel"
        style={{ maxWidth: 640 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="temple-corner tl" />
        <div className="temple-corner tr" />
        <div className="temple-corner bl" />
        <div className="temple-corner br" />

        <div className="modal-header">
          <div>
            <h2 className="modal-title">🤖 {t.aiModalTitle}</h2>
            <p className="modal-sub-text">{t.aiModalSub}</p>
          </div>
          <button
            type="button"
            className="pp-btn pp-btn-glass"
            style={{ padding: '6px 12px' }}
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className="ai-slots-stack">
          {([0, 1, 2] as const).map((slotIdx) => {
            const currentId = aiOpponents[slotIdx];
            return (
              <div
                key={slotIdx}
                className="ai-slot-row"
                data-testid={`ai-slot-${slotIdx}`}
              >
                <div className="ai-slot-label">
                  {fmt(t.aiSlotLabel, { n: slotIdx + 2 })}
                </div>
                <div className="ai-slot-choices">
                  {CHARACTER_LIST.map((ch) => {
                    const active = ch.id === currentId;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        className={`ai-choice-chip ${active ? 'active' : ''}`}
                        style={active ? { borderColor: ch.accentColor } : undefined}
                        onClick={() => handleSetSlot(slotIdx, ch.id)}
                        data-testid={`ai-slot-${slotIdx}-char-${ch.id}`}
                      >
                        <img
                          src={getAvatarUrl(ch.id)}
                          alt={pickText(ch.name, locale)}
                          draggable={false}
                        />
                        <span>{pickText(ch.name, locale)}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        <div className="modal-footer-row">
          <button
            type="button"
            className="pp-btn pp-btn-glass"
            onClick={handleRandomize}
            data-testid="ai-randomize-btn"
          >
            🎲 {t.aiRandomize}
          </button>
          <button
            type="button"
            className="pp-btn pp-btn-gold"
            onClick={() => {
              partyAudio.playSfx('click');
              onClose();
            }}
            data-testid="ai-save-btn"
          >
            ✓ {t.aiSaveClose}
          </button>
        </div>
      </div>
    </div>
  );
};
