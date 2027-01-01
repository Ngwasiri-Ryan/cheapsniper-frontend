'use client';

import { usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';

// Segments with a name of their own; anything else is a record.
const NAMES: Record<string, string> = {
  overview: 'menu.overview',
  analytics: 'menu.analytics',
  exams: 'menu.exams',
  students: 'menu.students',
  rooms: 'menu.rooms',
  users: 'menu.users',
  audit: 'menu.audit',
  account: 'menu.account',
  new: 'exams.new',
  import: 'imports.heading',
  edit: 'common.edit'
};

export function useBreadcrumbs() {
  const { t } = useTranslation();
  const segments = usePathname().split('/').filter(Boolean).slice(1);
  // The live view has no list of its own, and its addresses are ids: its rooms are reached
  // from their exams.
  if (segments[0] === 'live') {
    const room = [
      { title: t('menu.exams'), link: '/dashboard/exams' },
      { title: t('live.heading'), link: `/dashboard/live/${segments[1]}` }
    ];
    return segments.length > 2 ? [...room, { title: t('live.camera'), link: '' }] : room;
  }
  return segments.map((segment, index) => ({
    title: t(NAMES[segment] ?? 'common.details'),
    link: `/dashboard/${segments.slice(0, index + 1).join('/')}`
  }));
}
