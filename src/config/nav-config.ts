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
        url: '/dashboard/exams/overview',
        icon: 'forms',
        access: ['ADMIN', 'OFFICER', 'INVIGILATOR'],
        items: [
          { title: 'menu.overview', url: '/dashboard/exams/overview' },
          { title: 'exams.all', url: '/dashboard/exams' }
        ]
      },
      {
        title: 'menu.attendance',
        url: '/dashboard/attendance/overview',
        icon: 'checks',
        access: ['ADMIN', 'OFFICER', 'INVIGILATOR'],
        items: [
          { title: 'menu.overview', url: '/dashboard/attendance/overview' },
          {
            title: 'attendanceArea.records',
            url: '/dashboard/attendance/records',
            access: ['OFFICER', 'INVIGILATOR']
          },
          { title: 'attendanceArea.programmes', url: '/dashboard/attendance/programmes' },
          {
            title: 'attendanceArea.byStudent',
            url: '/dashboard/attendance/students',
            access: ['OFFICER', 'INVIGILATOR']
          }
        ]
      },
      {
        title: 'menu.alerts',
        url: '/dashboard/alerts/overview',
        icon: 'notification',
        access: ['OFFICER', 'INVIGILATOR'],
        items: [
          { title: 'menu.overview', url: '/dashboard/alerts/overview' },
          { title: 'alerts.queue', url: '/dashboard/alerts' },
          { title: 'alerts.history', url: '/dashboard/alerts/history' }
        ]
      },
      {
        title: 'menu.cases',
        url: '/dashboard/cases/overview',
        icon: 'post',
        access: ['ADMIN', 'OFFICER', 'REVIEWER'],
        items: [
          { title: 'menu.overview', url: '/dashboard/cases/overview' },
          { title: 'cases.all', url: '/dashboard/cases' },
          { title: 'cases.appeals', url: '/dashboard/cases/appeals' }
        ]
      },
      {
        title: 'menu.students',
        url: '/dashboard/students/overview',
        icon: 'teams',
        access: ['ADMIN', 'OFFICER'],
        items: [
          { title: 'menu.overview', url: '/dashboard/students/overview' },
          { title: 'students.all', url: '/dashboard/students' },
          { title: 'students.import', url: '/dashboard/students/import' }
        ]
      },
      {
        title: 'menu.rooms',
        url: '/dashboard/rooms/overview',
        icon: 'workspace',
        access: ['ADMIN'],
        items: [
          { title: 'menu.overview', url: '/dashboard/rooms/overview' },
          { title: 'rooms.tab', url: '/dashboard/rooms' },
          { title: 'rooms.cameras', url: '/dashboard/rooms/cameras' }
        ]
      },
      {
        title: 'menu.analytics',
        url: '/dashboard/analytics/overview',
        icon: 'trendingUp',
        access: ['ADMIN', 'OFFICER'],
        items: [
          { title: 'menu.overview', url: '/dashboard/analytics/overview' },
          { title: 'analytics.enrolment', url: '/dashboard/analytics/enrolment' },
          { title: 'analytics.examDay', url: '/dashboard/analytics/exam-day' }
        ]
      }
    ]
  },
  {
    label: 'nav.admin',
    items: [
      {
        title: 'menu.users',
        url: '/dashboard/users/overview',
        icon: 'profile',
        access: ['ADMIN', 'OFFICER'],
        items: [
          { title: 'menu.overview', url: '/dashboard/users/overview' },
          { title: 'users.all', url: '/dashboard/users' },
          { title: 'users.approvals', url: '/dashboard/users/approvals' }
        ]
      },
      {
        title: 'menu.audit',
        url: '/dashboard/audit/overview',
        icon: 'page',
        access: ['ADMIN', 'AUDITOR'],
        items: [
          { title: 'menu.overview', url: '/dashboard/audit/overview' },
          { title: 'audit.log', url: '/dashboard/audit' }
        ]
      }
    ]
  },
  {
    label: 'nav.account',
    items: [{ title: 'menu.account', url: '/dashboard/account', icon: 'account' }]
  }
];
