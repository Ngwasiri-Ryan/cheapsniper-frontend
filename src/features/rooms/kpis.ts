import type { TFunction } from 'i18next';
import { Icons } from '@/components/icons';
import type { KpiProps } from '@/components/kpi';
import type { RoomFigures } from '@/lib/api-types';

type Key =
  | 'rooms'
  | 'active'
  | 'seats'
  | 'buildings'
  | 'without_camera'
  | 'booked_week'
  | 'cameras'
  | 'online'
  | 'degraded'
  | 'offline'
  | 'disabled'
  | 'unknown';

const ICONS: Record<Key, KpiProps['icon']> = {
  rooms: Icons.workspace,
  active: Icons.circleCheck,
  seats: Icons.teams,
  buildings: Icons.forms,
  without_camera: Icons.warning,
  booked_week: Icons.calendar,
  cameras: Icons.video,
  online: Icons.circleCheck,
  degraded: Icons.warning,
  offline: Icons.circleX,
  disabled: Icons.eyeOff,
  unknown: Icons.clock
};

export function roomKpis(data: RoomFigures | undefined, keys: Key[], t: TFunction): KpiProps[] {
  return keys.map((key) => ({
    label: t(`rooms.figures.${key}`),
    value: data ? data[key] : '—',
    context: t(`rooms.figures.${key}Help`),
    icon: ICONS[key]
  }));
}
