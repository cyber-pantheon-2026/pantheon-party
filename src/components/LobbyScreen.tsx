import React, { useEffect, useRef, useState } from 'react';
import { CHARACTER_LIST, getCharacterDef, getSkinDef } from '../../shared/index';
import type { CharacterId, Locale } from '../../shared/types';
import {
  LOCALE_LABELS,
  UI_STRINGS,
  pickText,
} from '../i18n/translations';
import {
  getAvatarUrl,
  getHudPortraitUrl,
  getLobbyBgUrl,
  getLobbyBgVideoUrl,
  getLobbyVideoUrl,
  type LobbyVideoMood,
} from '../systems/artAssets';
import { partyAudio } from '../systems/audio';
import { getEquippedSkin, type PartySaveData } from '../systems/saveManager';
import type { SoloMatchSnapshot } from '../systems/soloMatchSave';
import { partyVoice } from '../systems/voicePlayer';

interface LobbyScreenProps {
  locale: Locale;
  selectedCharacter: CharacterId;
  save: PartySaveData;
  soloSave: SoloMatchSnapshot | null;
  muted: boolean;
  fxMuted: boolean;
  voiceMuted: boolean;
  v2ArtRevision: number;
  onChangeLocale: (locale: Locale) => void;
  onSelectCharacter: (id: CharacterId) => void;
  onStartSolo: () => void;
  onResumeSolo: () => void;
  onOpenMultiplayer: () => void;
  onOpenAiOpponents: () => void;
  onOpenMatchSettings: () => void;
  onOpenSkinShop: () => void;
  onOpenHistory: () => void;
  onOpenRules: () => void;
  onOpenCloudSave: () => void;
  onToggleMute: () => void;
  onToggleFxMute: () => void;
  onToggleVoiceMute: () => void;
}

const LOCALES: Locale[] = ['zh-TW', 'en', 'ja'];

const IDLE_MOTES = [
  { left: '16%', delay: '0s', dur: '4.4s', size: 7 },
  { left: '29%', delay: '1.1s', dur: '5.1s', size: 5 },
  { left: '44%', delay: '2.3s', dur: '4.8s', size: 8 },
  { left: '61%', delay: '0.6s', dur: '5.3s', size: 6 },
  { left: '75%', delay: '1.8s', dur: '4.5s', size: 7 },
  { left: '84%', delay: '2.9s', dur: '5.0s', size: 5 },
];

/** Crisp Custom Astral SVG Icons for Icon-Only Top Utility Bar */
const IconProfile = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M4.5 20c1.4-3.8 4.4-5.5 7.5-5.5s6.1 1.7 7.5 5.5" />
  </svg>
);

const IconRules = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 0 4 21.5z" />
    <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5a2.5 2.5 0 0 1 2.5 1.5z" />
  </svg>
);

const IconCloud = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 18h10a4 4 0 0 0 .8-7.92A5.5 5.5 0 0 0 7.2 8.7 3.8 3.8 0 0 0 7 18z" />
    <path d="M12 11v5m-2-2 2 2 2-2" />
  </svg>
);

const IconBgm = ({ muted }: { muted: boolean }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 18V6l10-2v12" />
    <circle cx="6.5" cy="18" r="2.5" />
    <circle cx="16.5" cy="16" r="2.5" />
    {muted && <line x1="3" y1="3" x2="21" y2="21" stroke="#fb7185" strokeWidth="2.4" />}
  </svg>
);

const IconSfx = ({ muted }: { muted: boolean }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polygon points="4 10 8 10 13 5.5 13 18.5 8 14 4 14 4 10" />
    {muted ? (
      <>
        <line x1="16.5" y1="9" x2="21" y2="15" stroke="#fb7185" strokeWidth="2.2" />
        <line x1="21" y1="9" x2="16.5" y2="15" stroke="#fb7185" strokeWidth="2.2" />
      </>
    ) : (
      <>
        <path d="M16.5 8.8a5 5 0 0 1 0 6.4" />
        <path d="M19 6.2a8.5 8.5 0 0 1 0 11.6" />
      </>
    )}
  </svg>
);

const IconVoice = ({ muted }: { muted: boolean }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" />
    <line x1="12" y1="18" x2="12" y2="21" />
    <line x1="8.5" y1="21" x2="15.5" y2="21" />
    {muted && <line x1="3" y1="3" x2="21" y2="21" stroke="#fb7185" strokeWidth="2.4" />}
  </svg>
);

