import React, { useEffect, useState } from 'react';
import { useApp } from '../store/AppContext';
import { fetchCatalog } from '../services/addonApi';
import { Icon } from '../components/NotflixIcons';
import { MetaPreview } from '../types/models';

export function CategorySeeAllScreen({
  title,
  addonBaseUrl,
  type,
  catalogId,
  initialItems = [],
}: {
  title: string;
  addonBaseUrl?: string;
  type: string;
  catalogId?: string;
  initialItems?: MetaPreview[];
}) {
  const { navigate, goBack, settings, sound } = useApp();
  const [items, setItems] = useState<MetaPreview[]>(initialItems);
  const [skip, setSkip] = useState(initialItems.length);
  const [loading, setLoading] = useState(false);
  const [focused, setFocused] = useState<MetaPreview | null>(initialItems[0] || null);

  useEffect(() => {
    if (initialItems.length === 0 && addonBaseUrl && catalogId) {
      loadMore(0);
    }
  }, [addonBaseUrl, catalogId, type]);

  const loadMore = async (offset: number) => {
    if (!addonBaseUrl || !catalogId || loading) return;
    setLoading(true);
    try {
      const more = await fetchCatalog(addonBaseUrl, type, catalogId, offset > 0 ? { skip: offset } : undefined);
      setItems((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        return [...prev, ...more.filter((m) => !seen.has(m.id))];
      });
      setSkip(offset + more.length);
    } finally {
      setLoading(false);
    }
  };

  const hasSidebar = settings.appearance.mode === 'nuvio';

  return (
    <div className={`nf-scroll-page no-scrollbar ${hasSidebar ? 'nf-with-sidebar' : ''}`} style={{ paddingTop: 92 }}>
      {/* Focus Header (NotflixFocusHeader.kt) */}
      <div style={{ position: 'relative', height: 340, overflow: 'hidden', marginBottom: 16 }}>
        {(focused?.background || focused?.poster) && (
          <img src={focused.background || focused.poster} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 25%', opacity: 0.55 }} />
        )}
        <div className="nf-hero-scrim-h" />
        <div className="nf-hero-scrim-v" />
        <div style={{ position: 'relative', zIndex: 4, padding: '44px 68px', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
            <button data-focusable="true" className="nf-circle-btn" onClick={() => goBack()} aria-label="Back">
              <Icon.ArrowLeft size={26} />
            </button>
            <h1 style={{ margin: 0, fontFamily: 'var(--nf-brand-font)', fontSize: 82 }}>{title}</h1>
          </div>
          {focused && (
            <div style={{ maxWidth: 820, color: 'var(--nf-secondary)', fontSize: 24 }}>
              <b style={{ color: '#fff' }}>{focused.name}</b> {focused.releaseInfo ? `· ${focused.releaseInfo}` : ''}
              {focused.description && <div style={{ marginTop: 6, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{focused.description}</div>}
            </div>
          )}
        </div>
      </div>

      <div className="nf-poster-grid-6">
        {items.map((item) => (
          <button
            key={item.id}
            data-focusable="true"
            className="nf-poster-card grid-card"
            onFocus={() => setFocused(item)}
            onMouseEnter={() => setFocused(item)}
            onClick={() => {
              sound('select');
              navigate({ name: 'detail', id: item.id, type: item.type, preview: item });
            }}
          >
            {item.poster ? (
              <img src={item.poster} alt={item.name} className="nf-poster-img" loading="lazy" />
            ) : (
              <div className="nf-poster-fallback">{item.name}</div>
            )}
            {item.imdbRating && (
              <span className="nf-rating-badge">
                <span className="src-imdb">IMDb</span> {item.imdbRating}
              </span>
            )}
          </button>
        ))}
      </div>

      {addonBaseUrl && catalogId && (
        <div style={{ display: 'flex', justifyContent: 'center', paddingBottom: 80 }}>
          <button data-focusable="true" className="nf-btn-secondary" onClick={() => loadMore(skip)}>
            {loading ? 'Loading…' : 'Load more'}
          </button>
        </div>
      )}
    </div>
  );
}
