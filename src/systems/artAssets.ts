import type { CardArtSlot, CharacterId, EventHostKey } from '../../shared/types';

/**
 * Pantheon Party 3D — Official v2 Astral Party Pop-Art Asset Resolver
 * Includes all 26 Game Artist SSR assets under `public/assets_v2/` plus
 * multi-expression 2.5D standees under `public/assets_v2/expressions/`
 * with automatic zero-404 fallback to the normal standee!
 */

export type StandeeExpression = 'normal' | 'angry' | 'defeated' | 'happy';

export interface AssetAvailability {
  v2Ready: boolean;
  files: Set<string>;
}

const BUNDLED_V2_FILES = new Set<string>([
  'standee_gemini.webp',
  'standee_chatgpt.webp',
  'standee_claude.webp',
  'standee_grok.webp',
  'standee_deepseek.webp',
  'hud_portrait_gemini.webp',
  'hud_portrait_chatgpt.webp',
  'hud_portrait_claude.webp',
  'hud_portrait_grok.webp',
  'hud_portrait_deepseek.webp',
  'avatar_gemini.webp',
  'avatar_chatgpt.webp',
  'avatar_claude.webp',
  'avatar_grok.webp',
  'avatar_deepseek.webp',
  'cutin_duel_hype.webp',
  'cutin_boss_jensen.webp',
  'card_art_attack.webp',
  'card_art_defense.webp',
  'card_art_move.webp',
  'card_art_trap.webp',
  'card_art_steal.webp',
  'card_art_chaos.webp',
  'events/event_oracle_deepseek.webp',
  'events/event_dealer_chatgpt.webp',
  'events/event_gothic_grok.webp',
]);

/** All 16 official expression standees bundled under `public/assets_v2/expressions/` */
const BUNDLED_EXPRESSION_FILES = new Set<string>([
  'standee_gemini_angry.webp',
  'standee_gemini_defeated.webp',
  'standee_gemini_happy.webp',
  'standee_chatgpt_angry.webp',
  'standee_chatgpt_defeated.webp',
  'standee_chatgpt_happy.webp',
  'standee_claude_angry.webp',
  'standee_claude_defeated.webp',
  'standee_claude_happy.webp',
  'standee_grok_angry.webp',
  'standee_grok_defeated.webp',
  'standee_grok_happy.webp',
  'standee_deepseek_angry.webp',
  'standee_deepseek_defeated.webp',
  'standee_deepseek_happy.webp',
  'standee_boss_jensen.webp',
]);

const availability: AssetAvailability = {
  v2Ready: true,
  files: BUNDLED_V2_FILES,
};

let exprProbePromise: Promise<AssetAvailability> | null = null;

