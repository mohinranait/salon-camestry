'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { BookOpen, ChevronDown, ExternalLink, Gauge, KeyRound, Loader2, LogOut, Settings, ShieldCheck, UserPen, UserCog } from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { AdminAvatar } from '@/components/admin/admin-avatar';
import { logout } from '@/app/admin/actions';

type Props = { user: { name: string; email: string; role: string; avatarUrl: string | null } };

export function UserMenu({ user }: Props) {
  const router = useRouter();
  const [signingOut, startSignOut] = useTransition();
  const go = (href: string) => router.push(href);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className="flex items-center gap-2 rounded-full py-1 pr-2 pl-1 outline-none transition hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring/50 data-popup-open:bg-muted"
        aria-label="Account menu"
      >
        <AdminAvatar name={user.name} url={user.avatarUrl} className="size-8 text-xs" />
        <span className="hidden max-w-40 truncate text-sm font-medium sm:block">{user.name}</span>
        <ChevronDown className="size-4 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={8} className="w-64">
        <div className="flex items-center gap-3 px-2 py-2.5">
          <AdminAvatar name={user.name} url={user.avatarUrl} className="size-10 text-sm" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{user.name}</p>
            <p className="truncate text-xs text-muted-foreground">{user.email}</p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-[#a8853f]">
              <ShieldCheck className="size-3" /> {user.role === 'owner' ? 'Owner' : 'Admin'}
            </p>
          </div>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Account</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => go('/admin/users?edit=profile')}><UserPen /> Edit profile & photo</DropdownMenuItem>
          <DropdownMenuItem onClick={() => go('/admin/users?edit=password')}><KeyRound /> Change password</DropdownMenuItem>
          <DropdownMenuItem onClick={() => go('/admin/users')}><UserCog /> Manage admins</DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Shortcuts</DropdownMenuLabel>
          <DropdownMenuItem onClick={() => go('/admin')}><Gauge /> Dashboard</DropdownMenuItem>
          <DropdownMenuItem onClick={() => go('/admin/settings')}><Settings /> Site settings</DropdownMenuItem>
          <DropdownMenuItem onClick={() => go('/admin/guide')}><BookOpen /> How-to guide</DropdownMenuItem>
          <DropdownMenuItem onClick={() => window.open('/', '_blank', 'noopener')}><ExternalLink /> View website</DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" disabled={signingOut} onClick={() => startSignOut(() => logout())}>
          {signingOut ? <Loader2 className="animate-spin" /> : <LogOut />} Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
