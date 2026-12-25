import React from 'react';
import type {
  LevelUpCostMultiplier,
  Locale,
  MapId,
  MatchSettings,
} from '../../shared/types';
import { UI_STRINGS } from '../i18n/translations';
import { partyAudio } from '../systems/audio';

interface MatchSettingsModalProps {
  locale: Locale;
  settings: MatchSettings;
  onChange: (next: MatchSettings) => void;
  onClose: () => void;
}

const MULTIPLIERS: LevelUpCostMultiplier[] = [0.5, 1, 2, 3];

export const MatchSettingsModal: React.FC<MatchSettingsModalProps> = ({
  locale,
  settings,
  onChange,
  onClose,
}) => {
  const t = UI_STRINGS[locale];

  const setMap = (mapId: MapId) => {
    partyAudio.playSfx('click');
    onChange({ ...settings, mapId });
  };

  const setBoss = (bossEnabled: boolean) => {
    partyAudio.playSfx('click');
    onChange({ ...settings, bossEnabled });
  };

  const setMult = (levelUpCostMultiplier: LevelUpCostMultiplier) => {
    partyAudio.playSfx('click');
    onChange({ ...settings, levelUpCostMultiplier });
  };

  return (
    <div
      className="modal-backdrop temple-backdrop"
      onClick={onClose}
      data-testid="match-settings-modal"
    >
      <div
        className="modal-card temple-panel"
        style={{ maxWidth: 600 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="temple-corner tl" />
        <div className="temple-corner tr" />
        <div className="temple-corner bl" />
        <div className="temple-corner br" />

        <div className="modal-header">
          <h2 className="modal-title">⚙️ {t.matchSettingsTitle}</h2>
          <button
            type="button"
            className="pp-btn pp-btn-glass"
            style={{ padding: '6px 12px' }}
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        {/* Map Selector */}
        <div className="settings-section">
          <div className="settings-label">🗺️ {t.mapSelectLabel}</div>
          <div className="map-cards-grid">
            <button
              type="button"
              className={`map-select-card ${settings.mapId === 'starlight-temple' ? 'active' : ''}`}
              onClick={() => setMap('starlight-temple')}
              data-testid="map-opt-starlight-temple"
            >
              <div className="map-card-icon">🏛️</div>
              <div className="map-card-title">{t.mapStarlight}</div>
              <div className="map-card-desc">{t.mapStarlightDesc}</div>
            </button>

            <button
              type="button"
              className={`map-select-card quantum ${settings.mapId === 'quantum-lab' ? 'active' : ''}`}
              onClick={() => setMap('quantum-lab')}
              data-testid="map-opt-quantum-lab"
            >
              <div className="map-card-icon">⚛️</div>
              <div className="map-card-title">{t.mapQuantum}</div>
              <div className="map-card-desc">{t.mapQuantumDesc}</div>
            </button>
          </div>
        </div>

        {/* Boss Toggle */}
        <div className="settings-section">
          <div className="settings-label">🧥 {t.bossToggleLabel}</div>
          <div className="settings-toggle-row">
            <button
              type="button"
              className={`settings-pill-btn ${settings.bossEnabled ? 'active' : ''}`}
              onClick={() => setBoss(true)}
              data-testid="boss-toggle-on"
            >
              ✓ {t.bossToggleOn}
            </button>
            <button
              type="button"
              className={`settings-pill-btn ${!settings.bossEnabled ? 'active off' : ''}`}
              onClick={() => setBoss(false)}
              data-testid="boss-toggle-off"
            >
              ✕ {t.bossToggleOff}
            </button>
          </div>
        </div>

        {/* Star-Up Cost Multiplier */}
        <div className="settings-section">
          <div className="settings-label">⭐ {t.starCostMultLabel}</div>
          <div className="mult-pill-grid">
            {MULTIPLIERS.map((m) => (
              <button
                key={m}
                type="button"
                className={`settings-pill-btn ${settings.levelUpCostMultiplier === m ? 'active gold' : ''}`}
                onClick={() => setMult(m)}
                data-testid={`star-mult-${m}`}
              >
                {m}x
              </button>
            ))}
          </div>
        </div>

        <div className="modal-footer-row" style={{ justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="pp-btn pp-btn-gold"
            onClick={() => {
              partyAudio.playSfx('click');
              onClose();
            }}
            data-testid="match-settings-done"
          >
            ✓ {t.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
