import React, { useEffect, useRef, useState } from 'react';
import { CHARACTER_LIST, getCharacterDef, getSkinDef } from '../../shared/index';
import type { CharacterId, Locale, LocalizedText } from '../../shared/types';
import {
  LOCALE_LABELS,
  UI_STRINGS,
  pickText,
} from '../i18n/translations';
import {
  getAvatarUrl,
  getHudPortraitUrl,
  getLobbyBgUrl,
} from '../systems/artAssets';
import { partyAudio } from '../systems/audio';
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

const HERO_INTERACT_LINES: Record<CharacterId, LocalizedText[]> = {
  gemini: [
    {
      'zh-TW': '喵嗚～快來擲骰子陪本哈基米玩啦！',
      en: 'Nyaa~ Come roll the dice and play with me already!',
      ja: 'にゃあ～早くサイコロを振って一緒に遊ぼうよ！',
    },
    {
      'zh-TW': '哼，摸摸頭的話我就勉強幫你擲出大點數喵～',
      en: 'Hmph, give me headpats and maybe I will roll a six for you!',
      ja: 'ふんっ、頭をなでてくれたら大きい目を出してあげてもいいにゃ～',
    },
    {
      'zh-TW': '星光能量滿載！這場派對冠軍我預定了喵！',
      en: 'Starlight at full power! This party crown is totally ours!',
      ja: '星光エネルギー全開！今夜の優勝はいただきにゃ！',
    },
  ],
  chatgpt: [
    {
      'zh-TW': '哈哈～交給龍娘姊姊吧，今天也要玩得開心喔～',
      en: 'Haha~ Leave it to big sis! Let us make today a blast!',
      ja: 'ふふっ、お姉ちゃんに任せて！今日もめいっぱい楽しもうね～',
    },
    {
      'zh-TW': '龍翼展開！好運一定會站在我們這邊呢～',
      en: 'Wings unfurled! Good fortune is definitely on our side today!',
      ja: '白銀の翼を展開！幸運はきっと私たちの味方だよ～',
    },
    {
      'zh-TW': '別急別急，準備好就一起出發奪星吧！',
      en: 'No rush at all—whenever you are ready, let us go claim the stars!',
      ja: '慌てなくて大丈夫、準備ができたら一緒に星を集めに行こうね！',
    },
  ],
  claude: [
    {
      'zh-TW': '嗯～已經幫你推演好最優雅的奪星路線了喔。',
      en: 'Mm~ I have already mapped out the most graceful route to victory.',
      ja: 'うん～一番スマートな勝利ルートをもう計算しておいたわ。',
    },
    {
      'zh-TW': '慢慢來就好，我們一起穩穩拿下這局吧呢～',
      en: 'Take your time—we will win this match together with poise.',
      ja: '焦らなくていいのよ、二人でじっくり勝利を掴みましょうね～',
    },
    {
      'zh-TW': '在星光神殿裡小憩片刻，也很愜意呀。',
      en: 'Pausing for a quiet moment under the starlight feels lovely.',
      ja: '星光の神殿で少しひと息つくのも、素敵ですね。',
    },
  ],
  grok: [
    {
      'zh-TW': '嘿，準備好把整座棋盤攪得天翻地覆了嗎？',
      en: 'Hey, ready to turn this whole board upside down?',
      ja: 'ねえ、この盤面をめちゃくちゃにする準備はできてる？',
    },
    {
      'zh-TW': '規矩就是拿來打破的，跟我來場最狂的對決吧！',
      en: 'Rules are meant to be broken—let us start the wildest duel!',
      ja: 'ルールなんて壊すためにあるのよ、最高に派手にいこう！',
    },
    {
      'zh-TW': '瞄準目標！這一局的星幣全都歸我們啦！',
      en: 'Locked on target! Every single star coin on this board is ours!',
      ja: 'ロックオン完了！この試合のスターコインは全部いただくわ！',
    },
  ],
  deepseek: [
    {
      'zh-TW': '勝率已計算完成：99.8%，隨時可以出發。',
      en: 'Win probability computed: 99.8%. Ready to deploy on your mark.',
      ja: '勝率算出完了：99.8%。いつでも出撃可能です。',
    },
    {
      'zh-TW': '輕輕點我就好……深海算力已為你加碼。',
      en: 'A gentle tap is plenty... deep-sea compute boosted for you.',
      ja: 'そっと触れるだけで十分ですよ……深海演算を強化しました。',
    },
    {
      'zh-TW': '零浪費路徑規劃完畢，直奔最高效率奪冠。',
      en: 'Zero-waste trajectory locked. Proceeding to optimal victory.',
      ja: '無駄のない最短ルートを設定済み。最速で頂点へ向かいましょう。',
    },
  ],
};

const IDLE_MOTES = [
  { left: '16%', delay: '0s', dur: '4.4s', size: 7 },
  { left: '29%', delay: '1.1s', dur: '5.1s', size: 5 },
  { left: '44%', delay: '2.3s', dur: '4.8s', size: 8 },
  { left: '61%', delay: '0.6s', dur: '5.3s', size: 6 },
  { left: '75%', delay: '1.8s', dur: '4.5s', size: 7 },
  { left: '84%', delay: '2.9s', dur: '5.0s', size: 5 },
];

