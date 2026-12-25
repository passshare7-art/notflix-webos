import React, { useMemo, useState } from 'react';
import { useApp } from '../store/AppContext';
import { SUPPORTED_LANGUAGES } from '../services/i18n';
import { CODEC_COMPATIBILITY_MATRIX, probeBrowserCapabilities } from '../platform/codecs';
import { testDebridKey } from '../services/debrid';
import { traktRequestDeviceCode, traktPollDeviceToken, traktGetUser, simklStartPin, simklPollPin, simklGetUser } from '../services/integrations';
import { nuvioPasswordSignIn } from '../services/nuvioAuth';
import { exportAllData, importAllData } from '../platform/storage';
import { AppFont, AspectMode, AutoPlayMode, CardOpening, CardSize, MediaServerConfig, NotflixAccentPreset, PlayerEngine } from '../types/models';

type Section = 'PROFILE' | 'PLAYBACK' | 'SUBTITLES' | 'HOME' | 'ACCOUNTS' | 'ADDONS' | 'SYSTEM';

const SECTIONS: Array<{ id: Section; label: string }> = [
  { id: 'PROFILE', label: 'Profile & Appearance' },
  { id: 'PLAYBACK', label: 'Playback & Player' },
  { id: 'SUBTITLES', label: 'Subtitles' },
  { id: 'HOME', label: 'Home & Motion' },
  { id: 'ACCOUNTS', label: 'Accounts & Keys' },
  { id: 'ADDONS', label: 'Add-ons' },
  { id: 'SYSTEM', label: 'System & Codecs' },
];

const ACCENTS: NotflixAccentPreset[] = ['RED', 'BLUE', 'GREEN', 'PURPLE', 'ORANGE', 'PINK'];

function ToggleRow({ title, subtitle, value, onToggle }: { title: string; subtitle?: string; value: boolean; onToggle: () => void }) {
  return (
    <button data-focusable="true" className="nf-setting-row" onClick={onToggle}>
      <div>
        <div style={{ fontSize: 28, fontWeight: 500 }}>{title}</div>
        {subtitle && <div style={{ fontSize: 21, color: 'var(--nf-secondary)', marginTop: 4 }}>{subtitle}</div>}
      </div>
      <div className={`nf-toggle ${value ? 'on' : ''}`} />
    </button>
  );
}

