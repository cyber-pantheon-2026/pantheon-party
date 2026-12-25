import { describe, expect, it } from 'vitest';
import { getActorPlayerIdForPhase } from '../../shared/index.ts';
import type { ServerWireMessage } from '../../shared/index.ts';
import {
  AI_STEP_DELAY_MS,
  MOVE_STEP_DELAY_MS,
  PartyRoomController,
  type PartyRoomSink,
  type PartyRoomSnapshot,
} from '../src/PartyRoom.ts';
import workerHandler, { generateRoomCode, isAllowedOrigin } from '../src/index.ts';

interface MockRoomHarness {
  controller: PartyRoomController;
  unicast: Map<string, ServerWireMessage[]>;
  broadcasts: ServerWireMessage[];
  alarms: number[];
  snapshots: PartyRoomSnapshot[];
  lastFor: (connId: string) => ServerWireMessage | undefined;
  lastBroadcast: (type?: ServerWireMessage['type']) => ServerWireMessage | undefined;
}

function createHarness(roomCode = 'STAR7', seed = 20261220): MockRoomHarness {
  const unicast = new Map<string, ServerWireMessage[]>();
  const broadcasts: ServerWireMessage[] = [];
  const alarms: number[] = [];
  const snapshots: PartyRoomSnapshot[] = [];

  const sink: PartyRoomSink = {
    sendToConnection(connId, msg) {
      const list = unicast.get(connId) ?? [];
      list.push(msg);
      unicast.set(connId, list);
    },
    broadcast(msg) {
      broadcasts.push(msg);
    },
    scheduleAlarm(delayMs) {
      alarms.push(delayMs);
    },
    persistSnapshot(snapshot) {
      snapshots.push(structuredClone(snapshot));
    },
  };

  let seq = 0;
  const controller = new PartyRoomController(roomCode, sink, null, {
    seedGenerator: () => seed,
    idGenerator: (seatIndex) => `human_${seatIndex + 1}_${++seq}`,
    now: () => 1_700_000_000_000,
  });

  return {
    controller,
    unicast,
    broadcasts,
    alarms,
    snapshots,
    lastFor(connId) {
      const list = unicast.get(connId);
      return list?.[list.length - 1];
    },
    lastBroadcast(type) {
      if (!type) return broadcasts[broadcasts.length - 1];
      for (let i = broadcasts.length - 1; i >= 0; i -= 1) {
        if (broadcasts[i].type === type) return broadcasts[i];
      }
      return undefined;
    },
  };
}

describe('Edge router helpers', () => {
  it('generates clean 5-char unambiguous uppercase room codes', () => {
    for (let i = 0; i < 40; i += 1) {
      const code = generateRoomCode();
      expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}$/);
      expect(code).not.toMatch(/[OI01]/);
    }
  });

  it('allows GitHub Pages and localhost origins while rejecting unknown origins', () => {
    expect(isAllowedOrigin('https://cyber-pantheon-2026.github.io')).toBe(true);
    expect(isAllowedOrigin('http://localhost:5176')).toBe(true);
    expect(isAllowedOrigin('http://127.0.0.1:8787')).toBe(true);
    expect(isAllowedOrigin('https://evil.example.com')).toBe(false);
    expect(isAllowedOrigin(null)).toBe(false);
  });

  it('routes /health, CORS preflight, POST /api/rooms, and rejects non-WS /ws/room/:code with 426', async () => {
    const initializedCodes: string[] = [];
    const mockEnv = {
      PARTY_ROOM: {
        idFromName(name: string) {
          return name as unknown as DurableObjectId;
        },
        get(_id: DurableObjectId) {
          return {
            async fetch(req: Request) {
              const body = (await req.json()) as { roomCode: string };
              initializedCodes.push(body.roomCode);
              return new Response(JSON.stringify({ ok: true, roomCode: body.roomCode }), {
                status: 200,
                headers: { 'Content-Type': 'application/json' },
              });
            },
          } as unknown as DurableObjectStub;
        },
      } as unknown as DurableObjectNamespace,
    };

    const healthRes = await workerHandler.fetch(
      new Request('https://worker.example/health', {
        headers: { Origin: 'https://cyber-pantheon-2026.github.io' },
      }),
      mockEnv,
    );
    expect(healthRes.status).toBe(200);
    expect(healthRes.headers.get('Access-Control-Allow-Origin')).toBe(
      'https://cyber-pantheon-2026.github.io',
    );
    expect(await healthRes.json()).toEqual({
      ok: true,
      service: 'pantheon-party-worker',
    });

    const optRes = await workerHandler.fetch(
      new Request('https://worker.example/api/rooms', {
        method: 'OPTIONS',
        headers: { Origin: 'http://localhost:5176' },
      }),
      mockEnv,
    );
    expect(optRes.status).toBe(204);
    expect(optRes.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:5176');

    const createRes = await workerHandler.fetch(
      new Request('https://worker.example/api/rooms', {
        method: 'POST',
        headers: { Origin: 'http://localhost:5176' },
      }),
      mockEnv,
    );
    expect(createRes.status).toBe(201);
    const created = (await createRes.json()) as { roomCode: string; wsPath: string };
    expect(created.roomCode).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{5}$/);
    expect(created.wsPath).toBe(`/ws/room/${created.roomCode}`);
    expect(initializedCodes).toEqual([created.roomCode]);

    const nonWsRes = await workerHandler.fetch(
      new Request(`https://worker.example/ws/room/${created.roomCode}`),
      mockEnv,
    );
    expect(nonWsRes.status).toBe(426);
  });
});

