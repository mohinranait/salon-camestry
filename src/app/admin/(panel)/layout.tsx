import type { Metadata } from 'next';
import { db } from '@/prisma/db';
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar';
import { AdminSidebar } from '@/components/admin/admin-sidebar';
import { UserMenu } from '@/components/admin/user-menu';
import { requireAdmin } from '@/lib/server/auth';
import { studioNow } from '@/lib/booking';
import { getRawSettings } from '@/lib/server/data';
import { resolveMedia } from '@/lib/server/media';
import type { ResolvedMediaRef } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Admin · Shear Chemistry',
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await requireAdmin();
  const [newLeads, pendingBookings, settings, me] = await Promise.all([
    db.orm.leads.where({ status: 'new' }).select('id').all(),
    db.orm.bookings.where({ status: 'pending' }).select('id', 'date').all(),
    getRawSettings(),
    db.orm.admin_users.where({ id: session.sub }).select('avatar').first(),
  ]);
  // Match the Upcoming tab: past pending requests no longer need attention.
  const today = studioNow().date;
  const upcomingPending = pendingBookings.filter((b) => b.date >= today).length;
  const avatar = me?.avatar ? await resolveMedia<ResolvedMediaRef>({ ...me.avatar }) : null;

  return (
    <SidebarProvider>
      <AdminSidebar
        counts={{ leads: newLeads.length, bookings: upcomingPending }}
        phase={settings.phase.current}
      />
      <SidebarInset className="bg-muted/30">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur">
          <SidebarTrigger className="-ml-1" />
          <p className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
            Welcome back, <span className="font-medium text-foreground">{session.name.split(' ')[0]}</span>
          </p>
          <UserMenu user={{ name: session.name, email: session.email, role: session.role, avatarUrl: avatar?.media?.url ?? null }} />
        </header>
        <div className="mx-auto w-full max-w-7xl p-4 md:p-6">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
