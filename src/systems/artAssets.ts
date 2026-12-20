import type { CardArtSlot, CharacterId, EventHostKey } from '../../shared/types';

/**
 * Pantheon Party 3D — Official v2 Astral Party Pop-Art Asset Resolver
 * All 26 Game Artist SSR assets are bundled directly under `public/assets_v2/`.
 */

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

const availability: AssetAvailability = {
  v2Ready: true,
  files: BUNDLED_V2_FILES,
};

export function probeV2ArtPack(): Promise<AssetAvailability> {
  return Promise.resolve(availability);
}

export function getStandeeUrl(charId: CharacterId): string {
  return `./assets_v2/standee_${charId}.webp`;
}

export function getAvatarUrl(charId: CharacterId): string {
  return `./assets_v2/avatar_${charId}.webp`;
}

export function getHudPortraitUrl(charId: CharacterId): string {
  return `./assets_v2/hud_portrait_${charId}.webp`;
}

export function getBossStandeeUrl(): string {
  return './assets/boss_jensen_token.webp';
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
  return './assets/party_lobby_bg.webp';
}

export function getEventHostUrl(hostKey: EventHostKey): string {
  const map: Record<EventHostKey, string> = {
    oracle_deepseek: './assets_v2/events/event_oracle_deepseek.webp',
    dealer_chatgpt: './assets_v2/events/event_dealer_chatgpt.webp',
    gothic_grok: './assets_v2/events/event_gothic_grok.webp',
  };
  return map[hostKey];
}
