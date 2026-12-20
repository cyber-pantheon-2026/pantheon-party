import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BOARD_TILES,
  CHARACTER_LIST,
  applyAction,
  computeAiAction,
  createInitialGameState,
  getActorPlayerIdForPhase,
  getCharacterDef,
} from '../shared/index';
import type {
  CharacterId,
  ClientAction,
  GameState,
  Locale,
} from '../shared/types';
import { UI_STRINGS, fmt, pickText } from './i18n/translations';
import { partyAudio } from './systems/audio';
import {
  loadLocalSave,
  recordMatchResult,
  saveLocalSave,
  type PartySaveData,
} from './systems/saveManager';
import { LobbyScreen } from './components/LobbyScreen';
import { GameBoard } from './components/GameBoard';
import { PlayerHud } from './components/PlayerHud';
import { DiceWidget } from './components/DiceWidget';
import { CardHand, type PendingPickerState } from './components/CardHand';
import { CombatModal } from './components/CombatModal';
import { ShopModal } from './components/ShopModal';
import { VictoryModal } from './components/VictoryModal';
import { RulesModal } from './components/RulesModal';
import { CloudSaveModal } from './components/CloudSaveModal';

declare global {
  interface Window {
    __PANTHEON_PARTY_DEBUG__?: {
      getState: () => GameState | null;
      dispatchAction: (action: ClientAction, playerId?: string) => void;
      setSpeed: (speed: 1 | 2) => void;
      fastForwardToBoss: () => void;
      triggerTestDuel: () => void;
    };
  }
}

const HUMAN_PLAYER_ID = 'player-1';

function buildSoloMatch(selectedCharacter: CharacterId, locale: Locale): GameState {
  const humanDef = getCharacterDef(selectedCharacter);
  const rivals = CHARACTER_LIST.filter((c) => c.id !== selectedCharacter).slice(0, 3);
  return createInitialGameState({
    seed: Date.now() & 0x7fffffff,
    roomCode: 'SOLO',
    maxTurns: 30,
    players: [
      {
        id: HUMAN_PLAYER_ID,
        name: pickText(humanDef.name, locale),
        characterId: selectedCharacter,
        isAi: false,
        connected: true,
      },
      ...rivals.map((r, idx) => ({
        id: `ai-${idx + 2}`,
        name: pickText(r.name, locale),
        characterId: r.id,
        isAi: true,
        connected: true,
      })),
    ],
  });
}

