import React, { useEffect, useState } from 'react';
import { getCharacterDef } from '../../shared/index';
import type { GameState, Locale, PlayerState } from '../../shared/types';
import { UI_STRINGS, fmt, pickText } from '../i18n/translations';

interface DiceWidgetProps {
  state: GameState;
  humanPlayer: PlayerState;
  isHumanTurn: boolean;
  locale: Locale;
  onRollMove: () => void;
  onRollRecovery: () => void;
  onTriggerSkill: () => void;
}

const SKILL_ICONS: Record<string, string> = {
  gemini: '🌠',
  chatgpt: '🐉',
  claude: '📜',
  grok: '⚡',
  deepseek: '🐋',
};

export const DiceWidget: React.FC<DiceWidgetProps> = ({
  state,
  humanPlayer,
  isHumanTurn,
  locale,
  onRollMove,
  onRollRecovery,
  onTriggerSkill,
}) => {
  const t = UI_STRINGS[locale];
  const activePlayer = state.players[state.activePlayerIndex];
  const humanDef = getCharacterDef(humanPlayer.characterId);
  const activeDef = getCharacterDef(activePlayer.characterId);
  const activeDisplayName =
    activePlayer.name?.trim() || pickText(activeDef.name, locale);

  const [animating, setAnimating] = useState(false);
  const [tumblingNum, setTumblingNum] = useState(6);
  const lastRollSeq = state.lastDiceRoll?.seq ?? 0;

  useEffect(() => {
    if (lastRollSeq === 0) return undefined;
    setAnimating(true);
    const spinInterval = window.setInterval(() => {
      setTumblingNum((prev) => ((prev % 6) + 1));
    }, 85);
    const stopSpin = window.setTimeout(() => {
      window.clearInterval(spinInterval);
    }, 660);
    const endId = window.setTimeout(() => setAnimating(false), 1520);
    return () => {
      window.clearInterval(spinInterval);
      window.clearTimeout(stopSpin);
      window.clearTimeout(endId);
    };
  }, [lastRollSeq]);

  const canRollMove = isHumanTurn && state.phase === 'turn_start' && !humanPlayer.isKo;
  const canRollRecovery = isHumanTurn && state.phase === 'recovery_roll' && humanPlayer.isKo;
  const canUseSkill =
    isHumanTurn &&
    state.phase === 'turn_start' &&
    !humanPlayer.isKo &&
    humanPlayer.skillCooldownLeft === 0 &&
    !humanPlayer.hasUsedSkillThisTurn;

  const diceValues = state.lastDiceRoll?.dice ?? [];
  const lastRollTotal = state.lastDiceRoll?.total ?? null;
  const cardsUsed = humanPlayer.hasPlayedActionCardThisTurn ? 1 : 0;

  return (
    <div className="pop-action-dock" data-testid="dice-widget">
      {/* Left Column: Hot-Pink SKILL Pill + Play Card 0/1 Pill */}
      <div className="pop-skill-col">
        {(animating || (state.phase === 'moving' && state.stepsRemaining > 0)) && (
          <div className="pop-roll-result-chip">
            <span className="pop-roll-dice-vals">
              🎲 {diceValues.length > 0 ? diceValues.join('+') : lastRollTotal ?? tumblingNum}
            </span>
            {state.phase === 'moving' && state.stepsRemaining > 0 && (
              <span className="pop-steps-left">
                {fmt(t.movingSteps, { n: state.stepsRemaining })}
              </span>
            )}
          </div>
        )}

        <button
          type="button"
          className={`pop-skill-pill ${canUseSkill ? 'ready' : ''}`}
          disabled={!canUseSkill}
          onClick={onTriggerSkill}
          title={`${pickText(humanDef.activeSkillName, locale)} — ${pickText(humanDef.activeSkillDesc, locale)}`}
          data-testid="active-skill-btn"
        >
          <span className="pop-skill-label">
            {SKILL_ICONS[humanPlayer.characterId] ?? '✨'} {t.skillPillLabel}
          </span>
          <span className="pop-skill-meta">
            {humanPlayer.hasUsedSkillThisTurn
              ? t.skillUsed
              : humanPlayer.skillCooldownLeft === 0
                ? t.skillReady
                : fmt(t.skillCdShort, { n: humanPlayer.skillCooldownLeft })}
          </span>
        </button>

        <div className="pop-playcard-pill" data-testid="play-card-counter">
          {fmt(t.playCardCounter, { used: cardsUsed })}
        </div>
      </div>

      {/* Right: Giant Circular Pop-Comic Move / GO GO GO (or REVIVE!) Dice Button */}
      <div className="pop-move-orb-wrap">
        {canRollMove ? (
          <button
            type="button"
            className="pop-move-orb active-move"
            onClick={onRollMove}
            data-testid="roll-move-btn"
          >
            <svg className="pop-orb-die-bg" viewBox="0 0 80 80" aria-hidden="true">
              <polygon
                points="40,6 70,22 70,58 40,74 10,58 10,22"
                fill="#ffffff"
                stroke="#121024"
                strokeWidth="4"
                strokeLinejoin="round"
              />
              <path d="M40,6 L40,40 L70,22 M40,40 L10,22 M40,40 L40,74" stroke="#121024" strokeWidth="2.5" fill="none" opacity="0.25" />
            </svg>
            <span className="pop-move-orb-main">{t.moveBtnMain}</span>
            <span className="pop-move-orb-sub">{t.moveBtnSub}</span>
          </button>
        ) : canRollRecovery ? (
          <button
            type="button"
            className="pop-move-orb active-revive"
            onClick={onRollRecovery}
            data-testid="roll-recovery-btn"
          >
            <span className="pop-move-orb-icon">💫</span>
            <span className="pop-move-orb-main">{t.reviveBtnMain}</span>
            <span className="pop-move-orb-sub">
              ≥ {humanPlayer.koRecoveryTarget}
            </span>
          </button>
        ) : (
          <div className={`pop-move-orb idle-orb ${animating ? 'rolling' : ''}`}>
            <svg className="pop-orb-die-bg" viewBox="0 0 80 80" aria-hidden="true">
              <polygon
                points="40,6 70,22 70,58 40,74 10,58 10,22"
                fill="#e2e8f0"
                stroke="#121024"
                strokeWidth="4"
                strokeLinejoin="round"
              />
            </svg>
            <span className="pop-move-orb-main idle-val">
              {animating
                ? tumblingNum
                : state.phase === 'moving'
                  ? state.stepsRemaining
                  : lastRollTotal ?? '🎲'}
            </span>
            <span className="pop-move-orb-sub idle-label">
              {state.phase === 'moving'
                ? fmt(t.movingSteps, { n: state.stepsRemaining })
                : activeDisplayName}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
