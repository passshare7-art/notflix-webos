import { httpJson, httpRequest } from '../platform/http';
import { LruCache } from '../platform/storage';
import {
  Addon,
  AddonManifest,
  AddonResource,
  MetaDetail,
  MetaPreview,
  StreamItem,
  SubtitleItem,
} from '../types/models';

export const DEFAULT_ADDON_URLS = [
  'https://v3-cinemeta.strem.io',
  'https://opensubtitles-v3.strem.io',
];

const MANIFEST_TTL_MS = 6 * 60 * 60 * 1000;
const META_TTL_MS = 6 * 60 * 60 * 1000;

const metaCache = new LruCache<MetaDetail>(64, META_TTL_MS);
const catalogCache = new LruCache<MetaPreview[]>(48, 10 * 60 * 1000);

export function canonicalizeAddonUrl(rawUrl: string): { baseUrl: string; manifestUrl: string; query: string } {
  const trimmed = rawUrl.trim().replace(/^stremio:\/\//i, 'https://');
  if (!trimmed) throw new Error('Empty addon URL');
  const qIdx = trimmed.indexOf('?');
  const pathPart = (qIdx >= 0 ? trimmed.slice(0, qIdx) : trimmed).replace(/\/+$/, '');
  const query = qIdx >= 0 ? trimmed.slice(qIdx) : '';
  const basePath = pathPart.replace(/\/manifest\.json$/i, '');
  return {
    baseUrl: basePath,
    manifestUrl: `${basePath}/manifest.json${query}`,
    query,
  };
}

function splitAddonBase(addonBaseOrManifest: string): { basePath: string; query: string } {
  const canon = canonicalizeAddonUrl(addonBaseOrManifest);
  return { basePath: canon.baseUrl, query: canon.query };
}

export function normalizeContentType(type: string): string {
  const lower = (type || '').toLowerCase();
  return lower === 'tv' ? 'series' : lower;
}

export function addonSupportsResource(
  addon: Addon,
  resourceName: string,
  contentType?: string,
  id?: string
): boolean {
  if (!addon.enabled || addon.isPlaceholder) return false;
  const resources = addon.manifest.resources || [];
  const normType = contentType ? normalizeContentType(contentType) : undefined;
  const targetRes = resourceName.toLowerCase();

  for (const r of resources) {
    if (typeof r === 'string') {
      if (r.toLowerCase() === targetRes || (targetRes === 'subtitles' && r.toLowerCase() === 'subtitle')) {
        const types = addon.manifest.types || [];
        if (normType && types.length > 0 && !types.some((t) => normalizeContentType(t) === normType)) {
          continue;
        }
        const prefixes = addon.manifest.idPrefixes || [];
        if (id && prefixes.length > 0 && !prefixes.some((p) => id.startsWith(p))) {
          continue;
        }
        return true;
      }
    } else if (r && typeof r === 'object') {
      const obj = r as AddonResource;
      const name = (obj.name || '').toLowerCase();
      if (name === targetRes || (targetRes === 'subtitles' && name === 'subtitle')) {
        const types = obj.types || addon.manifest.types || [];
        if (normType && types.length > 0 && !types.some((t) => normalizeContentType(t) === normType)) {
          continue;
        }
        const prefixes = obj.idPrefixes || addon.manifest.idPrefixes || [];
        if (id && prefixes.length > 0 && !prefixes.some((p) => id.startsWith(p))) {
          continue;
        }
        return true;
      }
    }
  }
  return false;
}

export function isTrackingAddon(addon: Addon): boolean {
  const resources = addon.manifest.resources || [];
  return resources.some((r) => {
    const name = (typeof r === 'string' ? r : r.name || '').toLowerCase();
    return name === 'player' || name === 'library';
  });
}

export function placeholderAddon(rawUrl: string): Addon {
  const canon = canonicalizeAddonUrl(rawUrl);
  return {
    baseUrl: canon.baseUrl,
    manifestUrl: canon.manifestUrl,
    manifest: {
      id: canon.baseUrl,
      version: '0.0.0',
      name: canon.baseUrl.replace(/^https?:\/\//i, '').split('/')[0] || canon.baseUrl,
      description: 'Manifest unavailable (offline or unreachable). Remove or retry.',
      types: [],
      catalogs: [],
      resources: [],
    },
    enabled: true,
    isPlaceholder: true,
    cachedAt: 0,
  };
}

export async function fetchManifest(rawUrl: string): Promise<Addon> {
  const canon = canonicalizeAddonUrl(rawUrl);
  const manifest = await httpJson<AddonManifest>(canon.manifestUrl, { timeoutMs: 12000 });
  if (!manifest || !manifest.id || !manifest.name) {
    throw new Error('Invalid Stremio addon manifest (missing id or name)');
  }
  return {
    baseUrl: canon.baseUrl,
    manifestUrl: canon.manifestUrl,
    manifest,
    enabled: true,
    isPlaceholder: false,
    cachedAt: Date.now(),
  };
}

export function isManifestFresh(addon: Addon): boolean {
  if (addon.isPlaceholder || !addon.cachedAt) return false;
  return Date.now() - addon.cachedAt < MANIFEST_TTL_MS;
}

function encodeExtraArgs(extra?: Record<string, string | number>): string {
  if (!extra) return '';
  const pairs = Object.entries(extra)
    .filter(([, v]) => v !== undefined && v !== null && String(v) !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v)).replace(/\+/g, '%20')}`);
  return pairs.length > 0 ? `/${pairs.join('&')}` : '';
}

function normalizeMetaPreview(raw: any, typeFallback: string, addonBaseUrl: string): MetaPreview {
  const ratingRaw = raw.imdbRating ?? raw.rating;
  const parsedRating = ratingRaw !== undefined && ratingRaw !== null ? parseFloat(String(ratingRaw)) : undefined;
  const yearMatch = String(raw.releaseInfo || raw.year || '').match(/\b(19|20)\d{2}\b/);
  const rtMatch = String(raw.runtime || '').match(/\d+/);
  const rawId = String(raw.id || '');
  return {
    id: rawId,
    type: normalizeContentType(raw.type || typeFallback),
    name: String(raw.name || raw.title || 'Untitled'),
    poster: raw.poster || undefined,
    posterShape: raw.posterShape || 'poster',
    background: raw.background || undefined,
    logo: raw.logo || undefined,
    description: raw.description || raw.overview || undefined,
    releaseInfo: raw.releaseInfo || (raw.year ? String(raw.year) : undefined),
    year: yearMatch ? parseInt(yearMatch[0], 10) : undefined,
    imdbRating: parsedRating && !Number.isNaN(parsedRating) ? parsedRating : undefined,
    ratingSource: parsedRating && !Number.isNaN(parsedRating) ? 'IMDb' : undefined,
    genres: Array.isArray(raw.genres) ? raw.genres : Array.isArray(raw.genre) ? raw.genre : undefined,
    runtime: raw.runtime || undefined,
    runtimeMinutes: rtMatch ? parseInt(rtMatch[0], 10) : undefined,
    cast: Array.isArray(raw.cast) ? raw.cast : undefined,
    director: Array.isArray(raw.director) ? raw.director : undefined,
    trailerStreams: Array.isArray(raw.trailerStreams) ? raw.trailerStreams : undefined,
    addonBaseUrl,
    imdbId: rawId.startsWith('tt') ? rawId : undefined,
    tmdbId: raw.moviedb_id ? Number(raw.moviedb_id) : undefined,
    status: raw.status || undefined,
  };
}

export async function fetchCatalog(
  addonBaseUrl: string,
  type: string,
  catalogId: string,
  extra?: Record<string, string | number>,
  skipCache = false
): Promise<MetaPreview[]> {
  const { basePath, query } = splitAddonBase(addonBaseUrl);
  const normType = normalizeContentType(type);
  const extraSeg = encodeExtraArgs(extra);
  const url = `${basePath}/catalog/${encodeURIComponent(normType)}/${encodeURIComponent(catalogId)}${extraSeg}.json${query}`;

  if (!skipCache) {
    const cached = catalogCache.get(url);
    if (cached) return cached;
  }

  const data = await httpJson<{ metas?: any[] }>(url, { timeoutMs: 15000 });
  const metas = Array.isArray(data?.metas)
    ? data.metas.map((m) => normalizeMetaPreview(m, normType, addonBaseUrl))
    : [];
  catalogCache.set(url, metas);
  return metas;
}

export async function fetchMeta(
  addons: Addon[],
  type: string,
  id: string,
  preferredAddonBaseUrl?: string
): Promise<MetaDetail | null> {
  const normType = normalizeContentType(type);
  const cacheKey = `${normType}:${id}`;
  const cached = metaCache.get(cacheKey);
  if (cached) return cached;

  const candidates = addons
    .filter((a) => addonSupportsResource(a, 'meta', normType, id))
    .sort((a, b) => {
      if (preferredAddonBaseUrl) {
        if (a.baseUrl === preferredAddonBaseUrl) return -1;
        if (b.baseUrl === preferredAddonBaseUrl) return 1;
      }
      const aHasPrefix = (a.manifest.idPrefixes || []).length > 0 ? 1 : 0;
      const bHasPrefix = (b.manifest.idPrefixes || []).length > 0 ? 1 : 0;
      return bHasPrefix - aHasPrefix;
    });

  // Always include Cinemeta fallback if not already in candidates
  const hasCinemeta = candidates.some((a) => a.baseUrl.includes('cinemeta.strem.io'));
  const urlsToTry: Array<{ baseUrl: string }> = [...candidates];
  if (!hasCinemeta && id.startsWith('tt')) {
    urlsToTry.push({ baseUrl: 'https://v3-cinemeta.strem.io' });
  }

  for (const cand of urlsToTry) {
    try {
      const { basePath, query } = splitAddonBase(cand.baseUrl);
      const url = `${basePath}/meta/${encodeURIComponent(normType)}/${encodeURIComponent(id)}.json${query}`;
      const data = await httpJson<{ meta?: any }>(url, { timeoutMs: 12000 });
      if (data?.meta && (data.meta.name || data.meta.title)) {
        const raw = data.meta;
        const base = normalizeMetaPreview(raw, normType, cand.baseUrl);
        const detail: MetaDetail = {
          ...base,
          videos: Array.isArray(raw.videos)
            ? raw.videos.map((v: any) => ({
                id: String(v.id || `${id}:${v.season}:${v.episode ?? v.number}`),
                title: v.title || v.name || undefined,
                name: v.name || v.title || undefined,
                season: v.season !== undefined ? Number(v.season) : undefined,
                episode: v.episode !== undefined ? Number(v.episode) : v.number !== undefined ? Number(v.number) : undefined,
                number: v.number !== undefined ? Number(v.number) : undefined,
                released: v.released || v.firstAired || undefined,
                firstAired: v.firstAired || v.released || undefined,
                overview: v.overview || v.description || undefined,
                thumbnail: v.thumbnail || undefined,
                runtime: v.runtime || undefined,
                streams: Array.isArray(v.streams) ? v.streams : undefined,
              }))
            : undefined,
          country: raw.country || undefined,
          language: raw.language || undefined,
          awards: raw.awards || undefined,
          links: Array.isArray(raw.links) ? raw.links : undefined,
          behaviorHints: raw.behaviorHints || undefined,
          trailers: Array.isArray(raw.trailers)
            ? raw.trailers.map((t: any) => ({ source: String(t.source || ''), type: String(t.type || 'Trailer') }))
            : undefined,
        };
        metaCache.set(cacheKey, detail);
        return detail;
      }
    } catch {
      // Try next addon
    }
  }
  return null;
}

/**
 * Normalize ClearKey DRM hints (matching Notflix Stream.kt:214-251).
 */
export function normalizeClearKeys(raw: unknown): string | undefined {
  if (!raw) return undefined;
  const pairs: string[] = [];

  const toHex = (val: string): string | null => {
    const clean = val.trim().replace(/-/g, '');
    if (/^[0-9a-fA-F]{32}$/.test(clean)) return clean.toLowerCase();
    // Base64url decode
    try {
      const b64 = clean.replace(/-/g, '+').replace(/_/g, '/');
      const pad = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
      const bin = atob(pad);
      if (bin.length !== 16) return null;
      let hex = '';
      for (let i = 0; i < bin.length; i++) {
        hex += bin.charCodeAt(i).toString(16).padStart(2, '0');
      }
      return hex;
    } catch {
      return null;
    }
  };

  if (typeof raw === 'string') {
    raw.split(',').forEach((entry) => {
      const [kid, k] = entry.split(':');
      if (kid && k) {
        const kh = toHex(kid);
        const vh = toHex(k);
        if (kh && vh) pairs.push(`${kh}:${vh}`);
      }
    });
  } else if (Array.isArray(raw)) {
    raw.forEach((item: any) => {
      if (item?.kid && item?.k) {
        const kh = toHex(String(item.kid));
        const vh = toHex(String(item.k));
        if (kh && vh) pairs.push(`${kh}:${vh}`);
      }
    });
  } else if (typeof raw === 'object') {
    Object.entries(raw as Record<string, string>).forEach(([kid, k]) => {
      const kh = toHex(kid);
      const vh = toHex(String(k));
      if (kh && vh) pairs.push(`${kh}:${vh}`);
    });
  }

  return pairs.length > 0 ? pairs.join(',') : undefined;
}

export function deduplicateStreams(streams: StreamItem[]): StreamItem[] {
  const seen = new Set<string>();
  const out: StreamItem[] = [];
  for (const s of streams) {
    const key = s.infoHash
      ? `ih:${s.infoHash.toLowerCase()}:${s.fileIdx ?? 0}`
      : s.url
      ? `u:${s.url}|${s.name || ''}`
      : s.ytId
      ? `yt:${s.ytId}`
      : s.externalUrl
      ? `ext:${s.externalUrl}`
      : `t:${s.addonId || ''}:${s.title || ''}:${s.name || ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(s);
  }
  return out;
}

