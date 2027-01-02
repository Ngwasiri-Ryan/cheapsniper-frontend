'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icons } from '@/components/icons';
import { ListTable, type Columns } from '@/components/list-table';
import { Donut, Graph, type Series } from '@/components/charts';
import { KpiRow, type KpiProps } from '@/components/kpi';
import { LoadError } from '@/components/load-error';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Page } from '@/components/page';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useAuth } from '@/features/auth/auth-provider';
import type { ExamSummary, HomeFigures, Page as ApiPage } from '@/lib/api-types';
import { useExamActions } from '@/features/exams/use-exam-actions';
import { when } from '@/lib/dates';
import { useApi } from '@/lib/queries';
import { drill } from '@/lib/drill';
import { WeeklyCharts } from './weekly-charts';
import { Welcome } from './welcome';

/** The most the API gives at once. Past it a figure is shown as "200+". */
const LIMIT = 200;

/** Drafts are easy to forget, and only an officer can schedule them. */
function Drafts() {
  const { t } = useTranslation();
  const drafts = useApi<ApiPage<ExamSummary>>(`/exams?state=DRAFT&limit=${LIMIT}`);
  const count = drafts.data?.items.length;
  if (!count) return null;
  return (
    <Alert>
      <Icons.info />
      <AlertTitle>{t('overview.drafts', { count })}</AlertTitle>
      <AlertDescription>
        <p>
          {t('overview.draftsHelp')}{' '}
          <Link href='/dashboard/exams?state=DRAFT'>{t('overview.showDrafts')}</Link>
        </p>
      </AlertDescription>
    </Alert>
  );
}

function Exams() {
  const { t } = useTranslation();
  // Fixed for the life of the screen, or every render would ask again.
  const [now] = useState(() => Date.now());
  const exams = useApi<ApiPage<ExamSummary>>(
    `/exams?state=SCHEDULED&sort=starts_at&limit=${LIMIT}&from=${encodeURIComponent(new Date(now).toISOString())}`
  );
  const items = exams.data?.items;

  const actions = useExamActions();
  const columns: Columns<ExamSummary> = [
    {
      id: 'course',
      header: t('exams.course'),
      cell: ({ row: { original: exam } }) => (
        <Link href={`/dashboard/exams/${exam.id}`} className='font-medium hover:underline'>
          {exam.course_code} {exam.course_name}
        </Link>
      )
    },
    { id: 'starts', header: t('exams.startsAt'), cell: ({ row }) => when(row.original.starts_at) },
    { id: 'rooms', header: t('exams.rooms'), cell: ({ row }) => row.original.room_count },
    { id: 'students', header: t('exams.students'), cell: ({ row }) => row.original.student_count },
    ...actions.columns
  ];

  return (
    <>
      {items && (
        <WeeklyCharts exams={items} now={now} truncated={Boolean(exams.data?.next_cursor)} />
      )}
      <section className='flex flex-col gap-3'>
        <div className='flex items-baseline justify-between gap-3'>
          <h2 className='text-base font-medium'>{t('overview.upcoming')}</h2>
          <Link href='/dashboard/exams' className='text-brand text-sm hover:underline'>
            {t('overview.all')}
          </Link>
        </div>
        <ListTable
          columns={columns}
          rows={items}
          pageSize={5}
          loading={exams.loading}
          error={exams.error}
          onRetry={exams.reload}
          emptyText={t('overview.none')}
          fit
        />
      </section>
      {actions.sheets}
    </>
  );
}

/** The figures of each area a person may open. One that is not theirs is not sent, or drawn. */
function Tiles({ data }: { data: HomeFigures }) {
  const { t } = useTranslation();
  const { roles } = useAuth();
  const admin = roles.includes('ADMIN');
  const sum = (key: 'seats' | 'cameras' | 'online' | 'rooms') =>
    data.buildings?.reduce((total, one) => total + one[key], 0) ?? 0;
  const tiles: (KpiProps | false)[] = [
    data.students !== null && {
      label: t('home.students'),
      value: data.students,
      context: t('home.studentsHelp'),
      icon: Icons.teams,
      href: '/dashboard/students/overview'
    },
    data.exams !== null && {
      label: t('home.exams'),
      value: data.exams,
      context: t('home.examsHelp'),
      icon: Icons.forms,
      href: '/dashboard/exams/overview'
    },
    data.open_alerts !== null && {
      label: t('overview.openAlerts'),
      value: data.open_alerts,
      context: t('overview.openAlertsContext'),
      icon: Icons.notification,
      href: '/dashboard/alerts'
    },
    data.open_cases !== null && {
      label: t('overview.openCases'),
      value: data.open_cases,
      context: t('overview.openCasesContext'),
      icon: Icons.post,
      href: '/dashboard/cases'
    },
    data.buildings !== null && {
      label: t('home.rooms'),
      value: sum('rooms'),
      context: t('home.roomsHelp', {
        seats: sum('seats'),
        online: sum('online'),
        cameras: sum('cameras')
      }),
      icon: Icons.workspace,
      href: admin ? '/dashboard/rooms/overview' : undefined
    },
    data.staff !== null && {
      label: t('home.staff'),
      value: data.staff,
      context: t('home.staffHelp'),
      icon: Icons.profile,
      href: '/dashboard/users/overview'
    },
    // Only an administrator looks after cameras.
    admin &&
      data.buildings !== null && {
        label: t('home.cameras'),
        value: sum('cameras'),
        context: t('home.camerasHelp', { online: sum('online') }),
        icon: Icons.checks,
        href: '/dashboard/rooms/cameras'
      }
  ];
  const shown = tiles.filter((tile) => tile !== false);
  return shown.length ? <KpiRow items={shown} /> : null;
}

