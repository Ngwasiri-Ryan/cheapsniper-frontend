import type { TFunction } from 'i18next';
import { Icons } from '@/components/icons';
import type { KpiProps } from '@/components/kpi';
import type { AuditFigures } from '@/lib/api-types';

export function auditKpis(
  data: AuditFigures | undefined,
  t: TFunction,
  /** A date range is chosen: the figures are counted over it, not over the last day. */
  ranged?: boolean
): KpiProps[] {
  const context = ranged ? 'ranged' : undefined;
  const card = (key: keyof AuditFigures, icon: KpiProps['icon']): KpiProps => ({
    label: t(`audit.figures.${key}`, { context }),
    value: data ? (data[key] as number) : '—',
    context: t(`audit.figures.${key}Help`, { context }),
    icon
  });
  return [
    card('last_day', Icons.page),
    card('sign_ins', Icons.circleCheck),
    card('failed', Icons.warning),
    card('views', Icons.user),
    card('people', Icons.teams),
    card('last_week', Icons.calendar)
    // With a range it would say the same as the first card.
  ].slice(0, ranged ? 5 : 6);
}
