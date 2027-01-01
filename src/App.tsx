import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  getBoardForMap,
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
  MapId,
  MatchSettings,
  MiniGameKind,
  PlayerState,
  SkinId,
} from '../shared/types';
import { UI_STRINGS, fmt, pickText } from './i18n/translations';
import { probeV2ArtPack, type HeroEmote } from './systems/artAssets';
import { partyAudio } from './systems/audio';
import { assignUniqueParticipantNames } from './systems/nickname';
import { soloMatchSave, type SoloMatchSnapshot } from './systems/soloMatchSave';
import { partyVoice, type PartyVoiceCue } from './systems/voicePlayer';
import {
  computeStarCoinReward,
  equipSkin,
  getEquippedSkin,
  getFavoriteCharacter,
  loadLocalSave,
  purchaseSkin,
  recordMatchResult,
  saveLocalSave,
  type MatchRecord,
  type PartySaveData,
} from './systems/saveManager';
import { LobbyScreen } from './components/LobbyScreen';
import { GameBoard3D } from './components/GameBoard3D';
import { PlayerHud, type ActiveEmoteState } from './components/PlayerHud';
import { NicknameModal } from './components/NicknameModal';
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
import { MultiplayerModal } from './components/MultiplayerModal';
import { AiOpponentsModal } from './components/AiOpponentsModal';
import { MatchSettingsModal } from './components/MatchSettingsModal';
import { SkinShopModal } from './components/SkinShopModal';
import {
  ProfileHistoryModal,
  type InspectableProfile,
} from './components/ProfileHistoryModal';
import { MiniGameModal } from './components/MiniGameModal';
import { ConfirmModal } from './components/ConfirmModal';
import { MobileSettingsModal } from './components/MobileSettingsModal';
import { ChatBox, type ChatEntry } from './components/ChatBox';
import {
  partyRealtime,
  sanitizeCharacterId,
  type ProfileSharePayload,
  type RealtimeConnectionState,
  type RealtimeRoom,
} from './net/partyRealtime';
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
      triggerMiniGame: (kind?: MiniGameKind) => void;
      triggerCutIn: (kind?: CutInEvent['kind']) => void;
      setMapId: (mapId: MapId) => void;
      grantStarCoins: (amount: number) => void;
      panCamera: (dx: number, dz: number) => void;
      zoomCamera: (delta: number) => void;
      recenterCamera: () => void;
      focusCloseUp: (seatIndex?: number) => void;
      previewExpression: (
        seatIndex: number,
        expr: 'normal' | 'angry' | 'defeated' | 'happy'
      ) => void;
      getPerfMetrics: () => ScenePerfMetrics | null;
      setMockOnlineChat?: (enabled: boolean) => void;
      triggerEmote?: (emote: HeroEmote) => void;
      triggerTestCombat?: () => void;
    };
  }
}

const HUMAN_PLAYER_ID = 'player-1';

function getQuickMatchTimeoutSec(): number {
  if (typeof window === 'undefined') return 60;
  const raw = new URLSearchParams(window.location.search).get(
    'quickMatchTimeoutSec',
  );
  if (!raw) return 60;
  const parsed = Number(raw);
  if (Number.isFinite(parsed) && parsed >= 1 && parsed <= 600) {
    return Math.floor(parsed);
  }
  return 60;
}

function buildSoloMatch(
  selectedCharacter: CharacterId,
  aiOpponents: [CharacterId, CharacterId, CharacterId],
  settings: MatchSettings,
  equippedSkins: Partial<Record<CharacterId, SkinId>>,
  locale: Locale,
  playerName?: string,
): GameState {
  const humanDef = getCharacterDef(selectedCharacter);
  const rawPlayers = [
    {
      id: HUMAN_PLAYER_ID,
      name: playerName?.trim() || pickText(humanDef.name, locale),
      characterId: selectedCharacter,
      skinId: equippedSkins[selectedCharacter] ?? 'default',
      isAi: false,
      connected: true,
    },
    ...aiOpponents.map((charId, idx) => {
      const def = getCharacterDef(charId);
      return {
        id: `ai-${idx + 2}`,
        name: pickText(def.name, locale),
        characterId: charId,
        skinId: equippedSkins[charId] ?? 'default',
        isAi: true,
        connected: true,
      };
    }),
  ];
  return createInitialGameState({
    seed: Date.now() & 0x7fffffff,
    roomCode: 'SOLO',
    maxTurns: 30,
    mapId: settings.mapId,
    settings,
    players: assignUniqueParticipantNames(rawPlayers, locale),
  });
}

function buildOnlineMatch(
  room: RealtimeRoom,
  seed: number,
  settings: MatchSettings,
  mySeatIndex: number | null,
  mySkinId: SkinId,
  locale: Locale,
): GameState {
  const takenByHumans = new Set<CharacterId>();
  for (const seat of room.seats) {
    if (!seat.isBot && seat.connected && seat.socketId) {
      takenByHumans.add(sanitizeCharacterId(seat.characterId));
    }
  }
  const aiPool = CHARACTER_LIST.map((c) => c.id).filter(
    (id) => !takenByHumans.has(id),
  );
  let fallbackIdx = 0;

  const players = Array.from({ length: 4 }, (_, seatIndex) => {
    const seat = room.seats.find((s) => s.seatIndex === seatIndex);
    const isHuman = Boolean(seat && !seat.isBot && seat.connected && seat.socketId);
    if (isHuman && seat) {
      const charId = sanitizeCharacterId(seat.characterId);
      const def = getCharacterDef(charId);
      return {
        id: `seat-${seatIndex + 1}`,
        name: seat.name.trim() || pickText(def.name, locale),
        characterId: charId,
        skinId: seatIndex === mySeatIndex ? mySkinId : 'default',
        isAi: false,
        connected: true,
      };
    }

    const aiCharId =
      aiPool.shift() ??
      CHARACTER_LIST[fallbackIdx++ % CHARACTER_LIST.length].id;
    const aiDef = getCharacterDef(aiCharId);
    return {
      id: `seat-${seatIndex + 1}`,
      name: pickText(aiDef.name, locale),
      characterId: aiCharId,
      skinId: 'default' as SkinId,
      isAi: true,
      connected: true,
    };
  });

  return createInitialGameState({
    seed,
    roomCode: room.code,
    maxTurns: 30,
    mapId: settings.mapId,
    settings,
    players: assignUniqueParticipantNames(players, locale),
  });
}

function mapRealtimeError(rawError: unknown, locale: Locale): string {
  const t = UI_STRINGS[locale];
  const msg = String(rawError ?? '').toLowerCase();
  if (msg.includes('not_found') || msg.includes('not found') || msg.includes('no room')) {
    return t.mpErrRoomNotFound;
  }
  if (msg.includes('full') || msg.includes('capacity')) {
    return t.mpErrRoomFull;
  }
  if (
    msg.includes('timeout') ||
    msg.includes('connect') ||
    msg.includes('xhr') ||
    msg.includes('websocket') ||
    msg.includes('network')
  ) {
    return t.mpErrConnect;
  }
  return t.mpErrGeneric;
}

