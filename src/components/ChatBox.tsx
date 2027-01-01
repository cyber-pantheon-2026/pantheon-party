import React, { useEffect, useRef, useState } from 'react';
import type { CharacterId, Locale } from '../../shared/types';
import { UI_STRINGS } from '../i18n/translations';
import { getAvatarUrl } from '../systems/artAssets';

export interface ChatEntry {
  id: string;
  senderName: string;
  senderCharId: CharacterId;
  text: string;
  ts: number;
}

interface ChatBoxProps {
  locale: Locale;
  messages: ChatEntry[];
  onSend: (text: string) => void;
  /** 'desktop' = Top-Right docked live chat box; 'mobile-modal' = Full expanded chat modal */
  mode?: 'desktop' | 'mobile-modal';
  onCloseModal?: () => void;
}

const QUICK_CHAT_EMOTES = ['😄', '🔥', '🎲', '😱', '💢', '👑'];

export const ChatBox: React.FC<ChatBoxProps> = ({
  locale,
  messages,
  onSend,
  mode = 'desktop',
  onCloseModal,
}) => {
  const t = UI_STRINGS[locale];
  const [open, setOpen] = useState(true);
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (listRef.current && (open || mode === 'mobile-modal')) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length, open, mode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim().slice(0, 120);
    if (!cleaned) return;
    onSend(cleaned);
    setDraft('');
  };

  if (mode === 'mobile-modal') {
    return (
      <div
        className="modal-backdrop temple-backdrop mp-mobile-chat-backdrop"
        onClick={onCloseModal}
        data-testid="mobile-chat-modal"
      >
        <div
          className="modal-card temple-panel mp-mobile-chat-card"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="temple-corner tl" />
          <div className="temple-corner tr" />
          <div className="temple-corner bl" />
          <div className="temple-corner br" />

          <div className="modal-header">
            <h2 className="modal-title">💬 {t.chatTitle}</h2>
            <button
              type="button"
              className="pp-btn pp-btn-glass"
              style={{ padding: '6px 12px' }}
              onClick={onCloseModal}
              data-testid="mobile-chat-close"
            >
              ✕
            </button>
          </div>

          <div ref={listRef} className="mp-chat-messages mp-mobile-chat-messages">
            {messages.length === 0 ? (
              <div className="mp-chat-empty">{t.chatEmpty}</div>
            ) : (
              messages.slice(-50).map((m) => (
                <div key={m.id} className="mp-chat-msg">
                  <img
                    src={getAvatarUrl(m.senderCharId)}
                    alt={m.senderName}
                    draggable={false}
                  />
                  <div className="mp-chat-msg-body">
                    <span className="mp-chat-sender">{m.senderName}</span>
                    <span className="mp-chat-text">{m.text}</span>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="mp-chat-quick-bar">
            {QUICK_CHAT_EMOTES.map((em) => (
              <button
                key={em}
                type="button"
                className="mp-chat-quick-btn"
                onClick={() => onSend(em)}
              >
                {em}
              </button>
            ))}
          </div>

          <form className="mp-chat-form" onSubmit={handleSubmit}>
            <input
              type="text"
              className="mp-chat-input"
              value={draft}
              maxLength={120}
              placeholder={t.chatPlaceholder}
              onChange={(e) => setDraft(e.target.value)}
              data-testid="mobile-chat-input"
            />
            <button
              type="submit"
              className="mp-chat-send-btn"
              disabled={!draft.trim()}
              data-testid="mobile-chat-send-btn"
            >
              {t.chatSend}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <aside
      className={`mp-chat-box mp-chat-topright ${open ? 'open' : 'collapsed'}`}
      data-testid="mp-chat-box"
    >
      <button
        type="button"
        className="mp-chat-header"
        onClick={() => setOpen((o) => !o)}
      >
        <span>💬 {t.chatTitle}</span>
        <span>{open ? '▼' : '▲'}</span>
      </button>

      {open && (
        <>
          <div ref={listRef} className="mp-chat-messages">
            {messages.length === 0 ? (
              <div className="mp-chat-empty">{t.chatEmpty}</div>
            ) : (
              messages.slice(-40).map((m) => (
                <div key={m.id} className="mp-chat-msg">
                  <img
                    src={getAvatarUrl(m.senderCharId)}
                    alt={m.senderName}
                    draggable={false}
                  />
                  <div className="mp-chat-msg-body">
                    <span className="mp-chat-sender">{m.senderName}</span>
                    <span className="mp-chat-text">{m.text}</span>
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="mp-chat-quick-bar">
            {QUICK_CHAT_EMOTES.map((em) => (
              <button
                key={em}
                type="button"
                className="mp-chat-quick-btn"
                onClick={() => onSend(em)}
              >
                {em}
              </button>
            ))}
          </div>
          <form className="mp-chat-form" onSubmit={handleSubmit}>
            <input
              type="text"
              className="mp-chat-input"
              value={draft}
              maxLength={120}
              placeholder={t.chatPlaceholder}
              onChange={(e) => setDraft(e.target.value)}
              data-testid="mp-chat-input"
            />
            <button
              type="submit"
              className="mp-chat-send-btn"
              disabled={!draft.trim()}
              data-testid="mp-chat-send-btn"
            >
              {t.chatSend}
            </button>
          </form>
        </>
      )}
    </aside>
  );
};
