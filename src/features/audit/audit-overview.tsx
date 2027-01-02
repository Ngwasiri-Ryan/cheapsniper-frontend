'use client';

import { useTranslation } from 'react-i18next';
import { Graph, StackedBars, Trend, type Series } from '@/components/charts';
import { Icons } from '@/components/icons';
import { KpiRow } from '@/components/kpi';
import { LoadError } from '@/components/load-error';
import { Page } from '@/components/page';
import { Skeleton } from '@/components/ui/skeleton';
import type { AuditFigures } from '@/lib/api-types';
import { useApi } from '@/lib/queries';
import { drill } from '@/lib/drill';
import { bucketDays, bucketName, moments, usePeriod, type Period } from '@/lib/period';
import { PeriodFilter } from '@/components/period-filter';
import { auditKpis } from './kpis';

export function AuditOverview() {
  const { t } = useTranslation();
  const range = usePeriod();
  const figures = useApi<AuditFigures>(range.narrow('/summary/audit'), true, 30000);
  const data = figures.data;
  return (
    <Page
      roles={['ADMIN', 'AUDITOR']}
      icon={Icons.page}
      title={t('audit.overviewHeading')}
      description={t('audit.overviewDescription')}
      action={<PeriodFilter value={range} />}
    >
      {figures.error && <LoadError error={figures.error} onRetry={figures.reload} />}
      {figures.loading && <Skeleton className='h-64 w-full' />}
      {data && <Charts data={data} period={range.period} />}
    </Page>
  );
}

function Charts({ data, period }: { data: AuditFigures; period: Period }) {
  const { t, i18n } = useTranslation();
  const ranged = period.from || period.to ? 'ranged' : undefined;
  const list = (group: string, start: string, unit: AuditFigures['day_unit'], label: string) =>
    drill('/dashboard/audit', { group, ...moments(bucketDays(start, unit, period)) }, label);
  const kinds: Series[] = (['sessions', 'failed', 'views', 'changes'] as const).map(
    (key, index) => ({ key, name: t(`audit.graphs.${key}`), color: `var(--series-${index + 1})` })
  );
  const views: Series = {
    key: 'count',
    name: t('audit.graphs.count'),
    color: 'var(--series-1)'
  };
  const days = data.per_day.map(({ day: iso, ...counts }) => ({
    name: bucketName(iso, data.day_unit, i18n.language),
    ...counts
  }));
  const weeks = data.views_per_week.map(({ week, count }) => ({
    name: bucketName(week, data.week_unit, i18n.language),
    count
  }));
  return (
    <div className='flex flex-col gap-4'>
      <KpiRow items={auditKpis(data, t, Boolean(ranged))} />
      <div className='grid gap-4 lg:grid-cols-2'>
        <Graph
          title={t('audit.graphs.perDay', { context: data.day_unit })}
          description={t('audit.graphs.perDayHelp', { context: ranged })}
          link={(index, key) =>
            list(
              key,
              data.per_day[index].day,
              data.day_unit,
              `${days[index].name} · ${t(`audit.graphs.${key}`)}`
            )
          }
          series={kinds}
          rows={days}
          empty={t('audit.graphs.none')}
          href='/dashboard/audit'
          hrefLabel={t('audit.seeLog')}
        >
          <StackedBars series={kinds} rows={days} />
        </Graph>
        <Graph
          title={t('audit.graphs.viewsPerWeek', { context: data.week_unit })}
          description={t('audit.graphs.viewsPerWeekHelp', { context: ranged })}
          link={(index) =>
            list(
              'pictures',
              data.views_per_week[index].week,
              data.week_unit,
              `${t('audit.graphs.count')}: ${weeks[index].name}`
            )
          }
          series={[views]}
          rows={weeks}
          empty={t('audit.graphs.noViews')}
        >
          <Trend series={views} rows={weeks} />
        </Graph>
      </div>
    </div>
  );
}
