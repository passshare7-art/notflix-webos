import { httpJson, httpRequest } from '../platform/http';
import { CalendarEpisodeItem, ExternalRatings, SkipSegment } from '../types/models';

const TRAKT_BASE = 'https://api.trakt.tv';
const SIMKL_BASE = 'https://api.simkl.com';
const MDBLIST_BASE = 'https://api.mdblist.com';
const ANISKIP_BASE = 'https://api.aniskip.com/v2';
const ANIMESKIP_BASE = 'https://api.anime-skip.com/graphql';
const PARENTAL_BASE = 'https://api.tiffara.com';

// --- Trakt ---
function traktHeaders(clientId: string, accessToken?: string): Record<string, string> {
  const h: Record<string, string> = {
    'Content-Type': 'application/json',
    'trakt-api-version': '2',
    'trakt-api-key': clientId,
  };
  if (accessToken) h.Authorization = `Bearer ${accessToken}`;
  return h;
}

export async function traktRequestDeviceCode(clientId: string): Promise<{
  device_code: string;
  user_code: string;
  verification_url: string;
  expires_in: number;
  interval: number;
}> {
  return httpJson(`${TRAKT_BASE}/oauth/device/code`, {
    method: 'POST',
    headers: traktHeaders(clientId),
    body: { client_id: clientId },
  });
}

export async function traktPollDeviceToken(
  clientId: string,
  clientSecret: string,
  deviceCode: string
): Promise<{ status: 'pending' | 'approved' | 'expired' | 'denied'; token?: any }> {
  const res = await httpRequest(`${TRAKT_BASE}/oauth/device/token`, {
    method: 'POST',
    headers: traktHeaders(clientId),
    body: {
      code: deviceCode,
      client_id: clientId,
      client_secret: clientSecret || undefined,
    },
  });
  if (res.status === 200) return { status: 'approved', token: JSON.parse(res.body) };
  if (res.status === 400 || res.status === 429) return { status: 'pending' };
  if (res.status === 418) return { status: 'denied' };
  return { status: 'expired' };
}

export async function traktGetUser(clientId: string, accessToken: string): Promise<{ username: string } | null> {
  try {
    const data = await httpJson<any>(`${TRAKT_BASE}/users/settings`, {
      headers: traktHeaders(clientId, accessToken),
    });
    return data?.user ? { username: data.user.username || data.user.name || 'Trakt User' } : null;
  } catch {
    return null;
  }
}

export async function traktScrobble(
  clientId: string,
  accessToken: string,
  action: 'start' | 'pause' | 'stop',
  payload: { type: 'movie' | 'episode'; imdbId: string; progressPct: number; season?: number; episode?: number }
): Promise<void> {
  if (!clientId || !accessToken || !payload.imdbId.startsWith('tt')) return;
  const body =
    payload.type === 'movie'
      ? { movie: { ids: { imdb: payload.imdbId } }, progress: payload.progressPct }
      : {
          show: { ids: { imdb: payload.imdbId } },
          episode: { season: payload.season || 1, number: payload.episode || 1 },
          progress: payload.progressPct,
        };
  try {
    await httpRequest(`${TRAKT_BASE}/scrobble/${action}`, {
      method: 'POST',
      headers: traktHeaders(clientId, accessToken),
      body,
      timeoutMs: 8000,
    });
  } catch {}
}

