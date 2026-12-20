import {
  CHARACTER_LIST,
  applyAction,
  computeAiAction,
  createInitialGameState,
  getActorPlayerIdForPhase,
} from '../../shared/index.ts';
import type {
  CharacterId,
  ClientWireMessage,
  GameState,
  RoomLobbyState,
  RoomSeatInfo,
  ServerWireMessage,
} from '../../shared/index.ts';

export const MAX_ROOM_SEATS = 4;
export const MOVE_STEP_DELAY_MS = 220;
export const AI_STEP_DELAY_MS = 650;

const SNAPSHOT_STORAGE_KEY = 'room_snapshot';

export interface PartyRoomSnapshot {
  roomCode: string;
  hostPlayerId: string;
  started: boolean;
  seats: RoomSeatInfo[];
  gameState: GameState | null;
}

export interface PartyRoomSink {
  sendToConnection(connId: string, msg: ServerWireMessage): void;
  broadcast(msg: ServerWireMessage): void;
  scheduleAlarm(delayMs: number): void;
  persistSnapshot(snapshot: PartyRoomSnapshot): void | Promise<void>;
}

export interface PartyRoomControllerOptions {
  seedGenerator?: () => number;
  idGenerator?: (seatIndex: number) => string;
  now?: () => number;
}

interface SocketAttachment {
  connId: string;
  playerId: string | null;
}

function isValidCharacterId(id: string): id is CharacterId {
  return CHARACTER_LIST.some((c) => c.id === id);
}

function sanitizePlayerName(raw: string | undefined, fallbackIndex: number): string {
  const cleaned = (raw ?? '').trim().replace(/\s+/g, ' ').slice(0, 24);
  return cleaned.length > 0 ? cleaned : `Player ${fallbackIndex + 1}`;
}

function defaultSeedGenerator(): number {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return (buf[0] ?? 1) >>> 0 || 1;
  }
  return (Date.now() ^ 0x9e3779b9) >>> 0 || 1;
}

function defaultIdGenerator(seatIndex: number): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `p${seatIndex}_${crypto.randomUUID().replace(/-/g, '').slice(0, 8)}`;
  }
  return `p${seatIndex}_${Date.now().toString(36)}`;
}

/**
 * Pure, runtime-agnostic authoritative room controller for 《Pantheon Party》.
 * Wrapped by the Cloudflare Durable Object (`PartyRoom`) in production and tested
 * directly in Vitest without needing a Cloudflare runtime.
 */
export class PartyRoomController {
  private roomCode: string;
  private hostPlayerId: string;
  private started: boolean;
  private seats: RoomSeatInfo[];
  private gameState: GameState | null;

  private readonly sink: PartyRoomSink;
  private readonly seedGenerator: () => number;
  private readonly idGenerator: (seatIndex: number) => string;
  private readonly now: () => number;

  private readonly connToPlayer = new Map<string, string>();
  private readonly playerToConn = new Map<string, string>();

  constructor(
    roomCode: string,
    sink: PartyRoomSink,
    snapshot?: PartyRoomSnapshot | null,
    options?: PartyRoomControllerOptions,
  ) {
    this.sink = sink;
    this.seedGenerator = options?.seedGenerator ?? defaultSeedGenerator;
    this.idGenerator = options?.idGenerator ?? defaultIdGenerator;
    this.now = options?.now ?? (() => Date.now());

    if (snapshot) {
      this.roomCode = snapshot.roomCode || roomCode.toUpperCase();
      this.hostPlayerId = snapshot.hostPlayerId;
      this.started = snapshot.started;
      this.seats = snapshot.seats.map((seat) => ({ ...seat }));
      this.gameState = snapshot.gameState ? structuredClone(snapshot.gameState) : null;
    } else {
      this.roomCode = roomCode.toUpperCase();
      this.hostPlayerId = '';
      this.started = false;
      this.seats = [];
      this.gameState = null;
    }
  }

  public setRoomCodeIfEmpty(roomCode: string): void {
    const normalized = roomCode.trim().toUpperCase();
    if (!this.roomCode && normalized) {
      this.roomCode = normalized;
    }
  }

