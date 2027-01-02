import type { TFunction } from 'i18next';
import { Icons } from '@/components/icons';
import type { KpiProps } from '@/components/kpi';
import type { CaseFigures } from '@/lib/api-types';

export function caseKpis(data: CaseFigures | undefined, t: TFunction): KpiProps[] {
  const card = (key: keyof CaseFigures, icon: KpiProps['icon']): KpiProps => ({
    label: t(`cases.figures.${key}`),
    value: data ? (data[key] as number) : '—',
    context: t(`cases.figures.${key}Help`),
    icon
  });
  return [
    card('total', Icons.post),
    card('open', Icons.page),
    card('assigned', Icons.user),
    card('decided', Icons.circleCheck),
    card('appealed', Icons.warning),
    card('confirmed', Icons.checks)
  ];
}