export const App: React.FC = () => {
  const [save, setSave] = useState<PartySaveData>(() => loadLocalSave());
  const [screen, setScreen] = useState<'lobby' | 'game'>('lobby');
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [picker, setPicker] = useState<PendingPickerState>(null);
  const [showRules, setShowRules] = useState(false);
  const [showCloudSave, setShowCloudSave] = useState(false);
  const [showMultiplayer, setShowMultiplayer] = useState(false);
  const [showAiOpponents, setShowAiOpponents] = useState(false);
  const [showMatchSettings, setShowMatchSettings] = useState(false);
  const [showSkinShop, setShowSkinShop] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [inspectedProfile, setInspectedProfile] = useState<InspectableProfile | null>(null);
  const [showConfirmExit, setShowConfirmExit] = useState(false);
  const [showMobileSettings, setShowMobileSettings] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [pausedByName, setPausedByName] = useState<string>('');
  const [chatMessages, setChatMessages] = useState<ChatEntry[]>([]);
  const [mobileChatOpen, setMobileChatOpen] = useState(false);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [mockOnlineChat, setMockOnlineChat] = useState(false);
  const [showNicknameSetup, setShowNicknameSetup] = useState(
    () => !loadLocalSave().playerName?.trim(),
  );
  const [emoteState, setEmoteState] = useState<ActiveEmoteState | null>(null);
  const emoteTimerRef = useRef<number | null>(null);
  const mobileChatOpenRef = useRef(mobileChatOpen);
  mobileChatOpenRef.current = mobileChatOpen;
  const [remoteProfiles, setRemoteProfiles] = useState<Record<string, ProfileSharePayload>>({});
  const [turnTimeLeft, setTurnTimeLeft] = useState<number>(30);
  const [mpConnState, setMpConnState] =
    useState<RealtimeConnectionState>('disconnected');
  const [mpPingMs, setMpPingMs] = useState<number | null>(null);
  const [mpSocketId, setMpSocketId] = useState<string | null>(null);
  const [onlineRoom, setOnlineRoom] = useState<RealtimeRoom | null>(null);
  const [mySeatIndex, setMySeatIndex] = useState<number | null>(null);
  const [mpBusy, setMpBusy] = useState(false);
  const [mpError, setMpError] = useState<string | null>(null);
  const [mpInfo, setMpInfo] = useState<{
    text: string;
    tone: 'info' | 'warning';
  } | null>(null);
  const [qmSearching, setQmSearching] = useState(false);
  const [qmTotalSec, setQmTotalSec] = useState<number>(() =>
    getQuickMatchTimeoutSec(),
  );
  const [qmRemainingSec, setQmRemainingSec] = useState<number>(() =>
    getQuickMatchTimeoutSec(),
  );
  const [mpNotice, setMpNotice] = useState<string | null>(null);
  const [soloSnapshot, setSoloSnapshot] = useState<SoloMatchSnapshot | null>(() =>
    soloMatchSave.load(),
  );
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const saveToastTimerRef = useRef<number | null>(null);
  const [graphicsQuality, setGraphicsQuality] = useState<GraphicsQuality>('balanced');
  const [recenterSeq, setRecenterSeq] = useState(0);
  const [v2ArtRevision, setV2ArtRevision] = useState(0);
  const [feedCollapsed, setFeedCollapsed] = useState(
    () => typeof window !== 'undefined' && window.innerWidth <= 900,
  );
  const [activeBannerCutIn, setActiveBannerCutIn] = useState<CutInEvent | null>(null);
  const [diceRevealOverlay, setDiceRevealOverlay] = useState<{
    seq: number;
    dice: number[];
    total: number;
    rollerName: string;
    isHighRoll: boolean;
  } | null>(null);
  const [diceMoveGateSeq, setDiceMoveGateSeq] = useState<number | null>(null);

  const recordedMatchRef = useRef<number | null>(null);
  const lastCutInSeqRef = useRef<number>(0);
  const lastMoveDiceSeqRef = useRef<number>(0);
  const cameraApiRef = useRef<BoardCameraApi | null>(null);
  const stateRef = useRef<GameState | null>(null);
  stateRef.current = gameState;

  const isOnline = Boolean(onlineRoom);
  const isOnlineHost = Boolean(
    onlineRoom && mpSocketId && onlineRoom.hostId === mpSocketId,
  );
  const isOnlineGuest = isOnline && !isOnlineHost;
  const myPlayerId =
    isOnline && mySeatIndex !== null
      ? `seat-${mySeatIndex + 1}`
      : HUMAN_PLAYER_ID;

  const screenRef = useRef(screen);
  screenRef.current = screen;
  const onlineRoomRef = useRef(onlineRoom);
  onlineRoomRef.current = onlineRoom;
  const isOnlineHostRef = useRef(isOnlineHost);
  isOnlineHostRef.current = isOnlineHost;
  const isOnlineGuestRef = useRef(isOnlineGuest);
  isOnlineGuestRef.current = isOnlineGuest;
  const myPlayerIdRef = useRef(myPlayerId);
  myPlayerIdRef.current = myPlayerId;
  const activeBannerCutInRef = useRef(activeBannerCutIn);
  activeBannerCutInRef.current = activeBannerCutIn;
  const lastBroadcastKeyRef = useRef<string>('');
  const lastBroadcastAtRef = useRef<number>(0);
  const syncTimerRef = useRef<number | null>(null);
  const noticeTimerRef = useRef<number | null>(null);
  const qmTimerRef = useRef<number | null>(null);
  const qmSearchingRef = useRef<boolean>(false);
  const qmGenerationRef = useRef<number>(0);
  const qmNicknameRef = useRef<string>('');
  const selectedCharRef = useRef<CharacterId>(save.selectedCharacter);
  selectedCharRef.current = save.selectedCharacter;
  const saveRef = useRef<PartySaveData>(save);
  saveRef.current = save;
  const mySeatIndexRef = useRef<number | null>(mySeatIndex);
  mySeatIndexRef.current = mySeatIndex;

  const stopQuickMatchTimer = useCallback(() => {
    if (qmTimerRef.current !== null) {
      window.clearInterval(qmTimerRef.current);
      qmTimerRef.current = null;
    }
    qmSearchingRef.current = false;
    setQmSearching(false);
  }, []);

  const locale: Locale = save.locale;
  const localeRef = useRef(locale);
  localeRef.current = locale;
  const speed: 1 | 2 = save.speed;
  const muted: boolean = save.muted;
  const fxMuted: boolean = save.fxMuted;
  const voiceMuted: boolean = save.voiceMuted;
  const t = UI_STRINGS[locale];

  const showTransientNotice = useCallback((msg: string) => {
    setMpNotice(msg);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setMpNotice(null);
      noticeTimerRef.current = null;
    }, 4200);
  }, []);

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

  // Sync mute state to audio engine & preload voice manifest on boot
  useEffect(() => {
    void partyVoice.preloadManifest();
  }, []);

  useEffect(() => {
    partyAudio.setMuted(muted);
  }, [muted]);

  useEffect(() => {
    partyAudio.setFxMuted(fxMuted);
  }, [fxMuted]);

  useEffect(() => {
    partyAudio.setVoiceMuted(voiceMuted);
    partyVoice.setMuted(voiceMuted);
  }, [voiceMuted]);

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

  // 1. Trigger kinetic Banner Flash Cut-In whenever gameState.lastCutIn.seq increments
  useEffect(() => {
    const cutIn = gameState?.lastCutIn;
    if (!cutIn || cutIn.seq <= lastCutInSeqRef.current) return;
    lastCutInSeqRef.current = cutIn.seq;
    // Skip banner flash if interactive duel prompt is already up for local human
    if (
      gameState?.phase === 'prompt_duel' &&
      gameState.pendingDuel?.attackerId === myPlayerId
    ) {
      return;
    }
    setActiveBannerCutIn(cutIn);
  }, [gameState?.lastCutIn, gameState?.phase, gameState?.pendingDuel?.attackerId, myPlayerId]);

  // 2. Bulletproof auto-dismiss timer — 1.5s (1500ms) event banner!
  const bannerDurationMs = speed === 2 ? 1100 : 1500;
  useEffect(() => {
    if (!activeBannerCutIn) return undefined;
    const activeSeq = activeBannerCutIn.seq;
    const timer = window.setTimeout(() => {
      setActiveBannerCutIn((curr) => (curr?.seq === activeSeq ? null : curr));
    }, bannerDurationMs);
    return () => window.clearTimeout(timer);
  }, [activeBannerCutIn?.seq, bannerDurationMs]);

  // 3. Turn / active-player / turn-end safety guard: force-clear any residual Cut-In banner
  const prevTurnKeyRef = useRef<string>('');
  useEffect(() => {
    if (!gameState) {
      prevTurnKeyRef.current = '';
      setActiveBannerCutIn(null);
      return;
    }
    const turnKey = `${gameState.turn}:${gameState.activePlayerIndex}`;
    const turnChanged = prevTurnKeyRef.current !== '' && prevTurnKeyRef.current !== turnKey;
    prevTurnKeyRef.current = turnKey;
    if (turnChanged || gameState.phase === 'game_over') {
      setActiveBannerCutIn(null);
    }
  }, [gameState?.turn, gameState?.activePlayerIndex, gameState?.phase]);

  // Bind Spacebar to recenter the 3D camera & Host `P` key to pause/resume in Multiplayer!
  useEffect(() => {
    if (screen !== 'game') return undefined;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'button') return;

      if (e.code === 'Space') {
        e.preventDefault();
        cameraApiRef.current?.recenter();
        setRecenterSeq((n) => n + 1);
      } else if (e.code === 'KeyP' && isOnlineHostRef.current) {
        e.preventDefault();
        setIsPaused((prev) => {
          const next = !prev;
          const hostName =
            saveRef.current.playerName?.trim() ||
            pickText(getCharacterDef(selectedCharRef.current).name, localeRef.current);
          setPausedByName(hostName);
          partyAudio.playSfx('pause');
          partyRealtime.emitPauseToggle(next, hostName);
          return next;
        });
      }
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

  const handleToggleFxMute = () => {
    partyAudio.unlock();
    updateSave((prev) => {
      const nextMuted = !prev.fxMuted;
      if (!nextMuted) {
        partyAudio.setFxMuted(false);
        partyAudio.playSfx('click');
      }
      return { ...prev, fxMuted: nextMuted };
    });
  };

  const handleToggleVoiceMute = () => {
    partyAudio.unlock();
    partyAudio.playSfx('click');
    updateSave((prev) => {
      const nextMuted = !prev.voiceMuted;
      partyAudio.setVoiceMuted(nextMuted);
      partyVoice.setMuted(nextMuted);
      return { ...prev, voiceMuted: nextMuted };
    });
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
    if (qmSearchingRef.current) {
      qmGenerationRef.current += 1;
      stopQuickMatchTimer();
      void partyRealtime.cancelQuickMatch();
    }
    if (onlineRoomRef.current) {
      void partyRealtime.leaveRoom();
      setOnlineRoom(null);
      setMySeatIndex(null);
    }
    setShowMultiplayer(false);
    setMpError(null);
    setMpInfo(null);
    recordedMatchRef.current = null;
    lastCutInSeqRef.current = 0;
    setActiveBannerCutIn(null);
    setPicker(null);
    setIsPaused(false);
    setChatMessages([]);
    const fresh = buildSoloMatch(
      save.selectedCharacter,
      save.aiOpponents,
      save.matchSettings,
      save.equippedSkins,
      save.locale,
      save.playerName,
    );
    const snap = soloMatchSave.save(fresh, {
      speed: save.speed,
      humanPlayerId: fresh.players[0]?.id,
    });
    setSoloSnapshot(snap);
    setGameState(fresh);
    setScreen('game');
  }, [
    save.aiOpponents,
    save.equippedSkins,
    save.locale,
    save.matchSettings,
    save.playerName,
    save.selectedCharacter,
    save.speed,
    stopQuickMatchTimer,
  ]);

  const resumeSoloMatch = useCallback(() => {
    const snap = soloMatchSave.load();
    if (!snap) {
      startSoloMatch();
      return;
    }
    partyAudio.unlock();
    partyAudio.playSfx('skill');
    if (qmSearchingRef.current) {
      qmGenerationRef.current += 1;
      stopQuickMatchTimer();
      void partyRealtime.cancelQuickMatch();
    }
    if (onlineRoomRef.current) {
      void partyRealtime.leaveRoom();
      setOnlineRoom(null);
      setMySeatIndex(null);
    }
    setShowMultiplayer(false);
    setMpError(null);
    setMpInfo(null);
    recordedMatchRef.current = null;
    lastCutInSeqRef.current = 0;
    setActiveBannerCutIn(null);
    setPicker(null);
    setIsPaused(false);
    setChatMessages([]);
    if (snap.speed !== save.speed) {
      updateSave((prev) => ({ ...prev, speed: snap.speed }));
    }
    setSoloSnapshot(snap);
    setGameState(snap.gameState);
    setScreen('game');
    window.setTimeout(() => {
      setRecenterSeq((n) => n + 1);
    }, 120);
  }, [save.speed, startSoloMatch, stopQuickMatchTimer, updateSave]);

  const handleManualSaveSolo = useCallback(() => {
    const curr = stateRef.current;
    if (onlineRoomRef.current || !curr || curr.roomCode !== 'SOLO' || curr.phase === 'game_over') {
      return;
    }
    partyAudio.playSfx('click');
    const snap = soloMatchSave.save(curr, {
      speed,
      humanPlayerId: myPlayerIdRef.current,
    });
    if (snap) {
      setSoloSnapshot(snap);
      setSaveToast(UI_STRINGS[localeRef.current].savedProgressToast);
      if (saveToastTimerRef.current !== null) {
        window.clearTimeout(saveToastTimerRef.current);
      }
      saveToastTimerRef.current = window.setTimeout(() => {
        setSaveToast(null);
        saveToastTimerRef.current = null;
      }, 2200);
    }
  }, [speed]);

  // Auto-save Solo match at each human turn start (and auto-clear once finished!)
  const lastAutoSavedKeyRef = useRef<string>('');
  useEffect(() => {
    if (screen !== 'game' || isOnline || !gameState || gameState.roomCode !== 'SOLO') {
      return;
    }
    if (gameState.phase === 'game_over') {
      soloMatchSave.clear();
      setSoloSnapshot(null);
      lastAutoSavedKeyRef.current = '';
      return;
    }
    const activeP = gameState.players[gameState.activePlayerIndex];
    const isHumanTurnStart =
      gameState.phase === 'turn_start' && activeP?.id === myPlayerId;
    if (isHumanTurnStart) {
      const saveKey = `${gameState.seed}:${gameState.turn}:${gameState.actionSeq}`;
      if (saveKey !== lastAutoSavedKeyRef.current) {
        lastAutoSavedKeyRef.current = saveKey;
        const snap = soloMatchSave.save(gameState, {
          speed,
          humanPlayerId: myPlayerId,
        });
        if (snap) setSoloSnapshot(snap);
      }
    }
  }, [screen, isOnline, gameState, myPlayerId, speed]);

  const executeLocalAction = useCallback(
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
          partyAudio.playSfx('attack');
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
          prev.activeCombat?.step !== 'resolved'
        ) {
          if (next.activeCombat.koVictimId) {
            partyAudio.playSfx('ko');
          } else if (next.activeCombat.damageToDefender > 0) {
            partyAudio.playSfx('damage');
          }
        }
        if (next.phase === 'minigame' && prev.phase !== 'minigame') {
          partyAudio.playSfx('event');
        }
        if (next.phase === 'game_over') {
          partyAudio.playSfx('victory');
        }

        return next;
      });
    },
    [],
  );

  const dispatchGameAction = useCallback(
    (action: ClientAction, explicitActorId?: string) => {
      // Guest in an online room forwards all interactive actions to the authoritative Host
      if (isOnlineGuestRef.current) {
        const actorId = explicitActorId ?? myPlayerIdRef.current;
        if (action.type === 'roll_move' || action.type === 'roll_recovery') {
          partyAudio.playSfx('dice');
        } else if (
          action.type === 'play_card' ||
          action.type === 'shop_buy' ||
          action.type === 'choose_fortune'
        ) {
          partyAudio.playSfx('card');
        } else if (action.type === 'use_skill' || action.type === 'spin_roulette') {
          partyAudio.playSfx('skill');
        }
        partyRealtime.emitActionIntent(action, actorId);
        return;
      }

      executeLocalAction(action, explicitActorId);
    },
    [executeLocalAction],
  );

  // Reconcile disconnected human seats to AI takeover on Host
  const reconcileRoomSeatsOnHost = useCallback(
    (room: RealtimeRoom) => {
      if (screenRef.current !== 'game') return;
      const mySid = partyRealtime.getSocketId();
      if (!mySid || room.hostId !== mySid) return;

      setGameState((prev) => {
        if (!prev || prev.phase === 'game_over') return prev;
        let changed = false;
        const takeoverNames: string[] = [];
        const nextPlayers = prev.players.map((p) => {
          const seat = room.seats.find((s) => s.seatIndex === p.seatIndex);
          const seatConnectedHuman = Boolean(
            seat && !seat.isBot && seat.connected && seat.socketId,
          );
          if (!seatConnectedHuman && (!p.isAi || p.connected)) {
            changed = true;
            if (!p.isAi) takeoverNames.push(p.name);
            return { ...p, isAi: true, connected: false };
          }
          return p;
        });

        if (!changed) return prev;

        const nextLog = [...prev.log];
        for (const name of takeoverNames) {
          const nextId = nextLog.length > 0 ? nextLog[nextLog.length - 1].id + 1 : 1;
          nextLog.push({
            id: nextId,
            turn: prev.turn,
            timestamp: Date.now(),
            tone: 'info',
            text: {
              'zh-TW': `🤖 ${name} 已斷線，AI 已自動接管操作！`,
              en: `🤖 ${name} disconnected — AI took over seamlessly!`,
              ja: `🤖 ${name} が切断したため、AIが操作を引き継ぎました！`,
            },
          });
          showTransientNotice(
            fmt(UI_STRINGS[localeRef.current].mpAiTakeover, { name }),
          );
        }

        return {
          ...prev,
          players: nextPlayers,
          log: nextLog,
          actionSeq: prev.actionSeq + 1,
        };
      });
    },
    [showTransientNotice],
  );

  // Register Socket.IO Realtime Multiplayer listeners once
  useEffect(() => {
    partyRealtime.setListeners({
      onConnectionChange: (conn, sid) => {
        setMpConnState(conn);
        setMpSocketId(sid);
      },
      onPingUpdate: (ms) => {
        setMpPingMs(ms);
      },
      onRoomState: (room) => {
        if (qmSearchingRef.current) {
          qmGenerationRef.current += 1;
          stopQuickMatchTimer();
        }
        setOnlineRoom(room);
        const sid = partyRealtime.getSocketId();
        if (sid) {
          const mine = room.seats.find((s) => s.socketId === sid);
          if (mine) setMySeatIndex(mine.seatIndex);
        }
        reconcileRoomSeatsOnHost(room);
      },
      onKicked: () => {
        qmGenerationRef.current += 1;
        stopQuickMatchTimer();
        setOnlineRoom(null);
        setMySeatIndex(null);
        setMpBusy(false);
        setMpError(null);
        if (screenRef.current === 'game') {
          setGameState(null);
          setScreen('lobby');
          setPicker(null);
          setActiveBannerCutIn(null);
          setShowMultiplayer(true);
        }
        const kickedMsg = UI_STRINGS[localeRef.current].mpKickedToast;
        setMpInfo({ text: kickedMsg, tone: 'warning' });
        showTransientNotice(kickedMsg);
      },
      onMatchFound: ({ room, seatIndex }) => {
        qmGenerationRef.current += 1;
        stopQuickMatchTimer();
        setMpBusy(false);
        setMpError(null);
        setOnlineRoom(room);
        if (typeof seatIndex === 'number') {
          setMySeatIndex(seatIndex);
        } else {
          const sid = partyRealtime.getSocketId();
          const mine = sid ? room.seats.find((s) => s.socketId === sid) : undefined;
          if (mine) setMySeatIndex(mine.seatIndex);
        }
        setMpSocketId(partyRealtime.getSocketId());
      },
      onHostChanged: (newHostId) => {
        const sid = partyRealtime.getSocketId();
        setOnlineRoom((prev) => {
          if (!prev) return prev;
          const updated: RealtimeRoom = { ...prev, hostId: newHostId };
          if (sid && newHostId === sid && screenRef.current === 'game') {
            showTransientNotice(UI_STRINGS[localeRef.current].mpBecameHost);
            window.setTimeout(() => {
              reconcileRoomSeatsOnHost(updated);
              if (stateRef.current) {
                partyRealtime.broadcastStateSync(
                  stateRef.current,
                  activeBannerCutInRef.current,
                );
              }
            }, 60);
          }
          return updated;
        });
      },
      onGameStarted: ({ room, seed }) => {
        setOnlineRoom(room);
        const sid = partyRealtime.getSocketId();
        if (sid) {
          const mine = room.seats.find((s) => s.socketId === sid);
          if (mine) setMySeatIndex(mine.seatIndex);
        }
        partyAudio.unlock();
        partyAudio.playSfx('skill');
        recordedMatchRef.current = null;
        lastCutInSeqRef.current = 0;
        lastBroadcastKeyRef.current = '';
        setActiveBannerCutIn(null);
        setPicker(null);
        setShowMultiplayer(false);
        setMpError(null);
        setIsPaused(false);
        setChatMessages([]);
        const mySeat = sid ? room.seats.find((s) => s.socketId === sid) : undefined;
        const resolvedSeatIdx = mySeat ? mySeat.seatIndex : mySeatIndexRef.current;
        const mySkin = getEquippedSkin(saveRef.current, selectedCharRef.current);
        const fresh = buildOnlineMatch(
          room,
          seed,
          saveRef.current.matchSettings,
          resolvedSeatIdx,
          mySkin,
          localeRef.current,
        );
        setGameState(fresh);
        setScreen('game');

        // Share public profile summary with peers so everyone can inspect profiles & history in-game!
        if (resolvedSeatIdx !== null) {
          const myPid = `seat-${resolvedSeatIdx + 1}`;
          partyRealtime.emitProfileShare({
            playerId: myPid,
            name:
              saveRef.current.playerName?.trim() ||
              pickText(getCharacterDef(selectedCharRef.current).name, localeRef.current),
            characterId: selectedCharRef.current,
            skinId: mySkin,
            matchesPlayed: saveRef.current.career.matchesPlayed,
            wins: saveRef.current.career.wins,
            totalCoinsEarned: saveRef.current.career.totalCoinsEarned,
            totalDuelsWon: saveRef.current.career.totalDuelsWon,
            recentMatches: saveRef.current.matchHistory.slice(0, 8),
          });
        }

        // Host broadcasts initial authoritative snapshot immediately
        if (sid && room.hostId === sid) {
          window.setTimeout(() => {
            partyRealtime.broadcastStateSync(fresh, null);
          }, 80);
        } else {
          // Guest requests a fresh snapshot shortly after start in case Host started first
          window.setTimeout(() => {
            partyRealtime.requestStateSync();
          }, 300);
        }
      },
      onStateSync: (payload) => {
        if (!isOnlineGuestRef.current) return;
        setGameState((prev) => {
          const incoming = payload.state;
          if (
            prev &&
            prev.seed === incoming.seed &&
            incoming.actionSeq < prev.actionSeq
          ) {
            return prev;
          }
          if (prev && prev.seed === incoming.seed) {
            if (
              incoming.lastDiceRoll &&
              incoming.lastDiceRoll.seq !== prev.lastDiceRoll?.seq
            ) {
              partyAudio.playSfx('dice');
            } else if (
              incoming.phase === 'moving' &&
              incoming.stepsRemaining !== prev.stepsRemaining
            ) {
              partyAudio.playSfx('hop');
            }
            if (!prev.bossSpawned && incoming.bossSpawned) {
              partyAudio.playSfx('boss');
            }
            if (
              incoming.activeCombat?.step === 'resolved' &&
              prev.activeCombat?.step !== 'resolved' &&
              incoming.activeCombat.koVictimId
            ) {
              partyAudio.playSfx('ko');
            }
            if (prev.phase !== 'game_over' && incoming.phase === 'game_over') {
              partyAudio.playSfx('victory');
            }
          }
          return incoming;
        });
      },
      onRemoteAction: (payload, envelope) => {
        if (!isOnlineHostRef.current) return;
        const curr = stateRef.current;
        if (!curr || curr.phase === 'game_over') return;

        let senderPlayer =
          typeof envelope.seatIndex === 'number'
            ? curr.players[envelope.seatIndex]
            : undefined;
        if (!senderPlayer && payload.actorId) {
          senderPlayer = curr.players.find((p) => p.id === payload.actorId);
        }
        if (!senderPlayer || senderPlayer.isAi) return;

        const expectedActor = getActorPlayerIdForPhase(curr);
        const isCombatAckParticipant =
          payload.action.type === 'combat_acknowledge' &&
          curr.phase === 'combat' &&
          curr.activeCombat?.step === 'resolved' &&
          (curr.activeCombat.attackerId === senderPlayer.id ||
            curr.activeCombat.defenderId === senderPlayer.id);

        if (expectedActor === senderPlayer.id || isCombatAckParticipant) {
          executeLocalAction(payload.action, senderPlayer.id);
        }
      },
      onRequestSync: () => {
        if (!isOnlineHostRef.current || !stateRef.current) return;
        partyRealtime.broadcastStateSync(
          stateRef.current,
          activeBannerCutInRef.current,
        );
      },
      onChatMessage: (payload) => {
        partyAudio.playSfx('chat');
        if (!mobileChatOpenRef.current) {
          setUnreadChatCount((n) => Math.min(99, n + 1));
        }
        setChatMessages((prev) => [
          ...prev.slice(-39),
          {
            id: payload.id || `chat-${payload.ts}-${Math.random()}`,
            senderName: payload.senderName,
            senderCharId: payload.senderCharId,
            text: payload.text,
            ts: payload.ts || Date.now(),
          },
        ]);
      },
      onPauseToggle: (payload) => {
        partyAudio.playSfx('pause');
        setIsPaused(payload.paused);
        setPausedByName(payload.byName || 'Host');
      },
      onProfileShare: (payload) => {
        setRemoteProfiles((prev) => ({
          ...prev,
          [payload.playerId]: payload,
        }));
      },
      onRoomSettings: (payload) => {
        setSave((prev) => {
          const next = { ...prev, matchSettings: payload.settings };
          saveLocalSave(next);
          return next;
        });
      },
      onError: (errMsg) => {
        setMpError(mapRealtimeError(errMsg, localeRef.current));
      },
    });

    return () => {
      partyRealtime.setListeners({});
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
      if (qmTimerRef.current !== null) {
        window.clearInterval(qmTimerRef.current);
        qmTimerRef.current = null;
      }
      if (qmSearchingRef.current) {
        qmSearchingRef.current = false;
        void partyRealtime.cancelQuickMatch();
      }
    };
  }, [executeLocalAction, reconcileRoomSeatsOnHost, showTransientNotice, stopQuickMatchTimer]);

  // Authoritative Host throttled state_sync broadcaster
  useEffect(() => {
    if (screen !== 'game' || !gameState || !isOnlineHost) return undefined;

    const syncKey = `${gameState.seed}:${gameState.actionSeq}:${gameState.phase}:${gameState.players
      .map((p) => `${p.isAi ? 1 : 0}${p.connected ? 1 : 0}`)
      .join('')}:${activeBannerCutIn?.seq ?? 0}`;
    if (syncKey === lastBroadcastKeyRef.current) return undefined;

    const doBroadcast = () => {
      if (!stateRef.current || !isOnlineHostRef.current) return;
      lastBroadcastKeyRef.current = syncKey;
      lastBroadcastAtRef.current = performance.now();
      partyRealtime.broadcastStateSync(
        stateRef.current,
        activeBannerCutInRef.current,
      );
    };

    const elapsed = performance.now() - lastBroadcastAtRef.current;
    if (elapsed >= 45) {
      doBroadcast();
      return undefined;
    }

    if (syncTimerRef.current !== null) {
      window.clearTimeout(syncTimerRef.current);
    }
    syncTimerRef.current = window.setTimeout(() => {
      syncTimerRef.current = null;
      doBroadcast();
    }, 45 - elapsed);

    return () => {
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
        syncTimerRef.current = null;
      }
    };
  }, [screen, gameState, isOnlineHost, activeBannerCutIn]);

  // Multiplayer Modal handlers
  const handleOpenMultiplayer = useCallback(() => {
    partyAudio.unlock();
    partyAudio.playSfx('click');
    setMpError(null);
    setMpInfo(null);
    setShowMultiplayer(true);
    partyRealtime.connect();
  }, []);

  const handleChangePlayerName = useCallback(
    (name: string) => {
      const cleaned = name.slice(0, 16);
      updateSave((prev) => ({ ...prev, playerName: cleaned }));
    },
    [updateSave],
  );

  const handleMpSelectCharacter = useCallback(
    (id: CharacterId) => {
      handleSelectCharacter(id);
      if (onlineRoomRef.current) {
        void partyRealtime.selectCharacter(id).then((ack) => {
          if (ack.ok && ack.room) {
            setOnlineRoom(ack.room);
          }
        });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [updateSave],
  );

  const handleMpCreateRoom = useCallback(
    async (nickname: string, isPublic = true) => {
      if (qmSearchingRef.current) {
        qmGenerationRef.current += 1;
        stopQuickMatchTimer();
        void partyRealtime.cancelQuickMatch();
      }
      setMpBusy(true);
      setMpError(null);
      setMpInfo(null);
      try {
        const ack = await partyRealtime.createRoom({
          playerName: nickname,
          characterId: save.selectedCharacter,
          isPublic,
          boardId: 'starlight-campus',
          maxTurns: 10,
        });
        if (!ack.ok || !ack.room) {
          setMpError(mapRealtimeError(ack.error, locale));
          return;
        }
        setOnlineRoom(ack.room);
        if (typeof ack.seatIndex === 'number') setMySeatIndex(ack.seatIndex);
        setMpSocketId(partyRealtime.getSocketId());
      } catch (err) {
        setMpError(mapRealtimeError(err, locale));
      } finally {
        setMpBusy(false);
      }
    },
    [locale, save.selectedCharacter, stopQuickMatchTimer],
  );

  const handleMpJoinRoom = useCallback(
    async (code: string, nickname: string) => {
      const trimmed = code.trim().toUpperCase();
      if (trimmed.length < 4) {
        setMpError(UI_STRINGS[locale].mpErrInvalidCode);
        return;
      }
      if (qmSearchingRef.current) {
        qmGenerationRef.current += 1;
        stopQuickMatchTimer();
        void partyRealtime.cancelQuickMatch();
      }
      setMpBusy(true);
      setMpError(null);
      setMpInfo(null);
      try {
        const ack = await partyRealtime.joinRoom({
          code: trimmed,
          playerName: nickname,
          characterId: save.selectedCharacter,
        });
        if (!ack.ok || !ack.room) {
          setMpError(mapRealtimeError(ack.error, locale));
          return;
        }
        setOnlineRoom(ack.room);
        if (typeof ack.seatIndex === 'number') setMySeatIndex(ack.seatIndex);
        setMpSocketId(partyRealtime.getSocketId());
      } catch (err) {
        setMpError(mapRealtimeError(err, locale));
      } finally {
        setMpBusy(false);
      }
    },
    [locale, save.selectedCharacter, stopQuickMatchTimer],
  );

  const handleMpCancelQuickMatch = useCallback(() => {
    qmGenerationRef.current += 1;
    stopQuickMatchTimer();
    void partyRealtime.cancelQuickMatch();
  }, [stopQuickMatchTimer]);

  const handleMpQuickMatch = useCallback(
    async (nickname: string) => {
      const gen = qmGenerationRef.current + 1;
      qmGenerationRef.current = gen;
      stopQuickMatchTimer();
      qmNicknameRef.current = nickname;
      setMpBusy(true);
      setMpError(null);
      setMpInfo(null);
      try {
        const ack = await partyRealtime.quickMatch({
          playerName: nickname,
          characterId: save.selectedCharacter,
          createIfEmpty: false,
          boardId: 'starlight-campus',
          maxTurns: 10,
        });
        if (qmGenerationRef.current !== gen) return;
        if (!ack.ok) {
          setMpError(mapRealtimeError(ack.error, locale));
          return;
        }
        if (ack.matched && ack.room) {
          setOnlineRoom(ack.room);
          if (typeof ack.seatIndex === 'number') setMySeatIndex(ack.seatIndex);
          setMpSocketId(partyRealtime.getSocketId());
          return;
        }
        if (ack.searching) {
          const total = getQuickMatchTimeoutSec();
          let remaining = total;
          setQmTotalSec(total);
          setQmRemainingSec(remaining);
          qmSearchingRef.current = true;
          setQmSearching(true);

          qmTimerRef.current = window.setInterval(() => {
            if (qmGenerationRef.current !== gen || onlineRoomRef.current) {
              stopQuickMatchTimer();
              return;
            }
            remaining -= 1;
            if (remaining > 0) {
              setQmRemainingSec(remaining);
              return;
            }

            // Countdown reached 0: cancel queue and auto-create a Public Room
            setQmRemainingSec(0);
            stopQuickMatchTimer();
            setMpBusy(true);
            void (async () => {
              try {
                await partyRealtime.cancelQuickMatch();
                if (qmGenerationRef.current !== gen || onlineRoomRef.current) {
                  return;
                }
                const createAck = await partyRealtime.createRoom({
                  playerName: qmNicknameRef.current,
                  characterId: selectedCharRef.current,
                  isPublic: true,
                  boardId: 'starlight-campus',
                  maxTurns: 10,
                });
                if (qmGenerationRef.current !== gen) {
                  return;
                }
                if (!createAck.ok || !createAck.room) {
                  setMpError(mapRealtimeError(createAck.error, localeRef.current));
                  return;
                }
                setOnlineRoom(createAck.room);
                if (typeof createAck.seatIndex === 'number') {
                  setMySeatIndex(createAck.seatIndex);
                } else {
                  setMySeatIndex(0);
                }
                setMpSocketId(partyRealtime.getSocketId());
                setMpInfo({
                  text: UI_STRINGS[localeRef.current].mpQmAutoCreatedToast,
                  tone: 'info',
                });
              } catch (err) {
                if (qmGenerationRef.current === gen && !onlineRoomRef.current) {
                  setMpError(mapRealtimeError(err, localeRef.current));
                }
              } finally {
                setMpBusy(false);
              }
            })();
          }, 1000);
          return;
        }
        setMpError(mapRealtimeError(ack.error, locale));
      } catch (err) {
        setMpError(mapRealtimeError(err, locale));
      } finally {
        setMpBusy(false);
      }
    },
    [locale, save.selectedCharacter, stopQuickMatchTimer],
  );

  const handleMpToggleVisibility = useCallback(
    async (nextIsPublic: boolean) => {
      setMpBusy(true);
      setMpError(null);
      try {
        const ack = await partyRealtime.setVisibility(nextIsPublic);
        if (ack.ok && ack.room) {
          setOnlineRoom(ack.room);
        } else if (!ack.ok) {
          setMpError(mapRealtimeError(ack.error, locale));
        }
      } catch (err) {
        setMpError(mapRealtimeError(err, locale));
      } finally {
        setMpBusy(false);
      }
    },
    [locale],
  );

  const handleMpKickPlayer = useCallback(
    async (targetSocketId: string | null, seatIndex: number) => {
      setMpBusy(true);
      setMpError(null);
      try {
        const ack = await partyRealtime.kickPlayer({ targetSocketId, seatIndex });
        if (ack.ok && ack.room) {
          setOnlineRoom(ack.room);
        } else if (!ack.ok) {
          setMpError(mapRealtimeError(ack.error, locale));
        }
      } catch (err) {
        setMpError(mapRealtimeError(err, locale));
      } finally {
        setMpBusy(false);
      }
    },
    [locale],
  );

  const handleMpToggleReady = useCallback(
    async (nextReady: boolean) => {
      setMpBusy(true);
      try {
        const ack = await partyRealtime.setReady(nextReady);
        if (ack.ok && ack.room) {
          setOnlineRoom(ack.room);
        } else if (!ack.ok) {
          setMpError(mapRealtimeError(ack.error, locale));
        }
      } catch (err) {
        setMpError(mapRealtimeError(err, locale));
      } finally {
        setMpBusy(false);
      }
    },
    [locale],
  );

  const handleMpStartMatch = useCallback(async () => {
    setMpBusy(true);
    setMpError(null);
    try {
      const seed = Date.now() & 0x7fffffff;
      const ack = await partyRealtime.startGame(seed);
      if (!ack.ok) {
        setMpError(mapRealtimeError(ack.error, locale));
      }
    } catch (err) {
      setMpError(mapRealtimeError(err, locale));
    } finally {
      setMpBusy(false);
    }
  }, [locale]);

  const handleMpLeaveRoom = useCallback(() => {
    if (qmSearchingRef.current) {
      qmGenerationRef.current += 1;
      stopQuickMatchTimer();
      void partyRealtime.cancelQuickMatch();
    }
    void partyRealtime.leaveRoom();
    setOnlineRoom(null);
    setMySeatIndex(null);
    setMpError(null);
    setMpInfo(null);
  }, [stopQuickMatchTimer]);

  // Record career stats + full MatchRecord (solo & multiplayer — all players get the record!)
  useEffect(() => {
    if (!gameState || gameState.phase !== 'game_over') return;
    if (recordedMatchRef.current === gameState.seed) return;
    recordedMatchRef.current = gameState.seed;
    const human = gameState.players.find((p) => p.id === myPlayerId);
    if (!human) return;

    const rankings = gameState.rankings.length > 0
      ? gameState.rankings
      : gameState.players.map((p) => p.id);
    const myPlacement = Math.max(1, rankings.indexOf(human.id) + 1);
    const starCoinsAwarded = computeStarCoinReward(
      myPlacement,
      human.stats.coinsEarned,
      human.stats.duelsWon,
    );

    const matchRecord: MatchRecord = {
      id: `match-${gameState.seed}-${gameState.turn}`,
      timestamp: Date.now(),
      mode: isOnline ? 'online' : 'solo',
      mapId: gameState.mapId,
      roomCode: gameState.roomCode,
      turns: gameState.turn,
      winnerId: gameState.winnerId,
      myPlayerId: human.id,
      myPlacement,
      starCoinsAwarded,
      players: gameState.players.map((p) => ({
        id: p.id,
        name: p.name,
        characterId: p.characterId,
        skinId: p.skinId ?? 'default',
        isAi: p.isAi,
        level: p.level,
        coins: p.coins,
        duelsWon: p.stats.duelsWon,
        koCount: p.stats.koCount,
        bossHits: p.stats.bossHits,
        placement: Math.max(1, rankings.indexOf(p.id) + 1),
      })),
    };

    setSave((prev) =>
      recordMatchResult(prev, {
        characterId: human.characterId,
        won: gameState.winnerId === human.id,
        coinsEarned: human.stats.coinsEarned,
        duelsWon: human.stats.duelsWon,
        bossHits: human.stats.bossHits,
        matchRecord,
      }),
    );
  }, [gameState, isOnline, myPlayerId]);

  // 30-second action countdown per human turn / decision (auto-picks default action on 0!)
  const isHumanDecisionActive = Boolean(
    screen === 'game' &&
      gameState &&
      !isPaused &&
      gameState.phase !== 'game_over' &&
      gameState.phase !== 'moving' &&
      getActorPlayerIdForPhase(gameState) === myPlayerId &&
      !(gameState.phase === 'roulette' && gameState.pendingRoulette?.spun) &&
      !(
        gameState.phase === 'fortune' &&
        (gameState.pendingFortune?.chosenIndex === 0 ||
          gameState.pendingFortune?.chosenIndex === 1)
      ) &&
      !(gameState.phase === 'gift_box') &&
      !(
        gameState.phase === 'minigame' &&
        gameState.pendingMiniGame?.outcome !== 'pending'
      ) &&
      !(
        gameState.phase === 'combat' &&
        gameState.activeCombat?.step === 'resolved'
      ),
  );

  useEffect(() => {
    if (!isHumanDecisionActive || !gameState) {
      setTurnTimeLeft(30);
      return undefined;
    }
    setTurnTimeLeft(30);
    let remaining = 30;
    const timer = window.setInterval(() => {
      remaining -= 1;
      setTurnTimeLeft(Math.max(0, remaining));
      if (remaining > 0 && remaining <= 5) {
        partyAudio.playSfx('countdown_tick');
      }
      if (remaining <= 0) {
        window.clearInterval(timer);
        const st = stateRef.current;
        if (!st || st.phase === 'game_over') return;
        const pid = myPlayerIdRef.current;
        if (getActorPlayerIdForPhase(st) !== pid) return;
        // Auto-pick safe default action when 30s expires
        switch (st.phase) {
          case 'turn_start':
            dispatchGameAction({ type: 'roll_move' }, pid);
            break;
          case 'recovery_roll':
            dispatchGameAction({ type: 'roll_recovery' }, pid);
            break;
          case 'choose_branch':
            if (st.pendingBranch?.options[0] !== undefined) {
              dispatchGameAction(
                { type: 'choose_branch', nextTileId: st.pendingBranch.options[0] },
                pid,
              );
            }
            break;
          case 'prompt_levelup':
            dispatchGameAction({ type: 'respond_levelup', accept: true }, pid);
            break;
          case 'prompt_duel':
            dispatchGameAction({ type: 'respond_duel', accept: false }, pid);
            break;
          case 'choose_shop':
            dispatchGameAction({ type: 'shop_close' }, pid);
            break;
          case 'roulette':
            dispatchGameAction({ type: 'spin_roulette' }, pid);
            break;
          case 'fortune':
            dispatchGameAction({ type: 'choose_fortune', optionIndex: 0 }, pid);
            break;
          case 'minigame':
            if (st.pendingMiniGame?.kind === 'rps') {
              dispatchGameAction({ type: 'minigame_move', rpsChoice: 'rock' }, pid);
            } else {
              const emptyIdx =
                st.pendingMiniGame?.board?.findIndex((c) => c === null) ?? 0;
              dispatchGameAction(
                { type: 'minigame_move', cellIndex: Math.max(0, emptyIdx) },
                pid,
              );
            }
            break;
          case 'combat':
            if (st.activeCombat?.step === 'attacker_card') {
              dispatchGameAction({ type: 'combat_attacker_roll' }, pid);
            } else if (st.activeCombat?.step === 'defender_choice') {
              dispatchGameAction(
                { type: 'combat_defender_respond', action: 'defend' },
                pid,
              );
            }
            break;
          default:
            break;
        }
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [
    isHumanDecisionActive,
    gameState?.turn,
    gameState?.phase,
    gameState?.actionSeq,
    dispatchGameAction,
    gameState,
  ]);

  // Sequential Dice Gate: wait for 3D/2D dice to fully settle (~680ms), THEN pop the
  // golden number reveal burst and hold for a full ~0.85s, THEN release the movement gate
  // so characters strictly step forward only after the reveal completes (Solo + Online synced!)
  useEffect(() => {
    const roll = gameState?.lastDiceRoll;
    if (screen !== 'game' || !gameState || !roll || roll.purpose !== 'move') {
      if (screen !== 'game') {
        lastMoveDiceSeqRef.current = 0;
        setDiceMoveGateSeq(null);
        setDiceRevealOverlay(null);
      }
      return undefined;
    }
    if (roll.seq === lastMoveDiceSeqRef.current) return undefined;
    lastMoveDiceSeqRef.current = roll.seq;

    const sf = speed === 2 ? 0.56 : 1.0;
    const settleMs = Math.round(680 * sf);
    const holdMs = Math.round(850 * sf);
    setDiceMoveGateSeq(roll.seq);

    const roller = gameState.players.find((p) => p.id === roll.rollerId);
    const rollerName = roller
      ? roller.name || pickText(getCharacterDef(roller.characterId).name, locale)
      : '';
    const isHighRoll = roll.total >= 6 || roll.dice.includes(6);

    let hideTimer: number | null = null;
    const showTimer = window.setTimeout(() => {
      partyAudio.playSfx(isHighRoll ? 'levelup' : 'event');
      if (roller && roller.id === myPlayerIdRef.current) {
        const cue: PartyVoiceCue = isHighRoll ? 'roll_high' : roll.total <= 2 ? 'roll_low' : 'turn_start';
        const em: HeroEmote = isHighRoll ? 'happy' : roll.total <= 2 ? 'shock' : 'smug';
        const variant = partyVoice.play(roller.characterId, cue);
        const seq = Date.now();
        setEmoteState({
          emote: em,
          bubble: partyVoice.getLine(roller.characterId, cue, locale, variant),
          seq,
        });
        if (emoteTimerRef.current !== null) window.clearTimeout(emoteTimerRef.current);
        emoteTimerRef.current = window.setTimeout(() => {
          setEmoteState((prev) => (prev?.seq === seq ? null : prev));
        }, 2600);
      }
      setDiceRevealOverlay({
        seq: roll.seq,
        dice: roll.dice,
        total: roll.total,
        rollerName,
        isHighRoll,
      });
      hideTimer = window.setTimeout(() => {
        setDiceRevealOverlay((prev) => (prev?.seq === roll.seq ? null : prev));
        setDiceMoveGateSeq((prev) => (prev === roll.seq ? null : prev));
      }, holdMs);
    }, settleMs);

    return () => {
      window.clearTimeout(showTimer);
      if (hideTimer !== null) window.clearTimeout(hideTimer);
    };
  }, [screen, gameState?.lastDiceRoll?.seq, speed, locale]);

  // Step-by-step movement animation loop AND AI automatic turn execution loop
  // (Runs in Solo mode AND on Authoritative Online Host; Guests render synced state!)
  useEffect(() => {
    if (
      screen !== 'game' ||
      !gameState ||
      isPaused ||
      gameState.phase === 'game_over' ||
      isOnlineGuest
    ) {
      return undefined;
    }

    // 1. Step-by-step moving animation for BOTH human and AI
    if (gameState.phase === 'moving') {
      const roll = gameState.lastDiceRoll;
      // Hold strictly until the chained dice settle + 0.85s golden reveal finishes!
      if (
        roll &&
        roll.purpose === 'move' &&
        (diceMoveGateSeq === roll.seq || lastMoveDiceSeqRef.current !== roll.seq)
      ) {
        return undefined;
      }
      const stepDelay = speed === 2 ? 120 : 240;
      const timer = window.setTimeout(() => {
        const activeId = gameState.players[gameState.activePlayerIndex]?.id;
        if (activeId) {
          executeLocalAction({ type: 'step_move' }, activeId);
        }
      }, stepDelay);
      return () => window.clearTimeout(timer);
    }

    // 2. Check who acts in current phase
    const actorId = getActorPlayerIdForPhase(gameState);
    if (!actorId) return undefined;

    const actor = gameState.players.find((p) => p.id === actorId);
    const isAiActor = Boolean(actor?.isAi);

    // Also auto-advance AI-vs-AI / AI-vs-Mob combat resolved screens smoothly
    const atkPlayer = gameState.activeCombat?.attackerIsMob
      ? undefined
      : gameState.players.find((p) => p.id === gameState.activeCombat?.attackerId);
    const defPlayer = gameState.activeCombat?.defenderIsMob
      ? undefined
      : gameState.players.find((p) => p.id === gameState.activeCombat?.defenderId);
    const hasHumanInCombat = Boolean(
      (atkPlayer && !atkPlayer.isAi) || (defPlayer && !defPlayer.isAi),
    );
    const isAiOnlyCombatResolved =
      gameState.phase === 'combat' &&
      gameState.activeCombat?.step === 'resolved' &&
      !hasHumanInCombat;

    if (isAiActor || isAiOnlyCombatResolved) {
      let delay = speed === 2 ? 250 : 520;
      if (isAiOnlyCombatResolved || (gameState.phase === 'combat' && gameState.activeCombat?.step === 'resolved')) {
        // Resolved combat result holds exactly 1.5s with the visible bottom progress bar
        delay = speed === 2 ? 1000 : 1500;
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
      } else if (gameState.phase === 'fortune' || gameState.phase === 'gift_box' || gameState.phase === 'minigame') {
        delay = speed === 2 ? 700 : 1250;
      }

      const timer = window.setTimeout(() => {
        if (isAiOnlyCombatResolved) {
          executeLocalAction({ type: 'combat_acknowledge' }, actorId);
        } else {
          const aiAct = computeAiAction(gameState, actorId);
          executeLocalAction(aiAct, actorId);
        }
      }, delay);
      return () => window.clearTimeout(timer);
    }

    return undefined;
  }, [screen, gameState, isPaused, speed, isOnlineGuest, diceMoveGateSeq, executeLocalAction]);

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
            const mapTiles = getBoardForMap(clone.mapId).tiles;
            const spawnTile =
              mapTiles.find((tile) => tile.type !== 'home' && tile.id !== richest?.tileId) ??
              mapTiles[5];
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
      triggerMiniGame: (kind: MiniGameKind = 'rps') => {
        setGameState((prev) => {
          if (!prev) return prev;
          const clone: GameState = JSON.parse(JSON.stringify(prev));
          const human = clone.players.find((p) => p.id === myPlayerIdRef.current) ?? clone.players[0];
          const oppChar = CHARACTER_LIST.find((c) => c.id !== human.characterId) ?? CHARACTER_LIST[1];
          clone.phase = 'minigame';
          clone.pendingMiniGame = {
            playerId: human.id,
            tileId: human.tileId,
            kind,
            opponentName: oppChar.name,
            opponentCharacterId: oppChar.id,
            playerRps: null,
            opponentRps: null,
            board: kind === 'ooxx' ? Array(9).fill(null) : undefined,
            outcome: 'pending',
            coinsDelta: 0,
            cardsRewarded: 0,
            summary: null,
          };
          return clone;
        });
      },
      setMapId: (mapId: MapId) => {
        setGameState((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            mapId,
            settings: { ...prev.settings, mapId },
          };
        });
      },
      grantStarCoins: (amount: number) => {
        updateSave((prev) => ({ ...prev, starCoins: prev.starCoins + amount }));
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
      setMockOnlineChat: (enabled: boolean) => {
        setMockOnlineChat(enabled);
        if (enabled && chatMessages.length === 0) {
          setChatMessages([
            {
              id: 'demo-chat-1',
              senderName: '龍娘',
              senderCharId: 'chatgpt',
              text: '今晚的星幣大戰開始囉！大家加油～',
              ts: Date.now() - 8000,
            },
            {
              id: 'demo-chat-2',
              senderName: '小克',
              senderCharId: 'claude',
              text: '請多指教，這局我不會手下留情喔！',
              ts: Date.now() - 3000,
            },
          ]);
          setUnreadChatCount(2);
        }
      },
      triggerEmote: (emote: HeroEmote) => {
        const curr = stateRef.current;
        const me = curr?.players.find((p) => p.id === myPlayerIdRef.current) ?? curr?.players[0];
        if (!me) return;
        const seq = Date.now();
        setEmoteState({
          emote,
          bubble: partyVoice.getLine(me.characterId, emote === 'shock' ? 'hit_trap' : emote === 'angry' ? 'duel_start' : 'roll_high', localeRef.current),
          seq,
        });
      },
      triggerTestCombat: () => {
        setGameState((prev) => {
          if (!prev) return prev;
          const clone: GameState = JSON.parse(JSON.stringify(prev));
          const human = clone.players.find((p) => p.id === myPlayerIdRef.current) ?? clone.players[0];
          const rival = clone.players.find((p) => p.id !== human.id) ?? clone.players[1];
          clone.activePlayerIndex = clone.players.findIndex((p) => p.id === human.id);
          clone.phase = 'combat';
          clone.activeCombat = {
            id: `debug-combat-${Date.now()}`,
            tileId: human.tileId,
            attackerId: human.id,
            attackerIsMob: false,
            defenderId: rival.id,
            defenderIsMob: false,
            step: 'resolved',
            defenderAction: 'defend',
            attackRoll: { baseDice: 6, statBonus: 1, cardBonus: 2, skillBonus: 0, total: 9, naturalSix: true },
            defenseRoll: { baseDice: 3, statBonus: 1, cardBonus: 0, skillBonus: 0, total: 4, naturalSix: false },
            damageToDefender: 5,
            damageToAttacker: 0,
            coinsTransferred: 6,
            cardsRewarded: 1,
            escaped: false,
            summary: {
              'zh-TW': `${human.name} 命中重擊！對 ${rival.name} 造成 5 點傷害！`,
              en: `${human.name} landed a critical strike for 5 damage!`,
              ja: `${human.name} の会心の一撃！${rival.name} に5ダメージ！`,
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
    const human = gameState.players.find((p) => p.id === myPlayerId);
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
    if (onlineRoomRef.current) {
      void partyRealtime.leaveRoom();
      setOnlineRoom(null);
      setMySeatIndex(null);
    } else if (stateRef.current && stateRef.current.roomCode === 'SOLO') {
      if (stateRef.current.phase === 'game_over') {
        soloMatchSave.clear();
        setSoloSnapshot(null);
      } else {
        const snap = soloMatchSave.save(stateRef.current, {
          speed,
          humanPlayerId: myPlayerIdRef.current,
        });
        setSoloSnapshot(snap);
      }
    }
    setPicker(null);
    setActiveBannerCutIn(null);
    setMpNotice(null);
    setShowConfirmExit(false);
    setIsPaused(false);
    setGameState(null);
    setScreen('lobby');
  };

  const handleChangeMatchSettings = (next: MatchSettings) => {
    updateSave((prev) => ({ ...prev, matchSettings: next }));
    if (onlineRoomRef.current && isOnlineHostRef.current) {
      partyRealtime.emitRoomSettings(next);
    }
  };

  const buildSelfProfile = (): InspectableProfile => ({
    name:
      save.playerName?.trim() ||
      pickText(getCharacterDef(save.selectedCharacter).name, locale),
    characterId: save.selectedCharacter,
    skinId: getEquippedSkin(save, save.selectedCharacter),
    isAi: false,
    matchesPlayed: save.career.matchesPlayed,
    wins: save.career.wins,
    totalCoinsEarned: save.career.totalCoinsEarned,
    totalDuelsWon: save.career.totalDuelsWon,
    favoriteCharacterId: getFavoriteCharacter(save),
    starCoins: save.starCoins,
    recentMatches: save.matchHistory,
  });

  const triggerHumanEmote = useCallback(
    (emote: HeroEmote, cue?: PartyVoiceCue, customBubble?: string) => {
      const curr = stateRef.current;
      const me = curr?.players.find((p) => p.id === myPlayerIdRef.current);
      const charId = me?.characterId ?? selectedCharRef.current;
      const variant = cue ? partyVoice.play(charId, cue) : undefined;
      const bubble =
        customBubble ?? (cue ? partyVoice.getLine(charId, cue, localeRef.current, variant) : undefined);
      const seq = Date.now();
      setEmoteState({ emote, bubble, seq });
      if (emoteTimerRef.current !== null) window.clearTimeout(emoteTimerRef.current);
      emoteTimerRef.current = window.setTimeout(() => {
        setEmoteState((prev) => (prev?.seq === seq ? null : prev));
      }, 2600);
    },
    [],
  );

  // Reactive Emote + Voice triggers for combat, victory, and HP damage
  const prevHumanHpRef = useRef<number | null>(null);
  const prevPhaseRef = useRef<string | null>(null);
  useEffect(() => {
    if (screen !== 'game' || !gameState) {
      prevHumanHpRef.current = null;
      prevPhaseRef.current = null;
      return;
    }
    const me = gameState.players.find((p) => p.id === myPlayerId);
    if (!me) return;

    if (prevHumanHpRef.current !== null && me.hp < prevHumanHpRef.current) {
      triggerHumanEmote(me.isKo ? 'ko' : 'shock', 'hit_trap');
    }
    prevHumanHpRef.current = me.hp;

    if (prevPhaseRef.current !== gameState.phase) {
      if (gameState.phase === 'combat') {
        triggerHumanEmote('angry', 'duel_start');
      } else if (gameState.phase === 'game_over' && gameState.winnerId === myPlayerId) {
        triggerHumanEmote('happy', 'victory');
      }
      prevPhaseRef.current = gameState.phase;
    }
  }, [screen, gameState, myPlayerId, triggerHumanEmote]);

  const handleInspectPlayer = (p: PlayerState) => {
    partyAudio.playSfx('click');
    if (p.id === myPlayerId) {
      setInspectedProfile(buildSelfProfile());
      return;
    }
    const remote = remoteProfiles[p.id];
    if (remote) {
      setInspectedProfile({
        name: remote.name,
        characterId: remote.characterId,
        skinId: remote.skinId,
        isAi: false,
        matchesPlayed: remote.matchesPlayed,
        wins: remote.wins,
        totalCoinsEarned: remote.totalCoinsEarned,
        totalDuelsWon: remote.totalDuelsWon,
        recentMatches: remote.recentMatches,
      });
      return;
    }
    // Synthesize profile from shared local match history involving this character/player
    const related = save.matchHistory.filter((m) =>
      m.players.some((mp) => mp.characterId === p.characterId || mp.name === p.name),
    );
    const wins = related.filter((m) =>
      m.players.some(
        (mp) =>
          (mp.characterId === p.characterId || mp.name === p.name) && mp.placement === 1,
      ),
    ).length;
    setInspectedProfile({
      name: p.name,
      characterId: p.characterId,
      skinId: p.skinId ?? 'default',
      isAi: p.isAi,
      matchesPlayed: related.length,
      wins,
      totalCoinsEarned: p.stats.coinsEarned,
      totalDuelsWon: p.stats.duelsWon,
      recentMatches: related,
    });
  };

  const handleSendChat = (text: string) => {
    const me = gameState?.players.find((p) => p.id === myPlayerId);
    const senderName =
      me?.name ||
      save.playerName?.trim() ||
      pickText(getCharacterDef(save.selectedCharacter).name, locale);
    const senderCharId = me?.characterId ?? save.selectedCharacter;
    const msg: ChatEntry = {
      id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderName,
      senderCharId,
      text,
      ts: Date.now(),
    };
    setChatMessages((prev) => [...prev.slice(-39), msg]);
    partyAudio.playSfx('chat');
    if (isOnline) {
      partyRealtime.emitChat(msg);
    }
  };

  if (screen === 'lobby' || !gameState) {
    return (
      <>
        <LobbyScreen
          locale={locale}
          selectedCharacter={save.selectedCharacter}
          save={save}
          soloSave={soloSnapshot}
          muted={muted}
          fxMuted={fxMuted}
          voiceMuted={voiceMuted}
          v2ArtRevision={v2ArtRevision}
          onChangeLocale={handleChangeLocale}
          onSelectCharacter={handleSelectCharacter}
          onStartSolo={startSoloMatch}
          onResumeSolo={resumeSoloMatch}
          onOpenMultiplayer={handleOpenMultiplayer}
          onOpenAiOpponents={() => {
            partyAudio.unlock();
            partyAudio.playSfx('click');
            setShowAiOpponents(true);
          }}
          onOpenMatchSettings={() => {
            partyAudio.unlock();
            partyAudio.playSfx('click');
            setShowMatchSettings(true);
          }}
          onOpenSkinShop={() => {
            partyAudio.unlock();
            partyAudio.playSfx('click');
            setShowSkinShop(true);
          }}
          onOpenHistory={() => {
            partyAudio.unlock();
            partyAudio.playSfx('click');
            setShowHistory(true);
          }}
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
          onToggleFxMute={handleToggleFxMute}
          onToggleVoiceMute={handleToggleVoiceMute}
        />
        {showAiOpponents && (
          <AiOpponentsModal
            locale={locale}
            selectedCharacter={save.selectedCharacter}
            aiOpponents={save.aiOpponents}
            onChangeOpponents={(next) =>
              updateSave((prev) => ({ ...prev, aiOpponents: next }))
            }
            onClose={() => setShowAiOpponents(false)}
          />
        )}
        {showMatchSettings && (
          <MatchSettingsModal
            locale={locale}
            settings={save.matchSettings}
            onChange={handleChangeMatchSettings}
            onClose={() => setShowMatchSettings(false)}
          />
        )}
        {showSkinShop && (
          <SkinShopModal
            locale={locale}
            save={save}
            initialCharacter={save.selectedCharacter}
            onBuySkin={(charId, skinId, price) =>
              setSave((prev) => purchaseSkin(prev, charId, skinId, price))
            }
            onEquipSkin={(charId, skinId) =>
              setSave((prev) => equipSkin(prev, charId, skinId))
            }
            onClose={() => setShowSkinShop(false)}
          />
        )}
        {showHistory && (
          <ProfileHistoryModal
            locale={locale}
            profile={buildSelfProfile()}
            isSelf
            onUpdateNickname={handleChangePlayerName}
            onOpenCloudSave={() => setShowCloudSave(true)}
            onClose={() => setShowHistory(false)}
          />
        )}
        {showNicknameSetup && (
          <NicknameModal
            locale={locale}
            initialName={save.playerName}
            onConfirm={(nextNick) => {
              handleChangePlayerName(nextNick);
              setShowNicknameSetup(false);
            }}
          />
        )}
        {showMultiplayer && (
          <MultiplayerModal
            locale={locale}
            selectedCharacter={save.selectedCharacter}
            playerName={save.playerName ?? ''}
            connState={mpConnState}
            pingMs={mpPingMs}
            socketId={mpSocketId}
            room={onlineRoom}
            mySeatIndex={mySeatIndex}
            busy={mpBusy}
            errorText={mpError}
            infoText={mpInfo?.text ?? null}
            infoTone={mpInfo?.tone ?? 'info'}
            qmSearching={qmSearching}
            qmRemainingSec={qmRemainingSec}
            qmTotalSec={qmTotalSec}
            matchSettings={save.matchSettings}
            onChangeMatchSettings={handleChangeMatchSettings}
            onChangePlayerName={handleChangePlayerName}
            onSelectCharacter={handleMpSelectCharacter}
            onCreateRoom={handleMpCreateRoom}
            onJoinRoom={handleMpJoinRoom}
            onQuickMatch={handleMpQuickMatch}
            onCancelQuickMatch={handleMpCancelQuickMatch}
            onToggleVisibility={handleMpToggleVisibility}
            onKickPlayer={handleMpKickPlayer}
            onToggleReady={handleMpToggleReady}
            onStartMatch={handleMpStartMatch}
            onLeaveRoom={handleMpLeaveRoom}
            onFallbackSolo={startSoloMatch}
            onClearError={() => setMpError(null)}
            onClearInfo={() => setMpInfo(null)}
            onClose={() => {
              if (qmSearchingRef.current) {
                handleMpCancelQuickMatch();
              }
              setShowMultiplayer(false);
            }}
          />
        )}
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
              if (next.soloMatch) {
                const imported = soloMatchSave.importSnapshot(next.soloMatch);
                setSoloSnapshot(imported);
              }
            }}
            onClose={() => setShowCloudSave(false)}
          />
        )}
      </>
    );
  }

  const humanPlayer =
    gameState.players.find((p) => p.id === myPlayerId) ?? gameState.players[0];
  const activePlayer = gameState.players[gameState.activePlayerIndex] ?? humanPlayer;
  const actorId = getActorPlayerIdForPhase(gameState);
  const isHumanTurn = actorId === myPlayerId;

  const bossMob = gameState.mobs.find((m) => m.isBoss);
  const bossTarget = bossMob?.targetPlayerId
    ? gameState.players.find((p) => p.id === bossMob.targetPlayerId)
    : undefined;
  const turnsUntilBoss = gameState.settings.bossEnabled
    ? Math.max(0, 10 - gameState.turn)
    : 0;

  const recentLogs = gameState.log.slice(-3).reverse();
  const roundPadded = String(gameState.turn).padStart(2, '0');
  const statusTickerText = gameState.statusBanner
    ? pickText(gameState.statusBanner, locale)
    : fmt(t.aiThinking, {
        name:
          activePlayer.name?.trim() ||
          pickText(getCharacterDef(activePlayer.characterId).name, locale),
      });

  const showChatUi = isOnline || mockOnlineChat;

  const isHumanDuelPrompt =
    gameState.phase === 'prompt_duel' &&
    gameState.pendingDuel?.attackerId === myPlayerId;

  const onlinePingDot =
    mpConnState !== 'connected'
      ? mpConnState === 'reconnecting' || mpConnState === 'connecting'
        ? '🟡'
        : '🔴'
      : mpPingMs !== null && mpPingMs > 380
        ? '🟡'
        : '🟢';

  return (
    <div className="game-shell-3d" data-testid="game-screen">
      {/* FULL-BLEED 100vw x 100vh 3D THREE.JS GAME BOARD STAGE */}
      <div className="board-3d-canvas-layer">
        <GameBoard3D
          state={gameState}
          locale={locale}
          humanPlayerId={myPlayerId}
          quality={graphicsQuality}
          speed={speed}
          recenterSeq={recenterSeq}
          v2ArtRevision={v2ArtRevision}
          onChooseBranch={(nextTileId) =>
            dispatchGameAction({ type: 'choose_branch', nextTileId }, myPlayerId)
          }
          onRegisterCameraApi={(api) => {
            cameraApiRef.current = api;
          }}
        />
      </div>

      {/* FLOATING POP-COMIC TOP HUD BAR (Exact Screenshot 1!) */}
      <header className="pop-top-hud">
        {/* Top-Left: Bold Outlined White "03 Round" Pill + "? Winning Condition" Pill + Live Online Room Badge */}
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

          {isOnline && onlineRoom && (
            <div
              className={`pop-online-badge ${isOnlineHost ? 'host' : 'guest'}`}
              data-testid="online-hud-badge"
              title={`${fmt(t.mpOnlineBadge, { code: onlineRoom.code })} · ${isOnlineHost ? t.mpHostBadge : t.mpGuestBadge}`}
            >
              <span>{onlinePingDot}</span>
              <span className="pop-online-code">{onlineRoom.code}</span>
              {mpPingMs !== null && (
                <span className="pop-online-ping">{mpPingMs}ms</span>
              )}
              <span className="pop-online-role mobile-hide-label">
                {isOnlineHost ? `👑 ${t.mpHostBadge}` : t.mpGuestBadge}
              </span>
            </div>
          )}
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

        {/* Top-Right: Mobile Chat Badge (left of timer!) + Timer + Compact Floating Pop Utility Pills */}
        <div className="pop-top-right">
          {showChatUi && (
            <button
              type="button"
              className="pop-util-pill mobile-chat-trigger-btn"
              onClick={() => {
                partyAudio.playSfx('click');
                setMobileChatOpen(true);
                setUnreadChatCount(0);
              }}
              title={t.chatTitle}
              aria-label={t.chatTitle}
              data-testid="mobile-chat-btn"
            >
              <span>💬</span>
              {unreadChatCount > 0 && (
                <span className="mobile-chat-badge" data-testid="mobile-chat-badge">
                  {unreadChatCount > 9 ? '9+' : unreadChatCount}
                </span>
              )}
            </button>
          )}

          {isHumanDecisionActive && (
            <div
              className={`pop-turn-timer ${turnTimeLeft <= 5 ? 'urgent' : turnTimeLeft <= 10 ? 'warn' : ''}`}
              data-testid="turn-countdown"
            >
              ⏱ {turnTimeLeft}s
            </div>
          )}

          {isOnline && isOnlineHost && (
            <button
              type="button"
              className="pop-util-pill desktop-only-pill"
              onClick={() => {
                setIsPaused((prev) => {
                  const next = !prev;
                  const hostName =
                    save.playerName?.trim() ||
                    pickText(getCharacterDef(save.selectedCharacter).name, locale);
                  setPausedByName(hostName);
                  partyAudio.playSfx('pause');
                  partyRealtime.emitPauseToggle(next, hostName);
                  return next;
                });
              }}
              data-testid="host-pause-btn"
              title={t.pauseHintHost}
            >
              {isPaused ? '▶' : '⏸'} P
            </button>
          )}

          <button
            type="button"
            className={`pop-util-pill desktop-only-pill ${speed === 2 ? 'active' : ''}`}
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
            className="pop-util-pill desktop-only-pill"
            onClick={handleRecenterCamera}
            title={t.recenterBtn}
            aria-label={t.recenterBtn}
            data-testid="recenter-camera-btn"
          >
            🎯<span className="mobile-hide-label"> {t.recenterBtn}</span>
          </button>

          {!isOnline && gameState.phase !== 'game_over' && (
            <button
              type="button"
              className="pop-util-pill desktop-only-pill"
              onClick={handleManualSaveSolo}
              title={t.saveProgressBtn}
              aria-label={t.saveProgressBtn}
              data-testid="topbar-save-solo-btn"
            >
              💾<span className="mobile-hide-label"> {t.saveProgressBtn}</span>
            </button>
          )}

          <button
            type="button"
            className="pop-util-pill desktop-only-pill"
            onClick={handleToggleMute}
            title={muted ? t.soundOff : t.soundOn}
            aria-label={muted ? t.soundOff : t.soundOn}
            data-testid="topbar-mute-btn"
          >
            {muted ? '🔇' : '🎵'}
          </button>

          <button
            type="button"
            className={`pop-util-pill desktop-only-pill ${fxMuted ? 'muted-fx' : ''}`}
            onClick={handleToggleFxMute}
            title={fxMuted ? t.fxOff : t.fxOn}
            aria-label={fxMuted ? t.fxOff : t.fxOn}
            data-testid="topbar-fx-mute-btn"
          >
            {fxMuted ? '🔕' : '🔊'}
          </button>

          <button
            type="button"
            className={`pop-util-pill desktop-only-pill topbar-voice-icon-pill ${voiceMuted ? 'muted-fx' : ''}`}
            onClick={handleToggleVoiceMute}
            title={voiceMuted ? t.voiceOff : t.voiceOn}
            aria-label={voiceMuted ? t.voiceOff : t.voiceOn}
            data-testid="topbar-voice-mute-btn"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" />
              <line x1="12" y1="18" x2="12" y2="21" />
              <line x1="8.5" y1="21" x2="15.5" y2="21" />
              {voiceMuted && <line x1="3" y1="3" x2="21" y2="21" stroke="#fb7185" strokeWidth="2.4" />}
            </svg>
          </button>

          <button
            type="button"
            className="pop-util-pill desktop-only-pill"
            onClick={() => {
              partyAudio.playSfx('click');
              setShowConfirmExit(true);
            }}
            title={t.backToLobby}
            aria-label={t.backToLobby}
            data-testid="topbar-lobby-btn"
          >
            🏠<span className="mobile-hide-label"> {t.backToLobby}</span>
          </button>

          {/* Mobile Gear Icon Popup Trigger (hidden on Desktop) */}
          <button
            type="button"
            className="pop-util-pill mobile-gear-btn"
            onClick={() => {
              partyAudio.playSfx('click');
              setShowMobileSettings(true);
            }}
            title={t.settingsTitle}
            aria-label={t.settingsTitle}
            data-testid="mobile-gear-btn"
          >
            ⚙️
          </button>
        </div>
      </header>

      {/* TRANSIENT MULTIPLAYER NOTICE TOAST (Host Migration / AI Takeover) */}
      {mpNotice && (
        <div className="mp-hud-notice" role="status" data-testid="mp-hud-notice">
          {mpNotice}
        </div>
      )}

      {/* DICE SETTLED GOLDEN NUMBER REVEAL BURST (~0.85s hold before stepping!) */}
      {diceRevealOverlay && (
        <div
          key={diceRevealOverlay.seq}
          className={`dice-reveal-burst ${diceRevealOverlay.isHighRoll ? 'is-high' : ''}`}
          data-testid="dice-reveal-burst"
          aria-live="polite"
        >
          <div className="dice-reveal-ring" aria-hidden="true" />
          <div className="dice-reveal-flare" aria-hidden="true" />
          <div className="dice-reveal-card">
            {diceRevealOverlay.rollerName && (
              <div className="dice-reveal-who">🎲 {diceRevealOverlay.rollerName}</div>
            )}
            <div className="dice-reveal-num" data-testid="dice-reveal-total">
              {diceRevealOverlay.total}
            </div>
            {diceRevealOverlay.dice.length > 1 && (
              <div className="dice-reveal-breakdown">
                {diceRevealOverlay.dice.join(' + ')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* LEFT VERTICAL 4-PLAYER STACK + BOTTOM-LEFT PROTAGONIST EMOTE BUST */}
      <PlayerHud
        players={gameState.players}
        activePlayerIndex={gameState.activePlayerIndex}
        humanPlayerId={myPlayerId}
        isOnline={isOnline}
        locale={locale}
        v2ArtRevision={v2ArtRevision}
        emoteState={emoteState}
        onTriggerQuickEmote={(em) => {
          const cueMap: Record<HeroEmote, PartyVoiceCue> = {
            idle: 'lobby_greet',
            happy: 'roll_high',
            smug: 'play_card',
            shock: 'hit_trap',
            angry: 'duel_start',
            ko: 'roll_low',
          };
          triggerHumanEmote(em, cueMap[em]);
          if (showChatUi) {
            const emIcon: Record<HeroEmote, string> = {
              idle: '✨',
              happy: '😄',
              smug: '😏',
              shock: '😱',
              angry: '💢',
              ko: '😵',
            };
            handleSendChat(`${emIcon[em]} ${partyVoice.getLine(humanPlayer.characterId, cueMap[em], locale)}`);
          }
        }}
        onInspectPlayer={handleInspectPlayer}
      />

      {/* PC TOP-RIGHT LIVE MULTIPLAYER CHAT BOX */}
      {showChatUi && (
        <ChatBox
          locale={locale}
          messages={chatMessages}
          onSend={handleSendChat}
          mode="desktop"
        />
      )}

      {/* MOBILE FULL-SCREEN EXPANDED CHAT MODAL */}
      {showChatUi && mobileChatOpen && (
        <ChatBox
          locale={locale}
          messages={chatMessages}
          onSend={handleSendChat}
          mode="mobile-modal"
          onCloseModal={() => setMobileChatOpen(false)}
        />
      )}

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
        onDispatch={(act) => {
          if (act.type === 'play_card') {
            triggerHumanEmote('smug', 'play_card');
          } else if (act.type === 'use_skill') {
            triggerHumanEmote('angry', 'skill_cast');
          }
          dispatchGameAction(act, myPlayerId);
        }}
      />

      {/* BOTTOM-RIGHT HOT-PINK SKILL + PLAY CARD 0/1 + GIANT CIRCULAR MOVE BUTTON */}
      <DiceWidget
        state={gameState}
        humanPlayer={humanPlayer}
        isHumanTurn={isHumanTurn}
        locale={locale}
        onRollMove={() => dispatchGameAction({ type: 'roll_move' }, myPlayerId)}
        onRollRecovery={() =>
          dispatchGameAction({ type: 'roll_recovery' }, myPlayerId)
        }
        onTriggerSkill={handleTriggerHumanSkill}
      />

      {/* LEVEL-UP INTERACTIVE POP PROMPT */}
      {gameState.phase === 'prompt_levelup' &&
        gameState.pendingLevelUp?.playerId === myPlayerId && (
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
                      myPlayerId,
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
                      myPlayerId,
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
                      myPlayerId,
                    ),
                  onSkip: () =>
                    dispatchGameAction(
                      { type: 'respond_duel', accept: false },
                      myPlayerId,
                    ),
                }
              : null
          }
          bannerEvent={isHumanDuelPrompt ? null : activeBannerCutIn}
          bannerDurationMs={bannerDurationMs}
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
          humanPlayerId={myPlayerId}
          locale={locale}
          speed={speed}
          onSpin={() => dispatchGameAction({ type: 'spin_roulette' }, myPlayerId)}
          onAcknowledge={() =>
            dispatchGameAction({ type: 'acknowledge_roulette' }, myPlayerId)
          }
        />
      )}

      {/* FORTUNE SANDWICH 2-CHOICE / TAROT & PARTY GIFT BOX MODAL */}
      {(gameState.phase === 'fortune' || gameState.phase === 'gift_box') && (
        <FortuneGiftModal
          state={gameState}
          humanPlayerId={myPlayerId}
          locale={locale}
          speed={speed}
          v2ArtRevision={v2ArtRevision}
          onChooseFortune={(optionIndex) =>
            dispatchGameAction({ type: 'choose_fortune', optionIndex }, myPlayerId)
          }
          onAcknowledgeFortune={() =>
            dispatchGameAction({ type: 'acknowledge_fortune' }, myPlayerId)
          }
          onAcknowledgeGift={() =>
            dispatchGameAction({ type: 'acknowledge_gift' }, myPlayerId)
          }
        />
      )}

      {/* INTERACTIVE EVENT MINI-GAME MODAL (RPS & OOXX) */}
      {gameState.phase === 'minigame' && (
        <MiniGameModal
          state={gameState}
          humanPlayerId={myPlayerId}
          locale={locale}
          speed={speed}
          onMove={(payload) =>
            dispatchGameAction({ type: 'minigame_move', ...payload }, myPlayerId)
          }
          onAcknowledge={() =>
            dispatchGameAction({ type: 'minigame_acknowledge' }, myPlayerId)
          }
        />
      )}

      {/* HOST PAUSE OVERLAY */}
      {isPaused && (
        <div className="modal-backdrop temple-backdrop" data-testid="pause-overlay">
          <div className="modal-card temple-panel confirm-modal-card">
            <div className="temple-corner tl" />
            <div className="temple-corner tr" />
            <div className="temple-corner bl" />
            <div className="temple-corner br" />
            <div className="confirm-icon">⏸️</div>
            <h2 className="modal-title" style={{ textAlign: 'center' }}>
              {t.pausedTitle}
            </h2>
            <p className="confirm-desc">
              {pausedByName ? `${pausedByName} · ` : ''}
              {t.pausedSub}
            </p>
            {isOnlineHost && (
              <button
                type="button"
                className="pp-btn pp-btn-gold"
                onClick={() => {
                  setIsPaused(false);
                  partyAudio.playSfx('pause');
                  partyRealtime.emitPauseToggle(false, pausedByName || 'Host');
                }}
                data-testid="resume-pause-btn"
              >
                ▶ {t.resumeBtn}
              </button>
            )}
          </div>
        </div>
      )}

      {/* RETURN TO LOBBY CONFIRM MODAL */}
      {showConfirmExit && (
        <ConfirmModal
          locale={locale}
          title={!isOnline && gameState.phase !== 'game_over' ? t.confirmSaveExitTitle : undefined}
          description={
            !isOnline && gameState.phase !== 'game_over' ? t.confirmSaveExitDesc : undefined
          }
          confirmLabel={
            !isOnline && gameState.phase !== 'game_over' ? t.confirmSaveExitYes : undefined
          }
          onConfirm={handleBackToLobby}
          onCancel={() => setShowConfirmExit(false)}
        />
      )}

      {saveToast && (
        <div className="save-progress-toast" role="status" data-testid="save-toast">
          💾 {saveToast}
        </div>
      )}

      {/* MOBILE GEAR SETTINGS MODAL */}
      {showMobileSettings && (
        <MobileSettingsModal
          locale={locale}
          speed={speed}
          quality={graphicsQuality}
          muted={muted}
          fxMuted={fxMuted}
          voiceMuted={voiceMuted}
          canSaveSolo={!isOnline && gameState.phase !== 'game_over'}
          onToggleSpeed={() => handleSetSpeed(speed === 1 ? 2 : 1)}
          onCycleQuality={() =>
            setGraphicsQuality((q) =>
              q === 'balanced' ? 'ultra' : q === 'ultra' ? 'fast' : 'balanced',
            )
          }
          onRecenter={handleRecenterCamera}
          onToggleBgm={handleToggleMute}
          onToggleFx={handleToggleFxMute}
          onToggleVoice={handleToggleVoiceMute}
          onSaveSolo={handleManualSaveSolo}
          onOpenRules={() => setShowRules(true)}
          onRequestLobby={() => setShowConfirmExit(true)}
          onClose={() => setShowMobileSettings(false)}
        />
      )}

      {/* IN-GAME PLAYER PROFILE & MATCH HISTORY INSPECTOR */}
      {inspectedProfile && (
        <ProfileHistoryModal
          locale={locale}
          profile={inspectedProfile}
          isSelf={inspectedProfile.name === buildSelfProfile().name && !inspectedProfile.isAi}
          onUpdateNickname={
            inspectedProfile.name === buildSelfProfile().name && !inspectedProfile.isAi
              ? handleChangePlayerName
              : undefined
          }
          onClose={() => setInspectedProfile(null)}
        />
      )}

      {/* SHOP MODAL */}
      {gameState.phase === 'choose_shop' && (
        <ShopModal
          state={gameState}
          humanPlayerId={myPlayerId}
          locale={locale}
          onBuy={(cardId) =>
            dispatchGameAction({ type: 'shop_buy', cardId }, myPlayerId)
          }
          onClose={() =>
            dispatchGameAction({ type: 'shop_close' }, myPlayerId)
          }
        />
      )}

      {/* COMBAT MODAL */}
      {gameState.phase === 'combat' && gameState.activeCombat && (
        <CombatModal
          state={gameState}
          humanPlayerId={myPlayerId}
          isOnline={isOnline}
          locale={locale}
          onDispatch={(act) =>
            dispatchGameAction(act, isOnline ? myPlayerId : undefined)
          }
        />
      )}

      {/* VICTORY PODIUM MODAL */}
      {gameState.phase === 'game_over' && (
        <VictoryModal
          state={gameState}
          locale={locale}
          humanPlayerId={myPlayerId}
          canPlayAgain={!isOnline || isOnlineHost}
          onPlayAgain={isOnline ? handleMpStartMatch : startSoloMatch}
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