describe('PartyRoomController lifecycle', () => {
  it('handles ping -> pong cleanly', () => {
    const h = createHarness('PING9');
    h.controller.handleMessage('c1', { type: 'ping' });
    expect(h.lastFor('c1')).toEqual({ type: 'pong', ts: 1_700_000_000_000 });
  });

  it('supports 2 humans joining, picking characters, toggling ready, and auto-filling 2 AI bots to 4 seats on start', () => {
    const h = createHarness('ASTRO');

    // Player 1 joins (becomes host)
    h.controller.handleMessage('conn_1', {
      type: 'join',
      name: 'Alice',
      characterId: 'gemini',
    });
    const welcome1 = h.lastFor('conn_1');
    expect(welcome1?.type).toBe('welcome');
    const p1Id = welcome1?.type === 'welcome' ? welcome1.playerId : '';
    expect(p1Id).toBeTruthy();

    // Player 2 joins
    h.controller.handleMessage('conn_2', {
      type: 'join',
      name: 'Bob',
      characterId: 'chatgpt',
    });
    const welcome2 = h.lastFor('conn_2');
    expect(welcome2?.type).toBe('welcome');
    const p2Id = welcome2?.type === 'welcome' ? welcome2.playerId : '';
    expect(p2Id).toBeTruthy();
    expect(p2Id).not.toBe(p1Id);

    // Player 2 switches character & toggles ready
    h.controller.handleMessage('conn_2', {
      type: 'select_character',
      characterId: 'claude',
    });
    h.controller.handleMessage('conn_2', { type: 'toggle_ready' });

    const preStartLobby = h.controller.getLobbyState();
    expect(preStartLobby.hostPlayerId).toBe(p1Id);
    expect(preStartLobby.started).toBe(false);
    expect(preStartLobby.seats).toHaveLength(2);
    expect(preStartLobby.seats[1].characterId).toBe('claude');
    expect(preStartLobby.seats[1].ready).toBe(true);

    // Non-host cannot start the game
    h.controller.handleMessage('conn_2', { type: 'start_game' });
    expect(h.lastFor('conn_2')?.type).toBe('error');
    expect(h.controller.getLobbyState().started).toBe(false);

    // Host starts the game -> auto-fills 2 AI bots with distinct unused characters
    h.controller.handleMessage('conn_1', { type: 'start_game' });

    const postStartLobby = h.controller.getLobbyState();
    expect(postStartLobby.started).toBe(true);
    expect(postStartLobby.seats).toHaveLength(4);

    const humans = postStartLobby.seats.filter((s) => !s.isAi);
    const bots = postStartLobby.seats.filter((s) => s.isAi);
    expect(humans).toHaveLength(2);
    expect(bots).toHaveLength(2);

    // All 4 seats have distinct characters (humans: gemini & claude; bots: 2 unused)
    const charSet = new Set(postStartLobby.seats.map((s) => s.characterId));
    expect(charSet.size).toBe(4);
    expect(bots.every((b) => b.characterId !== 'gemini' && b.characterId !== 'claude')).toBe(true);

    const state = h.controller.getGameState();
    expect(state).not.toBeNull();
    expect(state?.players).toHaveLength(4);
    expect(state?.roomCode).toBe('ASTRO');
    expect(h.lastBroadcast('game_state')?.type).toBe('game_state');
  });

  it('re-hydrates full game_state seamlessly when a disconnected player reconnects', () => {
    const h = createHarness('RECON');

    h.controller.handleMessage('conn_1', {
      type: 'join',
      name: 'Host',
      characterId: 'gemini',
    });
    const p1Id =
      h.lastFor('conn_1')?.type === 'welcome'
        ? (h.lastFor('conn_1') as Extract<ServerWireMessage, { type: 'welcome' }>).playerId
        : '';

    h.controller.handleMessage('conn_2', {
      type: 'join',
      name: 'Guest',
      characterId: 'grok',
    });
    const p2Id =
      h.lastFor('conn_2')?.type === 'welcome'
        ? (h.lastFor('conn_2') as Extract<ServerWireMessage, { type: 'welcome' }>).playerId
        : '';

    h.controller.handleMessage('conn_1', { type: 'start_game' });

    // Guest disconnects
    h.controller.handleDisconnect('conn_2');
    expect(h.controller.getLobbyState().seats[1].connected).toBe(false);
    expect(h.controller.getGameState()?.players[1].connected).toBe(false);

    // Brand new unknown player cannot join mid-match
    h.controller.handleMessage('conn_stranger', {
      type: 'join',
      name: 'Intruder',
      characterId: 'deepseek',
    });
    expect(h.lastFor('conn_stranger')?.type).toBe('error');

    // Guest reconnects on a new socket with original playerId
    h.controller.handleMessage('conn_2_new', {
      type: 'join',
      name: 'Guest',
      characterId: 'grok',
      playerId: p2Id,
    });

    const reconnectMsgs = h.unicast.get('conn_2_new') ?? [];
    expect(reconnectMsgs.some((m) => m.type === 'welcome' && m.playerId === p2Id)).toBe(true);
    expect(reconnectMsgs.some((m) => m.type === 'game_state')).toBe(true);
    expect(h.controller.getLobbyState().seats[1].connected).toBe(true);
    expect(h.controller.getGameState()?.players[1].connected).toBe(true);
    expect(h.controller.getPlayerIdForConnection('conn_2_new')).toBe(p2Id);
    expect(h.controller.getPlayerIdForConnection('conn_1')).toBe(p1Id);
  });

  it('rejects out-of-turn actions and steps human movement + AI turns cleanly via handleAlarm()', () => {
    const h = createHarness('TURN4', 987654321);

    // 1 human joins -> 3 AI bots auto-fill on start
    h.controller.handleMessage('conn_1', {
      type: 'join',
      name: 'SoloHost',
      characterId: 'deepseek',
    });
    const p1Id =
      h.lastFor('conn_1')?.type === 'welcome'
        ? (h.lastFor('conn_1') as Extract<ServerWireMessage, { type: 'welcome' }>).playerId
        : '';

    // 2nd human joins so we can test out-of-turn rejection cleanly
    h.controller.handleMessage('conn_2', {
      type: 'join',
      name: 'PlayerTwo',
      characterId: 'chatgpt',
    });
    const p2Id =
      h.lastFor('conn_2')?.type === 'welcome'
        ? (h.lastFor('conn_2') as Extract<ServerWireMessage, { type: 'welcome' }>).playerId
        : '';

    h.controller.handleMessage('conn_1', { type: 'start_game' });

    const initial = h.controller.getGameState();
    expect(initial).not.toBeNull();
    expect(getActorPlayerIdForPhase(initial!)).toBe(p1Id);

    // Player 2 tries to act out of turn -> rejected
    h.controller.handleMessage('conn_2', {
      type: 'action',
      action: { type: 'roll_move' },
    });
    expect(h.lastFor('conn_2')?.type).toBe('error');
    expect(h.controller.getGameState()?.actionSeq).toBe(initial!.actionSeq);

    // Helper to resolve whichever human player is currently expected to act
    const actForHuman = (actorId: string) => {
      const conn = actorId === p1Id ? 'conn_1' : 'conn_2';
      const st = h.controller.getGameState()!;
      switch (st.phase) {
        case 'turn_start':
          h.controller.handleMessage(conn, { type: 'action', action: { type: 'roll_move' } });
          break;
        case 'recovery_roll':
          h.controller.handleMessage(conn, { type: 'action', action: { type: 'roll_recovery' } });
          break;
        case 'choose_branch':
          h.controller.handleMessage(conn, {
            type: 'action',
            action: { type: 'choose_branch', nextTileId: st.pendingBranch!.options[0] },
          });
          break;
        case 'prompt_levelup':
          h.controller.handleMessage(conn, {
            type: 'action',
            action: { type: 'respond_levelup', accept: true },
          });
          break;
        case 'prompt_duel':
          h.controller.handleMessage(conn, {
            type: 'action',
            action: { type: 'respond_duel', accept: false },
          });
          break;
        case 'choose_shop':
          h.controller.handleMessage(conn, {
            type: 'action',
            action: { type: 'shop_close' },
          });
          break;
        case 'combat':
          if (st.activeCombat?.step === 'attacker_card') {
            h.controller.handleMessage(conn, {
              type: 'action',
              action: { type: 'combat_attacker_roll' },
            });
          } else if (st.activeCombat?.step === 'defender_choice') {
            h.controller.handleMessage(conn, {
              type: 'action',
              action: { type: 'combat_defender_respond', action: 'defend' },
            });
          } else {
            h.controller.handleMessage(conn, {
              type: 'action',
              action: { type: 'combat_acknowledge' },
            });
          }
          break;
        case 'minigame':
          if (st.pendingMiniGame?.outcome === 'pending') {
            h.controller.handleMessage(conn, {
              type: 'action',
              action:
                st.pendingMiniGame.kind === 'rps'
                  ? { type: 'minigame_move', rpsChoice: 'rock' }
                  : {
                      type: 'minigame_move',
                      cellIndex: Math.max(
                        0,
                        st.pendingMiniGame.board?.findIndex((c) => c === null) ?? 0
                      ),
                    },
            });
          } else {
            h.controller.handleMessage(conn, {
              type: 'action',
              action: { type: 'minigame_acknowledge' },
            });
          }
          break;
        default:
          break;
      }
    };

    // Player 1 rolls movement -> phase transitions to 'moving' and schedules MOVE_STEP_DELAY_MS alarm
    h.controller.handleMessage('conn_1', {
      type: 'action',
      action: { type: 'roll_move' },
    });
    expect(h.controller.getGameState()?.phase).toBe('moving');
    expect(h.alarms[h.alarms.length - 1]).toBe(MOVE_STEP_DELAY_MS);

    // Advance until an AI seat (seat 2 or 3) takes at least one authoritative alarm turn!
    let sawAiAlarmTick = false;
    let guard = 0;
    while (guard < 120 && !sawAiAlarmTick) {
      guard += 1;
      const st = h.controller.getGameState()!;
      if (st.phase === 'game_over') break;

      if (st.phase === 'moving') {
        expect(h.controller.handleAlarm()).toBe(true);
        continue;
      }

      const actorId = getActorPlayerIdForPhase(st);
      const actor = st.players.find((p) => p.id === actorId);
      if (actor?.isAi) {
        expect(h.controller.needsServerTick()?.delayMs).toBe(AI_STEP_DELAY_MS);
        const beforeSeq = st.actionSeq;
        const stepped = h.controller.handleAlarm();
        expect(stepped).toBe(true);
        expect(h.controller.getGameState()!.actionSeq).toBeGreaterThan(beforeSeq);
        sawAiAlarmTick = true;
      } else if (actorId === p1Id || actorId === p2Id) {
        actForHuman(actorId);
      } else {
        break;
      }
    }

    expect(sawAiAlarmTick).toBe(true);
    expect(h.snapshots.length).toBeGreaterThan(3);

    // Hibernation restore check: recreate controller from latest persisted snapshot
    const latestSnapshot = h.snapshots[h.snapshots.length - 1];
    const restoredBroadcasts: ServerWireMessage[] = [];
    const restored = new PartyRoomController(
      latestSnapshot.roomCode,
      {
        sendToConnection() {},
        broadcast(msg) {
          restoredBroadcasts.push(msg);
        },
        scheduleAlarm() {},
        persistSnapshot() {},
      },
      latestSnapshot,
    );
    restored.restoreConnectionBinding('conn_1', p1Id);
    expect(restored.getLobbyState().started).toBe(true);
    expect(restored.getGameState()?.actionSeq).toBe(h.controller.getGameState()?.actionSeq);
    expect(restored.getPlayerIdForConnection('conn_1')).toBe(p1Id);
    expect(restoredBroadcasts).toHaveLength(0);
  });
});
