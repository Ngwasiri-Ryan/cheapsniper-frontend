'use client';

import Link from 'next/link';
import { useTranslation } from 'react-i18next';
import { Icons } from '@/components/icons';
import { KpiRow, type KpiProps } from '@/components/kpi';
import { LoadError } from '@/components/load-error';
import { Page } from '@/components/page';
import { Skeleton } from '@/components/ui/skeleton';
import type { Planning } from '@/lib/api-types';
import { useApi } from '@/lib/queries';
import { useState } from 'react';
import { PeriodFilter } from '@/components/period-filter';
import { useAuth } from '@/features/auth/auth-provider';
import { drill, zone } from '@/lib/drill';
import { endOf, moments, startOf, usePeriod, type Period } from '@/lib/period';
import { ChartCard, Funnel, Heatmap, SplitBar } from './charts';

type Part = 'overview' | 'enrolment' | 'examDay';

const HEADINGS = {
  overview: ['analytics.overviewHeading', 'analytics.overviewDescription'],
  enrolment: ['analytics.enrolment', 'analytics.enrolmentDescription'],
  examDay: ['analytics.examDay', 'analytics.examDayDescription']
} as const;

/** SCR-19, the planning part: totals for getting ready for exams. Counts only (BR-27). */
export function AnalyticsScreen({ part }: { part: Part }) {
  const { t } = useTranslation();
  const range = usePeriod();
  const planning = useApi<Planning>(range.narrow('/analytics/planning'));
  const data = planning.data;
  const [title, description] = HEADINGS[part];

  return (
    <Page
      roles={['ADMIN', 'OFFICER']}
      icon={Icons.trendingUp}
      title={t(title)}
      description={t(description)}
      action={<PeriodFilter value={range} />}
    >
      {planning.error && <LoadError error={planning.error} onRetry={planning.reload} />}
      {planning.loading && <Skeleton className='h-64 w-full' />}
      {data && <Charts data={data} part={part} period={range.period} />}
    </Page>
  );
}

