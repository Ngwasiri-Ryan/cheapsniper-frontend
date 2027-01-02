'use client';

import { useTranslation } from 'react-i18next';
import { Donut, Graph, Trend, type Series } from '@/components/charts';
import { Icons } from '@/components/icons';
import { KpiRow } from '@/components/kpi';
import { LoadError } from '@/components/load-error';
import { Page } from '@/components/page';
import { Skeleton } from '@/components/ui/skeleton';
import { ROLES, type UserFigures } from '@/lib/api-types';
import { useApi } from '@/lib/queries';
import { drill } from '@/lib/drill';
import { bucketDays, bucketName, moments, usePeriod, type Period } from '@/lib/period';
import { PeriodFilter } from '@/components/period-filter';
import { userKpis } from './kpis';

export function UsersOverview() {
  const { t } = useTranslation();
  const range = usePeriod();
  const figures = useApi<UserFigures>(range.narrow('/summary/users'), true, 30000);
  const data = figures.data;
  return (
    <Page
      roles={['ADMIN', 'OFFICER']}
      icon={Icons.profile}
      title={t('users.overviewHeading')}
      description={t('users.overviewDescription')}
      // Accounts are counted as they are now; the range is for sign-ins, an admin's graph.
      action={data?.sign_ins_per_week && <PeriodFilter value={range} />}
    >
      {figures.error && <LoadError error={figures.error} onRetry={figures.reload} />}
      {figures.loading && <Skeleton className='h-64 w-full' />}
      {data && <Charts data={data} period={range.period} />}
    </Page>
  );
}

function Charts({ data, period }: { data: UserFigures; period: Period }) {
  const { t, i18n } = useTranslation();
  const roles: Series[] = ROLES.map((role, index) => ({
    key: role,
    name: t(`roles.${role}`),
    color: `var(--series-${index + 1})`
  }));
  const roleRow = {
    name: t('users.roles'),
    ...Object.fromEntries(
      ROLES.map((role) => [role, data.roles[role.toLowerCase() as Lowercase<typeof role>]])
    )
  };
  const signIns: Series = {
    key: 'count',
    name: t('users.graphs.count'),
    color: 'var(--series-1)'
  };
  const weeks = (data.sign_ins_per_week ?? []).map(({ week, count }) => ({
    name: bucketName(week, data.unit, i18n.language),
    count
  }));
  return (
    <div className='flex flex-col gap-4'>
      <KpiRow items={userKpis(data, t)} />
      <div className='grid gap-4 lg:grid-cols-2'>
        <Graph
          title={t('users.graphs.byRole')}
          description={t('users.graphs.byRoleHelp')}
          series={roles}
          rows={[roleRow]}
          empty={t('users.graphs.none')}
          href='/dashboard/users'
          hrefLabel={t('users.seeAll')}
          link={(_, key) => drill('/dashboard/users', { holding: key }, t(`roles.${key}`))}
        >
          <Donut series={roles} row={roleRow} unit={t('users.graphs.held')} />
        </Graph>
        {data.sign_ins_per_week && (
          <Graph
            title={t('users.graphs.signIns', { context: data.unit })}
            description={t('users.graphs.signInsHelp', {
              context: period.from || period.to ? 'ranged' : undefined
            })}
            link={(index) =>
              drill(
                '/dashboard/audit',
                {
                  action: 'auth.sign_in',
                  ...moments(bucketDays(data.sign_ins_per_week![index].week, data.unit, period))
                },
                `${t('users.graphs.count')}: ${weeks[index].name}`
              )
            }
            series={[signIns]}
            rows={weeks}
            empty={t('users.graphs.none')}
          >
            <Trend series={signIns} rows={weeks} />
          </Graph>
        )}
      </div>
    </div>
  );
}