/** What needs a person today: open alerts, and an invigilator's own rooms. */
function Today({ data }: { data: HomeFigures }) {
  const { t } = useTranslation();
  const severity: Series[] = (['high', 'medium', 'low'] as const).map((key, index) => ({
    key,
    name: t(`alerts.severity.${key.toUpperCase()}`),
    color: `var(--series-${[8, 4, 1][index]})`
  }));
  if (!data.severities && !data.my_rooms) return null;
  const row = { name: t('home.openAlerts'), ...data.severities };
  return (
    <div className={`grid gap-4 ${data.severities && data.my_rooms ? 'lg:grid-cols-2' : ''}`}>
      {data.severities && (
        <Graph
          title={t('home.severity')}
          description={t('home.severityHelp')}
          series={severity}
          rows={[row]}
          empty={t('home.noAlerts')}
          href='/dashboard/alerts'
          hrefLabel={t('alerts.seeQueue')}
          link={(_, key) =>
            drill(
              '/dashboard/alerts',
              { status: ['NEW', 'ACKNOWLEDGED'], severity: key.toUpperCase() },
              `${t('home.openAlerts')} · ${t(`alerts.severity.${key.toUpperCase()}`)}`
            )
          }
        >
          <Donut series={severity} row={row} unit={t('home.openAlerts')} />
        </Graph>
      )}
      {data.my_rooms && (
        <Card role='group' aria-label={t('home.myRooms')}>
          <CardHeader>
            <CardTitle>{t('home.myRooms')}</CardTitle>
            <CardDescription>{t('home.myRoomsHelp')}</CardDescription>
          </CardHeader>
          <CardContent>
            {data.my_rooms.length ? (
              <ol className='flex flex-col gap-3'>
                {data.my_rooms.map((one) => (
                  <li
                    key={`${one.exam_id}-${one.room}`}
                    className='border-brand/40 flex flex-col border-l-2 pl-3 text-sm'
                  >
                    <span className='text-muted-foreground tabular-nums'>
                      {when(one.starts_at)} to {new Date(one.ends_at).toLocaleTimeString()}
                    </span>
                    <Link
                      href={`/dashboard/exams/${one.exam_id}`}
                      className='font-medium hover:underline'
                    >
                      {one.course_code} · {one.room}
                    </Link>
                  </li>
                ))}
              </ol>
            ) : (
              <p className='text-muted-foreground text-sm'>{t('home.noRooms')}</p>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Buildings({ buildings }: { buildings: NonNullable<HomeFigures['buildings']> }) {
  const { t } = useTranslation();
  if (!buildings.length) return null;
  return (
    <section className='flex flex-col gap-3'>
      <h2 className='text-base font-medium'>{t('home.buildings')}</h2>
      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3'>
        {buildings.map((one) => (
          <Card key={one.building} role='group' aria-label={one.building}>
            <CardHeader>
              <CardTitle>{one.building}</CardTitle>
              <CardDescription>
                {t('home.building', { rooms: one.rooms, seats: one.seats })}
              </CardDescription>
            </CardHeader>
            <CardContent className='text-muted-foreground text-sm'>
              {t('home.buildingCameras', { online: one.online, cameras: one.cameras })}
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}

export function OverviewScreen() {
  const { t } = useTranslation();
  const { roles } = useAuth();
  const has = (...wanted: string[]) => roles.some((role) => wanted.includes(role));
  const figures = useApi<HomeFigures>('/summary/home', true, 30000);
  const data = figures.data;
  return (
    <Page>
      <div className='flex flex-1 flex-col gap-6'>
        <h1 className='sr-only'>{t('overview.heading')}</h1>
        <Welcome data={data} />
        {figures.error && <LoadError error={figures.error} onRetry={figures.reload} />}
        {data && <Tiles data={data} />}
        {has('OFFICER') && <Drafts />}
        {data && <Today data={data} />}
        {has('ADMIN', 'OFFICER', 'INVIGILATOR') ? (
          <Exams />
        ) : has('REVIEWER') ? null : (
          <p className='text-muted-foreground text-sm'>{t('overview.nothing')}</p>
        )}
        {data?.buildings && <Buildings buildings={data.buildings} />}
      </div>
    </Page>
  );
}