  public restoreConnectionBinding(connId: string, playerId: string | null): void {
    if (!playerId) return;
    const prevConn = this.playerToConn.get(playerId);
    if (prevConn && prevConn !== connId) {
      this.connToPlayer.delete(prevConn);
    }
    this.connToPlayer.set(connId, playerId);
    this.playerToConn.set(playerId, connId);
  }

  public getPlayerIdForConnection(connId: string): string | undefined {
    return this.connToPlayer.get(connId);
  }

  public getLobbyState(): RoomLobbyState {
    return {
      roomCode: this.roomCode,
      hostPlayerId: this.hostPlayerId,
      started: this.started,
      seats: this.seats.map((seat) => ({ ...seat })),
    };
  }

  public getGameState(): GameState | null {
    return this.gameState;
  }

  public getSnapshot(): PartyRoomSnapshot {
    return {
      roomCode: this.roomCode,
      hostPlayerId: this.hostPlayerId,
      started: this.started,
      seats: this.seats.map((seat) => ({ ...seat })),
      gameState: this.gameState,
    };
  }

  public handleMessage(connId: string, msg: ClientWireMessage): void {
    switch (msg.type) {
      case 'ping': {
        this.sink.sendToConnection(connId, { type: 'pong', ts: this.now() });
        return;
      }
      case 'join': {
        this.handleJoin(connId, msg);
        return;
      }
      case 'select_character': {
        this.handleSelectCharacter(connId, msg.characterId);
        return;
      }
      case 'toggle_ready': {
        this.handleToggleReady(connId);
        return;
      }
      case 'start_game': {
        this.handleStartGame(connId);
        return;
      }
      case 'action': {
        this.handleGameAction(connId, msg.action);
        return;
      }
      default: {
        this.sink.sendToConnection(connId, {
          type: 'error',
          message: 'Unsupported message type.',
        });
      }
    }
  }

  public handleDisconnect(connId: string): void {
    const playerId = this.connToPlayer.get(connId);
    if (!playerId) return;

    this.connToPlayer.delete(connId);
    if (this.playerToConn.get(playerId) !== connId) {
      // Player already reconnected on a newer socket; ignore stale disconnect.
      return;
    }
    this.playerToConn.delete(playerId);

    const seat = this.seats.find((s) => s.playerId === playerId);
    if (seat) {
      seat.connected = false;
    }

    if (this.gameState) {
      this.gameState = {
        ...this.gameState,
        players: this.gameState.players.map((p) =>
          p.id === playerId ? { ...p, connected: false } : p,
        ),
      };
    }

    // If lobby host disconnected before start, pass host to next connected human if available.
    if (!this.started && this.hostPlayerId === playerId) {
      const nextHost = this.seats.find((s) => !s.isAi && s.connected);
      if (nextHost) {
        this.hostPlayerId = nextHost.playerId;
      }
    }

    this.persist();
    this.sink.broadcast({ type: 'lobby_state', lobby: this.getLobbyState() });
    if (this.started && this.gameState) {
      this.sink.broadcast({ type: 'game_state', state: this.gameState });
    }
  }

  public needsServerTick(): { delayMs: number } | null {
    if (!this.started || !this.gameState || this.gameState.phase === 'game_over') {
      return null;
    }
    if (this.gameState.phase === 'moving') {
      return { delayMs: MOVE_STEP_DELAY_MS };
    }
    const actorId = getActorPlayerIdForPhase(this.gameState);
    if (!actorId) {
      return null;
    }
    const actor = this.gameState.players.find((p) => p.id === actorId);
    if (actor?.isAi) {
      return { delayMs: AI_STEP_DELAY_MS };
    }
    return null;
  }

