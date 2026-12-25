import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../store/AppContext';
import { fetchStreams, fetchMeta } from '../services/addonApi';
import { analyzeStreamCompatibility } from '../platform/codecs';
import { detectStreamQuality, getCachedStreamLink, saveCachedStreamLink, selectAutoPlayStream } from '../services/autoplay';
import { resolveStreamWithDebrid } from '../services/debrid';
import { buildMediaServerStream } from '../services/mediaServers';
import { Icon } from '../components/NotflixIcons';
import { MetaDetail, StreamItem } from '../types/models';

export function StreamScreen({
  id,
  type,
  title,
  videoId,
  season,
  episode,
  episodeTitle,
  meta: initialMeta,
}: {
  id: string;
  type: string;
  title: string;
  videoId: string;
  season?: number;
  episode?: number;
  episodeTitle?: string;
  meta?: MetaDetail;
}) {
  const { addons, settings, activeProfile, progressMap, navigate, goBack, showToast, sound } = useApp();
  const [meta, setMeta] = useState<MetaDetail | null>(initialMeta || null);
  const [streams, setStreams] = useState<StreamItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [resolving, setResolving] = useState<string | null>(null);
  const [addonFilter, setAddonFilter] = useState<string>('ALL');
  const autoPlayedRef = useRef(false);

  const contentKey = season !== undefined && episode !== undefined ? `${id}:${season}:${episode}` : id;
  const resumeMs = progressMap[contentKey]?.positionMs || progressMap[id]?.positionMs || 0;

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setStreams([]);

    async function load() {
      let currentMeta = meta;
      if (!currentMeta) {
        currentMeta = await fetchMeta(addons, type, id);
        if (!cancelled && currentMeta) setMeta(currentMeta);
      }

      // Check Media Server direct stream (srv1:<serverId>:<itemId>)
      if (id.startsWith('srv1:')) {
        const [, srvId, itemId] = id.split(':');
        const srv = settings.mediaServers.find((s) => s.id === srvId);
        if (srv) {
          const srvStream = buildMediaServerStream(srv, itemId, title);
          if (!cancelled) {
            setStreams([srvStream]);
            setLoading(false);
          }
          return;
        }
      }

      const finalStreams = await fetchStreams(addons, type, videoId, currentMeta, (partial) => {
        if (!cancelled) setStreams(partial);
      });

      if (!cancelled) {
        setStreams(finalStreams);
        setLoading(false);

        // Autoplay selection (respecting 7-day cached link reuse + priority rules)
        if (!autoPlayedRef.current && settings.player.autoPlayMode !== 'MANUAL' && finalStreams.length > 0) {
          const cached = settings.player.reuseLastLinkEnabled
            ? getCachedStreamLink(contentKey, activeProfile.id)
            : null;
          const picked = selectAutoPlayStream(finalStreams, settings.player.autoPlayMode, {
            regex: settings.player.autoPlayRegex,
            priority: settings.player.autoPlayPriority,
            cachedLink: cached,
            reuseLastLinkHours: settings.player.reuseLastLinkEnabled ? settings.player.reuseLastLinkHours : 0,
          });
          if (picked && picked.url) {
            autoPlayedRef.current = true;
            launchStream(picked, finalStreams, currentMeta || { id, type, name: title });
          }
        }
      }
    }

    load();
    return () => { cancelled = true; };
  }, [id, videoId, type]);

  const launchStream = async (stream: StreamItem, allStreams: StreamItem[], targetMeta: MetaDetail) => {
    sound('select');
    let finalStream = stream;

    if (!stream.url && stream.infoHash) {
      if (!settings.integrations.debridEnabled) {
        showToast('Torrent streams require Debrid (TorBox, Premiumize, or Real-Debrid) on webOS');
        return;
      }
      setResolving(stream.id || stream.infoHash);
      showToast('Resolving stream via Debrid…');
      const resolvedUrl = await resolveStreamWithDebrid(stream, settings.integrations);
      setResolving(null);
      if (!resolvedUrl) {
        showToast('Could not resolve via Debrid. Configure API key in Settings → Integrations.');
        return;
      }
      finalStream = { ...stream, url: resolvedUrl, isDebridCached: true };
    }

    if (!finalStream.url) {
      showToast('This stream has no playable HTTP/HLS/DASH URL');
      return;
    }

    // Save 7-day working stream link cache
    saveCachedStreamLink(
      {
        contentKey,
        url: finalStream.url,
        streamName: finalStream.name || title,
        addonName: finalStream.addonName,
        cachedAtMs: Date.now(),
        headers: finalStream.resolvedHeaders,
        bingeGroup: finalStream.behaviorHints?.bingeGroup,
        clearKeys: finalStream.clearKeys,
      },
      activeProfile.id
    );

    navigate(
      {
        name: 'player',
        stream: finalStream,
        streams: allStreams,
        meta: targetMeta,
        videoId,
        season,
        episode,
        episodeTitle,
        resumeMs,
      },
      true
    );
  };

  const addonNames = useMemo(() => {
    const set = new Set<string>();
    streams.forEach((s) => { if (s.addonName) set.add(s.addonName); });
    return ['ALL', ...Array.from(set)];
  }, [streams]);

  const filtered = useMemo(
    () => (addonFilter === 'ALL' ? streams : streams.filter((s) => s.addonName === addonFilter)),
    [streams, addonFilter]
  );

  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: 'var(--nf-bg)' }}>
      {(meta?.background || meta?.poster) && (
        <img src={meta.background || meta.poster} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.38 }} />
      )}
      <div className="nf-hero-scrim-h" />
      <div className="nf-hero-scrim-v" />

      <div className="nf-stage-split">
        {/* Left title summary */}
        <div style={{ position: 'relative', zIndex: 4, padding: '160px 68px', display: 'flex', flexDirection: 'column', gap: 20 }}>
          <button data-focusable="true" className="nf-circle-btn" onClick={() => goBack()} aria-label="Back">
            <Icon.ArrowLeft size={26} />
          </button>
          <h1 style={{ margin: '12px 0 0', fontFamily: 'var(--nf-brand-font)', fontSize: 88, lineHeight: 0.94 }}>
            {title}
          </h1>
          {season !== undefined && episode !== undefined && (
            <div style={{ fontSize: 32, color: 'var(--nf-accent)', fontWeight: 600 }}>
              S{season} · E{episode} {episodeTitle ? `— ${episodeTitle}` : ''}
            </div>
          )}
          {meta?.description && (
            <p style={{ fontSize: 26, color: 'var(--nf-secondary)', maxWidth: 780, lineHeight: 1.4 }}>{meta.description}</p>
          )}
          {streams.length === 0 && !loading && (
            <div style={{ background: 'rgba(24,24,29,0.85)', border: '1px solid var(--nf-divider)', borderRadius: 12, padding: 28, maxWidth: 740, fontSize: 25, color: 'var(--nf-secondary)' }}>
              <b style={{ color: 'var(--nf-text)' }}>No source add-ons returned streams.</b>
              <p style={{ margin: '10px 0 18px' }}>
                Notflix ships with metadata add-ons only (Cinemeta &amp; OpenSubtitles v3). Add a compatible Stremio stream add-on or configure your media server / Debrid key.
              </p>
              <div style={{ display: 'flex', gap: 16 }}>
                <button data-focusable="true" className="nf-btn-play accent" onClick={() => navigate({ name: 'addons' })}>
                  Manage Add-ons
                </button>
                <button data-focusable="true" className="nf-btn-secondary" onClick={() => navigate({ name: 'settings' })}>
                  Settings
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Right 600px glass stream panel */}
        <aside className="nf-right-glass-panel no-scrollbar">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: 34, fontWeight: 600 }}>
              {loading ? 'Finding streams…' : `${filtered.length} Sources`}
            </h2>
          </div>

          {addonNames.length > 2 && (
            <div className="no-scrollbar" style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 6 }}>
              {addonNames.map((name) => (
                <button
                  key={name}
                  data-focusable="true"
                  className={`nf-chip ${addonFilter === name ? 'active' : ''}`}
                  style={{ height: 46, fontSize: 20, padding: '0 18px', flexShrink: 0 }}
                  onClick={() => setAddonFilter(name)}
                >
                  {name}
                </button>
              ))}
            </div>
          )}

          {loading && streams.length === 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {[0, 1, 2, 3].map((i) => <div key={i} className="nf-skeleton" style={{ height: 112 }} />)}
            </div>
          )}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {filtered.map((s, idx) => {
              const qual = detectStreamQuality(s);
              const warnings = analyzeStreamCompatibility(s);
              const isBusy = resolving === (s.id || s.infoHash);
              return (
                <button
                  key={`${s.id || idx}`}
                  data-focusable="true"
                  autoFocus={idx === 0}
                  onClick={() => launchStream(s, streams, meta || { id, type, name: title })}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                    padding: '18px 20px',
                    borderRadius: 10,
                    border: '3px solid transparent',
                    background: 'rgba(255,255,255,0.05)',
                    color: 'var(--nf-text)',
                    textAlign: 'left',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                    <span style={{ fontSize: 24, fontWeight: 700, color: 'var(--nf-text)' }}>
                      {isBusy ? 'Resolving…' : s.name || s.addonName || 'Stream'}
                    </span>
                    <span
                      style={{
                        background: qual === 'UHD_2160' ? 'var(--nf-accent)' : 'var(--nf-surface-var)',
                        color: '#fff',
                        padding: '3px 10px',
                        borderRadius: 4,
                        fontSize: 18,
                        fontWeight: 700,
                      }}
                    >
                      {qual === 'UHD_2160' ? '4K' : qual === 'FHD_1080' ? '1080p' : 'HD/SD'}
                    </span>
                  </div>
                  {(s.title || s.description) && (
                    <div style={{ fontSize: 20, color: 'var(--nf-secondary)', whiteSpace: 'pre-line', lineHeight: 1.3 }}>
                      {s.title || s.description}
                    </div>
                  )}
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: 18 }}>
                    {s.addonName && <span style={{ color: 'var(--nf-tertiary)' }}>{s.addonName}</span>}
                    {s.clearKeys && <span style={{ color: '#4CAF50' }}>ClearKey</span>}
                    {s.url ? <span style={{ color: '#4CAF50' }}>Direct</span> : <span style={{ color: '#FFB74D' }}>Debrid/Magnet</span>}
                  </div>
                  {warnings.map((w) => (
                    <div
                      key={w.code}
                      style={{
                        fontSize: 17,
                        color: w.severity === 'error' ? '#FF6B6B' : '#FFB74D',
                        background: 'rgba(0,0,0,0.35)',
                        padding: '5px 10px',
                        borderRadius: 4,
                      }}
                    >
                      ⚠ {w.message}
                    </div>
                  ))}
                </button>
              );
            })}
          </div>
        </aside>
      </div>
    </div>
  );
}
