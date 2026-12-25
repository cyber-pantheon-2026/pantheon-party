import { io, type Socket } from 'socket.io-client';
import type {
  CharacterId,
  ClientAction,
  CutInEvent,
  GameState,
  MatchSettings,
  SkinId,
} from '../../shared/types';
import type { MatchRecord } from '../systems/saveManager';

export const DEFAULT_REALTIME_URL =
  'https://cyber-pantheon-realtime.e87870823.workers.dev';

export function resolveRealtimeUrl(): string {
  if (typeof window !== 'undefined') {
    const override = new URLSearchParams(window.location.search).get('realtimeUrl');
    if (
      override &&
      (override.startsWith('http://127.0.0.1') || override.startsWith('http://localhost'))
    ) {
      return override.replace(/\/+$/, '');
    }
  }
  return DEFAULT_REALTIME_URL;
}

export const REALTIME_URL = resolveRealtimeUrl();
const PARTY_NAMESPACE = '/party';
const ACK_TIMEOUT_MS = 8500;
const PING_INTERVAL_MS = 5000;

const VALID_CHARACTER_IDS: CharacterId[] = [
  'gemini',
  'chatgpt',
  'claude',
  'grok',
  'deepseek',
];

export type RealtimeConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting';

export interface RealtimeSeat {
  seatIndex: number;
  socketId: string | null;
  name: string;
  characterId: CharacterId;
  ready: boolean;
  isBot: boolean;
  connected: boolean;
}

export interface RealtimeRoom {
  code: string;
  isPublic: boolean;
  status: string;
  hostId: string | null;
  maxSeats: number;
  seed?: number;
  turnIndex?: number;
  seats: RealtimeSeat[];
  humanCount: number;
}

export interface RoomActionAck {
  ok: boolean;
  room?: RealtimeRoom;
  seatIndex?: number;
  created?: boolean;
  seed?: number;
  isPublic?: boolean;
  matched?: boolean;
  searching?: boolean;
  queuedAt?: number;
  kickedSocketId?: string;
  kickedSeatIndex?: number;
  removed?: boolean;
  error?: string;
}

export interface RelayEnvelope<T = unknown> {
  from?: string;
  seatIndex?: number;
  turnIndex?: number;
  payload?: T;
  ts?: number;
}

export interface StateSyncPayload {
  version: 1;
  state: GameState;
  activeBannerCutIn?: CutInEvent | null;
  ts: number;
}

export interface ActionIntentPayload {
  kind: 'action_intent';
  action: ClientAction;
  actorId?: string;
}

export interface ChatMessagePayload {
  kind: 'chat';
  id: string;
  senderName: string;
  senderCharId: CharacterId;
  text: string;
  ts: number;
}

export interface PauseTogglePayload {
  kind: 'pause_toggle';
  paused: boolean;
  byName: string;
  ts: number;
}

export interface ProfileSharePayload {
  kind: 'profile_share';
  playerId: string;
  name: string;
  characterId: CharacterId;
  skinId: SkinId;
  matchesPlayed: number;
  wins: number;
  totalCoinsEarned: number;
  totalDuelsWon: number;
  recentMatches: MatchRecord[];
}

export interface RoomSettingsPayload {
  kind: 'room_settings';
  settings: MatchSettings;
}

export interface PartyRealtimeListeners {
  onConnectionChange?: (state: RealtimeConnectionState, socketId: string | null) => void;
  onPingUpdate?: (pingMs: number | null) => void;
  onRoomState?: (room: RealtimeRoom) => void;
  onHostChanged?: (hostId: string) => void;
  onKicked?: (data: { code?: string; reason?: string }) => void;
  onMatchFound?: (data: { room: RealtimeRoom; seatIndex?: number; created?: boolean }) => void;
  onGameStarted?: (data: { room: RealtimeRoom; seed: number }) => void;
  onStateSync?: (payload: StateSyncPayload, envelope: RelayEnvelope<StateSyncPayload>) => void;
  onRemoteAction?: (
    payload: ActionIntentPayload,
    envelope: RelayEnvelope<ActionIntentPayload>,
  ) => void;
  onRequestSync?: (envelope: RelayEnvelope) => void;
  onChatMessage?: (payload: ChatMessagePayload) => void;
  onPauseToggle?: (payload: PauseTogglePayload) => void;
  onProfileShare?: (payload: ProfileSharePayload) => void;
  onRoomSettings?: (payload: RoomSettingsPayload) => void;
  onError?: (message: string) => void;
}

