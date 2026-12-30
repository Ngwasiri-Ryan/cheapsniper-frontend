import type { NavGroup } from '@/types';

/**
 * The sidebar and the command bar (project.md 16.4), limited to the screens that exist.
 * Titles are translation keys. No `access` means everyone.
 */
export const navGroups: NavGroup[] = [
  {
    label: 'nav.main',
    items: [
      { title: 'menu.overview', url: '/dashboard/overview', icon: 'dashboard' },
      {
        title: 'menu.exams',
        url: '/dashboard/exams',
        icon: 'forms',
        access: ['ADMIN', 'OFFICER', 'INVIGILATOR']
      },
      {
        title: 'menu.students',
        url: '/dashboard/students',
        icon: 'teams',
        access: ['ADMIN', 'OFFICER']
      },
      { title: 'menu.rooms', url: '/dashboard/rooms', icon: 'workspace', access: ['ADMIN'] },
      {
        title: 'menu.analytics',
        url: '/dashboard/analytics',
        icon: 'trendingUp',
        access: ['ADMIN', 'OFFICER']
      }
    ]
  },
  {
    label: 'nav.admin',
    items: [
      {
        title: 'menu.users',
        url: '/dashboard/users',
        icon: 'profile',
        access: ['ADMIN', 'OFFICER']
      },
      {
        title: 'menu.audit',
        url: '/dashboard/audit',
        icon: 'page',
        access: ['ADMIN', 'AUDITOR']
      }
    ]
  },
  {
    label: 'nav.account',
    items: [{ title: 'menu.account', url: '/dashboard/account', icon: 'account' }]
  }
];
