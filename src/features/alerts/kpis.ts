import type { TFunction } from 'i18next';
import { Icons } from '@/components/icons';
import type { KpiProps } from '@/components/kpi';
import type { AlertFigures } from '@/lib/api-types';

function duration(seconds: number) {
  if (seconds < 60) return `${seconds} s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  return `${(seconds / 3600).toFixed(1)} h`;
}

export function alertKpis(
  data: AlertFigures | undefined,
  t: TFunction,
  /** A date range is chosen: "the last day" gives way to what was raised in it. */
  ranged?: boolean
): KpiProps[] {
  const card = (
    key: string,
    value: number | string | undefined,
    icon: KpiProps['icon']
  ): KpiProps => ({
    label: t(`alerts.figures.${key}`),
    value: value ?? '—',
    context: t(`alerts.figures.${key}Help`),
    icon
  });
  return [
    card('open', data?.open, Icons.notification),
    card('high_open', data?.high_open, Icons.warning),
    // Only an officer is told about second looks; others see what was put aside.
    data && data.second_looks === null
      ? card('dismissed', data.dismissed, Icons.circleX)
      : card('second_looks', data?.second_looks ?? undefined, Icons.checks),
    ranged
      ? card('in_range', data?.total, Icons.clock)
      : card('last_day', data?.last_day, Icons.clock),
    card('escalated', data?.escalated, Icons.post),
    card(
      'median',
      data && data.median_seconds !== null ? duration(data.median_seconds) : undefined,
      Icons.trendingUp
    )
  ];
}