export function sanitizeCharacterId(raw: unknown, fallback: CharacterId = 'gemini'): CharacterId {
  if (typeof raw === 'string' && VALID_CHARACTER_IDS.includes(raw as CharacterId)) {
    return raw as CharacterId;
  }
  return fallback;
}

export function normalizeRealtimeRoom(raw: unknown): RealtimeRoom | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const code = typeof obj.code === 'string' ? obj.code.toUpperCase() : '';
  if (!code) return null;

  const maxSeats =
    typeof obj.maxSeats === 'number' && obj.maxSeats > 0 ? Math.min(4, obj.maxSeats) : 4;
  const rawSeats = Array.isArray(obj.seats) ? obj.seats : [];

  const seatMap = new Map<number, RealtimeSeat>();
  rawSeats.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const s = item as Record<string, unknown>;
    const seatIndex =
      typeof s.seatIndex === 'number' && s.seatIndex >= 0 && s.seatIndex < 4
        ? s.seatIndex
        : idx;
    const socketId = typeof s.socketId === 'string' && s.socketId ? s.socketId : null;
    const isBot = Boolean(s.isBot) || !socketId;
    const connected = isBot ? false : s.connected !== false;
    seatMap.set(seatIndex, {
      seatIndex,
      socketId,
      name: typeof s.name === 'string' ? s.name : '',
      characterId: sanitizeCharacterId(
        s.characterId,
        VALID_CHARACTER_IDS[seatIndex % VALID_CHARACTER_IDS.length],
      ),
      ready: Boolean(s.ready),
      isBot,
      connected,
    });
  });

  const seats: RealtimeSeat[] = [];
  for (let i = 0; i < maxSeats; i++) {
    seats.push(
      seatMap.get(i) ?? {
        seatIndex: i,
        socketId: null,
        name: '',
        characterId: VALID_CHARACTER_IDS[i % VALID_CHARACTER_IDS.length],
        ready: false,
        isBot: true,
        connected: false,
      },
    );
  }

  const computedHumans = seats.filter((s) => !s.isBot && s.connected && Boolean(s.socketId)).length;
  const humanCount =
    typeof obj.humanCount === 'number' && Number.isFinite(obj.humanCount)
      ? obj.humanCount
      : computedHumans;

  return {
    code,
    isPublic: obj.isPublic !== false,
    status: typeof obj.status === 'string' ? obj.status : 'lobby',
    hostId: typeof obj.hostId === 'string' ? obj.hostId : null,
    maxSeats,
    seed: typeof obj.seed === 'number' ? obj.seed : undefined,
    turnIndex: typeof obj.turnIndex === 'number' ? obj.turnIndex : undefined,
    seats,
    humanCount,
  };
}

function unwrapRelay<T>(raw: unknown): { payload: T | undefined; envelope: RelayEnvelope<T> } {
  if (!raw || typeof raw !== 'object') {
    return { payload: undefined, envelope: {} };
  }
  const obj = raw as Record<string, unknown>;
  if ('payload' in obj) {
    return {
      payload: obj.payload as T,
      envelope: obj as RelayEnvelope<T>,
    };
  }
  return {
    payload: raw as T,
    envelope: { payload: raw as T },
  };
}

export class PartyRealtimeClient {
  private socket: Socket | null = null;
  private listeners: PartyRealtimeListeners = {};
  private connState: RealtimeConnectionState = 'disconnected';
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private currentRoomCode: string | null = null;
  private lastPingMs: number | null = null;

  public setListeners(listeners: PartyRealtimeListeners): void {
    this.listeners = listeners;
  }

  public getSocketId(): string | null {
    return this.socket?.id ?? null;
  }

  public getConnectionState(): RealtimeConnectionState {
    return this.connState;
  }

  public getPingMs(): number | null {
    return this.lastPingMs;
  }

  public connect(): Socket {
    if (this.socket) {
      if (!this.socket.connected && !this.socket.active) {
        this.updateConnState('connecting');
        this.socket.connect();
      }
      this.startPingLoop();
      return this.socket;
    }

    this.updateConnState('connecting');
    const realtimeBaseUrl = resolveRealtimeUrl();
    const socket = io(`${realtimeBaseUrl}${PARTY_NAMESPACE}`, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 10,
      reconnectionDelay: 1000,
      timeout: 10000,
    });
    this.socket = socket;

    socket.on('connect', () => {
      this.updateConnState('connected');
      void this.measurePingNow();
    });

    socket.on('disconnect', () => {
      this.updateConnState(socket.active ? 'reconnecting' : 'disconnected');
    });

