'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SearchInput } from '@/components/filters';
import { Icons } from '@/components/icons';
import { KpiRow } from '@/components/kpi';
import { ListTable, useCursor, type Columns } from '@/components/list-table';
import { Page } from '@/components/page';
import { StatusDot } from '@/components/status-dot';
import { StatusPills } from '@/components/status-pills';
import { useAuth } from '@/features/auth/auth-provider';
import type { AttendanceItem, Page as ApiPage } from '@/lib/api-types';
import { when } from '@/lib/dates';
import { useApi } from '@/lib/queries';
import { DrillBar } from '@/components/drill-bar';
import { drillPath, useDrill } from '@/lib/drill';
import { ATTENDANCE_TONE, attendanceKpis, ProgrammeFilter, useAttendance } from './shared';

type Status = '' | AttendanceItem['status'];

/** Who was expected in each room that has started, and what became of them. */
export function AttendanceRecords() {
  const { t } = useTranslation();
  const { roles } = useAuth();
  // Only an officer and an administrator may open a student's record.
  const opens = roles.includes('OFFICER') || roles.includes('ADMIN');
  const { programme, setProgramme, figures } = useAttendance();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<Status>('');
  const cursor = useCursor();
  const params = new URLSearchParams({ limit: String(cursor.size) });
  if (query) params.set('q', query);
  if (status) params.set('status', status);
  if (programme) params.set('programme', programme);
  if (cursor.cursor) params.set('cursor', cursor.cursor);
  const drill = useDrill();
  // A list opened from a graph shows what the graph counted, and no other filter.
  const records = useApi<ApiPage<AttendanceItem>>(
    drill.active ? drillPath('/attendance', drill.query, cursor) : `/attendance?${params}`,
    true,
    30000
  );
  const show = (set: () => void) => {
    set();
    cursor.reset();
  };
  const data = figures.data;

  const columns: Columns<AttendanceItem> = [
    {
      id: 'student',
      header: t('alerts.student'),
      cell: ({ row: { original: one } }) =>
        opens ? (
          <Link
            href={`/dashboard/students/${one.student_id}`}
            className='font-medium hover:underline'
          >
            {one.full_name}
          </Link>
        ) : (
          <span className='font-medium'>{one.full_name}</span>
        )
    },
    { id: 'matricule', header: t('students.matricule'), cell: ({ row }) => row.original.matricule },
    {
      id: 'course',
      header: t('exams.course'),
      cell: ({ row: { original: one } }) => (
        <Link href={`/dashboard/exams/${one.exam_id}`} className='hover:underline'>
          {one.course_code}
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
    }
  ];

  return (
    <Page
      roles={['OFFICER', 'INVIGILATOR']}
      icon={Icons.checks}
      title={t('attendanceArea.records')}
      description={t('attendanceArea.recordsDescription')}
    >
      <div className='mb-4 flex flex-col gap-4'>
        <KpiRow items={attendanceKpis(data, t)} />
        {!drill.active && (
          <StatusPills<Status>
            label={t('students.attendanceStatus')}
            value={status}
            onChange={(value) => show(() => setStatus(value))}
            options={[
              { value: '', label: t('common.all'), count: data?.expected },
              { value: 'PRESENT', label: t('students.attendance.PRESENT'), count: data?.present },
              { value: 'ABSENT', label: t('students.attendance.ABSENT'), count: data?.absent },
              {
                value: 'LEFT_EARLY',
                label: t('students.attendance.LEFT_EARLY'),
                count: data?.left_early
              }
            ]}
          />
        )}
      </div>
      {drill.active && (
        <div className='mb-4'>
          <DrillBar
            label={drill.label}
            onClear={() => {
              drill.clear();
              cursor.reset();
            }}
          />
        </div>
      )}
      <ListTable
        numbered
        columns={columns}
        rows={records.data?.items}
        loading={records.loading}
        error={records.error}
        onRetry={records.reload}
        cursor={cursor}
        nextCursor={records.data?.next_cursor}
        emptyText={t(query || status || programme ? 'empty.search' : 'attendanceArea.none')}
        toolbar={
          !drill.active && (
            <>
              <SearchInput
                label={t('students.search')}
                value={query}
                onChange={(value) => show(() => setQuery(value))}
              />
              <ProgrammeFilter
                value={programme}
                onChange={(value) => show(() => setProgramme(value))}
                programmes={data?.programmes}
              />
            </>
          )
        }
      />
    </Page>
  );
}
