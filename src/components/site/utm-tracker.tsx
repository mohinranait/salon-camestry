'use client';

import { useEffect } from 'react';
import { EMPTY_UTM, parseUtmCookie, sanitizeUtm, UTM_COOKIE_NAME, type UtmAttribution } from '@/lib/utm';

function writeClientUtm(data: UtmAttribution) {
  try {
    localStorage.setItem(UTM_COOKIE_NAME, JSON.stringify(data));
  } catch {
    // Ignore storage quota / privacy mode errors.
  }
  const encoded = encodeURIComponent(JSON.stringify(data));
  document.cookie = `${UTM_COOKIE_NAME}=${encoded}; Max-Age=${60 * 60 * 24 * 30}; Path=/; SameSite=Lax`;
}

export function readClientUtm(): UtmAttribution {
  if (typeof window === 'undefined') return EMPTY_UTM;
  const cookieMatch = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${UTM_COOKIE_NAME}=`))
    ?.slice(UTM_COOKIE_NAME.length + 1);
  if (cookieMatch) return parseUtmCookie(cookieMatch);
  try {
    const stored = localStorage.getItem(UTM_COOKIE_NAME);
    if (stored) return sanitizeUtm(JSON.parse(stored));
  } catch {
    // Ignore malformed storage.
  }
  return EMPTY_UTM;
}

/** Persists incoming UTM parameters from any campaign URL so later lead/tour submissions keep attribution. */
export function UtmTracker() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const utmSource = params.get('utm_source')?.trim() ?? '';
    const utmMedium = params.get('utm_medium')?.trim() ?? '';
    const utmCampaign = params.get('utm_campaign')?.trim() ?? '';
    const utmContent = params.get('utm_content')?.trim() ?? '';
    const qrParam = params.get('qr')?.trim() ?? '';

    if (!utmSource && !utmMedium && !utmCampaign && !utmContent && !qrParam) return;

    const existing = readClientUtm();
    const next = sanitizeUtm({
      utmSource: utmSource || existing.utmSource,
      utmMedium: utmMedium || existing.utmMedium,
      utmCampaign: utmCampaign || existing.utmCampaign,
      utmContent: utmContent || existing.utmContent,
      qrSlug: qrParam || (existing.utmSource === utmSource ? existing.qrSlug : ''),
      landingPath: `${window.location.pathname}${window.location.hash}`,
    });
    writeClientUtm(next);
  }, []);

  return null;
}
