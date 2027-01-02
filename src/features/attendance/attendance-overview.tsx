'use client';

import { useTranslation } from 'react-i18next';
import { Donut, Graph, HeatGrid, StackedBars, type Series } from '@/components/charts';
import { Icons } from '@/components/icons';
import { KpiRow } from '@/components/kpi';
import { LoadError } from '@/components/load-error';
import { Page } from '@/components/page';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/auth-provider';
import type { AttendanceFigures } from '@/lib/api-types';
import { attendanceKpis, ProgrammeFilter, useAttendance } from './shared';
import { PeriodFilter } from '@/components/period-filter';
import { drill } from '@/lib/drill';
import { bucketDays, bucketName, usePeriod, type Period } from '@/lib/period';

export function AttendanceOverview() {
  const { t } = useTranslation();
  const range = usePeriod();
  const { programme, setProgramme, figures } = useAttendance(range.narrow);
  const data = figures.data;
  return (
    <Page
      roles={['ADMIN', 'OFFICER', 'INVIGILATOR']}
      icon={Icons.checks}
      title={t('attendanceArea.overviewHeading')}
      description={t('attendanceArea.overviewDescription')}
      action={
        <div className='flex flex-wrap items-center gap-2'>
          <PeriodFilter value={range} />
          <ProgrammeFilter
            value={programme}
            onChange={setProgramme}
            programmes={data?.programmes}
          />
        </div>
      }
    >
      {figures.error && <LoadError error={figures.error} onRetry={figures.reload} />}
      {figures.loading && <Skeleton className='h-64 w-full' />}
      {data && <Charts data={data} period={range.period} programme={programme} />}
    </Page>
  );
}

const METHODS = { face: 'FACE', staff: 'MANUAL', checkin: 'CHECK_IN' } as const;

