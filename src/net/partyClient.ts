import type {
  CharacterId,
  ClientAction,
  ClientWireMessage,
  GameState,
  RoomLobbyState,
  ServerWireMessage,
} from '../../shared/types.ts';

export type PartyClientStatus =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'closed';

export interface CreatePartyRoomResult {
  roomCode: string;
  wsPath: string;
  wsUrl: string;
}

export interface PartyClientEvents {
  onStatusChange?: (status: PartyClientStatus) => void;
  onWelcome?: (payload: { playerId: string; roomCode: string }) => void;
  onLobbyState?: (lobby: RoomLobbyState) => void;
  onGameState?: (state: GameState) => void;
  onError?: (message: string) => void;
  onPong?: (serverTs: number, rttMs: number) => void;
}

export interface PartyRoomClientOptions {
  roomCode: string;
  name: string;
  characterId: CharacterId;
  playerId?: string;
  baseUrl?: string;
  events?: PartyClientEvents;
  heartbeatIntervalMs?: number;
  maxReconnectAttempts?: number;
}

interface ViteMetaEnv {
  VITE_PARTY_WS_URL?: string;
}

const DEFAULT_HEARTBEAT_MS = 25_000;
const DEFAULT_MAX_RECONNECT_ATTEMPTS = 8;
const BASE_RECONNECT_DELAY_MS = 1_000;
const MAX_RECONNECT_DELAY_MS = 15_000;

function readConfiguredBaseUrl(): string | null {
  const meta = import.meta as ImportMeta & { env?: ViteMetaEnv };
  const raw = meta.env?.VITE_PARTY_WS_URL?.trim();
  if (!raw) return null;
  return raw.replace(/\/+$/, '');
}

function toHttpBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (trimmed.startsWith('wss://')) return `https://${trimmed.slice(6)}`;
  if (trimmed.startsWith('ws://')) return `http://${trimmed.slice(5)}`;
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

function toWsBaseUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/\/+$/, '');
  if (trimmed.startsWith('https://')) return `wss://${trimmed.slice(8)}`;
  if (trimmed.startsWith('http://')) return `ws://${trimmed.slice(7)}`;
  if (trimmed.startsWith('wss://') || trimmed.startsWith('ws://')) {
    return trimmed;
  }
  return `wss://${trimmed}`;
}

/**
 * Returns the configured Cloudflare Worker base URL from `VITE_PARTY_WS_URL`, or null.
 */
export function getPartyServerUrl(): string | null {
  return readConfiguredBaseUrl();
}

/**
 * True when `VITE_PARTY_WS_URL` is configured for live multiplayer rooms.
 */
export function isMultiplayerConfigured(): boolean {
  return Boolean(readConfiguredBaseUrl());
}

/**
 * Calls `POST /api/rooms` on the Cloudflare Worker to allocate a fresh 5-char room code.
 */
export async function createPartyRoom(
  baseUrl?: string,
): Promise<CreatePartyRoomResult> {
  const configured = baseUrl?.trim() || readConfiguredBaseUrl();
  if (!configured) {
    throw new Error('Multiplayer server URL (VITE_PARTY_WS_URL) is not configured.');
  }

  const httpBase = toHttpBaseUrl(configured);
  const wsBase = toWsBaseUrl(configured);

  const response = await fetch(`${httpBase}/api/rooms`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });

  if (!response.ok) {
    let detail = response.statusText;
    try {
      const errBody = (await response.json()) as { error?: string };
      if (errBody.error) detail = errBody.error;
    } catch {
      // Use statusText fallback
    }
    throw new Error(`Failed to create room (${response.status}): ${detail}`);
  }

  const data = (await response.json()) as { roomCode: string; wsPath: string };
  const roomCode = data.roomCode.toUpperCase();
  const wsPath = data.wsPath || `/ws/room/${roomCode}`;

  return {
    roomCode,
    wsPath,
    wsUrl: `${wsBase}${wsPath}`,
  };
}

/**
 * Typed browser WebSocket client for 《Pantheon Party》 Durable Object rooms,
 * with automatic exponential-backoff reconnection and heartbeat keepalive pings.
 */
export class PartyRoomClient {
  private readonly roomCode: string;
  private readonly name: string;
  private characterId: CharacterId;
  private playerId?: string;
  private readonly baseUrl: string;
  private readonly events: PartyClientEvents;
  private readonly heartbeatIntervalMs: number;
  private readonly maxReconnectAttempts: number;

  private ws: WebSocket | null = null;
  private status: PartyClientStatus = 'idle';
  private manualClose = false;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private lastPingSentAt = 0;

