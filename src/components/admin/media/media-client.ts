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

const DIRECT_UPLOAD_ABOVE = 4 * 1024 * 1024;
const CHUNK_SIZE = 20 * 1024 * 1024;

type SignResponse = {
  uploadUrl: string;
  apiKey: string;
  resourceType: 'image' | 'video' | 'raw';
  signature: string;
  mimeType: string;
  params: Record<string, string | number>;
};

type CloudinaryUploadResult = {
  public_id: string;
  resource_type: 'image' | 'video' | 'raw';
  secure_url: string;
  bytes?: number;
  width?: number;
  height?: number;
};

function sendXhr(
  url: string,
  form: FormData,
  onProgress?: (loaded: number, total: number) => void,
  headers?: Record<string, string>,
): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    if (headers) {
      for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    }
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) onProgress?.(e.loaded, e.total);
    };
    xhr.onload = () => {
      try {
        const body = JSON.parse(xhr.responseText) as Record<string, unknown>;
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(body);
        } else {
          const errObj = body.error as { message?: string } | string | undefined;
          const errList = Array.isArray(body.errors) ? body.errors.join('\n') : '';
          const msg =
            errList ||
            (typeof errObj === 'string' ? errObj : errObj?.message) ||
            `Upload failed (HTTP ${xhr.status})`;
          reject(new Error(msg));
        }
      } catch {
        reject(new Error(`Upload failed (HTTP ${xhr.status || 'network error'})`));
      }
    };
    xhr.onerror = () => reject(new Error('Upload failed. Check your connection.'));
    xhr.send(form);
  });
}

function shouldUploadDirect(file: File) {
  return file.type.startsWith('video/') || /\.(mp4|m4v|webm|mov)$/i.test(file.name) || file.size > DIRECT_UPLOAD_ABOVE;
}

async function uploadDirectToCloudinary(
  file: File,
  onProgress?: (loaded: number, total: number) => void,
): Promise<MediaItem> {
  const signRes = await fetch('/api/admin/media/sign', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ filename: file.name, mimeType: file.type, size: file.size }),
  });
  const signBody = await signRes.json().catch(() => ({}));
  if (!signRes.ok) {
    throw new Error(typeof signBody.error === 'string' ? signBody.error : `Could not start upload (HTTP ${signRes.status})`);
  }
  const signed = signBody as SignResponse;

  let uploaded: CloudinaryUploadResult;
  if (file.size <= CHUNK_SIZE) {
    const form = new FormData();
    form.append('file', file);
    form.append('api_key', signed.apiKey);
    form.append('signature', signed.signature);
    for (const [k, v] of Object.entries(signed.params)) form.append(k, String(v));
    uploaded = (await sendXhr(signed.uploadUrl, form, onProgress)) as unknown as CloudinaryUploadResult;
  } else {
    const uploadId = crypto.randomUUID();
    let lastResult: CloudinaryUploadResult | null = null;
    for (let start = 0; start < file.size; start += CHUNK_SIZE) {
      const end = Math.min(file.size, start + CHUNK_SIZE);
      const chunk = file.slice(start, end);
      const form = new FormData();
      form.append('file', chunk, file.name);
      form.append('api_key', signed.apiKey);
      form.append('signature', signed.signature);
      for (const [k, v] of Object.entries(signed.params)) form.append(k, String(v));
      lastResult = (await sendXhr(
        signed.uploadUrl,
        form,
        (loaded) => onProgress?.(Math.min(file.size, start + loaded), file.size),
        {
          'X-Unique-Upload-Id': uploadId,
          'Content-Range': `bytes ${start}-${end - 1}/${file.size}`,
        },
      )) as unknown as CloudinaryUploadResult;
    }
    if (!lastResult) throw new Error('Chunked upload did not return a result');
    uploaded = lastResult;
  }

  const regRes = await fetch('/api/admin/media', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      publicId: uploaded.public_id,
      resourceType: uploaded.resource_type || signed.resourceType,
      url: uploaded.secure_url,
      size: uploaded.bytes ?? file.size,
      width: uploaded.width ?? null,
      height: uploaded.height ?? null,
      originalName: file.name,
      mimeType: signed.mimeType || file.type,
    }),
  });
  const regBody = await regRes.json().catch(() => ({}));
  if (!regRes.ok || !Array.isArray(regBody.items) || !regBody.items[0]) {
    throw new Error(typeof regBody.error === 'string' ? regBody.error : 'Failed to save uploaded media');
  }
  return regBody.items[0] as MediaItem;
}

/** Uploads files with progress reporting (direct signed upload for videos/large files, server upload for small images). */
export async function uploadMedia(
  files: File[],
  onProgress?: (percent: number) => void,
): Promise<{ items: MediaItem[]; errors: string[] }> {
  const directFiles = files.filter(shouldUploadDirect);
  const serverFiles = files.filter((f) => !shouldUploadDirect(f));
  const totalBytes = files.reduce((s, f) => s + Math.max(1, f.size), 0);
  let completedBytes = 0;

  const items: MediaItem[] = [];
  const errors: string[] = [];

  for (const file of directFiles) {
    try {
      const item = await uploadDirectToCloudinary(file, (loaded, total) => {
        const pct = Math.round(((completedBytes + (loaded / Math.max(1, total)) * file.size) / totalBytes) * 100);
        onProgress?.(Math.min(100, pct));
      });
      items.push(item);
    } catch (err) {
      errors.push(`${file.name}: ${err instanceof Error ? err.message : 'Upload failed'}`);
    }
    completedBytes += Math.max(1, file.size);
    onProgress?.(Math.min(100, Math.round((completedBytes / totalBytes) * 100)));
  }

  if (serverFiles.length > 0) {
    const serverSize = serverFiles.reduce((s, f) => s + Math.max(1, f.size), 0);
    const form = new FormData();
    for (const f of serverFiles) form.append('files', f);
    const body = await sendXhr('/api/admin/media', form, (loaded, total) => {
      const pct = Math.round(((completedBytes + (loaded / Math.max(1, total)) * serverSize) / totalBytes) * 100);
      onProgress?.(Math.min(100, pct));
    });
    if (Array.isArray(body.items)) items.push(...(body.items as MediaItem[]));
    if (Array.isArray(body.errors)) errors.push(...(body.errors as string[]));
  }

  if (items.length > 0) invalidateMediaCache();
  return { items, errors };
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export const ACCEPT_ATTR =
  'image/jpeg,image/png,image/webp,image/gif,image/avif,image/svg+xml,video/mp4,video/webm,video/quicktime,video/x-m4v,.mp4,.mov,.webm,.m4v,application/pdf';
