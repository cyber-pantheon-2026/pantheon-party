import React from 'react';
import type { Locale } from '../../shared/types';
import { UI_STRINGS } from '../i18n/translations';
import { partyAudio } from '../systems/audio';

interface ConfirmModalProps {
  locale: Locale;
  title?: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmModal: React.FC<ConfirmModalProps> = ({
  locale,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
}) => {
  const t = UI_STRINGS[locale];
  return (
    <div
      className="modal-backdrop temple-backdrop"
      onClick={onCancel}
      data-testid="confirm-exit-modal"
    >
      <div
        className="modal-card temple-panel confirm-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="temple-corner tl" />
        <div className="temple-corner tr" />
        <div className="temple-corner bl" />
        <div className="temple-corner br" />

        <div className="confirm-icon">🏛️</div>
        <h2 className="modal-title" style={{ textAlign: 'center' }}>
          {title ?? t.confirmExitTitle}
        </h2>
        <p className="confirm-desc">{description ?? t.confirmExitDesc}</p>

        <div className="confirm-actions">
          <button
            type="button"
            className="pp-btn pp-btn-glass"
            onClick={() => {
              partyAudio.playSfx('click');
              onCancel();
            }}
            data-testid="confirm-exit-cancel"
          >
            {cancelLabel ?? t.confirmExitNo}
          </button>
          <button
            type="button"
            className="pp-btn pp-btn-crimson"
            onClick={() => {
              partyAudio.playSfx('click');
              onConfirm();
            }}
            data-testid="confirm-exit-yes"
          >
            {confirmLabel ?? t.confirmExitYes}
          </button>
        </div>
      </div>
    </div>
  );
};
