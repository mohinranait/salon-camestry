import {
  CalendarCheck, Camera, CircleHelp, Columns2, Crown, DoorOpen, FileText, DraftingCompass, FlaskConical, GalleryVerticalEnd, HardHat, Hash,
  Images, Map as MapIcon, Megaphone, Milestone, PanelTop, Sparkles, SquareDashed, Users,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';

export type SectionGroup = 'intro' | 'content' | 'media' | 'build' | 'leads' | 'info';

export const SECTION_GROUPS: { id: SectionGroup; label: string }[] = [
  { id: 'intro', label: 'Page openers' },
  { id: 'content', label: 'Content & story' },
  { id: 'media', label: 'Photos & social' },
  { id: 'build', label: 'Construction progress' },
  { id: 'leads', label: 'Sign-ups & bookings' },
  { id: 'info', label: 'Helpful info' },
];

type Meta = { icon: LucideIcon; group: SectionGroup; tone: string };

const TONES = {
  gold: 'bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
  slate: 'bg-slate-100 text-slate-700 dark:bg-slate-500/15 dark:text-slate-300',
  rose: 'bg-rose-100 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  sky: 'bg-sky-100 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
  orange: 'bg-orange-100 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300',
  emerald: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
  violet: 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300',
};

const META: Record<string, Meta> = {
  hero: { icon: Sparkles, group: 'intro', tone: TONES.gold },
  pageHeader: { icon: PanelTop, group: 'intro', tone: TONES.gold },
  ctaBanner: { icon: Megaphone, group: 'intro', tone: TONES.gold },
  stats: { icon: Hash, group: 'content', tone: TONES.slate },
  formula: { icon: FlaskConical, group: 'content', tone: TONES.slate },
  splitContent: { icon: Columns2, group: 'content', tone: TONES.slate },
  suiteTypes: { icon: DoorOpen, group: 'content', tone: TONES.slate },
  richText: { icon: FileText, group: 'content', tone: TONES.slate },
  gallery: { icon: Images, group: 'media', tone: TONES.rose },
  instagram: { icon: Camera, group: 'media', tone: TONES.rose },
  buildTeaser: { icon: HardHat, group: 'build', tone: TONES.orange },
  milestones: { icon: Milestone, group: 'build', tone: TONES.orange },
  buildGallery: { icon: GalleryVerticalEnd, group: 'build', tone: TONES.orange },
  beforeAfter: { icon: Columns2, group: 'build', tone: TONES.orange },
  floorPlan: { icon: DraftingCompass, group: 'build', tone: TONES.orange },
  waitlistForm: { icon: Crown, group: 'leads', tone: TONES.emerald },
  tourBooking: { icon: CalendarCheck, group: 'leads', tone: TONES.emerald },
  directory: { icon: Users, group: 'leads', tone: TONES.emerald },
  location: { icon: MapIcon, group: 'info', tone: TONES.sky },
  faq: { icon: CircleHelp, group: 'info', tone: TONES.sky },
};

const FALLBACK: Meta = { icon: SquareDashed, group: 'content', tone: TONES.violet };

export function sectionMeta(type: string): Meta {
  return META[type] ?? FALLBACK;
}

export function SectionIcon({ type, className }: { type: string; className?: string }) {
  const { icon: Icon, tone } = sectionMeta(type);
  return (
    <span className={cn('flex size-9 shrink-0 items-center justify-center rounded-lg', tone, className)}>
      <Icon className="size-[18px]" strokeWidth={1.75} />
    </span>
  );
}