function Charts({ data, part, period }: { data: Planning; part: Part; period: Period }) {
  const { t } = useTranslation();
  // Only an administrator may open the cameras.
  const admin = useAuth().roles.includes('ADMIN');
  // Fixed for the life of the screen.
  const [now] = useState(() => Date.now());
  const studentList = (params: Parameters<typeof drill>[1], label: string) =>
    drill(
      '/dashboard/students',
      { ...moments(period, 'created_from', 'created_to'), ...params },
      label
    );
  const camera = (status: string) =>
    admin ? `/dashboard/rooms/cameras?status=${status}` : undefined;
  const { consent, readiness, cameras, slots } = data;
  const students = consent.granted + consent.none + consent.withdrawn;
  const cameraCount = Object.values(cameras).reduce((sum, value) => sum + value, 0);
  const upcoming = slots.reduce((sum, slot) => sum + slot.exams, 0);
  const card = (key: string, value: number, icon: KpiProps['icon']): KpiProps => ({
    label: t(`analytics.figures.${key}`),
    value,
    context: t(`analytics.figures.${key}Help`),
    icon
  });

  const kpis: Record<Part, KpiProps[]> = {
    overview: [
      card('registered', readiness.registered, Icons.teams),
      card('consented', readiness.consented, Icons.circleCheck),
      card('accepted', readiness.accepted, Icons.checks),
      card('upcoming', upcoming, Icons.calendar),
      card('online', cameras.online, Icons.workspace),
      card('offline', cameras.offline, Icons.warning)
    ],
    enrolment: [
      card('registered', readiness.registered, Icons.teams),
      card('consented', readiness.consented, Icons.circleCheck),
      card('photographed', readiness.photographed, Icons.user),
      card('accepted', readiness.accepted, Icons.checks),
      card('none', consent.none, Icons.clock),
      card('withdrawn', consent.withdrawn, Icons.circleX)
    ],
    examDay: [
      card('upcoming', upcoming, Icons.calendar),
      card('online', cameras.online, Icons.circleCheck),
      card('degraded', cameras.degraded, Icons.warning),
      card('offline', cameras.offline, Icons.circleX),
      card('unknown', cameras.unknown, Icons.clock),
      card('disabled', cameras.disabled, Icons.workspace)
    ]
  };

  const more = (href: string, label: string) => (
    <Link href={href} className='text-brand text-[0.8125rem] hover:underline'>
      {label}
    </Link>
  );
  const readinessCard = (
    <ChartCard
      title={t('analytics.readiness')}
      description={t('analytics.readinessHelp')}
      empty={!students && t('empty.students')}
    >
      <Funnel
        steps={(
          [
            ['registered', {}],
            ['consented', { consent: 'GRANTED' }],
            ['photographed', { photos: 'all' }],
            ['accepted', { photos: 'accepted' }]
          ] as const
        ).map(([step, params]) => ({
          name: t(`analytics.steps.${step}`),
          value: readiness[step],
          href: studentList(params, t(`analytics.steps.${step}`))
        }))}
      />
      {part === 'overview' && more('/dashboard/analytics/enrolment', t('analytics.seeEnrolment'))}
    </ChartCard>
  );
  const consentCard = (
    <ChartCard
      title={t('analytics.consent')}
      description={t('analytics.consentHelp')}
      empty={!students && t('empty.students')}
    >
      <SplitBar
        parts={[
          {
            name: t('students.status.GRANTED'),
            value: consent.granted,
            href: studentList({ consent: 'GRANTED' }, t('students.status.GRANTED')),
            color: 'bg-emerald-500'
          },
          {
            name: t('students.status.NONE'),
            value: consent.none,
            href: studentList({ consent: 'NONE' }, t('students.status.NONE')),
            color: 'bg-muted-foreground/40'
          },
          {
            name: t('students.status.WITHDRAWN'),
            value: consent.withdrawn,
            href: studentList({ consent: 'WITHDRAWN' }, t('students.status.WITHDRAWN')),
            color: 'bg-amber-500'
          }
        ]}
      />
    </ChartCard>
  );
  const slotsCard = (
    <ChartCard
      title={t('analytics.slots')}
      description={t('analytics.slotsHelp')}
      empty={!slots.length && t('overview.none')}
    >
      <Heatmap
        slots={slots}
        label={t('analytics.slots')}
        link={(weekday, hour, day) =>
          drill(
            '/dashboard/exams',
            {
              state: 'SCHEDULED',
              weekday,
              hour,
              zone: zone(),
              // Still to come, and inside the range if there is one.
              from: [new Date(now).toISOString(), period.from && startOf(period.from)]
                .filter(Boolean)
                .sort()
                .at(-1),
              to: period.to && endOf(period.to)
            },
            `${t('analytics.slots')}: ${day} ${String(hour).padStart(2, '0')}:00`
          )
        }
      />
      {part === 'overview' && more('/dashboard/analytics/exam-day', t('analytics.seeExamDay'))}
    </ChartCard>
  );
  const camerasCard = (
    <ChartCard
      title={t('analytics.cameras')}
      description={t('analytics.camerasHelp')}
      empty={!cameraCount && t('analytics.noCameras')}
    >
      <SplitBar
        parts={[
          {
            name: t('cameras.status.ONLINE'),
            value: cameras.online,
            href: camera('ONLINE'),
            color: 'bg-emerald-500'
          },
          {
            name: t('cameras.status.DEGRADED'),
            value: cameras.degraded,
            href: camera('DEGRADED'),
            color: 'bg-amber-500'
          },
          {
            name: t('cameras.status.OFFLINE'),
            value: cameras.offline,
            href: camera('OFFLINE'),
            color: 'bg-destructive'
          },
          {
            name: t('cameras.status.UNKNOWN'),
            value: cameras.unknown,
            href: camera('UNKNOWN'),
            color: 'bg-muted-foreground/40'
          },
          {
            name: t('cameras.disabled'),
            value: cameras.disabled,
            href: camera('disabled'),
            color: 'bg-foreground/70'
          }
        ]}
      />
    </ChartCard>
  );

  return (
    <div className='flex flex-col gap-4'>
      <KpiRow items={kpis[part]} />
      <div className='grid items-start gap-4 lg:grid-cols-2'>
        {part === 'overview' && (
          <>
            {readinessCard}
            {slotsCard}
          </>
        )}
        {part === 'enrolment' && (
          <>
            {readinessCard}
            {consentCard}
          </>
        )}
        {part === 'examDay' && (
          <>
            {slotsCard}
            {camerasCard}
          </>
        )}
      </div>
    </div>
  );
}
