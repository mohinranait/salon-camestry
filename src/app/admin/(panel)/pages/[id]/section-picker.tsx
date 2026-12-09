'use client';

import { useMemo, useState } from 'react';
import { Plus, Search, SearchX } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { SECTION_GROUPS, SectionIcon, sectionMeta } from '@/components/admin/section-meta';
import { SECTIONS } from '@/lib/sections/registry';

type Props = {
  open: boolean;
  /** Human description of where the block lands, e.g. "after “Hero”". */
  placement: string;
  onClose: () => void;
  onPick: (type: string) => void;
};

export function SectionPicker({ open, placement, onClose, onPick }: Props) {
  const [query, setQuery] = useState('');

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = SECTIONS.filter((s) => !q || `${s.label} ${s.description}`.toLowerCase().includes(q));
    return SECTION_GROUPS
      .map((g) => ({ ...g, items: matches.filter((s) => sectionMeta(s.type).group === g.id) }))
      .filter((g) => g.items.length > 0);
  }, [query]);

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          onClose();
          setQuery('');
        }
      }}
    >
      <DialogContent className="gap-0 p-0 sm:max-w-3xl">
        <DialogHeader className="space-y-1 border-b px-5 pt-5 pb-4">
          <DialogTitle className="text-lg">Add a section</DialogTitle>
          <DialogDescription>
            Choose a building block for this page. It will be added <span className="font-medium text-foreground">{placement}</span>
            {' '}— you can change the content, reorder or hide it any time.
          </DialogDescription>
          <div className="relative pt-3">
            <Search className="pointer-events-none absolute top-1/2 left-3 mt-1.5 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search sections… e.g. gallery, form, FAQ"
              className="h-10 pl-9"
            />
          </div>
        </DialogHeader>

        <div className="max-h-[60vh] space-y-6 overflow-y-auto px-5 py-5">
          {groups.length === 0 && (
            <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
              <SearchX className="size-8 opacity-50" />
              <p>No section matches “{query}”.</p>
              <button type="button" onClick={() => setQuery('')} className="text-xs font-medium text-foreground underline underline-offset-4">
                Show all sections
              </button>
            </div>
          )}
          {groups.map((g) => (
            <section key={g.id} className="space-y-2.5">
              <h3 className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{g.label}</h3>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {g.items.map((s) => (
                  <button
                    key={s.type}
                    type="button"
                    onClick={() => {
                      onPick(s.type);
                      setQuery('');
                    }}
                    className="group relative flex items-start gap-3 rounded-xl border bg-background p-3 text-left transition hover:-translate-y-px hover:border-amber-400 hover:shadow-md focus-visible:border-amber-400 focus-visible:ring-2 focus-visible:ring-amber-400/40 focus-visible:outline-none"
                  >
                    <SectionIcon type={s.type} className="transition group-hover:scale-105" />
                    <span className="min-w-0 flex-1 pr-6">
                      <span className="block text-sm font-semibold">{s.label}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">{s.description}</span>
                    </span>
                    <span className="absolute top-3 right-3 flex size-6 items-center justify-center rounded-full bg-amber-400 text-black opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
                      <Plus className="size-3.5" />
                    </span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