  constructor(options: PartyRoomClientOptions) {
    const resolvedBase = options.baseUrl?.trim() || readConfiguredBaseUrl();
    if (!resolvedBase) {
      throw new Error('Multiplayer server URL (VITE_PARTY_WS_URL) is not configured.');
    }

    this.roomCode = options.roomCode.trim().toUpperCase();
    this.name = options.name;
    this.characterId = options.characterId;
    this.playerId = options.playerId;
    this.baseUrl = toWsBaseUrl(resolvedBase);
    this.events = options.events ?? {};
    this.heartbeatIntervalMs = options.heartbeatIntervalMs ?? DEFAULT_HEARTBEAT_MS;
    this.maxReconnectAttempts =
      options.maxReconnectAttempts ?? DEFAULT_MAX_RECONNECT_ATTEMPTS;
  }

  public getStatus(): PartyClientStatus {
    return this.status;
  }

  public getPlayerId(): string | undefined {
    return this.playerId;
  }

  public getRoomCode(): string {
    return this.roomCode;
  }

  public connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.manualClose = false;
    this.clearReconnectTimer();
    this.openSocket();
  }

  public disconnect(): void {
    this.manualClose = true;
    this.clearReconnectTimer();
    this.stopHeartbeat();
    if (this.ws) {
      try {
        this.ws.close(1000, 'Client disconnected');
      } catch {
        // Ignore already-closed socket
      }
      this.ws = null;
    }
    this.setStatus('closed');
  }

  public selectCharacter(characterId: CharacterId): void {
    this.characterId = characterId;
    this.send({ type: 'select_character', characterId });
  }

  public toggleReady(): void {
    this.send({ type: 'toggle_ready' });
  }

  public startGame(): void {
    this.send({ type: 'start_game' });
  }

  public sendAction(action: ClientAction): void {
    this.send({ type: 'action', action });
  }

  public sendPing(): void {
    this.lastPingSentAt = Date.now();
    this.send({ type: 'ping' });
  }

  private openSocket(): void {
    const url = `${this.baseUrl}/ws/room/${encodeURIComponent(this.roomCode)}`;
    this.setStatus(this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting');

    const socket = new WebSocket(url);
    this.ws = socket;

    socket.addEventListener('open', () => {
      if (this.ws !== socket) return;
      this.reconnectAttempts = 0;
      this.setStatus('connected');

      // Immediately announce join (or reconnect using stored playerId).
      this.send({
        type: 'join',
        name: this.name,
        characterId: this.characterId,
        ...(this.playerId ? { playerId: this.playerId } : {}),
      });
      this.startHeartbeat();
    });

    socket.addEventListener('message', (event) => {
      if (this.ws !== socket) return;
      if (typeof event.data !== 'string') return;

      let msg: ServerWireMessage;
      try {
        msg = JSON.parse(event.data) as ServerWireMessage;
      } catch {
        this.events.onError?.('Received malformed message from room server.');
        return;
      }

      this.handleServerMessage(msg);
    });

    socket.addEventListener('close', () => {
      if (this.ws !== socket) return;
      this.ws = null;
      this.stopHeartbeat();

      if (this.manualClose) {
        this.setStatus('closed');
        return;
      }
      this.scheduleReconnect();
    });

    socket.addEventListener('error', () => {
      if (this.ws !== socket) return;
      this.events.onError?.('WebSocket connection error.');
    });
  }

  private handleServerMessage(msg: ServerWireMessage): void {
    switch (msg.type) {
      case 'welcome': {
        this.playerId = msg.playerId;
        this.events.onWelcome?.({ playerId: msg.playerId, roomCode: msg.roomCode });
        return;
      }
      case 'lobby_state': {
        this.events.onLobbyState?.(msg.lobby);
        return;
      }
      case 'game_state': {
        this.events.onGameState?.(msg.state);
        return;
      }
      case 'error': {
        this.events.onError?.(msg.message);
        return;
      }
      case 'pong': {
        const rttMs = this.lastPingSentAt > 0 ? Math.max(0, Date.now() - this.lastPingSentAt) : 0;
        this.events.onPong?.(msg.ts, rttMs);
        return;
      }
    }
  }

  private send(msg: ClientWireMessage): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      this.events.onError?.('Cannot send message while disconnected from room.');
      return;
    }
    this.ws.send(JSON.stringify(msg));
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.sendPing();
      }
    }, this.heartbeatIntervalMs);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer !== null) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.setStatus('closed');
      this.events.onError?.('Unable to reconnect to room after multiple attempts.');
      return;
    }

    this.reconnectAttempts += 1;
    const expDelay = Math.min(
      MAX_RECONNECT_DELAY_MS,
      BASE_RECONNECT_DELAY_MS * 2 ** (this.reconnectAttempts - 1),
    );
    const jitter = Math.floor(Math.random() * 250);

    this.setStatus('reconnecting');
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      if (!this.manualClose) {
        this.openSocket();
      }
    }, expDelay + jitter);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private setStatus(next: PartyClientStatus): void {
    if (this.status === next) return;
    this.status = next;
    this.events.onStatusChange?.(next);
  }
}
