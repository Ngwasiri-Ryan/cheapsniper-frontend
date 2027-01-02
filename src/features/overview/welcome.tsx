'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useWaiting } from '@/components/layout/notifications';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { useAuth } from '@/features/auth/auth-provider';
import type { HomeFigures } from '@/lib/api-types';
import { when } from '@/lib/dates';

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join('');

// Enough to tell one's own browser from somebody else's. The order matters: most of them
// also claim to be the ones listed after them.
const BROWSERS = [
  ['Edg/', 'Edge'],
  ['Firefox/', 'Firefox'],
  ['Chrome/', 'Chrome'],
  ['Safari/', 'Safari']
] as const;
export const browserName = (agent: string | null) =>
  BROWSERS.find(([mark]) => agent?.includes(mark))?.[1] ?? '—';

/** Who is signed in, and what the day holds (ui-upgrade.md 1.14). */
export function Welcome({ data }: { data: HomeFigures | undefined }) {
  const { t, i18n } = useTranslation();
  const { me, roles } = useAuth();
  const [now] = useState(() => new Date());
  const waiting = useWaiting().data?.total;
  const name = me?.user.full_name ?? '';
  const hour = now.getHours();
  const greeting = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';

  const facts: [string, React.ReactNode][] = [
    [
      t('home.lastSignIn'),
      data ? (data.last_sign_in ? when(data.last_sign_in) : t('home.first')) : '—'
    ],
    [t('home.waiting'), waiting === undefined ? '—' : waiting || t('home.nothing')],
    [t('home.device'), data ? `${browserName(data.user_agent)} · ${data.ip ?? '—'}` : '—'],
    [
      t('home.today'),
      <>
        {now.toLocaleDateString(i18n.language, {
          weekday: 'long',
          day: 'numeric',
          month: 'long'
        })}
        <span className='text-muted-foreground block text-[0.8125rem] font-normal'>
          {data?.next_exam
            ? t('home.nextExam', {
                course: data.next_exam.course_code,
                when: when(data.next_exam.starts_at)
              })
            : data && data.exams !== null
              ? t('home.noExam')
              : ''}
        </span>
      </>
    ]
  ];

  return (
    <Card role='group' aria-label={t(`home.${greeting}`, { name })}>
      <CardContent className='flex flex-col gap-4'>
        <div className='flex flex-wrap items-center gap-4'>
          <Avatar className='size-14'>
            <AvatarFallback className='bg-brand/10 text-brand text-lg font-semibold'>
              {initials(name)}
            </AvatarFallback>
          </Avatar>
          <div className='flex min-w-0 flex-1 flex-col gap-1'>
            <h2 className='text-xl font-semibold'>{t(`home.${greeting}`, { name })}</h2>
            <p className='text-muted-foreground flex flex-wrap items-center gap-2 text-sm'>
              {roles.map((role) => (
                <Badge key={role} variant='outline'>
                  {t(`roles.${role}`)}
                </Badge>
              ))}
              {data?.institution}
            </p>
          </div>
          <Link href='/dashboard/account' className={buttonVariants({ variant: 'outline' })}>
            {t('home.profile')}
          </Link>
        </div>
        <dl className='border-border/60 grid gap-4 border-t pt-4 text-sm sm:grid-cols-2 lg:grid-cols-4'>
          {facts.map(([term, value]) => (
            <div key={term}>
              <dt className='text-muted-foreground text-[0.8125rem]'>{term}</dt>
              <dd className='font-medium'>{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
