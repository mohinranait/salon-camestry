import { db } from '@/prisma/db';
import { PageHeading } from '@/components/admin/common';
import { listPages, toQrLinkDoc, toQrScanDoc } from '@/lib/server/data';
import { qrDefaultOrigin } from '@/lib/site-url';
import { QrManager } from './qr-manager';

export type QrMetrics = {
  uniqueScans: number;
  leadsCount: number;
  bookingsCount: number;
};

export default async function QrPage() {
  const [linkRows, scanRows, leadRows, bookingRows, pages] = await Promise.all([
    db.orm.qr_links.orderBy({ createdAt: -1 }).all(),
    db.orm.qr_scans.orderBy({ createdAt: -1 }).all(),
    db.orm.leads.select('id', 'qrSlug', 'utmSource').all(),
    db.orm.bookings.select('id', 'qrSlug', 'utmSource').all(),
    listPages(),
  ]);

  const links = linkRows.map(toQrLinkDoc);
  const recentScans = scanRows.slice(0, 25).map(toQrScanDoc);

  const uniqueByLink = new Map<string, Set<string>>();
  for (const s of scanRows) {
    const set = uniqueByLink.get(s.qrLinkId) ?? new Set<string>();
    set.add(s.visitorHash || s.id);
    uniqueByLink.set(s.qrLinkId, set);
  }

  const metrics: Record<string, QrMetrics> = {};
  for (const link of links) {
    const matches = (r: { qrSlug?: string | null; utmSource?: string | null }) =>
      r.qrSlug === link.slug || (!r.qrSlug && Boolean(link.utmSource) && r.utmSource === link.utmSource);
    metrics[link.id] = {
      uniqueScans: uniqueByLink.get(link.id)?.size ?? 0,
      leadsCount: leadRows.filter(matches).length,
      bookingsCount: bookingRows.filter(matches).length,
    };
  }

  const totalTrackedLeads = leadRows.filter((l) => Boolean(l.qrSlug || l.utmSource)).length;
  const totalTrackedBookings = bookingRows.filter((b) => Boolean(b.qrSlug || b.utmSource)).length;
  const allUniqueVisitors = new Set(scanRows.map((s) => s.visitorHash || s.id)).size;

  const destinationPresets = [
    { label: 'Home (Brand Intro)', path: '/' },
    { label: 'VIP Waitlist Form', path: '/founding-members#waitlist' },
    { label: 'The Suites', path: '/suites' },
    { label: 'The Build-Out', path: '/build-out' },
    { label: 'Book a Tour', path: '/book-a-tour' },
    { label: 'Find a Beauty Pro', path: '/find-a-pro' },
    ...pages
      .filter((p) => !['home', 'suites', 'build-out', 'founding-members', 'book-a-tour', 'find-a-pro', 'privacy-policy'].includes(p.slug))
      .map((p) => ({ label: p.title, path: `/${p.slug}` })),
  ];

  return (
    <>
      <PageHeading
        title="QR codes & UTM tracking"
        description="Dynamic QR links stay printed once on signage while you change destinations, UTM tags, and track scans, waitlist leads, and tour bookings."
      />
      <QrManager
        links={JSON.parse(JSON.stringify(links))}
        metrics={metrics}
        recentScans={JSON.parse(JSON.stringify(recentScans))}
        summary={{
          totalScans: links.reduce((sum, l) => sum + l.scanCount, 0),
          uniqueVisitors: allUniqueVisitors,
          trackedLeads: totalTrackedLeads,
          trackedBookings: totalTrackedBookings,
        }}
        defaultOrigin={qrDefaultOrigin()}
        destinationPresets={destinationPresets}
      />
    </>
  );
}
