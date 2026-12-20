import { PartyRoom } from './PartyRoom.ts';

export { PartyRoom };

export interface Env {
  PARTY_ROOM: DurableObjectNamespace;
}

/** Unambiguous 5-character uppercase alphabet (excludes O/0/I/1). */
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_CODE_LENGTH = 5;

const PROD_ALLOWED_ORIGIN = 'https://cyber-pantheon-2026.github.io';
const LOCAL_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

export function isAllowedOrigin(origin: string | null): boolean {
  if (!origin) return false;
  return origin === PROD_ALLOWED_ORIGIN || LOCAL_ORIGIN_RE.test(origin);
}

export function generateRoomCode(length = ROOM_CODE_LENGTH): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
  }
  return code;
}

function buildCorsHeaders(origin: string | null): Headers {
  const headers = new Headers();
  if (origin && isAllowedOrigin(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Vary', 'Origin');
  }
  headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  headers.set('Access-Control-Max-Age', '86400');
  return headers;
}

function jsonResponse(
  body: unknown,
  status: number,
  origin: string | null,
): Response {
  const headers = buildCorsHeaders(origin);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(body), { status, headers });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const origin = request.headers.get('Origin');

    // CORS Preflight
    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: buildCorsHeaders(origin),
      });
    }

    // GET /health
    if (request.method === 'GET' && url.pathname === '/health') {
      return jsonResponse(
        { ok: true, service: 'pantheon-party-worker' },
        200,
        origin,
      );
    }

    // POST /api/rooms
    if (request.method === 'POST' && url.pathname === '/api/rooms') {
      const roomCode = generateRoomCode();
      const stub = env.PARTY_ROOM.get(env.PARTY_ROOM.idFromName(roomCode));
      await stub.fetch(
        new Request('https://party-room.internal/init', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roomCode }),
        }),
      );
      return jsonResponse(
        { roomCode, wsPath: `/ws/room/${roomCode}` },
        201,
        origin,
      );
    }

    // GET /ws/room/:code
    const wsMatch = url.pathname.match(/^\/ws\/room\/([A-Za-z0-9]{4,8})$/);
    if (request.method === 'GET' && wsMatch) {
      const upgrade = request.headers.get('Upgrade');
      if (upgrade?.toLowerCase() !== 'websocket') {
        return jsonResponse(
          { ok: false, error: 'Expected WebSocket upgrade header' },
          426,
          origin,
        );
      }

      const roomCode = wsMatch[1].toUpperCase();
      const stub = env.PARTY_ROOM.get(env.PARTY_ROOM.idFromName(roomCode));

      const forwardHeaders = new Headers(request.headers);
      forwardHeaders.set('X-Party-Room-Code', roomCode);
      const forwardReq = new Request(request.url, {
        method: request.method,
        headers: forwardHeaders,
      });

      return stub.fetch(forwardReq);
    }

    return jsonResponse({ ok: false, error: 'Not Found' }, 404, origin);
  },
} satisfies ExportedHandler<Env>;
