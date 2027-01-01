import React, { useState } from 'react';
import { getCharacterDef, getSkinDef } from '../../shared/index';
import type { CharacterId, Locale, SkinId } from '../../shared/types';
import { UI_STRINGS, pickText } from '../i18n/translations';
import { getAvatarUrl } from '../systems/artAssets';
import { partyAudio } from '../systems/audio';
import { generateRandomNickname } from '../systems/nickname';
import { usePwaInstall } from '../systems/pwaInstall';
import type { MatchRecord } from '../systems/saveManager';

export interface InspectableProfile {
  name: string;
  characterId: CharacterId;
  skinId: SkinId;
  isAi?: boolean;
  matchesPlayed: number;
  wins: number;
  totalCoinsEarned: number;
  totalDuelsWon: number;
  favoriteCharacterId?: CharacterId;
  starCoins?: number;
  recentMatches: MatchRecord[];
}

interface ProfileHistoryModalProps {
  locale: Locale;
  profile: InspectableProfile;
  isSelf?: boolean;
  onUpdateNickname?: (nextName: string) => void;
  onOpenCloudSave?: () => void;
  onClose: () => void;
}

const PROFILE_COPY: Record<
  Locale,
  {
    nicknameLabel: string;
    saveBtn: string;
    savedTag: string;
    randomBtn: string;
    favHero: string;
    cloudBtn: string;
    walletLabel: string;
    pwaInstallBtn: string;
    pwaIosHint: string;
    pwaManualHint: string;
    pwaInstalledTag: string;
  }
> = {
  'zh-TW': {
    nicknameLabel: '星界暱稱',
    saveBtn: '儲存',
    savedTag: '已更新！',
    randomBtn: '🎲 隨機',
    favHero: '最常使用',
    cloudBtn: '☁️ 雲端存檔',
    walletLabel: '星幣餘額',
    pwaInstallBtn: '📲 安裝至主畫面 (PWA)',
    pwaIosHint: 'iOS Safari：點底部分享鈕 → 加入主畫面',
    pwaManualHint: '請使用瀏覽器選單或網址列「安裝應用程式」加入主畫面',
    pwaInstalledTag: '已送出安裝！',
  },
  en: {
    nicknameLabel: 'Astral Nickname',
    saveBtn: 'Save',
    savedTag: 'Saved!',
    randomBtn: '🎲 Random',
    favHero: 'Favorite',
    cloudBtn: '☁️ Cloud Save',
    walletLabel: 'Star Coins',
    pwaInstallBtn: '📲 Install App (PWA)',
    pwaIosHint: 'iOS Safari: Tap Share → Add to Home Screen',
    pwaManualHint: 'Use your browser menu or address bar to install to Home Screen',
    pwaInstalledTag: 'Install started!',
  },
  ja: {
    nicknameLabel: 'ニックネーム',
    saveBtn: '保存',
    savedTag: '更新しました！',
    randomBtn: '🎲 ランダム',
    favHero: 'お気に入り',
    cloudBtn: '☁️ クラウドセーブ',
    walletLabel: 'スターコイン',
    pwaInstallBtn: '📲 ホーム画面に追加 (PWA)',
    pwaIosHint: 'iOS Safari：下部の共有ボタン → ホーム画面に追加',
    pwaManualHint: 'ブラウザのメニューまたはアドレスバーからインストールできます',
    pwaInstalledTag: 'インストール開始！',
  },
};

