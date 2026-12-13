import { NextResponse } from 'next/server';
import { z } from 'zod';
import { signCloudinaryUpload } from '@/lib/cloudinary';
import { getSession } from '@/lib/server/auth';
import { CloudinaryNotConfiguredError, getCloudinaryCredentials, MAX_UPLOAD_BYTES, slugifyFilename } from '@/lib/server/media';
import { inferMimeType, isAllowedMime } from '../shared';

export const dynamic = 'force-dynamic';

const signSchema = z.object({
  filename: z.string().min(1).max(255),
  mimeType: z.string().max(120).optional().default(''),
  size: z.number().int().positive(),
});

export async function POST(request: Request) {
  if (!(await getSession())) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const parsed = signSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: 'Invalid upload metadata' }, { status: 400 });

  const { filename, size } = parsed.data;
  const mimeType = inferMimeType(filename, parsed.data.mimeType);
  if (!isAllowedMime(mimeType)) {
    return NextResponse.json({ error: `${filename}: unsupported file type (${mimeType || 'unknown'})` }, { status: 400 });
  }
  if (size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: `${filename}: larger than 200 MB` }, { status: 400 });
  }

  const credentials = await getCloudinaryCredentials();
  if (!credentials) {
    return NextResponse.json({ error: new CloudinaryNotConfiguredError().message, code: 'CLOUDINARY_NOT_CONFIGURED' }, { status: 409 });
  }

  const signed = signCloudinaryUpload(credentials, { filename: slugifyFilename(filename), mimeType });
  return NextResponse.json({ ...signed, mimeType });
}