  /**
   * Executes one authoritative server tick (a single `step_move` or one AI action).
   * Returns `true` if state advanced, `false` if waiting on a human player or game over.
   */
  public handleAlarm(): boolean {
    if (!this.started || !this.gameState || this.gameState.phase === 'game_over') {
      return false;
    }

    if (this.gameState.phase === 'moving') {
      const actorId =
        getActorPlayerIdForPhase(this.gameState) ??
        this.gameState.players[this.gameState.activePlayerIndex]?.id;
      if (!actorId) return false;

      this.gameState = applyAction(this.gameState, actorId, { type: 'step_move' });
      this.persist();
      this.sink.broadcast({ type: 'game_state', state: this.gameState });
      this.maybeScheduleNextTick();
      return true;
    }

    const actorId = getActorPlayerIdForPhase(this.gameState);
    if (!actorId) return false;
    const actor = this.gameState.players.find((p) => p.id === actorId);
    if (!actor?.isAi) {
      return false;
    }

    const aiAction = computeAiAction(this.gameState, actor.id);
    this.gameState = applyAction(this.gameState, actor.id, aiAction);
    this.persist();
    this.sink.broadcast({ type: 'game_state', state: this.gameState });
    this.maybeScheduleNextTick();
    return true;
  }

  private handleJoin(
    connId: string,
    msg: Extract<ClientWireMessage, { type: 'join' }>,
  ): void {
    const requestedId = msg.playerId?.trim();

    // 1. Reconnect to existing human seat (works both in lobby and mid-match!)
    if (requestedId) {
      const existingSeat = this.seats.find(
        (s) => s.playerId === requestedId && !s.isAi,
      );
      if (existingSeat) {
        this.bindConnection(connId, existingSeat.playerId);
        existingSeat.connected = true;
        if (!this.started && msg.name?.trim()) {
          existingSeat.name = sanitizePlayerName(msg.name, existingSeat.seatIndex);
        }
        if (!this.started && isValidCharacterId(msg.characterId)) {
          existingSeat.characterId = msg.characterId;
        }
        if (!this.hostPlayerId) {
          this.hostPlayerId = existingSeat.playerId;
        }

        if (this.gameState) {
          this.gameState = {
            ...this.gameState,
            players: this.gameState.players.map((p) =>
              p.id === existingSeat.playerId ? { ...p, connected: true } : p,
            ),
          };
        }

        this.persist();
        this.sink.sendToConnection(connId, {
          type: 'welcome',
          playerId: existingSeat.playerId,
          roomCode: this.roomCode,
        });
        this.sink.broadcast({ type: 'lobby_state', lobby: this.getLobbyState() });
        if (this.started && this.gameState) {
          this.sink.sendToConnection(connId, {
            type: 'game_state',
            state: this.gameState,
          });
          this.sink.broadcast({ type: 'game_state', state: this.gameState });
        }
        return;
      }
    }

    // 2. If connection already joined, refresh their welcome/lobby/game state.
    const existingConnPlayerId = this.connToPlayer.get(connId);
    if (existingConnPlayerId) {
      this.sink.sendToConnection(connId, {
        type: 'welcome',
        playerId: existingConnPlayerId,
        roomCode: this.roomCode,
      });
      this.sink.sendToConnection(connId, {
        type: 'lobby_state',
        lobby: this.getLobbyState(),
      });
      if (this.started && this.gameState) {
        this.sink.sendToConnection(connId, {
          type: 'game_state',
          state: this.gameState,
        });
      }
      return;
    }

    // 3. Cannot join as a brand new player once match has started.
    if (this.started) {
      this.sink.sendToConnection(connId, {
        type: 'error',
        message: 'Match already started. Reconnect with your existing playerId.',
      });
      return;
    }

    // 4. Enforce 4-seat room capacity.
    if (this.seats.length >= MAX_ROOM_SEATS) {
      this.sink.sendToConnection(connId, {
        type: 'error',
        message: 'Room is full (maximum 4 players).',
      });
      return;
    }

    const seatIndex = this.seats.length;
    const characterId: CharacterId = isValidCharacterId(msg.characterId)
      ? msg.characterId
      : this.pickUnusedCharacterId();

    const safeRequestedId =
      requestedId &&
      /^[A-Za-z0-9_-]{3,40}$/.test(requestedId) &&
      !this.seats.some((s) => s.playerId === requestedId)
        ? requestedId
        : undefined;

    const playerId = safeRequestedId ?? this.idGenerator(seatIndex);
    const name = sanitizePlayerName(msg.name, seatIndex);

    const newSeat: RoomSeatInfo = {
      seatIndex,
      playerId,
      name,
      characterId,
      isAi: false,
      ready: false,
      connected: true,
    };

    this.seats.push(newSeat);
    if (!this.hostPlayerId) {
      this.hostPlayerId = playerId;
    }
    this.bindConnection(connId, playerId);

    this.persist();
    this.sink.sendToConnection(connId, {
      type: 'welcome',
      playerId,
      roomCode: this.roomCode,
    });
    this.sink.broadcast({ type: 'lobby_state', lobby: this.getLobbyState() });
  }

