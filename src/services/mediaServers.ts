import { httpJson } from '../platform/http';
import { MediaServerConfig, MetaPreview, StreamItem } from '../types/models';

export async function fetchMediaServerItems(server: MediaServerConfig, limit = 24): Promise<MetaPreview[]> {
  if (!server.enabled || !server.baseUrl) return [];
  const base = server.baseUrl.replace(/\/+$/, '');
  try {
    if (server.type === 'jellyfin' || server.type === 'emby') {
      const prefix = server.type === 'emby' && !base.endsWith('/emby') ? `${base}/emby` : base;
      const authHeader: Record<string, string> =
        server.type === 'emby'
          ? { 'X-Emby-Authorization': `MediaBrowser Client="Notflix", Device="LG webOS", DeviceId="notflix-webos", Version="1.0.0", Token="${server.accessToken}"` }
          : { Authorization: `MediaBrowser Client="Notflix", Device="LG webOS", DeviceId="notflix-webos", Version="1.0.0", Token="${server.accessToken}"` };
      const uid = server.userId || '';
      const path = uid ? `/Users/${uid}/Items` : '/Items';
      const data = await httpJson<any>(
        `${prefix}${path}?Recursive=true&IncludeItemTypes=Movie,Series&SortBy=DateCreated&SortOrder=Descending&Limit=${limit}&Fields=Overview,Genres,CommunityRating`,
        { headers: authHeader, timeoutMs: 12000 }
      );
      return (data?.Items || []).map((item: any) => ({
        id: `srv1:${server.id}:${encodeURIComponent(item.Id)}`,
        type: item.Type === 'Series' ? 'series' : 'movie',
        name: item.Name || 'Untitled',
        poster: `${prefix}/Items/${item.Id}/Images/Primary?maxWidth=400`,
        background: `${prefix}/Items/${item.Id}/Images/Backdrop?maxWidth=1280`,
        description: item.Overview || undefined,
        imdbRating: item.CommunityRating ? Number(item.CommunityRating.toFixed(1)) : undefined,
        ratingSource: item.CommunityRating ? 'IMDb' : undefined,
        releaseInfo: item.ProductionYear ? String(item.ProductionYear) : undefined,
        genres: item.Genres || undefined,
      }));
    }

    if (server.type === 'plex') {
      const data = await httpJson<any>(
        `${base}/library/recentlyAdded?X-Plex-Container-Size=${limit}`,
        {
          headers: {
            Accept: 'application/json',
            'X-Plex-Token': server.accessToken,
          },
          timeoutMs: 12000,
        }
      );
      return (data?.MediaContainer?.Metadata || []).map((item: any) => ({
        id: `srv1:${server.id}:${encodeURIComponent(item.ratingKey)}`,
        type: item.type === 'show' ? 'series' : 'movie',
        name: item.title || 'Untitled',
        poster: item.thumb ? `${base}${item.thumb}?X-Plex-Token=${encodeURIComponent(server.accessToken)}` : undefined,
        background: item.art ? `${base}${item.art}?X-Plex-Token=${encodeURIComponent(server.accessToken)}` : undefined,
        description: item.summary || undefined,
        imdbRating: item.audienceRating || item.rating || undefined,
        ratingSource: item.audienceRating || item.rating ? 'IMDb' : undefined,
        releaseInfo: item.year ? String(item.year) : undefined,
      }));
    }
  } catch {}
  return [];
}

export function buildMediaServerStream(server: MediaServerConfig, itemId: string, title: string): StreamItem {
  const base = server.baseUrl.replace(/\/+$/, '');
  const decodedId = decodeURIComponent(itemId);
  if (server.type === 'jellyfin' || server.type === 'emby') {
    const prefix = server.type === 'emby' && !base.endsWith('/emby') ? `${base}/emby` : base;
    return {
      id: `srv:${server.id}:${decodedId}`,
      name: `${server.name} · Direct`,
      title,
      url: `${prefix}/Videos/${decodedId}/stream?static=true&api_key=${encodeURIComponent(server.accessToken)}`,
      addonName: server.name,
      isServerStream: true,
    };
  }
  return {
    id: `srv:${server.id}:${decodedId}`,
    name: `${server.name} · Plex`,
    title,
    url: `${base}/library/metadata/${decodedId}?X-Plex-Token=${encodeURIComponent(server.accessToken)}`,
    addonName: server.name,
    isServerStream: true,
  };
}