export async function traktFetchCalendar(
  clientId: string,
  accessToken: string,
  days = 30
): Promise<CalendarEpisodeItem[]> {
  if (!clientId || !accessToken) return [];
  const start = new Date().toISOString().slice(0, 10);
  try {
    const data = await httpJson<any[]>(
      `${TRAKT_BASE}/calendars/my/shows/${start}/${days}?extended=full`,
      { headers: traktHeaders(clientId, accessToken), timeoutMs: 12000 }
    );
    if (!Array.isArray(data)) return [];
    return data.map((row) => {
      const airTs = Date.parse(row.first_aired || '') || Date.now();
      return {
        id: `${row.show?.ids?.imdb || row.show?.ids?.trakt}:${row.episode?.season}:${row.episode?.number}`,
        showId: row.show?.ids?.imdb || `trakt:${row.show?.ids?.trakt}`,
        showTitle: row.show?.title || 'Unknown Show',
        season: row.episode?.season || 1,
        episode: row.episode?.number || 1,
        episodeTitle: row.episode?.title || `Episode ${row.episode?.number}`,
        airDate: new Date(airTs).toISOString().slice(0, 10),
        airTimestamp: airTs,
        overview: row.episode?.overview || undefined,
        source: 'trakt',
      };
    });
  } catch {
    return [];
  }
}

// --- Simkl PIN ---
export async function simklStartPin(clientId: string): Promise<{
  user_code: string;
  verification_url: string;
  expires_in: number;
  interval: number;
}> {
  return httpJson(`${SIMKL_BASE}/oauth/pin?client_id=${encodeURIComponent(clientId)}`);
}

export async function simklPollPin(clientId: string, userCode: string): Promise<{
  result: 'OK' | 'Authorization pending' | string;
  access_token?: string;
}> {
  return httpJson(`${SIMKL_BASE}/oauth/pin/${encodeURIComponent(userCode)}?client_id=${encodeURIComponent(clientId)}`);
}