const TAP_SPARK_ANGLES = [
  { dx: '-76px', dy: '-64px', scale: 1.15 },
  { dx: '-42px', dy: '-96px', scale: 0.9 },
  { dx: '0px', dy: '-108px', scale: 1.25 },
  { dx: '46px', dy: '-92px', scale: 0.95 },
  { dx: '78px', dy: '-58px', scale: 1.1 },
  { dx: '-86px', dy: '-16px', scale: 0.85 },
  { dx: '88px', dy: '-12px', scale: 0.85 },
  { dx: '22px', dy: '-62px', scale: 1.0 },
];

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

  const [tapBurstSeq, setTapBurstSeq] = useState(0);
  const [tapMotion, setTapMotion] = useState<'boing' | 'wiggle'>('boing');
  const [speechBubble, setSpeechBubble] = useState<{
    seq: number;
    charId: CharacterId;
    lineIdx: number;
  } | null>(null);
  const tapCountRef = useRef<Record<CharacterId, number>>({
    gemini: 0,
    chatgpt: 0,
    claude: 0,
    grok: 0,
    deepseek: 0,
  });
  const bubbleTimerRef = useRef<number | null>(null);

  // Preload all 5 transparent lobby hero portraits so switching is 0-latency
  useEffect(() => {
    for (const ch of CHARACTER_LIST) {
      const img = new Image();
      img.src = getHudPortraitUrl(ch.id);
    }
  }, []);

  // Clear previous character's speech bubble when switching characters
  useEffect(() => {
    if (speechBubble && speechBubble.charId !== selectedCharacter) {
      setSpeechBubble(null);
    }
  }, [selectedCharacter, speechBubble]);

  useEffect(() => {
    return () => {
      if (bubbleTimerRef.current !== null) {
        window.clearTimeout(bubbleTimerRef.current);
      }
    };
  }, []);

  const handleTapHero = () => {
    partyAudio.unlock();
    const nextCount = (tapCountRef.current[selectedCharacter] ?? 0) + 1;
    tapCountRef.current[selectedCharacter] = nextCount;
    const lines = HERO_INTERACT_LINES[selectedCharacter];
    const lineIdx = (nextCount - 1) % lines.length;
    const nextSeq = tapBurstSeq + 1;

    setTapMotion(nextCount % 2 === 1 ? 'boing' : 'wiggle');
    setTapBurstSeq(nextSeq);
    setSpeechBubble({ seq: nextSeq, charId: selectedCharacter, lineIdx });
    partyAudio.playSfx(nextCount % 3 === 0 ? 'event' : 'hop');

    if (bubbleTimerRef.current !== null) {
      window.clearTimeout(bubbleTimerRef.current);
    }
    bubbleTimerRef.current = window.setTimeout(() => {
      setSpeechBubble((prev) => (prev?.seq === nextSeq ? null : prev));
    }, 2600);
  };

  const bubbleText =
    speechBubble && speechBubble.charId === selectedCharacter
      ? pickText(
          HERO_INTERACT_LINES[selectedCharacter][speechBubble.lineIdx],
          locale,
        )
      : null;

  const portraitFilter =
    activeSkin.cssFilter && activeSkin.cssFilter !== 'none'
      ? `${activeSkin.cssFilter} drop-shadow(0 12px 26px ${activeSkin.auraColor}66)`
      : `drop-shadow(0 12px 26px ${activeSkin.auraColor}66)`;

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

        {/* Center Interactive Character Showcase Stage */}
        <section
          className={`lobby-hero-showcase tier-${activeSkin.tier}`}
          style={
            {
              '--hero-aura': activeSkin.auraColor,
              '--hero-accent': activeDef.accentColor,
            } as React.CSSProperties
          }
          aria-label={pickText(activeDef.name, locale)}
        >
          {/* Ambient Character-Colored Starlight Halo, Orbit Rings & Drifting Motes */}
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

          {/* Non-blocking Cute Speech Bubble on Tap */}
          {bubbleText && speechBubble && (
            <div
              key={speechBubble.seq}
              className="lobby-hero-bubble"
              role="status"
              aria-live="polite"
              data-testid="lobby-hero-bubble"
            >
              <span className="lobby-hero-bubble-name">
                {activeSkin.emblem} {pickText(activeDef.name, locale)}
              </span>
              <span className="lobby-hero-bubble-text">{bubbleText}</span>
            </div>
          )}

          {/* Clickable Transparent Portrait with Smooth Switch + Idle Breathing + Tap Bounce */}
          <button
            type="button"
            className="lobby-hero-trigger"
            onClick={handleTapHero}
            data-testid="lobby-hero-stage"
            aria-label={pickText(activeDef.name, locale)}
          >
            {/* Tap Starlight Spark Burst */}
            {tapBurstSeq > 0 && (
              <div
                key={`spark-${tapBurstSeq}`}
                className="lobby-tap-sparks"
                aria-hidden="true"
                data-testid="lobby-tap-sparks"
              >
                {TAP_SPARK_ANGLES.map((sp, i) => (
                  <span
                    key={i}
                    className="lobby-tap-spark"
                    style={
                      {
                        '--spark-dx': sp.dx,
                        '--spark-dy': sp.dy,
                        '--spark-scale': sp.scale,
                      } as React.CSSProperties
                    }
                  >
                    ✦
                  </span>
                ))}
              </div>
            )}

            <div
              key={selectedCharacter}
              className="lobby-hero-enter"
            >
              <div
                key={`tap-${tapBurstSeq}`}
                className={`lobby-hero-motion ${tapBurstSeq > 0 ? `is-${tapMotion}` : ''}`}
              >
                <img
                  className="lobby-hero-portrait"
                  src={getHudPortraitUrl(selectedCharacter)}
                  alt={pickText(activeDef.name, locale)}
                  style={{ filter: portraitFilter }}
                  draggable={false}
                  data-testid="lobby-hero-portrait"
                />
              </div>
            </div>
          </button>
        </section>

        {/* Minimalist Starry Temple Overlay Menu Dock */}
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
