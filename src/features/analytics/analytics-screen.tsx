'use client';

import { useTranslation } from 'react-i18next';
import { LoadError } from '@/components/load-error';
import { Page } from '@/components/page';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { Planning } from '@/lib/api-types';
import { useApi } from '@/lib/queries';
import { ChartCard, Funnel, Heatmap, SplitBar } from './charts';

/** SCR-19, the planning part: totals for getting ready for exams. Counts only (BR-27). */
export function AnalyticsScreen() {
  const { t } = useTranslation();
  const planning = useApi<Planning>('/analytics/planning');
  const data = planning.data;

  return (
    <Page
      roles={['ADMIN', 'OFFICER']}
      title={t('analytics.heading')}
      description={t('analytics.description')}
    >
      {planning.error && <LoadError error={planning.error} onRetry={planning.reload} />}
      {planning.loading && <Skeleton className='h-64 w-full' />}
      {data && <Charts data={data} />}
    </Page>
  );
}

function Charts({ data }: { data: Planning }) {
  const { t } = useTranslation();
  const { consent, readiness, cameras, slots } = data;
  const students = consent.granted + consent.none + consent.withdrawn;
  const cameraCount = Object.values(cameras).reduce((sum, value) => sum + value, 0);

  return (
    <Tabs defaultValue='students' className='flex flex-col gap-4'>
      <TabsList>
        <TabsTrigger value='students'>{t('analytics.students')}</TabsTrigger>
        <TabsTrigger value='examDay'>{t('analytics.examDay')}</TabsTrigger>
      </TabsList>
      <TabsContent value='students'>
        <div className='grid items-start gap-4 lg:grid-cols-2'>
          <ChartCard
            title={t('analytics.readiness')}
            description={t('analytics.readinessHelp')}
            empty={!students && t('empty.students')}
          >
            <Funnel
              steps={(['registered', 'consented', 'photographed', 'accepted'] as const).map(
                (step) => ({ name: t(`analytics.steps.${step}`), value: readiness[step] })
              )}
            />
          </ChartCard>
          <ChartCard
            title={t('analytics.consent')}
            description={t('analytics.consentHelp')}
            empty={!students && t('empty.students')}
          >
            <SplitBar
              parts={[
                {
                  name: t('students.status.GRANTED'),
                  value: consent.granted,
                  color: 'bg-emerald-500'
                },
                {
                  name: t('students.status.NONE'),
                  value: consent.none,
                  color: 'bg-muted-foreground/40'
                },
                {
                  name: t('students.status.WITHDRAWN'),
                  value: consent.withdrawn,
                  color: 'bg-amber-500'
                }
              ]}
            />
          </ChartCard>
        </div>
      </TabsContent>
      <TabsContent value='examDay'>
        <div className='grid items-start gap-4 lg:grid-cols-2'>
          <ChartCard
            title={t('analytics.slots')}
            description={t('analytics.slotsHelp')}
            empty={!slots.length && t('overview.none')}
          >
            <Heatmap slots={slots} label={t('analytics.slots')} />
          </ChartCard>
          <ChartCard
            title={t('analytics.cameras')}
            description={t('analytics.camerasHelp')}
            empty={!cameraCount && t('analytics.noCameras')}
          >
            <SplitBar
              parts={[
                {
                  name: t('cameras.status.ONLINE'),
                  value: cameras.online,
                  color: 'bg-emerald-500'
                },
                {
                  name: t('cameras.status.DEGRADED'),
                  value: cameras.degraded,
                  color: 'bg-amber-500'
                },
                {
                  name: t('cameras.status.OFFLINE'),
                  value: cameras.offline,
                  color: 'bg-destructive'
                },
                {
                  name: t('cameras.status.UNKNOWN'),
                  value: cameras.unknown,
                  color: 'bg-muted-foreground/40'
                },
                { name: t('cameras.disabled'), value: cameras.disabled, color: 'bg-foreground/70' }
              ]}
            />
          </ChartCard>
        </div>
      </TabsContent>
    </Tabs>
  );
}
