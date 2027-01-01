import React, { useEffect, useRef, useState } from 'react';
import {
  getActorPlayerIdForPhase,
  getCardDef,
  getCharacterDef,
  getPlayableCombatCards,
} from '../../shared/index';
import type {
  CardId,
  ClientAction,
  CombatRollBreakdown,
  GameState,
  Locale,
} from '../../shared/types';
import { UI_STRINGS, fmt, pickText } from '../i18n/translations';
import { getCutInUrl, getHudPortraitUrl } from '../systems/artAssets';
import { partyAudio } from '../systems/audio';

interface CombatModalProps {
  state: GameState;
  humanPlayerId: string;
  locale: Locale;
  isOnline?: boolean;
  onDispatch: (action: ClientAction) => void;
}

interface FighterDisplay {
  id: string;
  name: string;
  portrait: string;
  hp: number;
  maxHp: number;
  shield: number;
  atk: number;
  def: number;
  eva: number;
  isBoss: boolean;
  accent: string;
}

function resolveFighter(
  state: GameState,
  id: string,
  isMob: boolean,
  locale: Locale,
): FighterDisplay {
  if (isMob) {
    const mob = state.mobs.find((m) => m.id === id);
    if (mob) {
      return {
        id: mob.id,
        name: pickText(mob.name, locale),
        portrait: mob.isBoss
          ? getCutInUrl('boss')
          : mob.sprite || './sprites/giant_cockroach.webp',
        hp: mob.hp,
        maxHp: mob.maxHp,
        shield: 0,
        atk: mob.atk,
        def: mob.def,
        eva: mob.eva,
        isBoss: mob.isBoss,
        accent: mob.isBoss ? '#ff4d6d' : '#f472b6',
      };
    }
    const isBoss = id.includes('boss') || id.includes('jensen');
    const isDrone = id.includes('drone');
    return {
      id,
      name: isBoss
        ? pickText({ 'zh-TW': '黑皮衣老黃', en: 'Boss Jensen', ja: '革ジャン老黄' }, locale)
        : isDrone
          ? pickText({ 'zh-TW': '算力暴走機', en: 'Rogue Drone', ja: '暴走ドローン' }, locale)
          : pickText({ 'zh-TW': '巨型蟲蟲', en: 'Giant Bug', ja: '巨大バグ' }, locale),
      portrait: isBoss
        ? getCutInUrl('boss')
        : isDrone
          ? './sprites/sam_altman.webp'
          : './sprites/giant_cockroach.webp',
      hp: 0,
      maxHp: isBoss ? 14 : 8,
      shield: 0,
      atk: isBoss ? 3 : 1,
      def: isBoss ? 1 : 0,
      eva: 0,
      isBoss,
      accent: isBoss ? '#ff4d6d' : '#f472b6',
    };
  }

  const player = state.players.find((p) => p.id === id) ?? state.players[0];
  const def = getCharacterDef(player.characterId);
  return {
    id: player.id,
    name: player.name?.trim() || pickText(def.name, locale),
    portrait: getHudPortraitUrl(player.characterId),
    hp: player.hp,
    maxHp: player.maxHp,
    shield: player.shield,
    atk: def.atk + player.tempAtkBonus,
    def: def.def,
    eva: def.eva,
    isBoss: false,
    accent: def.accentColor,
  };
}

const RollCard: React.FC<{
  title: string;
  roll: CombatRollBreakdown;
  natSixTag: string;
}> = ({ title, roll, natSixTag }) => (
  <div className="roll-box">
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#b6aed4', fontWeight: 800 }}>
      <span>{title}</span>
      {roll.naturalSix && (
        <span style={{ color: '#fde047', fontWeight: 900 }}>✨ {natSixTag}</span>
      )}
    </div>
    <div className="roll-formula">
      <span>🎲 {roll.baseDice}</span>
      <span>{roll.statBonus >= 0 ? `+ ${roll.statBonus}` : `- ${Math.abs(roll.statBonus)}`}</span>
      {roll.cardBonus !== 0 && (
        <span style={{ color: '#66e8ff' }}>+{roll.cardBonus} 🃏</span>
      )}
      {roll.skillBonus !== 0 && (
        <span style={{ color: '#fde047' }}>+{roll.skillBonus} ✨</span>
      )}
      <span className="roll-total-badge">= {roll.total}</span>
    </div>
  </div>
);

