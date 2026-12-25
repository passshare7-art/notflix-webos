import React, { useMemo, useState } from 'react';
import { useApp } from '../store/AppContext';
import { t } from '../services/i18n';
import { MetaPreview } from '../types/models';

export function LibraryScreen() {
  const { library, progressMap, watchedMap, collections, navigate, settings, sound } = useApp();
  const lang = settings.appearance.language;
  const [tab, setTab] = useState<'list' | 'history' | 'collections'>('list');
  const [typeFilter, setTypeFilter] = useState<'all' | 'movie' | 'series'>('all');
  const [sort, setSort] = useState<'recent' | 'title' | 'rating'>('recent');
  const [filterText, setFilterText] = useState('');

  const items = useMemo<MetaPreview[]>(() => {
    let base: MetaPreview[] = [];
    if (tab === 'list') {
      base = library;
    } else if (tab === 'history') {
      base = Object.values(progressMap)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .map((p) => ({
          id: p.id,
          type: p.type,
          name: p.name,
          poster: p.poster,
          background: p.background,
          releaseInfo: p.completed ? 'Watched' : `${Math.round(p.progress * 100)}%`,
          progress: p.progress,
        }));
    } else {
      base = collections.flatMap((c) => c.items);
    }

    const q = filterText.trim().toLowerCase();
    return base
      .filter((m) => typeFilter === 'all' || m.type === typeFilter)
      .filter((m) => !q || m.name.toLowerCase().includes(q))
      .sort((a, b) => {
        if (sort === 'title') return a.name.localeCompare(b.name);
        if (sort === 'rating') return (Number(b.imdbRating) || 0) - (Number(a.imdbRating) || 0);
        return 0;
      });
  }, [tab, library, progressMap, collections, typeFilter, filterText, sort]);

  const hasSidebar = settings.appearance.mode === 'nuvio';

  return (
    <div className={`nf-scroll-page no-scrollbar ${hasSidebar ? 'nf-with-sidebar' : ''}`} style={{ paddingTop: 120 }}>
      <div style={{ padding: '0 68px', display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 20 }}>
          <h1 style={{ margin: 0, fontFamily: 'var(--nf-brand-font)', fontSize: 82 }}>{t(lang, 'myList')}</h1>
          <input
            className="nf-text-input"
            style={{ width: 420 }}
            placeholder="Filter titles…"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
          />
        </div>

        <div className="nf-chip-row">
          <button data-focusable="true" className={`nf-chip ${tab === 'list' ? 'active' : ''}`} onClick={() => setTab('list')}>
            My list ({library.length})
          </button>
          <button data-focusable="true" className={`nf-chip ${tab === 'history' ? 'active' : ''}`} onClick={() => setTab('history')}>
            History ({Object.keys(progressMap).length})
          </button>
          <button data-focusable="true" className={`nf-chip ${tab === 'collections' ? 'active' : ''}`} onClick={() => setTab('collections')}>
            Collections ({collections.length})
          </button>
          <div style={{ width: 24 }} />
          {(['all', 'movie', 'series'] as const).map((tf) => (
            <button key={tf} data-focusable="true" className={`nf-chip ${typeFilter === tf ? 'active' : ''}`} onClick={() => setTypeFilter(tf)}>
              {tf === 'all' ? 'All' : tf === 'movie' ? 'Movies' : 'Series'}
            </button>
          ))}
          <div style={{ width: 24 }} />
          {(['recent', 'title', 'rating'] as const).map((s) => (
            <button key={s} data-focusable="true" className={`nf-chip ${sort === s ? 'active' : ''}`} onClick={() => setSort(s)}>
              Sort: {s}
            </button>
          ))}
        </div>

        <div style={{ fontSize: 22, color: 'var(--nf-tertiary)' }}>
          Watched items tracked: {Object.keys(watchedMap).length}
        </div>
      </div>

      {items.length === 0 ? (
        <div style={{ padding: '120px 68px', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
          <h2 style={{ margin: 0, fontSize: 42 }}>{t(lang, 'myListEmpty')}</h2>
          <p style={{ margin: 0, fontSize: 26, color: 'var(--nf-secondary)' }}>{t(lang, 'myListEmptySub')}</p>
          <button data-focusable="true" className="nf-btn-play accent" onClick={() => navigate({ name: 'home' })}>
            {t(lang, 'exploreHome')}
          </button>
        </div>
      ) : (
        <div className="nf-poster-grid-6">
          {items.map((item) => (
            <button
              key={`${item.type}:${item.id}`}
              data-focusable="true"
              className="nf-poster-card grid-card"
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
              {typeof item.progress === 'number' && item.progress > 0 && (
                <div className="nf-progress-track">
                  <div className="nf-progress-fill" style={{ width: `${Math.min(100, item.progress * 100)}%` }} />
                </div>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