const IconGlobe = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <ellipse cx="12" cy="12" rx="4" ry="9" />
    <line x1="3" y1="12" x2="21" y2="12" />
  </svg>
);

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  locale,
  selectedCharacter,
  save,
  soloSave,
  muted,
  fxMuted,
  voiceMuted,
  v2ArtRevision,
  onChangeLocale,
  onSelectCharacter,
  onStartSolo,
  onResumeSolo,
  onOpenMultiplayer,
  onOpenAiOpponents,
  onOpenMatchSettings,
  onOpenSkinShop,
  onOpenHistory,
  onOpenRules,
  onOpenCloudSave,
  onToggleMute,
  onToggleFxMute,
  onToggleVoiceMute,
}) => {
  const t = UI_STRINGS[locale];
  const activeDef = getCharacterDef(selectedCharacter);
  const activeSkin = getSkinDef(
    selectedCharacter,
    getEquippedSkin(save, selectedCharacter),
  );
  const mapLabel =
    save.matchSettings.mapId === 'quantum-lab' ? t.mapQuantum : t.mapStarlight;

  const [displayedChar, setDisplayedChar] = useState<CharacterId>(selectedCharacter);
  const [activeReaction, setActiveReaction] = useState<'none' | 'click_like' | 'click_dislike'>('none');
  const [videoFailed, setVideoFailed] = useState<Partial<Record<CharacterId, boolean>>>({});
  const [bgVideoFailed, setBgVideoFailed] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  const [showMobileHeroModal, setShowMobileHeroModal] = useState(false);
  const [showMobileSoloModal, setShowMobileSoloModal] = useState(false);
  const soloHeroLabel = soloSave
    ? pickText(getCharacterDef(soloSave.summary.heroId).name, locale)
    : '';
  const [speechBubble, setSpeechBubble] = useState<{
    seq: number;
    charId: CharacterId;
    text: string;
    mood: LobbyVideoMood;
  } | null>(null);

  const tapCountRef = useRef<Record<CharacterId, number>>({
    gemini: 0,
    chatgpt: 0,
    claude: 0,
    grok: 0,
    deepseek: 0,
  });
  const bubbleTimerRef = useRef<number | null>(null);
  const idleVideoRefs = useRef<Partial<Record<CharacterId, HTMLVideoElement | null>>>({});
  const readyIdleRef = useRef<Partial<Record<CharacterId, boolean>>>({});
  const likeVideoRef = useRef<HTMLVideoElement | null>(null);
  const dislikeVideoRef = useRef<HTMLVideoElement | null>(null);
  const pendingReactionRef = useRef<'none' | 'click_like' | 'click_dislike'>('none');
  const reactionSeqRef = useRef<number>(0);
  const reactionFallbackTimerRef = useRef<number | null>(null);
  const prevCharRef = useRef<CharacterId>(selectedCharacter);

  // Preload voice manifest on mount
  useEffect(() => {
    void partyVoice.preloadManifest();
  }, []);

  // Zero-flash character switch: hold outgoing displayedChar visible until incoming idle frame 0 is decoded!
  useEffect(() => {
    reactionSeqRef.current += 1;
    if (reactionFallbackTimerRef.current !== null) {
      window.clearTimeout(reactionFallbackTimerRef.current);
      reactionFallbackTimerRef.current = null;
    }
    setActiveReaction('none');
    pendingReactionRef.current = 'none';

    const incomingVid = idleVideoRefs.current[selectedCharacter];
    if (incomingVid) {
      incomingVid.playbackRate = 1.0;
      void incomingVid.play().catch(() => {});
    }

    if (
      readyIdleRef.current[selectedCharacter] ||
      (incomingVid && incomingVid.readyState >= 2) ||
      videoFailed[selectedCharacter]
    ) {
      setDisplayedChar(selectedCharacter);
    } else if (incomingVid) {
      // Wait for decoded frame before swapping so there is ZERO blank frame
      const commitSwap = () => {
        readyIdleRef.current[selectedCharacter] = true;
        setDisplayedChar(selectedCharacter);
      };
      incomingVid.addEventListener('loadeddata', commitSwap, { once: true });
      incomingVid.addEventListener('playing', commitSwap, { once: true });
      const fallbackId = window.setTimeout(commitSwap, 450);
      return () => {
        incomingVid.removeEventListener('loadeddata', commitSwap);
        incomingVid.removeEventListener('playing', commitSwap);
        window.clearTimeout(fallbackId);
      };
    } else {
      setDisplayedChar(selectedCharacter);
    }
    return undefined;
  }, [selectedCharacter, videoFailed]);

  // Pause non-displayed idle videos to save GPU/CPU while keeping their decoded frame 0 hot in memory
  useEffect(() => {
    for (const ch of CHARACTER_LIST) {
      const v = idleVideoRefs.current[ch.id];
      if (!v) continue;
      if (ch.id === displayedChar || ch.id === selectedCharacter) {
        v.playbackRate = 1.0;
        if (v.paused) void v.play().catch(() => {});
      } else if (!v.paused && v.readyState >= 2) {
        v.pause();
      }
    }
  }, [displayedChar, selectedCharacter]);

  // Play greeting voice & toast when switching character
  useEffect(() => {
    if (prevCharRef.current !== selectedCharacter) {
      prevCharRef.current = selectedCharacter;
      const variant = partyVoice.play(selectedCharacter, 'lobby_greet', { force: true });
      const text = partyVoice.getLine(selectedCharacter, 'lobby_greet', locale, variant);
      const seq = Date.now();
      setSpeechBubble({ seq, charId: selectedCharacter, text, mood: 'idle' });
      if (bubbleTimerRef.current !== null) window.clearTimeout(bubbleTimerRef.current);
      bubbleTimerRef.current = window.setTimeout(() => {
        setSpeechBubble((prev) => (prev?.seq === seq ? null : prev));
      }, 2800);
    }
  }, [selectedCharacter, locale]);

  useEffect(() => {
    return () => {
      if (bubbleTimerRef.current !== null) {
        window.clearTimeout(bubbleTimerRef.current);
      }
      if (reactionFallbackTimerRef.current !== null) {
        window.clearTimeout(reactionFallbackTimerRef.current);
      }
    };
  }, []);

  const revealReactionWhenPainted = (
    vid: HTMLVideoElement,
    mood: 'click_like' | 'click_dislike',
    seq: number,
  ) => {
    let settled = false;
    const commit = () => {
      if (settled) return;
      settled = true;
      if (reactionFallbackTimerRef.current !== null) {
        window.clearTimeout(reactionFallbackTimerRef.current);
        reactionFallbackTimerRef.current = null;
      }
      if (reactionSeqRef.current === seq && pendingReactionRef.current === mood) {
        setActiveReaction(mood);
      }
    };
    const rVfc = (
      vid as HTMLVideoElement & {
        requestVideoFrameCallback?: (cb: () => void) => number;
      }
    ).requestVideoFrameCallback;
    if (vid.readyState >= 2 && typeof rVfc === 'function') {
      rVfc.call(vid, commit);
      reactionFallbackTimerRef.current = window.setTimeout(commit, 140);
    } else if (vid.readyState >= 2) {
      requestAnimationFrame(commit);
    } else {
      vid.addEventListener('playing', commit, { once: true });
      vid.addEventListener('canplay', commit, { once: true });
      reactionFallbackTimerRef.current = window.setTimeout(commit, 320);
    }
  };

  const handleTapHero = () => {
    partyAudio.unlock();
    const charId = displayedChar;
    const nextCount = (tapCountRef.current[charId] ?? 0) + 1;
    tapCountRef.current[charId] = nextCount;

    // 2/3 like, 1/3 playful dislike reaction
    const nextMood: 'click_like' | 'click_dislike' =
      nextCount % 3 === 0 ? 'click_dislike' : 'click_like';
    const cue = nextMood === 'click_dislike' ? 'lobby_dislike' : 'lobby_like';

    // Keep idle video playing underneath; atomically swap layers once frame 0 of reaction is painted!
    const targetVid = nextMood === 'click_dislike' ? dislikeVideoRef.current : likeVideoRef.current;
    const otherVid = nextMood === 'click_dislike' ? likeVideoRef.current : dislikeVideoRef.current;
    if (otherVid && !otherVid.paused) {
      otherVid.pause();
    }
    if (targetVid) {
      const nextSeq = reactionSeqRef.current + 1;
      reactionSeqRef.current = nextSeq;
      pendingReactionRef.current = nextMood;
      targetVid.playbackRate = 1.0;
      try {
        targetVid.currentTime = 0;
      } catch {
        // Ignore seek error before metadata loads
      }
      void targetVid.play().catch(() => {});
      revealReactionWhenPainted(targetVid, nextMood, nextSeq);
    }

    const variant = partyVoice.play(charId, cue, { force: true });

    const text = partyVoice.getLine(charId, cue, locale, variant);
    const seq = Date.now();
    setSpeechBubble({ seq, charId, text, mood: nextMood });

    if (bubbleTimerRef.current !== null) {
      window.clearTimeout(bubbleTimerRef.current);
    }
    bubbleTimerRef.current = window.setTimeout(() => {
      setSpeechBubble((prev) => (prev?.seq === seq ? null : prev));
    }, 3200);
  };

  const handleCycleLocale = () => {
    partyAudio.unlock();
    partyAudio.playSfx('click');
    const idx = LOCALES.indexOf(locale);
    onChangeLocale(LOCALES[(idx + 1) % LOCALES.length]);
  };

  const heroFilter =
    activeSkin.cssFilter && activeSkin.cssFilter !== 'none'
      ? `${activeSkin.cssFilter} drop-shadow(0 14px 32px ${activeSkin.auraColor}55)`
      : `drop-shadow(0 14px 32px ${activeSkin.auraColor}55)`;

  return (
    <div
      className="lobby-root lobby-split-v2"
      data-testid="lobby-screen"
      data-v2-rev={v2ArtRevision}
    >
      {!bgVideoFailed ? (
        <video
          className="lobby-bg-img lobby-bg-video"
          src={getLobbyBgVideoUrl()}
          poster={getLobbyBgUrl()}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          aria-hidden="true"
          data-testid="lobby-bg-video"
          onError={() => setBgVideoFailed(true)}
        />
      ) : (
        <img
          className="lobby-bg-img"
          src={getLobbyBgUrl()}
          alt=""
          draggable={false}
        />
      )}
      <div className="lobby-bg-vignette minimal" />

      <div className="lobby-split-shell">
        {/* Evenly Distributed Top Utility Bar (NO top-left Game Title on PC; ICON-ONLY utility medallions!) */}
        <header className="lobby-topbar-v2" data-testid="lobby-topbar">
          <div className="lobby-topbar-group left">
            <button
              type="button"
              className="astral-profile-chip"
              onClick={onOpenHistory}
              data-testid="lobby-profile-btn"
              title={t.profileTitle}
              aria-label={t.profileTitle}
            >
              <span className="astral-profile-avatar">
                <img
                  src={getAvatarUrl(selectedCharacter)}
                  alt=""
                  draggable={false}
                />
              </span>
              <span className="astral-profile-name">
                {save.playerName?.trim() || pickText(activeDef.name, locale)}
              </span>
            </button>

            <div className="skin-wallet-pill compact astral-wallet" data-testid="lobby-wallet">
              <span>🪙</span>
              <strong>{save.starCoins.toLocaleString()}</strong>
            </div>
          </div>

          {/* Evenly Spaced Redesigned Icon-Only Utility Medallions (ZERO text labels!) */}
          <nav className="lobby-topbar-group right astral-icon-bar" aria-label="Utilities">
            <button
              type="button"
              className="astral-icon-btn"
              onClick={handleCycleLocale}
              title={`Language: ${LOCALE_LABELS[locale]}`}
              aria-label={`Language: ${LOCALE_LABELS[locale]}`}
              data-testid="lobby-locale-cycle-btn"
            >
              <IconGlobe />
              <span className="astral-icon-badge">{locale === 'zh-TW' ? '繁' : locale === 'ja' ? '日' : 'EN'}</span>
            </button>

            <button
              type="button"
              className="astral-icon-btn"
              onClick={onOpenHistory}
              title={t.profileTitle}
              aria-label={t.profileTitle}
              data-testid="lobby-history-btn"
            >
              <IconProfile />
            </button>

            <button
              type="button"
              className="astral-icon-btn"
              onClick={onOpenRules}
              title={t.rulesBtn}
              aria-label={t.rulesBtn}
              data-testid="lobby-rules-btn"
            >
              <IconRules />
            </button>

            <button
              type="button"
              className="astral-icon-btn"
              onClick={onOpenCloudSave}
              title={t.cloudSaveBtn}
              aria-label={t.cloudSaveBtn}
              data-testid="lobby-cloud-btn"
            >
              <IconCloud />
            </button>

            <button
              type="button"
              className={`astral-icon-btn ${muted ? 'is-off' : 'is-on'}`}
              onClick={onToggleMute}
              title={muted ? `${t.bgmLabel}: OFF` : `${t.bgmLabel}: ON`}
              aria-label={t.bgmLabel}
              data-testid="lobby-mute-btn"
            >
              <IconBgm muted={muted} />
            </button>

            <button
              type="button"
              className={`astral-icon-btn ${fxMuted ? 'is-off' : 'is-on'}`}
              onClick={onToggleFxMute}
              title={fxMuted ? t.fxOff : t.fxOn}
              aria-label={t.fxLabel}
              data-testid="lobby-fx-mute-btn"
            >
              <IconSfx muted={fxMuted} />
            </button>

            <button
              type="button"
              className={`astral-icon-btn ${voiceMuted ? 'is-off' : 'is-on'}`}
              onClick={onToggleVoiceMute}
              title={voiceMuted ? t.voiceOff : t.voiceOn}
              aria-label={t.voiceLabel}
              data-testid="lobby-voice-mute-btn"
            >
              <IconVoice muted={voiceMuted} />
            </button>
          </nav>
        </header>

        {/* 3-Column PC Split Grid: LEFT (Hero Roster & Info) | CENTER (Full-Body Unclipped Animated Hero) | RIGHT (Mode / Settings / Deploy) */}
        <main className="lobby-split-main">
          {/* LEFT PANEL: Hero Roster + Active Hero Skill & Stats + Skin Shop */}
          <aside className="temple-panel lobby-side-panel lobby-side-left">
            <div className="temple-corner tl" />
            <div className="temple-corner tr" />
            <div className="temple-corner bl" />
            <div className="temple-corner br" />

            <div className="lobby-side-heading">
              <span>✦ {t.selectCharacter}</span>
            </div>

            <div className="lobby-roster-grid">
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

            <div className="lobby-hero-card">
              <div className="lobby-hero-card-top">
                <strong style={{ color: activeSkin.auraColor }}>
                  {pickText(activeDef.name, locale)}
                </strong>
                <span className="kv-char-title">
                  {pickText(activeDef.title, locale)}
                </span>
              </div>

              <div className="lobby-hero-stats-row">
                <span>❤️ {activeDef.maxHp}</span>
                <span>⚔️ {activeDef.atk >= 0 ? `+${activeDef.atk}` : activeDef.atk}</span>
                <span>🛡️ {activeDef.def >= 0 ? `+${activeDef.def}` : activeDef.def}</span>
                <span>💨 {activeDef.eva >= 0 ? `+${activeDef.eva}` : activeDef.eva}</span>
              </div>

              <div className="lobby-hero-skill-box">
                <div className="kv-skill-pill">
                  ⚡ {pickText(activeDef.activeSkillName, locale)}
                </div>
                <p className="lobby-hero-skill-desc">
                  {pickText(activeDef.activeSkillDesc, locale)}
                </p>
              </div>
            </div>

            <button
              type="button"
              className="kv-tool-btn gold-accent"
              onClick={onOpenSkinShop}
              data-testid="lobby-skin-shop-btn"
            >
              <span>✨ {t.skinShopBtn}</span>
              <span className="kv-tool-sub">
                {activeSkin.emblem} {pickText(activeSkin.name, locale)}
              </span>
            </button>
          </aside>

          {/* CENTER STAGE: Full-Body Unobstructed Google Flow 60fps Transparent WebM Hero */}
          <section
            className={`lobby-center-hero tier-${activeSkin.tier} char-${selectedCharacter}`}
            style={
              {
                '--hero-aura': activeSkin.auraColor,
                '--hero-accent': activeDef.accentColor,
              } as React.CSSProperties
            }
            aria-label={pickText(activeDef.name, locale)}
          >
            <div className="lobby-hero-fx" aria-hidden="true">
              <div className="lobby-hero-halo" />
              <div className="lobby-hero-orbit orbit-outer" />
              <div className="lobby-hero-orbit orbit-inner" />
              <div className="lobby-hero-motes">
                {IDLE_MOTES.map((m, idx) => (
                  <span
                    key={idx}
                    className="lobby-hero-mote"
                    style={
                      {
                        left: m.left,
                        width: `${m.size}px`,
                        height: `${m.size}px`,
                        animationDelay: m.delay,
                        animationDuration: m.dur,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              className="lobby-hero-video-btn"
              onClick={handleTapHero}
              data-testid="lobby-hero-stage"
              data-displayed-char={displayedChar}
              data-reaction={activeReaction}
              aria-label={pickText(activeDef.name, locale)}
            >
              {/* Double-Buffered Preloaded Idle Video Pool (ALL 5 heroes preloaded -> ZERO blank flash on switch!) */}
              {CHARACTER_LIST.map((ch) => {
                const isShown = ch.id === displayedChar;
                const chSkin = getSkinDef(ch.id, getEquippedSkin(save, ch.id));
                const chFilter =
                  chSkin.cssFilter && chSkin.cssFilter !== 'none'
                    ? `${chSkin.cssFilter} drop-shadow(0 14px 32px ${chSkin.auraColor}55)`
                    : `drop-shadow(0 14px 32px ${chSkin.auraColor}55)`;
                const hideIdleForReaction = isShown && activeReaction !== 'none';

                return !videoFailed[ch.id] ? (
                  <video
                    key={`idle-${ch.id}`}
                    ref={(el) => {
                      idleVideoRefs.current[ch.id] = el;
                    }}
                    className={`lobby-hero-video lobby-hero-layer-idle char-vid-${ch.id} ${
                      isShown && !hideIdleForReaction ? 'is-visible' : 'is-hidden'
                    }`}
                    src={getLobbyVideoUrl(ch.id, 'idle')}
                    autoPlay={ch.id === selectedCharacter}
                    loop
                    muted
                    playsInline
                    preload="auto"
                    style={{ filter: chFilter }}
                    onLoadedData={() => {
                      readyIdleRef.current[ch.id] = true;
                    }}
                    onError={() =>
                      setVideoFailed((prev) => ({ ...prev, [ch.id]: true }))
                    }
                    data-testid={isShown ? 'lobby-hero-video' : `lobby-idle-${ch.id}`}
                  />
                ) : isShown ? (
                  <img
                    key={`fallback-${ch.id}`}
                    className="lobby-hero-video is-visible"
                    src={getHudPortraitUrl(ch.id)}
                    alt={pickText(activeDef.name, locale)}
                    style={{ filter: chFilter }}
                    draggable={false}
                    data-testid="lobby-hero-portrait"
                  />
                ) : null;
              })}

              {/* Stacked Preloaded Click-Like Reaction Layer (painted directly over idle -> 0ms blank flash!) */}
              {!videoFailed[displayedChar] && (
                <>
                  <video
                    key={`like-${displayedChar}`}
                    ref={likeVideoRef}
                    className={`lobby-hero-video lobby-hero-layer-react char-vid-${displayedChar} ${
                      activeReaction === 'click_like' ? 'is-visible' : 'is-hidden'
                    }`}
                    src={getLobbyVideoUrl(displayedChar, 'click_like')}
                    muted
                    playsInline
                    preload="auto"
                    style={{ filter: heroFilter }}
                    onEnded={() => {
                      pendingReactionRef.current = 'none';
                      setActiveReaction('none');
                    }}
                    data-testid="lobby-hero-react-like"
                  />

                  <video
                    key={`dislike-${displayedChar}`}
                    ref={dislikeVideoRef}
                    className={`lobby-hero-video lobby-hero-layer-react char-vid-${displayedChar} ${
                      activeReaction === 'click_dislike' ? 'is-visible' : 'is-hidden'
                    }`}
                    src={getLobbyVideoUrl(displayedChar, 'click_dislike')}
                    muted
                    playsInline
                    preload="auto"
                    style={{ filter: heroFilter }}
                    onEnded={() => {
                      pendingReactionRef.current = 'none';
                      setActiveReaction('none');
                    }}
                    data-testid="lobby-hero-react-dislike"
                  />
                </>
              )}
            </button>

            {speechBubble && speechBubble.charId === selectedCharacter && (
              <div
                key={speechBubble.seq}
                className={`lobby-subtitle-toast mood-${speechBubble.mood}`}
                role="status"
                aria-live="polite"
                data-testid="lobby-hero-bubble"
              >
                <span className="lobby-hero-bubble-name">
                  {activeSkin.emblem} {pickText(activeDef.name, locale)}
                </span>
                <span className="lobby-hero-bubble-text">{speechBubble.text}</span>
              </div>
            )}

            {/* MOBILE-ONLY Compact Floating Left & Right Side Rails (hidden on Desktop >900px) */}
            <div className="mobile-side-rail left" aria-label="Character Controls">
              <button
                type="button"
                className="mobile-rail-pill"
                onClick={() => {
                  partyAudio.unlock();
                  partyAudio.playSfx('click');
                  setShowMobileHeroModal(true);
                }}
                data-testid="mobile-hero-picker-btn"
              >
                <span className="mobile-rail-icon">👥</span>
                <span className="mobile-rail-label">{t.mobileHeroBtn}</span>
              </button>

              <button
                type="button"
                className="mobile-rail-pill gold"
                onClick={onOpenSkinShop}
                data-testid="mobile-skin-shop-btn"
              >
                <span className="mobile-rail-icon">✨</span>
                <span className="mobile-rail-label">{t.mobileSkinBtn}</span>
              </button>
            </div>

            <div className="mobile-side-rail right" aria-label="Match Controls">
              <button
                type="button"
                className="mobile-rail-pill"
                onClick={onOpenAiOpponents}
                data-testid="mobile-ai-opponents-btn"
              >
                <span className="mobile-rail-icon">🤖</span>
                <span className="mobile-rail-label">{t.mobileRivalsBtn}</span>
              </button>

              <button
                type="button"
                className="mobile-rail-pill"
                onClick={onOpenMatchSettings}
                data-testid="mobile-match-settings-btn"
              >
                <span className="mobile-rail-icon">⚙️</span>
                <span className="mobile-rail-label">{t.mobileRulesBtn}</span>
              </button>
            </div>
          </section>

          {/* RIGHT PANEL: Mode CTAs + Board/Match Settings + AI Opponents (Desktop >900px) */}
          <aside className="temple-panel lobby-side-panel lobby-side-right">
            <div className="temple-corner tl" />
            <div className="temple-corner tr" />
            <div className="temple-corner bl" />
            <div className="temple-corner br" />

            <div className="lobby-side-heading">
              <span>🎲 {t.modeSolo} / {t.modeOnline}</span>
            </div>

            <div className="lobby-right-ctas">
              {soloSave && (
                <button
                  type="button"
                  className="pp-btn pp-btn-emerald cta-resume-btn"
                  onClick={onResumeSolo}
                  data-testid="desktop-resume-solo-btn"
                >
                  <span>▶ {t.resumeSoloBtn}（R{soloSave.summary.turn} · {soloHeroLabel}）</span>
                  <span className="cta-resume-sub">
                    Lv.{soloSave.summary.level} · 🪙 {soloSave.summary.coins}
                  </span>
                </button>
              )}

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

            <div className="lobby-right-tools">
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
                  {mapLabel} · {save.matchSettings.levelUpCostMultiplier}× ·{' '}
                  {save.matchSettings.bossEnabled ? 'Boss ON' : 'Boss OFF'}
                </span>
              </button>

              <div className="lobby-career-mini">
                <div>
                  <span>{t.careerMatches}</span>
                  <strong>{save.career.matchesPlayed}</strong>
                </div>
                <div>
                  <span>{t.careerWins}</span>
                  <strong style={{ color: '#5ef2a8' }}>{save.career.wins}</strong>
                </div>
                <div>
                  <span>{t.careerCoins}</span>
                  <strong style={{ color: '#fbbf24' }}>{save.career.totalCoinsEarned}</strong>
                </div>
              </div>
            </div>
          </aside>
        </main>

        {/* MOBILE-ONLY Pinned Bottom 50% / 50% Primary CTA Row (Title ONLY — ZERO subtitle text!) */}
        <footer className="mobile-bottom-ctas" data-testid="mobile-bottom-ctas">
          <button
            type="button"
            className="pp-btn pp-btn-gold mobile-cta-btn"
            onClick={() => {
              if (soloSave) {
                partyAudio.unlock();
                partyAudio.playSfx('click');
                setShowMobileSoloModal(true);
              } else {
                onStartSolo();
              }
            }}
            data-testid="mobile-solo-start-btn"
          >
            <span>🎲 {t.mobileSoloBtn}</span>
            {soloSave && (
              <span className="mobile-cta-save-dot" data-testid="mobile-solo-save-badge">
                ● {t.savedBadgeShort}
              </span>
            )}
          </button>

          <button
            type="button"
            className="pp-btn pp-btn-cyan mobile-cta-btn"
            onClick={onOpenMultiplayer}
            data-testid="mobile-multiplayer-btn"
          >
            🌐 {t.mobileMultiBtn}
          </button>
        </footer>
      </div>

      {/* MOBILE SOLO RESUME vs NEW MATCH SHEET */}
      {showMobileSoloModal && soloSave && (
        <div
          className="modal-backdrop temple-backdrop mobile-hero-modal-backdrop"
          onClick={() => setShowMobileSoloModal(false)}
          data-testid="mobile-solo-resume-modal"
        >
          <div
            className="modal-card temple-panel mobile-solo-resume-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="temple-corner tl" />
            <div className="temple-corner tr" />
            <div className="temple-corner bl" />
            <div className="temple-corner br" />

            <div className="modal-header">
              <h2 className="modal-title">💾 {t.resumeSoloModalTitle}</h2>
              <button
                type="button"
                className="pp-btn pp-btn-glass"
                style={{ padding: '6px 12px' }}
                onClick={() => setShowMobileSoloModal(false)}
              >
                ✕
              </button>
            </div>

            <p className="mobile-solo-resume-desc">{t.resumeSoloModalDesc}</p>

            <div className="mobile-solo-resume-actions">
              <button
                type="button"
                className="pp-btn pp-btn-emerald"
                style={{ width: '100%', padding: '13px 16px' }}
                onClick={() => {
                  setShowMobileSoloModal(false);
                  onResumeSolo();
                }}
                data-testid="mobile-resume-solo-btn"
              >
                ▶ {t.resumeSoloBtn}（R{soloSave.summary.turn} · {soloHeroLabel}）
              </button>

              <button
                type="button"
                className="pp-btn pp-btn-gold"
                style={{ width: '100%', padding: '12px 16px' }}
                onClick={() => {
                  setShowMobileSoloModal(false);
                  onStartSolo();
                }}
                data-testid="mobile-new-solo-btn"
              >
                🎲 {t.resumeSoloNewBtn}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MOBILE HERO SELECT & SKILL MODAL */}
      {showMobileHeroModal && (
        <div
          className="modal-backdrop temple-backdrop mobile-hero-modal-backdrop"
          onClick={() => setShowMobileHeroModal(false)}
          data-testid="mobile-hero-modal"
        >
          <div
            className="modal-card temple-panel mobile-hero-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="temple-corner tl" />
            <div className="temple-corner tr" />
            <div className="temple-corner bl" />
            <div className="temple-corner br" />

            <div className="modal-header">
              <h2 className="modal-title">✦ {t.selectCharacter}</h2>
              <button
                type="button"
                className="pp-btn pp-btn-glass"
                style={{ padding: '6px 12px' }}
                onClick={() => setShowMobileHeroModal(false)}
                data-testid="mobile-hero-modal-close"
              >
                ✕
              </button>
            </div>

            <div className="mobile-hero-modal-grid">
              {CHARACTER_LIST.map((ch) => {
                const isSel = ch.id === selectedCharacter;
                const skin = getSkinDef(ch.id, getEquippedSkin(save, ch.id));
                return (
                  <button
                    key={ch.id}
                    type="button"
                    className={`kv-roster-pill ${isSel ? 'selected' : ''}`}
                    onClick={() => onSelectCharacter(ch.id)}
                    data-testid={`mobile-modal-char-${ch.id}`}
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

            <div className="lobby-hero-card">
              <div className="lobby-hero-card-top">
                <strong style={{ color: activeSkin.auraColor }}>
                  {pickText(activeDef.name, locale)}
                </strong>
                <span className="kv-char-title">
                  {pickText(activeDef.title, locale)}
                </span>
              </div>

              <div className="lobby-hero-stats-row">
                <span>❤️ {activeDef.maxHp}</span>
                <span>⚔️ {activeDef.atk >= 0 ? `+${activeDef.atk}` : activeDef.atk}</span>
                <span>🛡️ {activeDef.def >= 0 ? `+${activeDef.def}` : activeDef.def}</span>
                <span>💨 {activeDef.eva >= 0 ? `+${activeDef.eva}` : activeDef.eva}</span>
              </div>

              <div className="lobby-hero-skill-box">
                <div className="kv-skill-pill">
                  ⚡ {pickText(activeDef.activeSkillName, locale)}
                </div>
                <p className="lobby-hero-skill-desc">
                  {pickText(activeDef.activeSkillDesc, locale)}
                </p>
              </div>
            </div>

            <button
              type="button"
              className="pp-btn pp-btn-gold"
              style={{ width: '100%', padding: '11px 16px' }}
              onClick={() => setShowMobileHeroModal(false)}
            >
              ✓ {t.closeBtn}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
