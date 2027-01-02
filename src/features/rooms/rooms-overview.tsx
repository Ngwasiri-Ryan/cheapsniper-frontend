'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Donut,
  Graph,
  HeatGrid,
  StackedBars,
  weekdayHours,
  type Series
} from '@/components/charts';
import { Icons } from '@/components/icons';
import { KpiRow } from '@/components/kpi';
import { LoadError } from '@/components/load-error';
import { Page } from '@/components/page';
import { Skeleton } from '@/components/ui/skeleton';
import type { RoomFigures } from '@/lib/api-types';
import { useApi } from '@/lib/queries';
import { drill } from '@/lib/drill';
import { bucketDays, bucketName, moments, usePeriod, type Period } from '@/lib/period';
import { PeriodFilter } from '@/components/period-filter';
import { roomKpis } from './kpis';

const KINDS = ['offline', 'covered', 'moved', 'frozen'] as const;

/** The Rooms and cameras area, first page: what is there, and what keeps failing. */
export function RoomsOverview() {
  const { t, i18n } = useTranslation();
  const range = usePeriod();
  const figures = useApi<RoomFigures>(range.narrow('/summary/rooms'), true, 30000);
  const data = figures.data;

  return (
    <Page
      roles={['ADMIN']}
      icon={Icons.workspace}
      title={t('rooms.overviewHeading')}
      description={t('rooms.overviewDescription')}
      action={<PeriodFilter value={range} />}
    >
      {figures.error && <LoadError error={figures.error} onRetry={figures.reload} />}
      {figures.loading && <Skeleton className='h-64 w-full' />}
      {data && <Charts data={data} language={i18n.language} period={range.period} />}
    </Page>
  );
}