  private handleSelectCharacter(connId: string, characterId: CharacterId): void {
    const seat = this.requireJoinedSeat(connId);
    if (!seat) return;
    if (this.started) {
      this.sink.sendToConnection(connId, {
        type: 'error',
        message: 'Cannot change character after the match has started.',
      });
      return;
    }
    if (!isValidCharacterId(characterId)) {
      this.sink.sendToConnection(connId, {
        type: 'error',
        message: `Unknown character: ${String(characterId)}`,
      });
      return;
    }

    seat.characterId = characterId;
    this.persist();
    this.sink.broadcast({ type: 'lobby_state', lobby: this.getLobbyState() });
  }

  private handleToggleReady(connId: string): void {
    const seat = this.requireJoinedSeat(connId);
    if (!seat) return;
    if (this.started) {
      this.sink.sendToConnection(connId, {
        type: 'error',
        message: 'Match has already started.',
      });
      return;
    }

    seat.ready = !seat.ready;
    this.persist();
    this.sink.broadcast({ type: 'lobby_state', lobby: this.getLobbyState() });
  }

  private handleStartGame(connId: string): void {
    const seat = this.requireJoinedSeat(connId);
    if (!seat) return;

    if (seat.playerId !== this.hostPlayerId) {
      this.sink.sendToConnection(connId, {
        type: 'error',
        message: 'Only the room host can start the match.',
      });
      return;
    }
    if (this.started) {
      this.sink.sendToConnection(connId, {
        type: 'error',
        message: 'Match has already started.',
      });
      return;
    }

    // Enforce fixed 4-seat full room: auto-fill empty seats with AI bots using unused characters.
    while (this.seats.length < MAX_ROOM_SEATS) {
      const nextSeatIndex = this.seats.length;
      const aiCharId = this.pickUnusedCharacterId();
      const charDef = CHARACTER_LIST.find((c) => c.id === aiCharId) ?? CHARACTER_LIST[0];
      this.seats.push({
        seatIndex: nextSeatIndex,
        playerId: `ai_${nextSeatIndex + 1}_${charDef.id}`,
        name: `${charDef.name.en} (AI)`,
        characterId: charDef.id,
        isAi: true,
        ready: true,
        connected: true,
      });
    }

    this.gameState = createInitialGameState({
      seed: this.seedGenerator(),
      roomCode: this.roomCode,
      players: this.seats.map((s) => ({
        id: s.playerId,
        name: s.name,
        characterId: s.characterId,
        isAi: s.isAi,
        connected: s.connected,
      })),
    });
    this.started = true;

    this.persist();
    this.sink.broadcast({ type: 'lobby_state', lobby: this.getLobbyState() });
    this.sink.broadcast({ type: 'game_state', state: this.gameState });
    this.maybeScheduleNextTick();
  }

  private handleGameAction(
    connId: string,
    action: Extract<ClientWireMessage, { type: 'action' }>['action'],
  ): void {
    const seat = this.requireJoinedSeat(connId);
    if (!seat) return;

    if (!this.started || !this.gameState) {
      this.sink.sendToConnection(connId, {
        type: 'error',
        message: 'Match has not started yet.',
      });
      return;
    }
    if (this.gameState.phase === 'game_over') {
      this.sink.sendToConnection(connId, {
        type: 'error',
        message: 'Match is already over.',
      });
      return;
    }

    const expectedActorId = getActorPlayerIdForPhase(this.gameState);
    if (!expectedActorId || expectedActorId !== seat.playerId) {
      this.sink.sendToConnection(connId, {
        type: 'error',
        message: 'It is not your turn to act in the current phase.',
      });
      return;
    }

    try {
      this.gameState = applyAction(this.gameState, seat.playerId, action);
    } catch (err) {
      this.sink.sendToConnection(connId, {
        type: 'error',
        message: err instanceof Error ? err.message : 'Invalid game action.',
      });
      return;
    }

    this.persist();
    this.sink.broadcast({ type: 'game_state', state: this.gameState });
    this.maybeScheduleNextTick();
  }

