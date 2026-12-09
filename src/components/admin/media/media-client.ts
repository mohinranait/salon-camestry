'use client';

import type { MediaItem } from '@/lib/types';

export type MediaQuery = { q?: string; kind?: string; page?: number; perPage?: number };
export type MediaPage = { items: MediaItem[]; hasMore: boolean };

export async function fetchMedia(query: MediaQuery): Promise<MediaPage> {
  const params = new URLSearchParams();
  if (query.q) params.set('q', query.q);
  if (query.kind && query.kind !== 'all') params.set('kind', query.kind);
  params.set('page', String(query.page ?? 1));
  params.set('perPage', String(query.perPage ?? 40));
  const res = await fetch(`/api/admin/media?${params}`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Could not load the media library');
  return res.json();
}

/*
 * The database is a long round trip away, so pickers keep the last result per
 * query in memory: reopening shows it instantly while a fresh copy loads.
 */
const settled = new Map<string, MediaPage>();
const inflight = new Map<string, Promise<MediaPage>>();
const cacheKey = (q: MediaQuery) => JSON.stringify([q.q ?? '', q.kind ?? 'all', q.page ?? 1, q.perPage ?? 40]);

export function peekMedia(query: MediaQuery): MediaPage | undefined {
  return settled.get(cacheKey(query));
}

/** Fetches through the cache; concurrent callers share one request. */
export function fetchMediaCached(query: MediaQuery): Promise<MediaPage> {
  const key = cacheKey(query);
  const pending = inflight.get(key);
  if (pending) return pending;
  const request = fetchMedia(query)
    .then((page) => {
      settled.set(key, page);
      return page;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, request);
  return request;
}

/** Warms the first page and its thumbnails, so a picker opens with images ready. */
export function prefetchMedia(query: MediaQuery, thumbUrl: (item: MediaItem) => string | undefined) {
  if (peekMedia(query)) return;
  void fetchMediaCached(query)
    .then((page) => {
      for (const item of page.items.slice(0, 20)) {
        const src = thumbUrl(item);
        if (src) new Image().src = src;
      }
    })
    .catch(() => {});
}

/** Call after anything in the library changes. */
export function invalidateMediaCache() {
  settled.clear();
}

/** Uploads files with progress reporting (fetch has no upload progress events). */
export function uploadMedia(
  files: File[],
  onProgress?: (percent: number) => void,
): Promise<{ items: MediaItem[]; errors: string[] }> {
  return new Promise((resolve, reject) => {
    const form = new FormData();
    for (const f of files) form.append('files', f);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/admin/media');
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) invalidateMediaCache();
        if (xhr.status >= 200 && xhr.status < 300) resolve({ items: body.items ?? [], errors: body.errors ?? [] });
        else reject(new Error(body.errors?.join('\n') || body.error || 'Upload failed'));
      } catch {
        reject(new Error('Upload failed'));
      }
    };
    xhr.onerror = () => reject(new Error('Upload failed. Check your connection.'));
    xhr.send(form);
  });
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export const ACCEPT_ATTR = 'image/jpeg,image/png,image/webp,image/gif,image/avif,image/svg+xml,video/mp4,video/webm,video/quicktime,application/pdf';
