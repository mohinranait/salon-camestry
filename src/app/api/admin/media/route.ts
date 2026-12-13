import { NextResponse } from 'next/server';
import { z } from 'zod';
import { MongoAndExpr, MongoFieldFilter, MongoOrExpr } from '@prisma/orm-mongo/query-ast/execution';
import { db } from '@/prisma/db';
import { getSession } from '@/lib/server/auth';
import { CloudinaryNotConfiguredError, createMedia, getCloudinaryCredentials, MAX_UPLOAD_BYTES, registerDirectMedia, toMediaItem } from '@/lib/server/media';
import { inferMimeType, isAllowedMime } from './shared';

export const dynamic = 'force-dynamic';

const registerSchema = z.object({
  publicId: z.string().min(1).max(300),
  resourceType: z.enum(['image', 'video', 'raw']),
  url: z.url(),
  size: z.number().int().nonnegative(),
  width: z.number().int().positive().nullable().optional().default(null),
  height: z.number().int().positive().nullable().optional().default(null),
  originalName: z.string().min(1).max(255),
  mimeType: z.string().max(120).optional().default(''),
});

function escapeRegex(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = url.searchParams.get('q')?.trim() ?? '';
  const kind = url.searchParams.get('kind') ?? 'all';
  const page = Math.max(1, Number(url.searchParams.get('page') ?? 1));
  const perPage = Math.min(100, Math.max(1, Number(url.searchParams.get('perPage') ?? 40)));

  const filters = [];
  if (kind === 'image' || kind === 'video' || kind === 'document') filters.push(MongoFieldFilter.eq('kind', kind));
  if (q) {
    const pattern = `(?i)${escapeRegex(q)}`;
    filters.push(
      MongoOrExpr.of([
        MongoFieldFilter.of('title', '$regex', pattern),
        MongoFieldFilter.of('originalName', '$regex', pattern),
        MongoFieldFilter.of('defaultAlt', '$regex', pattern),
        MongoFieldFilter.of('tags', '$regex', pattern),
      ]),
    );
  }
  const base = filters.length ? db.orm.media.where(MongoAndExpr.of(filters)) : db.orm.media;
  // The session check and the query each cost a database round trip, so run them together.
  // Fetch one extra row to learn whether another page exists.
  const [session, rows] = await Promise.all([
    getSession(),
    base
      .orderBy({ createdAt: -1 })
      .offset((page - 1) * perPage)
      .limit(perPage + 1)
      .all(),
  ]);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  return NextResponse.json({
    items: rows.slice(0, perPage).map(toMediaItem),
    hasMore: rows.length > perPage,
    page,
  });
}

export async function POST(request: Request) {
  if (!(await getSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const contentType = request.headers.get('content-type') ?? '';
  if (contentType.includes('application/json')) {
    const parsed = registerSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: 'Invalid upload metadata' }, { status: 400 });
    const d = parsed.data;
    const mimeType = inferMimeType(d.originalName, d.mimeType);
    if (!isAllowedMime(mimeType)) {
      return NextResponse.json({ error: `${d.originalName}: unsupported file type (${mimeType || 'unknown'})` }, { status: 400 });
    }
    try {
      const row = await registerDirectMedia({
        publicId: d.publicId,
        resourceType: d.resourceType,
        url: d.url,
        size: d.size,
        width: d.width ?? null,
        height: d.height ?? null,
        originalName: d.originalName,
        mimeType,
      });
      return NextResponse.json({ items: [toMediaItem(row)], errors: [] }, { status: 201 });
    } catch (err) {
      return NextResponse.json({ error: err instanceof Error ? err.message : 'Failed to save media record' }, { status: 500 });
    }
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch (err) {
    return NextResponse.json(
      { error: `Could not read uploaded file (${err instanceof Error ? err.message : 'request too large'})` },
      { status: 400 },
    );
  }
  const files = form.getAll('files').filter((f): f is File => f instanceof File);
  if (files.length === 0) return NextResponse.json({ error: 'No files received' }, { status: 400 });
  if (!(await getCloudinaryCredentials())) {
    return NextResponse.json({ error: new CloudinaryNotConfiguredError().message, code: 'CLOUDINARY_NOT_CONFIGURED' }, { status: 409 });
  }

  const created = [];
  const errors: string[] = [];
  for (const file of files) {
    const mimeType = inferMimeType(file.name, file.type);
    if (!isAllowedMime(mimeType)) {
      errors.push(`${file.name}: unsupported file type (${mimeType || 'unknown'})`);
      continue;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      errors.push(`${file.name}: larger than 200 MB`);
      continue;
    }
    try {
      const buffer = Buffer.from(await file.arrayBuffer());
      const row = await createMedia({ buffer, originalName: file.name, mimeType });
      created.push(toMediaItem(row));
    } catch (err) {
      errors.push(`${file.name}: ${err instanceof Error ? err.message : 'upload failed'}`);
    }
  }
  return NextResponse.json({ items: created, errors }, { status: created.length ? 201 : 400 });
}