const RESOLVE_AUTO_MS = 1500;

export const CombatModal: React.FC<CombatModalProps> = ({
  state,
  humanPlayerId,
  locale,
  isOnline = false,
  onDispatch,
}) => {
  const combat = state.activeCombat;
  const [selectedAtkCard, setSelectedAtkCard] = useState<CardId | undefined>(undefined);
  const [selectedDefCard, setSelectedDefCard] = useState<CardId | undefined>(undefined);
  const [impactFlash, setImpactFlash] = useState<'none' | 'attack' | 'resolve'>('none');
  const lastStepKeyRef = useRef<string>('');

  useEffect(() => {
    setSelectedAtkCard(undefined);
    setSelectedDefCard(undefined);
  }, [combat?.id, combat?.step]);

  // Trigger punchy Combat VFX + Web Audio SFX on attack roll & resolution for BOTH PvP & Monster/Boss fights!
  useEffect(() => {
    if (!combat) return undefined;
    const stepKey = `${combat.id}:${combat.step}`;
    if (lastStepKeyRef.current === stepKey) return undefined;
    lastStepKeyRef.current = stepKey;

    if (combat.step === 'defender_choice') {
      partyAudio.playSfx('attack');
      setImpactFlash('attack');
      const id = window.setTimeout(() => setImpactFlash('none'), 420);
      return () => window.clearTimeout(id);
    }

    if (combat.step === 'resolved') {
      const defFighter = resolveFighter(state, combat.defenderId, combat.defenderIsMob, locale);
      if (combat.escaped || (combat.defenderAction === 'evade' && combat.damageToDefender === 0)) {
        partyAudio.playSfx('evade');
      } else if (defFighter.hp <= 0) {
        partyAudio.playSfx('ko');
      } else if (combat.damageToDefender > 0 || combat.damageToAttacker > 0) {
        partyAudio.playSfx('clash');
        window.setTimeout(() => partyAudio.playSfx('damage'), 90);
      } else {
        partyAudio.playSfx('clash');
      }
      setImpactFlash('resolve');
      const id = window.setTimeout(() => setImpactFlash('none'), 650);
      return () => window.clearTimeout(id);
    }
    return undefined;
  }, [combat, state, locale]);

  // Auto-advance resolved combat cleanly in 1.5s (with visible bottom progress bar!)
  useEffect(() => {
    if (!combat || combat.step !== 'resolved') return undefined;
    const actor = getActorPlayerIdForPhase(state);
    if (actor !== humanPlayerId) return undefined;
    const timer = window.setTimeout(() => {
      onDispatch({ type: 'combat_acknowledge' });
    }, RESOLVE_AUTO_MS);
    return () => window.clearTimeout(timer);
  }, [combat?.id, combat?.step, state, humanPlayerId, onDispatch, combat]);

  if (!combat) return null;

  const t = UI_STRINGS[locale];
  const attacker = resolveFighter(state, combat.attackerId, combat.attackerIsMob, locale);
  const defender = resolveFighter(state, combat.defenderId, combat.defenderIsMob, locale);
  const isBossFight = attacker.isBoss || defender.isBoss;
  const isResolved = combat.step === 'resolved';
  const defDamaged = isResolved && combat.damageToDefender > 0;
  const atkDamaged = isResolved && combat.damageToAttacker > 0;
  const defEvaded =
    isResolved &&
    (combat.escaped || (combat.defenderAction === 'evade' && combat.damageToDefender === 0));

  const actorId = getActorPlayerIdForPhase(state);
  const isHumanActing = actorId === humanPlayerId;

  const atkCards =
    combat.step === 'attacker_card' && !combat.attackerIsMob && isHumanActing
      ? getPlayableCombatCards(state, combat.attackerId, 'attacker')
      : [];

  const defCards =
    combat.step === 'defender_choice' && !combat.defenderIsMob && isHumanActing
      ? getPlayableCombatCards(state, combat.defenderId, 'defender')
      : [];

  const hasSmokeEscape = defCards.includes('smoke_escape');
  const nonEscapeDefCards = defCards.filter((c) => c !== 'smoke_escape');

  return (
    <div className="modal-backdrop" data-testid="combat-modal">
      <div
        className={`modal-card combat-modal ${isBossFight ? 'boss-mode' : ''} ${impactFlash === 'resolve' && (defDamaged || atkDamaged) ? 'combat-shake' : ''}`}
      >
        {/* Punchy Slash & Energy Burst VFX Overlay */}
        {impactFlash !== 'none' && (
          <div className={`combat-vfx-layer flash-${impactFlash}`} aria-hidden="true">
            <svg className="combat-slash-svg" viewBox="0 0 400 220" preserveAspectRatio="none">
              <path
                d="M40 190 L195 95 L165 128 L365 25 L210 132 L240 98 Z"
                fill={isBossFight ? '#ff4d6d' : '#fde047'}
                opacity="0.92"
              />
              <path
                d="M70 40 L215 110 L185 112 L340 185 L190 120 L215 118 Z"
                fill="#38bdf8"
                opacity="0.72"
              />
            </svg>
          </div>
        )}

        <div className="modal-header">
          <h2 className="modal-title">
            {isBossFight ? `🔥 ${t.bossDuelTitle}` : `⚔️ ${t.combatTitle}`}
          </h2>
          <span
            style={{
              fontSize: 12,
              fontWeight: 800,
              color: '#ffeaa7',
              padding: '4px 10px',
              borderRadius: 999,
              background: 'rgba(255,255,255,0.08)',
            }}
          >
            Tile #{combat.tileId}
          </span>
        </div>

        {/* Side-by-side fighters */}
        <div className="combat-fighters">
          {/* Attacker */}
          <div
            className={`fighter-card attacker ${impactFlash === 'attack' ? 'lunging' : ''} ${atkDamaged ? 'hit-flash' : ''}`}
          >
            <span style={{ fontSize: 11, fontWeight: 900, color: '#ff77c4' }}>
              ⚔️ {t.attackerLabel}
            </span>
            <div className="fighter-portrait-wrap">
              <img
                className="fighter-portrait"
                src={attacker.portrait}
                alt={attacker.name}
                draggable={false}
              />
              {atkDamaged && (
                <div className="combat-float-dmg counter" data-testid="combat-atk-dmg">
                  -{combat.damageToAttacker}
                </div>
              )}
            </div>
            <div style={{ fontSize: 17, fontWeight: 900, color: attacker.accent }}>
              {attacker.name}
            </div>
            <div style={{ width: '100%' }} className="hud-hp-bar-wrap">
              <div className="hud-hp-track">
                <div
                  className="hud-hp-fill"
                  style={{
                    width: `${Math.max(0, Math.min(100, (attacker.hp / Math.max(1, attacker.maxHp)) * 100))}%`,
                  }}
                />
              </div>
              <span className="hud-hp-text">
                {attacker.hp}/{attacker.maxHp}
              </span>
            </div>
            <div style={{ fontSize: 11, color: '#b6aed4', fontWeight: 800 }}>
              ATK {attacker.atk >= 0 ? `+${attacker.atk}` : attacker.atk} · DEF{' '}
              {attacker.def >= 0 ? `+${attacker.def}` : attacker.def} · EVA{' '}
              {attacker.eva >= 0 ? `+${attacker.eva}` : attacker.eva}
              {attacker.shield > 0 ? ` · 🛡️${attacker.shield}` : ''}
            </div>
          </div>

          <div className="combat-vs">VS</div>

          {/* Defender */}
          <div
            className={`fighter-card defender ${defDamaged ? 'hit-flash' : ''} ${defEvaded ? 'evade-flash' : ''}`}
          >
            <span style={{ fontSize: 11, fontWeight: 900, color: '#66e8ff' }}>
              🛡️ {t.defenderLabel}
            </span>
            <div className="fighter-portrait-wrap">
              <img
                className="fighter-portrait"
                src={defender.portrait}
                alt={defender.name}
                draggable={false}
              />
              {defDamaged && (
                <div className="combat-float-dmg" data-testid="combat-def-dmg">
                  -{combat.damageToDefender}
                </div>
              )}
              {defEvaded && (
                <div className="combat-float-dmg evade">
                  {combat.escaped ? 'ESCAPE!' : 'DODGE!'}
                </div>
              )}
              {isResolved && defender.hp <= 0 && (
                <div className="combat-ko-stamp">KO!</div>
              )}
            </div>
            <div style={{ fontSize: 17, fontWeight: 900, color: defender.accent }}>
              {defender.name}
            </div>
            <div style={{ width: '100%' }} className="hud-hp-bar-wrap">
              <div className="hud-hp-track">
                <div
                  className="hud-hp-fill healthy"
                  style={{
                    width: `${Math.max(0, Math.min(100, (defender.hp / Math.max(1, defender.maxHp)) * 100))}%`,
                  }}
                />
              </div>
              <span className="hud-hp-text">
                {defender.hp}/{defender.maxHp}
              </span>
            </div>
            <div style={{ fontSize: 11, color: '#b6aed4', fontWeight: 800 }}>
              ATK {defender.atk >= 0 ? `+${defender.atk}` : defender.atk} · DEF{' '}
              {defender.def >= 0 ? `+${defender.def}` : defender.def} · EVA{' '}
              {defender.eva >= 0 ? `+${defender.eva}` : defender.eva}
              {defender.shield > 0 ? ` · 🛡️${defender.shield}` : ''}
            </div>
          </div>
        </div>

        {/* Roll Breakdowns when available */}
        {(combat.attackRoll || combat.defenseRoll) && (
          <div className="roll-breakdown-grid">
            {combat.attackRoll && (
              <RollCard
                title={`⚔️ ${t.attackRollLabel}`}
                roll={combat.attackRoll}
                natSixTag={t.natSixTag}
              />
            )}
            {combat.defenseRoll && (
              <RollCard
                title={
                  combat.defenderAction === 'evade'
                    ? `💨 ${t.evadeRollLabel}`
                    : `🛡️ ${t.defenseRollLabel}`
                }
                roll={combat.defenseRoll}
                natSixTag={t.natSixTag}
              />
            )}
            {combat.counterAttackRoll && (
              <RollCard
                title={`⚡ ${t.counterAttackLabel} (ATK)`}
                roll={combat.counterAttackRoll}
                natSixTag={t.natSixTag}
              />
            )}
            {combat.counterDefenseRoll && (
              <RollCard
                title={`🛡️ ${t.counterAttackLabel} (DEF)`}
                roll={combat.counterDefenseRoll}
                natSixTag={t.natSixTag}
              />
            )}
          </div>
        )}

        {/* Step 1: Attacker chooses ATK card & Rolls */}
        {combat.step === 'attacker_card' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {isHumanActing ? (
              <>
                {atkCards.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                    <span style={{ fontSize: 12, fontWeight: 800, color: '#ffeaa7' }}>
                      {t.chooseAtkCard}:
                    </span>
                    <button
                      type="button"
                      className={`pp-btn ${selectedAtkCard === undefined ? 'pp-btn-gold' : 'pp-btn-glass'}`}
                      style={{ padding: '6px 12px', fontSize: 12 }}
                      onClick={() => setSelectedAtkCard(undefined)}
                    >
                      {t.noCardOption}
                    </button>
                    {Array.from(new Set(atkCards)).map((cid) => {
                      const def = getCardDef(cid);
                      return (
                        <button
                          key={cid}
                          type="button"
                          className={`pp-btn ${selectedAtkCard === cid ? 'pp-btn-crimson' : 'pp-btn-glass'}`}
                          style={{ padding: '6px 12px', fontSize: 12 }}
                          onClick={() => setSelectedAtkCard(cid)}
                        >
                          {def.icon} {pickText(def.name, locale)}
                        </button>
                      );
                    })}
                  </div>
                )}
                <button
                  type="button"
                  className="pp-btn pp-btn-crimson"
                  style={{ padding: '13px 20px', fontSize: 16 }}
                  onClick={() =>
                    onDispatch({
                      type: 'combat_attacker_roll',
                      cardId: selectedAtkCard,
                    })
                  }
                  data-testid="combat-attack-roll-btn"
                >
                  🎲 {t.rollAttackBtn}
                </button>
              </>
            ) : (
              <div style={{ textAlign: 'center', color: '#b6aed4', fontWeight: 800 }}>
                ⏳ {t.waitingOpponent}
              </div>
            )}
          </div>
        )}

        {/* Step 2: Defender chooses Defend / Evade / Smoke Escape */}
        {combat.step === 'defender_choice' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {isHumanActing ? (
              <>
                {nonEscapeDefCards.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                    <span style={{ fontSize: 12, fontWeight: 800, color: '#66e8ff' }}>
                      🛡️ {t.chooseDefenseAction}:
                    </span>
                    <button
                      type="button"
                      className={`pp-btn ${selectedDefCard === undefined ? 'pp-btn-cyan' : 'pp-btn-glass'}`}
                      style={{ padding: '6px 12px', fontSize: 12 }}
                      onClick={() => setSelectedDefCard(undefined)}
                    >
                      {t.noCardOption}
                    </button>
                    {Array.from(new Set(nonEscapeDefCards)).map((cid) => {
                      const def = getCardDef(cid);
                      return (
                        <button
                          key={cid}
                          type="button"
                          className={`pp-btn ${selectedDefCard === cid ? 'pp-btn-gold' : 'pp-btn-glass'}`}
                          style={{ padding: '6px 12px', fontSize: 12 }}
                          onClick={() => setSelectedDefCard(cid)}
                        >
                          {def.icon} {pickText(def.name, locale)}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div
                  className={`combat-defend-actions ${hasSmokeEscape ? 'has-escape' : ''}`}
                  style={{ display: 'grid', gridTemplateColumns: hasSmokeEscape ? 'repeat(3, 1fr)' : 'repeat(2, 1fr)', gap: 10 }}
                >
                  <button
                    type="button"
                    className="pp-btn pp-btn-cyan"
                    style={{ flexDirection: 'column', padding: '12px 14px', gap: 3 }}
                    onClick={() =>
                      onDispatch({
                        type: 'combat_defender_respond',
                        action: 'defend',
                        cardId: selectedDefCard,
                      })
                    }
                    data-testid="combat-defend-btn"
                  >
                    <span style={{ fontSize: 15 }}>🛡️ {t.defendBtn}</span>
                    <span style={{ fontSize: 11, opacity: 0.88, fontWeight: 600 }}>
                      {t.defendHint}
                    </span>
                  </button>

                  <button
                    type="button"
                    className="pp-btn pp-btn-violet"
                    style={{ flexDirection: 'column', padding: '12px 14px', gap: 3 }}
                    onClick={() =>
                      onDispatch({
                        type: 'combat_defender_respond',
                        action: 'evade',
                      })
                    }
                    data-testid="combat-evade-btn"
                  >
                    <span style={{ fontSize: 15 }}>💨 {t.evadeBtn}</span>
                    <span style={{ fontSize: 11, opacity: 0.88, fontWeight: 600 }}>
                      {t.evadeHint}
                    </span>
                  </button>

                  {hasSmokeEscape && (
                    <button
                      type="button"
                      className="pp-btn pp-btn-emerald"
                      style={{ flexDirection: 'column', padding: '12px 14px', gap: 3 }}
                      onClick={() =>
                        onDispatch({
                          type: 'combat_defender_respond',
                          action: 'escape',
                          cardId: 'smoke_escape',
                        })
                      }
                      data-testid="combat-escape-btn"
                    >
                      <span style={{ fontSize: 15 }}>🌫️ {t.escapeBtn}</span>
                      <span style={{ fontSize: 11, opacity: 0.88, fontWeight: 600 }}>
                        {t.escapeHint}
                      </span>
                    </button>
                  )}
                </div>
              </>
            ) : (
              <div style={{ textAlign: 'center', color: '#b6aed4', fontWeight: 800 }}>
                ⏳ {t.waitingOpponent}
              </div>
            )}
          </div>
        )}

        {/* Step 3: Combat Resolved Summary + 1.0s Animated Bottom Progress Bar */}
        {combat.step === 'resolved' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div
              style={{
                padding: '12px 16px',
                borderRadius: 14,
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(246, 211, 121, 0.35)',
                textAlign: 'center',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div style={{ fontSize: 15, fontWeight: 900, color: '#fff' }}>
                {pickText(combat.summary, locale)}
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 14, flexWrap: 'wrap', fontSize: 13, fontWeight: 800 }}>
                {combat.escaped ? (
                  <span style={{ color: '#5ef2a8' }}>🌫️ {t.escapedSafe}</span>
                ) : combat.defenderAction === 'evade' && combat.damageToDefender === 0 ? (
                  <span style={{ color: '#5ef2a8' }}>✨ {t.evadedZero}</span>
                ) : (
                  <span style={{ color: '#fda4af' }}>
                    {defender.name}: {fmt(t.damageTaken, { n: combat.damageToDefender })}
                  </span>
                )}
                {combat.damageToAttacker > 0 && (
                  <span style={{ color: '#fbbf24' }}>
                    {attacker.name}: {fmt(t.damageTaken, { n: combat.damageToAttacker })}
                  </span>
                )}
                {combat.coinsTransferred > 0 && (
                  <span style={{ color: '#fde047' }}>
                    🪙 {fmt(t.coinsLooted, { n: combat.coinsTransferred })}
                  </span>
                )}
                {combat.cardsRewarded > 0 && (
                  <span style={{ color: '#66e8ff' }}>
                    🃏 {fmt(t.cardsLooted, { n: combat.cardsRewarded })}
                  </span>
                )}
              </div>
            </div>

            {(!isOnline ||
              isHumanActing ||
              combat.attackerId === humanPlayerId ||
              combat.defenderId === humanPlayerId) ? (
              <button
                type="button"
                className="pp-btn pp-btn-gold"
                style={{ padding: '12px 20px', fontSize: 15 }}
                onClick={() => onDispatch({ type: 'combat_acknowledge' })}
                data-testid="combat-continue-btn"
              >
                ▶ {t.continueBtn}
              </button>
            ) : (
              <div style={{ textAlign: 'center', color: '#b6aed4', fontWeight: 800 }}>
                ⏳ {t.waitingOpponent}
              </div>
            )}

            {/* Visible 1.5s Bottom Countdown Progress Bar */}
            <div className="combat-auto-bar" data-testid="combat-auto-bar" aria-hidden="true">
              <div
                key={`bar-${combat.id}`}
                className="combat-auto-bar-fill"
                style={{ animationDuration: `${RESOLVE_AUTO_MS}ms` }}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
