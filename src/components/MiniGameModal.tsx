import React, { useEffect } from 'react';
import type { GameState, Locale, RpsChoice } from '../../shared/types';
import { UI_STRINGS, pickText } from '../i18n/translations';
import { getAvatarUrl } from '../systems/artAssets';
import { partyAudio } from '../systems/audio';

interface MiniGameModalProps {
  state: GameState;
  humanPlayerId: string;
  locale: Locale;
  speed: 1 | 2;
  onMove: (payload: { rpsChoice?: RpsChoice; cellIndex?: number }) => void;
  onAcknowledge: () => void;
}

const RPS_ICONS: Record<RpsChoice, string> = {
  rock: '✊',
  paper: '✋',
  scissors: '✌️',
};

export const MiniGameModal: React.FC<MiniGameModalProps> = ({
  state,
  humanPlayerId,
  locale,
  speed,
  onMove,
  onAcknowledge,
}) => {
  const mg = state.pendingMiniGame;
  const isHuman = mg?.playerId === humanPlayerId;
  const resolved = Boolean(mg && mg.outcome !== 'pending');

  // Auto-advance smoothly when mini-game finishes (no forced click!)
  useEffect(() => {
    if (!mg || !resolved || !isHuman) return undefined;
    if (mg.outcome === 'win') partyAudio.playSfx('minigame_win');
    else if (mg.outcome === 'lose') partyAudio.playSfx('minigame_lose');
    else partyAudio.playSfx('event');

    const delay = speed === 2 ? 1100 : 1850;
    const timer = window.setTimeout(() => {
      onAcknowledge();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [mg?.outcome, resolved, isHuman, speed, onAcknowledge, mg]);

  if (state.phase !== 'minigame' || !mg) return null;

  const t = UI_STRINGS[locale];
  const oppName = pickText(mg.opponentName, locale);
  const outcomeTitle =
    mg.outcome === 'win'
      ? t.miniWin
      : mg.outcome === 'draw'
        ? t.miniDraw
        : mg.outcome === 'lose'
          ? t.miniLose
          : '';

  return (
    <div className="modal-backdrop temple-backdrop" data-testid="minigame-modal">
      <div className="modal-card temple-panel minigame-modal-card">
        <div className="temple-corner tl" />
        <div className="temple-corner tr" />
        <div className="temple-corner bl" />
        <div className="temple-corner br" />

        <div className="minigame-header">
          <div className="minigame-badge">
            {mg.kind === 'rps' ? `✊✌️✋ ${t.miniRpsTitle}` : `⭕❌ ${t.miniOoxxTitle}`}
          </div>
          <div className="minigame-opp-chip">
            <img
              src={getAvatarUrl(mg.opponentCharacterId)}
              alt={oppName}
              draggable={false}
            />
            <span>VS {oppName}</span>
          </div>
        </div>

        {/* MODE 1: ROCK PAPER SCISSORS */}
        {mg.kind === 'rps' && (
          <div className="rps-stage">
            {mg.outcome === 'pending' ? (
              <div className="rps-choices-row">
                {(['rock', 'paper', 'scissors'] as const).map((choice) => (
                  <button
                    key={choice}
                    type="button"
                    className="rps-choice-btn"
                    disabled={!isHuman}
                    onClick={() => {
                      partyAudio.playSfx('click');
                      onMove({ rpsChoice: choice });
                    }}
                    data-testid={`rps-btn-${choice}`}
                  >
                    <span className="rps-emoji">{RPS_ICONS[choice]}</span>
                    <span className="rps-label">
                      {choice === 'rock'
                        ? t.miniRock
                        : choice === 'paper'
                          ? t.miniPaper
                          : t.miniScissors}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="rps-result-versus">
                <div className="rps-hand-box">
                  <span className="rps-big-emoji">
                    {mg.playerRps ? RPS_ICONS[mg.playerRps] : '✊'}
                  </span>
                  <span>{t.youBadge}</span>
                </div>
                <div className="rps-vs-word">VS</div>
                <div className="rps-hand-box">
                  <span className="rps-big-emoji">
                    {mg.opponentRps ? RPS_ICONS[mg.opponentRps] : '✌️'}
                  </span>
                  <span>{oppName}</span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* MODE 2: TIC-TAC-TOE (OOXX) */}
        {mg.kind === 'ooxx' && mg.board && (
          <div className="ooxx-grid" data-testid="ooxx-board">
            {mg.board.map((cell, idx) => (
              <button
                key={idx}
                type="button"
                className={`ooxx-cell ${cell === 'O' ? 'is-o' : cell === 'X' ? 'is-x' : ''}`}
                disabled={!isHuman || resolved || cell !== null}
                onClick={() => {
                  partyAudio.playSfx('click');
                  onMove({ cellIndex: idx });
                }}
                data-testid={`ooxx-cell-${idx}`}
              >
                {cell === 'O' ? '⭕' : cell === 'X' ? '❌' : ''}
              </button>
            ))}
          </div>
        )}

        {/* Result Box with Auto-Advance */}
        {resolved && (
          <div
            className={`minigame-result-box outcome-${mg.outcome}`}
            data-testid="minigame-result"
          >
            <div className="minigame-outcome-title">{outcomeTitle}</div>
            {mg.summary && (
              <div className="minigame-outcome-desc">
                {pickText(mg.summary, locale)}
              </div>
            )}
            <div className="minigame-auto-hint">{t.miniAutoNext}</div>
            {isHuman && (
              <button
                type="button"
                className="pp-btn pp-btn-gold"
                style={{ marginTop: 8 }}
                onClick={() => {
                  partyAudio.playSfx('click');
                  onAcknowledge();
                }}
                data-testid="minigame-continue-btn"
              >
                ▶ {t.continueBtn}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
