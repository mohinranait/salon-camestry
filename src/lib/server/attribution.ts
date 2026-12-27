import 'server-only';
import { cookies } from 'next/headers';
import { EMPTY_UTM, parseUtmCookie, sanitizeUtm, UTM_COOKIE_NAME, type UtmAttribution } from '@/lib/utm';

/** Reads UTM attribution from the `sc_utm` cookie first, falling back to client-submitted values. */
export async function resolveAttribution(clientFallback: unknown): Promise<UtmAttribution> {
  const store = await cookies();
  const fromCookie = parseUtmCookie(store.get(UTM_COOKIE_NAME)?.value);
  const fromClient = sanitizeUtm(clientFallback);
  const merged = sanitizeUtm({
    utmSource: fromCookie.utmSource || fromClient.utmSource,
    utmMedium: fromCookie.utmMedium || fromClient.utmMedium,
    utmCampaign: fromCookie.utmCampaign || fromClient.utmCampaign,
    utmContent: fromCookie.utmContent || fromClient.utmContent,
    qrSlug: fromCookie.qrSlug || fromClient.qrSlug,
    landingPath: fromCookie.landingPath || fromClient.landingPath,
  });
  return merged.utmSource || merged.utmMedium || merged.utmCampaign || merged.qrSlug ? merged : EMPTY_UTM;
}
