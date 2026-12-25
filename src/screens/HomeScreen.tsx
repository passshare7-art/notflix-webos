import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../store/AppContext';
import { fetchCatalog, normalizeContentType } from '../services/addonApi';
import { buildTop10Row, countryDisplayName } from '../services/top10';
import { discoverTmdb } from '../services/tmdb';
import { fetchMediaServerItems } from '../services/mediaServers';
import { isMetaAllowedForAgeLimit } from '../services/ageRating';
import { t } from '../services/i18n';
import { HeroBillboard } from '../components/HeroBillboard';
import { PosterRow } from '../components/PosterRow';
import { MetaPreview } from '../types/models';

interface HomeRowData {
  key: string;
  title: string;
  items: MetaPreview[];
  variant?: 'poster' | 'cw' | 'top10';
  addonBaseUrl?: string;
  catalogId?: string;
  type: string;
}

export function HomeScreen() {
  const {
    addons,
    settings,
    activeProfile,
    isKidsMode,
    library,
    progressMap,
    hiddenTitles,
    reminders,
    navigate,
    setQuickPickPool,
  } = useApp();

  const lang = settings.appearance.language;
  const [rows, setRows] = useState<HomeRowData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);

  const filterVisible = (items: MetaPreview[]): MetaPreview[] =>
    items.filter(
      (item) =>
        !hiddenTitles[`${item.type}:${item.id}`] &&
        isMetaAllowedForAgeLimit(item, activeProfile.ageLimit)
    );

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    async function load() {
      const enabledAddons = addons.filter((a) => a.enabled && !a.isPlaceholder);
      const tmdbKey = settings.integrations.tmdbApiKey.trim();

      // Gather base catalogs from addons (always falls back to Cinemeta if no manifest yet)
      const catalogSpecs: Array<{
        key: string;
        title: string;
        addonBaseUrl: string;
        type: string;
        catalogId: string;
      }> = [];

      for (const addon of enabledAddons) {
        const catalogs = addon.manifest.catalogs || [];
        for (const cat of catalogs) {
          const isSearchOnly = cat.extra?.some((e) => e.isRequired && e.name === 'search');
          if (isSearchOnly) continue;
          const catKey = `${addon.manifest.id}:${cat.type}:${cat.id}`;
          if (settings.layout.disabledCatalogKeys.includes(catKey)) continue;
          const label =
            cat.name && cat.name.toLowerCase() !== 'top'
              ? cat.name
              : cat.id === 'top'
              ? cat.type === 'series'
                ? t(lang, 'popularSeries')
                : t(lang, 'popularMovies')
              : `${cat.name || cat.id}`;
          catalogSpecs.push({
            key: catKey,
            title: label,
            addonBaseUrl: addon.baseUrl,
            type: normalizeContentType(cat.type),
            catalogId: cat.id,
          });
        }
      }

      if (catalogSpecs.length === 0) {
        catalogSpecs.push(
          { key: 'cinemeta:movie:top', title: t(lang, 'popularMovies'), addonBaseUrl: 'https://v3-cinemeta.strem.io', type: 'movie', catalogId: 'top' },
          { key: 'cinemeta:series:top', title: t(lang, 'popularSeries'), addonBaseUrl: 'https://v3-cinemeta.strem.io', type: 'series', catalogId: 'top' }
        );
      }

      // Fetch first 8 catalogs in parallel to keep startup fast on LG UT80
      const targetSpecs = catalogSpecs.slice(0, 8);
      const loadedCatalogs = await Promise.all(
        targetSpecs.map(async (spec) => {
          try {
            const items = await fetchCatalog(spec.addonBaseUrl, spec.type, spec.catalogId);
            return { spec, items: filterVisible(items) };
          } catch {
            return { spec, items: [] as MetaPreview[] };
          }
        })
      );

      if (cancelled) return;

      const moviePool = loadedCatalogs.find((c) => c.spec.type === 'movie')?.items || [];
      const seriesPool = loadedCatalogs.find((c) => c.spec.type === 'series')?.items || [];
      const country = settings.appearance.country || 'ES';
      const countryName = countryDisplayName(country);

      const finalRows: HomeRowData[] = [];

      // Kids Mode derived preset (NotflixKidsHomePreset.kt)
      if (isKidsMode) {
        if (tmdbKey) {
          const [animMovies, famMovies, animSeries] = await Promise.all([
            discoverTmdb(tmdbKey, 'movie', { with_genres: '16', certification_country: 'US', 'certification.lte': 'PG' }, lang),
            discoverTmdb(tmdbKey, 'movie', { with_genres: '10751', certification_country: 'US', 'certification.lte': 'PG' }, lang),
            discoverTmdb(tmdbKey, 'series', { with_genres: '16|10762' }, lang),
          ]);
          if (animMovies.length) finalRows.push({ key: 'kids-anim-m', title: 'Animated Movies', items: animMovies, type: 'movie' });
          if (famMovies.length) finalRows.push({ key: 'kids-fam-m', title: 'Family Movies', items: famMovies, type: 'movie' });
          if (animSeries.length) finalRows.push({ key: 'kids-anim-s', title: 'Animated Series', items: animSeries, type: 'series' });
        }
        if (settings.layout.showTop10Row) {
          const topKids = await buildTop10Row('movie', country, moviePool, {
            tmdbApiKey: tmdbKey,
            kidsMode: true,
            language: lang,
          });
          if (topKids.length) {
            finalRows.unshift({
              key: 'top10-kids',
              title: t(lang, 'top10Kids', { country: countryName }),
              items: topKids,
              variant: 'top10',
              type: 'movie',
            });
          }
        }
      } else {
        // 1. Primary Popular row (matching home.jpg: hero leads straight into Popular!)
        const firstMovieCat = loadedCatalogs.find((c) => c.items.length > 0 && c.spec.type === 'movie');
        if (firstMovieCat) {
          finalRows.push({
            key: firstMovieCat.spec.key,
            title: firstMovieCat.spec.title,
            items: firstMovieCat.items,
            addonBaseUrl: firstMovieCat.spec.addonBaseUrl,
            catalogId: firstMovieCat.spec.catalogId,
            type: firstMovieCat.spec.type,
          });
        }

        // 2. Top 10 Movies & Series
        if (settings.layout.showTop10Row) {
          const [top10M, top10S] = await Promise.all([
            buildTop10Row('movie', country, moviePool, {
              tmdbApiKey: tmdbKey,
              traktClientId: settings.integrations.traktClientId,
            }),
            buildTop10Row('series', country, seriesPool, {
              tmdbApiKey: tmdbKey,
              traktClientId: settings.integrations.traktClientId,
            }),
          ]);
          if (top10M.length > 0) {
            finalRows.push({
              key: 'top10-movie',
              title: t(lang, 'top10Movies', { country: countryName }),
              items: top10M,
              variant: 'top10',
              type: 'movie',
            });
          }
          if (top10S.length > 0) {
            finalRows.push({
              key: 'top10-series',
              title: t(lang, 'top10Series', { country: countryName }),
              items: top10S,
              variant: 'top10',
              type: 'series',
            });
          }
        }

        // 3. Remaining addon catalogs
        for (const cat of loadedCatalogs) {
          if (cat.items.length === 0) continue;
          if (firstMovieCat && cat.spec.key === firstMovieCat.spec.key) continue;
          finalRows.push({
            key: cat.spec.key,
            title: cat.spec.title,
            items: cat.items,
            addonBaseUrl: cat.spec.addonBaseUrl,
            catalogId: cat.spec.catalogId,
            type: cat.spec.type,
          });
        }
      }

      // Media Server rows (Jellyfin/Emby/Plex)
      for (const srv of settings.mediaServers.filter((s) => s.enabled)) {
        const srvItems = await fetchMediaServerItems(srv, 18);
        if (srvItems.length > 0) {
          finalRows.push({
            key: `srv-${srv.id}`,
            title: `${srv.name} · Recently Added`,
            items: filterVisible(srvItems),
            type: 'movie',
          });
        }
      }

      if (cancelled) return;
      const combinedPool = Array.from(
        new Map(finalRows.flatMap((r) => r.items).map((m) => [m.id, m])).values()
      );
      setQuickPickPool(combinedPool);
      setRows(finalRows);
      setLoading(false);
    }

    load().catch((err) => {
      if (!cancelled) {
        setError(err instanceof Error ? err.message : 'Unable to load catalogs');
        setLoading(false);
      }
    });

    return () => {
      cancelled = true;
      document.documentElement.setAttribute('data-home-scrolled', 'false');
    };
  }, [addons, settings.appearance.country, settings.appearance.language, isKidsMode, activeProfile.ageLimit, settings.mediaServers.length]);

  // Dynamic personal rows computed live from local state
  const continueWatchingItems = useMemo<MetaPreview[]>(() => {
    if (!settings.layout.showContinueWatching) return [];
    return Object.values(progressMap)
      .filter((p) => !p.completed && p.progress >= 0.02 && !hiddenTitles[`${p.type}:${p.id}`])
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 15)
      .map((p) => ({
        id: p.id,
        type: p.type,
        name: p.name,
        poster: p.poster,
        background: p.background,
        releaseInfo: p.season && p.episode ? `S${p.season} · E${p.episode}` : undefined,
        progress: p.progress,
      }));
  }, [progressMap, settings.layout.showContinueWatching, hiddenTitles]);

  const myListItems = useMemo<MetaPreview[]>(() => {
    if (!settings.layout.showMyListRow || library.length === 0) return [];
    return library.filter((l) => !hiddenTitles[`${l.type}:${l.id}`]);
  }, [library, settings.layout.showMyListRow, hiddenTitles]);

  const airingItems = useMemo<MetaPreview[]>(() => {
    if (!settings.layout.showAiringThisWeek) return [];
    return Object.values(reminders).slice(0, 12).map((r) => ({
      id: r.showId,
      type: 'series',
      name: r.showTitle,
      poster: r.poster,
      background: r.backdrop,
      releaseInfo: `S${r.season}:E${r.episode} · ${r.airDate}`,
      hasNewEpisode: true,
    }));
  }, [reminders, settings.layout.showAiringThisWeek]);

  const heroItems = useMemo(() => {
    const firstPop = rows.find((r) => r.variant !== 'top10')?.items || rows[0]?.items || [];
    return firstPop.filter((m) => m.background || m.poster).slice(0, 6);
  }, [rows]);

  const handlePlay = (item: MetaPreview) => {
    navigate({
      name: 'stream',
      id: item.id,
      type: item.type,
      title: item.name,
      videoId: item.id,
    });
  };

  const handleDetails = (item: MetaPreview) => {
    navigate({ name: 'detail', id: item.id, type: item.type, preview: item });
  };

  const hasSidebar = settings.appearance.mode === 'nuvio';

  return (
    <div
      className={`nf-scroll-page no-scrollbar ${hasSidebar ? 'nf-with-sidebar' : ''}`}
      onScroll={(e) => {
        const isScrolled = (e.currentTarget as HTMLDivElement).scrollTop > 40;
        setScrolled(isScrolled);
        document.documentElement.setAttribute('data-home-scrolled', String(isScrolled));
      }}
    >
      {settings.layout.heroEnabled && (
        <HeroBillboard items={heroItems} onPlay={handlePlay} onDetails={handleDetails} />
      )}

      {!settings.layout.heroEnabled && <div style={{ height: 112 }} />}

      <div className="nf-rows-stack" data-scrolled={scrolled}>
        {continueWatchingItems.length > 0 && (
          <PosterRow
            title={t(lang, 'continueWatching')}
            items={continueWatchingItems}
            variant="cw"
            onPlay={handlePlay}
            onDetails={handleDetails}
          />
        )}

        {myListItems.length > 0 && (
          <PosterRow
            title={t(lang, 'myList')}
            items={myListItems}
            onPlay={handlePlay}
            onDetails={handleDetails}
            onSeeAll={() => navigate({ name: 'library' })}
          />
        )}

        {airingItems.length > 0 && (
          <PosterRow
            title={t(lang, 'airingThisWeek')}
            items={airingItems}
            onPlay={handlePlay}
            onDetails={handleDetails}
            onSeeAll={() => navigate({ name: 'calendar' })}
          />
        )}

        {loading && rows.length === 0 && (
          <div className="nf-row">
            <div className="nf-row-header">
              <div className="nf-skeleton" style={{ width: 260, height: 38 }} />
            </div>
            <div className="nf-row-track no-scrollbar">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="nf-skeleton" style={{ width: 420, height: 622, flexShrink: 0 }} />
              ))}
            </div>
          </div>
        )}

        {!loading && error && rows.length === 0 && (
          <div style={{ padding: '48px 68px', color: 'var(--nf-secondary)', fontSize: 28 }}>
            <p>Unable to load catalogs: {error}</p>
            <button data-focusable="true" className="nf-btn-secondary" onClick={() => navigate({ name: 'addons' })}>
              Manage Add-ons
            </button>
          </div>
        )}

        {rows.map((row) => (
          <PosterRow
            key={row.key}
            title={row.title}
            items={row.items}
            variant={row.variant}
            onPlay={handlePlay}
            onDetails={handleDetails}
            onSeeAll={
              row.catalogId && row.addonBaseUrl
                ? () =>
                    navigate({
                      name: 'category',
                      title: row.title,
                      addonBaseUrl: row.addonBaseUrl,
                      catalogId: row.catalogId,
                      type: row.type,
                      items: row.items,
                    })
                : undefined
            }
          />
        ))}
      </div>
    </div>
  );
}