  private requireJoinedSeat(connId: string): RoomSeatInfo | null {
    const playerId = this.connToPlayer.get(connId);
    if (!playerId) {
      this.sink.sendToConnection(connId, {
        type: 'error',
        message: 'You must join the room first.',
      });
      return null;
    }
    const seat = this.seats.find((s) => s.playerId === playerId);
    if (!seat) {
      this.sink.sendToConnection(connId, {
        type: 'error',
        message: 'Seat not found for this connection.',
      });
      return null;
    }
    return seat;
  }

  private pickUnusedCharacterId(): CharacterId {
    const used = new Set(this.seats.map((s) => s.characterId));
    const unused = CHARACTER_LIST.find((c) => !used.has(c.id));
    if (unused) return unused.id;
    return CHARACTER_LIST[this.seats.length % CHARACTER_LIST.length].id;
  }

  private bindConnection(connId: string, playerId: string): void {
    const prevConn = this.playerToConn.get(playerId);
    if (prevConn && prevConn !== connId) {
      this.connToPlayer.delete(prevConn);
    }
    this.connToPlayer.set(connId, playerId);
    this.playerToConn.set(playerId, connId);
  }

  private maybeScheduleNextTick(): void {
    const next = this.needsServerTick();
    if (next) {
      this.sink.scheduleAlarm(next.delayMs);
    }
  }

  private persist(): void {
    void this.sink.persistSnapshot(this.getSnapshot());
  }
}

/**
 * Authoritative Cloudflare Durable Object using Hibernating WebSockets.
 */
export class PartyRoom {
  private readonly ctx: DurableObjectState;
  private controller: PartyRoomController | null = null;
  private pendingOps: Promise<unknown>[] = [];

  constructor(ctx: DurableObjectState, _env: unknown) {
    this.ctx = ctx;
  }

  public async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    // Internal room initialization endpoint called by POST /api/rooms
    if (request.method === 'POST' && url.pathname === '/init') {
      let roomCode = '';
      try {
        const body = (await request.json()) as { roomCode?: string };
        roomCode = (body.roomCode ?? '').trim().toUpperCase();
      } catch {
        roomCode = '';
      }
      const controller = await this.getController(roomCode);
      controller.setRoomCodeIfEmpty(roomCode);
      await this.ctx.storage.put(SNAPSHOT_STORAGE_KEY, controller.getSnapshot());
      return new Response(JSON.stringify({ ok: true, roomCode: controller.getLobbyState().roomCode }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const upgrade = request.headers.get('Upgrade');
    if (upgrade?.toLowerCase() !== 'websocket') {
      return new Response(JSON.stringify({ ok: false, error: 'Expected WebSocket upgrade' }), {
        status: 426,
        headers: { 'Content-Type': 'application/json' },
      });
    }

    const headerCode = request.headers.get('X-Party-Room-Code')?.trim().toUpperCase();
    const pathMatch = url.pathname.match(/\/ws\/room\/([A-Za-z0-9_-]+)/i);
    const roomCode = headerCode || pathMatch?.[1]?.toUpperCase() || '';

    const controller = await this.getController(roomCode);
    controller.setRoomCodeIfEmpty(roomCode);

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];
    const connId = crypto.randomUUID();

    this.ctx.acceptWebSocket(server, [connId]);
    server.serializeAttachment({ connId, playerId: null } satisfies SocketAttachment);

    await this.flushPendingOps();
    return new Response(null, { status: 101, webSocket: client });
  }

  public async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    const attachment = this.readAttachment(ws);
    const controller = await this.getController('');

    const raw =
      typeof message === 'string'
        ? message
        : new TextDecoder().decode(new Uint8Array(message));

    let parsed: ClientWireMessage;
    try {
      parsed = JSON.parse(raw) as ClientWireMessage;
    } catch {
      this.safeSend(ws, { type: 'error', message: 'Malformed JSON payload.' });
      return;
    }

    if (!parsed || typeof parsed !== 'object' || typeof parsed.type !== 'string') {
      this.safeSend(ws, { type: 'error', message: 'Invalid wire message format.' });
      return;
    }

    controller.handleMessage(attachment.connId, parsed);

    // Keep hibernatable socket attachment synchronized with assigned playerId.
    const assignedPlayerId = controller.getPlayerIdForConnection(attachment.connId) ?? null;
    if (assignedPlayerId !== attachment.playerId) {
      ws.serializeAttachment({
        connId: attachment.connId,
        playerId: assignedPlayerId,
      } satisfies SocketAttachment);
    }

    await this.flushPendingOps();
  }

