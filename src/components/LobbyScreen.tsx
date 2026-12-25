import React from 'react';
import { CHARACTER_LIST, getCharacterDef, getSkinDef } from '../../shared/index';
import type { CharacterId, Locale } from '../../shared/types';
import {
  LOCALE_LABELS,
  UI_STRINGS,
  pickText,
} from '../i18n/translations';
import {
  getAvatarUrl,
  getLobbyBgUrl,
} from '../systems/artAssets';
import { getEquippedSkin, type PartySaveData } from '../systems/saveManager';

interface LobbyScreenProps {
  locale: Locale;
  selectedCharacter: CharacterId;
  save: PartySaveData;
  muted: boolean;
  fxMuted: boolean;
  v2ArtRevision: number;
  onChangeLocale: (locale: Locale) => void;
  onSelectCharacter: (id: CharacterId) => void;
  onStartSolo: () => void;
  onOpenMultiplayer: () => void;
  onOpenAiOpponents: () => void;
  onOpenMatchSettings: () => void;
  onOpenSkinShop: () => void;
  onOpenHistory: () => void;
  onOpenRules: () => void;
  onOpenCloudSave: () => void;
  onToggleMute: () => void;
  onToggleFxMute: () => void;
}

const LOCALES: Locale[] = ['zh-TW', 'en', 'ja'];

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  locale,
  selectedCharacter,
  save,
  muted,
  fxMuted,
  v2ArtRevision,
  onChangeLocale,
  onSelectCharacter,
  onStartSolo,
  onOpenMultiplayer,
  onOpenAiOpponents,
  onOpenMatchSettings,
  onOpenSkinShop,
  onOpenHistory,
  onOpenRules,
  onOpenCloudSave,
  onToggleMute,
  onToggleFxMute,
}) => {
  const t = UI_STRINGS[locale];
  const activeDef = getCharacterDef(selectedCharacter);
  const activeSkin = getSkinDef(
    selectedCharacter,
    getEquippedSkin(save, selectedCharacter),
  );
  const mapLabel =
    save.matchSettings.mapId === 'quantum-lab' ? t.mapQuantum : t.mapStarlight;

  return (
    <div
      className="lobby-root lobby-kv-minimal"
      data-testid="lobby-screen"
      data-v2-rev={v2ArtRevision}
    >
      <img
        className="lobby-bg-img"
        src={getLobbyBgUrl()}
        alt=""
        draggable={false}
      />
      <div className="lobby-bg-vignette minimal" />

      <div className="lobby-kv-shell">
        {/* Minimal Top Header Bar */}
        <header className="lobby-header">
          <div className="lobby-brand">
            <span className="lobby-brand-tag">{t.brandTag}</span>
            <h1 className="lobby-title">{t.gameTitle}</h1>
            <span className="lobby-subtitle">{t.gameSubtitle}</span>
          </div>

          <div className="lobby-top-actions">
            <div className="skin-wallet-pill compact" data-testid="lobby-wallet">
              <span>🪙</span>
              <strong>{save.starCoins.toLocaleString()}</strong>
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
              title={t.bgmLabel}
            >
              {muted ? `🔇 BGM` : `🎵 BGM`}
            </button>
            <button
              type="button"
              className="pp-btn pp-btn-glass"
              onClick={onToggleFxMute}
              data-testid="lobby-fx-mute-btn"
              title={t.fxLabel}
            >
              {fxMuted ? `🔕 ${t.fxOff}` : `🔊 ${t.fxOn}`}
            </button>
          </div>
        </header>

        {/* Clean Key-Visual Spacer + Minimalist Starry Temple Overlay Menu Dock */}
        <main className="lobby-kv-dock-stage">
          <section className="temple-panel lobby-menu-dock">
            <div className="temple-corner tl" />
            <div className="temple-corner tr" />
            <div className="temple-corner bl" />
            <div className="temple-corner br" />

            {/* Compact Instant Character Selector Strip */}
            <div className="kv-char-header">
              <div className="kv-char-identity">
                <strong style={{ color: activeSkin.auraColor }}>
                  {pickText(activeDef.name, locale)}
                </strong>
                <span className="kv-char-title">
                  {pickText(activeDef.title, locale)}
                </span>
                {activeSkin.id !== 'default' && (
                  <span
                    className="kv-skin-tag"
                    style={{ borderColor: activeSkin.auraColor, color: activeSkin.auraColor }}
                  >
                    {activeSkin.emblem} {pickText(activeSkin.name, locale)}
                  </span>
                )}
              </div>
              <div className="kv-char-skill-line">
                <span className="kv-skill-pill">⚡ {pickText(activeDef.activeSkillName, locale)}</span>
                <span className="kv-stat-mini">
                  ❤️{activeDef.maxHp} · ⚔️{activeDef.atk >= 0 ? `+${activeDef.atk}` : activeDef.atk} · 🛡️{activeDef.def >= 0 ? `+${activeDef.def}` : activeDef.def}
                </span>
              </div>
            </div>

            <div className="kv-roster-strip">
              {CHARACTER_LIST.map((ch) => {
                const isSel = ch.id === selectedCharacter;
                const skin = getSkinDef(ch.id, getEquippedSkin(save, ch.id));
                return (
                  <button
                    key={ch.id}
                    type="button"
                    className={`kv-roster-pill ${isSel ? 'selected' : ''}`}
                    onClick={() => onSelectCharacter(ch.id)}
                    data-testid={`select-char-${ch.id}`}
                    style={isSel ? { borderColor: skin.auraColor } : undefined}
                  >
                    <img
                      src={getAvatarUrl(ch.id)}
                      alt={pickText(ch.name, locale)}
                      style={{ filter: skin.cssFilter }}
                      draggable={false}
                    />
                    <span>{pickText(ch.name, locale)}</span>
                  </button>
                );
              })}
            </div>

            {/* Quick Setup / Shop / History Bar */}
            <div className="kv-menu-tools">
              <button
                type="button"
                className="kv-tool-btn"
                onClick={onOpenAiOpponents}
                data-testid="lobby-ai-opponents-btn"
              >
                <span>🤖 {t.aiModalBtn}</span>
                <span className="kv-tool-sub">
                  {save.aiOpponents
                    .map((id) => pickText(getCharacterDef(id).name, locale))
                    .join(' · ')}
                </span>
              </button>

              <button
                type="button"
                className="kv-tool-btn"
                onClick={onOpenMatchSettings}
                data-testid="lobby-match-settings-btn"
              >
                <span>⚙️ {t.matchSettingsBtn}</span>
                <span className="kv-tool-sub">
                  {mapLabel} · {save.matchSettings.levelUpCostMultiplier}x ·{' '}
                  {save.matchSettings.bossEnabled ? 'Boss ON' : 'Boss OFF'}
                </span>
              </button>

              <button
                type="button"
                className="kv-tool-btn gold-accent"
                onClick={onOpenSkinShop}
                data-testid="lobby-skin-shop-btn"
              >
                <span>✨ {t.skinShopBtn}</span>
                <span className="kv-tool-sub">🪙 {save.starCoins.toLocaleString()}</span>
              </button>

              <button
                type="button"
                className="kv-tool-btn"
                onClick={onOpenHistory}
                data-testid="lobby-history-btn"
              >
                <span>📜 {t.historyBtn}</span>
                <span className="kv-tool-sub">
                  {save.career.wins}W / {save.career.matchesPlayed}M
                </span>
              </button>
            </div>

            {/* Primary Solo & Online CTAs */}
            <div className="kv-cta-row">
              <button
                type="button"
                className="pp-btn pp-btn-gold cta-solo-btn"
                onClick={onStartSolo}
                data-testid="solo-start-btn"
              >
                <span>🎲 {t.soloStartCta}</span>
                <span className="cta-solo-sub">{t.soloStartSub}</span>
              </button>

              <button
                type="button"
                className="pp-btn pp-btn-cyan cta-multi-btn"
                onClick={onOpenMultiplayer}
                title={t.multiplayerTooltip}
                data-testid="multiplayer-btn"
              >
                <span>🌐 {t.multiplayerBtn}</span>
                <span className="cta-multi-sub">{t.multiplayerSub}</span>
              </button>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
};
