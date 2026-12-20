import React, { useEffect, useRef, useState } from 'react';
import { getCharacterDef } from '../../shared/index';
import type { Locale, PlayerState } from '../../shared/types';
import { UI_STRINGS, fmt, pickText } from '../i18n/translations';

interface PlayerHudProps {
  players: PlayerState[];
  activePlayerIndex: number;
  humanPlayerId: string;
  locale: Locale;
}

const PlayerCornerCard: React.FC<{
  player: PlayerState;
  isActive: boolean;
  isHuman: boolean;
  locale: Locale;
}> = ({ player, isActive, isHuman, locale }) => {
  const t = UI_STRINGS[locale];
  const def = getCharacterDef(player.characterId);
  const prevCoinsRef = useRef(player.coins);
  const [coinPulse, setCoinPulse] = useState(false);

  useEffect(() => {
    if (prevCoinsRef.current !== player.coins) {
      prevCoinsRef.current = player.coins;
      setCoinPulse(true);
      const id = window.setTimeout(() => setCoinPulse(false), 550);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [player.coins]);

  const hpPct = Math.max(0, Math.min(100, Math.round((player.hp / Math.max(1, player.maxHp)) * 100)));
  const hpClass = hpPct > 60 ? 'healthy' : hpPct > 30 ? 'mid' : '';

  return (
    <div
      className={`hud-corner seat-${player.seatIndex}`}
      data-testid={`hud-seat-${player.seatIndex}`}
    >
      <div
        className={`hud-card ${isActive ? 'active-turn' : ''} ${player.isKo ? 'is-ko' : ''}`}
        style={{
          borderColor: isActive ? '#ffeaa7' : `${def.accentColor}55`,
        }}
      >
        <div className="hud-top-row">
          <div
            className="hud-avatar-wrap"
            style={{ borderColor: def.accentColor }}
          >
            <img
              src={`./sprites/${player.characterId}-portrait.webp`}
              alt={pickText(def.name, locale)}
              draggable={false}
            />
            <span className="hud-seat-badge">
              {isHuman ? t.youBadge : `P${player.seatIndex + 1}`}
            </span>
          </div>

          <div className="hud-meta">
            <div className="hud-name-line">
              <span className="hud-name" style={{ color: def.accentColor }}>
                {pickText(def.name, locale)}
              </span>
              <span className="hud-stars" title={`${t.lvShort}${player.level}`}>
                {[1, 2, 3].map((star) => (
                  <span key={star} className={player.level >= star ? '' : 'empty-star'}>
                    ★
                  </span>
                ))}
              </span>
            </div>

            <div className="hud-coins-row">
              <span className={`coin-pill ${coinPulse ? 'pulse' : ''}`}>
                🪙 {player.coins}
              </span>
              <span style={{ fontSize: 10, color: '#b6aed4' }}>
                ATK {def.atk >= 0 ? `+${def.atk}` : def.atk} · DEF {def.def >= 0 ? `+${def.def}` : def.def}
              </span>
            </div>
          </div>
        </div>

        {/* HP Bar */}
        <div className="hud-hp-bar-wrap">
          <div className="hud-hp-track">
            <div
              className={`hud-hp-fill ${hpClass}`}
              style={{ width: `${hpPct}%` }}
            />
          </div>
          <span className="hud-hp-text">
            {player.hp}/{player.maxHp}
          </span>
        </div>

        {/* Footer badges: Shield, Hand, Skill CD, KO, Buffs */}
        <div className="hud-footer-row">
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
            <span className="hud-mini-pill" title={t.handCards}>
              <img
                className="hud-card-back-icon"
                src="./assets/card_back.webp"
                alt=""
                draggable={false}
              />
              {player.hand.length}
            </span>

            {player.shield > 0 && (
              <span className="hud-mini-pill shield">
                🛡️ {player.shield}
              </span>
            )}

            {player.isKo ? (
              <span className="hud-mini-pill ko">
                💫 {fmt(t.koRollNeed, { n: player.koRecoveryTarget })}
              </span>
            ) : (
              <span
                className={`hud-mini-pill ${player.skillCooldownLeft === 0 ? 'ready' : ''}`}
              >
                ✨ {player.skillCooldownLeft === 0
                  ? t.skillReady
                  : fmt(t.skillCdShort, { n: player.skillCooldownLeft })}
              </span>
            )}
          </div>

          {/* Active buffs indicator */}
          <div style={{ display: 'flex', gap: 3 }}>
            {player.extraRollDice > 0 && <span title="2d6">⚡2d6</span>}
            {player.fixedMoveValue !== null && (
              <span title="Fixed dice">🎯{player.fixedMoveValue}</span>
            )}
            {player.tempAtkBonus > 0 && <span title="ATK buff">🔥+{player.tempAtkBonus}</span>}
            {player.levelUpDiscountPct > 0 && <span title="LvUp discount">🏷️</span>}
            {player.movePenalty > 0 && <span title="EMP slow">🕸️</span>}
          </div>
        </div>
      </div>
    </div>
  );
};

export const PlayerHud: React.FC<PlayerHudProps> = ({
  players,
  activePlayerIndex,
  humanPlayerId,
  locale,
}) => {
  return (
    <>
      {players.map((p, idx) => (
        <PlayerCornerCard
          key={p.id}
          player={p}
          isActive={idx === activePlayerIndex}
          isHuman={p.id === humanPlayerId}
          locale={locale}
        />
      ))}
    </>
  );
};
