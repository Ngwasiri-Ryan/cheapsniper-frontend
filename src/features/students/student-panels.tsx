'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icons } from '@/components/icons';
import { ListTable, type Columns } from '@/components/list-table';
import { StatusDot } from '@/components/status-dot';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AlertView, type Opened } from '@/features/alerts/alert-dialog';
import { SEVERITY_TONE, STATUS_TONE, useAlertTitle } from '@/features/alerts/shared';
import { CASE_TONE } from '@/features/cases/shared';
import type { Alert, AlertPage, Incident, StudentRecord } from '@/lib/api-types';
import type { AttendanceRecord, OneStudentFigures } from '@/lib/api-types';
import { when } from '@/lib/dates';
import { useApi } from '@/lib/queries';
import { cn } from '@/lib/utils';
import { CONSENT_TONE } from './tones';

const ANGLES = ['FRONT', 'LEFT', 'RIGHT'] as const;
const ATTENDANCE_TONE = { ABSENT: 'bad', PRESENT: 'good', LEFT_EARLY: 'wait' } as const;

/** Who the student is, and what is still missing before faces can be checked. */
export function OverviewPanel({ record }: { record: StudentRecord }) {
  const { t } = useTranslation();
  const accepted = record.photos.filter((p) => p.status === 'ACCEPTED');
  const facts: [string, React.ReactNode][] = [
    [t('students.matricule'), record.matricule],
    [t('students.fullName'), record.full_name],
    [t('students.programmeColumn'), record.programme ?? '—'],
    [
      t('students.consent'),
      <StatusDot key='consent' tone={CONSENT_TONE[record.consent_status]}>
        {t(`students.status.${record.consent_status}`)}
      </StatusDot>
    ],
    [t('students.photosAdded'), `${record.photos.length}/3`],
    [t('students.ready'), t(accepted.length === 3 ? 'students.readyYes' : 'students.readyNo')]
  ];
  const checks = [
    { label: t('students.signed'), done: record.consent_status === 'GRANTED' },
    ...ANGLES.map((angle) => ({
      label: t('students.headshot', { angle: t(`photos.angle.${angle}`) }),
      done: accepted.some((p) => p.angle === angle)
    }))
  ];
  const done = checks.filter((check) => check.done).length;

  return (
    <div className='grid items-start gap-4 lg:grid-cols-2'>
      <Card role='group' aria-label={t('students.details')}>
        <CardHeader>
          <CardTitle>{t('students.details')}</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className='grid gap-4 text-sm sm:grid-cols-2'>
            {facts.map(([name, value]) => (
              <div key={name} className='flex flex-col gap-0.5'>
                <dt className='text-muted-foreground text-xs font-medium uppercase'>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
      <Card role='group' aria-label={t('students.readiness')}>
        <CardHeader>
          <CardTitle>{t('students.readiness')}</CardTitle>
        </CardHeader>
        <CardContent className='flex flex-col gap-3 text-sm'>
          <div className='flex justify-between font-medium'>
            <span>{t('students.stepsDone', { done, total: checks.length })}</span>
            <span className='tabular-nums'>{(done / checks.length) * 100}%</span>
          </div>
          <span aria-hidden className='bg-brand/10 h-2 overflow-hidden rounded-full'>
            <span
              className='bg-brand block h-full rounded-full'
              style={{ width: `${(done / checks.length) * 100}%` }}
            />
          </span>
          <ul className='grid gap-2 sm:grid-cols-2'>
            {checks.map((check) => {
              const Icon = check.done ? Icons.circleCheck : Icons.circle;
              return (
                <li key={check.label} className='flex items-center gap-2'>
                  <Icon
                    aria-hidden
                    className={cn(
                      'size-4 shrink-0',
                      check.done ? 'text-(--series-6)' : 'text-muted-foreground'
                    )}
                  />
                  {check.label}
                  <span className='sr-only'>
                    {t(check.done ? 'students.done' : 'students.missing')}
                  </span>
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

export function AttendancePanel({ figures }: { figures: OneStudentFigures }) {
  const { t } = useTranslation();
  const columns: Columns<AttendanceRecord> = [
    {
      id: 'course',
      header: t('exams.course'),
      cell: ({ row: { original: one } }) => (
        <Link href={`/dashboard/exams/${one.exam_id}`} className='font-medium hover:underline'>
          {one.course_code} {one.course_name}
        </Link>
      )
    },
    { id: 'starts', header: t('exams.startsAt'), cell: ({ row }) => when(row.original.starts_at) },
    {
      id: 'room',
      header: t('rooms.name'),
      cell: ({ row }) => `${row.original.building} ${row.original.room}`
    },
    {
      id: 'status',
      header: t('students.attendanceStatus'),
      cell: ({ row: { original: one } }) => (
        <StatusDot tone={ATTENDANCE_TONE[one.status]}>
          {t(`students.attendance.${one.status}`)}
          {one.arrived_late ? ` · ${t('students.attendance.late')}` : ''}
        </StatusDot>
      )
    },
    {
      id: 'method',
      header: t('students.method'),
      cell: ({ row }) => (row.original.method ? t(`students.methods.${row.original.method}`) : '—')
    },
    {
      id: 'arrived',
      header: t('students.arrived'),
      cell: ({ row }) => (row.original.first_seen_at ? when(row.original.first_seen_at) : '—')
    }
  ];

  return (
    <ListTable
      columns={columns}
      rows={figures.records ?? []}
      loading={false}
      error={null}
      onRetry={() => {}}
      emptyText={t('students.noAttendance')}
      numbered
      fit
    />
  );
}

export function AlertsPanel({ studentId }: { studentId: string }) {
  const { t } = useTranslation();
  const title = useAlertTitle();
  const [opened, setOpened] = useState<Opened | null>(null);
  const alerts = useApi<AlertPage>(`/alerts?student_id=${studentId}&sort=-last_event_at&limit=200`);

  const columns: Columns<Alert> = [
    {
      id: 'what',
      header: t('students.observation'),
      cell: ({ row: { original: one } }) => (
        <button
          type='button'
          className='font-medium hover:underline'
          onClick={() => setOpened({ id: one.id })}
        >
          {title(one)}
        </button>
      )
    },
    {
      id: 'severity',
      header: t('alerts.severityLabel'),
      cell: ({ row }) => (
        <StatusDot tone={SEVERITY_TONE[row.original.severity]}>
          {t(`alerts.severity.${row.original.severity}`)}
        </StatusDot>
      )
    },
    {
      id: 'where',
      header: t('alerts.where'),
      cell: ({ row }) => `${row.original.course_code} · ${row.original.room}`
    },
    {
      id: 'status',
      header: t('alerts.statusLabel'),
      cell: ({ row }) => (
        <StatusDot tone={STATUS_TONE[row.original.status]}>
          {t(`alerts.status.${row.original.status}`)}
        </StatusDot>
      )
    },
    {
      id: 'last',
      header: t('alerts.lastSeen'),
      cell: ({ row }) => when(row.original.last_event_at)
    }
  ];

  return (
    <>
      <ListTable
        columns={columns}
        rows={alerts.data?.items}
        loading={alerts.loading}
        error={alerts.error}
        onRetry={alerts.reload}
        emptyText={t('students.noAlerts')}
        numbered
        fit
      />
      <AlertView opened={opened} onClose={() => setOpened(null)} />
    </>
  );
}

export function CasesPanel({ studentId }: { studentId: string }) {
  const { t } = useTranslation();
  const cases = useApi<{ items: Incident[] }>(`/incidents?student_id=${studentId}&limit=200`);

  const columns: Columns<Incident> = [
    {
      id: 'reference',
      header: t('cases.reference'),
      cell: ({ row: { original: one } }) => (
        <Link href={`/dashboard/cases/${one.id}`} className='font-medium hover:underline'>
          {one.reference}
        </Link>
      )
    },
    {
      id: 'exam',
      header: t('cases.exam'),
      cell: ({ row }) => `${row.original.course_code} · ${row.original.room}`
    },
    {
      id: 'status',
      header: t('cases.status'),
      cell: ({ row }) => (
        <StatusDot tone={CASE_TONE[row.original.status]}>
          {t(`cases.states.${row.original.status}`)}
        </StatusDot>
      )
    },
    {
      id: 'outcome',
      header: t('cases.outcome'),
      cell: ({ row }) => (row.original.outcome ? t(`cases.outcomes.${row.original.outcome}`) : '—')
    },
    { id: 'opened', header: t('cases.opened'), cell: ({ row }) => when(row.original.opened_at) }
  ];

  return (
    <ListTable
      columns={columns}
      rows={cases.data?.items}
      loading={cases.loading}
      error={cases.error}
      onRetry={cases.reload}
      emptyText={t('students.noCases')}
      numbered
      fit
    />
  );
}