  public async webSocketClose(
    ws: WebSocket,
    _code: number,
    _reason: string,
    _wasClean: boolean,
  ): Promise<void> {
    const attachment = this.readAttachment(ws);
    const controller = await this.getController('');
    controller.handleDisconnect(attachment.connId);
    try {
      ws.close();
    } catch {
      // Socket already closed
    }
    await this.flushPendingOps();
  }

  public async webSocketError(ws: WebSocket, _error: unknown): Promise<void> {
    const attachment = this.readAttachment(ws);
    const controller = await this.getController('');
    controller.handleDisconnect(attachment.connId);
    try {
      ws.close(1011, 'WebSocket error');
    } catch {
      // Socket already closed
    }
    await this.flushPendingOps();
  }

  public async alarm(): Promise<void> {
    const controller = await this.getController('');
    controller.handleAlarm();
    await this.flushPendingOps();
  }

  private async getController(fallbackRoomCode: string): Promise<PartyRoomController> {
    if (this.controller) {
      return this.controller;
    }

    const snapshot = await this.ctx.storage.get<PartyRoomSnapshot>(SNAPSHOT_STORAGE_KEY);
    const controller = new PartyRoomController(
      snapshot?.roomCode || fallbackRoomCode,
      this.createSink(),
      snapshot ?? null,
    );

    // Re-hydrate connection bindings from all currently open hibernated WebSockets.
    for (const ws of this.ctx.getWebSockets()) {
      const att = this.readAttachment(ws);
      if (att.playerId) {
        controller.restoreConnectionBinding(att.connId, att.playerId);
      }
    }

    this.controller = controller;
    return controller;
  }

  private createSink(): PartyRoomSink {
    return {
      sendToConnection: (connId, msg) => {
        const sockets = this.ctx.getWebSockets(connId);
        for (const ws of sockets) {
          this.safeSend(ws, msg);
        }
      },
      broadcast: (msg) => {
        const payload = JSON.stringify(msg);
        for (const ws of this.ctx.getWebSockets()) {
          try {
            ws.send(payload);
          } catch {
            // Ignore broken sockets; close/error handler will clean up.
          }
        }
      },
      scheduleAlarm: (delayMs) => {
        const op = this.ctx.storage.setAlarm(Date.now() + Math.max(50, delayMs));
        this.pendingOps.push(op);
      },
      persistSnapshot: (snapshot) => {
        const op = this.ctx.storage.put(SNAPSHOT_STORAGE_KEY, snapshot);
        this.pendingOps.push(op);
      },
    };
  }

  private readAttachment(ws: WebSocket): SocketAttachment {
    const existing = ws.deserializeAttachment() as Partial<SocketAttachment> | null;
    if (existing && typeof existing.connId === 'string') {
      return {
        connId: existing.connId,
        playerId: typeof existing.playerId === 'string' ? existing.playerId : null,
      };
    }
    const fresh: SocketAttachment = { connId: crypto.randomUUID(), playerId: null };
    ws.serializeAttachment(fresh);
    return fresh;
  }

  private safeSend(ws: WebSocket, msg: ServerWireMessage): void {
    try {
      ws.send(JSON.stringify(msg));
    } catch {
      // Ignore send failure on closing socket
    }
  }

  private async flushPendingOps(): Promise<void> {
    if (this.pendingOps.length === 0) return;
    const ops = this.pendingOps.splice(0, this.pendingOps.length);
    await Promise.all(ops);
  }
}
