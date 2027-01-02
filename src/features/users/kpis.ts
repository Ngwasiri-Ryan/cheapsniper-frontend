import type { TFunction } from 'i18next';
import { Icons } from '@/components/icons';
import type { KpiProps } from '@/components/kpi';
import type { UserFigures } from '@/lib/api-types';

export function userKpis(data: UserFigures | undefined, t: TFunction): KpiProps[] {
  const card = (
    key: string,
    value: number | null | undefined,
    icon: KpiProps['icon']
  ): KpiProps => ({
    label: t(`users.figures.${key}`),
    value: value ?? '—',
    context: t(`users.figures.${key}Help`),
    icon
  });
  const roles = data?.roles;
  // An officer is not told how accounts are used; the server sends nothing of it.
  const limited = data && data.active === null;
  return [
    card('total', data?.total, Icons.teams),
    ...(limited
      ? [card('awaiting', data.awaiting_approval, Icons.warning)]
      : [
          card('active', data?.active, Icons.circleCheck),
          card('deactivated', data?.deactivated, Icons.circleX),
          card('never', data?.never_signed_in, Icons.clock)
        ]),
    card('admin', roles?.admin, Icons.user),
    card('officer', roles?.officer, Icons.user),
    card('invigilator', roles?.invigilator, Icons.user),
    card('reviewer', roles?.reviewer, Icons.user),
    // Nine cards for an administrator, six for an officer: both fill their rows.
    ...(limited ? [] : [card('auditor', roles?.auditor, Icons.user)])
  ];
}
