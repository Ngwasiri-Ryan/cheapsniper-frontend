'use client';

import { useTranslation } from 'react-i18next';
import { Donut, Graph, Lines, StackedBars, type Series } from '@/components/charts';
import { Icons } from '@/components/icons';
import { KpiRow } from '@/components/kpi';
import { LoadError } from '@/components/load-error';
import { Page } from '@/components/page';
import { Skeleton } from '@/components/ui/skeleton';
import type { CaseFigures } from '@/lib/api-types';
import { useApi } from '@/lib/queries';
import { drill } from '@/lib/drill';
import { bucketDays, bucketName, moments, usePeriod, type Period } from '@/lib/period';
import { useState } from 'react';
import { PeriodFilter } from '@/components/period-filter';
import { caseKpis } from './kpis';
import { CASE_STATES } from './shared';

const OUTCOMES = ['confirmed', 'dismissed', 'inconclusive'] as const;

export function CasesOverview() {
  const { t } = useTranslation();
  const range = usePeriod();
  const figures = useApi<CaseFigures>(range.narrow('/summary/cases'), true, 30000);
  const data = figures.data;
  return (
    <Page
      roles={['ADMIN', 'OFFICER', 'REVIEWER']}
      icon={Icons.post}
      title={t('cases.overviewHeading')}
      description={t('cases.overviewDescription')}
      action={<PeriodFilter value={range} />}
    >
      {figures.error && <LoadError error={figures.error} onRetry={figures.reload} />}
      {figures.loading && <Skeleton className='h-64 w-full' />}
      {data && <Charts data={data} period={range.period} />}
    </Page>
  );
}

const DAY_MS = 24 * 60 * 60 * 1000;
// How old, in days, the youngest and the oldest case of each band are.
const AGE_DAYS = [
  [0, 7],
  [7, 14],
  [14, 30],
  [30, undefined]
] as const;

function Charts({ data, period }: { data: CaseFigures; period: Period }) {
  const { t, i18n } = useTranslation();
  // Fixed for the life of the screen.
  const [now] = useState(() => Date.now());
  const opened = (days: Period) => moments(days, 'created_from', 'created_to');
  const list = (params: Parameters<typeof drill>[1], label: string) =>
    drill('/dashboard/cases', { ...opened(period), ...params }, label);
  const ago = (days: number) => new Date(now - days * DAY_MS).toISOString();
  // The band narrows the chosen range; it never widens it.
  const aged = (index: number) => {
    const [youngest, oldest] = AGE_DAYS[index];
    const chosen = opened(period);
    const after = [chosen.created_from, oldest && ago(oldest)].filter(Boolean).sort().at(-1);
    const before = [chosen.created_to, youngest && ago(youngest)].filter(Boolean).sort()[0];
    return { created_from: after, created_to: before };
  };
  const series = (key: string, name: string, slot: number): Series => ({
    key,
    name,
    color: `var(--series-${slot})`
  });
  const states = CASE_STATES.map((key, index) => series(key, t(`cases.states.${key}`), index + 1));
  const stateRow = {
    name: t('cases.status'),
    ...Object.fromEntries(
      CASE_STATES.map((key) => [key, data[key.toLowerCase() as Lowercase<typeof key>]])
    )
  };
  const outcomes = OUTCOMES.map((key, index) =>
    series(key, t(`cases.outcomes.${key.toUpperCase()}`), index + 1)
  );
  const outcomeRow = {
    name: t('cases.outcome'),
    confirmed: data.confirmed,
    dismissed: data.dismissed,
    inconclusive: data.inconclusive
  };
  const count = [series('count', t('cases.graphs.cases'), 1)];
  const ages = (
    [
      ['week', 'under7'],
      ['fortnight', 'under14'],
      ['month', 'under30'],
      ['older', 'older']
    ] as const
  ).map(([key, label]) => ({ name: t(`cases.graphs.${label}`), count: data.ages[key] }));
  const officer = data.officer;
  const flow = [
    series('opened', t('cases.graphs.opened'), 1),
    series('closed', t('cases.graphs.closed'), 2)
  ];
  const months = (officer?.per_month ?? []).map(({ month, opened: count, closed }) => ({
    name: bucketName(month, officer!.unit, i18n.language),
    opened: count,
    closed
  }));
  const appeals = (['waiting', ...OUTCOMES] as const).map((key) => ({
    name: key === 'waiting' ? t('cases.graphs.waiting') : t(`cases.outcomes.${key.toUpperCase()}`),
    count: officer?.appeals[key] ?? 0
  }));
  return (
    <div className='flex flex-col gap-4'>
      <KpiRow items={caseKpis(data, t)} />
      <div className='grid gap-4 lg:grid-cols-2'>
        <Graph
          title={t('cases.graphs.byStatus')}
          description={t('cases.graphs.byStatusHelp')}
          series={states}
          rows={[stateRow]}
          empty={t('cases.graphs.none')}
          href='/dashboard/cases'
          hrefLabel={t('cases.seeAll')}
          link={(_, key) => list({ status: key }, t(`cases.states.${key}`))}
        >
          <Donut series={states} row={stateRow} unit={t('cases.graphs.cases')} />
        </Graph>
        <Graph
          title={t('cases.graphs.byOutcome')}
          description={t('cases.graphs.byOutcomeHelp')}
          series={outcomes}
          rows={[outcomeRow]}
          empty={t('cases.graphs.noDecision')}
          link={(_, key) =>
            list(
              { outcome: key.toUpperCase(), standing: true },
              t(`cases.outcomes.${key.toUpperCase()}`)
            )
          }
        >
          <Donut series={outcomes} row={outcomeRow} unit={t('cases.graphs.cases')} />
        </Graph>
        <Graph
          title={t('cases.graphs.ages')}
          description={t('cases.graphs.agesHelp')}
          series={count}
          rows={ages}
          empty={t('cases.graphs.noOpen')}
          link={(index) =>
            list(
              { status: ['OPEN', 'ASSIGNED', 'APPEALED'], ...aged(index) },
              `${t('cases.graphs.ages')}: ${ages[index].name}`
            )
          }
        >
          <StackedBars series={count} rows={ages} />
        </Graph>
        {officer && (
          <>
            <Graph
              title={t('cases.graphs.perMonth', { context: officer.unit })}
              description={t('cases.graphs.perMonthHelp')}
              link={(index, key) => {
                const days = bucketDays(officer.per_month[index].month, officer.unit, period);
                return drill(
                  '/dashboard/cases',
                  {
                    trend: true,
                    ...(key === 'opened'
                      ? opened(days)
                      : moments(days, 'decided_from', 'decided_to'))
                  },
                  `${months[index].name} · ${t(`cases.graphs.${key}`)}`
                );
              }}
              series={flow}
              rows={months}
              empty={t('cases.graphs.none')}
            >
              <Lines series={flow} rows={months} />
            </Graph>
            <Graph
              title={t('cases.graphs.appealResults')}
              description={t('cases.graphs.appealResultsHelp')}
              series={count}
              rows={appeals}
              empty={t('cases.graphs.noAppeal')}
              href='/dashboard/cases/appeals'
              hrefLabel={t('cases.seeAppeals')}
              link={(index) =>
                list(
                  index
                    ? { appeal_outcome: OUTCOMES[index - 1].toUpperCase() }
                    : { status: 'APPEALED' },
                  `${t('cases.graphs.appealResults')}: ${appeals[index].name}`
                )
              }
            >
              <StackedBars series={count} rows={appeals} />
            </Graph>
          </>
        )}
      </div>
    </div>
  );
}
