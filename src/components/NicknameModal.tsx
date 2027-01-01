import React, { useState } from 'react';
import type { Locale } from '../../shared/types';
import { generateRandomNickname } from '../systems/nickname';
import { partyAudio } from '../systems/audio';

interface NicknameModalProps {
  locale: Locale;
  initialName?: string;
  onConfirm: (nickname: string) => void;
}

const COPY: Record<
  Locale,
  {
    title: string;
    subtitle: string;
    placeholder: string;
    randomBtn: string;
    confirmBtn: string;
    hint: string;
  }
> = {
  'zh-TW': {
    title: '歡迎來到星界派對！',
    subtitle: '請設定你的星界暱稱，將顯示於對戰 HUD、戰報、決鬥與多人聊天室中。',
    placeholder: '輸入暱稱（最多 16 字）',
    randomBtn: '🎲 隨機生成',
    confirmBtn: '✨ 確認進入大廳',
    hint: '之後隨時可點擊上方個人檔案按鈕修改暱稱',
  },
  en: {
    title: 'Welcome to Pantheon Party!',
    subtitle: 'Choose your Astral Nickname for HUD, battle log, duels, and live multiplayer chat.',
    placeholder: 'Enter nickname (max 16 chars)',
    randomBtn: '🎲 Random',
    confirmBtn: '✨ Enter Lobby',
    hint: 'You can change your nickname anytime in Player Profile',
  },
  ja: {
    title: 'パンテオンパーティーへようこそ！',
    subtitle: '対局HUD・戦報・決闘・マルチチャットに表示されるニックネームを設定しましょう。',
    placeholder: 'ニックネーム入力（最大16文字）',
    randomBtn: '🎲 ランダム生成',
    confirmBtn: '✨ ロビーへ入る',
    hint: 'プロフィールボタンからいつでも変更できます',
  },
};

export const NicknameModal: React.FC<NicknameModalProps> = ({
  locale,
  initialName = '',
  onConfirm,
}) => {
  const c = COPY[locale];
  const [name, setName] = useState(() => initialName.trim() || generateRandomNickname(locale));

  const handleRandom = () => {
    partyAudio.unlock();
    partyAudio.playSfx('dice');
    setName(generateRandomNickname(locale));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    partyAudio.unlock();
    partyAudio.playSfx('levelup');
    const cleaned = name.trim().slice(0, 16) || generateRandomNickname(locale);
    onConfirm(cleaned);
  };

  return (
    <div className="modal-backdrop temple-backdrop nickname-modal-backdrop" data-testid="nickname-setup-modal">
      <form
        className="modal-card temple-panel nickname-modal-card"
        onSubmit={handleSubmit}
      >
        <div className="temple-corner tl" />
        <div className="temple-corner tr" />
        <div className="temple-corner bl" />
        <div className="temple-corner br" />

        <div className="nickname-modal-emblem">✦</div>
        <h2 className="modal-title nickname-modal-title">{c.title}</h2>
        <p className="nickname-modal-sub">{c.subtitle}</p>

        <div className="nickname-input-row">
          <input
            type="text"
            className="nickname-input"
            value={name}
            maxLength={16}
            placeholder={c.placeholder}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            data-testid="nickname-input"
          />
          <button
            type="button"
            className="pp-btn pp-btn-violet nickname-random-btn"
            onClick={handleRandom}
            data-testid="nickname-random-btn"
          >
            {c.randomBtn}
          </button>
        </div>

        <button
          type="submit"
          className="pp-btn pp-btn-gold nickname-confirm-btn"
          data-testid="nickname-confirm-btn"
        >
          {c.confirmBtn}
        </button>

        <div className="nickname-modal-hint">{c.hint}</div>
      </form>
    </div>
  );
};
