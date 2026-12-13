'use client';

import Image from 'next/image';
import { useState } from 'react';
import { MoveHorizontal } from 'lucide-react';
import type { ResolvedMediaRef } from '@/lib/types';
import { cn } from '@/lib/utils';

export type BeforeAfterPair = {
  title: string;
  caption: string;
  beforeLabel: string;
  beforeImage: ResolvedMediaRef | null;
  afterLabel: string;
  afterImage: ResolvedMediaRef | null;
};

function ComparisonCard({ pair }: { pair: BeforeAfterPair }) {
  const [pos, setPos] = useState(50);
  const before = pair.beforeImage?.media;
  const after = pair.afterImage?.media;
  if (!before || !after) return null;

  const beforeLabel = pair.beforeLabel || 'Before';
  const afterLabel = pair.afterLabel || 'After';

  const updateFromPointer = (clientX: number, rect: DOMRect) => {
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPos(Math.round(Math.min(100, Math.max(0, pct))));
  };

  return (
    <article className="reveal flex flex-col gap-4">
      <div
        className="relative aspect-[16/10] w-full cursor-ew-resize select-none overflow-hidden border border-sc-gold/30 bg-sc-black"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          updateFromPointer(e.clientX, e.currentTarget.getBoundingClientRect());
        }}
        onPointerMove={(e) => {
          if (e.buttons !== 1 && e.pointerType === 'mouse') return;
          if (e.currentTarget.hasPointerCapture(e.pointerId)) {
            updateFromPointer(e.clientX, e.currentTarget.getBoundingClientRect());
          }
        }}
      >
        {/* After layer (full width underneath) */}
        <Image
          src={after.url}
          alt={pair.afterImage?.alt || `${pair.title} — ${afterLabel}`}
          fill
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover"
          draggable={false}
        />

        {/* Before layer (clipped from right using clip-path so image aspect stays aligned) */}
        <div
          className="absolute inset-0"
          style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}
        >
          <Image
            src={before.url}
            alt={pair.beforeImage?.alt || `${pair.title} — ${beforeLabel}`}
            fill
            sizes="(min-width: 1024px) 50vw, 100vw"
            className="object-cover"
            draggable={false}
          />
        </div>

        {/* Labels */}
        <span className="pointer-events-none absolute top-3 left-3 rounded-full bg-sc-black/80 px-3 py-1 text-[10px] font-semibold tracking-[0.2em] text-sc-ivory uppercase backdrop-blur">
          {beforeLabel}
        </span>
        <span className="pointer-events-none absolute top-3 right-3 rounded-full bg-sc-gold/95 px-3 py-1 text-[10px] font-semibold tracking-[0.2em] text-sc-black uppercase">
          {afterLabel}
        </span>

        {/* Divider line & handle */}
        <div
          className="pointer-events-none absolute inset-y-0 w-0.5 bg-sc-gold shadow-[0_0_12px_rgba(0,0,0,0.6)]"
          style={{ left: `${pos}%`, transform: 'translateX(-50%)' }}
        >
          <span className="absolute top-1/2 left-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-sc-gold text-sc-black shadow-lg">
            <MoveHorizontal className="size-4" />
          </span>
        </div>

        {/* Keyboard-accessible slider */}
        <input
          type="range"
          min={0}
          max={100}
          value={pos}
          aria-label={`Compare ${beforeLabel} and ${afterLabel} for ${pair.title}`}
          onChange={(e) => setPos(Number(e.target.value))}
          className="sr-only"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          {pair.title && <h3 className="font-display text-2xl">{pair.title}</h3>}
          {pair.caption && <p className="mt-1 text-sm leading-relaxed opacity-70">{pair.caption}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPos(100)}
            className={cn(
              'rounded-full border px-3 py-1 text-[10px] font-semibold tracking-[0.18em] uppercase transition-colors',
              pos >= 90 ? 'border-sc-gold bg-sc-gold text-sc-black' : 'border-current/25 hover:border-sc-gold',
            )}
          >
            {beforeLabel}
          </button>
          <button
            type="button"
            onClick={() => setPos(50)}
            className={cn(
              'rounded-full border px-3 py-1 text-[10px] font-semibold tracking-[0.18em] uppercase transition-colors',
              pos > 10 && pos < 90 ? 'border-sc-gold bg-sc-gold text-sc-black' : 'border-current/25 hover:border-sc-gold',
            )}
          >
            Split
          </button>
          <button
            type="button"
            onClick={() => setPos(0)}
            className={cn(
              'rounded-full border px-3 py-1 text-[10px] font-semibold tracking-[0.18em] uppercase transition-colors',
              pos <= 10 ? 'border-sc-gold bg-sc-gold text-sc-black' : 'border-current/25 hover:border-sc-gold',
            )}
          >
            {afterLabel}
          </button>
        </div>
      </div>
    </article>
  );
}

export function BeforeAfterClient({ pairs }: { pairs: BeforeAfterPair[] }) {
  const valid = pairs.filter((p) => p.beforeImage?.media && p.afterImage?.media);
  if (valid.length === 0) return null;

  return (
    <div className={cn('grid gap-10', valid.length > 1 && 'lg:grid-cols-2')}>
      {valid.map((pair, i) => (
        <ComparisonCard key={`${pair.title}-${i}`} pair={pair} />
      ))}
    </div>
  );
}
