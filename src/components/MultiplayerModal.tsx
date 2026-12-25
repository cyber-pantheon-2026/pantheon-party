import React, { useEffect, useState } from 'react';
import { CHARACTER_LIST, getCharacterDef } from '../../shared/index';
import type {
  CharacterId,
  LevelUpCostMultiplier,
  Locale,
  MapId,
  MatchSettings,
} from '../../shared/types';
import { UI_STRINGS, fmt, pickText } from '../i18n/translations';
import type {
  RealtimeConnectionState,
  RealtimeRoom,
} from '../net/partyRealtime';
import { getAvatarUrl } from '../systems/artAssets';
import { partyAudio } from '../systems/audio';

interface MultiplayerModalProps {
  locale: Locale;
  selectedCharacter: CharacterId;
  playerName: string;
  connState: RealtimeConnectionState;
  pingMs: number | null;
  socketId: string | null;
  room: RealtimeRoom | null;
  mySeatIndex: number | null;
  busy: boolean;
  errorText: string | null;
  infoText: string | null;
  infoTone?: 'info' | 'warning';
  qmSearching: boolean;
  qmRemainingSec: number;
  qmTotalSec: number;
  matchSettings: MatchSettings;
  onChangeMatchSettings: (next: MatchSettings) => void;
  onChangePlayerName: (name: string) => void;
  onSelectCharacter: (id: CharacterId) => void;
  onCreateRoom: (nickname: string, isPublic: boolean) => void;
  onJoinRoom: (code: string, nickname: string) => void;
  onQuickMatch: (nickname: string) => void;
  onCancelQuickMatch: () => void;
  onToggleVisibility: (nextIsPublic: boolean) => void;
  onKickPlayer: (targetSocketId: string | null, seatIndex: number) => void;
  onToggleReady: (nextReady: boolean) => void;
  onStartMatch: () => void;
  onLeaveRoom: () => void;
  onFallbackSolo: () => void;
  onClearError: () => void;
  onClearInfo: () => void;
  onClose: () => void;
}

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  locale,
  selectedCharacter,
  playerName,
  connState,
  pingMs,
  socketId,
  room,
  mySeatIndex,
  busy,
  errorText,
  infoText,
  infoTone = 'info',
  qmSearching,
  qmRemainingSec,
  qmTotalSec,
  matchSettings,
  onChangeMatchSettings,
  onChangePlayerName,
  onSelectCharacter,
  onCreateRoom,
  onJoinRoom,
  onQuickMatch,
  onCancelQuickMatch,
  onToggleVisibility,
  onKickPlayer,
  onToggleReady,
  onStartMatch,
  onLeaveRoom,
  onFallbackSolo,
  onClearError,
  onClearInfo,
  onClose,
}) => {
  const t = UI_STRINGS[locale];
  const defaultCharName = pickText(getCharacterDef(selectedCharacter).name, locale);
  const [nicknameInput, setNicknameInput] = useState<string>(
    playerName.trim() || defaultCharName,
  );
  const [codeInput, setCodeInput] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [createIsPublic, setCreateIsPublic] = useState<boolean>(true);

  // Sync default name if user hasn't customized one yet
  useEffect(() => {
    if (!playerName.trim()) {
      setNicknameInput(defaultCharName);
    }
  }, [defaultCharName, playerName]);

  const effectiveNickname = (nicknameInput.trim() || defaultCharName).slice(0, 16);

  const isHost = Boolean(room && socketId && room.hostId === socketId);
  const isLobbyPhase = Boolean(
    room && (room.status === 'lobby' || room.status === 'waiting'),
  );
  const qmProgressPct = Math.max(
    0,
    Math.min(100, (qmRemainingSec / Math.max(1, qmTotalSec)) * 100),
  );
  const mySeat =
    room && mySeatIndex !== null
      ? room.seats.find((s) => s.seatIndex === mySeatIndex) ?? null
      : room && socketId
        ? room.seats.find((s) => s.socketId === socketId) ?? null
        : null;

  const pingDot =
    connState !== 'connected'
      ? connState === 'connecting' || connState === 'reconnecting'
        ? '🟡'
        : '🔴'
      : pingMs !== null && pingMs > 380
        ? '🟡'
        : '🟢';

  const connLabel =
    connState === 'connected'
      ? pingMs !== null
        ? `${pingMs}ms`
        : t.mpConnected
      : connState === 'reconnecting'
        ? t.mpReconnecting
        : connState === 'connecting'
          ? t.mpConnecting
          : t.mpDisconnected;

  const handleCopyCode = async () => {
    if (!room) return;
    partyAudio.playSfx('click');
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback copy via temporary input
      const el = document.createElement('input');
      el.value = room.code;
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleSubmitJoin = (e: React.FormEvent) => {
    e.preventDefault();
    onClearError();
    const cleaned = codeInput.trim().toUpperCase();
    onChangePlayerName(effectiveNickname);
    onJoinRoom(cleaned, effectiveNickname);
  };

  return (
    <div
      className="modal-backdrop mp-modal-backdrop"
      data-testid="multiplayer-modal"
      onClick={() => {
        if (!room && !qmSearching) onClose();
      }}
    >
      <div
        className="modal-card mp-modal-card"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="mp-modal-header">
          <div className="mp-header-title-col">
            <h2 className="modal-title">🌐 {t.mpTitle}</h2>
            <p className="mp-header-sub">{t.mpSubtitle}</p>
          </div>

          <div className="mp-header-right">
            <span
              className={`mp-conn-pill state-${connState}`}
              data-testid="mp-ping-badge"
            >
              <span>{pingDot}</span>
              <span>{connLabel}</span>
            </span>
            <button
              type="button"
              className="pp-btn pp-btn-glass mp-close-btn"
              onClick={() => {
                partyAudio.playSfx('click');
                if (room) {
                  onLeaveRoom();
                }
                onClose();
              }}
              aria-label={t.mpClose}
              data-testid="mp-close-btn"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Friendly Error Toast + Solo Fallback */}
        {errorText && (
          <div className="mp-error-toast" role="alert" data-testid="mp-error-toast">
            <div className="mp-error-msg">⚠️ {errorText}</div>
            <div className="mp-error-actions">
              <button
                type="button"
                className="pp-btn pp-btn-gold mp-btn-sm"
                onClick={onFallbackSolo}
                data-testid="mp-fallback-solo-btn"
              >
                🎲 {t.mpFallbackSolo}
              </button>
              <button
                type="button"
                className="pp-btn pp-btn-glass mp-btn-sm"
                onClick={onClearError}
              >
                ✕
              </button>
            </div>
          </div>
        )}

        {/* Friendly Info / Kicked Toast Banner */}
        {infoText && (
          <div
            className={`mp-info-toast tone-${infoTone}`}
            role="status"
            data-testid="mp-info-toast"
          >
            <div className="mp-info-msg">
              {infoTone === 'warning' ? '🚪' : '✨'} {infoText}
            </div>
            <button
              type="button"
              className="pp-btn pp-btn-glass mp-btn-sm"
              onClick={onClearInfo}
              aria-label={t.mpClose}
            >
              ✕
            </button>
          </div>
        )}

        {/* STAGE A: CREATE / JOIN / QUICK MATCH */}
        {!room ? (
          <div className="mp-entry-body">
            {/* Nickname + Quick Character Row */}
            <div className="mp-profile-row">
              <label className="mp-field">
                <span className="mp-field-label">{t.mpNicknameLabel}</span>
                <input
                  type="text"
                  className="mp-input"
                  value={nicknameInput}
                  maxLength={16}
                  placeholder={t.mpNicknamePlaceholder}
                  onChange={(e) => {
                    setNicknameInput(e.target.value);
                    onChangePlayerName(e.target.value);
                  }}
                  data-testid="mp-nickname-input"
                />
              </label>

              <div className="mp-char-strip-wrap">
                <span className="mp-field-label">{t.mpSwitchCharLabel}</span>
                <div className="mp-char-strip">
                  {CHARACTER_LIST.map((ch) => {
                    const active = ch.id === selectedCharacter;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        className={`mp-char-pip ${active ? 'active' : ''}`}
                        style={active ? { borderColor: ch.accentColor } : undefined}
                        onClick={() => onSelectCharacter(ch.id)}
                        title={pickText(ch.name, locale)}
                        data-testid={`mp-pre-char-${ch.id}`}
                      >
                        <img
                          src={getAvatarUrl(ch.id)}
                          alt={pickText(ch.name, locale)}
                          draggable={false}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Quick Match Live Countdown Card */}
            {qmSearching && (
              <div
                className="mp-qm-card"
                role="status"
                data-testid="mp-quickmatch-searching"
              >
                <div className="mp-qm-top">
                  <div className="mp-qm-lead">
                    <span className="mp-qm-pulse" aria-hidden="true">
                      ⚡
                    </span>
                    <span className="mp-qm-text">
                      {fmt(t.mpQmSearching, {
                        sec: qmRemainingSec,
                        total: qmTotalSec,
                      })}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="pp-btn pp-btn-crimson mp-btn-sm mp-qm-cancel-btn"
                    onClick={() => {
                      partyAudio.playSfx('click');
                      onCancelQuickMatch();
                    }}
                    data-testid="mp-cancel-quickmatch-btn"
                  >
                    ✕ {t.mpQmCancel}
                  </button>
                </div>
                <div className="mp-qm-bar-track" aria-hidden="true">
                  <div
                    className="mp-qm-bar-fill"
                    style={{ width: `${qmProgressPct}%` }}
                  />
                </div>
              </div>
            )}

            {/* Pre-Create Room Visibility Toggle */}
            <div
              className="mp-visibility-bar"
              data-testid="mp-pre-visibility-toggle"
            >
              <div className="mp-vis-label-col">
                <span className="mp-field-label">{t.mpVisibilityLabel}</span>
                <span className="mp-vis-hint">
                  {createIsPublic ? t.mpPublicRoomHint : t.mpPrivateRoomHint}
                </span>
              </div>
              <div className="mp-vis-segmented" role="radiogroup" aria-label={t.mpVisibilityLabel}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={createIsPublic}
                  className={`mp-vis-opt ${createIsPublic ? 'active public' : ''}`}
                  disabled={busy || qmSearching}
                  onClick={() => {
                    partyAudio.playSfx('click');
                    setCreateIsPublic(true);
                  }}
                  data-testid="mp-pre-public-btn"
                >
                  🌐 {t.mpPublicRoom}
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={!createIsPublic}
                  className={`mp-vis-opt ${!createIsPublic ? 'active private' : ''}`}
                  disabled={busy || qmSearching}
                  onClick={() => {
                    partyAudio.playSfx('click');
                    setCreateIsPublic(false);
                  }}
                  data-testid="mp-pre-private-btn"
                >
                  🔒 {t.mpPrivateRoom}
                </button>
              </div>
            </div>

            {/* Primary Actions Grid */}
            <div className="mp-actions-grid">
              <button
                type="button"
                className="mp-action-card create"
                disabled={busy || qmSearching}
                onClick={() => {
                  partyAudio.unlock();
                  partyAudio.playSfx('click');
                  onClearError();
                  onClearInfo();
                  onChangePlayerName(effectiveNickname);
                  onCreateRoom(effectiveNickname, createIsPublic);
                }}
                data-testid="mp-create-room-btn"
              >
                <span className="mp-action-icon">{createIsPublic ? '✨' : '🔒'}</span>
                <span className="mp-action-title">{t.mpCreateRoom}</span>
                <span className="mp-action-sub">
                  {createIsPublic ? t.mpCreateRoomSub : t.mpCreateRoomPrivateSub}
                </span>
              </button>

              <button
                type="button"
                className="mp-action-card quick"
                disabled={busy || qmSearching}
                onClick={() => {
                  partyAudio.unlock();
                  partyAudio.playSfx('click');
                  onClearError();
                  onClearInfo();
                  onChangePlayerName(effectiveNickname);
                  onQuickMatch(effectiveNickname);
                }}
                data-testid="mp-quick-match-btn"
              >
                <span className="mp-action-icon">⚡</span>
                <span className="mp-action-title">{t.mpQuickMatch}</span>
                <span className="mp-action-sub">{t.mpQuickMatchSub}</span>
              </button>
            </div>

            {/* Join by 5-Char Code Form */}
            <form className="mp-join-box" onSubmit={handleSubmitJoin}>
              <div className="mp-field-label">🔑 {t.mpJoinRoom}</div>
              <div className="mp-join-row">
                <input
                  type="text"
                  className="mp-input mp-code-input"
                  value={codeInput}
                  maxLength={5}
                  disabled={busy || qmSearching}
                  placeholder={t.mpRoomCodePlaceholder}
                  onChange={(e) =>
                    setCodeInput(
                      e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''),
                    )
                  }
                  data-testid="mp-room-code-input"
                />
                <button
                  type="submit"
                  className="pp-btn pp-btn-cyan mp-join-submit"
                  disabled={busy || qmSearching || codeInput.trim().length < 4}
                  data-testid="mp-join-room-btn"
                >
                  🚀 {t.mpJoinBtn}
                </button>
              </div>
            </form>

            {/* Footer Fallback */}
            <div className="mp-entry-footer">
              <button
                type="button"
                className="pp-btn pp-btn-glass"
                onClick={onFallbackSolo}
              >
                🎲 {t.mpFallbackSolo}
              </button>
            </div>
          </div>
        ) : (
          /* STAGE B: LIVE 4-SEAT ROOM ROSTER */
          <div className="mp-room-body" data-testid="mp-room-roster">
            {/* Room Code Banner */}
            <div className="mp-room-banner">
              <div className="mp-code-group">
                <span className="mp-code-caption">{t.mpRoomCodeLabel}</span>
                <span className="mp-code-value" data-testid="mp-active-room-code">
                  {room.code}
                </span>
              </div>

              <div className="mp-banner-right">
                {isHost && isLobbyPhase ? (
                  <button
                    type="button"
                    className={`mp-room-vis-pill clickable ${room.isPublic ? 'is-public' : 'is-private'}`}
                    disabled={busy}
                    title={t.mpToggleVisibilityTip}
                    onClick={() => {
                      partyAudio.playSfx('click');
                      onToggleVisibility(!room.isPublic);
                    }}
                    data-testid="mp-room-visibility-toggle"
                    data-visibility={room.isPublic ? 'public' : 'private'}
                  >
                    <span>{room.isPublic ? '🌐' : '🔒'}</span>
                    <span>{room.isPublic ? t.mpPublicRoom : t.mpPrivateRoom}</span>
                    <span className="mp-vis-swap" aria-hidden="true">
                      ⇄
                    </span>
                  </button>
                ) : (
                  <span
                    className={`mp-room-vis-pill ${room.isPublic ? 'is-public' : 'is-private'}`}
                    data-testid="mp-room-visibility-badge"
                    data-visibility={room.isPublic ? 'public' : 'private'}
                  >
                    <span>{room.isPublic ? '🌐' : '🔒'}</span>
                    <span>{room.isPublic ? t.mpPublicRoom : t.mpPrivateRoom}</span>
                  </span>
                )}
                <span className="mp-humans-chip">
                  👥 {fmt(t.mpHumansCount, { n: room.humanCount })}
                </span>
                <button
                  type="button"
                  className={`pp-btn ${copied ? 'pp-btn-emerald' : 'pp-btn-gold'} mp-copy-btn`}
                  onClick={handleCopyCode}
                  data-testid="mp-copy-code-btn"
                >
                  {copied ? `✓ ${t.mpCopied}` : `📋 ${t.mpCopyCode}`}
                </button>
              </div>
            </div>

            {/* 4-Seat Roster (P1..P4) */}
            <div className="mp-seats-grid">
              {room.seats.map((seat) => {
                const isHuman = !seat.isBot && seat.connected && Boolean(seat.socketId);
                const isSeatHost = isHuman && seat.socketId === room.hostId;
                const isMe = isHuman && seat.socketId === socketId;
                const charDef = getCharacterDef(seat.characterId);

                return (
                  <div
                    key={seat.seatIndex}
                    className={`mp-seat-card ${isHuman ? 'human' : 'ai-fill'} ${isMe ? 'is-me' : ''}`}
                    style={
                      isHuman
                        ? { borderColor: `${charDef.accentColor}99` }
                        : undefined
                    }
                    data-testid={`mp-seat-${seat.seatIndex}`}
                  >
                    <div className="mp-seat-top">
                      <span className="mp-seat-num">
                        {fmt(t.mpSeatLabel, { n: seat.seatIndex + 1 })}
                      </span>
                      <div className="mp-seat-badges">
                        {isSeatHost && (
                          <span className="mp-badge host">👑 {t.mpHostBadge}</span>
                        )}
                        {isMe && (
                          <span className="mp-badge you">{t.youBadge}</span>
                        )}
                        {isHuman ? (
                          <span
                            className={`mp-badge ${seat.ready || isSeatHost ? 'ready' : 'waiting'}`}
                          >
                            {seat.ready || isSeatHost
                              ? `✓ ${t.mpReadyBadge}`
                              : t.mpWaitingBadge}
                          </span>
                        ) : (
                          <span className="mp-badge ai">🤖 {t.mpAiAutoFill}</span>
                        )}
                      </div>
                    </div>

                    {isHuman ? (
                      <div className="mp-seat-content">
                        <div className="mp-seat-avatar-wrap">
                          <img
                            src={getAvatarUrl(seat.characterId)}
                            alt={pickText(charDef.name, locale)}
                            draggable={false}
                          />
                          <span className="mp-online-dot" aria-hidden="true" />
                        </div>
                        <div className="mp-seat-meta">
                          <div className="mp-seat-name">
                            {seat.name || pickText(charDef.name, locale)}
                          </div>
                          <div
                            className="mp-seat-char"
                            style={{ color: charDef.accentColor }}
                          >
                            {pickText(charDef.name, locale)}
                          </div>
                        </div>
                        {isHost && isLobbyPhase && !isSeatHost && (
                          <button
                            type="button"
                            className="mp-kick-btn"
                            disabled={busy}
                            onClick={() => {
                              partyAudio.playSfx('click');
                              onKickPlayer(seat.socketId, seat.seatIndex);
                            }}
                            data-testid={`mp-kick-btn-${seat.seatIndex}`}
                          >
                            {t.mpKickBtn}
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="mp-seat-content empty">
                        <div className="mp-seat-ai-icon">🤖</div>
                        <div className="mp-seat-meta">
                          <div className="mp-seat-name ai">{t.mpAiAutoFill}</div>
                          <div className="mp-seat-char muted">
                            {t.mpAiAutoFillDesc}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Live Character Switcher inside Room */}
            <div className="mp-room-char-row">
              <span className="mp-field-label">✨ {t.mpSwitchCharLabel}</span>
              <div className="mp-room-char-grid">
                {CHARACTER_LIST.map((ch) => {
                  const isMine = (mySeat?.characterId ?? selectedCharacter) === ch.id;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      className={`mp-room-char-btn ${isMine ? 'selected' : ''}`}
                      style={isMine ? { borderColor: ch.accentColor } : undefined}
                      disabled={busy}
                      onClick={() => onSelectCharacter(ch.id)}
                      data-testid={`mp-room-char-${ch.id}`}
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
            </div>

            {/* Room Custom Match Settings (Host Editable / Guest Read-Only) */}
            <div className="mp-room-settings-bar" data-testid="mp-room-settings">
              <div className="mp-room-settings-group">
                <span className="mp-field-label">🗺️ {t.mapSelectLabel}</span>
                <div className="mp-room-pills">
                  {(['starlight-temple', 'quantum-lab'] as MapId[]).map((mId) => (
                    <button
                      key={mId}
                      type="button"
                      disabled={!isHost || busy}
                      className={`mp-mini-pill ${matchSettings.mapId === mId ? 'active' : ''}`}
                      onClick={() => {
                        partyAudio.playSfx('click');
                        onChangeMatchSettings({ ...matchSettings, mapId: mId });
                      }}
                    >
                      {mId === 'quantum-lab' ? `⚛️ ${t.mapQuantum}` : `🏛️ ${t.mapStarlight}`}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mp-room-settings-group">
                <span className="mp-field-label">🧥 {t.bossToggleLabel}</span>
                <div className="mp-room-pills">
                  <button
                    type="button"
                    disabled={!isHost || busy}
                    className={`mp-mini-pill ${matchSettings.bossEnabled ? 'active' : ''}`}
                    onClick={() => {
                      partyAudio.playSfx('click');
                      onChangeMatchSettings({ ...matchSettings, bossEnabled: !matchSettings.bossEnabled });
                    }}
                  >
                    {matchSettings.bossEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>

              <div className="mp-room-settings-group">
                <span className="mp-field-label">⭐ {t.starCostMultLabel}</span>
                <div className="mp-room-pills">
                  {([0.5, 1, 2, 3] as LevelUpCostMultiplier[]).map((mult) => (
                    <button
                      key={mult}
                      type="button"
                      disabled={!isHost || busy}
                      className={`mp-mini-pill ${matchSettings.levelUpCostMultiplier === mult ? 'active' : ''}`}
                      onClick={() => {
                        partyAudio.playSfx('click');
                        onChangeMatchSettings({ ...matchSettings, levelUpCostMultiplier: mult });
                      }}
                    >
                      {mult}x
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Room Footer Actions */}
            <div className="mp-room-footer">
              <button
                type="button"
                className="pp-btn pp-btn-glass"
                disabled={busy}
                onClick={() => {
                  partyAudio.playSfx('click');
                  onLeaveRoom();
                }}
                data-testid="mp-leave-room-btn"
              >
                ← {t.mpLeaveRoom}
              </button>

              <div className="mp-room-footer-right">
                {!isHost && (
                  <button
                    type="button"
                    className={`pp-btn ${mySeat?.ready ? 'pp-btn-emerald' : 'pp-btn-violet'}`}
                    disabled={busy}
                    onClick={() => {
                      partyAudio.playSfx('click');
                      onToggleReady(!mySeat?.ready);
                    }}
                    data-testid="mp-ready-btn"
                  >
                    {mySeat?.ready ? `✓ ${t.mpCancelReady}` : `⚡ ${t.mpToggleReady}`}
                  </button>
                )}

                {isHost ? (
                  <div className="mp-start-col">
                    <button
                      type="button"
                      className="pp-btn pp-btn-gold mp-start-btn"
                      disabled={busy}
                      onClick={() => {
                        partyAudio.unlock();
                        partyAudio.playSfx('skill');
                        onStartMatch();
                      }}
                      data-testid="mp-start-match-btn"
                    >
                      🎲 {t.mpStartMatch}
                    </button>
                    <span className="mp-start-hint">{t.mpStartMatchHint}</span>
                  </div>
                ) : (
                  <div className="mp-waiting-pill" data-testid="mp-waiting-host">
                    ⏳ {t.mpWaitingHost}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