export function probeV2ArtPack(): Promise<AssetAvailability> {
  if (exprProbePromise) return exprProbePromise;
  if (typeof window === 'undefined') {
    return Promise.resolve(availability);
  }
  exprProbePromise = fetch('./assets_v2/expressions/manifest.json')
    .then(async (res) => {
      if (!res.ok) return availability;
      const ct = res.headers.get('content-type') || '';
      if (ct.includes('text/html')) return availability;
      const data = await res.json();
      const walk = (node: unknown) => {
        if (!node) return;
        if (typeof node === 'string' && /\.(webp|png|jpg)$/i.test(node)) {
          const clean = node.replace(/^expressions\//, '');
          BUNDLED_EXPRESSION_FILES.add(clean);
          availability.files.add(`expressions/${clean}`);
        } else if (Array.isArray(node)) {
          node.forEach(walk);
        } else if (typeof node === 'object') {
          Object.values(node as Record<string, unknown>).forEach(walk);
        }
      };
      walk(data);
      return availability;
    })
    .catch(() => availability);
  return exprProbePromise;
}

export function getStandeeUrl(charId: CharacterId): string {
  return `./assets_v2/standee_${charId}.webp`;
}

export function getStandeeExpressionUrl(
  charId: CharacterId,
  expression: StandeeExpression
): string {
  if (expression === 'normal') {
    return getStandeeUrl(charId);
  }
  const filename = `standee_${charId}_${expression}.webp`;
  if (BUNDLED_EXPRESSION_FILES.has(filename)) {
    return `./assets_v2/expressions/${filename}`;
  }
  return getStandeeUrl(charId);
}

export function getAvatarUrl(charId: CharacterId): string {
  return `./assets_v2/avatar_${charId}.webp`;
}

export function getHudPortraitUrl(charId: CharacterId): string {
  return `./assets_v2/hud_portrait_${charId}.webp`;
}

export type HeroEmote = 'idle' | 'happy' | 'smug' | 'shock' | 'angry' | 'ko';

const EMOTE_FILE_SET = new Set<string>(
  typeof __EMOTE_FILES__ !== 'undefined' ? __EMOTE_FILES__ : [],
);

/** Returns the Game Artist emote WebP if bundled, otherwise falls back cleanly to the HUD portrait (0 x 404). */
export function getHeroEmoteUrl(charId: CharacterId, emote: HeroEmote): string {
  if (EMOTE_FILE_SET.has(`${charId}/${emote}.webp`)) {
    return `./assets_v2/emotes/${charId}/${emote}.webp`;
  }
  if (EMOTE_FILE_SET.has(`${charId}/idle.webp`) && emote !== 'idle') {
    return `./assets_v2/emotes/${charId}/idle.webp`;
  }
  return getHudPortraitUrl(charId);
}

export type LobbyVideoMood = 'idle' | 'click_like' | 'click_dislike';

const LOBBY_VIDEO_CACHE_VER = 'party2';

export function getLobbyVideoUrl(charId: CharacterId, mood: LobbyVideoMood): string {
  return `./assets_v2/lobby_videos/${charId}_${mood}.webm?v=${LOBBY_VIDEO_CACHE_VER}`;
}

export function getLobbyBgVideoUrl(): string {
  return `./assets_v2/lobby_videos/party_lobby_bg_live.mp4?v=${LOBBY_VIDEO_CACHE_VER}`;
}

export function getBossStandeeUrl(): string {
  if (BUNDLED_EXPRESSION_FILES.has('standee_boss_jensen.webp')) {
    return './assets_v2/expressions/standee_boss_jensen.webp';
  }
  return './assets/boss_jensen_token.webp';
}

export function getMobStandeeUrl(kind: 'slime_bug' | 'rogue_drone'): string {
  return kind === 'rogue_drone'
    ? './sprites/sam_altman.webp'
    : './sprites/giant_cockroach.webp';
}

export function getCutInUrl(kind: 'duel' | 'boss', _actorCharId?: CharacterId): string {
  if (kind === 'boss') {
    return './assets_v2/cutin_boss_jensen.webp';
  }
  return './assets_v2/cutin_duel_hype.webp';
}

const CARD_ART_FILE_MAP: Record<CardArtSlot, string> = {
  attack: 'card_art_attack.webp',
  defend: 'card_art_defense.webp',
  move: 'card_art_move.webp',
  trap: 'card_art_trap.webp',
  heist: 'card_art_steal.webp',
  chaos: 'card_art_chaos.webp',
};

export function getCardArtUrl(slot: CardArtSlot): string {
  return `./assets_v2/${CARD_ART_FILE_MAP[slot]}`;
}

export function getLobbyBgUrl(): string {
  return `./assets_v2/lobby_videos/party_lobby_bg_poster.jpg?v=${LOBBY_VIDEO_CACHE_VER}`;
}

export function getEventHostUrl(hostKey: EventHostKey): string {
  const map: Record<EventHostKey, string> = {
    oracle_deepseek: './assets_v2/events/event_oracle_deepseek.webp',
    dealer_chatgpt: './assets_v2/events/event_dealer_chatgpt.webp',
    gothic_grok: './assets_v2/events/event_gothic_grok.webp',
  };
  return map[hostKey];
}
