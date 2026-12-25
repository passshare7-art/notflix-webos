import { httpJson } from '../platform/http';
import { LruCache } from '../platform/storage';
import { CastMember, MetaDetail, MetaPreview } from '../types/models';
import { normalizeContentType } from './addonApi';

const TMDB_BASE = 'https://api.themoviedb.org/3';
export const TMDB_IMG = {
  w300: 'https://image.tmdb.org/t/p/w300',
  w342: 'https://image.tmdb.org/t/p/w342',
  w500: 'https://image.tmdb.org/t/p/w500',
  w1280: 'https://image.tmdb.org/t/p/w1280',
};

const tmdbCache = new LruCache<any>(96, 30 * 60 * 1000);

export function normalizeTmdbLanguage(raw: string): string {
  const l = (raw || 'en-US').trim();
  const map: Record<string, string> = {
    en: 'en-US',
    es: 'es-ES',
    'es-419': 'es-MX',
    'pt-br': 'pt-BR',
    pt: 'pt-PT',
    fr: 'fr-FR',
    de: 'de-DE',
    it: 'it-IT',
    ja: 'ja-JP',
    ko: 'ko-KR',
    zh: 'zh-CN',
    iw: 'he-IL',
    in: 'id-ID',
  };
  return map[l.toLowerCase()] || l;
}

async function tmdbGet<T = any>(
  apiKey: string,
  path: string,
  params: Record<string, string | number | undefined> = {}
): Promise<T | null> {
  if (!apiKey.trim()) return null;
  const q = new URLSearchParams();
  q.set('api_key', apiKey.trim());
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') q.set(k, String(v));
  });
  const url = `${TMDB_BASE}${path}?${q.toString()}`;
  const cached = tmdbCache.get(url);
  if (cached) return cached as T;
  try {
    const data = await httpJson<T>(url, { timeoutMs: 12000 });
    tmdbCache.set(url, data);
    return data;
  } catch {
    return null;
  }
}

export async function findTmdbByImdb(apiKey: string, imdbId: string): Promise<{ tmdbId: number; type: 'movie' | 'series' } | null> {
  if (!apiKey || !imdbId.startsWith('tt')) return null;
  const data = await tmdbGet<any>(apiKey, `/find/${imdbId}`, { external_source: 'imdb_id' });
  if (!data) return null;
  if (data.movie_results?.length > 0) return { tmdbId: data.movie_results[0].id, type: 'movie' };
  if (data.tv_results?.length > 0) return { tmdbId: data.tv_results[0].id, type: 'series' };
  return null;
}

export function pickBestImage(
  images: Array<{ file_path: string; iso_639_1?: string | null; iso_3166_1?: string | null; vote_average?: number }> | undefined,
  lang: string,
  preferTextless = false
): string | undefined {
  if (!images || images.length === 0) return undefined;
  const baseLang = lang.split('-')[0].toLowerCase();
  const region = lang.split('-')[1]?.toUpperCase();

  if (preferTextless) {
    const nullLang = images.find((i) => !i.iso_639_1);
    if (nullLang) return nullLang.file_path;
  }
  const exact = images.find((i) => i.iso_639_1?.toLowerCase() === baseLang && (!region || i.iso_3166_1 === region));
  if (exact) return exact.file_path;
  const sameLang = images.find((i) => i.iso_639_1?.toLowerCase() === baseLang);
  if (sameLang) return sameLang.file_path;
  const en = images.find((i) => i.iso_639_1?.toLowerCase() === 'en');
  if (en) return en.file_path;
  return images[0].file_path;
}

function pickBestTrailer(videos: any[] | undefined, lang: string): Array<{ source: string; type: string; name?: string; official?: boolean }> {
  if (!Array.isArray(videos)) return [];
  const ytRe = /^[a-zA-Z0-9_-]{11}$/;
  const isLatAm = lang.toLowerCase().includes('mx') || lang.toLowerCase().includes('419');
  const filtered = videos.filter((v) => v.site === 'YouTube' && ytRe.test(v.key || ''));
  const typeScore = (t: string) => ({ trailer: 0, teaser: 1, clip: 2, featurette: 3 }[(t || '').toLowerCase()] ?? 4);
  const regionScore = (v: any) => {
    if (isLatAm && v.iso_3166_1 === 'MX') return 0;
    if (isLatAm && ['AR', 'CO', 'CL'].includes(v.iso_3166_1)) return 1;
    if (v.iso_639_1 === lang.split('-')[0].toLowerCase()) return 2;
    return 3;
  };
  return filtered
    .sort((a, b) => {
      const r = regionScore(a) - regionScore(b);
      if (r !== 0) return r;
      const t = typeScore(a.type) - typeScore(b.type);
      if (t !== 0) return t;
      if (Boolean(a.official) !== Boolean(b.official)) return a.official ? -1 : 1;
      return String(b.published_at || '').localeCompare(String(a.published_at || ''));
    })
    .map((v) => ({ source: v.key, type: v.type || 'Trailer', name: v.name, official: Boolean(v.official) }));
}

