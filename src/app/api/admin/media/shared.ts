export const ALLOWED_MIME = /^(image\/(jpeg|png|webp|gif|avif|svg\+xml)|video\/(mp4|webm|quicktime|x-m4v)|application\/pdf)$/;

const EXT_MIME: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  gif: 'image/gif',
  avif: 'image/avif',
  svg: 'image/svg+xml',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  webm: 'video/webm',
  mov: 'video/quicktime',
  pdf: 'application/pdf',
};

export function inferMimeType(filename: string, provided?: string) {
  if (provided && ALLOWED_MIME.test(provided)) return provided;
  const ext = filename.split('.').pop()?.toLowerCase() ?? '';
  return EXT_MIME[ext] ?? provided ?? '';
}

export function isAllowedMime(mimeType: string) {
  return ALLOWED_MIME.test(mimeType);
}
