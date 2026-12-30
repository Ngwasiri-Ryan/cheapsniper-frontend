'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icons } from '@/components/icons';
import { ListTable, type Columns } from '@/components/list-table';
import { Metric } from '@/components/metric';
import { Page } from '@/components/page';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useAuth } from '@/features/auth/auth-provider';
import type { ExamSummary, Page as ApiPage, Room } from '@/lib/api-types';
import { useExamActions } from '@/features/exams/use-exam-actions';
import { when } from '@/lib/dates';
import { useApi } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { WeeklyCharts } from './weekly-charts';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
/** The most the API gives at once. Past it a figure is shown as "200+". */
const LIMIT = 200;

function ActiveRooms() {
  const { t } = useTranslation();
  const rooms = useApi<{ items: Room[] }>('/classrooms?active=true');
  const items = rooms.data?.items;
  return (
    <Metric
      label={t('overview.rooms')}
      value={items ? String(items.length) : '—'}
      context={t('overview.roomsContext', {
        seats: items?.reduce((sum, room) => sum + room.capacity, 0) ?? '—',
        cameras: items?.reduce((sum, room) => sum + room.camera_count, 0) ?? '—'
      })}
      icon={Icons.workspace}
    />
  );
}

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

function Exams({ rooms }: { rooms: boolean }) {
  const { t } = useTranslation();
  // Fixed for the life of the screen, or every render would ask again.
  const [now] = useState(() => Date.now());
  const exams = useApi<ApiPage<ExamSummary>>(
    `/exams?state=SCHEDULED&sort=starts_at&limit=${LIMIT}&from=${encodeURIComponent(new Date(now).toISOString())}`
  );
  const end = now + WEEK_MS;
  const items = exams.data?.items;
  const week = items?.filter((exam) => Date.parse(exam.starts_at) < end);
  // More than one page, all of it inside the week: the true figure is higher.
  const more = exams.data?.next_cursor && week?.length === items?.length ? '+' : '';
  const figure = (value: number | undefined) => (value === undefined ? '—' : `${value}${more}`);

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
      <div className='grid gap-4 sm:grid-cols-2 lg:grid-cols-12'>
        <Metric
          hero
          label={t('overview.examsWeek')}
          value={figure(week?.length)}
          context={t('overview.examsWeekContext', { date: when(new Date(end).toISOString()) })}
          icon={Icons.calendar}
        />
        <Metric
          label={t('overview.places')}
          value={figure(week?.reduce((sum, exam) => sum + exam.student_count, 0))}
          context={t('overview.placesContext')}
          icon={Icons.teams}
        />
        {rooms && <ActiveRooms />}
      </div>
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

export function OverviewScreen() {
  const { t } = useTranslation();
  const { me, roles } = useAuth();
  const has = (...wanted: string[]) => roles.some((role) => wanted.includes(role));
  return (
    <Page
      title={t('overview.heading')}
      description={t('overview.welcome', { name: me?.user.full_name })}
    >
      <div className='flex flex-1 flex-col gap-6'>
        {has('OFFICER') && <Drafts />}
        {has('ADMIN', 'OFFICER', 'INVIGILATOR') ? (
          <Exams rooms={has('ADMIN', 'OFFICER')} />
        ) : (
          <p className='text-muted-foreground text-sm'>{t('overview.nothing')}</p>
        )}
      </div>
    </Page>
  );
}
