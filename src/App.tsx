import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BOARD_TILES,
  CHARACTER_LIST,
  FORTUNE_TAROT_DECK,
  ROULETTE_SLICES,
  applyAction,
  computeAiAction,
  createInitialGameState,
  getActorPlayerIdForPhase,
  getCharacterDef,
} from '../shared/index';
import type {
  CharacterId,
  ClientAction,
  CutInEvent,
  GameState,
  Locale,
} from '../shared/types';
import { UI_STRINGS, fmt, pickText } from './i18n/translations';
import { probeV2ArtPack } from './systems/artAssets';
import { partyAudio } from './systems/audio';
import {
  loadLocalSave,
  recordMatchResult,
  saveLocalSave,
  type PartySaveData,
} from './systems/saveManager';
import { LobbyScreen } from './components/LobbyScreen';
import { GameBoard3D } from './components/GameBoard3D';
import { PlayerHud } from './components/PlayerHud';
import { DiceWidget } from './components/DiceWidget';
import { CardHand, type PendingPickerState } from './components/CardHand';
import { CombatModal } from './components/CombatModal';
import { RouletteModal } from './components/RouletteModal';
import { FortuneGiftModal } from './components/FortuneGiftModal';
import { CutInOverlay } from './components/CutInOverlay';
import { ShopModal } from './components/ShopModal';
import { VictoryModal } from './components/VictoryModal';
import { RulesModal } from './components/RulesModal';
import { CloudSaveModal } from './components/CloudSaveModal';
import type { GraphicsQuality, ScenePerfMetrics } from './three/BoardScene3D';

interface BoardCameraApi {
  recenter: () => void;
  pan: (dx: number, dz: number) => void;
  zoom: (delta: number) => void;
  focusCloseUp?: (seatIndex?: number) => void;
  previewExpression?: (
    seatIndex: number,
    expr: 'normal' | 'angry' | 'defeated' | 'happy'
  ) => void;
  getPerfMetrics?: () => ScenePerfMetrics;
}

