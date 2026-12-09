import { cloudinaryTransform } from '@/lib/cloudinary-url';
import { cn } from '@/lib/utils';

/** Round profile photo for an admin, falling back to their initials. */
export function AdminAvatar({ name, url, className }: { name: string; url?: string | null; className?: string }) {
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('') || '?';
  return (
    <span className={cn('relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-black text-sm font-semibold text-[#c6a15b]', className)}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={cloudinaryTransform(url, 'c_fill,g_face,w_240,h_240,q_auto,f_auto')} alt={name} className="size-full object-cover" />
      ) : (
        initials
      )}
    </span>
  );
}
