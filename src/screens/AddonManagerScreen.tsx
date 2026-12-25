import React, { useState } from 'react';
import { useApp } from '../store/AppContext';
import { fetchManifest, isTrackingAddon } from '../services/addonApi';
import { Addon } from '../types/models';
import { Icon } from '../components/NotflixIcons';

export function AddonManagerScreen() {
  const {
    addons,
    addonsLoading,
    installAddon,
    removeAddon,
    toggleAddon,
    moveAddon,
    refreshAddons,
    goBack,
    showToast,
    settings,
  } = useApp();
  const [urlInput, setUrlInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [consentPending, setConsentPending] = useState<{ url: string; addon: Addon } | null>(null);

  const handleInstall = async () => {
    const raw = urlInput.trim();
    if (!raw) return;
    setBusy(true);
    try {
      const preview = await fetchManifest(raw);
      if (isTrackingAddon(preview)) {
        setConsentPending({ url: raw, addon: preview });
        setBusy(false);
        return;
      }
      await installAddon(raw, false);
      setUrlInput('');
      showToast(`Installed "${preview.manifest.name}"`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to install add-on');
    } finally {
      setBusy(false);
    }
  };

  const hasSidebar = settings.appearance.mode === 'nuvio';

  return (
    <div className={`nf-scroll-page no-scrollbar ${hasSidebar ? 'nf-with-sidebar' : ''}`} style={{ padding: '128px 68px 120px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 20, marginBottom: 24 }}>
        <button data-focusable="true" className="nf-circle-btn" onClick={() => goBack()} aria-label="Back">
          <Icon.ArrowLeft size={26} />
        </button>
        <h1 style={{ margin: 0, fontFamily: 'var(--nf-brand-font)', fontSize: 80 }}>Add-ons Manager</h1>
      </div>

      <p style={{ color: 'var(--nf-secondary)', fontSize: 25, margin: '0 0 32px', maxWidth: 1100 }}>
        Compatible with Stremio v3 add-on manifests (<code>manifest.json</code> or <code>stremio://</code> URLs). Order determines priority during Smart Autoplay.
      </p>

      {/* Install Add-on Box */}
      <div style={{ display: 'flex', gap: 16, maxWidth: 1160, marginBottom: 38 }}>
        <input
          className="nf-text-input"
          data-focusable="true"
          placeholder="https://example.com/manifest.json"
          value={urlInput}
          onChange={(e) => setUrlInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') handleInstall(); }}
        />
        <button
          data-focusable="true"
          className="nf-btn-play accent"
          style={{ flexShrink: 0 }}
          onClick={handleInstall}
          disabled={busy}
        >
          {busy ? 'Checking…' : 'Install'}
        </button>
        <button
          data-focusable="true"
          className="nf-btn-secondary"
          style={{ flexShrink: 0 }}
          onClick={refreshAddons}
        >
          {addonsLoading ? 'Refreshing…' : 'Refresh all'}
        </button>
      </div>

      {/* Installed Add-on List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 18, maxWidth: 1280 }}>
        {addons.map((addon, idx) => (
          <div
            key={addon.baseUrl}
            style={{
              background: 'var(--nf-surface)',
              border: '2px solid var(--nf-divider)',
              borderRadius: 12,
              padding: '24px 28px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 24,
              opacity: addon.enabled ? 1 : 0.55,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 22, minWidth: 0 }}>
              {addon.manifest.logo ? (
                <img src={addon.manifest.logo} alt="" style={{ width: 68, height: 68, borderRadius: 10, objectFit: 'contain', background: '#111', padding: 6 }} />
              ) : (
                <div style={{ width: 68, height: 68, borderRadius: 10, background: 'var(--nf-surface-var)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30, fontWeight: 700 }}>
                  {addon.manifest.name.charAt(0)}
                </div>
              )}
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 28, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span>{addon.customName || addon.manifest.name}</span>
                  <span style={{ fontSize: 19, color: 'var(--nf-tertiary)' }}>v{addon.manifest.version}</span>
                  {addon.isPlaceholder && <span style={{ fontSize: 18, color: '#FFB74D' }}>Offline</span>}
                  {isTrackingAddon(addon) && <span style={{ fontSize: 18, color: 'var(--nf-accent)' }}>Tracking</span>}
                </div>
                <div style={{ fontSize: 21, color: 'var(--nf-secondary)', marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 640 }}>
                  {addon.manifest.description || addon.baseUrl}
                </div>
                <div style={{ fontSize: 18, color: 'var(--nf-tertiary)', marginTop: 6 }}>
                  {addon.manifest.catalogs?.length || 0} catalogs · Resources: {(addon.manifest.resources || []).map((r) => (typeof r === 'string' ? r : r.name)).join(', ') || 'none'}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
              <button data-focusable="true" className="nf-chip" style={{ height: 50, padding: '0 16px' }} onClick={() => moveAddon(addon.baseUrl, -1)} disabled={idx === 0}>
                ↑
              </button>
              <button data-focusable="true" className="nf-chip" style={{ height: 50, padding: '0 16px' }} onClick={() => moveAddon(addon.baseUrl, 1)} disabled={idx === addons.length - 1}>
                ↓
              </button>
              <button
                data-focusable="true"
                className={`nf-chip ${addon.enabled ? 'active' : ''}`}
                style={{ height: 50, fontSize: 20, padding: '0 20px' }}
                onClick={() => toggleAddon(addon.baseUrl)}
              >
                {addon.enabled ? 'Enabled' : 'Disabled'}
              </button>
              <button
                data-focusable="true"
                className="nf-chip"
                style={{ height: 50, fontSize: 20, padding: '0 18px', color: '#FF6B6B' }}
                onClick={() => {
                  removeAddon(addon.baseUrl);
                  showToast(`Removed "${addon.manifest.name}"`);
                }}
              >
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Explicit Tracking Add-on Consent Modal (Notflix 1.0.10 parity) */}
      {consentPending && (
        <div className="nf-modal-backdrop" onClick={() => setConsentPending(null)}>
          <div className="nf-quickpick-modal" style={{ width: 920 }} onClick={(e) => e.stopPropagation()}>
            <h2 className="nf-quickpick-title">Tracking Add-on Consent</h2>
            <p style={{ fontSize: 26, color: 'var(--nf-secondary)', margin: 0, lineHeight: 1.45 }}>
              <b style={{ color: '#fff' }}>{consentPending.addon.manifest.name}</b> requests permission to receive playback (start/pause/stop) and library events. Do you consent to sending those events to <code>{consentPending.addon.baseUrl}</code>?
            </p>
            <div style={{ display: 'flex', gap: 18 }}>
              <button
                data-focusable="true"
                className="nf-btn-play accent"
                autoFocus
                onClick={async () => {
                  await installAddon(consentPending.url, true);
                  setConsentPending(null);
                  setUrlInput('');
                  showToast('Tracking add-on installed with consent');
                }}
              >
                Allow &amp; Install
              </button>
              <button
                data-focusable="true"
                className="nf-btn-secondary"
                onClick={async () => {
                  await installAddon(consentPending.url, false);
                  setConsentPending(null);
                  setUrlInput('');
                  showToast('Installed without tracking events');
                }}
              >
                Install without tracking
              </button>
              <button data-focusable="true" className="nf-btn-secondary" onClick={() => setConsentPending(null)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
