import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { getCardDef, getCharacterDef } from '../../shared/index';
import type {
  CardArtSlot,
  FortuneChoiceOption,
  FortuneGrade,
  GameState,
  Locale,
} from '../../shared/types';
import { UI_STRINGS, pickText } from '../i18n/translations';
import { getCardArtUrl, getEventHostUrl } from '../systems/artAssets';
import { partyAudio } from '../systems/audio';

interface FortuneGiftModalProps {
  state: GameState;
  humanPlayerId: string;
  locale: Locale;
  speed: 1 | 2;
  v2ArtRevision: number;
  onChooseFortune: (optionIndex: 0 | 1) => void;
  onAcknowledgeFortune: () => void;
  onAcknowledgeGift: () => void;
}

const GRADE_STYLE: Record<
  FortuneGrade,
  { glow: string; badgeBg: string; border: string }
> = {
  daikichi: {
    glow: '0 0 42px rgba(250, 204, 21, 0.72)',
    badgeBg: 'linear-gradient(135deg, #fde047, #f59e0b)',
    border: '#fde047',
  },
  chukichi: {
    glow: '0 0 38px rgba(168, 85, 247, 0.65)',
    badgeBg: 'linear-gradient(135deg, #a855f7, #38bdf8)',
    border: '#c084fc',
  },
  daikyo: {
    glow: '0 0 40px rgba(244, 63, 94, 0.72)',
    badgeBg: 'linear-gradient(135deg, #f43f5e, #991b1b)',
    border: '#fb7185',
  },
};

