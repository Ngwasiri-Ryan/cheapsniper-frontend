'use client';

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Donut, Graph, StackedBars, Trend, type Series } from '@/components/charts';
import { filterClass } from '@/components/filters';
import { Icons } from '@/components/icons';
import { KpiRow } from '@/components/kpi';
import { LoadError } from '@/components/load-error';
import { Page } from '@/components/page';
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import { ChartCard, Funnel } from '@/features/analytics/charts';
import type { StudentFigures } from '@/lib/api-types';
import { useApi } from '@/lib/queries';
import { drill } from '@/lib/drill';
import { bucketDays, bucketName, moments, usePeriod, type Period } from '@/lib/period';
import { PeriodFilter } from '@/components/period-filter';
import { studentKpis } from './kpis';

/** The Students area, first page: where enrolment stands. */
export function StudentsOverview() {
  const { t, i18n } = useTranslation();
  const [programme, setProgramme] = useState('');
  const range = usePeriod();
  const figures = useApi<StudentFigures>(
    range.narrow(`/summary/students${programme && `?programme=${encodeURIComponent(programme)}`}`)
  );
  const data = figures.data;

  const consent: Series[] = [
    { key: 'granted', name: t('students.status.GRANTED'), color: 'var(--series-3)' },
    { key: 'none', name: t('students.status.NONE'), color: 'var(--series-4)' },
    { key: 'withdrawn', name: t('students.status.WITHDRAWN'), color: 'var(--series-8)' }
  ];
  const added: Series = { key: 'added', name: t('students.added'), color: 'var(--series-1)' };

  const programmes = data?.by_programme.map((group) => ({
    name:
      group.programme ??
      (group.other ? t('charts.other', { count: group.other }) : t('students.noProgramme')),
    granted: group.granted,
    none: group.none,
    withdrawn: group.withdrawn
  }));
  const months = data?.per_month.map(({ month, added: count }) => ({
    name: bucketName(month, data.unit, i18n.language),
    added: count
  }));

  const added_in = (days: Period) => moments(days, 'created_from', 'created_to');
  const list = (params: Parameters<typeof drill>[1], label: string) =>
    drill('/dashboard/students', { programme, ...added_in(range.period), ...params }, label);
  const consentLink = (params: Parameters<typeof drill>[1], key: string, label: string) =>
    list(
      { consent: key.toUpperCase(), ...params },
      `${label} · ${t(`students.status.${key.toUpperCase()}`)}`
    );

  return (
    <Page
      roles={['ADMIN', 'OFFICER']}
      icon={Icons.teams}
      title={t('students.overviewHeading')}
      description={t('students.overviewDescription')}
      action={
        <div className='flex flex-wrap items-center gap-2'>
          <PeriodFilter value={range} />
          <NativeSelect
            aria-label={t('students.programmeColumn')}
            className={filterClass(Boolean(programme))}
            value={programme}
            onChange={(e) => setProgramme(e.target.value)}
          >
            <NativeSelectOption value=''>{t('students.anyProgramme')}</NativeSelectOption>
            {data?.programmes.map((name) => (
              <NativeSelectOption key={name} value={name}>
                {name}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </div>
      }
    >
      {figures.error && <LoadError error={figures.error} onRetry={figures.reload} />}
      {figures.loading && <Skeleton className='h-64 w-full' />}
      {data && programmes && months && (
        <div className='flex flex-col gap-4'>
          <KpiRow items={studentKpis(data, t)} />
          <div className='grid gap-4 lg:grid-cols-2'>
            <ChartCard
              title={t('analytics.readiness')}
              description={t('analytics.readinessHelp')}
              empty={!data.total && t('empty.students')}
            >
              <Funnel
                steps={(
                  [
                    ['registered', data.total, {}],
                    ['consented', data.granted, { consent: 'GRANTED' }],
                    ['photographed', data.photographed, { photos: 'all' }],
                    ['accepted', data.ready, { photos: 'accepted' }]
                  ] as const
                ).map(([step, value, params]) => ({
                  name: t(`analytics.steps.${step}`),
                  value,
                  href: list(params, t(`analytics.steps.${step}`))
                }))}
              />
            </ChartCard>
            <Graph
              title={t('analytics.consent')}
              description={t('analytics.consentHelp')}
              series={consent}
              rows={[
                {
                  name: t('students.heading'),
                  granted: data.granted,
                  none: data.none,
                  withdrawn: data.withdrawn
                }
              ]}
              empty={t('empty.students')}
              href='/dashboard/students'
              hrefLabel={t('students.seeAll')}
              link={(_, key) => consentLink({}, key, t('students.heading'))}
            >
              <Donut
                series={consent}
                unit={t('students.heading')}
                row={{
                  name: t('students.heading'),
                  granted: data.granted,
                  none: data.none,
                  withdrawn: data.withdrawn
                }}
              />
            </Graph>
            <Graph
              title={t('students.byProgramme')}
              description={t('students.byProgrammeHelp')}
              series={consent}
              rows={programmes}
              empty={t('empty.students')}
              link={(index, key) => {
                const group = data.by_programme[index];
                // The programmes added together as one have no list of their own.
                if (group.other) return undefined;
                return consentLink(
                  group.programme ? { programme: group.programme } : { no_programme: true },
                  key,
                  programmes[index].name
                );
              }}
            >
              <StackedBars series={consent} rows={programmes} />
            </Graph>
            <Graph
              title={t('students.perMonth', { context: data.unit })}
              description={t('students.perMonthHelp', {
                context: range.set ? 'ranged' : undefined
              })}
              link={(index) =>
                list(
                  added_in(bucketDays(data.per_month[index].month, data.unit, range.period)),
                  `${t('students.added')}: ${months[index].name}`
                )
              }
              series={[added]}
              rows={months}
              empty={t('empty.students')}
            >
              <Trend series={added} rows={months} />
            </Graph>
          </div>
        </div>
      )}
    </Page>
  );
}