export async function simklGetUser(clientId: string, accessToken: string): Promise<string | null> {
  try {
    const data = await httpJson<any>(`${SIMKL_BASE}/users/settings?client_id=${encodeURIComponent(clientId)}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    return data?.user?.name || null;
  } catch {
    return null;
  }
}

// --- MDBList ---
export async function fetchMdbListRatings(apiKey: string, imdbId: string, type: 'movie' | 'series'): Promise<ExternalRatings | null> {
  if (!apiKey.trim() || !imdbId.startsWith('tt')) return null;
  try {
    const kind = type === 'series' ? 'show' : 'movie';
    const data = await httpJson<any>(`${MDBLIST_BASE}/?apikey=${encodeURIComponent(apiKey.trim())}&i=${imdbId}&m=${kind}`);
    const ratings: ExternalRatings = {};
    if (Array.isArray(data?.ratings)) {
      for (const r of data.ratings) {
        const src = String(r.source || '').toLowerCase();
        const val = Number(r.value);
        if (Number.isNaN(val)) continue;
        if (src === 'imdb') ratings.imdb = val;
        else if (src === 'tmdb') ratings.tmdb = val / 10;
        else if (src === 'trakt') ratings.trakt = val;
        else if (src === 'letterboxd') ratings.letterboxd = val;
        else if (src === 'tomatoes') ratings.tomatoes = val;
        else if (src === 'popcorn' || src === 'audience') ratings.audience = val;
        else if (src === 'metacritic') ratings.metacritic = val;
        else if (src === 'myanimelist' || src === 'mal') ratings.mal = val;
      }
    }
    return ratings;
  } catch {
    return null;
  }
}

// --- Skip Intro (IntroDB > Anime-Skip > AniSkip priority) ---
export async function fetchSkipSegments(options: {
  introDbBaseUrl?: string;
  imdbId?: string;
  malId?: number;
  season?: number;
  episode?: number;
  isMovie?: boolean;
}): Promise<SkipSegment[]> {
  const segments: SkipSegment[] = [];
  const introBase = (options.introDbBaseUrl || 'https://api.introdb.app').replace(/\/+$/, '');

  const tasks: Array<Promise<void>> = [];

  if (options.imdbId && options.imdbId.startsWith('tt')) {
    tasks.push(
      (async () => {
        try {
          const q = new URLSearchParams({ imdb_id: options.imdbId! });
          if (options.isMovie) q.set('is_movie', 'true');
          else {
            if (options.season !== undefined) q.set('season', String(options.season));
            if (options.episode !== undefined) q.set('episode', String(options.episode));
          }
          const data = await httpJson<any>(`${introBase}/segments?${q.toString()}`, { timeoutMs: 6000 });
          const pushSeg = (type: SkipSegment['type'], s: any) => {
            if (!s) return;
            const startSec = s.start_sec ?? (s.start_ms !== undefined ? s.start_ms / 1000 : undefined);
            const endSec = s.end_sec ?? (s.end_ms !== undefined ? s.end_ms / 1000 : undefined);
            if (startSec !== undefined && endSec !== undefined && endSec > startSec) {
              segments.push({ type, startSec, endSec, provider: 'IntroDB' });
            }
          };
          pushSeg('intro', data?.intro);
          pushSeg('recap', data?.recap);
          pushSeg('outro', data?.outro);
          pushSeg('post_credits', data?.post_credits);
        } catch {}
      })()
    );
  }

  if (options.malId && options.episode) {
    tasks.push(
      (async () => {
        try {
          const data = await httpJson<any>(
            `${ANISKIP_BASE}/skip-times/${options.malId}/${options.episode}?types[]=op&types[]=ed&types[]=recap`,
            { timeoutMs: 6000 }
          );
          for (const r of data?.results || []) {
            const typeMap: Record<string, SkipSegment['type']> = { op: 'intro', ed: 'outro', recap: 'recap' };
            const t = typeMap[r.skipType];
            if (t && r.interval?.endTime > r.interval?.startTime) {
              segments.push({
                type: t,
                startSec: r.interval.startTime,
                endSec: r.interval.endTime,
                provider: 'AniSkip',
              });
            }
          }
        } catch {}
      })()
    );
  }

  await Promise.allSettled(tasks);

  // Dedupe by type keeping priority: IntroDB > Anime-Skip > AniSkip
  const priority = { IntroDB: 0, 'Anime-Skip': 1, AniSkip: 2 };
  const byType = new Map<SkipSegment['type'], SkipSegment>();
  for (const seg of segments) {
    const existing = byType.get(seg.type);
    if (!existing || priority[seg.provider] < priority[existing.provider]) {
      byType.set(seg.type, seg);
    }
  }
  return Array.from(byType.values());
}

// --- Wikipedia summary via Wikidata P345 (CC BY-SA 4.0) ---
export async function fetchWikipediaSummary(imdbId: string, lang = 'en'): Promise<{
  title: string;
  extract: string;
  url: string;
} | null> {
  if (!/^tt\d{7,12}$/.test(imdbId)) return null;
  const wikiLang = lang.toLowerCase().startsWith('es') ? 'es' : 'en';
  try {
    const sparql = `SELECT ?article WHERE { ?item wdt:P345 "${imdbId}". ?article schema:about ?item; schema:isPartOf <https://${wikiLang}.wikipedia.org/>. } LIMIT 1`;
    const wd = await httpJson<any>(
      `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`,
      { timeoutMs: 8000 }
    );
    const articleUrl: string | undefined = wd?.results?.bindings?.[0]?.article?.value;
    if (!articleUrl) return null;
    const title = decodeURIComponent(articleUrl.split('/wiki/')[1] || '').replace(/_/g, ' ');
    if (!title) return null;
    const summary = await httpJson<any>(
      `https://${wikiLang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`,
      { timeoutMs: 8000 }
    );
    if (!summary?.extract) return null;
    return {
      title: summary.title || title,
      extract: String(summary.extract).slice(0, 900),
      url: articleUrl,
    };
  } catch {
    return null;
  }
}

// --- Parental Guide ---
export async function fetchParentalGuide(imdbId: string): Promise<Array<{ category: string; severity: string }>> {
  if (!imdbId.startsWith('tt')) return [];
  try {
    const data = await httpJson<any>(`${PARENTAL_BASE}/api/parental-guide/${imdbId}`, { timeoutMs: 6000 });
    return Array.isArray(data?.items) ? data.items : [];
  } catch {
    return [];
  }
}

// Keep reference to ANIMESKIP_BASE exported for future Anime-Skip GraphQL key support
export { ANIMESKIP_BASE };
