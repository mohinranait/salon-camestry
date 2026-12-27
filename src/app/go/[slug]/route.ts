import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { ObjectId } from 'mongodb';
import { db, mongoDriver } from '@/prisma/db';
import { clientKey } from '@/lib/server/rate-limit';
import { buildTrackedDestinationUrl, normalizeQrSlug, UTM_COOKIE_NAME, type UtmAttribution } from '@/lib/utm';

export const dynamic = 'force-dynamic';

function requestOrigin(request: Request) {
  const proto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const host = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || request.headers.get('host')?.trim();
  if (host) return `${proto || (host.startsWith('localhost') ? 'http' : 'https')}://${host}`;
  return new URL(request.url).origin;
}

function noStoreRedirect(target: string) {
  const res = NextResponse.redirect(target, 307);
  res.headers.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  return res;
}

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug: rawSlug } = await params;
  const slug = normalizeQrSlug(rawSlug);
  const origin = requestOrigin(request);
  if (!slug) return noStoreRedirect(`${origin}/`);

  const link = await db.orm.qr_links.where({ slug }).first();
  if (!link || !link.active) {
    return noStoreRedirect(`${origin}/`);
  }

  const targetUrl = buildTrackedDestinationUrl(link.destination, origin, {
    utmSource: link.utmSource,
    utmMedium: link.utmMedium,
    utmCampaign: link.utmCampaign,
    utmContent: link.utmContent,
  });

  const userAgent = (request.headers.get('user-agent') ?? '').slice(0, 300);
  const referer = (request.headers.get('referer') ?? '').slice(0, 300);
  const ip = clientKey(request);
  const visitorHash = createHash('sha256').update(`${ip}|${userAgent.slice(0, 120)}`).digest('hex').slice(0, 16);

  // Record scan atomically so admin analytics reflect the visit right away.
  await Promise.all([
    mongoDriver()
      .collection('qr_links')
      .updateOne(
        { _id: new ObjectId(link.id) },
        { $inc: { scanCount: 1 }, $set: { lastScannedAt: new Date(), updatedAt: new Date() } },
      ),
    db.orm.qr_scans.create({
      qrLinkId: link.id,
      slug: link.slug,
      destination: link.destination,
      userAgent,
      referer,
      visitorHash,
    }),
  ]).catch((err) => {
    console.error('QR scan logging failed:', err);
  });

  const attribution: UtmAttribution = {
    utmSource: link.utmSource,
    utmMedium: link.utmMedium,
    utmCampaign: link.utmCampaign,
    utmContent: link.utmContent,
    qrSlug: link.slug,
    landingPath: link.destination,
  };

  const res = noStoreRedirect(targetUrl);
  res.cookies.set(UTM_COOKIE_NAME, JSON.stringify(attribution), {
    maxAge: 60 * 60 * 24 * 30,
    path: '/',
    sameSite: 'lax',
    httpOnly: false,
  });
  return res;
}
