import React from 'react';
import { MAX_HAND_SIZE, getCardDef } from '../../shared/index';
import type { CardId, GameState, Locale } from '../../shared/types';
import { UI_STRINGS, pickText } from '../i18n/translations';

interface ShopModalProps {
  state: GameState;
  humanPlayerId: string;
  locale: Locale;
  onBuy: (cardId: CardId) => void;
  onClose: () => void;
}

export const ShopModal: React.FC<ShopModalProps> = ({
  state,
  humanPlayerId,
  locale,
  onBuy,
  onClose,
}) => {
  const offer = state.pendingShop;
  if (!offer || offer.playerId !== humanPlayerId) return null;

  const t = UI_STRINGS[locale];
  const player = state.players.find((p) => p.id === humanPlayerId);
  if (!player) return null;

  const handCap = player.characterId === 'gemini' ? MAX_HAND_SIZE + 1 : MAX_HAND_SIZE;
  const handFull = player.hand.length >= handCap;

  return (
    <div className="modal-backdrop" data-testid="shop-modal">
      <div className="modal-card" style={{ maxWidth: 720 }}>
        <div className="modal-header">
          <div>
            <h2 className="modal-title">🛍️ {t.shopTitle}</h2>
            {player.characterId === 'deepseek' && (
              <span
                style={{
                  display: 'inline-block',
                  marginTop: 4,
                  fontSize: 12,
                  fontWeight: 800,
                  color: '#5ef2a8',
                }}
              >
                🐋 {t.shopDiscountBadge}
              </span>
            )}
          </div>
          <div style={{ fontSize: 16, fontWeight: 900, color: '#ffeaa7' }}>
            🪙 {player.coins} · 🃏 {player.hand.length}/{handCap}
          </div>
        </div>

        <div className="shop-grid">
          {offer.items.map((item, idx) => {
            const def = getCardDef(item.cardId);
            const canAfford = player.coins >= item.price;
            const disabled = !canAfford || handFull;
            return (
              <div key={`${item.cardId}-${idx}`} className="shop-item-card">
                <div>
                  <div style={{ fontSize: 28, marginBottom: 6 }}>{def.icon}</div>
                  <div style={{ fontSize: 15, fontWeight: 900, color: def.color, marginBottom: 6 }}>
                    {pickText(def.name, locale)}
                  </div>
                  <div style={{ fontSize: 12, color: '#cfc8eb', lineHeight: 1.45 }}>
                    {pickText(def.description, locale)}
                  </div>
                </div>

                <button
                  type="button"
                  className={`pp-btn ${disabled ? 'pp-btn-glass' : 'pp-btn-gold'}`}
                  disabled={disabled}
                  onClick={() => onBuy(item.cardId)}
                  data-testid={`shop-buy-${item.cardId}`}
                >
                  {handFull
                    ? t.shopHandFull
                    : !canAfford
                      ? `${t.shopNotEnough} (🪙${item.price})`
                      : `${t.shopBuyBtn} · 🪙${item.price}`}
                </button>
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button
            type="button"
            className="pp-btn pp-btn-glass"
            onClick={onClose}
            data-testid="shop-leave-btn"
          >
            {t.shopLeaveBtn}
          </button>
        </div>
      </div>
    </div>
  );
};