    socket.on('connect_error', (err: Error) => {
      this.updateConnState('disconnected');
      this.listeners.onError?.(err?.message || 'connect_error');
    });

    socket.io.on('reconnect_attempt', () => {
      this.updateConnState('reconnecting');
    });

    socket.io.on('reconnect', () => {
      this.updateConnState('connected');
      void this.measurePingNow();
    });

    socket.on('room_state', (raw: unknown) => {
      const room = normalizeRealtimeRoom(raw);
      if (!room) return;
      this.currentRoomCode = room.code;
      this.listeners.onRoomState?.(room);
    });

    socket.on('host_changed', (raw: unknown) => {
      const obj = raw as { hostId?: string } | null;
      if (obj?.hostId) {
        this.listeners.onHostChanged?.(obj.hostId);
      }
    });

    socket.on('kicked', (raw: unknown) => {
      this.currentRoomCode = null;
      const obj = (raw && typeof raw === 'object' ? raw : {}) as {
        code?: string;
        reason?: string;
      };
      this.listeners.onKicked?.({
        code: typeof obj.code === 'string' ? obj.code : undefined,
        reason: typeof obj.reason === 'string' ? obj.reason : undefined,
      });
    });

    socket.on('match_found', (raw: unknown) => {
      if (!raw || typeof raw !== 'object') return;
      const obj = raw as { room?: unknown; seatIndex?: number; created?: boolean };
      const room = normalizeRealtimeRoom(obj.room);
      if (!room) return;
      this.currentRoomCode = room.code;
      this.listeners.onMatchFound?.({
        room,
        seatIndex: typeof obj.seatIndex === 'number' ? obj.seatIndex : undefined,
        created: Boolean(obj.created),
      });
    });

    socket.on('game_started', (raw: unknown) => {
      if (!raw || typeof raw !== 'object') return;
      const obj = raw as { room?: unknown; seed?: number };
      const room = normalizeRealtimeRoom(obj.room);
      if (!room) return;
      this.currentRoomCode = room.code;
      const seed =
        typeof obj.seed === 'number' && Number.isFinite(obj.seed)
          ? obj.seed
          : room.seed ?? (Date.now() & 0x7fffffff);
      this.listeners.onGameStarted?.({ room, seed });
    });

    socket.on('party:state_sync', (raw: unknown) => {
      const { payload, envelope } = unwrapRelay<StateSyncPayload>(raw);
      if (payload && payload.state && Array.isArray(payload.state.players)) {
        this.listeners.onStateSync?.(payload, envelope);
      }
    });

    const handleGameplayRelay = (raw: unknown) => {
      const { payload, envelope } = unwrapRelay<Record<string, unknown>>(raw);
      if (!payload || typeof payload !== 'object') return;
      if (payload.kind === 'ping') return;
      if (payload.kind === 'request_sync') {
        this.listeners.onRequestSync?.(envelope);
        return;
      }
      if (payload.kind === 'chat' && typeof payload.text === 'string') {
        this.listeners.onChatMessage?.(payload as unknown as ChatMessagePayload);
        return;
      }
      if (payload.kind === 'pause_toggle' && typeof payload.paused === 'boolean') {
        this.listeners.onPauseToggle?.(payload as unknown as PauseTogglePayload);
        return;
      }
      if (payload.kind === 'profile_share' && typeof payload.playerId === 'string') {
        this.listeners.onProfileShare?.(payload as unknown as ProfileSharePayload);
        return;
      }
      if (payload.kind === 'room_settings' && payload.settings && typeof payload.settings === 'object') {
        this.listeners.onRoomSettings?.(payload as unknown as RoomSettingsPayload);
        return;
      }
      if (payload.kind === 'action_intent' && payload.action && typeof payload.action === 'object') {
        this.listeners.onRemoteAction?.(
          payload as unknown as ActionIntentPayload,
          envelope as unknown as RelayEnvelope<ActionIntentPayload>,
        );
      }
    };

    socket.on('party:roll_dice', handleGameplayRelay);
    socket.on('party:use_card', handleGameplayRelay);
    socket.on('party:roulette', handleGameplayRelay);
    socket.on('party:event', handleGameplayRelay);
    socket.on('party:turn_end', handleGameplayRelay);

