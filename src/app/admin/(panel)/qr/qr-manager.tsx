'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import QRCode from 'qrcode';
import {
  CalendarCheck, Check, Copy, Download, ExternalLink, Globe, Loader2, MousePointerClick, Pencil, Plus, QrCode, ScanLine, Trash2, Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Switch } from '@/components/ui/switch';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ConfirmDialog, useAction } from '@/components/admin/common';
import { deleteQrLink, saveQrLink } from '@/app/admin/actions';
import type { QrLinkDoc, QrScanDoc } from '@/lib/types';
import { buildTrackedDestinationUrl, normalizeQrSlug } from '@/lib/utm';
import type { QrMetrics } from './page';

type Preset = { label: string; path: string };
type Summary = { totalScans: number; uniqueVisitors: number; trackedLeads: number; trackedBookings: number };

type FormState = {
  id: string | null;
  name: string;
  slug: string;
  destination: string;
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
  utmContent: string;
  active: boolean;
};

const EMPTY_FORM: FormState = {
  id: null,
  name: '',
  slug: '',
  destination: '/',
  utmSource: '',
  utmMedium: 'qr_code',
  utmCampaign: '',
  utmContent: '',
  active: true,
};

function QrPreview({ url, darkOnLight }: { url: string; darkOnLight: boolean }) {
  const [dataUrl, setDataUrl] = useState('');

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(url, {
      width: 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: darkOnLight ? { dark: '#0D0D0D', light: '#FFFFFF' } : { dark: '#FFFFFF', light: '#0D0D0D' },
    })
      .then((res) => {
        if (!cancelled) setDataUrl(res);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [url, darkOnLight]);

  if (!dataUrl) {
    return <div className="flex size-28 items-center justify-center rounded-lg border bg-muted text-xs text-muted-foreground"><QrCode className="size-6 opacity-40" /></div>;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={dataUrl} alt={`QR code for ${url}`} className="size-28 rounded-lg border object-contain" />
  );
}

function deviceHint(ua: string) {
  if (!ua) return 'Unknown';
  if (/iPhone|iPad/i.test(ua)) return 'iOS Mobile';
  if (/Android/i.test(ua)) return 'Android Mobile';
  if (/Mobile/i.test(ua)) return 'Mobile';
  return 'Desktop / Other';
}

export function QrManager({
  links,
  metrics,
  recentScans,
  summary,
  defaultOrigin,
  destinationPresets,
}: {
  links: QrLinkDoc[];
  metrics: Record<string, QrMetrics>;
  recentScans: QrScanDoc[];
  summary: Summary;
  defaultOrigin: string;
  destinationPresets: Preset[];
}) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [qrOrigin, setQrOrigin] = useState(defaultOrigin);
  const [darkOnLight, setDarkOnLight] = useState(false);
  const [editing, setEditing] = useState<FormState | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const cleanOrigin = qrOrigin.trim().replace(/\/$/, '') || defaultOrigin;

  function openNew() {
    setEditing({ ...EMPTY_FORM });
  }

  function openEdit(l: QrLinkDoc) {
    setEditing({
      id: l.id,
      name: l.name,
      slug: l.slug,
      destination: l.destination,
      utmSource: l.utmSource,
      utmMedium: l.utmMedium,
      utmCampaign: l.utmCampaign,
      utmContent: l.utmContent,
      active: l.active,
    });
  }

  async function copyUrl(id: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    toast.success('Copied QR URL');
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  }

  async function downloadPng(link: QrLinkDoc, lightMode: boolean) {
    const url = `${cleanOrigin}/go/${link.slug}`;
    const dataUrl = await QRCode.toDataURL(url, {
      width: 1024,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: lightMode ? { dark: '#0D0D0D', light: '#FFFFFF' } : { dark: '#FFFFFF', light: '#0D0D0D' },
    });
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `shear-chemistry-qr-${link.slug}-${lightMode ? 'black-on-white' : 'white-on-black'}.png`;
    a.click();
  }

  async function downloadSvg(link: QrLinkDoc, lightMode: boolean) {
    const url = `${cleanOrigin}/go/${link.slug}`;
    const svg = await QRCode.toString(url, {
      type: 'svg',
      width: 1024,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: lightMode ? { dark: '#0D0D0D', light: '#FFFFFF' } : { dark: '#FFFFFF', light: '#0D0D0D' },
    });
    const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = `shear-chemistry-qr-${link.slug}-${lightMode ? 'black-on-white' : 'white-on-black'}.svg`;
    a.click();
    URL.revokeObjectURL(objectUrl);
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    run(
      () => saveQrLink(editing.id, editing),
      editing.id ? 'QR link updated — existing printed QR codes now route to the new target' : 'Dynamic QR link created',
      (r) => {
        if (r.ok) {
          setEditing(null);
          router.refresh();
        }
      },
    );
  }

  const statCards = [
    { label: 'Total QR scans', value: summary.totalScans, icon: ScanLine },
    { label: 'Unique scanners', value: summary.uniqueVisitors, icon: MousePointerClick },
    { label: 'Tracked waitlist leads', value: summary.trackedLeads, icon: Users },
    { label: 'Tracked tour bookings', value: summary.trackedBookings, icon: CalendarCheck },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((s) => (
          <div key={s.label} className="rounded-xl border bg-background p-4">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-sm">{s.label}</span>
              <s.icon className="size-4" />
            </div>
            <p className="mt-2 text-3xl font-semibold">{s.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-col gap-3 rounded-xl border bg-background p-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex-1 space-y-1.5">
          <Label htmlFor="qr-base-domain" className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <Globe className="size-3.5" /> Public domain encoded in printed QR codes
          </Label>
          <Input
            id="qr-base-domain"
            value={qrOrigin}
            onChange={(e) => setQrOrigin(e.target.value)}
            placeholder="https://www.shearchemistry.com"
            className="max-w-md font-mono text-sm"
          />
          <p className="text-xs text-muted-foreground">
            Printed QR codes point permanently to <code className="rounded bg-muted px-1">{cleanOrigin}/go/&lt;slug&gt;</code>. Change destinations below anytime without reprinting.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-lg border p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setDarkOnLight(false)}
              className={`rounded-md px-2.5 py-1.5 font-medium ${!darkOnLight ? 'bg-foreground text-background' : 'text-muted-foreground'}`}
            >
              White on black (signage)
            </button>
            <button
              type="button"
              onClick={() => setDarkOnLight(true)}
              className={`rounded-md px-2.5 py-1.5 font-medium ${darkOnLight ? 'bg-foreground text-background' : 'text-muted-foreground'}`}
            >
              Black on white
            </button>
          </div>
          <Button onClick={openNew}><Plus /> New dynamic QR</Button>
        </div>
      </div>

      <div className="grid gap-4">
        {links.length === 0 && (
          <div className="rounded-xl border border-dashed bg-background p-10 text-center text-sm text-muted-foreground">
            No QR links yet. Create one to generate a dynamic QR code with UTM tracking.
          </div>
        )}
        {links.map((l) => {
          const qrUrl = `${cleanOrigin}/go/${l.slug}`;
          const resolvedDest = buildTrackedDestinationUrl(l.destination, cleanOrigin, {
            utmSource: l.utmSource,
            utmMedium: l.utmMedium,
            utmCampaign: l.utmCampaign,
            utmContent: l.utmContent,
          });
          const m = metrics[l.id] ?? { uniqueScans: 0, leadsCount: 0, bookingsCount: 0 };

          return (
            <div key={l.id} className="flex flex-col gap-5 rounded-xl border bg-background p-5 lg:flex-row lg:items-center">
              <div className="flex shrink-0 flex-col items-center gap-2">
                <QrPreview url={qrUrl} darkOnLight={darkOnLight} />
                <div className="flex gap-1.5">
                  <Button size="xs" variant="outline" onClick={() => downloadPng(l, darkOnLight)}>
                    <Download /> PNG
                  </Button>
                  <Button size="xs" variant="outline" onClick={() => downloadSvg(l, darkOnLight)}>
                    <Download /> SVG
                  </Button>
                </div>
              </div>

              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-lg font-semibold">{l.name}</h2>
                  <Badge variant={l.active ? 'default' : 'secondary'}>{l.active ? 'Active' : 'Paused'}</Badge>
                  <code className="rounded bg-muted px-2 py-0.5 text-xs">/go/{l.slug}</code>
                </div>

                <div className="space-y-1 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-muted-foreground">Printed QR URL:</span>
                    <span className="truncate font-mono">{qrUrl}</span>
                    <button
                      type="button"
                      onClick={() => copyUrl(l.id, qrUrl)}
                      className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 hover:bg-muted"
                    >
                      {copiedId === l.id ? <Check className="size-3 text-emerald-600" /> : <Copy className="size-3" />}
                      Copy
                    </button>
                    <a
                      href={`/go/${l.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 hover:bg-muted"
                    >
                      <ExternalLink className="size-3" /> Test redirect
                    </a>
                  </div>
                  <p className="break-all text-muted-foreground">
                    <span className="font-medium text-foreground">Current destination:</span> {resolvedDest}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {l.utmSource && <Badge variant="outline">utm_source={l.utmSource}</Badge>}
                    {l.utmMedium && <Badge variant="outline">utm_medium={l.utmMedium}</Badge>}
                    {l.utmCampaign && <Badge variant="outline">utm_campaign={l.utmCampaign}</Badge>}
                    {l.utmContent && <Badge variant="outline">utm_content={l.utmContent}</Badge>}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
                  <div className="rounded-lg bg-muted/50 px-3 py-2">
                    <p className="text-[11px] text-muted-foreground">Total scans</p>
                    <p className="text-lg font-semibold">{l.scanCount}</p>
                  </div>
                  <div className="rounded-lg bg-muted/50 px-3 py-2">
                    <p className="text-[11px] text-muted-foreground">Unique scanners</p>
                    <p className="text-lg font-semibold">{m.uniqueScans}</p>
                  </div>
                  <div className="rounded-lg bg-muted/50 px-3 py-2">
                    <p className="text-[11px] text-muted-foreground">Waitlist leads</p>
                    <p className="text-lg font-semibold">{m.leadsCount}</p>
                  </div>
                  <div className="rounded-lg bg-muted/50 px-3 py-2">
                    <p className="text-[11px] text-muted-foreground">Tour bookings</p>
                    <p className="text-lg font-semibold">{m.bookingsCount}</p>
                  </div>
                </div>
              </div>

              <div className="flex shrink-0 gap-2 lg:flex-col">
                <Button variant="outline" size="sm" onClick={() => openEdit(l)}>
                  <Pencil /> Edit URL / UTMs
                </Button>
                <ConfirmDialog
                  title={`Delete "${l.name}"?`}
                  description="Any physical signs using this QR code will redirect to the home page instead, and its scan history will be deleted."
                  onConfirm={() => run(() => deleteQrLink(l.id), 'QR link deleted', () => router.refresh())}
                  trigger={(open) => (
                    <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={open}>
                      <Trash2 /> Delete
                    </Button>
                  )}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="overflow-hidden rounded-xl border bg-background">
        <div className="border-b px-4 py-3">
          <h3 className="font-semibold">Recent QR scans</h3>
          <p className="text-xs text-muted-foreground">Live log of incoming scans before redirect.</p>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>QR code</TableHead>
              <TableHead>Routed to</TableHead>
              <TableHead className="hidden sm:table-cell">Device</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recentScans.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                  No scans recorded yet. Click &ldquo;Test redirect&rdquo; on a QR card above to test end-to-end.
                </TableCell>
              </TableRow>
            )}
            {recentScans.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="text-xs text-muted-foreground">{new Date(s.createdAt).toLocaleString()}</TableCell>
                <TableCell className="font-mono text-xs">/go/{s.slug}</TableCell>
                <TableCell className="max-w-xs truncate font-mono text-xs">{s.destination}</TableCell>
                <TableCell className="hidden text-xs text-muted-foreground sm:table-cell">{deviceHint(s.userAgent)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <Sheet open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
          {editing && (
            <>
              <SheetHeader>
                <SheetTitle>{editing.id ? 'Edit dynamic QR link' : 'New dynamic QR link'}</SheetTitle>
                <SheetDescription>
                  Update the destination URL or UTM tags anytime — printed QR codes using <code className="rounded bg-muted px-1">/go/{editing.slug || 'slug'}</code> update automatically.
                </SheetDescription>
              </SheetHeader>
              <form onSubmit={submit} className="space-y-4 px-4 pb-6">
                <div className="space-y-1.5">
                  <Label htmlFor="qr-name">Label</Label>
                  <Input
                    id="qr-name"
                    required
                    value={editing.name}
                    onChange={(e) => {
                      const name = e.target.value;
                      setEditing({
                        ...editing,
                        name,
                        slug: editing.id || editing.slug ? editing.slug : normalizeQrSlug(name),
                      });
                    }}
                    placeholder="Window Signage (Pre-Leasing)"
                  />
                  <p className="text-[11px] text-muted-foreground">Internal name for this QR code (visitors don&apos;t see it).</p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="qr-slug">Short redirect slug</Label>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-muted-foreground">/go/</span>
                    <Input
                      id="qr-slug"
                      required
                      value={editing.slug}
                      onChange={(e) => setEditing({ ...editing, slug: normalizeQrSlug(e.target.value) })}
                      placeholder="window"
                      className="font-mono"
                    />
                  </div>
                  <p className="text-[11px] text-muted-foreground">Permanent /go/ path encoded inside the printed QR image.</p>
                  {editing.id && (
                    <p className="text-[11px] text-amber-700">Tip: keep the slug unchanged if this QR code is already printed on signage.</p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="qr-dest">Destination URL or page path</Label>
                  <Input
                    id="qr-dest"
                    required
                    value={editing.destination}
                    onChange={(e) => setEditing({ ...editing, destination: e.target.value })}
                    placeholder="/ or /founding-members#waitlist or https://..."
                    className="font-mono text-sm"
                  />
                  <p className="text-[11px] text-muted-foreground">Where visitors land after scanning. Update anytime without reprinting.</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {destinationPresets.map((p) => (
                      <button
                        key={p.path}
                        type="button"
                        onClick={() => setEditing({ ...editing, destination: p.path })}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] transition ${
                          editing.destination === p.path ? 'border-foreground bg-foreground text-background' : 'hover:bg-muted'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="qr-utm-source">utm_source *</Label>
                    <Input
                      id="qr-utm-source"
                      required
                      value={editing.utmSource}
                      onChange={(e) => setEditing({ ...editing, utmSource: e.target.value })}
                      placeholder="window_signage"
                      className="font-mono text-sm"
                    />
                    <p className="text-[11px] text-muted-foreground">Where traffic comes from (e.g. window_signage, flyer).</p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="qr-utm-medium">utm_medium *</Label>
                    <Input
                      id="qr-utm-medium"
                      required
                      value={editing.utmMedium}
                      onChange={(e) => setEditing({ ...editing, utmMedium: e.target.value })}
                      placeholder="qr_code"
                      className="font-mono text-sm"
                    />
                    <p className="text-[11px] text-muted-foreground">Marketing channel (e.g. qr_code, print).</p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="qr-utm-campaign">utm_campaign</Label>
                    <Input
                      id="qr-utm-campaign"
                      value={editing.utmCampaign}
                      onChange={(e) => setEditing({ ...editing, utmCampaign: e.target.value })}
                      placeholder="pre_leasing"
                      className="font-mono text-sm"
                    />
                    <p className="text-[11px] text-muted-foreground">Promo or launch phase </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="qr-utm-content">utm_content (optional)</Label>
                    <Input
                      id="qr-utm-content"
                      value={editing.utmContent}
                      onChange={(e) => setEditing({ ...editing, utmContent: e.target.value })}
                      placeholder="coming_soon_window"
                      className="font-mono text-sm"
                    />
                    <p className="text-[11px] text-muted-foreground">Specific sign or placement (e.g. front_window).</p>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
                  <div>
                    <p className="text-sm font-medium">Active redirect</p>
                    <p className="text-xs text-muted-foreground">When paused, scans redirect to the home page without UTMs.</p>
                  </div>
                  <Switch checked={editing.active} onCheckedChange={(v) => setEditing({ ...editing, active: v })} />
                </div>

                <div className="rounded-lg bg-muted/60 p-3 text-xs">
                  <p className="font-medium text-muted-foreground">Preview target URL with UTMs:</p>
                  <p className="mt-1 break-all font-mono">
                    {buildTrackedDestinationUrl(editing.destination, cleanOrigin, editing)}
                  </p>
                </div>

                <Button type="submit" className="w-full" disabled={pending}>
                  {pending && <Loader2 className="animate-spin" />}
                  {editing.id ? 'Save changes' : 'Create dynamic QR link'}
                </Button>
              </form>
            </>
          )}
        </SheetContent>
      </Sheet>
    </div>
  );
}
