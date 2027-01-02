'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Icons } from '@/components/icons';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/features/auth/auth-provider';
import type { Waiting, WaitingKind } from '@/lib/api-types';
import { useApi } from '@/lib/queries';

/** What is waiting for the signed-in person. Used by the bell and the Overview header. */
export const useWaiting = () => useApi<Waiting>('/waiting', true, 30000);

/** The screen where each kind of waiting work is done. */
export function useWaitingLink() {
  const { roles } = useAuth();
  const links: Record<WaitingKind, string> = {
    alerts_open: '/dashboard/alerts',
    second_looks: '/dashboard/alerts?view=second',
    appeals: '/dashboard/cases/appeals',
    cases_to_decide: '/dashboard/cases',
    // Only an administrator may open the rooms; an officer sees camera status in the analytics.
    cameras_offline: roles.includes('ADMIN') ? '/dashboard/rooms' : '/dashboard/analytics/exam-day',
    role_approvals: '/dashboard/users/approvals'
  };
  return (kind: WaitingKind) => links[kind];
}

/** The bell. Its number is work not yet done, so it clears itself when the work is. */
export function Notifications() {
  const { t } = useTranslation();
  const link = useWaitingLink();
  const waiting = useWaiting().data;
  const total = waiting?.total ?? 0;
  const items = waiting?.items.filter((item) => item.count > 0) ?? [];
  const label = t('shell.waiting', { count: total });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant='ghost'
            size='icon'
            className='text-muted-foreground hover:text-foreground relative'
            aria-label={label}
            title={label}
          />
        }
      >
        <Icons.notification />
        {total > 0 && (
          <span
            aria-hidden
            className='bg-destructive absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[0.625rem] leading-none font-semibold text-white tabular-nums'
          >
            {total > 99 ? '99+' : total}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='min-w-64'>
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t('shell.notifications')}</DropdownMenuLabel>
          {items.length === 0 && (
            <p className='text-muted-foreground px-2 py-1.5 text-sm'>{t('shell.nothingWaiting')}</p>
          )}
          {items.map((item) => (
            <DropdownMenuItem
              key={item.kind}
              render={
                <Link
                  href={link(item.kind)}
                  aria-label={`${t(`shell.kinds.${item.kind}`)}: ${item.count}`}
                />
              }
            >
              <span className='flex-1'>{t(`shell.kinds.${item.kind}`)}</span>
              <span className='font-semibold tabular-nums'>{item.count}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
