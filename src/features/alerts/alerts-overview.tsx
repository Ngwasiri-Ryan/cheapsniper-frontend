'use client';

import { useTranslation } from 'react-i18next';
import { Graph, HeatGrid, StackedBars, weekdayHours, type Series } from '@/components/charts';
import { Icons } from '@/components/icons';
import { KpiRow } from '@/components/kpi';
import { LoadError } from '@/components/load-error';
import { Page } from '@/components/page';
import { Skeleton } from '@/components/ui/skeleton';
import type { AlertFigures } from '@/lib/api-types';
import { useApi } from '@/lib/queries';
import { drill, zone } from '@/lib/drill';
import { bucketDays, bucketName, moments, usePeriod, type Period } from '@/lib/period';
import { useState } from 'react';
import { PeriodFilter } from '@/components/period-filter';
import { alertKpis } from './kpis';

const KINDS = ['phone', 'identity', 'noted', 'other'] as const;
const SEVERITIES = ['HIGH', 'MEDIUM', 'LOW'] as const;
// The list filters behind each step of the funnel, in order.
const STEPS = [
  {},
  { status: ['ACKNOWLEDGED', 'DISMISSED', 'ESCALATED'] },
  { status: 'ESCALATED' },
  { confirmed: true }
];
// The server sends where each band starts, in minutes.
const BANDS = { 0: 'under1', 1: 'under5', 5: 'under15', 15: 'under60', 60: 'over60' } as const;

export function AlertsOverview() {
  const { t } = useTranslation();
  const range = usePeriod();
  const figures = useApi<AlertFigures>(range.narrow('/summary/alerts'), true, 30000);
  const data = figures.data;
  return (
    <Page
      roles={['OFFICER', 'INVIGILATOR']}
      icon={Icons.notification}
      title={t('alerts.overviewHeading')}
      description={t('alerts.overviewDescription')}
      action={<PeriodFilter value={range} />}
    >
      {figures.error && <LoadError error={figures.error} onRetry={figures.reload} />}
      {figures.loading && <Skeleton className='h-64 w-full' />}
      {data && <Charts data={data} period={range.period} />}
    </Page>
  );
}

const TWELVE_WEEKS = 12 * 7 * 24 * 60 * 60 * 1000;

function Charts({ data, period }: { data: AlertFigures; period: Period }) {
  const { t, i18n } = useTranslation();
  // Fixed for the life of the screen.
  const [now] = useState(() => Date.now());
  const ranged = period.from || period.to ? 'ranged' : undefined;
  const day = (iso: string) => bucketName(iso, data.unit, i18n.language);
  const seen = (days: Period) => moments(days, 'seen_from', 'seen_to');
  // Every graph leaves trial and broken-off sessions out, so its list does too.
  const list = (params: Parameters<typeof drill>[1], label: string) =>
    drill('/dashboard/alerts/history', { trend: true, ...seen(period), ...params }, label);
  const series = (key: string, name: string, slot: number): Series => ({
    key,
    name,
    color: `var(--series-${slot})`
  });
  const kinds = KINDS.map((key, index) => series(key, t(`alerts.kinds.${key}`), index + 1));
  const count = [series('count', t('alerts.graphs.count'), 1)];
  const weeks = data.per_week.map(({ week, ...counts }) => ({ name: day(week), ...counts }));
  const response = Object.entries(BANDS).map(([minutes, band]) => ({
    name: t(`alerts.graphs.${band}`),
    count: data.response.find((one) => one.minutes === Number(minutes))?.count ?? 0
  }));
  const officer = data.officer;
  const funnel = (['raised', 'handled', 'escalated', 'confirmed'] as const).map((key) => ({
    name: t(`alerts.graphs.${key}`),
    count: officer?.funnel[key] ?? 0
  }));
  const cameras = (officer?.false_alarms ?? []).map((one) => ({
    name: one.title,
    count: one.count
  }));
  const hours = weekdayHours(officer?.hours ?? [], i18n.language);
  return (
    <div className='flex flex-col gap-4'>
      <KpiRow items={alertKpis(data, t, Boolean(ranged))} />
      <div className='grid gap-4 lg:grid-cols-2'>
        <Graph
          title={t('alerts.graphs.perWeek', { context: data.unit })}
          description={t('alerts.graphs.perWeekHelp', { context: ranged })}
          link={(index, key) =>
            list(
              { group: key, ...seen(bucketDays(data.per_week[index].week, data.unit, period)) },
              `${weeks[index].name} · ${t(`alerts.kinds.${key}`)}`
            )
          }
          series={kinds}
          rows={weeks}
          empty={t('alerts.graphs.none')}
          href='/dashboard/alerts/history'
          hrefLabel={t('alerts.seeHistory')}
        >
          <StackedBars series={kinds} rows={weeks} />
        </Graph>
        <Graph
          title={t('alerts.graphs.response')}
          description={t('alerts.graphs.responseHelp')}
          series={count}
          rows={response}
          empty={t('alerts.graphs.noResponse')}
          link={(index) =>
            list(
              { response: Number(Object.keys(BANDS)[index]) },
              `${t('alerts.graphs.response')}: ${response[index].name}`
            )
          }
          href='/dashboard/alerts'
          hrefLabel={t('alerts.seeQueue')}
        >
          <StackedBars series={count} rows={response} />
        </Graph>
        {officer && (
          <>
            <Graph
              title={t('alerts.graphs.funnel')}
              link={(index) => list(STEPS[index], `${funnel[index].name}`)}
              description={t('alerts.graphs.funnelHelp')}
              series={count}
              rows={funnel}
              empty={t('alerts.graphs.none')}
            >
              <StackedBars series={count} rows={funnel} />
            </Graph>
            <Graph
              title={t('alerts.graphs.falseAlarms')}
              link={(index) =>
                list(
                  { false_camera: officer.false_alarms[index].camera_id },
                  `${t('alerts.graphs.falseAlarms')}: ${cameras[index].name}`
                )
              }
              description={t('alerts.graphs.falseAlarmsHelp')}
              series={count}
              rows={cameras}
              empty={t('alerts.graphs.noFalse')}
            >
              <StackedBars series={count} rows={cameras} />
            </Graph>
          </>
        )}
      </div>
      <HeatGrid
        title={t('alerts.graphs.kindSeverity')}
        description={t('alerts.graphs.kindSeverityHelp')}
        empty={t('alerts.graphs.none')}
        rows={KINDS.map((key) => ({ key, label: t(`alerts.kinds.${key}`) }))}
        columns={SEVERITIES.map((key) => ({ key, label: t(`alerts.severity.${key}`) }))}
        value={(row, column) =>
          data.kinds.find((cell) => cell.title === row && cell.day === column)?.count ?? 0
        }
        link={(row, column) =>
          list(
            { group: row, severity: column },
            `${t(`alerts.kinds.${row}`)} · ${t(`alerts.severity.${column}`)}`
          )
        }
      />
      {officer && (
        <HeatGrid
          title={t('alerts.graphs.hours')}
          description={t('alerts.graphs.hoursHelp')}
          empty={t('alerts.graphs.none')}
          {...hours}
          link={(row, column) =>
            list(
              {
                weekday: Number(row) + 1,
                hour: column,
                zone: zone(),
                ...(ranged ? {} : { seen_from: new Date(now - TWELVE_WEEKS).toISOString() })
              },
              `${t('alerts.graphs.hours')}: ${hours.rows[Number(row)].label} ${column}:00`
            )
          }
        />
      )}
    </div>
  );
}
