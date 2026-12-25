import React from 'react';
import { useApp } from '../store/AppContext';

export function DownloadsScreen() {
  const { navigate, settings } = useApp();
  const hasSidebar = settings.appearance.mode === 'nuvio';

  return (
    <div className={`nf-scroll-page no-scrollbar ${hasSidebar ? 'nf-with-sidebar' : ''}`} style={{ padding: '128px 68px 120px' }}>
      <h1 style={{ margin: '0 0 18px', fontFamily: 'var(--nf-brand-font)', fontSize: 82 }}>Downloads</h1>

      <div
        style={{
          background: 'var(--nf-surface)',
          border: '2px solid var(--nf-divider)',
          borderRadius: 16,
          padding: 44,
          maxWidth: 1060,
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
        }}
      >
        <div style={{ fontSize: 34, fontWeight: 600 }}>Offline downloads are restricted by LG webOS</div>
        <p style={{ margin: 0, fontSize: 26, lineHeight: 1.48, color: 'var(--nf-secondary)' }}>
          Per LG&apos;s official webOS TV platform policy, packaged web applications installed via standard Developer Mode (non-rooted) cannot save media files to persistent TV storage readable by the hardware <code>&lt;video&gt;</code> player, and background download daemons are restricted.
        </p>
        <p style={{ margin: 0, fontSize: 24, lineHeight: 1.45, color: 'var(--nf-tertiary)' }}>
          For instant playback without downloading, configure a direct HTTPS Stremio add-on, a home media server (Jellyfin / Emby / Plex), or a Debrid account (TorBox / Premiumize / Real-Debrid) in Settings.
        </p>
        <div style={{ display: 'flex', gap: 18, marginTop: 10 }}>
          <button
            data-focusable="true"
            className="nf-btn-play accent"
            autoFocus
            onClick={() => navigate({ name: 'settings', initialSection: 'ACCOUNTS' })}
          >
            Configure Debrid / Servers
          </button>
          <button
            data-focusable="true"
            className="nf-btn-secondary"
            onClick={() => navigate({ name: 'library' })}
          >
            Go to My list
          </button>
        </div>
      </div>
    </div>
  );
}