export const App: React.FC = () => {
  const [save, setSave] = useState<PartySaveData>(() => loadLocalSave());
  const [screen, setScreen] = useState<'lobby' | 'game'>('lobby');
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [picker, setPicker] = useState<PendingPickerState>(null);
  const [showRules, setShowRules] = useState(false);
  const [showCloudSave, setShowCloudSave] = useState(false);

  const recordedMatchRef = useRef<number | null>(null);
  const stateRef = useRef<GameState | null>(null);
  stateRef.current = gameState;

  const locale: Locale = save.locale;
  const speed: 1 | 2 = save.speed;
  const muted: boolean = save.muted;
  const t = UI_STRINGS[locale];

  // Sync mute state to audio engine
  useEffect(() => {
    partyAudio.setMuted(muted);
  }, [muted]);

  // Manage BGM track cleanly based on screen & Boss presence
  const hasBossAlive = Boolean(gameState?.mobs.some((m) => m.isBoss));
  useEffect(() => {
    if (screen === 'lobby') {
      void partyAudio.playBgm('lobby');
    } else if (hasBossAlive) {
      void partyAudio.playBgm('boss');
    } else {
      void partyAudio.playBgm('board');
    }
  }, [screen, hasBossAlive]);

  const updateSave = useCallback((updater: (prev: PartySaveData) => PartySaveData) => {
    setSave((prev) => {
      const next = updater(prev);
      saveLocalSave(next);
      return next;
    });
  }, []);

  const handleChangeLocale = (nextLocale: Locale) => {
    partyAudio.unlock();
    partyAudio.playSfx('click');
    updateSave((prev) => ({ ...prev, locale: nextLocale }));
  };

  const handleSelectCharacter = (id: CharacterId) => {
    partyAudio.unlock();
    partyAudio.playSfx('click');
    updateSave((prev) => ({ ...prev, selectedCharacter: id }));
  };

  const handleToggleMute = () => {
    partyAudio.unlock();
    updateSave((prev) => ({ ...prev, muted: !prev.muted }));
  };

  const handleSetSpeed = useCallback(
    (nextSpeed: 1 | 2) => {
      partyAudio.playSfx('click');
      updateSave((prev) => ({ ...prev, speed: nextSpeed }));
    },
    [updateSave],
  );

  const startSoloMatch = useCallback(() => {
    partyAudio.unlock();
    partyAudio.playSfx('skill');
    recordedMatchRef.current = null;
    setPicker(null);
    const fresh = buildSoloMatch(save.selectedCharacter, save.locale);
    setGameState(fresh);
    setScreen('game');
  }, [save.locale, save.selectedCharacter]);

  const dispatchGameAction = useCallback(
    (action: ClientAction, explicitActorId?: string) => {
      setGameState((prev) => {
        if (!prev || prev.phase === 'game_over') return prev;
        const actorId =
          explicitActorId ??
          getActorPlayerIdForPhase(prev) ??
          prev.players[prev.activePlayerIndex]?.id;
        if (!actorId) return prev;

        // Play tactile SFX based on action
        if (action.type === 'roll_move' || action.type === 'roll_recovery') {
          partyAudio.playSfx('dice');
        } else if (action.type === 'step_move') {
          partyAudio.playSfx('hop');
        } else if (action.type === 'play_card' || action.type === 'shop_buy') {
          partyAudio.playSfx('card');
        } else if (action.type === 'use_skill') {
          partyAudio.playSfx('skill');
        } else if (action.type === 'respond_levelup' && action.accept) {
          partyAudio.playSfx('levelup');
        } else if (action.type === 'combat_attacker_roll') {
          partyAudio.playSfx('clash');
        } else if (action.type === 'combat_defender_respond') {
          partyAudio.playSfx(action.action === 'evade' ? 'evade' : 'clash');
        }

        const next = applyAction(prev, actorId, action);

        // Post-transition SFX
        if (!prev.bossSpawned && next.bossSpawned) {
          partyAudio.playSfx('boss');
        }
        if (
          next.activeCombat?.step === 'resolved' &&
          prev.activeCombat?.step !== 'resolved' &&
          next.activeCombat.koVictimId
        ) {
          partyAudio.playSfx('ko');
        }
        if (next.phase === 'game_over') {
          partyAudio.playSfx('victory');
        }

        return next;
      });
    },
    [],
  );

  // Record career stats once when match reaches game_over
  useEffect(() => {
    if (!gameState || gameState.phase !== 'game_over') return;
    if (recordedMatchRef.current === gameState.seed) return;
    recordedMatchRef.current = gameState.seed;
    const human = gameState.players.find((p) => p.id === HUMAN_PLAYER_ID);
    if (!human) return;
    setSave((prev) =>
      recordMatchResult(prev, {
        characterId: human.characterId,
        won: gameState.winnerId === human.id,
        coinsEarned: human.stats.coinsEarned,
        duelsWon: human.stats.duelsWon,
        bossHits: human.stats.bossHits,
      }),
    );
  }, [gameState]);

  // Step-by-step movement animation loop AND AI automatic turn execution loop
  useEffect(() => {
    if (screen !== 'game' || !gameState || gameState.phase === 'game_over') {
      return undefined;
    }

    // 1. Step-by-step moving animation for BOTH human and AI
    if (gameState.phase === 'moving') {
      const stepDelay = speed === 2 ? 110 : 220;
      const timer = window.setTimeout(() => {
        const activeId = gameState.players[gameState.activePlayerIndex]?.id;
        if (activeId) {
          dispatchGameAction({ type: 'step_move' }, activeId);
        }
      }, stepDelay);
      return () => window.clearTimeout(timer);
    }

    // 2. Check who acts in current phase
    const actorId = getActorPlayerIdForPhase(gameState);
    if (!actorId) return undefined;

    const actor = gameState.players.find((p) => p.id === actorId);
    const isAiActor = Boolean(actor?.isAi);

    // Also auto-advance AI-vs-AI combat resolved screens smoothly
    const isAiOnlyCombatResolved =
      gameState.phase === 'combat' &&
      gameState.activeCombat?.step === 'resolved' &&
      gameState.activeCombat.attackerId !== HUMAN_PLAYER_ID &&
      gameState.activeCombat.defenderId !== HUMAN_PLAYER_ID;

    if (isAiActor || isAiOnlyCombatResolved) {
      const delay = isAiOnlyCombatResolved
        ? speed === 2
          ? 360
          : 780
        : gameState.phase === 'combat'
          ? speed === 2
            ? 300
            : 600
          : speed === 2
            ? 240
            : 520;

      const timer = window.setTimeout(() => {
        if (isAiOnlyCombatResolved) {
          dispatchGameAction({ type: 'combat_acknowledge' }, actorId);
        } else {
          const aiAct = computeAiAction(gameState, actorId);
          dispatchGameAction(aiAct, actorId);
        }
      }, delay);
      return () => window.clearTimeout(timer);
    }

    return undefined;
  }, [screen, gameState, speed, dispatchGameAction]);

  // Clear inline card/skill picker whenever phase leaves turn_start
  useEffect(() => {
    if (!gameState || gameState.phase !== 'turn_start') {
      setPicker(null);
    }
  }, [gameState?.phase]);

  // Expose Playwright QA Debug Hook
  useEffect(() => {
    window.__PANTHEON_PARTY_DEBUG__ = {
      getState: () => stateRef.current,
      dispatchAction: (action: ClientAction, playerId?: string) => {
        dispatchGameAction(action, playerId);
      },
      setSpeed: (nextSpeed: 1 | 2) => {
        handleSetSpeed(nextSpeed);
      },
      fastForwardToBoss: () => {
        setGameState((prev) => {
          if (!prev) return prev;
          const clone: GameState = JSON.parse(JSON.stringify(prev));
          clone.turn = Math.max(clone.turn, 10);
          clone.bossSpawned = true;
          const alreadyBoss = clone.mobs.some((m) => m.isBoss);
          if (!alreadyBoss) {
            const richest = [...clone.players]
              .filter((p) => !p.isKo)
              .sort((a, b) => b.coins - a.coins)[0];
            const spawnTile =
              BOARD_TILES.find((tile) => tile.type !== 'home' && tile.id !== richest?.tileId) ??
              BOARD_TILES[5];
            clone.mobs.push({
              id: 'boss-jensen-debug',
              kind: 'boss_jensen',
              isBoss: true,
              name: {
                'zh-TW': '黑皮衣老黃',
                en: 'Boss Jensen',
                ja: '革ジャン老黄',
              },
              sprite: './sprites/jensen_huang.webp',
              tileId: spawnTile.id,
              hp: 14,
              maxHp: 14,
              atk: 3,
              def: 1,
              eva: 0,
              rewardCoins: 28,
              rewardCards: 2,
              targetPlayerId: richest?.id,
            });
          }
          return clone;
        });
      },
      triggerTestDuel: () => {
        setGameState((prev) => {
          if (!prev) return prev;
          const clone: GameState = JSON.parse(JSON.stringify(prev));
          const human = clone.players.find((p) => p.id === HUMAN_PLAYER_ID);
          const rival = clone.players.find((p) => p.id !== HUMAN_PLAYER_ID && !p.isKo);
          if (!human || !rival) return prev;
          clone.phase = 'combat';
          clone.activeCombat = {
            id: `debug-duel-${Date.now()}`,
            attackerId: human.id,
            defenderId: rival.id,
            attackerIsMob: false,
            defenderIsMob: false,
            tileId: human.tileId,
            step: 'attacker_card',
            damageToDefender: 0,
            damageToAttacker: 0,
            coinsTransferred: 0,
            cardsRewarded: 0,
            summary: {
              'zh-TW': '決鬥開始！',
              en: 'Duel begins!',
              ja: '決闘開始！',
            },
          };
          return clone;
        });
      },
    };
    return () => {
      delete window.__PANTHEON_PARTY_DEBUG__;
    };
  }, [dispatchGameAction, handleSetSpeed]);

  const handleTriggerHumanSkill = () => {
    if (!gameState) return;
    const human = gameState.players.find((p) => p.id === HUMAN_PLAYER_ID);
    if (!human) return;
    partyAudio.unlock();

    switch (human.characterId) {
      case 'gemini':
        setPicker({ kind: 'skill_gemini' });
        break;
      case 'claude':
        setPicker({ kind: 'skill_claude' });
        break;
      case 'grok':
        setPicker({ kind: 'skill_grok_mode' });
        break;
      case 'chatgpt':
      case 'deepseek':
        dispatchGameAction({ type: 'use_skill' }, human.id);
        break;
    }
  };

  const handleBackToLobby = () => {
    partyAudio.playSfx('click');
    setPicker(null);
    setGameState(null);
    setScreen('lobby');
  };

  if (screen === 'lobby' || !gameState) {
    return (
      <>
        <LobbyScreen
          locale={locale}
          selectedCharacter={save.selectedCharacter}
          save={save}
          muted={muted}
          onChangeLocale={handleChangeLocale}
          onSelectCharacter={handleSelectCharacter}
          onStartSolo={startSoloMatch}
          onOpenRules={() => {
            partyAudio.unlock();
            partyAudio.playSfx('click');
            setShowRules(true);
          }}
          onOpenCloudSave={() => {
            partyAudio.unlock();
            partyAudio.playSfx('click');
            setShowCloudSave(true);
          }}
          onToggleMute={handleToggleMute}
        />
        {showRules && (
          <RulesModal locale={locale} onClose={() => setShowRules(false)} />
        )}
        {showCloudSave && (
          <CloudSaveModal
            locale={locale}
            save={save}
            onUpdateSave={(next) => {
              saveLocalSave(next);
              setSave(next);
            }}
            onClose={() => setShowCloudSave(false)}
          />
        )}
      </>
    );
  }

  const humanPlayer =
    gameState.players.find((p) => p.id === HUMAN_PLAYER_ID) ?? gameState.players[0];
  const actorId = getActorPlayerIdForPhase(gameState);
  const isHumanTurn = actorId === HUMAN_PLAYER_ID;

  const bossMob = gameState.mobs.find((m) => m.isBoss);
  const bossTarget = bossMob?.targetPlayerId
    ? gameState.players.find((p) => p.id === bossMob.targetPlayerId)
    : undefined;
  const turnsUntilBoss = Math.max(0, 10 - gameState.turn);

  const recentLogs = gameState.log.slice(-8).reverse();

  return (
    <div className="game-shell" data-testid="game-screen">
      {/* Top Utility Bar */}
      <header className="top-bar">
        <div className="top-bar-left">
          <span style={{ fontFamily: 'Cinzel, serif', fontWeight: 800, color: '#f6d379', fontSize: 15 }}>
            ✦ PANTHEON PARTY
          </span>
          <span className="turn-pill" data-testid="turn-counter">
            {fmt(t.turnLabel, { t: gameState.turn, max: gameState.maxTurns })}
          </span>
        </div>

        <div className="top-bar-center">
          {bossMob ? (
            <div className="boss-banner active" data-testid="boss-banner">
              <span>{t.bossActiveBanner}</span>
              {bossTarget && (
                <span>
                  🎯{' '}
                  {fmt(t.bossHunting, {
                    name: pickText(getCharacterDef(bossTarget.characterId).name, locale),
                  })}
                </span>
              )}
            </div>
          ) : (
            <div className="boss-banner" data-testid="boss-countdown">
              👑{' '}
              {turnsUntilBoss > 0
                ? fmt(t.bossCountdown, { n: turnsUntilBoss })
                : t.bossActiveBanner}
            </div>
          )}
        </div>

        <div className="top-bar-right">
          <button
            type="button"
            className={`top-icon-btn ${speed === 1 ? 'active' : ''}`}
            onClick={() => handleSetSpeed(1)}
            data-testid="speed-1x-btn"
          >
            1×
          </button>
          <button
            type="button"
            className={`top-icon-btn ${speed === 2 ? 'active' : ''}`}
            onClick={() => handleSetSpeed(2)}
            data-testid="speed-2x-btn"
          >
            2×
          </button>
          <button
            type="button"
            className="top-icon-btn"
            onClick={handleToggleMute}
            title={muted ? t.soundOff : t.soundOn}
          >
            {muted ? '🔇' : '🔊'}
          </button>
          <button
            type="button"
            className="top-icon-btn"
            onClick={() => setShowRules(true)}
            data-testid="topbar-rules-btn"
          >
            ?
          </button>
          <button
            type="button"
            className="top-icon-btn"
            onClick={handleBackToLobby}
            data-testid="topbar-lobby-btn"
          >
            🏠 {t.backToLobby}
          </button>
        </div>
      </header>

      {/* Main Arena: 4-Corner HUD + 2.5D Interactive Board */}
      <main className="arena-stage">
        <PlayerHud
          players={gameState.players}
          activePlayerIndex={gameState.activePlayerIndex}
          humanPlayerId={HUMAN_PLAYER_ID}
          locale={locale}
        />

        <GameBoard
          state={gameState}
          locale={locale}
          humanPlayerId={HUMAN_PLAYER_ID}
          speed={speed}
          onChooseBranch={(nextTileId) =>
            dispatchGameAction({ type: 'choose_branch', nextTileId }, HUMAN_PLAYER_ID)
          }
        />
      </main>

      {/* Bottom Control Dock */}
      <footer className="bottom-dock">
        <DiceWidget
          state={gameState}
          humanPlayer={humanPlayer}
          isHumanTurn={isHumanTurn}
          locale={locale}
          onRollMove={() => dispatchGameAction({ type: 'roll_move' }, HUMAN_PLAYER_ID)}
          onRollRecovery={() =>
            dispatchGameAction({ type: 'roll_recovery' }, HUMAN_PLAYER_ID)
          }
          onTriggerSkill={handleTriggerHumanSkill}
        />

        <CardHand
          state={gameState}
          humanPlayer={humanPlayer}
          isHumanTurn={isHumanTurn}
          locale={locale}
          picker={picker}
          onSetPicker={setPicker}
          onDispatch={(act) => dispatchGameAction(act, HUMAN_PLAYER_ID)}
        />

        {/* Party Feed Log */}
        <aside className="feed-dock" data-testid="party-feed">
          <div className="feed-header">📜 {t.feedTitle}</div>
          <div className="feed-list">
            {recentLogs.map((entry) => (
              <div key={entry.id} className={`feed-entry tone-${entry.tone}`}>
                <span style={{ opacity: 0.65, marginRight: 4 }}>T{entry.turn}</span>
                {pickText(entry.text, locale)}
              </div>
            ))}
          </div>
        </aside>
      </footer>

      {/* Level-Up Interactive Prompt */}
      {gameState.phase === 'prompt_levelup' &&
        gameState.pendingLevelUp?.playerId === HUMAN_PLAYER_ID && (
          <div className="prompt-toast-backdrop" data-testid="levelup-prompt">
            <div className="prompt-banner">
              <div style={{ fontSize: 38 }}>⭐</div>
              <h3 style={{ margin: 0, fontSize: 24, color: '#ffeaa7' }}>
                {t.levelUpTitle}
              </h3>
              <p style={{ margin: 0, fontSize: 14, color: '#e9e4ff', lineHeight: 1.5 }}>
                {fmt(t.levelUpDesc, {
                  cost: gameState.pendingLevelUp.cost,
                  next: gameState.pendingLevelUp.nextLevel,
                })}
              </p>
              <div className="prompt-actions">
                <button
                  type="button"
                  className="pp-btn pp-btn-gold"
                  onClick={() =>
                    dispatchGameAction(
                      { type: 'respond_levelup', accept: true },
                      HUMAN_PLAYER_ID,
                    )
                  }
                  data-testid="levelup-accept-btn"
                >
                  ★ {fmt(t.levelUpAccept, { cost: gameState.pendingLevelUp.cost })}
                </button>
                <button
                  type="button"
                  className="pp-btn pp-btn-glass"
                  onClick={() =>
                    dispatchGameAction(
                      { type: 'respond_levelup', accept: false },
                      HUMAN_PLAYER_ID,
                    )
                  }
                  data-testid="levelup-skip-btn"
                >
                  {t.levelUpSkip}
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Duel Challenge Interactive Prompt */}
      {gameState.phase === 'prompt_duel' &&
        gameState.pendingDuel?.attackerId === HUMAN_PLAYER_ID && (() => {
          const defender = gameState.players.find(
            (p) => p.id === gameState.pendingDuel?.defenderId,
          );
          const defName = defender
            ? pickText(getCharacterDef(defender.characterId).name, locale)
            : '';
          return (
            <div className="prompt-toast-backdrop" data-testid="duel-prompt">
              <div className="prompt-banner duel">
                <div style={{ fontSize: 38 }}>⚔️</div>
                <h3 style={{ margin: 0, fontSize: 24, color: '#ff8fab' }}>
                  {t.duelPromptTitle}
                </h3>
                <p style={{ margin: 0, fontSize: 14, color: '#e9e4ff', lineHeight: 1.5 }}>
                  {fmt(t.duelPromptDesc, { name: defName })}
                </p>
                <div className="prompt-actions">
                  <button
                    type="button"
                    className="pp-btn pp-btn-crimson"
                    onClick={() =>
                      dispatchGameAction(
                        { type: 'respond_duel', accept: true },
                        HUMAN_PLAYER_ID,
                      )
                    }
                    data-testid="duel-accept-btn"
                  >
                    ⚔️ {t.duelAccept}
                  </button>
                  <button
                    type="button"
                    className="pp-btn pp-btn-glass"
                    onClick={() =>
                      dispatchGameAction(
                        { type: 'respond_duel', accept: false },
                        HUMAN_PLAYER_ID,
                      )
                    }
                    data-testid="duel-skip-btn"
                  >
                    {t.duelSkip}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      {/* Shop Modal */}
      {gameState.phase === 'choose_shop' && (
        <ShopModal
          state={gameState}
          humanPlayerId={HUMAN_PLAYER_ID}
          locale={locale}
          onBuy={(cardId) =>
            dispatchGameAction({ type: 'shop_buy', cardId }, HUMAN_PLAYER_ID)
          }
          onClose={() =>
            dispatchGameAction({ type: 'shop_close' }, HUMAN_PLAYER_ID)
          }
        />
      )}

      {/* Combat Modal */}
      {gameState.phase === 'combat' && gameState.activeCombat && (
        <CombatModal
          state={gameState}
          humanPlayerId={HUMAN_PLAYER_ID}
          locale={locale}
          onDispatch={(act) => dispatchGameAction(act)}
        />
      )}

      {/* Victory Podium Modal */}
      {gameState.phase === 'game_over' && (
        <VictoryModal
          state={gameState}
          locale={locale}
          onPlayAgain={startSoloMatch}
          onReturnLobby={handleBackToLobby}
        />
      )}

      {/* Rules Modal */}
      {showRules && (
        <RulesModal locale={locale} onClose={() => setShowRules(false)} />
      )}
    </div>
  );
};