declare global {
  interface Window {
    __PANTHEON_PARTY_DEBUG__?: {
      getState: () => GameState | null;
      dispatchAction: (action: ClientAction, playerId?: string) => void;
      setSpeed: (speed: 1 | 2) => void;
      setQuality: (quality: GraphicsQuality) => void;
      fastForwardToBoss: () => void;
      triggerTestDuel: () => void;
      triggerRoulette: () => void;
      triggerFortune: () => void;
      triggerGiftBox: () => void;
      triggerCutIn: (kind?: CutInEvent['kind']) => void;
      panCamera: (dx: number, dz: number) => void;
      zoomCamera: (delta: number) => void;
      recenterCamera: () => void;
      focusCloseUp: (seatIndex?: number) => void;
      previewExpression: (
        seatIndex: number,
        expr: 'normal' | 'angry' | 'defeated' | 'happy'
      ) => void;
      getPerfMetrics: () => ScenePerfMetrics | null;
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
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>('balanced');
  const [recenterSeq, setRecenterSeq] = useState(0);
  const [v2ArtRevision, setV2ArtRevision] = useState(0);
  const [feedCollapsed, setFeedCollapsed] = useState(
    () => typeof window !== 'undefined' && window.innerWidth <= 900,
  );
  const [activeBannerCutIn, setActiveBannerCutIn] = useState<CutInEvent | null>(null);

  const recordedMatchRef = useRef<number | null>(null);
  const lastCutInSeqRef = useRef<number>(0);
  const cameraApiRef = useRef<BoardCameraApi | null>(null);
  const stateRef = useRef<GameState | null>(null);
  stateRef.current = gameState;

  const locale: Locale = save.locale;
  const speed: 1 | 2 = save.speed;
  const muted: boolean = save.muted;
  const t = UI_STRINGS[locale];

  // Probe optional v2 Astral Party art pack once on mount and auto-upgrade cleanly
  useEffect(() => {
    let alive = true;
    void probeV2ArtPack().then((res) => {
      if (alive && res.v2Ready) {
        setV2ArtRevision((rev) => rev + 1);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  // Sync mute state to audio engine
  useEffect(() => {
    partyAudio.setMuted(muted);
  }, [muted]);

  // Manage BGM track cleanly: lobby -> board -> boss during combat or Boss presence!
  const hasBossAlive = Boolean(gameState?.mobs.some((m) => m.isBoss));
  const isInCombat = gameState?.phase === 'combat';
  useEffect(() => {
    if (screen === 'lobby') {
      void partyAudio.playBgm('lobby');
    } else if (hasBossAlive || isInCombat) {
      void partyAudio.playBgm('boss');
    } else {
      void partyAudio.playBgm('board');
    }
  }, [screen, hasBossAlive, isInCombat]);

  // Trigger kinetic Banner Flash Cut-In whenever gameState.lastCutIn.seq increments
  useEffect(() => {
    const cutIn = gameState?.lastCutIn;
    if (!cutIn || cutIn.seq <= lastCutInSeqRef.current) return undefined;
    lastCutInSeqRef.current = cutIn.seq;
    // Skip banner flash if interactive duel prompt is already up for human
    if (
      gameState?.phase === 'prompt_duel' &&
      gameState.pendingDuel?.attackerId === HUMAN_PLAYER_ID
    ) {
      return undefined;
    }
    setActiveBannerCutIn(cutIn);
    const duration = speed === 2 ? 900 : 1450;
    const timer = window.setTimeout(() => {
      setActiveBannerCutIn((curr) => (curr?.seq === cutIn.seq ? null : curr));
    }, duration);
    return () => window.clearTimeout(timer);
  }, [gameState?.lastCutIn, gameState?.phase, gameState?.pendingDuel?.attackerId, speed]);

  // Bind Spacebar to recenter the 3D camera during gameplay!
  useEffect(() => {
    if (screen !== 'game') return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'button') return;
      e.preventDefault();
      cameraApiRef.current?.recenter();
      setRecenterSeq((n) => n + 1);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [screen]);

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

  const handleRecenterCamera = useCallback(() => {
    partyAudio.playSfx('click');
    cameraApiRef.current?.recenter();
    setRecenterSeq((n) => n + 1);
  }, []);

  const startSoloMatch = useCallback(() => {
    partyAudio.unlock();
    partyAudio.playSfx('skill');
    recordedMatchRef.current = null;
    lastCutInSeqRef.current = 0;
    setActiveBannerCutIn(null);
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
        } else if (
          action.type === 'play_card' ||
          action.type === 'shop_buy' ||
          action.type === 'choose_fortune'
        ) {
          partyAudio.playSfx('card');
        } else if (action.type === 'use_skill' || action.type === 'spin_roulette') {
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
      const stepDelay = speed === 2 ? 120 : 240;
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
      let delay = speed === 2 ? 250 : 520;
      if (isAiOnlyCombatResolved) {
        delay = speed === 2 ? 360 : 780;
      } else if (gameState.phase === 'combat') {
        delay = speed === 2 ? 300 : 600;
      } else if (gameState.phase === 'roulette') {
        delay = gameState.pendingRoulette?.spun
          ? speed === 2
            ? 1550
            : 3150
          : speed === 2
            ? 320
            : 600;
      } else if (gameState.phase === 'fortune' || gameState.phase === 'gift_box') {
        delay = speed === 2 ? 700 : 1250;
      }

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

  // Expose Complete Playwright 3D Visual QA Debug Hook
  useEffect(() => {
    window.__PANTHEON_PARTY_DEBUG__ = {
      getState: () => stateRef.current,
      dispatchAction: (action: ClientAction, playerId?: string) => {
        dispatchGameAction(action, playerId);
      },
      setSpeed: (nextSpeed: 1 | 2) => {
        handleSetSpeed(nextSpeed);
      },
      setQuality: (nextQuality: GraphicsQuality) => {
        setGraphicsQuality(nextQuality);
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
          clone.lastCutIn = {
            seq: (clone.lastCutIn?.seq ?? 0) + 1,
            kind: 'boss',
            actorId: 'boss-jensen-debug',
            headline: {
              'zh-TW': '黑皮衣老黃降臨！',
              en: 'BOSS JENSEN ARRIVES!',
              ja: '革ジャン老黄 降臨！',
            },
            subline: {
              'zh-TW': '全場最富有的選手準備迎戰！',
              en: 'Hunting the richest player on the board!',
              ja: '最も裕福なプレイヤーをロックオン！',
            },
            accentColor: '#ef4444',
          };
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
          clone.phase = 'prompt_duel';
          clone.pendingDuel = {
            attackerId: human.id,
            defenderId: rival.id,
            tileId: human.tileId,
            stepsRemaining: 0,
          };
          return clone;
        });
      },
      triggerRoulette: () => {
        setGameState((prev) => {
          if (!prev) return prev;
          const clone: GameState = JSON.parse(JSON.stringify(prev));
          const human = clone.players.find((p) => p.id === HUMAN_PLAYER_ID) ?? clone.players[0];
          clone.phase = 'roulette';
          clone.pendingRoulette = {
            playerId: human.id,
            tileId: human.tileId,
            spun: false,
            outcomeIndex: null,
            outcomeId: null,
            resultText: null,
          };
          clone.statusBanner = {
            'zh-TW': `【${human.name}】命運大輪盤啟動！`,
            en: `【${human.name}】Fortune Roulette!`,
            ja: `【${human.name}】運命ルーレット！`,
          };
          return clone;
        });
      },
      triggerFortune: () => {
        setGameState((prev) => {
          if (!prev) return prev;
          const clone: GameState = JSON.parse(JSON.stringify(prev));
          const human = clone.players.find((p) => p.id === HUMAN_PLAYER_ID) ?? clone.players[0];
          const tarot = FORTUNE_TAROT_DECK[0];
          clone.phase = 'fortune';
          clone.pendingFortune = {
            playerId: human.id,
            tileId: human.tileId,
            hostKey: 'oracle_deepseek',
            eventTitle: {
              'zh-TW': '選擇你的命運占卜！',
              en: 'Choosing the predeterminate fortune...',
              ja: '運命の占いを選択中…',
            },
            grade: tarot.grade,
            tarotName: tarot.tarotName,
            effectText: tarot.effectText,
            icon: tarot.icon,
            color: tarot.color,
            options: [
              {
                id: 'debug_heal',
                omen: 'good',
                badge: { 'zh-TW': '+2 HP', en: '+HP', ja: '+HP' },
                title: { 'zh-TW': '星露癒合', en: 'Starlight Recovery', ja: '星露ヒーリング' },
                description: { 'zh-TW': '恢復 2 點生命值', en: 'Heal 2 HP', ja: 'HPを2回復する' },
                artSlot: 'defend',
                icon: '💚',
                color: '#34d399',
                hpDelta: 2,
              },
              {
                id: 'debug_card',
                omen: 'good',
                badge: { 'zh-TW': '+1 卡', en: '+Card', ja: '+カード' },
                title: { 'zh-TW': '秘寶抽取', en: 'Secret Draw', ja: '秘宝ドロー' },
                description: { 'zh-TW': '立刻獲得 1 張戰術卡', en: 'Gain 1 card', ja: 'カードを1枚獲得' },
                artSlot: 'heist',
                icon: '🃏',
                color: '#f59e0b',
                drawCards: 1,
              },
            ],
            chosenIndex: null,
          };
          clone.statusBanner = {
            'zh-TW': `【${human.name}】占卜中…`,
            en: `【${human.name}】Fortunetelling…`,
            ja: `【${human.name}】タロット占い中…`,
          };
          return clone;
        });
      },
      triggerGiftBox: () => {
        setGameState((prev) => {
          if (!prev) return prev;
          const clone: GameState = JSON.parse(JSON.stringify(prev));
          const human = clone.players.find((p) => p.id === HUMAN_PLAYER_ID) ?? clone.players[0];
          clone.phase = 'gift_box';
          clone.pendingGiftBox = {
            playerId: human.id,
            tileId: human.tileId,
            rewardKind: 'coins',
            coinsDelta: 12,
            hpDelta: 0,
            title: {
              'zh-TW': '星光派對大紅包！',
              en: 'Starlight Party Bonus!',
              ja: 'スターライトボーナス！',
            },
            description: {
              'zh-TW': '拆開緞帶禮物箱，飛出滿滿 +12 星幣！',
              en: 'Popped the ribbon box and scored +12 bonus Coins!',
              ja: 'リボン箱から +12 スターコインが飛び出した！',
            },
          };
          return clone;
        });
      },
      triggerCutIn: (kind: CutInEvent['kind'] = 'skill') => {
        const curr = stateRef.current;
        if (!curr) return;
        const human = curr.players.find((p) => p.id === HUMAN_PLAYER_ID) ?? curr.players[0];
        const nextSeq = Math.max(lastCutInSeqRef.current, curr.lastCutIn?.seq ?? 0) + 1;
        lastCutInSeqRef.current = nextSeq;
        setActiveBannerCutIn({
          seq: nextSeq,
          kind,
          actorId: kind === 'boss' ? 'boss-jensen-debug' : human.id,
          headline:
            kind === 'boss'
              ? { 'zh-TW': '黑皮衣老黃來襲！', en: 'BOSS JENSEN!', ja: '老黄襲来！' }
              : kind === 'roulette'
                ? ROULETTE_SLICES[0].label
                : { 'zh-TW': '星界奧義發動！', en: 'ASTRAL SKILL!', ja: '星界奥義発動！' },
          subline: {
            'zh-TW': '2D 漫畫感過場演出',
            en: 'Pop-Comic Cut-In Flash!',
            ja: 'ポップコミック・カットイン！',
          },
          accentColor: '#ff2e88',
        });
      },
      panCamera: (dx: number, dz: number) => {
        cameraApiRef.current?.pan(dx, dz);
      },
      zoomCamera: (delta: number) => {
        cameraApiRef.current?.zoom(delta);
      },
      recenterCamera: () => {
        cameraApiRef.current?.recenter();
        setRecenterSeq((n) => n + 1);
      },
      focusCloseUp: (seatIndex?: number) => {
        cameraApiRef.current?.focusCloseUp?.(seatIndex);
      },
      previewExpression: (
        seatIndex: number,
        expr: 'normal' | 'angry' | 'defeated' | 'happy'
      ) => {
        cameraApiRef.current?.previewExpression?.(seatIndex, expr);
      },
      getPerfMetrics: () => cameraApiRef.current?.getPerfMetrics?.() ?? null,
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
    setActiveBannerCutIn(null);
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
          v2ArtRevision={v2ArtRevision}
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
  const activePlayer = gameState.players[gameState.activePlayerIndex] ?? humanPlayer;
  const actorId = getActorPlayerIdForPhase(gameState);
  const isHumanTurn = actorId === HUMAN_PLAYER_ID;

  const bossMob = gameState.mobs.find((m) => m.isBoss);
  const bossTarget = bossMob?.targetPlayerId
    ? gameState.players.find((p) => p.id === bossMob.targetPlayerId)
    : undefined;
  const turnsUntilBoss = Math.max(0, 10 - gameState.turn);

  const recentLogs = gameState.log.slice(-3).reverse();
  const roundPadded = String(gameState.turn).padStart(2, '0');
  const statusTickerText = gameState.statusBanner
    ? pickText(gameState.statusBanner, locale)
    : fmt(t.aiThinking, {
        name: pickText(getCharacterDef(activePlayer.characterId).name, locale),
      });

  const isHumanDuelPrompt =
    gameState.phase === 'prompt_duel' &&
    gameState.pendingDuel?.attackerId === HUMAN_PLAYER_ID;

  return (
    <div className="game-shell-3d" data-testid="game-screen">
      {/* FULL-BLEED 100vw x 100vh 3D THREE.JS GAME BOARD STAGE */}
      <div className="board-3d-canvas-layer">
        <GameBoard3D
          state={gameState}
          locale={locale}
          humanPlayerId={HUMAN_PLAYER_ID}
          quality={graphicsQuality}
          speed={speed}
          recenterSeq={recenterSeq}
          v2ArtRevision={v2ArtRevision}
          onChooseBranch={(nextTileId) =>
            dispatchGameAction({ type: 'choose_branch', nextTileId }, HUMAN_PLAYER_ID)
          }
          onRegisterCameraApi={(api) => {
            cameraApiRef.current = api;
          }}
        />
      </div>

      {/* FLOATING POP-COMIC TOP HUD BAR (Exact Screenshot 1!) */}
      <header className="pop-top-hud">
        {/* Top-Left: Bold Outlined White "03 Round" Pill + "? Winning Condition" Pill */}
        <div className="pop-top-left">
          <div className="pop-round-pill" data-testid="turn-counter">
            <span className="pop-round-num">{roundPadded}</span>
            <span className="pop-round-label">{t.roundWord}</span>
          </div>

          <button
            type="button"
            className="pop-condition-btn"
            onClick={() => {
              partyAudio.playSfx('click');
              setShowRules(true);
            }}
            title={t.winningConditionBtn}
            aria-label={t.winningConditionBtn}
            data-testid="topbar-rules-btn"
          >
            <span className="pop-q-badge">?</span>
            <span className="mobile-hide-label">{t.winningConditionBtn}</span>
          </button>
        </div>

        {/* Top-Center: Translucent Dark Action Ticker OR Crimson Boss Jensen Hunt Alert */}
        <div className="pop-top-center">
          {bossMob ? (
            <div className="pop-ticker-bar boss-alert" data-testid="boss-banner">
              <span>{t.bossActiveBanner}</span>
              {bossTarget && (
                <span className="pop-ticker-sub">
                  🎯{' '}
                  {fmt(t.bossHunting, {
                    name: pickText(getCharacterDef(bossTarget.characterId).name, locale),
                  })}
                </span>
              )}
            </div>
          ) : (
            <div className="pop-ticker-bar" data-testid="status-ticker">
              <span className="pop-ticker-dot" />
              <span className="pop-ticker-text">{statusTickerText}</span>
              {turnsUntilBoss > 0 && (
                <span className="pop-ticker-boss-cd" data-testid="boss-countdown">
                  👑 {fmt(t.bossCountdown, { n: turnsUntilBoss })}
                </span>
              )}
            </div>
          )}
        </div>

        {/* Top-Right: Compact Floating Pop Utility Pills */}
        <div className="pop-top-right">
          <button
            type="button"
            className={`pop-util-pill ${speed === 2 ? 'active' : ''}`}
            onClick={() => handleSetSpeed(speed === 1 ? 2 : 1)}
            data-testid={speed === 1 ? 'speed-1x-btn' : 'speed-2x-btn'}
            title={t.speedLabel}
          >
            {speed}×
          </button>

          <button
            type="button"
            className={`pop-util-pill ${graphicsQuality !== 'fast' ? 'active-cyan' : ''}`}
            onClick={() => {
              partyAudio.playSfx('click');
              setGraphicsQuality((q) =>
                q === 'balanced' ? 'ultra' : q === 'ultra' ? 'fast' : 'balanced'
              );
            }}
            data-testid="quality-toggle-btn"
          >
            {graphicsQuality === 'fast'
              ? t.qualityFast
              : graphicsQuality === 'balanced'
                ? t.qualityBalanced
                : t.qualityUltra}
          </button>

          <button
            type="button"
            className="pop-util-pill"
            onClick={handleRecenterCamera}
            title={t.recenterBtn}
            aria-label={t.recenterBtn}
            data-testid="recenter-camera-btn"
          >
            🎯<span className="mobile-hide-label"> {t.recenterBtn}</span>
          </button>

          <button
            type="button"
            className="pop-util-pill"
            onClick={handleToggleMute}
            title={muted ? t.soundOff : t.soundOn}
            aria-label={muted ? t.soundOff : t.soundOn}
            data-testid="topbar-mute-btn"
          >
            {muted ? '🔇' : '🔊'}
          </button>

          <button
            type="button"
            className="pop-util-pill"
            onClick={handleBackToLobby}
            title={t.backToLobby}
            aria-label={t.backToLobby}
            data-testid="topbar-lobby-btn"
          >
            🏠<span className="mobile-hide-label"> {t.backToLobby}</span>
          </button>
        </div>
      </header>

      {/* LEFT VERTICAL 4-PLAYER STACK + BOTTOM-LEFT PROTAGONIST BUST */}
      <PlayerHud
        players={gameState.players}
        activePlayerIndex={gameState.activePlayerIndex}
        humanPlayerId={HUMAN_PLAYER_ID}
        locale={locale}
        v2ArtRevision={v2ArtRevision}
      />

      {/* COMPACT FLOATING MINI FEED (Right Edge Above SKILL/Move, Max 3 Toasts!) */}
      <aside className="pop-mini-feed" data-testid="party-feed">
        <button
          type="button"
          className="pop-mini-feed-toggle"
          onClick={() => setFeedCollapsed((c) => !c)}
        >
          <span>📜 {t.feedTitle}</span>
          <span>{feedCollapsed ? '▲' : '▼'}</span>
        </button>
        {!feedCollapsed && (
          <div className="pop-mini-feed-list">
            {recentLogs.map((entry) => (
              <div key={entry.id} className={`pop-toast-pill tone-${entry.tone}`}>
                <span className="pop-toast-turn">R{entry.turn}</span>
                <span>{pickText(entry.text, locale)}</span>
              </div>
            ))}
          </div>
        )}
      </aside>

      {/* BOTTOM-CENTER CURVED ARC FANNED HAND */}
      <CardHand
        state={gameState}
        humanPlayer={humanPlayer}
        isHumanTurn={isHumanTurn}
        locale={locale}
        v2ArtRevision={v2ArtRevision}
        picker={picker}
        onSetPicker={setPicker}
        onDispatch={(act) => dispatchGameAction(act, HUMAN_PLAYER_ID)}
      />

      {/* BOTTOM-RIGHT HOT-PINK SKILL + PLAY CARD 0/1 + GIANT CIRCULAR MOVE BUTTON */}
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

      {/* LEVEL-UP INTERACTIVE POP PROMPT */}
      {gameState.phase === 'prompt_levelup' &&
        gameState.pendingLevelUp?.playerId === HUMAN_PLAYER_ID && (
          <div className="prompt-toast-backdrop" data-testid="levelup-prompt">
            <div className="prompt-banner pop-comic-modal">
              <div style={{ fontSize: 44 }}>⭐</div>
              <h3 style={{ margin: 0, fontSize: 26, color: '#fde047', fontWeight: 900 }}>
                {t.levelUpTitle}
              </h3>
              <p style={{ margin: 0, fontSize: 14, color: '#f3e8ff', lineHeight: 1.5 }}>
                {fmt(t.levelUpDesc, {
                  cost: gameState.pendingLevelUp.cost,
                  next: gameState.pendingLevelUp.nextLevel,
                })}
              </p>
              <div className="prompt-actions">
                <button
                  type="button"
                  className="pop-cta-btn gold"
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
                  className="pop-cta-btn slate"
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

      {/* 2D POP-COMIC CUT-IN SYSTEM (Interactive Duel Prompt + Kinetic Banner Flashes!) */}
      {(isHumanDuelPrompt ||
        (activeBannerCutIn &&
          (activeBannerCutIn.kind === 'duel' ||
            (gameState.phase !== 'fortune' &&
              gameState.phase !== 'roulette' &&
              gameState.phase !== 'gift_box' &&
              gameState.phase !== 'choose_shop')))) && (
        <CutInOverlay
          duelPrompt={
            isHumanDuelPrompt && gameState.pendingDuel
              ? {
                  attackerId: gameState.pendingDuel.attackerId,
                  defenderId: gameState.pendingDuel.defenderId,
                  onAccept: () =>
                    dispatchGameAction(
                      { type: 'respond_duel', accept: true },
                      HUMAN_PLAYER_ID,
                    ),
                  onSkip: () =>
                    dispatchGameAction(
                      { type: 'respond_duel', accept: false },
                      HUMAN_PLAYER_ID,
                    ),
                }
              : null
          }
          bannerEvent={isHumanDuelPrompt ? null : activeBannerCutIn}
          state={gameState}
          locale={locale}
          speed={speed}
          v2ArtRevision={v2ArtRevision}
          onDismissBanner={() => setActiveBannerCutIn(null)}
        />
      )}

      {/* FORTUNE ROULETTE WHEEL MODAL */}
      {gameState.phase === 'roulette' && (
        <RouletteModal
          state={gameState}
          humanPlayerId={HUMAN_PLAYER_ID}
          locale={locale}
          speed={speed}
          onSpin={() => dispatchGameAction({ type: 'spin_roulette' }, HUMAN_PLAYER_ID)}
          onAcknowledge={() =>
            dispatchGameAction({ type: 'acknowledge_roulette' }, HUMAN_PLAYER_ID)
          }
        />
      )}

      {/* FORTUNE SANDWICH 2-CHOICE / TAROT & PARTY GIFT BOX MODAL */}
      {(gameState.phase === 'fortune' || gameState.phase === 'gift_box') && (
        <FortuneGiftModal
          state={gameState}
          humanPlayerId={HUMAN_PLAYER_ID}
          locale={locale}
          speed={speed}
          v2ArtRevision={v2ArtRevision}
          onChooseFortune={(optionIndex) =>
            dispatchGameAction({ type: 'choose_fortune', optionIndex }, HUMAN_PLAYER_ID)
          }
          onAcknowledgeFortune={() =>
            dispatchGameAction({ type: 'acknowledge_fortune' }, HUMAN_PLAYER_ID)
          }
          onAcknowledgeGift={() =>
            dispatchGameAction({ type: 'acknowledge_gift' }, HUMAN_PLAYER_ID)
          }
        />
      )}

      {/* SHOP MODAL */}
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

      {/* COMBAT MODAL */}
      {gameState.phase === 'combat' && gameState.activeCombat && (
        <CombatModal
          state={gameState}
          humanPlayerId={HUMAN_PLAYER_ID}
          locale={locale}
          onDispatch={(act) => dispatchGameAction(act)}
        />
      )}

      {/* VICTORY PODIUM MODAL */}
      {gameState.phase === 'game_over' && (
        <VictoryModal
          state={gameState}
          locale={locale}
          onPlayAgain={startSoloMatch}
          onReturnLobby={handleBackToLobby}
        />
      )}

      {/* RULES / WINNING CONDITION MODAL */}
      {showRules && (
        <RulesModal locale={locale} onClose={() => setShowRules(false)} />
      )}
    </div>
  );
};
