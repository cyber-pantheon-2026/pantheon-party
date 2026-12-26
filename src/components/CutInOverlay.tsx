import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { getCharacterDef } from '../../shared/index';
import type {
  CharacterId,
  CutInEvent,
  GameState,
  Locale,
} from '../../shared/types';
import { UI_STRINGS, pickText } from '../i18n/translations';
import { getCutInUrl, getHudPortraitUrl } from '../systems/artAssets';

interface CutInOverlayProps {
  /** Interactive mode: Duel prompt matching Astral Party Screenshot 2 */
  duelPrompt?: {
    attackerId: string;
    defenderId: string;
    onAccept: () => void;
    onSkip: () => void;
  } | null;
  /** Banner flash mode: Skill / Boss / Roulette / Fortune / Duel hype */
  bannerEvent?: CutInEvent | null;
  bannerDurationMs?: number;
  state: GameState;
  locale: Locale;
  speed: 1 | 2;
  v2ArtRevision: number;
  onDismissBanner?: () => void;
}

interface CutInTheme {
  bgStripeA: string;
  bgStripeB: string;
  glowColor: string;
  shouts: [string, string, string, string, string, string];
}

const THEMES: Record<CutInEvent['kind'], CutInTheme> = {
  duel: {
    bgStripeA: '#9333ea',
    bgStripeB: '#a855f7',
    glowColor: '#f472b6',
    shouts: ['FIGHT!', '決鬥！', '戦い！', '干！', 'FIGHT!', 'DUEL!'],
  },
  boss: {
    bgStripeA: '#b91c1c',
    bgStripeB: '#dc2626',
    glowColor: '#facc15',
    shouts: ['BOSS!', '老黃來襲！', '強襲！', 'RTX ON!', 'WARNING!', 'DANGER!'],
  },
  skill: {
    bgStripeA: '#db2777',
    bgStripeB: '#ec4899',
    glowColor: '#67e8f9',
    shouts: ['SKILL!', '奧義！', '必殺！', 'BURST!', 'POWER!', 'ACTION!'],
  },
  roulette: {
    bgStripeA: '#d97706',
    bgStripeB: '#f59e0b',
    glowColor: '#fef08a',
    shouts: ['JACKPOT!', '命運大獎！', 'ルーレット！', 'LUCKY!', 'SPIN!', 'PARTY!'],
  },
  fortune: {
    bgStripeA: '#4338ca',
    bgStripeB: '#6366f1',
    glowColor: '#fde047',
    shouts: ['FORTUNE!', '塔羅天啟！', '占い！', 'DESTINY!', 'TAROT!', 'FATE!'],
  },
};

