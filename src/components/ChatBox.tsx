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
}

export const ChatBox: React.FC<ChatBoxProps> = ({
  locale,
  messages,
  onSend,
}) => {
  const t = UI_STRINGS[locale];
  const [open, setOpen] = useState(true);
  const [draft, setDraft] = useState('');
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (listRef.current && open) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages.length, open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draft.trim().slice(0, 120);
    if (!cleaned) return;
    onSend(cleaned);
    setDraft('');
  };

  return (
    <aside
      className={`mp-chat-box ${open ? 'open' : 'collapsed'}`}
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
