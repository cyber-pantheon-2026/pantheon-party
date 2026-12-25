import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getCharacterDef, getSkinDef } from '../../shared/index';
import type { Locale, PlayerState } from '../../shared/types';
import { UI_STRINGS, fmt, pickText } from '../i18n/translations';
import { getAvatarUrl, getHudPortraitUrl } from '../systems/artAssets';

interface PlayerHudProps {
  players: PlayerState[];
  activePlayerIndex: number;
  humanPlayerId: string;
  locale: Locale;
  v2ArtRevision: number;
  isOnline?: boolean;
  onInspectPlayer?: (player: PlayerState) => void;
}

const RANK_LABELS = ['1st', '2nd', '3rd', '4th'];
const RANK_COLORS = ['#ff4d6d', '#84f527', '#38bdf8', '#fb923c'];

const StarIcon: React.FC<{ filled: boolean }> = ({ filled }) => (
  <svg
    className={`pop-star-svg ${filled ? 'filled' : 'empty'}`}
    viewBox="0 0 28 28"
    aria-hidden="true"
  >
    <path
      d="M14 2.5 L17.6 9.8 L25.6 10.9 L19.8 16.5 L21.2 24.4 L14 20.6 L6.8 24.4 L8.2 16.5 L2.4 10.9 L10.4 9.8 Z"
      fill={filled ? '#fde047' : '#3a3552'}
      stroke="#121024"
      strokeWidth="2.8"
      strokeLinejoin="round"
    />
  </svg>
);

const PlayerStackRow: React.FC<{
  player: PlayerState;
  rankIndex: number;
  isActive: boolean;
  isHuman: boolean;
  isOnline?: boolean;
  locale: Locale;
  v2ArtRevision: number;
  onInspect?: () => void;
}> = ({ player, rankIndex, isActive, isHuman, isOnline, locale, v2ArtRevision, onInspect }) => {
  const t = UI_STRINGS[locale];
  const def = getCharacterDef(player.characterId);
  const skin = getSkinDef(player.characterId, player.skinId);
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

  const hpPct = player.hp / Math.max(1, player.maxHp);
  const hpColor =
    player.isKo || hpPct <= 0.35
      ? '#ff3b5c'
      : hpPct <= 0.65
        ? '#facc15'
        : isHuman
          ? '#ff5e8e'
          : '#84f527';

  return (
    <div
      className={`pop-hud-row ${isActive ? 'active-turn' : ''} ${player.isKo ? 'is-ko' : ''} ${onInspect ? 'clickable-profile' : ''}`}
      data-testid={`hud-seat-${player.seatIndex}`}
      data-v2-rev={v2ArtRevision}
      style={{ '--char-accent': skin.auraColor } as React.CSSProperties}
      onClick={onInspect}
      role={onInspect ? 'button' : undefined}
      tabIndex={onInspect ? 0 : undefined}
    >
      {/* Left Avatar Cluster */}
      <div className="pop-avatar-cluster">
        {/* Rank badge (1st / 2nd / 3rd / 4th) */}
        <span
          className="pop-rank-badge"
          style={{ color: RANK_COLORS[rankIndex] ?? '#fff' }}
        >
          {RANK_LABELS[rankIndex] ?? `${rankIndex + 1}th`}
        </span>

        {/* YOU pop tag on human player */}
        {isHuman && <span className="pop-you-tag">{t.youBadge}</span>}

        {/* Thick black-bordered chibi avatar */}
        <div
          className="pop-avatar-frame"
          style={{
            borderColor: isActive ? '#fde047' : skin.id !== 'default' ? skin.auraColor : '#121024',
          }}
        >
          <img
            src={getAvatarUrl(player.characterId)}
            alt={pickText(def.name, locale)}
            style={{ filter: skin.cssFilter }}
            draggable={false}
          />
          {player.isKo && <div className="pop-ko-stamp">KO</div>}
        </div>

        {/* Bold oversized colorful HP fraction overlapping bottom-left of avatar */}
        <div className="pop-hp-fraction" title={`HP ${player.hp}/${player.maxHp}`}>
          <span className="pop-hp-curr" style={{ color: hpColor }}>
            {player.hp}
          </span>
          <span className="pop-hp-slash">/</span>
          <span className="pop-hp-max">{player.maxHp}</span>
        </div>
      </div>

      {/* Right Info Column */}
      <div className="pop-hud-info">
        {/* Name Pill + Active Turn Arrow */}
        <div className="pop-name-pill">
          <span
            className="pop-name-text"
            style={{ color: isHuman ? '#ffeaa7' : def.accentColor }}
          >
            {isOnline && !player.isAi && player.name
              ? player.name
              : pickText(def.name, locale)}
          </span>
          {isOnline && player.isAi && (
            <span className="pop-ai-chip">{t.aiBadge}</span>
          )}
          {player.shield > 0 && (
            <span className="pop-shield-chip" title={t.shieldLabel}>
              🛡️{player.shield}
            </span>
          )}
          <span className="pop-cards-chip" title={t.handCards}>
            🃏{player.hand.length}
          </span>
        </div>

        {/* Gold Coin Badge + 3 Chunky Star Outlines */}
        <div className="pop-coin-stars-row">
          <span className={`pop-coin-badge ${coinPulse ? 'pulse' : ''}`}>
            <span className="pop-coin-disc">✦</span>
            <span className="pop-coin-val">{player.coins}</span>
          </span>

          <span className="pop-stars-trio" title={`${t.lvShort}${player.level}`}>
            {[1, 2, 3].map((star) => (
              <StarIcon key={star} filled={player.level >= star} />
            ))}
          </span>
        </div>

        {/* Compact Status / Buff Micro-Strip */}
        {(player.isKo ||
          player.extraRollDice > 0 ||
          player.fixedMoveValue !== null ||
          player.tempAtkBonus > 0 ||
          player.movePenalty > 0 ||
          player.extraTurnQueued) && (
          <div className="pop-buff-strip">
            {player.isKo && (
              <span className="pop-micro-tag ko">
                💫 {fmt(t.koRollNeed, { n: player.koRecoveryTarget })}
              </span>
            )}
            {player.extraRollDice > 0 && (
              <span className="pop-micro-tag buff">⚡2d6</span>
            )}
            {player.fixedMoveValue !== null && (
              <span className="pop-micro-tag buff">🎯{player.fixedMoveValue}</span>
            )}
            {player.tempAtkBonus > 0 && (
              <span className="pop-micro-tag atk">🔥+{player.tempAtkBonus}</span>
            )}
            {player.extraTurnQueued && (
              <span className="pop-micro-tag buff">⭐+1T</span>
            )}
            {player.movePenalty > 0 && (
              <span className="pop-micro-tag debuff">🕸️-{player.movePenalty}</span>
            )}
          </div>
        )}
      </div>

      {isActive && <div className="pop-active-chevron" aria-hidden="true">◀</div>}
    </div>
  );
};

