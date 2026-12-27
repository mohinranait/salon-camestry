import { DEFAULT_PRODUCTION_ORIGIN } from './utm';

/**
 * The public origin of the site. SITE_URL wins when set (use it for the custom domain);
 * on Vercel the production domain is used automatically, so links never point at localhost.
 */
export function siteUrl() {
  const explicit = process.env.SITE_URL;
  if (explicit) return explicit.replace(/\/$/, '');
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;
  if (vercel) return `https://${vercel}`;
  return 'http://localhost:3000';
}

/**
 * Default public origin for printed QR codes so a code downloaded from localhost
 * still points to the live domain instead of localhost:3000.
 */
export function qrDefaultOrigin() {
  const current = siteUrl();
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(current)) {
    const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL ?? process.env.VERCEL_URL;
    return vercel ? `https://${vercel}` : DEFAULT_PRODUCTION_ORIGIN;
  }
  return current;
}
