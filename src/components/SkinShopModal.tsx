import React, { useState } from 'react';
import { CHARACTER_LIST, getSkinsForCharacter } from '../../shared/index';
import type { CharacterId, Locale, SkinId } from '../../shared/types';
import { UI_STRINGS, pickText } from '../i18n/translations';
import { getAvatarUrl, getStandeeUrl } from '../systems/artAssets';
import { partyAudio } from '../systems/audio';
import { getEquippedSkin, type PartySaveData } from '../systems/saveManager';

interface SkinShopModalProps {
  locale: Locale;
  save: PartySaveData;
  initialCharacter: CharacterId;
  onBuySkin: (charId: CharacterId, skinId: SkinId, price: number) => void;
  onEquipSkin: (charId: CharacterId, skinId: SkinId) => void;
  onClose: () => void;
}

export const SkinShopModal: React.FC<SkinShopModalProps> = ({
  locale,
  save,
  initialCharacter,
  onBuySkin,
  onEquipSkin,
  onClose,
}) => {
  const t = UI_STRINGS[locale];
  const [activeChar, setActiveChar] = useState<CharacterId>(initialCharacter);
  const skins = getSkinsForCharacter(activeChar);
  const equipped = getEquippedSkin(save, activeChar);

  return (
    <div
      className="modal-backdrop temple-backdrop"
      onClick={onClose}
      data-testid="skin-shop-modal"
    >
      <div
        className="modal-card temple-panel skin-shop-card"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="temple-corner tl" />
        <div className="temple-corner tr" />
        <div className="temple-corner bl" />
        <div className="temple-corner br" />

        <div className="modal-header">
          <div>
            <h2 className="modal-title">✨ {t.skinShopTitle}</h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="skin-wallet-pill" data-testid="skin-wallet-balance">
              <span>{t.skinWalletLabel}</span>
              <strong>🪙 {save.starCoins.toLocaleString()}</strong>
            </div>
            <button
              type="button"
              className="pp-btn pp-btn-glass"
              style={{ padding: '6px 12px' }}
              onClick={onClose}
            >
              ✕
            </button>
          </div>
        </div>

        {/* Character Tabs */}
        <div className="skin-char-tabs">
          {CHARACTER_LIST.map((ch) => {
            const isSel = ch.id === activeChar;
            return (
              <button
                key={ch.id}
                type="button"
                className={`skin-char-tab ${isSel ? 'active' : ''}`}
                style={isSel ? { borderColor: ch.accentColor } : undefined}
                onClick={() => {
                  partyAudio.playSfx('click');
                  setActiveChar(ch.id);
                }}
                data-testid={`skin-tab-${ch.id}`}
              >
                <img
                  src={getAvatarUrl(ch.id)}
                  alt={pickText(ch.name, locale)}
                  draggable={false}
                />
                <span>{pickText(ch.name, locale)}</span>
              </button>
            );
          })}
        </div>

        {/* 3 Skins Grid (Default + 3,500 + 5,000) */}
        <div className="skin-grid">
          {skins.map((skin) => {
            const isOwned = skin.id === 'default' || save.ownedSkins.includes(skin.id);
            const isEquipped = equipped === skin.id;
            const canAfford = save.starCoins >= skin.price;
            const tierLabel =
              skin.tier === 'legendary'
                ? t.skinTierLegendary
                : skin.tier === 'epic'
                  ? t.skinTierEpic
                  : t.skinTierDefault;

            return (
              <div
                key={skin.id}
                className={`skin-item-card tier-${skin.tier} ${isEquipped ? 'equipped' : ''}`}
                style={{ '--skin-aura': skin.auraColor } as React.CSSProperties}
                data-testid={`skin-card-${skin.id}`}
              >
                <div className="skin-item-top">
                  <span className={`skin-tier-badge tier-${skin.tier}`}>
                    {skin.emblem} {tierLabel}
                  </span>
                  {skin.price > 0 && (
                    <span className="skin-price-tag">
                      🪙 {skin.price.toLocaleString()}
                    </span>
                  )}
                </div>

                {/* Live 2.5D Standee Preview with Skin Filter & Aura */}
                <div className="skin-preview-stage">
                  <div
                    className="skin-preview-aura"
                    style={{
                      background: `radial-gradient(circle, ${skin.auraColor}55 0%, transparent 72%)`,
                    }}
                  />
                  <img
                    src={getStandeeUrl(activeChar)}
                    alt={pickText(skin.name, locale)}
                    className="skin-preview-standee"
                    style={{ filter: skin.cssFilter }}
                    draggable={false}
                  />
                </div>

                <div className="skin-item-info">
                  <div className="skin-item-name" style={{ color: skin.auraColor }}>
                    {pickText(skin.name, locale)}
                  </div>
                  <div className="skin-item-tagline">
                    {pickText(skin.tagline, locale)}
                  </div>
                </div>

                <div className="skin-item-action">
                  {isEquipped ? (
                    <button
                      type="button"
                      className="pp-btn pp-btn-emerald"
                      disabled
                      style={{ width: '100%' }}
                    >
                      ✓ {t.skinEquipped}
                    </button>
                  ) : isOwned ? (
                    <button
                      type="button"
                      className="pp-btn pp-btn-cyan"
                      style={{ width: '100%' }}
                      onClick={() => {
                        partyAudio.playSfx('skill');
                        onEquipSkin(activeChar, skin.id);
                      }}
                      data-testid={`skin-equip-${skin.id}`}
                    >
                      {t.skinEquipBtn}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={`pp-btn ${canAfford ? 'pp-btn-gold' : 'pp-btn-glass'}`}
                      style={{ width: '100%' }}
                      disabled={!canAfford}
                      onClick={() => {
                        partyAudio.playSfx('levelup');
                        onBuySkin(activeChar, skin.id, skin.price);
                      }}
                      data-testid={`skin-buy-${skin.id}`}
                    >
                      {canAfford
                        ? `🪙 ${t.skinBuyBtn} (${skin.price.toLocaleString()})`
                        : t.skinNotEnough}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
