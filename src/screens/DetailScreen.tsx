import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../store/AppContext';
import { fetchMeta } from '../services/addonApi';
import { enrichMetaWithTmdb } from '../services/tmdb';
import { fetchMdbListRatings, fetchParentalGuide, fetchWikipediaSummary } from '../services/integrations';
import { t } from '../services/i18n';
import { Icon } from '../components/NotflixIcons';
import { MetaDetail, MetaPreview } from '../types/models';

export function DetailScreen({
  id,
  type,
  preview,
}: {
  id: string;
  type: string;
  preview?: MetaPreview;
}) {
  const {
    addons,
    settings,
    isInLibrary,
    toggleLibrary,
    isWatched,
    toggleWatched,
    hideTitle,
    progressMap,
    navigate,
    goBack,
    showToast,
    sound,
  } = useApp();
  const lang = settings.appearance.language;

  const [meta, setMeta] = useState<MetaDetail | null>(preview ? { ...preview } : null);
  const [loading, setLoading] = useState(true);
  const [selectedSeason, setSelectedSeason] = useState<number>(1);
  const [wiki, setWiki] = useState<{ title: string; extract: string; url: string } | null>(null);
  const [parental, setParental] = useState<Array<{ category: string; severity: string }>>([]);
  const [trailerYt, setTrailerYt] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    async function load() {
      const base = await fetchMeta(addons, type, id, preview?.addonBaseUrl);
      let current: MetaDetail = base || { ...(preview || { id, type, name: 'Untitled' }) };
      if (cancelled) return;
      setMeta(current);

      if (settings.integrations.tmdbApiKey.trim()) {
        current = await enrichMetaWithTmdb(settings.integrations.tmdbApiKey, current, lang);
        if (!cancelled) setMeta(current);
      }

      const imdbId = current.imdbId || (current.id.startsWith('tt') ? current.id : undefined);
      if (imdbId) {
        if (settings.integrations.mdbListApiKey.trim()) {
          fetchMdbListRatings(settings.integrations.mdbListApiKey, imdbId, current.type === 'series' ? 'series' : 'movie')
            .then((ratings) => {
              if (!cancelled && ratings) {
                setMeta((m) => (m ? { ...m, ratings: { ...(m.ratings || {}), ...ratings } } : m));
              }
            })
            .catch(() => {});
        }
        if (settings.appearance.wikipediaEnabled) {
          fetchWikipediaSummary(imdbId, lang).then((w) => {
            if (!cancelled && w) setWiki(w);
          });
        }
        if (settings.integrations.parentalGuideEnabled) {
          fetchParentalGuide(imdbId).then((pg) => {
            if (!cancelled && pg.length) setParental(pg);
          });
        }
      }

      if (current.videos && current.videos.length > 0) {
        const seasons = Array.from(new Set(current.videos.map((v) => v.season ?? 1))).sort((a, b) => a - b);
        const firstReal = seasons.find((s) => s > 0) ?? seasons[0];
        if (!cancelled) setSelectedSeason(firstReal);
      }
      if (!cancelled) setLoading(false);
    }
    load();
    return () => { cancelled = true; };
  }, [id, type]);

  const seasons = useMemo(() => {
    if (!meta?.videos) return [];
    return Array.from(new Set(meta.videos.map((v) => v.season ?? 1))).sort((a, b) => a - b);
  }, [meta?.videos]);

  const episodes = useMemo(() => {
    if (!meta?.videos) return [];
    return meta.videos
      .filter((v) => (v.season ?? 1) === selectedSeason)
      .sort((a, b) => (a.episode ?? a.number ?? 0) - (b.episode ?? b.number ?? 0));
  }, [meta?.videos, selectedSeason]);

  const isSeries = (meta?.type || type) === 'series' && episodes.length > 0;
  const resumeEntry = progressMap[id];
  const primaryVideoId = isSeries
    ? resumeEntry?.videoId || episodes[0]?.id || id
    : id;
  const primaryTitle = meta?.name || preview?.name || 'Untitled';
  const inLib = meta ? isInLibrary(meta.id) : false;
  const watched = meta ? isWatched(meta.id) : false;
  const firstTrailer = meta?.trailers?.[0]?.source || meta?.trailerStreams?.[0]?.ytId;

  const openStream = (videoId: string, season?: number, episode?: number, epTitle?: string) => {
    sound('select');
    navigate({
      name: 'stream',
      id: meta?.id || id,
      type: meta?.type || type,
      title: primaryTitle,
      videoId,
      season,
      episode,
      episodeTitle: epTitle,
      meta: meta || undefined,
    });
  };

  const shuffleEpisode = () => {
    if (episodes.length === 0) return;
    const pick = episodes[Math.floor(Math.random() * episodes.length)];
    openStream(pick.id, pick.season, pick.episode ?? pick.number, pick.title || pick.name);
  };

  const leftContent = (
    <div
      className="no-scrollbar"
      style={{
        position: 'relative',
        zIndex: 4,
        overflowY: 'auto',
        padding: '132px 68px 120px',
        display: 'flex',
        flexDirection: 'column',
        gap: 26,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <button
          data-focusable="true"
          className="nf-circle-btn"
          style={{ width: 58, height: 58 }}
          aria-label="Back"
          onClick={() => goBack()}
        >
          <Icon.ArrowLeft size={26} />
        </button>
        {meta?.ageRating && (
          <span style={{ border: '2px solid var(--nf-secondary)', borderRadius: 4, padding: '4px 12px', fontSize: 22, fontWeight: 700 }}>
            {meta.ageRating}
          </span>
        )}
      </div>

      {meta?.logo ? (
        <img src={meta.logo} alt={primaryTitle} style={{ maxWidth: 560, maxHeight: 160, objectFit: 'contain', objectPosition: 'left' }} />
      ) : (
        <h1 style={{ margin: 0, fontFamily: 'var(--nf-brand-font)', fontSize: 96, lineHeight: 0.94 }}>
          {primaryTitle}
        </h1>
      )}

      {/* Ratings row */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 22, fontSize: 28, color: 'var(--nf-secondary)', flexWrap: 'wrap' }}>
        {(meta?.ratings?.imdb || meta?.imdbRating) && (
          <span className="nf-expanded-imdb-pill">
            <b>IMDb</b> {Number(meta?.ratings?.imdb || meta?.imdbRating).toFixed(1)}
          </span>
        )}
        {meta?.ratings?.tmdb && (
          <span className="nf-expanded-imdb-pill">
            <b style={{ color: '#01B4E4' }}>TMDB</b> {meta.ratings.tmdb.toFixed(1)}
          </span>
        )}
        {meta?.ratings?.tomatoes && (
          <span>🍅 {meta.ratings.tomatoes}%</span>
        )}
        {meta?.ratings?.metacritic && (
          <span>MC {meta.ratings.metacritic}</span>
        )}
        {meta?.releaseInfo && <span>{meta.releaseInfo}</span>}
        {meta?.runtime && <span>· {meta.runtime}</span>}
      </div>

      {meta?.genres && meta.genres.length > 0 && (
        <div style={{ fontSize: 26, color: 'var(--nf-text)' }}>{meta.genres.join(' · ')}</div>
      )}

      <p style={{ margin: 0, fontSize: 28, lineHeight: 1.42, color: 'rgba(244,244,245,0.92)', maxWidth: 920 }}>
        {meta?.description || (loading ? 'Loading details…' : 'No synopsis available.')}
      </p>

      {/* Primary Action Buttons */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
        <button
          className="nf-btn-play"
          data-focusable="true"
          autoFocus
          onClick={() =>
            openStream(
              primaryVideoId,
              isSeries ? episodes[0]?.season : undefined,
              isSeries ? episodes[0]?.episode ?? episodes[0]?.number : undefined,
              isSeries ? episodes[0]?.title || episodes[0]?.name : undefined
            )
          }
        >
          <Icon.Play size={30} />
          <span>{resumeEntry && !resumeEntry.completed ? 'Resume' : t(lang, 'play')}</span>
        </button>

        {firstTrailer && (
          <button
            className="nf-btn-secondary"
            data-focusable="true"
            onClick={() => setTrailerYt(firstTrailer)}
          >
            <span>Trailer</span>
          </button>
        )}

        <button
          className={`nf-circle-btn ${inLib ? 'active' : ''}`}
          data-focusable="true"
          aria-label={inLib ? 'Remove from My list' : 'Add to My list'}
          onClick={() => meta && toggleLibrary(meta)}
        >
          {inLib ? <Icon.Check size={28} /> : <Icon.Plus size={28} />}
        </button>

        <button
          className={`nf-circle-btn ${watched ? 'active' : ''}`}
          data-focusable="true"
          aria-label={watched ? 'Mark unwatched' : 'Mark watched'}
          onClick={() => meta && toggleWatched(meta)}
        >
          <Icon.Eye size={26} />
        </button>

        <button
          className="nf-circle-btn"
          data-focusable="true"
          aria-label="Hide title"
          onClick={() => {
            if (meta) {
              hideTitle(meta);
              goBack();
            }
          }}
        >
          <Icon.EyeOff size={26} />
        </button>
      </div>

      {/* Parental guide summary */}
      {parental.length > 0 && (
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          {parental.map((p) => (
            <span key={p.category} style={{ background: 'rgba(24,24,29,0.85)', border: '1px solid var(--nf-divider)', borderRadius: 6, padding: '6px 14px', fontSize: 21, color: 'var(--nf-secondary)' }}>
              {p.category}: <b style={{ color: 'var(--nf-text)' }}>{p.severity}</b>
            </span>
          ))}
        </div>
      )}

      {/* Wikipedia summary block (CC BY-SA 4.0) */}
      {wiki && (
        <div style={{ background: 'rgba(24,24,29,0.72)', border: '1px solid var(--nf-divider)', borderRadius: 12, padding: 24, maxWidth: 920 }}>
          <div style={{ fontSize: 20, color: 'var(--nf-tertiary)', marginBottom: 8 }}>Wikipedia (CC BY-SA 4.0) · {wiki.title}</div>
          <p style={{ margin: 0, fontSize: 23, lineHeight: 1.4, color: 'var(--nf-secondary)' }}>{wiki.extract}</p>
        </div>
      )}

      {/* Cast */}
      {meta?.credits && meta.credits.length > 0 && (
        <div>
          <h2 style={{ fontSize: 30, margin: '12px 0 18px' }}>Cast</h2>
          <div className="no-scrollbar" style={{ display: 'flex', gap: 20, overflowX: 'auto', paddingBottom: 12 }}>
            {meta.credits.slice(0, 14).map((c) => (
              <button
                key={`${c.id || c.name}`}
                data-focusable="true"
                onClick={() => navigate({ name: 'cast', personId: c.id, personName: c.name })}
                style={{
                  flex: '0 0 160px',
                  background: 'transparent',
                  border: '3px solid transparent',
                  borderRadius: 10,
                  padding: 8,
                  textAlign: 'center',
                  color: 'var(--nf-text)',
                }}
              >
                {c.profilePath ? (
                  <img src={c.profilePath} alt={c.name} style={{ width: 128, height: 128, borderRadius: '50%', objectFit: 'cover', margin: '0 auto 10px' }} />
                ) : (
                  <div style={{ width: 128, height: 128, borderRadius: '50%', background: 'var(--nf-surface)', margin: '0 auto 10px', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 36 }}>
                    {c.name.charAt(0)}
                  </div>
                )}
                <div style={{ fontSize: 21, fontWeight: 600 }}>{c.name}</div>
                {c.character && <div style={{ fontSize: 18, color: 'var(--nf-tertiary)' }}>{c.character}</div>}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* More Like This */}
      {meta?.moreLikeThis && meta.moreLikeThis.length > 0 && (
        <div>
          <h2 style={{ fontSize: 30, margin: '12px 0 18px' }}>More like this</h2>
          <div className="no-scrollbar" style={{ display: 'flex', gap: 18, overflowX: 'auto', paddingBottom: 20 }}>
            {meta.moreLikeThis.slice(0, 12).map((m) => (
              <button
                key={m.id}
                data-focusable="true"
                className="nf-poster-card"
                style={{ width: 220, height: 330, flexShrink: 0 }}
                onClick={() => navigate({ name: 'detail', id: m.id, type: m.type, preview: m })}
              >
                {m.poster ? <img src={m.poster} alt={m.name} className="nf-poster-img" /> : <div className="nf-poster-fallback">{m.name}</div>}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div style={{ position: 'absolute', inset: 0, overflow: 'hidden', background: 'var(--nf-bg)' }}>
      {/* Atmospheric Backdrop */}
      {(meta?.background || meta?.poster) && (
        <img
          src={meta.background || meta.poster}
          alt=""
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.42 }}
        />
      )}
      <div className="nf-hero-scrim-h" />
      <div className="nf-hero-scrim-v" />

      {isSeries ? (
        <div className="nf-stage-split">
          {leftContent}
          {/* Right 600px glass season & episode panel (300dp in upstream NotflixDetailPresentation.kt) */}
          <aside className="nf-right-glass-panel no-scrollbar">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <h2 style={{ margin: 0, fontSize: 34, fontWeight: 600 }}>Episodes</h2>
              <button
                data-focusable="true"
                className="nf-chip"
                style={{ height: 48, fontSize: 21, padding: '0 18px' }}
                onClick={() => {
                  shuffleEpisode();
                  showToast('Shuffled episode!');
                }}
              >
                Shuffle
              </button>
            </div>

            {seasons.length > 1 && (
              <div className="no-scrollbar" style={{ display: 'flex', gap: 10, overflowX: 'auto', paddingBottom: 6 }}>
                {seasons.map((s) => (
                  <button
                    key={s}
                    data-focusable="true"
                    className={`nf-chip ${selectedSeason === s ? 'active' : ''}`}
                    style={{ height: 50, fontSize: 22, padding: '0 20px', flexShrink: 0 }}
                    onClick={() => setSelectedSeason(s)}
                  >
                    {s === 0 ? 'Specials' : `S${s}`}
                  </button>
                ))}
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {episodes.map((ep) => {
                const epNum = ep.episode ?? ep.number ?? 0;
                const epWatched = isWatched(meta!.id, ep.season, epNum);
                return (
                  <button
                    key={ep.id}
                    data-focusable="true"
                    onClick={() => openStream(ep.id, ep.season, epNum, ep.title || ep.name)}
                    style={{
                      display: 'flex',
                      gap: 16,
                      padding: 12,
                      borderRadius: 10,
                      border: '3px solid transparent',
                      background: 'rgba(255,255,255,0.04)',
                      color: 'var(--nf-text)',
                      textAlign: 'left',
                    }}
                  >
                    {ep.thumbnail ? (
                      <img
                        src={ep.thumbnail}
                        alt=""
                        style={{
                          width: 170,
                          height: 98,
                          borderRadius: 6,
                          objectFit: 'cover',
                          flexShrink: 0,
                          filter: settings.layout.blurUnwatchedEpisodes && !epWatched ? 'blur(12px)' : 'none',
                        }}
                      />
                    ) : (
                      <div style={{ width: 170, height: 98, borderRadius: 6, background: 'var(--nf-surface-var)', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 26, fontWeight: 700 }}>
                        E{epNum}
                      </div>
                    )}
                    <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                      <div style={{ fontSize: 23, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ color: 'var(--nf-accent)' }}>{epNum}</span>
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {ep.title || ep.name || `Episode ${epNum}`}
                        </span>
                        {epWatched && <span style={{ color: '#4CAF50', fontSize: 20 }}>✓</span>}
                      </div>
                      {ep.overview && (
                        <div style={{ fontSize: 19, color: 'var(--nf-secondary)', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                          {ep.overview}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      ) : (
        <div style={{ position: 'relative', height: '100%' }}>{leftContent}</div>
      )}

      {/* Trailer Overlay */}
      {trailerYt && (
        <div className="nf-modal-backdrop" onClick={() => setTrailerYt(null)}>
          <div style={{ width: '84%', height: '80%', background: '#000', borderRadius: 16, overflow: 'hidden', position: 'relative', border: '2px solid var(--nf-divider)' }} onClick={(e) => e.stopPropagation()}>
            <iframe
              src={`https://www.youtube.com/embed/${trailerYt}?autoplay=1&rel=0`}
              title="Trailer"
              allow="autoplay; encrypted-media; fullscreen"
              style={{ width: '100%', height: '100%', border: 0 }}
            />
            <button
              data-focusable="true"
              className="nf-btn-secondary"
              style={{ position: 'absolute', top: 20, right: 20 }}
              onClick={() => setTrailerYt(null)}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