export function SettingsScreen({ initialSection = 'PROFILE' }: { initialSection?: string }) {
  const {
    settings,
    updateSettings,
    addons,
    hiddenTitles,
    unhideTitle,
    navigate,
    serviceInfo,
    showToast,
    sound,
  } = useApp();

  const [section, setSection] = useState<Section>((SECTIONS.some((s) => s.id === initialSection) ? initialSection : 'PROFILE') as Section);
  const [traktCode, setTraktCode] = useState<{ user_code: string; verification_url: string; device_code: string } | null>(null);
  const [simklCode, setSimklCode] = useState<{ user_code: string; verification_url: string } | null>(null);
  const [newServer, setNewServer] = useState<{ type: 'jellyfin' | 'emby' | 'plex'; name: string; baseUrl: string; accessToken: string }>({
    type: 'jellyfin', name: '', baseUrl: '', accessToken: '',
  });
  const [nuvioEmail, setNuvioEmail] = useState('');
  const [nuvioPass, setNuvioPass] = useState('');
  const [backupText, setBackupText] = useState('');

  const browserCaps = useMemo(() => probeBrowserCapabilities(), []);
  const hasSidebar = settings.appearance.mode === 'nuvio';

  const startTraktAuth = async () => {
    const cid = settings.integrations.traktClientId.trim();
    if (!cid) {
      showToast('Enter your Trakt Client ID first');
      return;
    }
    try {
      const code = await traktRequestDeviceCode(cid);
      setTraktCode(code);
      const timer = window.setInterval(async () => {
        const res = await traktPollDeviceToken(cid, settings.integrations.traktClientSecret.trim(), code.device_code);
        if (res.status === 'approved' && res.token) {
          window.clearInterval(timer);
          const user = await traktGetUser(cid, res.token.access_token);
          updateSettings((s) => ({
            ...s,
            integrations: {
              ...s.integrations,
              traktAccessToken: res.token.access_token,
              traktRefreshToken: res.token.refresh_token || '',
              traktUsername: user?.username || 'Connected',
              traktExpiresAt: Date.now() + (res.token.expires_in || 7776000) * 1000,
            },
          }));
          setTraktCode(null);
          showToast('Trakt connected!');
        } else if (res.status === 'expired' || res.status === 'denied') {
          window.clearInterval(timer);
          setTraktCode(null);
          showToast(`Trakt sign-in ${res.status}`);
        }
      }, Math.max(5, code.interval || 5) * 1000);
    } catch (err) {
      showToast(`Trakt error: ${err instanceof Error ? err.message : err}`);
    }
  };

  const startSimklAuth = async () => {
    const cid = settings.integrations.simklClientId.trim();
    if (!cid) {
      showToast('Enter your Simkl Client ID first');
      return;
    }
    try {
      const pin = await simklStartPin(cid);
      setSimklCode(pin);
      const timer = window.setInterval(async () => {
        const res = await simklPollPin(cid, pin.user_code);
        if (res.result === 'OK' && res.access_token) {
          window.clearInterval(timer);
          const user = await simklGetUser(cid, res.access_token);
          updateSettings((s) => ({
            ...s,
            integrations: {
              ...s.integrations,
              simklAccessToken: res.access_token!,
              simklUsername: user || 'Connected',
            },
          }));
          setSimklCode(null);
          showToast('Simkl connected!');
        }
      }, Math.max(5, pin.interval || 5) * 1000);
    } catch (err) {
      showToast(`Simkl error: ${err instanceof Error ? err.message : err}`);
    }
  };

  const addMediaServer = () => {
    if (!newServer.name.trim() || !newServer.baseUrl.trim()) {
      showToast('Enter server name and URL');
      return;
    }
    const cfg: MediaServerConfig = {
      id: `ms_${Date.now()}`,
      type: newServer.type,
      name: newServer.name.trim(),
      baseUrl: newServer.baseUrl.trim(),
      accessToken: newServer.accessToken.trim(),
      enabled: true,
    };
    updateSettings((s) => ({ ...s, mediaServers: [...s.mediaServers, cfg] }));
    setNewServer({ type: 'jellyfin', name: '', baseUrl: '', accessToken: '' });
    showToast(`Added ${cfg.name}`);
  };

  return (
    <div className={`nf-settings-layout ${hasSidebar ? 'nf-with-sidebar' : ''}`} style={hasSidebar ? { position: 'absolute', inset: 0, left: 328 } : undefined}>
      {/* Left rail */}
      <aside className="nf-settings-rail no-scrollbar">
        {SECTIONS.map((sec) => (
          <button
            key={sec.id}
            data-focusable="true"
            className={`nf-settings-rail-btn ${section === sec.id ? 'active' : ''}`}
            onClick={() => {
              sound('select');
              setSection(sec.id);
            }}
          >
            <span>{sec.label}</span>
          </button>
        ))}
      </aside>

      {/* Right pane */}
      <main className="nf-settings-pane no-scrollbar">
        {section === 'PROFILE' && (
          <>
            <h1 className="nf-settings-heading">Profile &amp; Appearance</h1>
            <button data-focusable="true" className="nf-setting-row" onClick={() => navigate({ name: 'profiles' })}>
              <div>
                <div style={{ fontSize: 28, fontWeight: 500 }}>Manage profiles &amp; KIDS limits</div>
                <div style={{ fontSize: 21, color: 'var(--nf-secondary)' }}>Create, edit, lock with PIN, or switch active profile</div>
              </div>
              <span style={{ fontSize: 28 }}>›</span>
            </button>

            <div className="nf-setting-row" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <div style={{ fontSize: 28, fontWeight: 500 }}>Interface Style</div>
              <div className="nf-chip-row" style={{ marginTop: 8 }}>
                <button data-focusable="true" className={`nf-chip ${settings.appearance.mode === 'notflix' ? 'active' : ''}`} onClick={() => updateSettings((s) => ({ ...s, appearance: { ...s.appearance, mode: 'notflix' } }))}>Notflix (Default)</button>
                <button data-focusable="true" className={`nf-chip ${settings.appearance.mode === 'nuvio' ? 'active' : ''}`} onClick={() => updateSettings((s) => ({ ...s, appearance: { ...s.appearance, mode: 'nuvio' } }))}>Classic Nuvio Sidebar</button>
              </div>
            </div>

            <div className="nf-setting-row" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <div style={{ fontSize: 28, fontWeight: 500 }}>Accent Color</div>
              <div className="nf-chip-row" style={{ marginTop: 8 }}>
                {ACCENTS.map((ac) => (
                  <button
                    key={ac}
                    data-focusable="true"
                    className={`nf-chip ${settings.appearance.accentPreset === ac ? 'active' : ''}`}
                    onClick={() => updateSettings((s) => ({ ...s, appearance: { ...s.appearance, accentPreset: ac } }))}
                  >
                    {ac}
                  </button>
                ))}
              </div>
            </div>

            <div className="nf-setting-row" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <div style={{ fontSize: 28, fontWeight: 500 }}>Typography</div>
              <div className="nf-chip-row" style={{ marginTop: 8 }}>
                {(['INTER', 'DM_SANS', 'OPEN_SANS'] as AppFont[]).map((f) => (
                  <button key={f} data-focusable="true" className={`nf-chip ${settings.appearance.font === f ? 'active' : ''}`} onClick={() => updateSettings((s) => ({ ...s, appearance: { ...s.appearance, font: f } }))}>
                    {f.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            <div className="nf-setting-row" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <div style={{ fontSize: 28, fontWeight: 500 }}>Language</div>
              <div className="nf-chip-row" style={{ marginTop: 8 }}>
                {SUPPORTED_LANGUAGES.map((l) => (
                  <button key={l.code} data-focusable="true" className={`nf-chip ${settings.appearance.language === l.code ? 'active' : ''}`} onClick={() => updateSettings((s) => ({ ...s, appearance: { ...s.appearance, language: l.code } }))}>
                    {l.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="nf-setting-row" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <div style={{ fontSize: 28, fontWeight: 500 }}>Top 10 Country</div>
              <div className="nf-chip-row" style={{ marginTop: 8 }}>
                {['ES', 'US', 'GB', 'IN', 'MX', 'AR', 'BR', 'FR', 'DE', 'IT', 'JP'].map((cc) => (
                  <button key={cc} data-focusable="true" className={`nf-chip ${settings.appearance.country === cc ? 'active' : ''}`} onClick={() => updateSettings((s) => ({ ...s, appearance: { ...s.appearance, country: cc } }))}>
                    {cc}
                  </button>
                ))}
              </div>
            </div>

            <div className="nf-setting-row">
              <div style={{ fontSize: 28, fontWeight: 500 }}>UI Scale ({settings.appearance.uiScalePercent}%)</div>
              <div style={{ display: 'flex', gap: 12 }}>
                <button data-focusable="true" className="nf-chip" onClick={() => updateSettings((s) => ({ ...s, appearance: { ...s.appearance, uiScalePercent: Math.max(60, s.appearance.uiScalePercent - 5) } }))}>−</button>
                <button data-focusable="true" className="nf-chip" onClick={() => updateSettings((s) => ({ ...s, appearance: { ...s.appearance, uiScalePercent: Math.min(130, s.appearance.uiScalePercent + 5) } }))}>+</button>
              </div>
            </div>

            <ToggleRow title="AMOLED pure black background" value={settings.appearance.amoledMode} onToggle={() => updateSettings((s) => ({ ...s, appearance: { ...s.appearance, amoledMode: !s.appearance.amoledMode } }))} />
            <ToggleRow title="Confirm exit on Back" subtitle="Require double-press Back on Home to exit" value={settings.layout.confirmExitEnabled} onToggle={() => updateSettings((s) => ({ ...s, layout: { ...s.layout, confirmExitEnabled: !s.layout.confirmExitEnabled } }))} />
            <ToggleRow title="Remember last profile" subtitle="Skip Who's watching? on startup" value={settings.layout.rememberLastProfile} onToggle={() => updateSettings((s) => ({ ...s, layout: { ...s.layout, rememberLastProfile: !s.layout.rememberLastProfile } }))} />
          </>
        )}

        {section === 'PLAYBACK' && (
          <>
            <h1 className="nf-settings-heading">Playback &amp; Player</h1>
            <div className="nf-setting-row" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <div style={{ fontSize: 28, fontWeight: 500 }}>Playback Engine</div>
              <div className="nf-chip-row" style={{ marginTop: 8 }}>
                {(['auto', 'html5', 'hls', 'dash'] as PlayerEngine[]).map((eng) => (
                  <button key={eng} data-focusable="true" className={`nf-chip ${settings.player.engine === eng ? 'active' : ''}`} onClick={() => updateSettings((s) => ({ ...s, player: { ...s.player, engine: eng } }))}>
                    {eng.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>

            <div className="nf-setting-row" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <div style={{ fontSize: 28, fontWeight: 500 }}>Autoplay Mode</div>
              <div className="nf-chip-row" style={{ marginTop: 8 }}>
                {(['MANUAL', 'FIRST_STREAM', 'PRIORITY_LIST', 'REGEX_MATCH'] as AutoPlayMode[]).map((m) => (
                  <button key={m} data-focusable="true" className={`nf-chip ${settings.player.autoPlayMode === m ? 'active' : ''}`} onClick={() => updateSettings((s) => ({ ...s, player: { ...s.player, autoPlayMode: m } }))}>
                    {m.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            <div className="nf-setting-row" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <div style={{ fontSize: 28, fontWeight: 500 }}>Default Aspect Ratio</div>
              <div className="nf-chip-row" style={{ marginTop: 8 }}>
                {(['ORIGINAL', 'FULL_SCREEN', 'STRETCH', 'SLIGHT_ZOOM', 'CINEMA_ZOOM', 'VERTICAL_STRETCH', 'HORIZONTAL_STRETCH'] as AspectMode[]).map((a) => (
                  <button key={a} data-focusable="true" className={`nf-chip ${settings.player.aspectMode === a ? 'active' : ''}`} onClick={() => updateSettings((s) => ({ ...s, player: { ...s.player, aspectMode: a } }))}>
                    {a.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            <div className="nf-setting-row" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <div style={{ fontSize: 28, fontWeight: 500 }}>Priority Autoplay Order</div>
              <div className="nf-chip-row" style={{ marginTop: 8 }}>
                <button data-focusable="true" className={`nf-chip ${settings.player.autoPlayPriority.priority === 'QUALITY' ? 'active' : ''}`} onClick={() => updateSettings((s) => ({ ...s, player: { ...s.player, autoPlayPriority: { ...s.player.autoPlayPriority, priority: 'QUALITY' } } }))}>Quality First</button>
                <button data-focusable="true" className={`nf-chip ${settings.player.autoPlayPriority.priority === 'LANGUAGE' ? 'active' : ''}`} onClick={() => updateSettings((s) => ({ ...s, player: { ...s.player, autoPlayPriority: { ...s.player.autoPlayPriority, priority: 'LANGUAGE' } } }))}>Language First</button>
              </div>
            </div>

            <ToggleRow title="Reuse last working link (7 days)" subtitle="Resume series faster with the same working source" value={settings.player.reuseLastLinkEnabled} onToggle={() => updateSettings((s) => ({ ...s, player: { ...s.player, reuseLastLinkEnabled: !s.player.reuseLastLinkEnabled } }))} />
            <ToggleRow title="Auto-play next episode" value={settings.player.autoPlayNextEpisode} onToggle={() => updateSettings((s) => ({ ...s, player: { ...s.player, autoPlayNextEpisode: !s.player.autoPlayNextEpisode } }))} />
            <ToggleRow title="Night Mode (Dynamic Range Compression)" subtitle="Boosts dialogue clarity and softens loud effects via Web Audio" value={settings.player.nightModeEnabled} onToggle={() => updateSettings((s) => ({ ...s, player: { ...s.player, nightModeEnabled: !s.player.nightModeEnabled } }))} />
            <ToggleRow title="Skip Intro / Recap button" subtitle="Powered by IntroDB and AniSkip" value={settings.player.skipIntroEnabled} onToggle={() => updateSettings((s) => ({ ...s, player: { ...s.player, skipIntroEnabled: !s.player.skipIntroEnabled } }))} />
            <ToggleRow title="Still watching? prompt" subtitle="Ask after 3 consecutive episodes" value={settings.player.stillWatchingEnabled} onToggle={() => updateSettings((s) => ({ ...s, player: { ...s.player, stillWatchingEnabled: !s.player.stillWatchingEnabled } }))} />
            <ToggleRow title="Pause overlay & clock" value={settings.player.osdClockEnabled} onToggle={() => updateSettings((s) => ({ ...s, player: { ...s.player, osdClockEnabled: !s.player.osdClockEnabled } }))} />
            <ToggleRow title="Player stats HUD" value={settings.player.statsHudEnabled} onToggle={() => updateSettings((s) => ({ ...s, player: { ...s.player, statsHudEnabled: !s.player.statsHudEnabled } }))} />
          </>
        )}

        {section === 'SUBTITLES' && (
          <>
            <h1 className="nf-settings-heading">Subtitles</h1>
            <div className="nf-setting-row">
              <div style={{ fontSize: 28 }}>Preferred Language (ISO 639-1)</div>
              <input
                className="nf-text-input"
                style={{ width: 200 }}
                value={settings.player.subtitles.preferredLanguage}
                onChange={(e) => updateSettings((s) => ({ ...s, player: { ...s.player, subtitles: { ...s.player.subtitles, preferredLanguage: e.target.value } } }))}
              />
            </div>
            <div className="nf-setting-row">
              <div style={{ fontSize: 28 }}>Font Size ({settings.player.subtitles.sizePx}px)</div>
              <div style={{ display: 'flex', gap: 12 }}>
                <button data-focusable="true" className="nf-chip" onClick={() => updateSettings((s) => ({ ...s, player: { ...s.player, subtitles: { ...s.player.subtitles, sizePx: Math.max(26, s.player.subtitles.sizePx - 4) } } }))}>−</button>
                <button data-focusable="true" className="nf-chip" onClick={() => updateSettings((s) => ({ ...s, player: { ...s.player, subtitles: { ...s.player.subtitles, sizePx: Math.min(72, s.player.subtitles.sizePx + 4) } } }))}>+</button>
              </div>
            </div>
            <div className="nf-setting-row">
              <div style={{ fontSize: 28 }}>Vertical Offset ({settings.player.subtitles.verticalOffsetPct}%)</div>
              <div style={{ display: 'flex', gap: 12 }}>
                <button data-focusable="true" className="nf-chip" onClick={() => updateSettings((s) => ({ ...s, player: { ...s.player, subtitles: { ...s.player.subtitles, verticalOffsetPct: Math.max(2, s.player.subtitles.verticalOffsetPct - 2) } } }))}>Lower</button>
                <button data-focusable="true" className="nf-chip" onClick={() => updateSettings((s) => ({ ...s, player: { ...s.player, subtitles: { ...s.player.subtitles, verticalOffsetPct: Math.min(30, s.player.subtitles.verticalOffsetPct + 2) } } }))}>Raise</button>
              </div>
            </div>
            <ToggleRow title="Strip SDH hearing-impaired tags" subtitle="Removes [laughs], (music), ♪ lyrics" value={settings.player.subtitles.stripSdh} onToggle={() => updateSettings((s) => ({ ...s, player: { ...s.player, subtitles: { ...s.player.subtitles, stripSdh: !s.player.subtitles.stripSdh } } }))} />
            <ToggleRow title="Subtitles on rewind (Notflix 1.0.10)" subtitle="Temporarily shows subtitles for 10s after rewinding" value={settings.player.subtitles.subtitlesOnRewind} onToggle={() => updateSettings((s) => ({ ...s, player: { ...s.player, subtitles: { ...s.player.subtitles, subtitlesOnRewind: !s.player.subtitles.subtitlesOnRewind } } }))} />
            <ToggleRow title="Bold subtitles" value={settings.player.subtitles.bold} onToggle={() => updateSettings((s) => ({ ...s, player: { ...s.player, subtitles: { ...s.player.subtitles, bold: !s.player.subtitles.bold } } }))} />
            <ToggleRow title="Text outline" value={settings.player.subtitles.outlineEnabled} onToggle={() => updateSettings((s) => ({ ...s, player: { ...s.player, subtitles: { ...s.player.subtitles, outlineEnabled: !s.player.subtitles.outlineEnabled } } }))} />
          </>
        )}

        {section === 'HOME' && (
          <>
            <h1 className="nf-settings-heading">Home &amp; Motion</h1>
            <div className="nf-setting-row" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <div style={{ fontSize: 28, fontWeight: 500 }}>Card Size</div>
              <div className="nf-chip-row" style={{ marginTop: 8 }}>
                {(['SMALL', 'MEDIUM', 'LARGE'] as CardSize[]).map((sz) => (
                  <button key={sz} data-focusable="true" className={`nf-chip ${settings.appearance.cardSize === sz ? 'active' : ''}`} onClick={() => updateSettings((s) => ({ ...s, appearance: { ...s.appearance, cardSize: sz } }))}>
                    {sz}
                  </button>
                ))}
              </div>
            </div>
            <div className="nf-setting-row" style={{ flexDirection: 'column', alignItems: 'flex-start' }}>
              <div style={{ fontSize: 28, fontWeight: 500 }}>Card Expansion Delay</div>
              <div className="nf-chip-row" style={{ marginTop: 8 }}>
                {(['INSTANT', 'NORMAL', 'SLOW'] as CardOpening[]).map((op) => (
                  <button key={op} data-focusable="true" className={`nf-chip ${settings.appearance.cardOpening === op ? 'active' : ''}`} onClick={() => updateSettings((s) => ({ ...s, appearance: { ...s.appearance, cardOpening: op } }))}>
                    {op} ({op === 'INSTANT' ? '150ms' : op === 'NORMAL' ? '1.2s' : '2.0s'})
                  </button>
                ))}
              </div>
            </div>
            <ToggleRow title="Hero billboard" value={settings.layout.heroEnabled} onToggle={() => updateSettings((s) => ({ ...s, layout: { ...s.layout, heroEnabled: !s.layout.heroEnabled } }))} />
            <ToggleRow title="Top 10 in your country row" value={settings.layout.showTop10Row} onToggle={() => updateSettings((s) => ({ ...s, layout: { ...s.layout, showTop10Row: !s.layout.showTop10Row } }))} />
            <ToggleRow title="Continue watching row" value={settings.layout.showContinueWatching} onToggle={() => updateSettings((s) => ({ ...s, layout: { ...s.layout, showContinueWatching: !s.layout.showContinueWatching } }))} />
            <ToggleRow title="My list row on Home" value={settings.layout.showMyListRow} onToggle={() => updateSettings((s) => ({ ...s, layout: { ...s.layout, showMyListRow: !s.layout.showMyListRow } }))} />
            <ToggleRow title="Show IMDb ratings on posters" value={settings.layout.showImdbRatings} onToggle={() => updateSettings((s) => ({ ...s, layout: { ...s.layout, showImdbRatings: !s.layout.showImdbRatings } }))} />
            <ToggleRow title="Show End Time on expanded cards" value={settings.layout.showEndTimeOnCard} onToggle={() => updateSettings((s) => ({ ...s, layout: { ...s.layout, showEndTimeOnCard: !s.layout.showEndTimeOnCard } }))} />
            <ToggleRow title="Startup intro video" value={settings.appearance.introEnabled} onToggle={() => updateSettings((s) => ({ ...s, appearance: { ...s.appearance, introEnabled: !s.appearance.introEnabled } }))} />
            <ToggleRow title="UI sound effects" value={settings.appearance.uiSoundsEnabled} onToggle={() => updateSettings((s) => ({ ...s, appearance: { ...s.appearance, uiSoundsEnabled: !s.appearance.uiSoundsEnabled } }))} />
            <ToggleRow title="Reduce motion" subtitle="Disable Ken Burns zoom & shorten animations" value={settings.appearance.reduceHomeMotion} onToggle={() => updateSettings((s) => ({ ...s, appearance: { ...s.appearance, reduceHomeMotion: !s.appearance.reduceHomeMotion } }))} />
            <ToggleRow title="Ambient mode slideshow" value={settings.appearance.ambientEnabled} onToggle={() => updateSettings((s) => ({ ...s, appearance: { ...s.appearance, ambientEnabled: !s.appearance.ambientEnabled } }))} />
            <ToggleRow title="Wikipedia summaries on details" value={settings.appearance.wikipediaEnabled} onToggle={() => updateSettings((s) => ({ ...s, appearance: { ...s.appearance, wikipediaEnabled: !s.appearance.wikipediaEnabled } }))} />

            {Object.keys(hiddenTitles).length > 0 && (
              <div style={{ marginTop: 18 }}>
                <h2 style={{ fontSize: 30 }}>Hidden titles ({Object.keys(hiddenTitles).length})</h2>
                <div className="nf-chip-row">
                  {Object.values(hiddenTitles).map((h) => (
                    <button key={h.key} data-focusable="true" className="nf-chip" onClick={() => unhideTitle(h.key)}>
                      Restore: {h.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {section === 'ACCOUNTS' && (
          <>
            <h1 className="nf-settings-heading">Accounts &amp; Provider Keys</h1>
            <p style={{ color: 'var(--nf-secondary)', fontSize: 23, margin: 0 }}>
              Stored locally on this TV only. No API keys or secrets are hardcoded in builds.
            </p>

            {/* TMDB / IntroDB / MDBList */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, background: 'var(--nf-surface)', padding: 26, borderRadius: 12 }}>
              <label style={{ fontSize: 24 }}>TMDB API Key (logos, trailers, KIDS age ratings, cast)</label>
              <input className="nf-text-input" placeholder="Enter TMDB v3 API key" value={settings.integrations.tmdbApiKey} onChange={(e) => updateSettings((s) => ({ ...s, integrations: { ...s.integrations, tmdbApiKey: e.target.value } }))} />
              <label style={{ fontSize: 24 }}>IntroDB URL (Skip Intro)</label>
              <input className="nf-text-input" value={settings.integrations.introDbBaseUrl} onChange={(e) => updateSettings((s) => ({ ...s, integrations: { ...s.integrations, introDbBaseUrl: e.target.value } }))} />
              <label style={{ fontSize: 24 }}>MDBList API Key</label>
              <input className="nf-text-input" placeholder="Optional MDBList key" value={settings.integrations.mdbListApiKey} onChange={(e) => updateSettings((s) => ({ ...s, integrations: { ...s.integrations, mdbListApiKey: e.target.value } }))} />
            </div>

            {/* Trakt */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, background: 'var(--nf-surface)', padding: 26, borderRadius: 12 }}>
              <div style={{ fontSize: 28, fontWeight: 600 }}>Trakt {settings.integrations.traktUsername ? `· Connected (${settings.integrations.traktUsername})` : ''}</div>
              <input className="nf-text-input" placeholder="Trakt Client ID" value={settings.integrations.traktClientId} onChange={(e) => updateSettings((s) => ({ ...s, integrations: { ...s.integrations, traktClientId: e.target.value } }))} />
              <input className="nf-text-input" type="password" placeholder="Trakt Client Secret (optional)" value={settings.integrations.traktClientSecret} onChange={(e) => updateSettings((s) => ({ ...s, integrations: { ...s.integrations, traktClientSecret: e.target.value } }))} />
              <div style={{ display: 'flex', gap: 14 }}>
                <button data-focusable="true" className="nf-btn-play accent" onClick={startTraktAuth}>Connect via Device Code</button>
                {settings.integrations.traktAccessToken && (
                  <button data-focusable="true" className="nf-btn-secondary" onClick={() => updateSettings((s) => ({ ...s, integrations: { ...s.integrations, traktAccessToken: '', traktRefreshToken: '', traktUsername: '' } }))}>Disconnect</button>
                )}
              </div>
              {traktCode && (
                <div style={{ fontSize: 28, padding: 18, background: '#111', borderRadius: 8 }}>
                  Go to <b>{traktCode.verification_url}</b> and enter code: <b style={{ color: 'var(--nf-accent)', letterSpacing: 4 }}>{traktCode.user_code}</b>
                </div>
              )}
            </div>

            {/* Simkl */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, background: 'var(--nf-surface)', padding: 26, borderRadius: 12 }}>
              <div style={{ fontSize: 28, fontWeight: 600 }}>Simkl {settings.integrations.simklUsername ? `· Connected (${settings.integrations.simklUsername})` : ''}</div>
              <input className="nf-text-input" placeholder="Simkl Client ID" value={settings.integrations.simklClientId} onChange={(e) => updateSettings((s) => ({ ...s, integrations: { ...s.integrations, simklClientId: e.target.value } }))} />
              <button data-focusable="true" className="nf-btn-secondary" style={{ alignSelf: 'flex-start' }} onClick={startSimklAuth}>Connect via PIN</button>
              {simklCode && (
                <div style={{ fontSize: 28, padding: 18, background: '#111', borderRadius: 8 }}>
                  Go to <b>{simklCode.verification_url}</b> and enter PIN: <b style={{ color: 'var(--nf-accent)' }}>{simklCode.user_code}</b>
                </div>
              )}
            </div>

            {/* Debrid */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, background: 'var(--nf-surface)', padding: 26, borderRadius: 12 }}>
              <div style={{ fontSize: 28, fontWeight: 600 }}>Debrid Services (Resolves torrent/magnet streams to HTTPS)</div>
              <div style={{ display: 'flex', gap: 12 }}>
                <input className="nf-text-input" type="password" placeholder="TorBox API Key" value={settings.integrations.torboxApiKey} onChange={(e) => updateSettings((s) => ({ ...s, integrations: { ...s.integrations, torboxApiKey: e.target.value } }))} />
                <button data-focusable="true" className="nf-chip" onClick={async () => { const u = await testDebridKey('torbox', settings.integrations.torboxApiKey); showToast(u ? `TorBox OK: ${u}` : 'TorBox check failed'); }}>Test</button>
              </div>
              <div style={{ display: 'flex', gap: 12 }}>
                <input className="nf-text-input" type="password" placeholder="Premiumize API Key" value={settings.integrations.premiumizeApiKey} onChange={(e) => updateSettings((s) => ({ ...s, integrations: { ...s.integrations, premiumizeApiKey: e.target.value } }))} />
                <button data-focusable="true" className="nf-chip" onClick={async () => { const u = await testDebridKey('premiumize', settings.integrations.premiumizeApiKey); showToast(u ? `PM OK: ${u}` : 'Premiumize check failed'); }}>Test</button>
              </div>
              <div style={{ display: 'flex', gap: 12 }}>
                <input className="nf-text-input" type="password" placeholder="Real-Debrid API Key" value={settings.integrations.realDebridApiKey} onChange={(e) => updateSettings((s) => ({ ...s, integrations: { ...s.integrations, realDebridApiKey: e.target.value } }))} />
                <button data-focusable="true" className="nf-chip" onClick={async () => { const u = await testDebridKey('realdebrid', settings.integrations.realDebridApiKey); showToast(u ? `RD OK: ${u}` : 'Real-Debrid check failed'); }}>Test</button>
              </div>
            </div>

            {/* Media Servers */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, background: 'var(--nf-surface)', padding: 26, borderRadius: 12 }}>
              <div style={{ fontSize: 28, fontWeight: 600 }}>Media Servers (Jellyfin / Emby / Plex)</div>
              {settings.mediaServers.map((ms) => (
                <div key={ms.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 23 }}>
                  <span>{ms.name} ({ms.type}) — {ms.baseUrl}</span>
                  <button data-focusable="true" className="nf-chip" onClick={() => updateSettings((s) => ({ ...s, mediaServers: s.mediaServers.filter((x) => x.id !== ms.id) }))}>Remove</button>
                </div>
              ))}
              <div className="nf-chip-row">
                {(['jellyfin', 'emby', 'plex'] as const).map((t) => (
                  <button key={t} data-focusable="true" className={`nf-chip ${newServer.type === t ? 'active' : ''}`} onClick={() => setNewServer({ ...newServer, type: t })}>{t}</button>
                ))}
              </div>
              <input className="nf-text-input" placeholder="Server name" value={newServer.name} onChange={(e) => setNewServer({ ...newServer, name: e.target.value })} />
              <input className="nf-text-input" placeholder="http://192.168.1.10:8096" value={newServer.baseUrl} onChange={(e) => setNewServer({ ...newServer, baseUrl: e.target.value })} />
              <input className="nf-text-input" type="password" placeholder="API Key / Access Token" value={newServer.accessToken} onChange={(e) => setNewServer({ ...newServer, accessToken: e.target.value })} />
              <button data-focusable="true" className="nf-btn-secondary" style={{ alignSelf: 'flex-start' }} onClick={addMediaServer}>Add Server</button>
            </div>

            {/* Optional Nuvio / Supabase */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14, background: 'var(--nf-surface)', padding: 26, borderRadius: 12 }}>
              <div style={{ fontSize: 28, fontWeight: 600 }}>Nuvio / Supabase Account (Optional Sync)</div>
              <input className="nf-text-input" placeholder="Supabase backend URL" value={settings.integrations.nuvioBackendUrl} onChange={(e) => updateSettings((s) => ({ ...s, integrations: { ...s.integrations, nuvioBackendUrl: e.target.value } }))} />
              <input className="nf-text-input" type="password" placeholder="Supabase anon key" value={settings.integrations.nuvioAnonKey} onChange={(e) => updateSettings((s) => ({ ...s, integrations: { ...s.integrations, nuvioAnonKey: e.target.value } }))} />
              <input className="nf-text-input" placeholder="Email" value={nuvioEmail} onChange={(e) => setNuvioEmail(e.target.value)} />
              <input className="nf-text-input" type="password" placeholder="Password" value={nuvioPass} onChange={(e) => setNuvioPass(e.target.value)} />
              <button
                data-focusable="true"
                className="nf-btn-secondary"
                style={{ alignSelf: 'flex-start' }}
                onClick={async () => {
                  try {
                    const res = await nuvioPasswordSignIn(settings.integrations.nuvioBackendUrl, settings.integrations.nuvioAnonKey, nuvioEmail, nuvioPass);
                    updateSettings((s) => ({ ...s, integrations: { ...s.integrations, nuvioAccessToken: res.accessToken, nuvioUserEmail: res.email } }));
                    showToast(`Signed in as ${res.email}`);
                  } catch (err) {
                    showToast(`Sign-in failed: ${err instanceof Error ? err.message : err}`);
                  }
                }}
              >
                Sign in
              </button>
            </div>
          </>
        )}

        {section === 'ADDONS' && (
          <>
            <h1 className="nf-settings-heading">Add-ons</h1>
            <button data-focusable="true" className="nf-setting-row" onClick={() => navigate({ name: 'addons' })}>
              <div>
                <div style={{ fontSize: 28, fontWeight: 500 }}>Open Add-ons Manager</div>
                <div style={{ fontSize: 21, color: 'var(--nf-secondary)' }}>{addons.length} installed add-ons · Stremio v3 protocol</div>
              </div>
              <span style={{ fontSize: 32 }}>›</span>
            </button>
          </>
        )}

        {section === 'SYSTEM' && (
          <>
            <h1 className="nf-settings-heading">System &amp; Codecs</h1>
            <div style={{ background: 'var(--nf-surface)', padding: 26, borderRadius: 12, fontSize: 23, lineHeight: 1.6 }}>
              <div><b>App ID:</b> com.notflix.webos · <b>Version:</b> 1.0.0</div>
              <div><b>Upstream Basis:</b> DaoeZ/notflix v1.0.10 (commit 9edac59)</div>
              <div><b>License:</b> GNU GPL v3.0 · Bebas Neue (SIL OFL 1.1)</div>
              <div>
                <b>Bundled JS Service (CORS Proxy):</b>{' '}
                {serviceInfo.ok ? `Connected (Node ${serviceInfo.nodeVersion || '16.x'}, ${serviceInfo.arch})` : 'Not active (using browser fetch fallback)'}
              </div>
            </div>

            <h2 style={{ fontSize: 34, margin: '20px 0 6px' }}>Live Runtime Codec Probe</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
              {Object.entries(browserCaps).map(([k, v]) => (
                <div key={k} style={{ background: 'var(--nf-surface)', padding: '14px 20px', borderRadius: 8, display: 'flex', justifyContent: 'space-between', fontSize: 22 }}>
                  <span>{k}</span>
                  <b style={{ color: v && v !== 'no' && v !== 'NO' ? '#4CAF50' : '#FFB74D' }}>{v}</b>
                </div>
              ))}
            </div>

            <h2 style={{ fontSize: 34, margin: '20px 0 6px' }}>LG UT80 / webOS 25 Compatibility Matrix</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {CODEC_COMPATIBILITY_MATRIX.map((row) => (
                <div key={`${row.category}:${row.format}`} style={{ background: 'var(--nf-surface)', padding: '14px 20px', borderRadius: 8, fontSize: 20 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span><b>{row.category}:</b> {row.format}</span>
                    <b style={{ color: row.lgUT80Status === 'Supported' ? '#4CAF50' : row.lgUT80Status === 'Unsupported' ? '#FF6B6B' : '#FFB74D' }}>
                      {row.lgUT80Status}
                    </b>
                  </div>
                  <div style={{ color: 'var(--nf-tertiary)', fontSize: 18, marginTop: 4 }}>{row.notes}</div>
                </div>
              ))}
            </div>

            <h2 style={{ fontSize: 34, margin: '20px 0 6px' }}>Backup &amp; Restore</h2>
            <div style={{ display: 'flex', gap: 14 }}>
              <button data-focusable="true" className="nf-btn-secondary" onClick={() => { setBackupText(exportAllData()); showToast('Backup exported below'); }}>Export Data</button>
              <button
                data-focusable="true"
                className="nf-btn-secondary"
                onClick={() => {
                  try {
                    const n = importAllData(backupText);
                    showToast(`Restored ${n} keys — reload to apply`);
                  } catch {
                    showToast('Invalid JSON backup');
                  }
                }}
              >
                Import Backup JSON
              </button>
            </div>
            <textarea
              className="nf-text-input"
              rows={5}
              placeholder="Exported backup JSON appears here"
              value={backupText}
              onChange={(e) => setBackupText(e.target.value)}
            />
          </>
        )}
      </main>
    </div>
  );
}