export async function enrichMetaWithTmdb(
  apiKey: string,
  meta: MetaDetail,
  rawLanguage = 'en-US'
): Promise<MetaDetail> {
  if (!apiKey.trim()) return meta;
  const lang = normalizeTmdbLanguage(rawLanguage);
  let tmdbId = meta.tmdbId;
  const normType = normalizeContentType(meta.type);

  if (!tmdbId && meta.id.startsWith('tmdb:')) {
    tmdbId = parseInt(meta.id.slice(5), 10);
  }
  if (!tmdbId && (meta.imdbId || meta.id.startsWith('tt'))) {
    const found = await findTmdbByImdb(apiKey, meta.imdbId || meta.id);
    if (found) tmdbId = found.tmdbId;
  }
  if (!tmdbId) return meta;

  const endpoint = normType === 'series' ? `/tv/${tmdbId}` : `/movie/${tmdbId}`;
  const data = await tmdbGet<any>(apiKey, endpoint, {
    language: lang,
    append_to_response: 'credits,images,videos,recommendations,release_dates,content_ratings',
    include_image_language: `${lang.split('-')[0]},en,null`,
  });
  if (!data) return meta;

  let overview = data.overview || meta.description;
  if (!overview && lang !== 'en-US') {
    const enData = await tmdbGet<any>(apiKey, endpoint, { language: 'en-US' });
    overview = enData?.overview || meta.description;
  }

  const logoPath = pickBestImage(data.images?.logos, lang, false);
  const backdropPath = data.backdrop_path || pickBestImage(data.images?.backdrops, lang, true);
  let trailers = pickBestTrailer(data.videos?.results, lang);
  if (trailers.length === 0 && lang !== 'en-US') {
    const enVids = await tmdbGet<any>(apiKey, `${endpoint}/videos`, { language: 'en-US' });
    trailers = pickBestTrailer(enVids?.results, 'en-US');
  }

  let ageRating = meta.ageRating;
  if (normType === 'movie' && Array.isArray(data.release_dates?.results)) {
    const pick =
      data.release_dates.results.find((r: any) => r.iso_3166_1 === 'ES') ||
      data.release_dates.results.find((r: any) => r.iso_3166_1 === 'US') ||
      data.release_dates.results[0];
    const cert = pick?.release_dates?.find((d: any) => d.certification)?.certification;
    if (cert) ageRating = cert;
  } else if (normType === 'series' && Array.isArray(data.content_ratings?.results)) {
    const pick =
      data.content_ratings.results.find((r: any) => r.iso_3166_1 === 'ES') ||
      data.content_ratings.results.find((r: any) => r.iso_3166_1 === 'US') ||
      data.content_ratings.results[0];
    if (pick?.rating) ageRating = pick.rating;
  }

  const credits: CastMember[] = Array.isArray(data.credits?.cast)
    ? data.credits.cast.slice(0, 18).map((c: any) => ({
        id: c.id,
        name: c.name,
        character: c.character,
        profilePath: c.profile_path ? `${TMDB_IMG.w300}${c.profile_path}` : undefined,
      }))
    : meta.credits || [];

  const moreLikeThis: MetaPreview[] = Array.isArray(data.recommendations?.results)
    ? data.recommendations.results
        .filter((r: any) => (r.vote_count || 0) >= 20 || (r.vote_average || 0) >= 6.0)
        .slice(0, 16)
        .map((r: any) => ({
          id: `tmdb:${r.id}`,
          tmdbId: r.id,
          type: normType,
          name: r.title || r.name || 'Untitled',
          poster: r.poster_path ? `${TMDB_IMG.w500}${r.poster_path}` : undefined,
          background: r.backdrop_path ? `${TMDB_IMG.w1280}${r.backdrop_path}` : undefined,
          imdbRating: r.vote_average ? Number(r.vote_average.toFixed(1)) : undefined,
          ratingSource: r.vote_average ? 'TMDB' : undefined,
          releaseInfo: String(r.release_date || r.first_air_date || '').slice(0, 4) || undefined,
          description: r.overview || undefined,
        }))
    : meta.moreLikeThis || [];

  return {
    ...meta,
    tmdbId,
    name: data.title || data.name || meta.name,
    description: overview,
    logo: logoPath ? `${TMDB_IMG.w500}${logoPath}` : meta.logo,
    background: backdropPath ? `${TMDB_IMG.w1280}${backdropPath}` : meta.background,
    poster: meta.poster || (data.poster_path ? `${TMDB_IMG.w500}${data.poster_path}` : undefined),
    ageRating,
    credits,
    moreLikeThis,
    trailers: trailers.length > 0 ? trailers : meta.trailers,
    trailerStreams:
      trailers.length > 0
        ? trailers.map((t) => ({ ytId: t.source, title: t.name }))
        : meta.trailerStreams,
    ratings: {
      ...(meta.ratings || {}),
      tmdb: data.vote_average ? Number(data.vote_average.toFixed(1)) : meta.ratings?.tmdb,
      imdb: typeof meta.imdbRating === 'number' ? meta.imdbRating : meta.ratings?.imdb,
    },
    collection: data.belongs_to_collection
      ? {
          id: data.belongs_to_collection.id,
          name: data.belongs_to_collection.name,
          poster: data.belongs_to_collection.poster_path
            ? `${TMDB_IMG.w500}${data.belongs_to_collection.poster_path}`
            : undefined,
          backdrop: data.belongs_to_collection.backdrop_path
            ? `${TMDB_IMG.w1280}${data.belongs_to_collection.backdrop_path}`
            : undefined,
        }
      : meta.collection,
  };
}

