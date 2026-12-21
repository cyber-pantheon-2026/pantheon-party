import React from 'react';
import { getCharacterDef } from '../../shared/index';
import type { GameState, Locale } from '../../shared/types';
import { UI_STRINGS, pickText } from '../i18n/translations';
import { getHudPortraitUrl } from '../systems/artAssets';

interface VictoryModalProps {
  state: GameState;
  locale: Locale;
  humanPlayerId?: string;
  canPlayAgain?: boolean;
  onPlayAgain: () => void;
  onReturnLobby: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  state,
  locale,
  humanPlayerId,
  canPlayAgain = true,
  onPlayAgain,
  onReturnLobby,
}) => {
  if (state.phase !== 'game_over') return null;

  const t = UI_STRINGS[locale];
  const rankedPlayers = (
    state.rankings.length > 0
      ? state.rankings.map((id) => state.players.find((p) => p.id === id)).filter(Boolean)
      : [...state.players].sort((a, b) => b.level - a.level || b.coins - a.coins)
  ) as typeof state.players;

  const winner = rankedPlayers[0] ?? state.players[0];
  const winnerDef = getCharacterDef(winner.characterId);

  // Fun match awards
  const duelKing = [...state.players].sort((a, b) => b.stats.duelsWon - a.stats.duelsWon)[0];
  const coinTycoon = [...state.players].sort((a, b) => b.stats.coinsEarned - a.stats.coinsEarned)[0];
  const cardMaster = [...state.players].sort((a, b) => b.stats.cardsPlayed - a.stats.cardsPlayed)[0];
  const bossSlayer = [...state.players].sort((a, b) => b.stats.bossHits - a.stats.bossHits)[0];

  const medals = ['🥇', '🥈', '🥉', '4️⃣'];

  return (
    <div className="modal-backdrop" data-testid="victory-modal">
      <div className="modal-card" style={{ maxWidth: 740 }}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title">🏆 {t.victoryTitle}</h2>
            <div style={{ fontSize: 12, color: '#b6aed4' }}>{t.victorySub}</div>
          </div>
          <span className="turn-pill">
            Turn {state.turn}
          </span>
        </div>

        {/* Champion Hero Banner */}
        <div className="podium-hero">
          <img
            src={getHudPortraitUrl(winner.characterId)}
            alt={pickText(winnerDef.name, locale)}
            draggable={false}
          />
          <div>
            <div style={{ fontSize: 11, fontWeight: 900, letterSpacing: '0.16em', color: '#ffeaa7' }}>
              👑 {t.winnerCrown}
            </div>
            <div style={{ fontSize: 28, fontWeight: 900, color: winnerDef.accentColor }}>
              {pickText(winnerDef.name, locale)}
            </div>
            <div style={{ fontSize: 14, color: '#e9e4ff', fontWeight: 800, marginTop: 4 }}>
              ★ Lv.{winner.level} · 🪙 {winner.coins} · ⚔️ {winner.stats.duelsWon}
            </div>
          </div>
        </div>

        {/* 1st–4th Rankings Table */}
        <table className="ranking-table">
          <thead>
            <tr>
              <th>{t.rankCol}</th>
              <th>{t.playerCol}</th>
              <th>{t.levelCol}</th>
              <th>{t.coinsCol}</th>
              <th>{t.duelsCol}</th>
            </tr>
          </thead>
          <tbody>
            {rankedPlayers.map((p, idx) => {
              const def = getCharacterDef(p.characterId);
              return (
                <tr key={p.id}>
                  <td style={{ fontSize: 16 }}>{medals[idx] ?? idx + 1}</td>
                  <td style={{ fontWeight: 900, color: def.accentColor }}>
                    {!p.isAi && p.name ? p.name : pickText(def.name, locale)}{' '}
                    {humanPlayerId ? (p.id === humanPlayerId ? `(${t.youBadge})` : '') : !p.isAi ? `(${t.youBadge})` : ''}
                  </td>
                  <td style={{ color: '#fde047', fontWeight: 800 }}>
                    {'★'.repeat(p.level)}{'☆'.repeat(Math.max(0, 3 - p.level))}
                  </td>
                  <td style={{ fontWeight: 800 }}>🪙 {p.coins}</td>
                  <td>{p.stats.duelsWon}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Match Awards */}
        <div className="awards-row">
          {duelKing && duelKing.stats.duelsWon > 0 && (
            <span className="award-chip">
              ⚔️ {t.awardDuelKing}: {pickText(getCharacterDef(duelKing.characterId).name, locale)} ({duelKing.stats.duelsWon})
            </span>
          )}
          {coinTycoon && (
            <span className="award-chip">
              🪙 {t.awardCoinTycoon}: {pickText(getCharacterDef(coinTycoon.characterId).name, locale)} ({coinTycoon.stats.coinsEarned})
            </span>
          )}
          {cardMaster && cardMaster.stats.cardsPlayed > 0 && (
            <span className="award-chip">
              🃏 {t.awardCardMaster}: {pickText(getCharacterDef(cardMaster.characterId).name, locale)} ({cardMaster.stats.cardsPlayed})
            </span>
          )}
          {bossSlayer && bossSlayer.stats.bossHits > 0 && (
            <span className="award-chip">
              🔥 {t.awardBossSlayer}: {pickText(getCharacterDef(bossSlayer.characterId).name, locale)} ({bossSlayer.stats.bossHits})
            </span>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
          <button
            type="button"
            className="pp-btn pp-btn-glass"
            onClick={onReturnLobby}
            data-testid="victory-lobby-btn"
          >
            🏠 {t.returnLobbyBtn}
          </button>
          {canPlayAgain && (
            <button
              type="button"
              className="pp-btn pp-btn-gold"
              onClick={onPlayAgain}
              data-testid="victory-again-btn"
            >
              🎲 {t.playAgainBtn}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