function Charts({
  data,
  period,
  programme
}: {
  data: AttendanceFigures;
  period: Period;
  programme: string;
}) {
  const { t, i18n } = useTranslation();
  const { roles } = useAuth();
  // Records are for officers and invigilators; nobody else is offered the way to them.
  const records = roles.includes('OFFICER') || roles.includes('INVIGILATOR');
  const ranged = period.from || period.to ? 'ranged' : undefined;
  const day = (iso: string) => bucketName(iso, data.unit, i18n.language);
  const list = (params: Parameters<typeof drill>[1], label: string) =>
    drill('/dashboard/attendance/records', { programme, ...period, ...params }, label);
  const state = (key: string) => key.toUpperCase();
  const states: Series[] = [
    { key: 'present', name: t('students.attendance.PRESENT'), color: 'var(--series-6)' },
    { key: 'left_early', name: t('students.attendance.LEFT_EARLY'), color: 'var(--series-4)' },
    { key: 'absent', name: t('students.attendance.ABSENT'), color: 'var(--series-8)' }
  ];
  const methods: Series[] = [
    { key: 'face', name: t('students.methods.FACE'), color: 'var(--series-1)' },
    { key: 'staff', name: t('students.methods.MANUAL'), color: 'var(--series-2)' },
    { key: 'checkin', name: t('students.methods.CHECK_IN'), color: 'var(--series-3)' }
  ];
  const methodRow = {
    name: t('students.method'),
    face: data.by_face,
    staff: data.by_staff,
    checkin: data.by_check_in
  };
  const arrivals: Series = {
    key: 'count',
    name: t('attendanceArea.arrived'),
    color: 'var(--series-1)'
  };

  const weeks = data.per_week.map(({ week, present, absent, left_early }) => ({
    name: day(week),
    present,
    absent,
    left_early
  }));
  const programmes = data.by_programme.slice(0, 10).map((group) => ({
    name: group.programme ?? t('students.noProgramme'),
    present: group.present,
    absent: group.absent,
    left_early: group.left_early
  }));
  const minutes = data.arrivals.map(({ minute, count }) => ({
    name: minute >= 60 ? t('attendanceArea.overAnHour') : t('attendanceArea.minutes', { minute }),
    count
  }));
  const titles = [...new Set(data.programme_weeks.map((cell) => cell.title))].map((title) => ({
    key: title,
    label: title || t('students.noProgramme')
  }));
  const columns = [...new Set(data.programme_weeks.map((cell) => cell.day))]
    .sort()
    .map((week) => ({ key: week, label: day(week) }));

  return (
    <div className='flex flex-col gap-4'>
      <KpiRow items={attendanceKpis(data, t)} />
      <div className='grid gap-4 lg:grid-cols-2'>
        <Graph
          title={t('attendanceArea.perWeek', { context: data.unit })}
          description={t('attendanceArea.perWeekHelp', { context: ranged })}
          link={
            records
              ? (index, key) =>
                  list(
                    {
                      trend: true,
                      status: state(key),
                      ...bucketDays(data.per_week[index].week, data.unit, period)
                    },
                    `${weeks[index].name} · ${t(`students.attendance.${state(key)}`)}`
                  )
              : undefined
          }
          series={states}
          rows={weeks}
          empty={t('attendanceArea.none')}
          href={records ? '/dashboard/attendance/records' : undefined}
          hrefLabel={t('attendanceArea.seeRecords')}
        >
          <StackedBars series={states} rows={weeks} />
        </Graph>
        <Graph
          title={t('attendanceArea.byProgramme')}
          link={
            records
              ? (index, key) => {
                  const name = data.by_programme[index].programme;
                  // The list cannot be narrowed to students with no programme.
                  if (!name) return undefined;
                  return list(
                    { trend: true, programme: name, status: state(key) },
                    `${name} · ${t(`students.attendance.${state(key)}`)}`
                  );
                }
              : undefined
          }
          description={t('attendanceArea.byProgrammeHelp')}
          series={states}
          rows={programmes}
          empty={t('attendanceArea.none')}
          href='/dashboard/attendance/programmes'
          hrefLabel={t('attendanceArea.seeProgrammes')}
        >
          <StackedBars series={states} rows={programmes} />
        </Graph>
        <Graph
          title={t('attendanceArea.arrivals')}
          description={t('attendanceArea.arrivalsHelp')}
          series={[arrivals]}
          rows={minutes}
          empty={t('attendanceArea.noArrivals')}
          link={
            records
              ? (index) =>
                  list(
                    { trend: true, minute: data.arrivals[index].minute },
                    `${t('attendanceArea.arrivals')}: ${minutes[index].name}`
                  )
              : undefined
          }
        >
          <StackedBars series={[arrivals]} rows={minutes} />
        </Graph>
        <Graph
          title={t('attendanceArea.methods')}
          description={t('attendanceArea.methodsHelp')}
          series={methods}
          rows={[methodRow]}
          empty={t('attendanceArea.noMethods')}
          link={
            records
              ? (_, key) => {
                  const method = METHODS[key as keyof typeof METHODS];
                  return list({ method }, t(`students.methods.${method}`));
                }
              : undefined
          }
        >
          <Donut series={methods} row={methodRow} unit={t('attendanceArea.marked')} />
        </Graph>
      </div>
      <HeatGrid
        title={t('attendanceArea.programmeWeeks', { context: data.unit })}
        link={
          records
            ? (row, column) =>
                row
                  ? list(
                      {
                        trend: true,
                        programme: row,
                        status: 'ABSENT',
                        ...bucketDays(column, data.unit, period)
                      },
                      `${row} · ${day(column)} · ${t('students.attendance.ABSENT')}`
                    )
                  : undefined
            : undefined
        }
        description={t('attendanceArea.programmeWeeksHelp')}
        empty={t('attendanceArea.noAbsence')}
        rows={titles}
        columns={columns}
        value={(row, column) =>
          data.programme_weeks.find((cell) => cell.title === row && cell.day === column)?.count ?? 0
        }
      />
    </div>
  );
}