export async function fetchStreams(
  addons: Addon[],
  type: string,
  videoId: string,
  meta?: MetaDetail | null,
  onPartial?: (streams: StreamItem[]) => void
): Promise<StreamItem[]> {
  const normType = normalizeContentType(type);
  const candidates = addons.filter((a) => addonSupportsResource(a, 'stream', normType, videoId));
  let collected: StreamItem[] = [];

  await Promise.allSettled(
    candidates.map(async (addon) => {
      try {
        const { basePath, query } = splitAddonBase(addon.baseUrl);
        const url = `${basePath}/stream/${encodeURIComponent(normType)}/${encodeURIComponent(videoId)}.json${query}`;
        const data = await httpJson<{ streams?: any[] }>(url, { timeoutMs: 18000 });
        if (!Array.isArray(data?.streams)) return;
        const parsed: StreamItem[] = data.streams.map((raw, idx) => ({
          id: `${addon.manifest.id}:${idx}`,
          name: raw.name || undefined,
          title: raw.title || undefined,
          description: raw.description || undefined,
          url: raw.url || undefined,
          ytId: raw.ytId || undefined,
          infoHash: raw.infoHash || undefined,
          fileIdx: raw.fileIdx !== undefined ? Number(raw.fileIdx) : undefined,
          externalUrl: raw.externalUrl || undefined,
          sources: Array.isArray(raw.sources) ? raw.sources : undefined,
          subtitles: Array.isArray(raw.subtitles)
            ? raw.subtitles.map((sub: any, si: number) => ({
                id: String(sub.id || `${addon.manifest.id}:sub:${si}`),
                url: String(sub.url || ''),
                lang: String(sub.lang || 'und'),
                label: sub.label || undefined,
                addonName: addon.customName || addon.manifest.name,
                isExternal: true,
              }))
            : undefined,
          behaviorHints: raw.behaviorHints || undefined,
          addonId: addon.manifest.id,
          addonName: addon.customName || addon.manifest.name,
          addonBaseUrl: addon.baseUrl,
          addonLogo: addon.manifest.logo || undefined,
          resolvedHeaders: raw.behaviorHints?.proxyHeaders?.request || undefined,
          clearKeys: normalizeClearKeys(raw.behaviorHints?.clearKeys),
        }));
        collected = deduplicateStreams([...collected, ...parsed]);
        onPartial?.(collected);
      } catch {
        // One failing addon must not break others
      }
    })
  );

  // Fallback to inline meta.videos[].streams when stream endpoints return empty
  if (collected.length === 0 && meta?.videos) {
    const ep = meta.videos.find((v) => v.id === videoId);
    if (ep?.streams && ep.streams.length > 0) {
      collected = deduplicateStreams(ep.streams);
    }
  }

  return collected;
}

