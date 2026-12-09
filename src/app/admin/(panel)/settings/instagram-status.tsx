'use client';

import { useCallback, useEffect, useState, useTransition } from 'react';
import { CircleAlert, CircleCheck, Loader2, PlugZap, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAction } from '@/components/admin/common';
import { cn } from '@/lib/utils';
import { checkInstagram, refreshInstagramNow } from '@/app/admin/actions';
import type { InstagramStatus as Status } from '@/lib/server/instagram';

/** Live connection check for the Instagram feed token, shown under the token field. */
export function InstagramStatus({ tokenKey }: { tokenKey: string }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [checking, startCheck] = useTransition();
  const { pending: refreshing, run } = useAction();

  const check = useCallback(() => startCheck(async () => setStatus(await checkInstagram())), []);
  // Re-check whenever a different token has been saved.
  useEffect(() => check(), [check, tokenKey]);

  const days = status?.expiresInDays;
  const tone = !status ? 'muted' : !status.connected ? 'bad' : days !== null && days !== undefined && days < 10 ? 'warn' : 'good';

  return (
    <div
      className={cn(
        'mt-4 flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center',
        tone === 'good' && 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-500/30 dark:bg-emerald-500/10',
        tone === 'warn' && 'border-amber-200 bg-amber-50/60 dark:border-amber-500/30 dark:bg-amber-500/10',
        tone === 'bad' && 'border-destructive/30 bg-destructive/5',
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-3">
        {checking && !status ? (
          <Loader2 className="mt-0.5 size-5 shrink-0 animate-spin text-muted-foreground" />
        ) : status?.connected ? (
          <CircleCheck className="mt-0.5 size-5 shrink-0 text-emerald-600" />
        ) : (
          <CircleAlert className={cn('mt-0.5 size-5 shrink-0', status?.error ? 'text-destructive' : 'text-muted-foreground')} />
        )}
        <div className="min-w-0 space-y-0.5 text-sm">
          {!status ? (
            <p className="font-medium">Checking the Instagram connection…</p>
          ) : status.connected ? (
            <>
              <p className="font-medium">Connected{status.username ? ` as @${status.username}` : ''}. The live feed is on.</p>
              <p className="text-muted-foreground">
                {status.refreshedAt ? `Token renewed ${new Date(status.refreshedAt).toLocaleDateString()} · ` : ''}
                {days !== null && days !== undefined ? `expires in ${days} day${days === 1 ? '' : 's'} unless renewed` : 'expiry unknown'}
                {' · renews automatically every few weeks'}
              </p>
            </>
          ) : status.error ? (
            <>
              <p className="font-medium text-destructive">Instagram rejected the token, so the feed shows fallback posts.</p>
              <p className="break-words text-muted-foreground">{status.error}. Generate a new token and paste it above.</p>
            </>
          ) : (
            <p className="text-muted-foreground">No token saved. The feed section shows the fallback posts you chose.</p>
          )}
        </div>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button type="button" size="sm" variant="outline" onClick={check} disabled={checking}>
          {checking ? <Loader2 className="animate-spin" /> : <PlugZap />} Test connection
        </Button>
        {status?.connected && (
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={refreshing}
            onClick={() => run(() => refreshInstagramNow(), 'Instagram token renewed for 60 days', (r) => r.ok && check())}
          >
            {refreshing ? <Loader2 className="animate-spin" /> : <RefreshCw />} Renew now
          </Button>
        )}
      </div>
    </div>
  );
}
