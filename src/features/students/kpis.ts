import type { TFunction } from 'i18next';
import { Icons } from '@/components/icons';
import type { KpiProps } from '@/components/kpi';
import type { StudentFigures } from '@/lib/api-types';

/** The same six figures over the overview and over the list. */
export function studentKpis(data: StudentFigures, t: TFunction): KpiProps[] {
  const card = (key: string, value: number, icon: KpiProps['icon']): KpiProps => ({
    label: t(`students.kpi.${key}`),
    value,
    context: t(`students.kpi.${key}Help`),
    icon
  });
  return [
    card('total', data.total, Icons.teams),
    card('granted', data.granted, Icons.circleCheck),
    card('none', data.none, Icons.clock),
    card('withdrawn', data.withdrawn, Icons.circleX),
    card('photographed', data.photographed, Icons.media),
    card('ready', data.ready, Icons.badgeCheck)
  ];
}
