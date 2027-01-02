'use client';

import { useTranslation } from 'react-i18next';
import { Graph, HeatGrid, StackedBars, weekdayHours, type Series } from '@/components/charts';
import { Icons } from '@/components/icons';
import { KpiRow } from '@/components/kpi';
import { LoadError } from '@/components/load-error';
import { Page } from '@/components/page';
import { Skeleton } from '@/components/ui/skeleton';
import type { ExamFigures } from '@/lib/api-types';
import { useApi } from '@/lib/queries';
import { drill, zone } from '@/lib/drill';
import { bucketDays, bucketName, moments, usePeriod, type Period } from '@/lib/period';
import { useState } from 'react';
import { PeriodFilter } from '@/components/period-filter';
import { examKpis } from './kpis';

const STATES = ['draft', 'scheduled', 'running', 'completed', 'cancelled'] as const;

export function ExamsOverview() {
  const { t } = useTranslation();
  const range = usePeriod();
  const figures = useApi<ExamFigures>(range.narrow('/summary/exams'), true, 30000);
  const data = figures.data;
  return (
    <Page
      roles={['ADMIN', 'OFFICER', 'INVIGILATOR']}
      icon={Icons.forms}
      title={t('exams.overviewHeading')}
      description={t('exams.overviewDescription')}
      action={<PeriodFilter value={range} />}
    >
      {figures.error && <LoadError error={figures.error} onRetry={figures.reload} />}
      {figures.loading && <Skeleton className='h-64 w-full' />}
      {data && (
        <div className='flex flex-col gap-4'>
          <KpiRow items={examKpis(data, t)} />
          {/* The server gives graphs to an administrator and an officer only. */}
          {data.graphs && <Charts graphs={data.graphs} period={range.period} />}
        </div>
      )}
    </Page>
  );
}

// Every state but the one a trend leaves out of "places taken".
const BOOKED = ['DRAFT', 'SCHEDULED', 'RUNNING', 'ENDED', 'UNDER_REVIEW', 'CLOSED'];
const DONE = ['ENDED', 'UNDER_REVIEW', 'CLOSED'];
const TWELVE_WEEKS = 12 * 7 * 24 * 60 * 60 * 1000;

function Charts({
  graphs,
  period
}: {
  graphs: NonNullable<ExamFigures['graphs']>;
  period: Period;
}) {
  const { t, i18n } = useTranslation();
  // Fixed for the life of the screen.
  const [now] = useState(() => Date.now());
  const ranged = period.from || period.to ? 'ranged' : undefined;
  const day = (iso: string) => bucketName(iso, graphs.unit, i18n.language);
  const inBucket = (week: string) => moments(bucketDays(week, graphs.unit, period));
  const list = (params: Parameters<typeof drill>[1], label: string) =>
    drill('/dashboard/exams', params, label);
  const series = (key: string, name: string, slot: number): Series => ({
    key,
    name,
    color: `var(--series-${slot})`
  });
  const states = STATES.map((key, index) =>
    series(
      key,
      key === 'completed' ? t('exams.figures.completed') : t(`exams.states.${key.toUpperCase()}`),
      index + 1
    )
  );
  const places = [
    series('filled', t('exams.graphs.filled'), 1),
    series('free', t('exams.graphs.free'), 3)
  ];
  const rooms = [series('rooms', t('exams.graphs.rooms'), 1)];
  const weeks = graphs.per_week.map(({ week, ...counts }) => ({ name: day(week), ...counts }));
  const seats = graphs.places_per_week.map(({ week, ...counts }) => ({
    name: day(week),
    ...counts
  }));
  const gaps = [
    { name: t('exams.graphs.withoutInvigilator'), rooms: graphs.gaps.without_invigilator },
    { name: t('exams.graphs.withoutCamera'), rooms: graphs.gaps.without_camera }
  ];
  const hours = weekdayHours(graphs.slots, i18n.language);
  return (
    <>
      <div className='grid gap-4 lg:grid-cols-2'>
        <Graph
          title={t('exams.graphs.perWeek', { context: graphs.unit })}
          description={t('exams.graphs.perWeekHelp', { context: ranged })}
          series={states}
          rows={weeks}
          empty={t('exams.graphs.none')}
          href='/dashboard/exams'
          hrefLabel={t('exams.seeAll')}
          link={(index, key) =>
            list(
              {
                trend: true,
                state: key === 'completed' ? DONE : key.toUpperCase(),
                ...inBucket(graphs.per_week[index].week)
              },
              `${weeks[index].name} · ${states.find((one) => one.key === key)?.name}`
            )
          }
        >
          <StackedBars series={states} rows={weeks} />
        </Graph>
        <Graph
          title={t('exams.graphs.places', { context: graphs.unit })}
          description={t('exams.graphs.placesHelp')}
          link={(index) =>
            list(
              { trend: true, state: BOOKED, ...inBucket(graphs.places_per_week[index].week) },
              `${t('exams.graphs.places', { context: graphs.unit })}: ${seats[index].name}`
            )
          }
          series={places}
          rows={seats}
          empty={t('exams.graphs.none')}
        >
          <StackedBars series={places} rows={seats} />
        </Graph>
        <Graph
          title={t('exams.graphs.gaps')}
          description={t('exams.graphs.gapsHelp', { count: graphs.gaps.rooms })}
          series={rooms}
          rows={gaps}
          empty={t('exams.graphs.allReady')}
          link={(index) =>
            list(
              { gap: index ? 'without_camera' : 'without_invigilator', ...moments(period) },
              gaps[index].name
            )
          }
        >
          <StackedBars series={rooms} rows={gaps} />
        </Graph>
      </div>
      <HeatGrid
        title={t('exams.graphs.hours')}
        description={t('exams.graphs.hoursHelp')}
        empty={t('exams.graphs.none')}
        {...hours}
        link={(row, column) =>
          list(
            {
              trend: true,
              state: BOOKED,
              weekday: Number(row) + 1,
              hour: column,
              zone: zone(),
              ...(ranged ? moments(period) : { from: new Date(now - TWELVE_WEEKS).toISOString() })
            },
            `${t('exams.graphs.hours')}: ${hours.rows[Number(row)].label} ${column}:00`
          )
        }
      />
    </>
  );
}
