export const UTM_COOKIE_NAME = 'sc_utm';
export const DEFAULT_PRODUCTION_ORIGIN = 'https://salon-mu-smoky.vercel.app';

export type UtmAttribution = {
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent: string;
  qrSlug: string;
  landingPath: string;
};

export const EMPTY_UTM: UtmAttribution = {
  utmSource: '',
  utmMedium: '',
  utmCampaign: '',
  utmContent: '',
  qrSlug: '',
  landingPath: '',
};

/** Normalizes a QR slug to lowercase URL-safe characters. */
export function normalizeQrSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

/** Validates destination input: relative path starting with `/` or absolute http(s) URL. */
export function isValidDestination(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Builds a destination URL with UTM parameters cleanly before any `#hash` fragment. */
export function buildTrackedDestinationUrl(
  destination: string,
  origin: string,
  utm: { utmSource?: string; utmMedium?: string; utmCampaign?: string; utmContent?: string },
): string {
  const cleanOrigin = origin.replace(/\/$/, '') || DEFAULT_PRODUCTION_ORIGIN;
  const target = isValidDestination(destination) ? destination.trim() : '/';
  const url = new URL(target, cleanOrigin);

  if (utm.utmSource?.trim()) url.searchParams.set('utm_source', utm.utmSource.trim());
  if (utm.utmMedium?.trim()) url.searchParams.set('utm_medium', utm.utmMedium.trim());
  if (utm.utmCampaign?.trim()) url.searchParams.set('utm_campaign', utm.utmCampaign.trim());
  if (utm.utmContent?.trim()) url.searchParams.set('utm_content', utm.utmContent.trim());

  return url.toString();
}

export function sanitizeUtm(raw: unknown): UtmAttribution {
  if (!raw || typeof raw !== 'object') return EMPTY_UTM;
  const r = raw as Record<string, unknown>;
  const clean = (v: unknown, max = 120) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  return {
    utmSource: clean(r.utmSource, 80),
    utmMedium: clean(r.utmMedium, 80),
    utmCampaign: clean(r.utmCampaign, 100),
    utmContent: clean(r.utmContent, 100),
    qrSlug: clean(r.qrSlug, 60),
    landingPath: clean(r.landingPath, 240),
  };
}

export function parseUtmCookie(rawValue: string | undefined | null): UtmAttribution {
  if (!rawValue) return EMPTY_UTM;
  try {
    return sanitizeUtm(JSON.parse(decodeURIComponent(rawValue)));
  } catch {
    try {
      return sanitizeUtm(JSON.parse(rawValue));
    } catch {
      return EMPTY_UTM;
    }
  }
}

export function formatUtmSummary(utm: Partial<UtmAttribution>): string {
  const parts = [utm.utmSource, utm.utmMedium, utm.utmCampaign].filter(Boolean);
  if (parts.length > 0) return parts.join(' / ');
  if (utm.qrSlug) return `QR: ${utm.qrSlug}`;
  return '';
}
