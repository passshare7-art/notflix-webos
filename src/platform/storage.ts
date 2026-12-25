/**
 * Persistent storage adapter (profile-scoped localStorage matching Notflix DataStore layout).
 * Survives app restarts on LG webOS 25 packaged apps (file:// origin localStorage).
 */

const PREFIX = 'notflix_webos_v1:';

const memoryFallback = new Map<string, string>();

function getStore(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {}
  return null;
}

function fullKey(key: string, profileId?: number): string {
  return profileId !== undefined ? `${PREFIX}p${profileId}:${key}` : `${PREFIX}global:${key}`;
}

export function readJson<T>(key: string, fallback: T, profileId?: number): T {
  const k = fullKey(key, profileId);
  try {
    const store = getStore();
    const raw = store ? store.getItem(k) : memoryFallback.get(k) ?? null;
    if (raw === null || raw === undefined) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJson<T>(key: string, value: T, profileId?: number): boolean {
  const k = fullKey(key, profileId);
  const serialized = JSON.stringify(value);
  try {
    const store = getStore();
    if (store) {
      store.setItem(k, serialized);
    } else {
      memoryFallback.set(k, serialized);
    }
    return true;
  } catch {
    // Handle quota errors gracefully by clearing transient caches first
    pruneCaches();
    try {
      const store = getStore();
      if (store) {
        store.setItem(k, serialized);
      } else {
        memoryFallback.set(k, serialized);
      }
      return true;
    } catch {
      memoryFallback.set(k, serialized);
      return false;
    }
  }
}

export function removeKey(key: string, profileId?: number): void {
  const k = fullKey(key, profileId);
  try {
    const store = getStore();
    if (store) store.removeItem(k);
  } catch {}
  memoryFallback.delete(k);
}

export function deleteProfileData(profileId: number): void {
  const prefix = `${PREFIX}p${profileId}:`;
  try {
    const store = getStore();
    if (store) {
      const toDelete: string[] = [];
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        if (k && k.startsWith(prefix)) toDelete.push(k);
      }
      toDelete.forEach((k) => store.removeItem(k));
    }
  } catch {}
  Array.from(memoryFallback.keys()).forEach((k) => {
    if (k.startsWith(prefix)) memoryFallback.delete(k);
  });
}

export function pruneCaches(): void {
  try {
    const store = getStore();
    if (!store) return;
    const toDelete: string[] = [];
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      if (k && (k.includes(':cache_') || k.includes(':addon_manifest_cache'))) {
        toDelete.push(k);
      }
    }
    toDelete.forEach((k) => store.removeItem(k));
  } catch {}
}

export function exportAllData(): string {
  const out: Record<string, string> = {};
  const store = getStore();
  if (store) {
    for (let i = 0; i < store.length; i++) {
      const k = store.key(i);
      if (k && k.startsWith(PREFIX)) {
        const v = store.getItem(k);
        if (v !== null) out[k] = v;
      }
    }
  }
  return JSON.stringify(out, null, 2);
}

export function importAllData(rawJson: string): number {
  const parsed = JSON.parse(rawJson) as Record<string, string>;
  const store = getStore();
  let count = 0;
  Object.entries(parsed).forEach(([k, v]) => {
    if (!k.startsWith(PREFIX) || typeof v !== 'string') return;
    if (store) store.setItem(k, v);
    else memoryFallback.set(k, v);
    count++;
  });
  return count;
}

// In-memory LRU cache for metadata, posters, and catalogs to keep LG UT80 RAM lean
export class LruCache<V> {
  private map = new Map<string, { value: V; expiresAt: number }>();
  constructor(private maxEntries: number, private defaultTtlMs: number) {}

  get(key: string): V | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (Date.now() > entry.expiresAt) {
      this.map.delete(key);
      return undefined;
    }
    this.map.delete(key);
    this.map.set(key, entry);
    return entry.value;
  }

  set(key: string, value: V, ttlMs?: number): void {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, { value, expiresAt: Date.now() + (ttlMs ?? this.defaultTtlMs) });
    if (this.map.size > this.maxEntries) {
      const oldest = this.map.keys().next().value;
      if (oldest !== undefined) this.map.delete(oldest);
    }
  }

  clear(): void {
    this.map.clear();
  }
}
