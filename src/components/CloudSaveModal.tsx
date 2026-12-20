import React, { useRef, useState } from 'react';
import type { Locale } from '../../shared/types';
import { UI_STRINGS } from '../i18n/translations';
import {
  downloadSaveFromDrive,
  requestDriveToken,
  revokeDriveToken,
  uploadSaveToDrive,
  type CloudSyncStatus,
} from '../systems/cloudSave';
import {
  createDefaultSave,
  exportSaveJson,
  importSaveJson,
  type PartySaveData,
} from '../systems/saveManager';

interface CloudSaveModalProps {
  locale: Locale;
  save: PartySaveData;
  onUpdateSave: (next: PartySaveData) => void;
  onClose: () => void;
}

export const CloudSaveModal: React.FC<CloudSaveModalProps> = ({
  locale,
  save,
  onUpdateSave,
  onClose,
}) => {
  const t = UI_STRINGS[locale];
  const [token, setToken] = useState<string | null>(null);
  const [status, setStatus] = useState<CloudSyncStatus>('idle');
  const [message, setMessage] = useState<string>('');
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleConnect = async () => {
    setStatus('loading');
    setMessage('');
    try {
      const accessToken = await requestDriveToken(undefined, { prompt: 'consent' });
      setToken(accessToken);
      setStatus('connected');
      setMessage('Google Drive connected.');
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Connection failed.');
    }
  };

  const handleDisconnect = async () => {
    if (token) {
      await revokeDriveToken(token);
    }
    setToken(null);
    setStatus('idle');
    setMessage('');
  };

  const handleUpload = async () => {
    if (!token) return;
    setStatus('uploading');
    setMessage('');
    try {
      const res = await uploadSaveToDrive(token, save);
      setLastSyncAt(res.syncedAt);
      setStatus('success');
      setMessage('Save uploaded to Google Drive AppData.');
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Upload failed.');
    }
  };

  const handleDownload = async () => {
    if (!token) return;
    setStatus('downloading');
    setMessage('');
    try {
      const res = await downloadSaveFromDrive(token);
      if (!res.save) {
        setStatus('connected');
        setMessage('No cloud save found on Google Drive yet.');
        return;
      }
      onUpdateSave(res.save);
      setLastSyncAt(res.save.updatedAt);
      setStatus('success');
      setMessage('Cloud save downloaded and applied!');
    } catch (err) {
      setStatus('error');
      setMessage(err instanceof Error ? err.message : 'Download failed.');
    }
  };

  const handleExport = () => {
    const blob = new Blob([exportSaveJson(save)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pantheon-party-save.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const res = importSaveJson(text);
    if (res.ok) {
      onUpdateSave(res.save);
      setStatus('success');
      setMessage('Local JSON backup imported!');
    } else {
      setStatus('error');
      setMessage(res.error);
    }
    e.target.value = '';
  };

  const handleReset = () => {
    const fresh = createDefaultSave();
    fresh.locale = save.locale;
    fresh.muted = save.muted;
    onUpdateSave(fresh);
    setStatus('idle');
    setMessage('Local career stats reset.');
  };

  return (
    <div className="modal-backdrop" onClick={onClose} data-testid="cloud-save-modal">
      <div
        className="modal-card"
        style={{ maxWidth: 560 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2 className="modal-title">☁️ {t.cloudTitle}</h2>
          <button
            type="button"
            className="pp-btn pp-btn-glass"
            style={{ padding: '6px 12px' }}
            onClick={onClose}
          >
            ✕
          </button>
        </div>

        <p style={{ margin: 0, fontSize: 13, color: '#cfc8eb', lineHeight: 1.5 }}>
          {t.cloudSub}
        </p>

        {/* Career Summary Box */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 10,
            padding: 12,
            borderRadius: 14,
            background: 'rgba(255,255,255,0.05)',
            border: '1px solid rgba(255,255,255,0.1)',
            textAlign: 'center',
          }}
        >
          <div>
            <div style={{ fontSize: 11, color: '#b6aed4' }}>{t.careerMatches}</div>
            <div style={{ fontSize: 20, fontWeight: 900, color: '#ffeaa7' }}>
              {save.career.matchesPlayed}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: '#b6aed4' }}>{t.careerWins}</div>
            <div style={{ fontSize: 20, fontWeight: 900, color: '#5ef2a8' }}>
              {save.career.wins}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11, color: '#b6aed4' }}>{t.careerCoins}</div>
            <div style={{ fontSize: 20, fontWeight: 900, color: '#fbbf24' }}>
              {save.career.totalCoinsEarned}
            </div>
          </div>
        </div>

        {/* Google Drive Sync Buttons */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {!token ? (
            <button
              type="button"
              className="pp-btn pp-btn-cyan"
              onClick={handleConnect}
              disabled={status === 'loading'}
            >
              🔗 {t.cloudConnect}
            </button>
          ) : (
            <>
              <button
                type="button"
                className="pp-btn pp-btn-gold"
                onClick={handleUpload}
                disabled={status === 'uploading' || status === 'downloading'}
              >
                ⬆️ {t.cloudUpload}
              </button>
              <button
                type="button"
                className="pp-btn pp-btn-violet"
                onClick={handleDownload}
                disabled={status === 'uploading' || status === 'downloading'}
              >
                ⬇️ {t.cloudDownload}
              </button>
              <button
                type="button"
                className="pp-btn pp-btn-glass"
                onClick={handleDisconnect}
              >
                {t.cloudDisconnect}
              </button>
            </>
          )}
        </div>

        <div style={{ fontSize: 12, color: '#b6aed4' }}>
          {t.cloudLastSync}:{' '}
          <strong>
            {lastSyncAt ? new Date(lastSyncAt).toLocaleString() : t.cloudNever}
          </strong>
        </div>

        {message && (
          <div
            style={{
              padding: '8px 12px',
              borderRadius: 10,
              fontSize: 12,
              fontWeight: 700,
              background:
                status === 'error'
                  ? 'rgba(255, 77, 109, 0.18)'
                  : 'rgba(94, 242, 168, 0.15)',
              color: status === 'error' ? '#fda4af' : '#6ee7b7',
              border: `1px solid ${status === 'error' ? 'rgba(255,77,109,0.45)' : 'rgba(94,242,168,0.4)'}`,
            }}
          >
            {message}
          </div>
        )}

        {/* Offline JSON Backup */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, paddingTop: 6, borderTop: '1px solid rgba(255,255,255,0.1)' }}>
          <button type="button" className="pp-btn pp-btn-glass" onClick={handleExport}>
            💾 {t.cloudExport}
          </button>
          <button
            type="button"
            className="pp-btn pp-btn-glass"
            onClick={() => fileInputRef.current?.click()}
          >
            📂 {t.cloudImport}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={handleImportFile}
          />
          <button
            type="button"
            className="pp-btn pp-btn-crimson"
            style={{ marginLeft: 'auto' }}
            onClick={handleReset}
          >
            🗑️ {t.cloudReset}
          </button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button type="button" className="pp-btn pp-btn-gold" onClick={onClose}>
            {t.cloudClose}
          </button>
        </div>
      </div>
    </div>
  );
};
