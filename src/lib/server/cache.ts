import 'server-only';
import { revalidatePath, revalidateTag, updateTag } from 'next/cache';
import { after } from 'next/server';
import { CONTENT_TAG, warmSiteCache } from './data';

/** Rebuilds the public cache once the admin's response is sent, so visitors never hit a cold cache. */
function warmAfterResponse() {
  after(() => warmSiteCache().catch((err) => console.error('[cache] warm-up failed', err)));
}

/** After an admin save in a Server Action: the next page view reads fresh data. */
export function expireSiteCache() {
  updateTag(CONTENT_TAG);
  revalidatePath('/', 'layout');
  warmAfterResponse();
}

/** Light cache invalidation for admin-only mutations (e.g. creating a draft page). */
export function expirePagesListCache() {
  updateTag(CONTENT_TAG);
  revalidatePath('/admin/pages');
}

/** Same, from Route Handlers, where updateTag is not available. */
export function expireSiteCacheFromRoute() {
  revalidateTag(CONTENT_TAG, { expire: 0 });
  revalidatePath('/', 'layout');
  warmAfterResponse();
}