export const ProfileHistoryModal: React.FC<ProfileHistoryModalProps> = ({
  locale,
  profile,
  isSelf = true,
  onUpdateNickname,
  onOpenCloudSave,
  onClose,
}) => {
  const t = UI_STRINGS[locale];
  const pc = PROFILE_COPY[locale];
  const charDef = getCharacterDef(profile.characterId);
  const skinDef = getSkinDef(profile.characterId, profile.skinId);
  const favDef = profile.favoriteCharacterId
    ? getCharacterDef(profile.favoriteCharacterId)
    : charDef;

  const [draftName, setDraftName] = useState(profile.name);
  const [savedFlash, setSavedFlash] = useState(false);
  const [pwaFeedback, setPwaFeedback] = useState<'none' | 'manual' | 'accepted'>('none');
  const pwa = usePwaInstall();

  const handlePwaInstallClick = async () => {
    partyAudio.playSfx('click');
    if (pwa.canPromptInstall) {
      const outcome = await pwa.promptInstall();
      if (outcome === 'accepted') {
        setPwaFeedback('accepted');
      }
      return;
    }
    setPwaFeedback('manual');
  };

  const handleSaveNickname = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftName.trim().slice(0, 16);
    if (!cleaned || !onUpdateNickname) return;
    partyAudio.playSfx('coin');
    onUpdateNickname(cleaned);
    setSavedFlash(true);
    window.setTimeout(() => setSavedFlash(false), 1600);
  };

  const handleRandomNickname = () => {
    partyAudio.playSfx('dice');
    setDraftName(generateRandomNickname(locale));
  };

  return (
    <div
      className="modal-backdrop temple-backdrop"
      onClick={onClose}
      data-testid="profile-history-modal"
    >
      <div
        className="modal-card temple-panel"
        style={{ maxWidth: 680, maxHeight: '88vh', overflowY: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="temple-corner tl" />
        <div className="temple-corner tr" />
        <div className="temple-corner bl" />
        <div className="temple-corner br" />

        <div className="modal-header">
          <h2 className="modal-title">
            👤 {isSelf ? t.profileTitle : t.profileTitle}
          </h2>
          <button
            type="button"
            className="pp-btn pp-btn-glass"
            style={{ padding: '6px 12px' }}
            onClick={() => {
              partyAudio.playSfx('click');
              onClose();
            }}
            data-testid="profile-modal-close"
          >
            ✕
          </button>
        </div>

        {/* Profile Summary Banner */}
        <div className="profile-header-card">
          <div
            className="profile-avatar-ring"
            style={{ borderColor: skinDef.auraColor }}
          >
            <img
              src={getAvatarUrl(profile.characterId)}
              alt={profile.name}
              style={{ filter: skinDef.cssFilter }}
              draggable={false}
            />
          </div>
          <div className="profile-meta-col">
            <div className="profile-name-line">
              <strong style={{ color: skinDef.auraColor }}>{profile.name}</strong>
              {profile.isAi && <span className="pop-ai-chip">{t.aiBadge}</span>}
            </div>
            <div className="profile-skin-line">
              {pickText(charDef.name, locale)} · {skinDef.emblem}{' '}
              {pickText(skinDef.name, locale)}
            </div>
            <div className="profile-fav-line">
              ⭐ {pc.favHero}: <strong>{pickText(favDef.name, locale)}</strong>
              {typeof profile.starCoins === 'number' && (
                <span> · 🪙 {profile.starCoins.toLocaleString()}</span>
              )}
            </div>
          </div>
          <div className="profile-stats-mini">
            <div>
              <span>{t.careerMatches}</span>
              <strong>{profile.matchesPlayed}</strong>
            </div>
            <div>
              <span>{t.careerWins}</span>
              <strong style={{ color: '#5ef2a8' }}>{profile.wins}</strong>
            </div>
            <div>
              <span>{t.careerCoins}</span>
              <strong style={{ color: '#fbbf24' }}>
                {profile.totalCoinsEarned}
              </strong>
            </div>
          </div>
        </div>

        {/* Self Nickname Editor + Cloud Save Shortcut */}
        {isSelf && onUpdateNickname && (
          <form className="profile-nickname-editor" onSubmit={handleSaveNickname}>
            <div className="profile-nickname-head">
              <span>✏️ {pc.nicknameLabel}</span>
              {savedFlash && <span className="profile-saved-pill">✓ {pc.savedTag}</span>}
            </div>
            <div className="profile-nickname-row">
              <input
                type="text"
                className="nickname-input"
                value={draftName}
                maxLength={16}
                onChange={(e) => setDraftName(e.target.value)}
                data-testid="profile-nickname-input"
              />
              <button
                type="button"
                className="pp-btn pp-btn-violet"
                style={{ padding: '8px 12px', fontSize: 12 }}
                onClick={handleRandomNickname}
                data-testid="profile-nickname-random"
              >
                {pc.randomBtn}
              </button>
              <button
                type="submit"
                className="pp-btn pp-btn-gold"
                style={{ padding: '8px 14px', fontSize: 12 }}
                disabled={!draftName.trim()}
                data-testid="profile-nickname-save"
              >
                {pc.saveBtn}
              </button>
              {onOpenCloudSave && (
                <button
                  type="button"
                  className="pp-btn pp-btn-glass"
                  style={{ padding: '8px 12px', fontSize: 12 }}
                  onClick={() => {
                    partyAudio.playSfx('click');
                    onClose();
                    onOpenCloudSave();
                  }}
                  data-testid="profile-cloud-btn"
                >
                  {pc.cloudBtn}
                </button>
              )}
            </div>
          </form>
        )}

        {/* Subtle Non-Intrusive PWA Install Bar (auto-hidden in standalone mode) */}
        {isSelf && !pwa.isStandalone && (
          <div className="profile-pwa-box" data-testid="profile-pwa-section">
            <div className="profile-pwa-row">
              <button
                type="button"
                className="pp-btn pp-btn-glass profile-pwa-btn"
                onClick={handlePwaInstallClick}
                data-testid="profile-pwa-install-btn"
              >
                {pc.pwaInstallBtn}
              </button>
              {pwaFeedback === 'accepted' && (
                <span className="profile-saved-pill">✓ {pc.pwaInstalledTag}</span>
              )}
            </div>
            <div className="profile-pwa-hint" data-testid="profile-pwa-hint">
              {pwaFeedback === 'manual' && !pwa.isIosSafari
                ? pc.pwaManualHint
                : pc.pwaIosHint}
            </div>
          </div>
        )}

        {/* Match History List */}
        <div className="history-section-title">
          🏆 {t.profileRecentMatches} ({profile.recentMatches.length})
        </div>

        {profile.recentMatches.length === 0 ? (
          <div className="history-empty-box">{t.historyEmpty}</div>
        ) : (
          <div className="history-list">
            {profile.recentMatches.slice(0, 20).map((m) => (
              <div key={m.id} className="history-row" data-testid={`history-row-${m.id}`}>
                <div className="history-row-top">
                  <span className={`history-rank-pill rank-${m.myPlacement}`}>
                    #{m.myPlacement}
                  </span>
                  <span className="history-mode-tag">
                    {m.mode === 'online' ? `🌐 ${t.modeOnline}` : `🎲 ${t.modeSolo}`}
                  </span>
                  <span className="history-map-tag">
                    {m.mapId === 'quantum-lab' ? `⚛️ ${t.mapQuantum}` : `🏛️ ${t.mapStarlight}`}
                  </span>
                  <span className="history-turns">R{m.turns}</span>
                  <span className="history-reward">+{m.starCoinsAwarded} 🪙</span>
                  <span className="history-date">
                    {new Date(m.timestamp).toLocaleDateString()}
                  </span>
                </div>
                <div className="history-players-strip">
                  {m.players.map((pl) => {
                    const pSkin = getSkinDef(pl.characterId, pl.skinId);
                    return (
                      <div key={pl.id} className="history-player-pill">
                        <img
                          src={getAvatarUrl(pl.characterId)}
                          alt={pl.name}
                          style={{ filter: pSkin.cssFilter }}
                          draggable={false}
                        />
                        <span>#{pl.placement}</span>
                        <strong>{pl.name}</strong>
                        <span className="muted">Lv.{pl.level}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
