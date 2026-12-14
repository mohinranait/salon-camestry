'use client';

import { useState } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, RefreshCw, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MediaPicker, type MediaAccept } from '@/components/admin/media/media-picker';
import { MediaThumb } from '@/components/admin/media/media-thumb';
import type { ResolvedMediaRef } from '@/lib/types';

export function MediaField({
  value,
  onChange,
  accept = 'image',
}: {
  value: ResolvedMediaRef | null;
  onChange: (value: ResolvedMediaRef | null) => void;
  accept?: MediaAccept;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-w-0 overflow-hidden rounded-lg border bg-background p-3">
      {value ? (
        <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-start">
          <button type="button" onClick={() => setOpen(true)} className="block w-full shrink-0 overflow-hidden rounded-md border sm:w-36">
            <MediaThumb media={value.media} alt={value.alt} className="h-28 w-full object-cover" />
          </button>
          <div className="min-w-0 flex-1 space-y-2">
            <p className="truncate text-xs text-muted-foreground">{value.media?.title ?? 'File not found in the library'}</p>
            <div className="space-y-1">
              <label className="text-xs font-medium">Alt text (this placement only)</label>
              <Input
                value={value.alt}
                onChange={(e) => onChange({ ...value, alt: e.target.value })}
                placeholder="Describe the image for screen readers and search engines"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => setOpen(true)}>
                <RefreshCw /> Change
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => onChange(null)}>
                <Trash2 /> Remove
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex w-full flex-col items-center justify-center gap-1.5 rounded-md border border-dashed py-6 text-sm text-muted-foreground hover:bg-muted/50"
        >
          <ImagePlus className="size-5" />
          Choose from media library
        </button>
      )}
      <MediaPicker
        open={open}
        onOpenChange={setOpen}
        accept={accept}
        initialAlt={value?.alt}
        onSelect={([ref]) => onChange(ref)}
      />
    </div>
  );
}

export function GalleryField({
  value,
  onChange,
  accept = 'image',
}: {
  value: ResolvedMediaRef[];
  onChange: (value: ResolvedMediaRef[]) => void;
  accept?: MediaAccept;
}) {
  const [open, setOpen] = useState(false);
  const [replaceAt, setReplaceAt] = useState<number | null>(null);
  const list = value ?? [];

  function move(index: number, dir: -1 | 1) {
    const next = [...list];
    const target = index + dir;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  return (
    <div className="space-y-3 rounded-lg border bg-background p-3">
      {list.length > 0 && (
        // Tiles size themselves to the container, so the field fits narrow sheets and wide pages alike.
        <div className="grid grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-3">
          {list.map((item, i) => (
            <div key={`${item.mediaId}-${i}`} className="group overflow-hidden rounded-lg border bg-background shadow-xs">
              <div className="relative">
                <button
                  type="button"
                  className="block w-full"
                  onClick={() => {
                    setReplaceAt(i);
                    setOpen(true);
                  }}
                  aria-label="Replace this file"
                >
                  <MediaThumb media={item.media} alt={item.alt} className="aspect-[4/3] w-full" />
                  <span className="absolute inset-0 flex items-center justify-center gap-1.5 bg-black/45 text-xs font-medium text-white opacity-0 transition group-hover:opacity-100">
                    <RefreshCw className="size-3.5" /> Replace
                  </span>
                </button>
                <span className="pointer-events-none absolute top-1.5 left-1.5 flex size-5 items-center justify-center rounded-full bg-black/70 text-[10px] font-semibold text-white">
                  {i + 1}
                </span>
                <div className="absolute top-1.5 right-1.5 flex items-center rounded-md bg-background/95 shadow-sm ring-1 ring-foreground/10">
                  <Button type="button" size="icon-xs" variant="ghost" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move earlier">
                    <ArrowLeft />
                  </Button>
                  <Button type="button" size="icon-xs" variant="ghost" onClick={() => move(i, 1)} disabled={i === list.length - 1} aria-label="Move later">
                    <ArrowRight />
                  </Button>
                  <Button
                    type="button"
                    size="icon-xs"
                    variant="ghost"
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={() => onChange(list.filter((_, j) => j !== i))}
                    aria-label="Remove from gallery"
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
              <div className="p-2">
                <Input
                  value={item.alt}
                  onChange={(e) => onChange(list.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))}
                  placeholder="Describe this image"
                  aria-label={`Alt text for item ${i + 1}`}
                  className="h-8 text-xs"
                />
              </div>
            </div>
          ))}
        </div>
      )}
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          setReplaceAt(null);
          setOpen(true);
        }}
      >
        <ImagePlus /> Add from media library
      </Button>
      <MediaPicker
        open={open}
        onOpenChange={setOpen}
        accept={accept}
        multiple={replaceAt === null}
        initialAlt={replaceAt !== null ? list[replaceAt]?.alt : undefined}
        onSelect={(refs) => {
          if (replaceAt !== null) onChange(list.map((x, j) => (j === replaceAt ? refs[0] : x)));
          else onChange([...list, ...refs]);
        }}
      />
    </div>
  );
}