export async function fetchSubtitles(
  addons: Addon[],
  type: string,
  videoId: string,
  extra?: { videoHash?: string; videoSize?: number; filename?: string }
): Promise<SubtitleItem[]> {
  if (videoId.startsWith('srv1:')) return [];
  const normType = normalizeContentType(type);
  const candidates = addons.filter((a) => addonSupportsResource(a, 'subtitles', normType, videoId));
  const extraSeg = encodeExtraArgs(extra as Record<string, string | number>);
  const results: SubtitleItem[] = [];

  await Promise.allSettled(
    candidates.map(async (addon) => {
      try {
        const { basePath, query } = splitAddonBase(addon.baseUrl);
        const url = `${basePath}/subtitles/${encodeURIComponent(normType)}/${encodeURIComponent(videoId)}${extraSeg}.json${query}`;
        const data = await httpJson<{ subtitles?: any[] }>(url, { timeoutMs: 20000 });
        if (!Array.isArray(data?.subtitles)) return;
        for (const sub of data.subtitles) {
          if (!sub?.url) continue;
          results.push({
            id: String(sub.id || `${addon.manifest.id}:${sub.url}`),
            url: String(sub.url),
            lang: String(sub.lang || 'und'),
            label: sub.label || undefined,
            addonName: addon.customName || addon.manifest.name,
            isExternal: true,
          });
        }
      } catch {
        // Ignore individual subtitle addon failures
      }
    })
  );

  return results;
}

export async function sendTrackingAddonEvent(
  addons: Addon[],
  consentMap: Record<string, boolean>,
  resource: 'player' | 'library',
  action: 'start' | 'pause' | 'stop' | 'libraryAdd' | 'libraryRemove' | 'watched' | 'unwatched',
  payload: Record<string, string | number | undefined>
): Promise<void> {
  const targets = addons.filter(
    (a) => a.enabled && !a.isPlaceholder && consentMap[a.baseUrl] === true && addonSupportsResource(a, resource)
  );
  await Promise.allSettled(
    targets.map(async (addon) => {
      const { basePath, query } = splitAddonBase(addon.baseUrl);
      const q = new URLSearchParams();
      q.set('action', action);
      Object.entries(payload).forEach(([k, v]) => {
        if (v !== undefined) q.set(k, String(v));
      });
      const sep = query ? '&' : '?';
      await httpRequest(`${basePath}/${resource}/event${query}${sep}${q.toString()}`, {
        method: 'GET',
        headers: { 'Cache-Control': 'no-cache' },
        timeoutMs: 6000,
      });
    })
  );
}