export const CutInOverlay: React.FC<CutInOverlayProps> = ({
  duelPrompt,
  bannerEvent,
  bannerDurationMs = 2000,
  state,
  locale,
  speed,
  v2ArtRevision,
  onDismissBanner,
}) => {
  const bandRef = useRef<HTMLDivElement | null>(null);
  const artRef = useRef<HTMLDivElement | null>(null);
  const shoutsRef = useRef<HTMLDivElement | null>(null);
  const actionsRef = useRef<HTMLDivElement | null>(null);

  const isInteractive = Boolean(duelPrompt);
  const activeKind: CutInEvent['kind'] | null = isInteractive
    ? 'duel'
    : bannerEvent?.kind ?? null;

  // Trigger GSAP kinetic pop-comic entrance animation
  useEffect(() => {
    if (!activeKind || !bandRef.current) return undefined;

    const durScale = speed === 2 ? 0.65 : 1;
    const ctx = gsap.context(() => {
      const tl = gsap.timeline();
      tl.fromTo(
        bandRef.current,
        { scaleY: 0.08, opacity: 0 },
        {
          scaleY: 1,
          opacity: 1,
          duration: 0.24 * durScale,
          ease: 'back.out(1.6)',
        },
      );
      if (artRef.current) {
        tl.fromTo(
          artRef.current,
          { x: -160, scale: 0.68, rotate: -10, opacity: 0 },
          {
            x: 0,
            scale: 1,
            rotate: 0,
            opacity: 1,
            duration: 0.34 * durScale,
            ease: 'elastic.out(1, 0.55)',
          },
          '-=0.14',
        );
      }
      if (shoutsRef.current) {
        const words = shoutsRef.current.querySelectorAll('.cutin-shout');
        tl.fromTo(
          words,
          { scale: 0, opacity: 0, rotate: -18 },
          {
            scale: 1,
            opacity: 1,
            rotate: 0,
            duration: 0.28 * durScale,
            stagger: 0.04 * durScale,
            ease: 'back.out(2.2)',
          },
          '-=0.28',
        );
      }
      if (actionsRef.current) {
        const btns = actionsRef.current.querySelectorAll('button');
        tl.fromTo(
          btns,
          { y: 70, scale: 0.4, opacity: 0 },
          {
            y: 0,
            scale: 1,
            opacity: 1,
            duration: 0.32 * durScale,
            stagger: 0.07 * durScale,
            ease: 'back.out(1.9)',
          },
          '-=0.18',
        );
      }
    });

    return () => ctx.revert();
  }, [activeKind, bannerEvent?.seq, duelPrompt?.defenderId, speed]);

  if (!activeKind) return null;

  const t = UI_STRINGS[locale];
  const theme = THEMES[activeKind];

  // Resolve actor / defender stats and artwork
  let displayName = '';
  let statHp = 10;
  let statAtk = 1;
  let statDef = 1;
  let artUrl = getCutInUrl('duel');
  let headline = '';
  let subline = '';

  if (isInteractive && duelPrompt) {
    const defender = state.players.find((p) => p.id === duelPrompt.defenderId);
    const attacker = state.players.find((p) => p.id === duelPrompt.attackerId);
    const defChar = defender ? getCharacterDef(defender.characterId) : null;
    displayName = defChar ? pickText(defChar.name, locale) : '';
    statHp = defender?.hp ?? 10;
    statAtk = (defChar?.atk ?? 0) + (defender?.tempAtkBonus ?? 0);
    statDef = defChar?.def ?? 0;
    const artCharId: CharacterId | undefined = defender?.characterId ?? attacker?.characterId;
    artUrl = getCutInUrl('duel', artCharId);
    headline = t.duelPromptTitle;
    subline = displayName
      ? `${pickText(getCharacterDef(attacker?.characterId ?? 'gemini').name, locale)} VS ${displayName}`
      : '';
  } else if (bannerEvent) {
    headline = pickText(bannerEvent.headline, locale);
    subline = pickText(bannerEvent.subline, locale);
    const isBossActor =
      bannerEvent.kind === 'boss' ||
      bannerEvent.actorId.includes('boss') ||
      bannerEvent.actorId.includes('jensen');
    if (isBossActor) {
      const boss = state.mobs.find((m) => m.isBoss);
      displayName = boss
        ? pickText(boss.name, locale)
        : pickText({ 'zh-TW': '黑皮衣老黃', en: 'Boss Jensen', ja: '革ジャン老黄' }, locale);
      statHp = boss?.hp ?? 14;
      statAtk = boss?.atk ?? 3;
      statDef = boss?.def ?? 1;
      artUrl = getCutInUrl('boss');
    } else {
      const actor = state.players.find((p) => p.id === bannerEvent.actorId);
      const actorDef = actor ? getCharacterDef(actor.characterId) : null;
      displayName = actorDef ? pickText(actorDef.name, locale) : '';
      statHp = actor?.hp ?? 10;
      statAtk = (actorDef?.atk ?? 0) + (actor?.tempAtkBonus ?? 0);
      statDef = actorDef?.def ?? 0;
      artUrl =
        bannerEvent.kind === 'duel'
          ? getCutInUrl('duel', actor?.characterId)
          : actor
            ? getHudPortraitUrl(actor.characterId)
            : getCutInUrl('duel');
    }
  }

  return (
    <div
      className={`cutin-backdrop ${isInteractive ? 'interactive' : 'flash'}`}
      data-testid={isInteractive ? 'duel-prompt' : 'cutin-banner'}
      data-v2-rev={v2ArtRevision}
      onClick={!isInteractive && onDismissBanner ? onDismissBanner : undefined}
    >
      <div
        ref={bandRef}
        className={`cutin-band kind-${activeKind}`}
        style={
          {
            '--stripe-a': theme.bgStripeA,
            '--stripe-b': theme.bgStripeB,
            '--cutin-glow': theme.glowColor,
          } as React.CSSProperties
        }
        onClick={(e) => {
          if (isInteractive) e.stopPropagation();
        }}
      >
        {/* Top Diagonal Black Caution Stripe */}
        <div className="cutin-caution-stripe top" />

        {/* Pop-Comic Diagonal Striped Halftone Interior */}
        <div className="cutin-stage">
          <div className="cutin-halftone-pattern" />

          {/* Left Chunky Outlined Stat Column (Exact Screenshot 2!) */}
          <div className="cutin-stat-column">
            <div className="cutin-stat-row">
              <svg className="cutin-stat-svg" viewBox="0 0 40 40" aria-hidden="true">
                <path
                  d="M20 35 C20 35 5 25 5 14 C5 8.5 9.2 5 14 5 C17 5 19.2 6.8 20 8.8 C20.8 6.8 23 5 26 5 C30.8 5 35 8.5 35 14 C35 25 20 35 20 35 Z"
                  fill="#ff2e7a"
                  stroke="#0d0b14"
                  strokeWidth="3.5"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="cutin-stat-num">{statHp}</span>
            </div>

            <div className="cutin-stat-row">
              <svg className="cutin-stat-svg" viewBox="0 0 40 40" aria-hidden="true">
                <path
                  d="M32 6 L34 8 L19 25 L23 29 L20 32 L16 28 L10 34 L6 30 L12 24 L8 20 L11 17 L15 21 Z"
                  fill="#ef4444"
                  stroke="#0d0b14"
                  strokeWidth="3.2"
                  strokeLinejoin="round"
                />
              </svg>
              <span className="cutin-stat-num">
                {statAtk >= 0 ? `+${statAtk}` : statAtk}
              </span>
            </div>

            <div className="cutin-stat-row">
              <svg className="cutin-stat-svg" viewBox="0 0 40 40" aria-hidden="true">
                <path
                  d="M20 5 L33 10 L31 24 C30 30 25 34 20 36 C15 34 10 30 9 24 L7 10 Z"
                  fill="#38bdf8"
                  stroke="#0d0b14"
                  strokeWidth="3.2"
                  strokeLinejoin="round"
                />
                <path d="M20 6 L32 10.5 L30.5 21 L20 21 Z" fill="#0d0b14" />
                <path d="M20 21 L9.5 21 L10.8 25 C12 29.5 16 33 20 34.8 Z" fill="#0d0b14" />
              </svg>
              <span className="cutin-stat-num">
                {statDef >= 0 ? `+${statDef}` : statDef}
              </span>
            </div>

            {displayName && (
              <div className="cutin-actor-pill">{displayName}</div>
            )}
          </div>

          {/* Center Bouncing Chibi / Boss Pop Art */}
          <div ref={artRef} className="cutin-center-art">
            <img
              src={artUrl}
              alt={displayName || activeKind}
              className="cutin-character-img"
              draggable={false}
            />
          </div>

          {/* Scattered Trilingual Bold Outlined Shout Words */}
          <div ref={shoutsRef} className="cutin-shouts-layer" aria-hidden="true">
            <span className="cutin-shout pos-1">{theme.shouts[0]}</span>
            <span className="cutin-shout pos-2">{theme.shouts[1]}</span>
            <span className="cutin-shout pos-3">{theme.shouts[2]}</span>
            <span className="cutin-shout pos-4">{theme.shouts[3]}</span>
            <span className="cutin-shout pos-5">{theme.shouts[4]}</span>
            <span className="cutin-shout pos-6">{theme.shouts[5]}</span>
          </div>

          {/* Banner Flash Headline Ribbon (Non-Interactive Mode) */}
          {!isInteractive && (headline || subline) && (
            <div className="cutin-banner-caption">
              {headline && <div className="cutin-banner-headline">{headline}</div>}
              {subline && <div className="cutin-banner-subline">{subline}</div>}
              <div className="cutin-skip-hint">{t.cutInTapSkip}</div>
              <div className="cutin-auto-bar" aria-hidden="true">
                <div
                  key={bannerEvent?.seq ?? 'cutin'}
                  className="cutin-auto-bar-fill"
                  style={{ animationDuration: `${bannerDurationMs}ms` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Bottom Diagonal Black Caution Stripe */}
        <div className="cutin-caution-stripe bottom" />

        {/* Interactive Giant Circular Buttons Overlapping Bottom Caution Stripe (Exact Screenshot 2!) */}
        {isInteractive && duelPrompt && (
          <div ref={actionsRef} className="cutin-action-circles">
            <button
              type="button"
              className="cutin-circle-btn let-go"
              onClick={duelPrompt.onSkip}
              data-testid="duel-skip-btn"
            >
              <span className="cutin-circle-main">{t.cutInLetGo}</span>
              {locale !== 'en' && (
                <span className="cutin-circle-sub">{t.duelSkip}</span>
              )}
            </button>

            <button
              type="button"
              className="cutin-circle-btn attack"
              onClick={duelPrompt.onAccept}
              data-testid="duel-accept-btn"
            >
              <span className="cutin-circle-main">{t.cutInAttack}</span>
              {locale !== 'en' && (
                <span className="cutin-circle-sub">{t.duelAccept}</span>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
