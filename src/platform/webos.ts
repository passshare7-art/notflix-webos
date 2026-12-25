/**
 * LG webOS 25 platform integration layer.
 * Uses PalmServiceBridge / webOS.service when running inside LG webOS TV,
 * and degrades gracefully when running in desktop Chrome / Playwright / Simulator.
 */

export const APP_ID = 'com.notflix.webos';
export const SERVICE_ID = 'com.notflix.webos.service';

export interface WebOSDeviceInfo {
  modelName?: string;
  version?: string;
  versionMajor?: number;
  sdkVersion?: string;
  screenWidth?: number;
  screenHeight?: number;
  uhd?: boolean;
  uhd8K?: boolean;
  hdr10?: boolean;
  dolbyVision?: boolean;
  dolbyAtmos?: boolean;
}

interface PalmServiceBridgeInstance {
  onservicecallback: ((msg: string) => void) | null;
  call: (uri: string, params: string) => void;
  cancel: () => void;
}

interface WebOSGlobal {
  platform?: { tv?: boolean };
  platformBack?: () => void;
  deviceInfo?: (cb: (info: WebOSDeviceInfo) => void) => void;
  service?: {
    request: (
      uri: string,
      opts: {
        method?: string;
        parameters?: Record<string, unknown>;
        onSuccess?: (res: any) => void;
        onFailure?: (err: any) => void;
      }
    ) => { cancel: () => void };
  };
}

declare global {
  interface Window {
    webOS?: WebOSGlobal;
    PalmSystem?: {
      platformBack?: () => void;
      activate?: () => void;
      deactivate?: () => void;
      identifier?: string;
    };
    PalmServiceBridge?: new () => PalmServiceBridgeInstance;
  }
}

export function isWebOS(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return Boolean(window.PalmSystem || window.PalmServiceBridge || /Web0S|webOS|SmartTV/i.test(ua));
}

export function hasLunaBridge(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.PalmServiceBridge || window.webOS?.service?.request);
}

export function callLunaService<T = any>(
  serviceUri: string,
  method: string,
  parameters: Record<string, unknown> = {},
  timeoutMs = 25000
): Promise<T> {
  return new Promise((resolve, reject) => {
    if (!hasLunaBridge()) {
      reject(new Error('Luna service bridge unavailable'));
      return;
    }

    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error(`Luna call timed out: ${serviceUri}/${method}`));
    }, timeoutMs);

    const finish = (err: Error | null, value?: T) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (err) reject(err);
      else resolve(value as T);
    };

    try {
      if (window.webOS?.service?.request) {
        window.webOS.service.request(serviceUri, {
          method,
          parameters,
          onSuccess: (res) => finish(null, res as T),
          onFailure: (err) => finish(new Error(err?.errorText || `Luna failure: ${method}`)),
        });
        return;
      }

      if (window.PalmServiceBridge) {
        const bridge = new window.PalmServiceBridge();
        bridge.onservicecallback = (raw: string) => {
          try {
            const parsed = JSON.parse(raw);
            if (parsed.returnValue === false && parsed.errorCode !== undefined) {
              finish(new Error(parsed.errorText || `Luna error ${parsed.errorCode}`));
            } else {
              finish(null, parsed as T);
            }
          } catch (e) {
            finish(e instanceof Error ? e : new Error(String(e)));
          }
        };
        const fullUri = `${serviceUri.replace(/\/$/, '')}/${method}`;
        bridge.call(fullUri, JSON.stringify(parameters));
        return;
      }

      finish(new Error('No Luna bridge available'));
    } catch (err) {
      finish(err instanceof Error ? err : new Error(String(err)));
    }
  });
}

export async function pingService(): Promise<{
  ok: boolean;
  nodeVersion?: string;
  arch?: string;
  ips?: string[];
}> {
  if (!hasLunaBridge()) return { ok: false };
  try {
    const res = await callLunaService<any>(`luna://${SERVICE_ID}`, 'ping', {}, 4000);
    return {
      ok: Boolean(res?.ok || res?.returnValue),
      nodeVersion: res?.nodeVersion,
      arch: res?.arch,
      ips: res?.ips,
    };
  } catch {
    return { ok: false };
  }
}

export async function getDeviceInfo(): Promise<WebOSDeviceInfo> {
  if (typeof window === 'undefined') return {};
  if (window.webOS?.deviceInfo) {
    return new Promise((resolve) => {
      try {
        window.webOS!.deviceInfo!((info) => resolve(info || {}));
      } catch {
        resolve({});
      }
    });
  }
  return {
    modelName: isWebOS() ? 'LG webOS TV' : 'Web Browser / Simulator',
    screenWidth: window.screen?.width || 1920,
    screenHeight: window.screen?.height || 1080,
    uhd: (window.screen?.width || 0) >= 3840,
  };
}

export function exitApp(): void {
  try {
    if (window.webOS?.platformBack) {
      window.webOS.platformBack();
    } else if (window.PalmSystem?.platformBack) {
      window.PalmSystem.platformBack();
    } else {
      window.close();
    }
  } catch {
    // No-op in desktop browser
  }
}

let wakeLockSentinel: any = null;

export async function setKeepAwake(enable: boolean): Promise<void> {
  if (hasLunaBridge()) {
    try {
      await callLunaService(`luna://${SERVICE_ID}`, 'keepAwake', { enable }, 3000);
    } catch {
      // Dev Mode may deny tvpower; ignore gracefully
    }
  }
  try {
    const nav = navigator as any;
    if (enable && nav.wakeLock?.request && !wakeLockSentinel) {
      wakeLockSentinel = await nav.wakeLock.request('screen');
      wakeLockSentinel.addEventListener?.('release', () => {
        wakeLockSentinel = null;
      });
    } else if (!enable && wakeLockSentinel) {
      await wakeLockSentinel.release();
      wakeLockSentinel = null;
    }
  } catch {
    // WakeLock may be unavailable or denied
  }
}

export async function startCompanionServer(port = 8097): Promise<{
  ok: boolean;
  url?: string;
  code?: string;
  port?: number;
  error?: string;
}> {
  if (!hasLunaBridge()) {
    return { ok: false, error: 'Phone companion LAN server requires LG webOS TV JS service.' };
  }
  try {
    const res = await callLunaService<any>(`luna://${SERVICE_ID}`, 'companionStart', { port }, 5000);
    if (!res?.returnValue) {
      return { ok: false, error: res?.errorText || 'Could not start companion server' };
    }
    return { ok: true, url: res.url, code: res.code, port: res.port };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export async function stopCompanionServer(): Promise<void> {
  if (!hasLunaBridge()) return;
  try {
    await callLunaService(`luna://${SERVICE_ID}`, 'companionStop', {}, 3000);
  } catch {}
}

export async function pollCompanionEvents(): Promise<Array<{ type: string; payload: any; ts: number }>> {
  if (!hasLunaBridge()) return [];
  try {
    const res = await callLunaService<any>(`luna://${SERVICE_ID}`, 'companionPoll', {}, 3000);
    return Array.isArray(res?.events) ? res.events : [];
  } catch {
    return [];
  }
}