function Charts({
  data,
  language,
  period
}: {
  data: RoomFigures;
  language: string;
  period: Period;
}) {
  const { t } = useTranslation();
  const ranged = period.from || period.to ? 'ranged' : undefined;
  // Fixed for the life of the screen.
  const [now] = useState(() => Date.now());
  const day = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString(language, { month: 'short', day: 'numeric' });
  const series = (key: string, name: string, slot: number): Series => ({
    key,
    name,
    color: `var(--series-${slot})`
  });

  const status = [
    series('online', t('cameras.status.ONLINE'), 6),
    series('degraded', t('cameras.status.DEGRADED'), 4),
    series('offline', t('cameras.status.OFFLINE'), 8),
    series('unknown', t('cameras.status.UNKNOWN'), 1),
    series('disabled', t('cameras.disabled'), 7)
  ];
  const statusRow = {
    name: t('rooms.cameras'),
    online: data.online,
    degraded: data.degraded,
    offline: data.offline,
    unknown: data.unknown,
    disabled: data.disabled
  };
  const perRoom = [
    series('online', t('cameras.status.ONLINE'), 6),
    series('attention', t('rooms.attention'), 8),
    series('other', t('rooms.otherCameras'), 1)
  ];
  const seats = [series('seats', t('rooms.figures.seats'), 1)];
  const kinds = KINDS.map((kind, index) =>
    series(kind, t(`rooms.outage.${kind}`), [8, 2, 4, 7][index])
  );

  const perRoomRows = data.cameras_per_room.map(({ room, ...counts }) => ({
    name: room,
    ...counts
  }));
  const seatRows = data.seats_by_building.map(({ building, seats: count }) => ({
    name: building,
    seats: count
  }));
  const weekRows = data.outages_per_week.map(({ week, ...counts }) => ({
    name: bucketName(week, data.unit, language),
    ...counts
  }));

  // The last fourteen days, whether or not anything failed on them. With a range, the days
  // something did.
  const days = (
    ranged
      ? [...new Set(data.camera_days.map((cell) => cell.day))].sort()
      : Array.from({ length: 14 }, (_, back) =>
          new Date(now - (13 - back) * 86_400_000).toISOString().slice(0, 10)
        )
  ).map((iso) => ({ key: iso, label: day(iso) }));
  const names = (cells: RoomFigures['camera_days']) =>
    [...new Set(cells.map((cell) => cell.title))].map((name) => ({ key: name, label: name }));
  const lookup = (cells: RoomFigures['camera_days']) => (row: string, column: string) =>
    cells.find((cell) => cell.title === row && cell.day === column)?.count ?? 0;

  const outages = weekdayHours(data.outage_hours, language);
  const weeks = [...new Set(data.room_weeks.map((cell) => cell.day))]
    .sort()
    .map((week) => ({ key: week, label: day(week) }));

  return (
    <div className='flex flex-col gap-4'>
      <KpiRow
        items={roomKpis(data, ['rooms', 'seats', 'cameras', 'online', 'degraded', 'offline'], t)}
      />
      <div className='grid gap-4 lg:grid-cols-2'>
        <Graph
          title={t('analytics.cameras')}
          description={t('analytics.camerasHelp')}
          series={status}
          rows={[statusRow]}
          empty={t('analytics.noCameras')}
          href='/dashboard/rooms/cameras'
          hrefLabel={t('rooms.seeCameras')}
          link={(_, key) =>
            `/dashboard/rooms/cameras?status=${key === 'disabled' ? key : key.toUpperCase()}`
          }
        >
          <Donut series={status} row={statusRow} unit={t('rooms.cameras')} />
        </Graph>
        <Graph
          title={t('rooms.perRoom')}
          description={t('rooms.perRoomHelp')}
          series={perRoom}
          rows={perRoomRows}
          empty={t('analytics.noCameras')}
          href='/dashboard/rooms'
          hrefLabel={t('rooms.seeRooms')}
          link={(index) => `/dashboard/rooms?q=${encodeURIComponent(perRoomRows[index].name)}`}
        >
          <StackedBars series={perRoom} rows={perRoomRows} />
        </Graph>
        <Graph
          title={t('rooms.byBuilding')}
          description={t('rooms.byBuildingHelp')}
          series={seats}
          rows={seatRows}
          empty={t('empty.rooms')}
          link={(index) => `/dashboard/rooms?q=${encodeURIComponent(seatRows[index].name)}`}
        >
          <StackedBars series={seats} rows={seatRows} />
        </Graph>
        <Graph
          title={t('rooms.outagesPerWeek', { context: data.unit })}
          description={t('rooms.outagesPerWeekHelp', { context: ranged })}
          series={kinds}
          rows={weekRows}
          empty={t('rooms.noOutages')}
        >
          <StackedBars series={kinds} rows={weekRows} />
        </Graph>
      </div>
      <HeatGrid
        title={t('rooms.cameraDays')}
        description={t('rooms.cameraDaysHelp', { context: ranged })}
        empty={t('rooms.noOutages')}
        rows={names(data.camera_days)}
        columns={days}
        value={lookup(data.camera_days)}
      />
      <HeatGrid
        title={t('rooms.outageHours')}
        description={t('rooms.outageHoursHelp', { context: ranged })}
        empty={t('rooms.noOutages')}
        {...outages}
      />
      <HeatGrid
        title={t('rooms.roomWeeks')}
        description={t('rooms.roomWeeksHelp', { context: ranged })}
        link={(row, column) => {
          const cell = data.room_weeks.find((one) => one.title === row && one.day === column)!;
          return drill(
            '/dashboard/exams',
            {
              classroom_id: cell.classroom_id,
              state: ['SCHEDULED', 'RUNNING', 'ENDED', 'UNDER_REVIEW', 'CLOSED', 'ABANDONED'],
              ...moments(bucketDays(column, 'week', period))
            },
            `${row} · ${day(column)}`
          );
        }}
        empty={t('rooms.noExams')}
        rows={names(data.room_weeks)}
        columns={weeks}
        value={lookup(data.room_weeks)}
      />
    </div>
  );
}