    this.startPingLoop();
    return socket;
  }

  public async ensureConnected(): Promise<Socket> {
    const socket = this.connect();
    if (socket.connected) return socket;

    return new Promise<Socket>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        cleanup();
        reject(new Error('connect_timeout'));
      }, 10000);

      const onConnect = () => {
        cleanup();
        resolve(socket);
      };
      const onError = (err: Error) => {
        cleanup();
        reject(err || new Error('connect_error'));
      };
      const cleanup = () => {
        window.clearTimeout(timer);
        socket.off('connect', onConnect);
        socket.off('connect_error', onError);
      };

      socket.once('connect', onConnect);
      socket.once('connect_error', onError);
    });
  }

  public disconnect(): void {
    this.stopPingLoop();
    this.currentRoomCode = null;
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }
    this.updateConnState('disconnected');
  }

  private emitWithAck<T extends RoomActionAck>(
    event: string,
    payload: Record<string, unknown>,
  ): Promise<T> {
    return this.ensureConnected().then(
      (socket) =>
        new Promise<T>((resolve, reject) => {
          let settled = false;
          const timer = window.setTimeout(() => {
            if (settled) return;
            settled = true;
            reject(new Error('ack_timeout'));
          }, ACK_TIMEOUT_MS);

          socket.emit(event, payload, (res: unknown) => {
            if (settled) return;
            settled = true;
            window.clearTimeout(timer);
            const ack = (res && typeof res === 'object' ? res : { ok: false }) as T;
            if (ack.room) {
              const normalized = normalizeRealtimeRoom(ack.room);
              if (normalized) {
                ack.room = normalized;
                this.currentRoomCode = normalized.code;
              }
            }
            resolve(ack);
          });
        }),
    );
  }

  public async createRoom(params: {
    playerName: string;
    characterId: CharacterId;
    isPublic?: boolean;
    boardId?: string;
    maxTurns?: number;
  }): Promise<RoomActionAck> {
    return this.emitWithAck<RoomActionAck>('create_room', {
      playerName: params.playerName,
      characterId: params.characterId,
      isPublic: params.isPublic ?? true,
      boardId: params.boardId ?? 'starlight-campus',
      maxTurns: params.maxTurns ?? 10,
    });
  }

  public async joinRoom(params: {
    code: string;
    playerName: string;
    characterId: CharacterId;
  }): Promise<RoomActionAck> {
    return this.emitWithAck<RoomActionAck>('join_room', {
      code: params.code.trim().toUpperCase(),
      playerName: params.playerName,
      characterId: params.characterId,
    });
  }

  public async quickMatch(params: {
    playerName: string;
    characterId: CharacterId;
    createIfEmpty?: boolean;
    boardId?: string;
    maxTurns?: number;
  }): Promise<RoomActionAck> {
    return this.emitWithAck<RoomActionAck>('quick_match', {
      playerName: params.playerName,
      characterId: params.characterId,
      createIfEmpty: params.createIfEmpty ?? false,
      boardId: params.boardId ?? 'starlight-campus',
      maxTurns: params.maxTurns ?? 10,
    });
  }

  public async cancelQuickMatch(): Promise<RoomActionAck> {
    if (!this.socket || !this.socket.connected) {
      return { ok: true, removed: false };
    }
    return new Promise<RoomActionAck>((resolve) => {
      let settled = false;
      const timer = window.setTimeout(() => {
        if (settled) return;
        settled = true;
        resolve({ ok: true, removed: false });
      }, 2500);

      this.socket?.emit('cancel_quick_match', {}, (res: unknown) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        const ack = (res && typeof res === 'object' ? res : { ok: true }) as RoomActionAck;
        resolve(ack);
      });
    });
  }

  public async setVisibility(isPublic: boolean): Promise<RoomActionAck> {
    return this.emitWithAck<RoomActionAck>('set_visibility', { isPublic });
  }

  public async kickPlayer(params: {
    targetSocketId?: string | null;
    seatIndex: number;
  }): Promise<RoomActionAck> {
    const payload: Record<string, unknown> = { seatIndex: params.seatIndex };
    if (params.targetSocketId) {
      payload.targetSocketId = params.targetSocketId;
    }
    return this.emitWithAck<RoomActionAck>('kick_player', payload);
  }

  public async selectCharacter(characterId: CharacterId, ready?: boolean): Promise<RoomActionAck> {
    const payload: Record<string, unknown> = { characterId };
    if (typeof ready === 'boolean') payload.ready = ready;
    return this.emitWithAck<RoomActionAck>('select_character', payload);
  }

  public async setReady(ready: boolean): Promise<RoomActionAck> {
    return this.emitWithAck<RoomActionAck>('set_ready', { ready });
  }

  public async startGame(seed?: number): Promise<RoomActionAck> {
    return this.emitWithAck<RoomActionAck>('start_game', {
      seed: seed ?? (Date.now() & 0x7fffffff),
    });
  }

  public async leaveRoom(): Promise<void> {
    this.currentRoomCode = null;
    if (!this.socket || !this.socket.connected) return;
    try {
      await new Promise<void>((resolve) => {
        const timer = window.setTimeout(resolve, 1500);
        this.socket?.emit('leave_room', {}, () => {
          window.clearTimeout(timer);
          resolve();
        });
      });
    } catch {
      // Ignore leave errors on teardown
    }
  }

  public broadcastStateSync(state: GameState, activeBannerCutIn?: CutInEvent | null): void {
    if (!this.socket || !this.socket.connected || !this.currentRoomCode) return;
    const payload: StateSyncPayload = {
      version: 1,
      state,
      activeBannerCutIn: activeBannerCutIn ?? null,
      ts: Date.now(),
    };
    this.socket.emit('party:state_sync', payload);
  }

  public emitActionIntent(action: ClientAction, actorId: string): void {
    if (!this.socket || !this.socket.connected || !this.currentRoomCode) return;
    const payload: ActionIntentPayload = {
      kind: 'action_intent',
      action,
      actorId,
    };

    let channel = 'party:use_card';
    if (action.type === 'roll_move' || action.type === 'roll_recovery') {
      channel = 'party:roll_dice';
    } else if (action.type === 'spin_roulette' || action.type === 'acknowledge_roulette') {
      channel = 'party:roulette';
    }
    this.socket.emit(channel, payload);
  }

  public requestStateSync(): void {
    if (!this.socket || !this.socket.connected || !this.currentRoomCode) return;
    this.socket.emit('party:event', { kind: 'request_sync', ts: Date.now() });
  }

  public emitChat(msg: Omit<ChatMessagePayload, 'kind'>): void {
    if (!this.socket || !this.socket.connected || !this.currentRoomCode) return;
    this.socket.emit('party:event', { kind: 'chat', ...msg });
  }

  public emitPauseToggle(paused: boolean, byName: string): void {
    if (!this.socket || !this.socket.connected || !this.currentRoomCode) return;
    this.socket.emit('party:event', {
      kind: 'pause_toggle',
      paused,
      byName,
      ts: Date.now(),
    });
  }

  public emitProfileShare(profile: Omit<ProfileSharePayload, 'kind'>): void {
    if (!this.socket || !this.socket.connected || !this.currentRoomCode) return;
    this.socket.emit('party:event', { kind: 'profile_share', ...profile });
  }

  public emitRoomSettings(settings: MatchSettings): void {
    if (!this.socket || !this.socket.connected || !this.currentRoomCode) return;
    this.socket.emit('party:event', { kind: 'room_settings', settings });
  }

  public async measurePingNow(): Promise<number | null> {
    // Prefer lightweight Socket.IO ack round-trip while inside a room
    if (this.socket && this.socket.connected && this.currentRoomCode) {
      const start = performance.now();
      return new Promise<number | null>((resolve) => {
        let settled = false;
        const timer = window.setTimeout(() => {
          if (settled) return;
          settled = true;
          resolve(this.lastPingMs);
        }, 4000);

        this.socket?.emit('party:event', { kind: 'ping', ts: Date.now() }, () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          const ms = Math.max(1, Math.round(performance.now() - start));
          this.lastPingMs = ms;
          this.listeners.onPingUpdate?.(ms);
          resolve(ms);
        });
      });
    }

    // Fallback: measure HTTP health RTT
    try {
      const start = performance.now();
      const res = await fetch(`${resolveRealtimeUrl()}/health`, {
        method: 'GET',
        cache: 'no-store',
      });
      if (!res.ok) return null;
      const ms = Math.max(1, Math.round(performance.now() - start));
      this.lastPingMs = ms;
      this.listeners.onPingUpdate?.(ms);
      return ms;
    } catch {
      return null;
    }
  }

  private startPingLoop(): void {
    if (this.pingTimer !== null) return;
    void this.measurePingNow();
    this.pingTimer = setInterval(() => {
      void this.measurePingNow();
    }, PING_INTERVAL_MS);
  }

  private stopPingLoop(): void {
    if (this.pingTimer !== null) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private updateConnState(next: RealtimeConnectionState): void {
    this.connState = next;
    this.listeners.onConnectionChange?.(next, this.socket?.id ?? null);
  }
}

export const partyRealtime = new PartyRealtimeClient();