export async function fetchPersonDetail(apiKey: string, personId: number, language = 'en-US') {
  const data = await tmdbGet<any>(apiKey, `/person/${personId}`, {
    language: normalizeTmdbLanguage(language),
    append_to_response: 'combined_credits',
  });
  if (!data) return null;
  const credits: MetaPreview[] = (data.combined_credits?.cast || [])
    .filter((c: any) => c.poster_path)
    .sort((a: any, b: any) => (b.popularity || 0) - (a.popularity || 0))
    .slice(0, 24)
    .map((c: any) => ({
      id: `tmdb:${c.id}`,
      tmdbId: c.id,
      type: c.media_type === 'tv' ? 'series' : 'movie',
      name: c.title || c.name || 'Untitled',
      poster: `${TMDB_IMG.w500}${c.poster_path}`,
      background: c.backdrop_path ? `${TMDB_IMG.w1280}${c.backdrop_path}` : undefined,
      releaseInfo: String(c.release_date || c.first_air_date || '').slice(0, 4) || undefined,
      imdbRating: c.vote_average ? Number(c.vote_average.toFixed(1)) : undefined,
      ratingSource: c.vote_average ? 'TMDB' : undefined,
    }));
  return {
    id: data.id,
    name: data.name,
    biography: data.biography,
    birthday: data.birthday,
    placeOfBirth: data.place_of_birth,
    profilePath: data.profile_path ? `${TMDB_IMG.w500}${data.profile_path}` : undefined,
    knownForDepartment: data.known_for_department,
    credits,
  };
}

export async function discoverTmdb(
  apiKey: string,
  type: 'movie' | 'series',
  params: Record<string, string | number | undefined>,
  language = 'en-US'
): Promise<MetaPreview[]> {
  const endpoint = type === 'series' ? '/discover/tv' : '/discover/movie';
  const data = await tmdbGet<any>(apiKey, endpoint, {
    language: normalizeTmdbLanguage(language),
    sort_by: 'popularity.desc',
    include_adult: 'false',
    ...params,
  });
  if (!Array.isArray(data?.results)) return [];
  return data.results.map((r: any) => ({
    id: `tmdb:${r.id}`,
    tmdbId: r.id,
    type,
    name: r.title || r.name || 'Untitled',
    poster: r.poster_path ? `${TMDB_IMG.w500}${r.poster_path}` : undefined,
    background: r.backdrop_path ? `${TMDB_IMG.w1280}${r.backdrop_path}` : undefined,
    imdbRating: r.vote_average ? Number(r.vote_average.toFixed(1)) : undefined,
    ratingSource: r.vote_average ? 'TMDB' : undefined,
    releaseInfo: String(r.release_date || r.first_air_date || '').slice(0, 4) || undefined,
    description: r.overview || undefined,
  }));
}

export async function searchTmdbMulti(apiKey: string, query: string, language = 'en-US'): Promise<MetaPreview[]> {
  const data = await tmdbGet<any>(apiKey, '/search/multi', {
    query,
    language: normalizeTmdbLanguage(language),
    include_adult: 'false',
  });
  if (!Array.isArray(data?.results)) return [];
  return data.results
    .filter((r: any) => r.media_type === 'movie' || r.media_type === 'tv')
    .map((r: any) => ({
      id: `tmdb:${r.id}`,
      tmdbId: r.id,
      type: r.media_type === 'tv' ? 'series' : 'movie',
      name: r.title || r.name || 'Untitled',
      poster: r.poster_path ? `${TMDB_IMG.w500}${r.poster_path}` : undefined,
      background: r.backdrop_path ? `${TMDB_IMG.w1280}${r.backdrop_path}` : undefined,
      imdbRating: r.vote_average ? Number(r.vote_average.toFixed(1)) : undefined,
      ratingSource: r.vote_average ? 'TMDB' : undefined,
      releaseInfo: String(r.release_date || r.first_air_date || '').slice(0, 4) || undefined,
      description: r.overview || undefined,
    }));
}
