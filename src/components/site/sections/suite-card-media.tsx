'use client';

import { useState } from 'react';
import { Expand, Images } from 'lucide-react';
import type { ResolvedMediaRef } from '@/lib/types';
import { SiteMedia } from '../primitives';
import { Lightbox } from './build-gallery-client';

export function SuiteCardMedia({
  name,
  sizeLabel,
  typeLabel,
  photos,
  sizes,
}: {
  name: string;
  sizeLabel: string;
  typeLabel: string;
  photos: ResolvedMediaRef[];
  sizes: string;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const cover = photos[0];
  const items = photos.map((p) => ({ ...p, caption: name }));

  if (!cover?.media) {
    return (
      <div className="relative aspect-[16/10] overflow-hidden bg-sc-black">
        <div className="absolute top-4 left-4 flex gap-2">
          <span className="rounded-full bg-sc-black/80 px-3 py-1 text-[10px] font-semibold tracking-[0.2em] text-sc-gold uppercase backdrop-blur">{sizeLabel}</span>
          <span className="rounded-full bg-sc-black/80 px-3 py-1 text-[10px] font-semibold tracking-[0.2em] text-sc-ivory uppercase backdrop-blur">{typeLabel}</span>
        </div>
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(0)}
        aria-label={photos.length > 1 ? `View ${photos.length} photos of ${name}` : `View photo of ${name}`}
        className="relative block aspect-[16/10] w-full cursor-pointer overflow-hidden bg-sc-black text-left outline-none focus-visible:ring-2 focus-visible:ring-sc-gold"
      >
        <SiteMedia value={cover} sizes={sizes} className="transition-transform duration-1000 group-hover:scale-105" />
        <div className="pointer-events-none absolute top-4 left-4 flex gap-2">
          <span className="rounded-full bg-sc-black/80 px-3 py-1 text-[10px] font-semibold tracking-[0.2em] text-sc-gold uppercase backdrop-blur">{sizeLabel}</span>
          <span className="rounded-full bg-sc-black/80 px-3 py-1 text-[10px] font-semibold tracking-[0.2em] text-sc-ivory uppercase backdrop-blur">{typeLabel}</span>
        </div>
        {photos.length > 1 ? (
          <span className="pointer-events-none absolute right-3 bottom-3 inline-flex items-center gap-1.5 rounded-full bg-sc-black/80 px-3 py-1.5 text-[10px] font-semibold tracking-[0.18em] text-sc-ivory uppercase backdrop-blur transition-colors group-hover:text-sc-gold">
            <Images className="size-3.5 text-sc-gold" /> {photos.length} photos
          </span>
        ) : (
          <span className="pointer-events-none absolute right-3 bottom-3 flex size-8 items-center justify-center rounded-full bg-sc-black/70 text-sc-gold opacity-0 backdrop-blur transition-opacity group-hover:opacity-100">
            <Expand className="size-3.5" />
          </span>
        )}
      </button>
      {open !== null && <Lightbox items={items} index={open} onClose={() => setOpen(null)} onIndex={setOpen} />}
    </>
  );
}
