import React from 'react';
import { CHARACTER_LIST, getCharacterDef } from '../../shared/index';
import type { CharacterId, Locale } from '../../shared/types';
import {
  LOCALE_LABELS,
  UI_STRINGS,
  fmt,
  pickText,
} from '../i18n/translations';
import {
  getAvatarUrl,
  getHudPortraitUrl,
  getLobbyBgUrl,
  getStandeeUrl,
} from '../systems/artAssets';
import type { PartySaveData } from '../systems/saveManager';

interface LobbyScreenProps {
  locale: Locale;
  selectedCharacter: CharacterId;
  save: PartySaveData;
  muted: boolean;
  v2ArtRevision: number;
  onChangeLocale: (locale: Locale) => void;
  onSelectCharacter: (id: CharacterId) => void;
  onStartSolo: () => void;
  onOpenRules: () => void;
  onOpenCloudSave: () => void;
  onToggleMute: () => void;
}

const LOCALES: Locale[] = ['zh-TW', 'en', 'ja'];

function statPercent(val: number, min: number, max: number): number {
  return Math.max(12, Math.min(100, Math.round(((val - min) / (max - min)) * 100)));
}

function signed(val: number): string {
  return val > 0 ? `+${val}` : String(val);
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  locale,
  selectedCharacter,
  save,
  muted,
  v2ArtRevision,
  onChangeLocale,
  onSelectCharacter,
  onStartSolo,
  onOpenRules,
  onOpenCloudSave,
  onToggleMute,
}) => {
  const t = UI_STRINGS[locale];
  const activeDef = getCharacterDef(selectedCharacter);
  const aiRivals = CHARACTER_LIST.filter((c) => c.id !== selectedCharacter).slice(0, 3);

  return (
    <div className="lobby-root" data-testid="lobby-screen" data-v2-rev={v2ArtRevision}>
      <img
        className="lobby-bg-img"
        src={getLobbyBgUrl()}
        alt=""
        draggable={false}
      />
      <div className="lobby-bg-vignette" />

      <div className="lobby-content">
        {/* Top Bar */}
        <header className="lobby-header">
          <div className="lobby-brand">
            <span className="lobby-brand-tag">{t.brandTag}</span>
            <h1 className="lobby-title">{t.gameTitle}</h1>
            <span className="lobby-subtitle">{t.gameSubtitle}</span>
          </div>

          <div className="lobby-top-actions">
            <div className="career-strip">
              <div className="career-metric">
                <span>{t.careerMatches}</span>
                <strong>{save.career.matchesPlayed}</strong>
              </div>
              <div className="career-metric">
                <span>{t.careerWins}</span>
                <strong>{save.career.wins}</strong>
              </div>
              <div className="career-metric">
                <span>{t.careerCoins}</span>
                <strong>🪙 {save.career.totalCoinsEarned}</strong>
              </div>
            </div>

            <div className="locale-pill-group" role="group" aria-label="Language">
              {LOCALES.map((loc) => (
                <button
                  key={loc}
                  type="button"
                  className={`locale-pill ${locale === loc ? 'active' : ''}`}
                  onClick={() => onChangeLocale(loc)}
                  data-testid={`locale-${loc}`}
                >
                  {LOCALE_LABELS[loc]}
                </button>
              ))}
            </div>

            <button
              type="button"
              className="pp-btn pp-btn-glass"
              onClick={onOpenRules}
              data-testid="lobby-rules-btn"
            >
              📖 {t.rulesBtn}
            </button>
            <button
              type="button"
              className="pp-btn pp-btn-glass"
              onClick={onOpenCloudSave}
              data-testid="lobby-cloud-btn"
            >
              ☁️ {t.cloudSaveBtn}
            </button>
            <button
              type="button"
              className="pp-btn pp-btn-glass"
              onClick={onToggleMute}
              data-testid="lobby-mute-btn"
            >
              {muted ? `🔇 ${t.soundOff}` : `🔊 ${t.soundOn}`}
            </button>
          </div>
        </header>

        {/* Main 2-Column Stage */}
        <main className="lobby-main">
          {/* Selected Character Showcase */}
          <section
            className="lobby-showcase"
            style={{
              borderColor: `${activeDef.accentColor}88`,
            }}
          >
            <div className="showcase-portrait-wrap">
              <img
                className="showcase-portrait"
                src={getHudPortraitUrl(activeDef.id)}
                alt={pickText(activeDef.name, locale)}
                draggable={false}
              />
              <div className="showcase-standee-pip" title={pickText(activeDef.name, locale)}>
                <img
                  src={getStandeeUrl(activeDef.id)}
                  alt=""
                  draggable={false}
                />
              </div>
            </div>

            <div className="showcase-details">
              <div>
                <div className="showcase-name-row">
                  <h2
                    className="showcase-name"
                    style={{ color: activeDef.accentColor }}
                  >
                    {pickText(activeDef.name, locale)}
                  </h2>
                  <span className="showcase-title">
                    {pickText(activeDef.title, locale)}
                  </span>
                </div>
              </div>

              {/* Stat Bars */}
              <div className="stat-bars">
                <div className="stat-item">
                  <div className="stat-label-row">
                    <span>❤️ {t.statHp}</span>
                    <strong>{activeDef.maxHp}</strong>
                  </div>
                  <div className="stat-track">
                    <div
                      className="stat-fill"
                      style={{
                        width: `${statPercent(activeDef.maxHp, 6, 12)}%`,
                        background: 'linear-gradient(90deg, #ff5f7e, #ff8fab)',
                      }}
                    />
                  </div>
                </div>

                <div className="stat-item">
                  <div className="stat-label-row">
                    <span>⚔️ {t.statAtk}</span>
                    <strong>{signed(activeDef.atk)}</strong>
                  </div>
                  <div className="stat-track">
                    <div
                      className="stat-fill"
                      style={{
                        width: `${statPercent(activeDef.atk, -2, 3)}%`,
                        background: 'linear-gradient(90deg, #fb923c, #f43f5e)',
                      }}
                    />
                  </div>
                </div>

                <div className="stat-item">
                  <div className="stat-label-row">
                    <span>🛡️ {t.statDef}</span>
                    <strong>{signed(activeDef.def)}</strong>
                  </div>
                  <div className="stat-track">
                    <div
                      className="stat-fill"
                      style={{
                        width: `${statPercent(activeDef.def, -2, 3)}%`,
                        background: 'linear-gradient(90deg, #38bdf8, #818cf8)',
                      }}
                    />
                  </div>
                </div>

                <div className="stat-item">
                  <div className="stat-label-row">
                    <span>💨 {t.statEva}</span>
                    <strong>{signed(activeDef.eva)}</strong>
                  </div>
                  <div className="stat-track">
                    <div
                      className="stat-fill"
                      style={{
                        width: `${statPercent(activeDef.eva, -2, 3)}%`,
                        background: 'linear-gradient(90deg, #34d399, #2dd4bf)',
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* Active & Passive Skill Cards */}
              <div className="skill-cards-col">
                <div className="skill-box">
                  <div className="skill-box-head">
                    <span className="skill-tag active">{t.activeSkill}</span>
                    <span className="skill-name">
                      {pickText(activeDef.activeSkillName, locale)}
                    </span>
                    <span
                      style={{
                        marginLeft: 'auto',
                        fontSize: 11,
                        fontWeight: 800,
                        color: '#ffeaa7',
                      }}
                    >
                      {fmt(t.cooldownTurns, { n: activeDef.skillCooldown })}
                    </span>
                  </div>
                  <p className="skill-desc">
                    {pickText(activeDef.activeSkillDesc, locale)}
                  </p>
                </div>

                <div className="skill-box">
                  <div className="skill-box-head">
                    <span className="skill-tag passive">{t.passiveSkill}</span>
                    <span className="skill-name">
                      {pickText(activeDef.passiveSkillName, locale)}
                    </span>
                  </div>
                  <p className="skill-desc">
                    {pickText(activeDef.passiveSkillDesc, locale)}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* Right Column: 5-Character Roster + AI Rivals + Start CTAs */}
          <div className="lobby-right">
            <section className="roster-panel">
              <div className="section-label">
                <span>✨ {t.selectCharacter}</span>
                <span>5 AI IDOLS</span>
              </div>

              <div className="roster-grid">
                {CHARACTER_LIST.map((ch) => {
                  const isSel = ch.id === selectedCharacter;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      className={`roster-card ${isSel ? 'selected' : ''}`}
                      onClick={() => onSelectCharacter(ch.id)}
                      data-testid={`select-char-${ch.id}`}
                      style={isSel ? { borderColor: ch.accentColor } : undefined}
                    >
                      <img
                        src={getAvatarUrl(ch.id)}
                        alt={pickText(ch.name, locale)}
                        draggable={false}
                      />
                      <span className="roster-card-name">
                        {pickText(ch.name, locale)}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="section-label" style={{ marginTop: 4 }}>
                <span>🤖 {t.aiRivalsTitle}</span>
                <span style={{ color: '#b6aed4', fontSize: 11 }}>{t.aiRivalsSub}</span>
              </div>

              <div className="rivals-preview">
                {aiRivals.map((rival, idx) => (
                  <div key={rival.id} className="rival-chip">
                    <img
                      src={getStandeeUrl(rival.id)}
                      alt={pickText(rival.name, locale)}
                      draggable={false}
                    />
                    <div className="rival-chip-info">
                      <span
                        className="rival-chip-name"
                        style={{ color: rival.accentColor }}
                      >
                        {pickText(rival.name, locale)}
                      </span>
                      <span className="rival-chip-sub">
                        P{idx + 2} · AI
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Primary Solo CTA + Disabled Multiplayer [SOON] */}
            <section className="cta-panel">
              <button
                type="button"
                className="pp-btn pp-btn-gold cta-solo-btn"
                onClick={onStartSolo}
                data-testid="solo-start-btn"
              >
                <span>🎲 {t.soloStartCta}</span>
                <span className="cta-solo-sub">{t.soloStartSub}</span>
              </button>

              <div className="cta-multi-wrap">
                <button
                  type="button"
                  className="pp-btn pp-btn-disabled-soon cta-multi-btn"
                  disabled
                  title={t.multiplayerTooltip}
                  data-testid="multiplayer-soon-btn"
                >
                  <span>🌐 {t.multiplayerBtn}</span>
                  <span className="pp-soon-badge">{t.soonBadge}</span>
                </button>
                <div className="cta-multi-note">
                  ℹ️ {t.multiplayerTooltip}
                </div>
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
};
