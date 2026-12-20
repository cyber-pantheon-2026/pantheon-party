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

  const [animating, setAnimating] = useState(false);
  const lastRollSeq = state.lastDiceRoll?.seq ?? 0;

  useEffect(() => {
    if (lastRollSeq === 0) return;
    setAnimating(true);
    const id = window.setTimeout(() => setAnimating(false), 420);
    return () => window.clearTimeout(id);
  }, [lastRollSeq]);

  const canRollMove = isHumanTurn && state.phase === 'turn_start' && !humanPlayer.isKo;
  const canRollRecovery = isHumanTurn && state.phase === 'recovery_roll' && humanPlayer.isKo;
  const canUseSkill =
    isHumanTurn &&
    state.phase === 'turn_start' &&
    !humanPlayer.isKo &&
    humanPlayer.skillCooldownLeft === 0 &&
    !humanPlayer.hasUsedSkillThisTurn;

  const diceValues = state.lastDiceRoll?.dice ?? [6];
  const displayDice = diceValues.length > 0 ? diceValues : [6];

  return (
    <div className="dice-dock" data-testid="dice-widget">
      {/* Character Active Skill Button */}
      <button
        type="button"
        className={`skill-btn-box ${canUseSkill ? 'ready' : ''}`}
        disabled={!canUseSkill}
        onClick={onTriggerSkill}
        title={`${pickText(humanDef.activeSkillName, locale)} — ${pickText(humanDef.activeSkillDesc, locale)}`}
        data-testid="active-skill-btn"
      >
        <span className="skill-btn-icon">
          {SKILL_ICONS[humanPlayer.characterId] ?? '✨'}
        </span>
        <span className="skill-btn-name">
          {pickText(humanDef.activeSkillName, locale)}
        </span>
        <span className="skill-btn-cd">
          {humanPlayer.hasUsedSkillThisTurn
            ? t.skillUsed
            : humanPlayer.skillCooldownLeft === 0
              ? t.useSkillBtn
              : fmt(t.skillCdShort, { n: humanPlayer.skillCooldownLeft })}
        </span>
      </button>

      {/* 3D Dice Display + Primary Roll CTA */}
      <div className="dice-action-area">
        <div className="dice-cube-row">
          {displayDice.map((val, idx) => (
            <div
              key={`${lastRollSeq}-${idx}`}
              className={`dice-3d ${animating ? 'rolling' : ''}`}
            >
              {val}
            </div>
          ))}
          {state.stepsRemaining > 0 && state.phase === 'moving' && (
            <span className="roll-status-label">
              {fmt(t.movingSteps, { n: state.stepsRemaining })}
            </span>
          )}
        </div>

        {canRollMove ? (
          <button
            type="button"
            className="pp-btn pp-btn-gold roll-main-btn"
            onClick={onRollMove}
            data-testid="roll-move-btn"
          >
            🎲 {t.rollDiceBtn}
          </button>
        ) : canRollRecovery ? (
          <button
            type="button"
            className="pp-btn pp-btn-crimson roll-main-btn"
            onClick={onRollRecovery}
            data-testid="roll-recovery-btn"
          >
            💫 {t.rollRecoveryBtn}
          </button>
        ) : (
          <div className="roll-status-label">
            {state.phase === 'moving'
              ? fmt(t.movingSteps, { n: state.stepsRemaining })
              : fmt(t.aiThinking, { name: pickText(activeDef.name, locale) })}
          </div>
        )}
      </div>
    </div>
  );
};
