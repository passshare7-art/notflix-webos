import React, { useEffect, useState } from 'react';
import { useApp } from '../store/AppContext';
import { fetchCatalog } from '../services/addonApi';
import { rankSearchResults, smartQueryCandidates } from '../services/smartSearch';
import { searchTmdbMulti } from '../services/tmdb';
import { isMetaAllowedForAgeLimit } from '../services/ageRating';
import { startCompanionServer, stopCompanionServer, pollCompanionEvents } from '../platform/webos';
import { t } from '../services/i18n';
import { Icon } from '../components/NotflixIcons';
import { QrCode } from '../components/QrCode';
import { MetaPreview } from '../types/models';

const KEYS = [
  'A', 'B', 'C', 'D', 'E', 'F',
  'G', 'H', 'I', 'J', 'K', 'L',
  'M', 'N', 'O', 'P', 'Q', 'R',
  'S', 'T', 'U', 'V', 'W', 'X',
  'Y', 'Z', '0', '1', '2', '3',
  '4', '5', '6', '7', '8', '9',
];

export function SearchScreen({ initialQuery = '' }: { initialQuery?: string }) {
  const {
    addons,
    settings,
    activeProfile,
    recentSearches,
    addRecentSearch,
    navigate,
    showToast,
    sound,
  } = useApp();
  const lang = settings.appearance.language;

  const [query, setQuery] = useState(initialQuery);
  const [explore, setExplore] = useState<MetaPreview[]>([]);
  const [results, setResults] = useState<MetaPreview[]>([]);
  const [loading, setLoading] = useState(false);
  const [qrModal, setQrModal] = useState<{ url?: string; code?: string; error?: string } | null>(null);

  // Load Explore grid from Cinemeta top movies
  useEffect(() => {
    let active = true;
    fetchCatalog('https://v3-cinemeta.strem.io', 'movie', 'top')
      .then((items) => {
        if (active) setExplore(items.filter((m) => isMetaAllowedForAgeLimit(m, activeProfile.ageLimit)).slice(0, 20));
      })
      .catch(() => {});
    return () => { active = false; };
  }, [activeProfile.ageLimit]);

  // Execute fuzzy multi-source search with debounce
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    const timer = window.setTimeout(async () => {
      const candidates = smartQueryCandidates(trimmed, 2);
      const collected: MetaPreview[] = [];
      const seen = new Set<string>();

      const push = (list: MetaPreview[]) => {
        for (const item of list) {
          if (!isMetaAllowedForAgeLimit(item, activeProfile.ageLimit)) continue;
          const k = `${item.type}:${item.id}`;
          if (seen.has(k)) continue;
          seen.add(k);
          collected.push(item);
        }
      };

      const tasks: Array<Promise<void>> = [];
      for (const q of candidates) {
        tasks.push(
          fetchCatalog('https://v3-cinemeta.strem.io', 'movie', 'top', { search: q })
            .then(push)
            .catch(() => {})
        );
        tasks.push(
          fetchCatalog('https://v3-cinemeta.strem.io', 'series', 'top', { search: q })
            .then(push)
            .catch(() => {})
        );
      }

      if (settings.integrations.tmdbApiKey.trim()) {
        tasks.push(
          searchTmdbMulti(settings.integrations.tmdbApiKey, trimmed, lang)
            .then(push)
            .catch(() => {})
        );
      }

      // Search additional enabled addons declaring search extra
      for (const addon of addons.filter((a) => a.enabled && !a.isPlaceholder && !a.baseUrl.includes('cinemeta'))) {
        for (const cat of addon.manifest.catalogs || []) {
          if (cat.extra?.some((e) => e.name === 'search')) {
            tasks.push(
              fetchCatalog(addon.baseUrl, cat.type, cat.id, { search: trimmed })
                .then(push)
                .catch(() => {})
            );
          }
        }
      }

      await Promise.allSettled(tasks);
      if (cancelled) return;
      const ranked = rankSearchResults(trimmed, collected);
      setResults(ranked.slice(0, 36));
      setLoading(false);
      if (trimmed.length >= 2) addRecentSearch(trimmed);
    }, 320);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, addons, settings.integrations.tmdbApiKey, lang, activeProfile.ageLimit]);

  // Poll phone companion QR remote while open
  useEffect(() => {
    if (!qrModal || qrModal.error) return;
    const interval = window.setInterval(async () => {
      const events = await pollCompanionEvents();
      for (const ev of events) {
        if (ev.type === 'search' && ev.payload?.query) {
          setQuery(String(ev.payload.query));
          showToast(`Search from phone: ${ev.payload.query}`);
        }
      }
    }, 900);
    return () => window.clearInterval(interval);
  }, [qrModal, showToast]);

  const openPhoneQr = async () => {
    sound('select');
    const info = await startCompanionServer(8097);
    if (info.ok && info.url) {
      setQrModal({ url: info.url, code: info.code });
    } else {
      setQrModal({ error: info.error || 'Companion QR server requires LG webOS TV JS service.' });
    }
  };

  const closePhoneQr = () => {
    setQrModal(null);
    stopCompanionServer();
  };

  const startVoice = () => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) {
      showToast('Voice search is not supported in this browser runtime');
      return;
    }
    try {
      const rec = new SR();
      rec.lang = lang;
      rec.onresult = (ev: any) => {
        const text = ev.results?.[0]?.[0]?.transcript;
        if (text) setQuery(text);
      };
      rec.start();
      showToast('Listening...');
    } catch {
      showToast('Microphone unavailable');
    }
  };

  const [brokenPosters, setBrokenPosters] = useState<Record<string, boolean>>({});
  const shownItems = query.trim() ? results : explore;
  const hasSidebar = settings.appearance.mode === 'nuvio';

  return (
    <div className={`nf-search-layout ${hasSidebar ? 'nf-with-sidebar' : ''}`} style={hasSidebar ? { position: 'absolute', inset: 0, left: 328 } : undefined}>
      {/* Left keyboard panel matching search.jpg */}
      <div className="nf-search-left">
        <div className="nf-search-input-row">
          <input
            className="nf-search-input"
            data-focusable="true"
            placeholder={t(lang, 'searchPlaceholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            className="nf-search-icon-btn"
            data-focusable="true"
            aria-label="Voice search"
            onClick={startVoice}
          >
            <Icon.Mic size={32} />
          </button>
          <button
            className="nf-search-icon-btn"
            data-focusable="true"
            aria-label="Type from phone"
            onClick={openPhoneQr}
          >
            <Icon.Phone size={30} />
          </button>
        </div>

        <div className="nf-kbd-grid">
          {KEYS.map((ch) => (
            <button
              key={ch}
              data-focusable="true"
              className="nf-kbd-key"
              autoFocus={ch === 'A'}
              onClick={() => {
                sound('select');
                setQuery((q) => q + ch.toLowerCase());
              }}
            >
              {ch}
            </button>
          ))}
        </div>

        <div className="nf-kbd-wide-row">
          <button
            data-focusable="true"
            className="nf-kbd-key"
            onClick={() => {
              sound('select');
              setQuery((q) => q + ' ');
            }}
          >
            {t(lang, 'space')}
          </button>
          <button
            data-focusable="true"
            className="nf-kbd-key"
            onClick={() => {
              sound('select');
              setQuery((q) => q.slice(0, -1));
            }}
          >
            {t(lang, 'delete')}
          </button>
        </div>

        {recentSearches.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 10 }}>
            {recentSearches.slice(0, 6).map((rs) => (
              <button
                key={rs}
                data-focusable="true"
                className="nf-chip"
                style={{ height: 48, fontSize: 22, padding: '0 18px' }}
                onClick={() => setQuery(rs)}
              >
                {rs}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Right 4-column Explore / Results grid */}
      <div className="no-scrollbar" style={{ overflowY: 'auto', paddingRight: 8 }}>
        <h2 style={{ margin: '0 0 22px', fontSize: 42, fontWeight: 500 }}>
          {query.trim() ? `Results for "${query.trim()}"` : t(lang, 'explore')}
        </h2>

        {loading && (
          <div className="nf-search-results-grid">
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div key={i} className="nf-skeleton" style={{ aspectRatio: '2 / 3' }} />
            ))}
          </div>
        )}

        {!loading && shownItems.length === 0 && query.trim() && (
          <div style={{ color: 'var(--nf-secondary)', fontSize: 30, padding: '48px 0' }}>
            {t(lang, 'noResults', { query: query.trim() })}
          </div>
        )}

        {!loading && (
          <div className="nf-search-results-grid">
            {shownItems.map((item) => {
              const rating =
                typeof item.imdbRating === 'number'
                  ? item.imdbRating.toFixed(1)
                  : item.imdbRating;
              return (
                <button
                  key={`${item.type}:${item.id}`}
                  data-focusable="true"
                  className="nf-poster-card grid-card"
                  onClick={() => {
                    sound('select');
                    navigate({ name: 'detail', id: item.id, type: item.type, preview: item });
                  }}
                >
                  {item.poster && !brokenPosters[item.id] ? (
                    <img
                      src={item.poster}
                      alt={item.name}
                      className="nf-poster-img"
                      loading="lazy"
                      onError={() => setBrokenPosters((prev) => ({ ...prev, [item.id]: true }))}
                    />
                  ) : (
                    <div className="nf-poster-fallback">{item.name}</div>
                  )}
                  {rating && (
                    <span className="nf-rating-badge">
                      <span className={item.ratingSource === 'TMDB' ? 'src-tmdb' : 'src-imdb'}>
                        {item.ratingSource || 'IMDb'}
                      </span>
                      <span>{rating}</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Phone Companion QR Modal */}
      {qrModal && (
        <div className="nf-modal-backdrop" onClick={closePhoneQr}>
          <div className="nf-quickpick-modal" style={{ width: 820, alignItems: 'center', textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
            <h2 className="nf-quickpick-title">Type from your phone</h2>
            {qrModal.url ? (
              <>
                <QrCode value={qrModal.url} size={320} />
                <div style={{ fontSize: 28, color: 'var(--nf-secondary)' }}>
                  Scan with your phone on the same Wi-Fi · Code: <b style={{ color: '#fff' }}>{qrModal.code}</b>
                </div>
                <div style={{ fontSize: 22, color: 'var(--nf-tertiary)' }}>{qrModal.url}</div>
              </>
            ) : (
              <p style={{ fontSize: 28, color: 'var(--nf-secondary)' }}>{qrModal.error}</p>
            )}
            <button data-focusable="true" className="nf-btn-secondary" onClick={closePhoneQr}>
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
