import { httpJson } from '../platform/http';
import { IntegrationSettings, StreamItem } from '../types/models';

const TORBOX_BASE = 'https://api.torbox.app';
const PREMIUMIZE_BASE = 'https://www.premiumize.me';
const RD_BASE = 'https://api.real-debrid.com/rest/1.0';

function buildMagnet(infoHash: string, title?: string): string {
  const dn = title ? `&dn=${encodeURIComponent(title)}` : '';
  return `magnet:?xt=urn:btih:${infoHash}${dn}`;
}

export async function resolveStreamWithDebrid(
  stream: StreamItem,
  integrations: IntegrationSettings
): Promise<string | null> {
  if (stream.url) return stream.url;
  if (!integrations.debridEnabled || !stream.infoHash) return null;
  const hash = stream.infoHash.toLowerCase();

  // 1. TorBox
  if (integrations.torboxApiKey.trim()) {
    const url = await resolveTorBox(integrations.torboxApiKey.trim(), hash, stream.fileIdx, stream.title);
    if (url) return url;
  }

  // 2. Premiumize
  if (integrations.premiumizeApiKey.trim()) {
    const url = await resolvePremiumize(integrations.premiumizeApiKey.trim(), hash, stream.fileIdx, stream.title);
    if (url) return url;
  }

  // 3. Real-Debrid
  if (integrations.realDebridApiKey.trim()) {
    const url = await resolveRealDebrid(integrations.realDebridApiKey.trim(), hash, stream.fileIdx, stream.title);
    if (url) return url;
  }

  return null;
}

async function resolveTorBox(apiKey: string, infoHash: string, fileIdx?: number, title?: string): Promise<string | null> {
  const auth = { Authorization: `Bearer ${apiKey}` };
  try {
    const created = await httpJson<any>(`${TORBOX_BASE}/v1/api/torrents/createtorrent`, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/json' },
      body: { magnet: buildMagnet(infoHash, title), seed: 1, allow_zip: false },
      timeoutMs: 15000,
    });
    const torrentId = created?.data?.torrent_id;
    if (!torrentId) return null;

    const list = await httpJson<any>(`${TORBOX_BASE}/v1/api/torrents/mylist?id=${torrentId}&bypass_cache=true`, {
      headers: auth,
    });
    const files: any[] = list?.data?.files || [];
    const targetFile =
      (fileIdx !== undefined ? files.find((f) => f.id === fileIdx) : null) ||
      files.sort((a, b) => (b.size || 0) - (a.size || 0))[0];
    if (!targetFile) return null;

    const dl = await httpJson<any>(
      `${TORBOX_BASE}/v1/api/torrents/requestdl?token=${encodeURIComponent(apiKey)}&torrent_id=${torrentId}&file_id=${targetFile.id}&zip_link=false`
    );
    return typeof dl?.data === 'string' ? dl.data : null;
  } catch {
    return null;
  }
}

async function resolvePremiumize(apiKey: string, infoHash: string, _fileIdx?: number, title?: string): Promise<string | null> {
  try {
    const res = await httpJson<any>(
      `${PREMIUMIZE_BASE}/api/transfer/directdl?apikey=${encodeURIComponent(apiKey)}&src=${encodeURIComponent(buildMagnet(infoHash, title))}`,
      { method: 'POST', timeoutMs: 15000 }
    );
    const items: any[] = res?.content || [];
    const largest = items.sort((a, b) => (b.size || 0) - (a.size || 0))[0];
    return largest?.stream_link || largest?.link || null;
  } catch {
    return null;
  }
}

async function resolveRealDebrid(apiKey: string, infoHash: string, fileIdx?: number, title?: string): Promise<string | null> {
  const auth = { Authorization: `Bearer ${apiKey}` };
  try {
    const added = await httpJson<any>(`${RD_BASE}/torrents/addMagnet`, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `magnet=${encodeURIComponent(buildMagnet(infoHash, title))}`,
    });
    if (!added?.id) return null;
    await httpJson(`${RD_BASE}/torrents/selectFiles/${added.id}`, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `files=${fileIdx !== undefined ? fileIdx + 1 : 'all'}`,
    });
    const info = await httpJson<any>(`${RD_BASE}/torrents/info/${added.id}`, { headers: auth });
    const link = info?.links?.[0];
    if (!link) return null;
    const unrestricted = await httpJson<any>(`${RD_BASE}/unrestrict/link`, {
      method: 'POST',
      headers: { ...auth, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `link=${encodeURIComponent(link)}`,
    });
    return unrestricted?.download || null;
  } catch {
    return null;
  }
}

export async function testDebridKey(provider: 'torbox' | 'premiumize' | 'realdebrid', apiKey: string): Promise<string | null> {
  if (!apiKey.trim()) return null;
  try {
    if (provider === 'torbox') {
      const res = await httpJson<any>(`${TORBOX_BASE}/v1/api/user/me`, {
        headers: { Authorization: `Bearer ${apiKey.trim()}` },
      });
      return res?.data?.email || (res?.success ? 'TorBox Connected' : null);
    }
    if (provider === 'premiumize') {
      const res = await httpJson<any>(`${PREMIUMIZE_BASE}/api/account/info?apikey=${encodeURIComponent(apiKey.trim())}`);
      return res?.customer_id ? `PM #${res.customer_id}` : null;
    }
    const res = await httpJson<any>(`${RD_BASE}/user`, {
      headers: { Authorization: `Bearer ${apiKey.trim()}` },
    });
    return res?.username || null;
  } catch {
    return null;
  }
}