/** Vivid pop-comic SVG fallback illustration for Fortune 2-choice cards */
const FortuneCardSvg: React.FC<{ slot: CardArtSlot; icon: string; color: string; omen: 'good' | 'risk' }> = ({
  slot,
  icon,
  color,
  omen,
}) => {
  const bgMap: Record<CardArtSlot, [string, string]> = {
    attack: ['#fb7185', '#f97316'],
    defend: ['#38bdf8', '#34d399'],
    trap: ['#f59e0b', '#dc2626'],
    heist: ['#facc15', '#ec4899'],
    move: ['#60a5fa', '#818cf8'],
    chaos: ['#a855f7', '#f472b6'],
  };
  const [c1, c2] = bgMap[slot];
  return (
    <svg className="sandwich-card-svg" viewBox="0 0 220 155" aria-hidden="true">
      <defs>
        <linearGradient id={`fsg-${slot}-${omen}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={c1} />
          <stop offset="100%" stopColor={c2} />
        </linearGradient>
      </defs>
      <rect width="220" height="155" fill={`url(#fsg-${slot}-${omen})`} />
      {/* Pop sky clouds / halftone burst */}
      <polygon
        points="110,8 128,46 174,26 148,66 198,84 148,98 172,138 126,116 110,150 94,116 48,138 72,98 22,84 72,66 46,26 92,46"
        fill="#ffffff"
        opacity="0.22"
      />
      <circle cx="42" cy="36" r="10" fill="#fde047" opacity="0.6" />
      <circle cx="182" cy="118" r="14" fill="#ffffff" opacity="0.28" />
      {/* Bold comic medallion */}
      <circle cx="110" cy="76" r="44" fill="#121024" opacity="0.25" />
      <circle cx="110" cy="72" r="40" fill={color} stroke="#121024" strokeWidth="4.5" />
      <text
        x="110"
        y="74"
        textAnchor="middle"
        dominantBaseline="central"
        fontSize="44"
      >
        {icon}
      </text>
    </svg>
  );
};

const SandwichChoiceCard: React.FC<{
  option: FortuneChoiceOption;
  index: 0 | 1;
  locale: Locale;
  interactive: boolean;
  chosen: boolean;
  dimmed: boolean;
  onSelect: () => void;
}> = ({ option, index, locale, interactive, chosen, dimmed, onSelect }) => {
  const artUrl = getCardArtUrl(option.artSlot);
  const omenChar = option.omen === 'risk' ? '凶' : '吉';

  return (
    <button
      type="button"
      className={`sandwich-choice-card side-${index} omen-${option.omen} ${chosen ? 'chosen' : ''} ${dimmed ? 'dimmed' : ''}`}
      disabled={!interactive}
      onClick={onSelect}
      data-testid={`fortune-option-${index}`}
    >
      {/* Top-Left 吉 / 凶 Square Comic Badge */}
      <span className={`sandwich-omen-badge omen-${option.omen}`}>
        {omenChar}
      </span>

      {/* Top Illustration Window */}
      <div className="sandwich-card-art">
        {artUrl ? (
          <img
            src={artUrl}
            alt={pickText(option.title, locale)}
            draggable={false}
          />
        ) : (
          <FortuneCardSvg
            slot={option.artSlot}
            icon={option.icon}
            color={option.color}
            omen={option.omen}
          />
        )}
      </div>

      {/* Bright Orange Pill Overlapping Divider (Exact Reference!) */}
      <div className="sandwich-pill-divider">
        <span className={`sandwich-orange-pill omen-${option.omen}`}>
          {pickText(option.badge, locale)}
        </span>
      </div>

      {/* Pure Dark Bottom Description Area with Sparkle Dots + Stamp */}
      <div className="sandwich-card-body">
        <div className="sandwich-card-title">{pickText(option.title, locale)}</div>
        <div className="sandwich-card-desc">
          {pickText(option.description, locale)}
        </div>
        <div className="sandwich-card-stamp">PANTHEON PARTY</div>
      </div>
    </button>
  );
};

export const FortuneGiftModal: React.FC<FortuneGiftModalProps> = ({
  state,
  humanPlayerId,
  locale,
  speed,
  v2ArtRevision,
  onChooseFortune,
  onAcknowledgeFortune,
  onAcknowledgeGift,
}) => {
  const [revealed, setRevealed] = useState(false);
  const hostRef = useRef<HTMLImageElement | null>(null);
  const cardsWrapRef = useRef<HTMLDivElement | null>(null);
  const giftBoxRef = useRef<HTMLDivElement | null>(null);
  const rewardRef = useRef<HTMLDivElement | null>(null);

  const isFortune = state.phase === 'fortune' && Boolean(state.pendingFortune);
  const isGift = state.phase === 'gift_box' && Boolean(state.pendingGiftBox);
  const hasSandwichOptions = Boolean(isFortune && state.pendingFortune?.options);

  const modalKey = isFortune
    ? `fortune-${state.pendingFortune?.playerId}-${state.pendingFortune?.tileId}-${state.actionSeq}`
    : isGift
      ? `gift-${state.pendingGiftBox?.playerId}-${state.pendingGiftBox?.tileId}-${state.actionSeq}`
      : '';

  // GSAP entrance for Center AI-Girl Sandwich 2-Choice Overlay!
  useEffect(() => {
    if (!hasSandwichOptions) return undefined;
    const durScale = speed === 2 ? 0.65 : 1;
    const ctx = gsap.context(() => {
      if (hostRef.current) {
        gsap.fromTo(
          hostRef.current,
          { y: 120, opacity: 0, scale: 0.92 },
          { y: 0, opacity: 1, scale: 1, duration: 0.42 * durScale, ease: 'back.out(1.25)' },
        );
      }
      if (cardsWrapRef.current) {
        const leftCard = cardsWrapRef.current.querySelector('.side-0');
        const rightCard = cardsWrapRef.current.querySelector('.side-1');
        if (leftCard) {
          gsap.fromTo(
            leftCard,
            { x: -90, opacity: 0, rotate: -6 },
            { x: 0, opacity: 1, rotate: 0, duration: 0.36 * durScale, ease: 'back.out(1.6)', delay: 0.08 },
          );
        }
        if (rightCard) {
          gsap.fromTo(
            rightCard,
            { x: 90, opacity: 0, rotate: 6 },
            { x: 0, opacity: 1, rotate: 0, duration: 0.36 * durScale, ease: 'back.out(1.6)', delay: 0.08 },
          );
        }
      }
    });
    return () => ctx.revert();
  }, [hasSandwichOptions, state.pendingFortune?.playerId, state.pendingFortune?.tileId, speed]);

  // Auto-flip tarot fallback / auto-pop gift box cleanly
  useEffect(() => {
    if (!modalKey || hasSandwichOptions) return undefined;
    setRevealed(false);
    const delay = speed === 2 ? 220 : 420;
    const timer = window.setTimeout(() => {
      setRevealed(true);
      if (isGift && state.pendingGiftBox?.rewardKind === 'funny_bomb') {
        partyAudio.playSfx('damage');
      } else {
        partyAudio.playSfx('event');
      }
    }, delay);
    return () => window.clearTimeout(timer);
  }, [modalKey, hasSandwichOptions, speed, isGift, state.pendingGiftBox?.rewardKind]);

  // Auto-advance Gift Box & Tarot/Chosen Fortune overlays so user is never forced to click Continue
  useEffect(() => {
    const autoDelay = speed === 2 ? 1200 : 2000;
    if (isGift && revealed && state.pendingGiftBox?.playerId === humanPlayerId) {
      const timer = window.setTimeout(() => onAcknowledgeGift(), autoDelay);
      return () => window.clearTimeout(timer);
    }
    if (
      isFortune &&
      state.pendingFortune?.playerId === humanPlayerId &&
      ((hasSandwichOptions &&
        (state.pendingFortune.chosenIndex === 0 || state.pendingFortune.chosenIndex === 1)) ||
        (!hasSandwichOptions && revealed))
    ) {
      const timer = window.setTimeout(() => onAcknowledgeFortune(), autoDelay);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [
    isGift,
    isFortune,
    revealed,
    hasSandwichOptions,
    state.pendingGiftBox?.playerId,
    state.pendingFortune?.playerId,
    state.pendingFortune?.chosenIndex,
    humanPlayerId,
    speed,
    onAcknowledgeGift,
    onAcknowledgeFortune,
  ]);

  // GSAP bounce when gift box pops open
  useEffect(() => {
    if (!isGift || !revealed) return;
    if (giftBoxRef.current) {
      gsap.fromTo(
        giftBoxRef.current,
        { scale: 0.82, rotate: -6 },
        { scale: 1.04, rotate: 0, duration: 0.42, ease: 'elastic.out(1, 0.42)' },
      );
    }
    if (rewardRef.current) {
      gsap.fromTo(
        rewardRef.current,
        { y: 26, scale: 0.5, opacity: 0 },
        { y: 0, scale: 1, opacity: 1, duration: 0.36, ease: 'back.out(2)' },
      );
    }
  }, [isGift, revealed]);

  const t = UI_STRINGS[locale];

  // ==========================================================
  // MODE 1A: ICONIC CENTER AI-GIRL SANDWICH 2-CHOICE OVERLAY!
  // ==========================================================
  const pendingFortune = state.pendingFortune;
  const sandwichOptions = isFortune ? pendingFortune?.options : undefined;
  if (pendingFortune && sandwichOptions) {
    const fortune = pendingFortune;
    const [opt0, opt1] = sandwichOptions;
    const actor = state.players.find((p) => p.id === fortune.playerId);
    const actorName = actor
      ? pickText(getCharacterDef(actor.characterId).name, locale)
      : '';
    const isHuman = fortune.playerId === humanPlayerId;
    const hasChosen = fortune.chosenIndex === 0 || fortune.chosenIndex === 1;
    const hostUrl = getEventHostUrl(fortune.hostKey ?? 'oracle_deepseek');

    const handlePick = (idx: 0 | 1) => {
      if (!isHuman || hasChosen) return;
      partyAudio.unlock();
      partyAudio.playSfx('card');
      onChooseFortune(idx);
    };

    return (
      <div
        className="sandwich-overlay-backdrop"
        data-testid="fortune-modal"
        data-v2-rev={v2ArtRevision}
      >
        {/* Top Translucent Dark Header Bar (Exact Reference!) */}
        <div className="sandwich-top-ticker">
          <span className="sandwich-ticker-actor">{actorName}</span>
          <span className="sandwich-ticker-msg">
            {pickText(fortune.eventTitle, locale) || t.fortuneTitle}
          </span>
        </div>

        {/* Center AI-Girl Event Host Rising from Bottom-Center */}
        <div className="sandwich-host-stage">
          <img
            ref={hostRef}
            src={hostUrl}
            alt={fortune.hostKey}
            className="sandwich-host-portrait"
            draggable={false}
          />
        </div>

        {/* Flanking Left & Right Gold-Bordered Choice Cards */}
        <div ref={cardsWrapRef} className="sandwich-cards-stage">
          <SandwichChoiceCard
            option={opt0}
            index={0}
            locale={locale}
            interactive={isHuman && !hasChosen}
            chosen={fortune.chosenIndex === 0}
            dimmed={hasChosen && fortune.chosenIndex !== 0}
            onSelect={() => handlePick(0)}
          />

          <div className="sandwich-center-spacer" aria-hidden="true" />

          <SandwichChoiceCard
            option={opt1}
            index={1}
            locale={locale}
            interactive={isHuman && !hasChosen}
            chosen={fortune.chosenIndex === 1}
            dimmed={hasChosen && fortune.chosenIndex !== 1}
            onSelect={() => handlePick(1)}
          />
        </div>

        {/* Optional Continue button if chosenIndex was already set without auto-closing */}
        {isHuman && hasChosen && (
          <div className="sandwich-bottom-cta">
            <button
              type="button"
              className="pop-cta-btn gold"
              onClick={() => {
                partyAudio.playSfx('click');
                onAcknowledgeFortune();
              }}
              data-testid="fortune-continue-btn"
            >
              ▶ {t.continueBtn}
            </button>
          </div>
        )}
      </div>
    );
  }

  // ==========================================================
  // MODE 1B: CLASSIC 3D TAROT CARD FLIP FALLBACK
  // ==========================================================
  if (isFortune && state.pendingFortune) {
    const fortune = state.pendingFortune;
    const actor = state.players.find((p) => p.id === fortune.playerId);
    const actorName = actor
      ? pickText(getCharacterDef(actor.characterId).name, locale)
      : '';
    const isHuman = fortune.playerId === humanPlayerId;
    const gStyle = GRADE_STYLE[fortune.grade];
    const gradeLabel =
      fortune.grade === 'daikichi'
        ? t.fortuneGreatLuck
        : fortune.grade === 'chukichi'
          ? t.fortuneGoodLuck
          : t.fortuneCursed;

    return (
      <div className="modal-backdrop pop-modal-backdrop" data-testid="fortune-modal">
        <div className="fortune-modal-card">
          <div className="fortune-header">
            <span className="fortune-title-badge">🔮 {t.fortuneTitle}</span>
            {actorName && <span className="fortune-actor-sub">【{actorName}】</span>}
          </div>

          <div
            className="tarot-scene"
            onClick={() => {
              if (!revealed) {
                setRevealed(true);
                partyAudio.playSfx('skill');
              }
            }}
          >
            <div className={`tarot-card-3d ${revealed ? 'flipped' : ''}`}>
              <div className="tarot-face tarot-back">
                <div className="tarot-back-inner">
                  <div className="tarot-back-star">✦</div>
                  <div className="tarot-back-text">ASTRAL TAROT</div>
                  <div className="tarot-back-hint">{t.fortuneRevealHint}</div>
                </div>
              </div>

              <div
                className={`tarot-face tarot-front grade-${fortune.grade}`}
                style={{
                  boxShadow: gStyle.glow,
                  borderColor: gStyle.border,
                }}
              >
                <div
                  className="tarot-grade-ribbon"
                  style={{ background: gStyle.badgeBg }}
                >
                  {gradeLabel}
                </div>
                <div className="tarot-icon-orb">{fortune.icon}</div>
                <div className="tarot-card-name">
                  {pickText(fortune.tarotName, locale)}
                </div>
                <div className="tarot-effect-desc">
                  {pickText(fortune.effectText, locale)}
                </div>
              </div>
            </div>
          </div>

          {isHuman && revealed && (
            <button
              type="button"
              className="pop-cta-btn gold"
              onClick={() => {
                partyAudio.playSfx('click');
                onAcknowledgeFortune();
              }}
              data-testid="fortune-continue-btn"
            >
              ▶ {t.continueBtn}
            </button>
          )}
        </div>
      </div>
    );
  }

  // ==========================================================
  // MODE 2: PARTY GIFT BOX REVEAL
  // ==========================================================
  if (isGift && state.pendingGiftBox) {
    const gift = state.pendingGiftBox;
    const actor = state.players.find((p) => p.id === gift.playerId);
    const actorName = actor
      ? pickText(getCharacterDef(actor.characterId).name, locale)
      : '';
    const isHuman = gift.playerId === humanPlayerId;
    const rewardCard = gift.cardId ? getCardDef(gift.cardId) : null;
    const isBomb = gift.rewardKind === 'funny_bomb';

    return (
      <div className="modal-backdrop pop-modal-backdrop" data-testid="gift-modal">
        <div className={`gift-modal-card ${isBomb && revealed ? 'is-bomb' : ''}`}>
          <div className="fortune-header">
            <span className="gift-title-badge">🎁 {t.giftBoxTitle}</span>
            {actorName && <span className="fortune-actor-sub">【{actorName}】</span>}
          </div>

          <div
            ref={giftBoxRef}
            className={`gift-stage ${revealed ? 'opened' : 'closed'}`}
            onClick={() => {
              if (!revealed) {
                setRevealed(true);
                partyAudio.playSfx(isBomb ? 'clash' : 'coin');
              }
            }}
          >
            <div className="gift-box-visual">
              <div className="gift-lid">🎀</div>
              <div className="gift-body">🎁</div>
            </div>

            {revealed ? (
              <div ref={rewardRef} className="gift-reward-reveal">
                <div className={`gift-kind-tag kind-${gift.rewardKind}`}>
                  {gift.rewardKind === 'funny_bomb'
                    ? `💣 ${t.giftBombTag}`
                    : gift.rewardKind === 'card'
                      ? `🃏 ${t.giftCardTag}`
                      : `🪙 ${t.giftCoinsTag}`}
                </div>

                <div className="gift-big-emoji">
                  {gift.rewardKind === 'funny_bomb'
                    ? '💥'
                    : gift.rewardKind === 'card'
                      ? rewardCard?.icon ?? '🃏'
                      : '🪙'}
                </div>

                <div className="gift-reward-title">
                  {pickText(gift.title, locale)}
                </div>

                <div className="gift-reward-desc">
                  {pickText(gift.description, locale)}
                </div>

                {rewardCard && (
                  <div
                    className="gift-card-preview"
                    style={{ borderColor: rewardCard.color }}
                  >
                    <span>{rewardCard.icon}</span>
                    <strong>{pickText(rewardCard.name, locale)}</strong>
                  </div>
                )}

                {gift.coinsDelta !== 0 && (
                  <div className="gift-delta-pill coin">
                    🪙 {gift.coinsDelta > 0 ? `+${gift.coinsDelta}` : gift.coinsDelta}
                  </div>
                )}
                {gift.hpDelta !== 0 && (
                  <div className="gift-delta-pill hp">
                    ❤️ {gift.hpDelta > 0 ? `+${gift.hpDelta}` : gift.hpDelta} HP
                  </div>
                )}
              </div>
            ) : (
              <div className="gift-tap-hint">{t.giftOpenHint}</div>
            )}
          </div>

          {isHuman && revealed && (
            <button
              type="button"
              className={`pop-cta-btn ${isBomb ? 'pink' : 'lime'}`}
              onClick={() => {
                partyAudio.playSfx('click');
                onAcknowledgeGift();
              }}
              data-testid="gift-continue-btn"
            >
              ▶ {t.continueBtn}
            </button>
          )}
        </div>
      </div>
    );
  }

  return null;
};
