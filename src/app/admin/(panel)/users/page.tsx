import { db } from '@/prisma/db';
import { PageHeading } from '@/components/admin/common';
import { requireAdmin } from '@/lib/server/auth';
import { resolveMedia } from '@/lib/server/media';
import type { ResolvedMediaRef } from '@/lib/types';
import { UsersManager } from './users-manager';

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const session = await requireAdmin();
  const { edit } = await searchParams;
  const rows = await db.orm.admin_users.orderBy({ createdAt: 1 }).select('id', 'name', 'email', 'role', 'avatar', 'lastLoginAt', 'createdAt').all();
  const users = await resolveMedia(
    rows.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      avatar: (u.avatar ?? null) as ResolvedMediaRef | null,
      lastLoginAt: u.lastLoginAt ? new Date(u.lastLoginAt).toISOString() : null,
      createdAt: new Date(u.createdAt).toISOString(),
    })),
  );
  return (
    <>
      <PageHeading title="Admin users" description="Everyone who can sign in to this admin panel. Update profiles and photos, or reset a password." />
      <UsersManager
        key={edit ?? ''}
        openSelf={edit === 'profile' || edit === 'password' ? edit : undefined}
        currentId={session.sub}
        users={JSON.parse(JSON.stringify(users))}
      />
    </>
  );
}
