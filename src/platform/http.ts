import { callLunaService, hasLunaBridge, SERVICE_ID } from './webos';

export interface HttpResponse {
  ok: boolean;
  status: number;
  statusText: string;
  url: string;
  headers: Record<string, string>;
  body: string;
}

export interface HttpRequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH' | 'HEAD';
  headers?: Record<string, string>;
  body?: unknown;
  timeoutMs?: number;
  useServiceFirst?: boolean;
  allowInsecureTls?: boolean;
}

let serviceStatusCache: boolean | null = null;

export function resetServiceCache(): void {
  serviceStatusCache = null;
}

async function serviceFetch(url: string, opts: HttpRequestOptions): Promise<HttpResponse> {
  const payload = {
    url,
    method: opts.method || 'GET',
    headers: opts.headers || {},
    body: opts.body,
    timeoutMs: opts.timeoutMs || 20000,
    allowInsecureTls: Boolean(opts.allowInsecureTls),
  };
  const res = await callLunaService<any>(`luna://${SERVICE_ID}`, 'fetch', payload, (opts.timeoutMs || 20000) + 4000);
  if (!res || res.status === 0) {
    throw new Error(res?.errorText || `Service fetch failed for ${url}`);
  }
  return {
    ok: Boolean(res.ok),
    status: Number(res.status),
    statusText: String(res.statusText || ''),
    url: String(res.url || url),
    headers: (res.headers || {}) as Record<string, string>,
    body: String(res.body || ''),
  };
}

async function browserFetch(url: string, opts: HttpRequestOptions): Promise<HttpResponse> {
  const ctrl = new AbortController();
  const timeoutMs = opts.timeoutMs || 20000;
  const timer = window.setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const init: RequestInit = {
      method: opts.method || 'GET',
      headers: opts.headers,
      signal: ctrl.signal,
    };
    if (opts.body !== undefined && opts.body !== null && init.method !== 'GET' && init.method !== 'HEAD') {
      init.body = typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body);
    }
    const resp = await fetch(url, init);
    const body = await resp.text();
    const headers: Record<string, string> = {};
    resp.headers.forEach((v, k) => {
      headers[k.toLowerCase()] = v;
    });
    return {
      ok: resp.ok,
      status: resp.status,
      statusText: resp.statusText,
      url: resp.url || url,
      headers,
      body,
    };
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Unified HTTP request:
 * - On LG webOS TV with bundled JS service, routes CORS-prone/custom-header requests through Node.js 16 service.
 * - Falls back seamlessly to browser fetch when service is unavailable (desktop browser, simulator, unit tests).
 */
export async function httpRequest(url: string, opts: HttpRequestOptions = {}): Promise<HttpResponse> {
  const hasCustomForbiddenHeaders =
    opts.headers &&
    Object.keys(opts.headers).some((k) => {
      const lk = k.toLowerCase();
      return lk === 'user-agent' || lk === 'referer' || lk === 'origin' || lk === 'cookie';
    });

  const preferService = hasLunaBridge() && (opts.useServiceFirst || hasCustomForbiddenHeaders || serviceStatusCache !== false);

  if (preferService) {
    try {
      const res = await serviceFetch(url, opts);
      serviceStatusCache = true;
      return res;
    } catch (err) {
      // Only fall back to browser fetch if service bridge itself failed (status 0/bridge error)
      if (serviceStatusCache === null) serviceStatusCache = false;
      return browserFetch(url, opts);
    }
  }

  try {
    return await browserFetch(url, opts);
  } catch (err) {
    if (hasLunaBridge()) {
      return serviceFetch(url, opts);
    }
    throw err;
  }
}

export async function httpJson<T = any>(url: string, opts: HttpRequestOptions = {}): Promise<T> {
  const res = await httpRequest(url, {
    ...opts,
    headers: {
      Accept: 'application/json',
      ...(opts.body && !opts.headers?.['Content-Type'] ? { 'Content-Type': 'application/json' } : {}),
      ...(opts.headers || {}),
    },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}${res.statusText ? ` ${res.statusText}` : ''} (${url})`);
  }
  return JSON.parse(res.body) as T;
}

export async function fetchSubtitleVtt(url: string, headers?: Record<string, string>): Promise<string> {
  if (hasLunaBridge()) {
    try {
      const res = await callLunaService<any>(
        `luna://${SERVICE_ID}`,
        'fetchSubtitle',
        { url, headers: headers || {}, timeoutMs: 20000 },
        24000
      );
      if (res?.returnValue && typeof res.vtt === 'string') {
        return res.vtt;
      }
    } catch {
      // Fall through to browser fetch + client-side converter
    }
  }
  const resp = await browserFetch(url, { headers, timeoutMs: 20000 });
  if (!resp.ok) throw new Error(`Subtitle fetch failed: HTTP ${resp.status}`);
  return resp.body;
}
