import React from 'react';
import type { Locale } from '../../shared/types';
import { UI_STRINGS } from '../i18n/translations';
import { partyAudio } from '../systems/audio';
import type { GraphicsQuality } from '../three/BoardScene3D';

interface MobileSettingsModalProps {
  locale: Locale;
  speed: 1 | 2;
  quality: GraphicsQuality;
  muted: boolean;
  fxMuted: boolean;
  voiceMuted: boolean;
  canSaveSolo?: boolean;
  onToggleSpeed: () => void;
  onCycleQuality: () => void;
  onRecenter: () => void;
  onToggleBgm: () => void;
  onToggleFx: () => void;
  onToggleVoice: () => void;
  onSaveSolo?: () => void;
  onOpenRules: () => void;
  onRequestLobby: () => void;
  onClose: () => void;
}

export const MobileSettingsModal: React.FC<MobileSettingsModalProps> = ({
  locale,
  speed,
  quality,
  muted,
  fxMuted,
  voiceMuted,
  canSaveSolo = false,
  onToggleSpeed,
  onCycleQuality,
  onRecenter,
  onToggleBgm,
  onToggleFx,
  onToggleVoice,
  onSaveSolo,
  onOpenRules,
  onRequestLobby,
  onClose,
}) => {
  const t = UI_STRINGS[locale];
  const qualityLabel =
    quality === 'fast'
      ? t.qualityFast
      : quality === 'balanced'
        ? t.qualityBalanced
        : t.qualityUltra;

  return (
    <div
      className="modal-backdrop temple-backdrop"
      onClick={onClose}
      data-testid="mobile-settings-modal"
    >
      <div
        className="modal-card temple-panel"
        style={{ maxWidth: 360 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="temple-corner tl" />
        <div className="temple-corner tr" />
        <div className="temple-corner bl" />
        <div className="temple-corner br" />

        <div className="modal-header">
          <h2 className="modal-title">⚙️ {t.settingsTitle}</h2>
          <button
            type="button"
            className="pp-btn pp-btn-glass"
            style={{ padding: '6px 12px' }}
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <div className="mobile-settings-grid">
          <button
            type="button"
            className="pp-btn pp-btn-glass"
            onClick={() => {
              partyAudio.playSfx('click');
              onToggleBgm();
            }}
            data-testid="mobile-bgm-toggle"
          >
            {muted ? `🔇 ${t.bgmLabel}` : `🎵 ${t.bgmLabel}`}
          </button>

          <button
            type="button"
            className="pp-btn pp-btn-glass"
            onClick={() => {
              onToggleFx();
            }}
            data-testid="mobile-fx-toggle"
          >
            {fxMuted ? `🔕 ${t.fxOff}` : `🔊 ${t.fxOn}`}
          </button>

          <button
            type="button"
            className="pp-btn pp-btn-glass"
            onClick={() => {
              onToggleVoice();
            }}
            data-testid="mobile-voice-toggle"
            style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" />
              <line x1="12" y1="18" x2="12" y2="21" />
              <line x1="8.5" y1="21" x2="15.5" y2="21" />
              {voiceMuted && <line x1="3" y1="3" x2="21" y2="21" stroke="#fb7185" strokeWidth="2.4" />}
            </svg>
            <span>{voiceMuted ? t.voiceOff : t.voiceOn}</span>
          </button>

          <button
            type="button"
            className="pp-btn pp-btn-glass"
            onClick={() => {
              partyAudio.playSfx('click');
              onToggleSpeed();
            }}
          >
            ⏩ {t.speedLabel}: {speed}×
          </button>

          <button
            type="button"
            className="pp-btn pp-btn-glass"
            onClick={() => {
              partyAudio.playSfx('click');
              onCycleQuality();
            }}
          >
            ✨ 3D: {qualityLabel}
          </button>

          <button
            type="button"
            className="pp-btn pp-btn-glass"
            onClick={() => {
              onRecenter();
              onClose();
            }}
          >
            🎯 {t.recenterBtn}
          </button>

          {canSaveSolo && onSaveSolo && (
            <button
              type="button"
              className="pp-btn pp-btn-glass"
              onClick={() => {
                onSaveSolo();
                onClose();
              }}
              data-testid="mobile-save-solo-btn"
            >
              💾 {t.saveProgressBtn}
            </button>
          )}

          <button
            type="button"
            className="pp-btn pp-btn-glass"
            onClick={() => {
              onClose();
              onOpenRules();
            }}
          >
            📖 {t.winningConditionBtn}
          </button>
        </div>

        <button
          type="button"
          className="pp-btn pp-btn-crimson"
          style={{ width: '100%', marginTop: 8 }}
          onClick={() => {
            onClose();
            onRequestLobby();
          }}
          data-testid="mobile-exit-lobby-btn"
        >
          🏠 {t.backToLobby}
        </button>
      </div>
    </div>
  );
};
