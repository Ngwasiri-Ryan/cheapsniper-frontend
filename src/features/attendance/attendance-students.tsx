'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SearchInput } from '@/components/filters';
import { Icons } from '@/components/icons';
import { KpiRow } from '@/components/kpi';
import { ListTable, useCursor, type Columns } from '@/components/list-table';
import { Page } from '@/components/page';
import { useAuth } from '@/features/auth/auth-provider';
import type { Page as ApiPage, StudentAttendance } from '@/lib/api-types';
import { useApi } from '@/lib/queries';
import { attendanceKpis, ProgrammeFilter, useAttendance } from './shared';

/** Each student's attendance over every exam, by name: never ranked (BR-27). */
export function AttendanceStudents() {
  const { t } = useTranslation();
  const { roles } = useAuth();
  const opens = roles.includes('OFFICER') || roles.includes('ADMIN');
  const { programme, setProgramme, figures } = useAttendance();
  const [query, setQuery] = useState('');
  const cursor = useCursor();
  const params = new URLSearchParams({ limit: String(cursor.size) });
  if (query) params.set('q', query);
  if (programme) params.set('programme', programme);
  if (cursor.cursor) params.set('cursor', cursor.cursor);
  const students = useApi<ApiPage<StudentAttendance>>(
    `/attendance/students?${params}`,
    true,
    30000
  );
  const show = (set: () => void) => {
    set();
    cursor.reset();
  };
  const count = (
    id: 'expected' | 'present' | 'absent' | 'left_early' | 'late',
    header: string
  ): Columns<StudentAttendance>[number] => ({
    id,
    header,
    cell: ({ row }) => <span className='tabular-nums'>{row.original[id]}</span>
  });

  const columns: Columns<StudentAttendance> = [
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
      id: 'programme',
      header: t('students.programmeColumn'),
      cell: ({ row }) => row.original.programme ?? '—'
    },
    count('expected', t('attendanceArea.kpi.expected')),
    count('present', t('students.attendance.PRESENT')),
    count('absent', t('students.attendance.ABSENT')),
    count('left_early', t('students.attendance.LEFT_EARLY')),
    count('late', t('students.kpi.late'))
  ];

  return (
    <Page
      roles={['OFFICER', 'INVIGILATOR']}
      icon={Icons.teams}
      title={t('attendanceArea.byStudent')}
      description={t('attendanceArea.byStudentDescription')}
    >
      <div className='mb-4'>
        <KpiRow items={attendanceKpis(figures.data, t)} />
      </div>
      <ListTable
        numbered
        columns={columns}
        rows={students.data?.items}
        loading={students.loading}
        error={students.error}
        onRetry={students.reload}
        cursor={cursor}
        nextCursor={students.data?.next_cursor}
        emptyText={t(query || programme ? 'empty.search' : 'attendanceArea.none')}
        toolbar={
          <>
            <SearchInput
              label={t('students.search')}
              value={query}
              onChange={(value) => show(() => setQuery(value))}
            />
            <ProgrammeFilter
              value={programme}
              onChange={(value) => show(() => setProgramme(value))}
              programmes={figures.data?.programmes}
            />
          </>
        }
      />
    </Page>
  );
}
