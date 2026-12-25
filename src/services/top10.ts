import { httpJson, httpRequest } from '../platform/http';
import { LruCache } from '../platform/storage';
import { MetaPreview } from '../types/models';
import { discoverTmdb } from './tmdb';

const top10Cache = new LruCache<MetaPreview[]>(24, 60 * 60 * 1000);

const COUNTRY_SLUGS: Record<string, string> = {
  ES: 'spain',
  US: 'united-states',
  GB: 'united-kingdom',
  MX: 'mexico',
  AR: 'argentina',
  CO: 'colombia',
  BR: 'brazil',
  FR: 'france',
  DE: 'germany',
  IT: 'italy',
  PT: 'portugal',
  NL: 'netherlands',
  PL: 'poland',
  IN: 'india',
  JP: 'japan',
  KR: 'south-korea',
  CA: 'canada',
  AU: 'australia',
  SE: 'sweden',
  TR: 'turkey',
};

function sagaKey(title: string): string {
  return (title || '')
    .toLowerCase()
    .replace(/[:\-–—].*$/, '')
    .replace(/\b(part|chapter|vol|volume|season)\s*\w+$/i, '')
    .replace(/\s+\d+$/, '')
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 20);
}

export function dedupeBySaga(items: MetaPreview[]): MetaPreview[] {
  const seen = new Set<string>();
  const out: MetaPreview[] = [];
  for (const item of items) {
    const key = sagaKey(item.name);
    if (key && seen.has(key)) continue;
    if (key) seen.add(key);
    out.push(item);
  }
  return out;
}

export function countryDisplayName(countryCode: string): string {
  try {
    const dn = new Intl.DisplayNames(['en'], { type: 'region' });
    return dn.of(countryCode.toUpperCase()) || countryCode;
  } catch {
    return countryCode;
  }
}

export async function buildTop10Row(
  type: 'movie' | 'series',
  country: string,
  baseCatalog: MetaPreview[],
  options: {
    tmdbApiKey?: string;
    traktClientId?: string;
    kidsMode?: boolean;
    language?: string;
  } = {}
): Promise<MetaPreview[]> {
  const cacheKey = `${type}:${country}:${options.kidsMode ? 'kids' : 'std'}:${baseCatalog.length}`;
  const cached = top10Cache.get(cacheKey);
  if (cached) return cached;

  // Kids mode uses TMDB Discover when key present, else filters base catalog
  if (options.kidsMode) {
    let pool: MetaPreview[] = [];
    if (options.tmdbApiKey) {
      pool = await discoverTmdb(
        options.tmdbApiKey,
        type,
        {
          with_genres: type === 'movie' ? '16|10751' : '16|10762',
          without_genres: '27,53,80,10752',
          certification_country: 'US',
          'certification.lte': 'PG',
        },
        options.language
      );
    }
    if (pool.length < 10) {
      const kidsFiltered = baseCatalog.filter((m) =>
        (m.genres || []).some((g) => /anim|famil|kids|child/i.test(g)) &&
        !(m.genres || []).some((g) => /horror|crime|thriller/i.test(g))
      );
      pool = [...pool, ...kidsFiltered];
    }
    const ranked = dedupeBySaga(pool).slice(0, 10).map((m, i) => ({ ...m, rank: i + 1 }));
    if (ranked.length > 0) top10Cache.set(cacheKey, ranked);
    return ranked;
  }

  // Parallel signals: JustWatch GraphQL, Trakt Trending, Netflix Tudum weekly
  const slug = COUNTRY_SLUGS[country.toUpperCase()] || 'spain';
  const scores = new Map<string, { score: number; title: string }>();

  const bump = (title: string, weight: number, rankIdx: number) => {
    const key = title.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!key) return;
    const pts = weight * Math.max(1, 35 - rankIdx);
    const cur = scores.get(key);
    if (cur) cur.score += pts;
    else scores.set(key, { score: pts, title });
  };

  await Promise.allSettled([
    // Signal 1: JustWatch GraphQL
    (async () => {
      const query = `query { popularTitles(country: "${country.toUpperCase()}", first: 30, sortBy: TRENDING, filter: { objectTypes: [${type === 'movie' ? 'MOVIE' : 'SHOW'}], monetizationTypes: [FLATRATE, FREE, ADS] }) { edges { node { content(country: "${country.toUpperCase()}", language: "en") { title } } } } }`;
      const data = await httpJson<any>('https://apis.justwatch.com/graphql', {
        method: 'POST',
        body: { query },
        timeoutMs: 4000,
      });
      const edges = data?.data?.popularTitles?.edges || [];
      edges.forEach((e: any, idx: number) => {
        const t = e?.node?.content?.title;
        if (t) bump(t, 1.0, idx);
      });
    })(),
    // Signal 2: Trakt trending (if user supplied client ID)
    (async () => {
      if (!options.traktClientId) return;
      const ep = type === 'movie' ? 'movies' : 'shows';
      const data = await httpJson<any[]>(`https://api.trakt.tv/${ep}/trending?limit=40`, {
        headers: {
          'trakt-api-version': '2',
          'trakt-api-key': options.traktClientId,
        },
        timeoutMs: 4000,
      });
      if (Array.isArray(data)) {
        data.forEach((entry, idx) => {
          const obj = entry.movie || entry.show;
          if (obj?.title) bump(obj.title, 0.9, idx);
        });
      }
    })(),
    // Signal 3: Netflix Tudum weekly country Top 10
    (async () => {
      const path = type === 'movie' ? 'films' : 'tv';
      const res = await httpRequest(`https://www.netflix.com/tudum/top10/${slug}/${path}`, {
        timeoutMs: 4000,
      });
      if (!res.ok) return;
      const matches = Array.from(res.body.matchAll(/data-title="([^"]+)"/gi)).slice(0, 10);
      matches.forEach((m, idx) => bump(m[1], 1.2, idx));
    })(),
  ]);

  // Rank base catalog items using combined signals; preserves real Cinemeta IDs & posters!
  const pool = dedupeBySaga(baseCatalog);
  const scored = pool
    .map((item, origIdx) => {
      const key = item.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      const sig = scores.get(key)?.score || 0;
      return { item, score: sig, origIdx };
    })
    .sort((a, b) => (b.score !== a.score ? b.score - a.score : a.origIdx - b.origIdx));

  const top10 = scored.slice(0, 10).map((s, idx) => ({ ...s.item, rank: idx + 1 }));
  if (top10.length > 0) top10Cache.set(cacheKey, top10);
  return top10;
}