export const PlayerHud: React.FC<PlayerHudProps> = ({
  players,
  activePlayerIndex,
  humanPlayerId,
  locale,
  v2ArtRevision,
  isOnline = false,
  onInspectPlayer,
}) => {
  const human = players.find((p) => p.id === humanPlayerId) ?? players[0];
  const humanDef = getCharacterDef(human.characterId);
  const humanSkin = getSkinDef(human.characterId, human.skinId);

  const prevHpRef = useRef(human.hp);
  const prevLevelRef = useRef(human.level);
  const [heroAnim, setHeroAnim] = useState<'idle' | 'hurt' | 'levelup'>('idle');

  useEffect(() => {
    if (human.hp < prevHpRef.current) {
      setHeroAnim('hurt');
      const id = window.setTimeout(() => setHeroAnim('idle'), 520);
      prevHpRef.current = human.hp;
      return () => window.clearTimeout(id);
    }
    prevHpRef.current = human.hp;
    return undefined;
  }, [human.hp]);

  useEffect(() => {
    if (human.level > prevLevelRef.current) {
      setHeroAnim('levelup');
      const id = window.setTimeout(() => setHeroAnim('idle'), 780);
      prevLevelRef.current = human.level;
      return () => window.clearTimeout(id);
    }
    prevLevelRef.current = human.level;
    return undefined;
  }, [human.level]);

  // Compute live 1st..4th rank map
  const rankByPlayerId = useMemo(() => {
    const sorted = [...players].sort(
      (a, b) =>
        b.level - a.level ||
        b.coins - a.coins ||
        b.hp - a.hp ||
        a.seatIndex - b.seatIndex,
    );
    const map = new Map<string, number>();
    sorted.forEach((p, idx) => map.set(p.id, idx));
    return map;
  }, [players]);

  return (
    <>
      {/* Left Vertical Stack of All 4 Players (Exact Screenshot 1!) */}
      <aside className="pop-left-stack" aria-label="Players HUD">
        {players.map((p, idx) => (
          <PlayerStackRow
            key={p.id}
            player={p}
            rankIndex={rankByPlayerId.get(p.id) ?? idx}
            isActive={idx === activePlayerIndex}
            isHuman={p.id === humanPlayerId}
            isOnline={isOnline}
            locale={locale}
            v2ArtRevision={v2ArtRevision}
            onInspect={onInspectPlayer ? () => onInspectPlayer(p) : undefined}
          />
        ))}
      </aside>

      {/* Bottom-Left Large Pop-Anime Protagonist Bust Portrait (pointer-events: none!) */}
      <div
        className={`hero-bust-anchor anim-${heroAnim} ${human.isKo ? 'is-ko' : ''}`}
        data-testid="hero-bust-portrait"
        data-v2-rev={v2ArtRevision}
        style={{ '--char-accent': humanSkin.auraColor } as React.CSSProperties}
      >
        <div className="hero-bust-aura" />
        <img
          src={getHudPortraitUrl(human.characterId)}
          alt={pickText(humanDef.name, locale)}
          className="hero-bust-img"
          style={{ filter: humanSkin.cssFilter }}
          draggable={false}
        />
        <div className="hero-bust-stats-pill">
          <span>⚔️ {humanDef.atk >= 0 ? `+${humanDef.atk}` : humanDef.atk}</span>
          <span>🛡️ {humanDef.def >= 0 ? `+${humanDef.def}` : humanDef.def}</span>
          <span>💨 {humanDef.eva >= 0 ? `+${humanDef.eva}` : humanDef.eva}</span>
        </div>
      </div>
    </>
  );
};
