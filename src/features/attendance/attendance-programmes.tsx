'use client';

import { useTranslation } from 'react-i18next';
import { Icons } from '@/components/icons';
import { KpiRow } from '@/components/kpi';
import { ListTable, type Columns } from '@/components/list-table';
import { Page } from '@/components/page';
import type { AttendanceFigures } from '@/lib/api-types';
import { attendanceKpis, useAttendance } from './shared';

type Group = AttendanceFigures['by_programme'][number];

/** Attendance of each programme, the largest first. */
export function AttendanceProgrammes() {
  const { t } = useTranslation();
  const { figures } = useAttendance();
  const count = (
    id: 'expected' | 'present' | 'absent' | 'left_early' | 'late',
    header: string
  ): Columns<Group>[number] => ({
    id,
    header,
    cell: ({ row }) => <span className='tabular-nums'>{row.original[id]}</span>
  });
  const columns: Columns<Group> = [
    {
      id: 'programme',
      header: t('students.programmeColumn'),
      cell: ({ row }) => (
        <span className='font-medium'>{row.original.programme ?? t('students.noProgramme')}</span>
      )
    },
    count('expected', t('attendanceArea.kpi.expected')),
    count('present', t('students.attendance.PRESENT')),
    count('absent', t('students.attendance.ABSENT')),
    count('left_early', t('students.attendance.LEFT_EARLY')),
    count('late', t('students.kpi.late')),
    {
      id: 'rate',
      header: t('attendanceArea.came'),
      // A percentage only with at least ten behind it (BR-27).
      cell: ({ row: { original: group } }) =>
        group.expected >= 10
          ? `${Math.round(((group.expected - group.absent) / group.expected) * 100)}%`
          : '—'
    }
  ];

  return (
    <Page
      roles={['ADMIN', 'OFFICER', 'INVIGILATOR']}
      icon={Icons.forms}
      title={t('attendanceArea.programmes')}
      description={t('attendanceArea.programmesDescription')}
    >
      <div className='mb-4'>
        <KpiRow items={attendanceKpis(figures.data, t)} />
      </div>
      <ListTable
        numbered
        columns={columns}
        rows={figures.data?.by_programme}
        loading={figures.loading}
        error={figures.error}
        onRetry={figures.reload}
        emptyText={t('attendanceArea.none')}
        fit
      />
    </Page>
  );
}
