'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import { Camera, Eye, EyeOff, KeyRound, Loader2, Pencil, ShieldCheck, Trash2, UserPen, UserPlus } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AdminAvatar } from '@/components/admin/admin-avatar';
import { ConfirmDialog, useAction } from '@/components/admin/common';
import { MediaPicker } from '@/components/admin/media/media-picker';
import type { ResolvedMediaRef } from '@/lib/types';
import { createAdminUser, deleteAdminUser, setAdminPassword, updateAdminUser } from '@/app/admin/actions';

type User = {
  id: string;
  name: string;
  email: string;
  role: string;
  avatar: ResolvedMediaRef | null;
  lastLoginAt: string | null;
  createdAt: string;
};
type Tab = 'profile' | 'password';

const lastSeen = (u: User) => (u.lastLoginAt ? `Last signed in ${formatDistanceToNow(new Date(u.lastLoginAt), { addSuffix: true })}` : 'Has not signed in yet');

export function UsersManager({ users, currentId, openSelf }: { users: User[]; currentId: string; openSelf?: Tab }) {
  const router = useRouter();
  const [editing, setEditing] = useState<{ id: string; tab: Tab } | null>(openSelf ? { id: currentId, tab: openSelf } : null);
  const closeEditor = () => {
    setEditing(null);
    // Opened from the header menu: drop ?edit so the same menu item can open it again.
    if (openSelf) router.replace('/admin/users', { scroll: false });
  };
  const [adding, setAdding] = useState(false);
  const me = users.find((u) => u.id === currentId);
  const others = users.filter((u) => u.id !== currentId);
  const editUser = users.find((u) => u.id === editing?.id);

  return (
    <div className="space-y-6">
      {me && (
        <section className="flex flex-col gap-4 rounded-xl border bg-background p-5 sm:flex-row sm:items-center">
          <button type="button" onClick={() => setEditing({ id: me.id, tab: 'profile' })} className="group relative w-fit" aria-label="Change your photo">
            <AdminAvatar name={me.name} url={me.avatar?.media?.url} className="size-20 text-2xl" />
            <span className="absolute right-0 bottom-0 flex size-7 items-center justify-center rounded-full border-2 border-background bg-[#c6a15b] text-black transition group-hover:scale-110">
              <Camera className="size-3.5" />
            </span>
          </button>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">Your profile</p>
            <h2 className="flex flex-wrap items-center gap-2 text-xl font-semibold">
              {me.name} <RoleBadge role={me.role} />
            </h2>
            <p className="truncate text-sm text-muted-foreground">{me.email}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setEditing({ id: me.id, tab: 'profile' })}><UserPen /> Edit profile</Button>
            <Button variant="outline" onClick={() => setEditing({ id: me.id, tab: 'password' })}><KeyRound /> Change password</Button>
          </div>
        </section>
      )}

      <section className="overflow-hidden rounded-xl border bg-background">
        <div className="flex items-center justify-between gap-3 border-b px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold">Team</h2>
            <p className="text-xs text-muted-foreground">{users.length} {users.length === 1 ? 'person has' : 'people have'} access to the admin panel</p>
          </div>
          <Button size="sm" onClick={() => setAdding(true)}><UserPlus /> Add admin</Button>
        </div>
        {others.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-muted-foreground">
            It&rsquo;s just you for now. Add a teammate so someone else can manage the site too.
          </div>
        ) : (
          <ul className="divide-y">
            {others.map((u) => (
              <li key={u.id} className="flex items-center gap-3 px-5 py-3">
                <AdminAvatar name={u.name} url={u.avatar?.media?.url} className="size-10" />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-medium">{u.name} <RoleBadge role={u.role} /></p>
                  <p className="truncate text-xs text-muted-foreground">{u.email} · {lastSeen(u)}</p>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setEditing({ id: u.id, tab: 'profile' })}>
                    <Pencil /> <span className="hidden sm:inline">Edit</span>
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setEditing({ id: u.id, tab: 'password' })}>
                    <KeyRound /> <span className="hidden sm:inline">Reset password</span>
                  </Button>
                  <RemoveButton user={u} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {editUser && editing && (
        <EditDialog
          key={editUser.id}
          user={editUser}
          self={editUser.id === currentId}
          tab={editing.tab}
          onTabChange={(tab) => setEditing({ id: editUser.id, tab })}
          onClose={closeEditor}
        />
      )}
      <AddDialog open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}

function RoleBadge({ role }: { role: string }) {
  if (role !== 'owner') return null;
  return <Badge variant="secondary"><ShieldCheck className="size-3" /> Owner</Badge>;
}

function RemoveButton({ user }: { user: User }) {
  const router = useRouter();
  const { run } = useAction();
  return (
    <ConfirmDialog
      title={`Remove ${user.name}?`}
      description="They will be signed out and can no longer access the admin panel. You can add them again later."
      confirmLabel="Remove"
      onConfirm={() => run(() => deleteAdminUser(user.id), `${user.name} removed`, () => router.refresh())}
      trigger={(o) => <Button size="icon-sm" variant="ghost" onClick={o} aria-label={`Remove ${user.name}`}><Trash2 /></Button>}
    />
  );
}

function PasswordInput({ id, value, onChange, autoComplete, placeholder }: { id: string; value: string; onChange: (v: string) => void; autoComplete: string; placeholder?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input id={id} type={show ? 'text' : 'password'} autoComplete={autoComplete} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className="pr-9" />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
        aria-label={show ? 'Hide password' : 'Show password'}
      >
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

function PasswordHint({ next, confirm }: { next: string; confirm: string }) {
  const long = next.length >= 10;
  const match = confirm.length > 0 && next === confirm;
  return (
    <ul className="space-y-0.5 text-xs">
      <li className={long ? 'text-emerald-600' : 'text-muted-foreground'}>{long ? '✓' : '•'} At least 10 characters</li>
      <li className={match ? 'text-emerald-600' : 'text-muted-foreground'}>{match ? '✓' : '•'} Both new passwords match</li>
    </ul>
  );
}

function EditDialog({ user, self, tab, onTabChange, onClose }: { user: User; self: boolean; tab: Tab; onTabChange: (t: Tab) => void; onClose: () => void }) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [profile, setProfile] = useState({ name: user.name, email: user.email, avatar: user.avatar });
  const [pw, setPw] = useState({ current: '', next: '', confirm: '' });
  const [picking, setPicking] = useState(false);
  const pwReady = pw.next.length >= 10 && pw.next === pw.confirm && (!self || pw.current.length > 0);

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{self ? 'Your account' : `Edit ${user.name}`}</DialogTitle>
          <DialogDescription>{lastSeen(user)} · Admin since {new Date(user.createdAt).toLocaleDateString()}</DialogDescription>
        </DialogHeader>
        <Tabs value={tab} onValueChange={(v) => onTabChange(v as Tab)}>
          <TabsList className="w-full">
            <TabsTrigger value="profile"><UserPen /> Profile</TabsTrigger>
            <TabsTrigger value="password"><KeyRound /> Password</TabsTrigger>
          </TabsList>

          <TabsContent value="profile">
            <form
              className="space-y-4 pt-3"
              onSubmit={(e) => {
                e.preventDefault();
                run(() => updateAdminUser(user.id, profile), 'Profile updated', (r) => {
                  if (r.ok) {
                    router.refresh();
                    onClose();
                  }
                });
              }}
            >
              <div className="flex items-center gap-4 rounded-lg border bg-muted/30 p-3">
                <AdminAvatar name={profile.name || user.name} url={profile.avatar?.media?.url} className="size-16 text-xl" />
                <div className="space-y-1.5">
                  <p className="text-sm font-medium">Profile photo</p>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" variant="outline" onClick={() => setPicking(true)}>
                      <Camera /> {profile.avatar ? 'Change photo' : 'Upload photo'}
                    </Button>
                    {profile.avatar && (
                      <Button type="button" size="sm" variant="ghost" onClick={() => setProfile({ ...profile, avatar: null })}>Remove</Button>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">A square photo of a face works best.</p>
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ed-name">Full name</Label>
                <Input id="ed-name" value={profile.name} onChange={(e) => setProfile({ ...profile, name: e.target.value })} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ed-email">Email</Label>
                <Input id="ed-email" type="email" value={profile.email} onChange={(e) => setProfile({ ...profile, email: e.target.value })} required />
                <p className="text-xs text-muted-foreground">{self ? 'You' : 'They'} sign in with this email.</p>
              </div>
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
                <Button type="submit" disabled={pending}>{pending && <Loader2 className="animate-spin" />} Save profile</Button>
              </DialogFooter>
            </form>
            <MediaPicker
              open={picking}
              onOpenChange={setPicking}
              accept="image"
              initialAlt={profile.name}
              onSelect={([ref]) => setProfile({ ...profile, avatar: ref ? { ...ref, alt: ref.alt || profile.name } : null })}
            />
          </TabsContent>

          <TabsContent value="password">
            <form
              className="space-y-4 pt-3"
              onSubmit={(e) => {
                e.preventDefault();
                run(() => setAdminPassword(user.id, { current: pw.current, next: pw.next }), self ? 'Password changed. Other devices are signed out' : `New password set for ${user.name}`, (r) => {
                  if (r.ok) onClose();
                });
              }}
            >
              {!self && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  This replaces {user.name}&rsquo;s current password and signs them out. Share the new one with them privately.
                </p>
              )}
              {self && (
                <div className="space-y-1.5">
                  <Label htmlFor="pw-cur">Current password</Label>
                  <PasswordInput id="pw-cur" autoComplete="current-password" value={pw.current} onChange={(v) => setPw({ ...pw, current: v })} />
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="pw-new">New password</Label>
                <PasswordInput id="pw-new" autoComplete="new-password" value={pw.next} onChange={(v) => setPw({ ...pw, next: v })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="pw-confirm">Confirm new password</Label>
                <PasswordInput id="pw-confirm" autoComplete="new-password" value={pw.confirm} onChange={(v) => setPw({ ...pw, confirm: v })} />
              </div>
              <PasswordHint next={pw.next} confirm={pw.confirm} />
              <DialogFooter>
                <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
                <Button type="submit" disabled={pending || !pwReady}>{pending && <Loader2 className="animate-spin" />} {self ? 'Update password' : 'Set new password'}</Button>
              </DialogFooter>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

function AddDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { pending, run } = useAction();
  const [form, setForm] = useState({ name: '', email: '', password: '' });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add an admin</DialogTitle>
          <DialogDescription>They can sign in right away with this email and temporary password, then change it from their profile.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            run(() => createAdminUser(form), `${form.name} added`, (r) => {
              if (r.ok) {
                setForm({ name: '', email: '', password: '' });
                router.refresh();
                onClose();
              }
            });
          }}
        >
          <div className="space-y-1.5"><Label htmlFor="u-name">Full name</Label><Input id="u-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
          <div className="space-y-1.5"><Label htmlFor="u-email">Email</Label><Input id="u-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></div>
          <div className="space-y-1.5">
            <Label htmlFor="u-pass">Temporary password</Label>
            <PasswordInput id="u-pass" autoComplete="new-password" value={form.password} onChange={(v) => setForm({ ...form, password: v })} placeholder="At least 10 characters" />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={pending || form.password.length < 10}>{pending && <Loader2 className="animate-spin" />} Add admin</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
