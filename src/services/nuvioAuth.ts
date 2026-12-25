import { httpJson } from '../platform/http';
import { IntegrationSettings } from '../types/models';

/**
 * Optional Nuvio / Supabase sync client (uses p_platform: "notflix_tv" to never collide with classic NuvioTV).
 * No built-in URL or anon key is hardcoded — users configure their own or official server endpoint in Settings.
 */
export async function nuvioPasswordSignIn(
  backendUrl: string,
  anonKey: string,
  email: string,
  password: string
): Promise<{ accessToken: string; refreshToken: string; email: string }> {
  const base = backendUrl.replace(/\/+$/, '');
  const res = await httpJson<any>(`${base}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: anonKey, 'Content-Type': 'application/json' },
    body: { email, password },
  });
  return {
    accessToken: res.access_token,
    refreshToken: res.refresh_token,
    email: res.user?.email || email,
  };
}

export async function nuvioRpc<T = any>(
  integrations: IntegrationSettings,
  rpcName: string,
  payload: Record<string, unknown> = {}
): Promise<T | null> {
  if (!integrations.nuvioBackendUrl || !integrations.nuvioAnonKey || !integrations.nuvioAccessToken) {
    return null;
  }
  const base = integrations.nuvioBackendUrl.replace(/\/+$/, '');
  return httpJson<T>(`${base}/rest/v1/rpc/${rpcName}`, {
    method: 'POST',
    headers: {
      apikey: integrations.nuvioAnonKey,
      Authorization: `Bearer ${integrations.nuvioAccessToken}`,
      'Content-Type': 'application/json',
    },
    body: payload,
  });
}

export async function pushNotflixSettingsBlob(
  integrations: IntegrationSettings,
  profileId: number,
  blob: Record<string, unknown>
): Promise<void> {
  await nuvioRpc(integrations, 'sync_push_profile_settings_blob', {
    p_profile_id: profileId,
    p_platform: 'notflix_tv',
    p_blob: blob,
  });
}

export async function pullNotflixSettingsBlob(
  integrations: IntegrationSettings,
  profileId: number
): Promise<Record<string, unknown> | null> {
  return nuvioRpc<Record<string, unknown>>(integrations, 'sync_pull_profile_settings_blob', {
    p_profile_id: profileId,
    p_platform: 'notflix_tv',
  });
}
