import 'server-only';
import { db } from '@/prisma/db';
import { DEFAULT_SETTINGS, mergeSettings } from '@/lib/settings';
import { SETTINGS_KEY } from './data';

const GRAPH = 'https://graph.instagram.com';
const DAY = 24 * 60 * 60 * 1000;
/** Long-lived Instagram tokens expire 60 days after they are issued or refreshed. */
export const TOKEN_LIFETIME_DAYS = 60;
/** Renew well before expiry, so a quiet month on the site can't let the token lapse. */
const REFRESH_AFTER_DAYS = 20;

export type InstagramStatus = {
  connected: boolean;
  username?: string;
  refreshedAt: string;
  expiresInDays: number | null;
  error?: string;
};

export function expiresInDays(refreshedAt: string) {
  if (!refreshedAt) return null;
  return Math.max(0, Math.floor((new Date(refreshedAt).getTime() + TOKEN_LIFETIME_DAYS * DAY - Date.now()) / DAY));
}

async function readInstagram() {
  const row = await db.orm.settings.where({ key: SETTINGS_KEY }).first();
  return { row, instagram: mergeSettings(DEFAULT_SETTINGS, row?.data ?? {}).instagram };
}

async function graphError(res: Response) {
  const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
  return body?.error?.message ?? `Instagram returned ${res.status}`;
}

/** Exchanges the stored token for a fresh 60-day one and saves it. */
export async function refreshInstagramToken(): Promise<{ ok: true; refreshedAt: string } | { ok: false; error: string }> {
  const { row, instagram } = await readInstagram();
  if (!row || !instagram.accessToken) return { ok: false, error: 'No Instagram token is saved' };
  const res = await fetch(`${GRAPH}/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(instagram.accessToken)}`, {
    cache: 'no-store',
  });
  if (!res.ok) return { ok: false, error: await graphError(res) };
  const body = (await res.json()) as { access_token?: string };
  if (!body.access_token) return { ok: false, error: 'Instagram did not return a token' };

  const refreshedAt = new Date().toISOString();
  // Re-read just before writing so a settings save made meanwhile is not overwritten.
  const latest = await db.orm.settings.where({ key: SETTINGS_KEY }).first();
  const data = (latest?.data ?? {}) as Record<string, unknown>;
  const next = { ...data, instagram: { ...(data.instagram as object), accessToken: body.access_token, tokenRefreshedAt: refreshedAt } };
  await db.orm.settings.where({ key: SETTINGS_KEY }).update({ data: JSON.parse(JSON.stringify(next)) });
  return { ok: true, refreshedAt };
}

// The cached token age can lag a refresh by up to an hour, so each server instance
// waits a while between attempts instead of refreshing on every page view.
let lastAttempt = 0;

/** Called after a page with the feed is sent: renews the token once it is old enough. */
export async function maybeRefreshInstagramToken(refreshedAt: string) {
  const ageDays = refreshedAt ? (Date.now() - new Date(refreshedAt).getTime()) / DAY : Infinity;
  if (ageDays < REFRESH_AFTER_DAYS || Date.now() - lastAttempt < 6 * 60 * 60 * 1000) return;
  lastAttempt = Date.now();
  const result = await refreshInstagramToken();
  if (!result.ok) console.error('[instagram] token refresh failed:', result.error);
}

/** Checks the saved token against Instagram, for the status panel in Settings. */
export async function getInstagramStatus(): Promise<InstagramStatus> {
  const { instagram } = await readInstagram();
  const base = { refreshedAt: instagram.tokenRefreshedAt, expiresInDays: expiresInDays(instagram.tokenRefreshedAt) };
  if (!instagram.accessToken) return { connected: false, ...base };
  const res = await fetch(`${GRAPH}/me?fields=username&access_token=${encodeURIComponent(instagram.accessToken)}`, { cache: 'no-store' });
  if (!res.ok) return { connected: false, ...base, error: await graphError(res) };
  const body = (await res.json()) as { username?: string };
  return { connected: true, username: body.username, ...base };
}
