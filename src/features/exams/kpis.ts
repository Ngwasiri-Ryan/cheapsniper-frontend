import type { TFunction } from 'i18next';
import { Icons } from '@/components/icons';
import type { KpiProps } from '@/components/kpi';
import type { ExamFigures } from '@/lib/api-types';

export function examKpis(data: ExamFigures | undefined, t: TFunction): KpiProps[] {
  const card = (key: string, value: number | undefined, icon: KpiProps['icon']): KpiProps => ({
    label: t(`exams.figures.${key}`),
    value: value ?? '—',
    context: t(`exams.figures.${key}Help`),
    icon
  });
  return [
    card('total', data?.total, Icons.forms),
    card('scheduled', data?.scheduled, Icons.calendar),
    card('running', data?.running, Icons.clock),
    card('completed', data && data.ended + data.under_review + data.closed, Icons.circleCheck),
    card('draft', data?.draft, Icons.edit),
    card('places', data?.places, Icons.teams)
  ];
}
