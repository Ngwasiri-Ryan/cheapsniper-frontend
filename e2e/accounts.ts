import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { expect, type Page } from '@playwright/test';

const COMPOSE = fileURLToPath(
  new URL('../../cheatsniper_backend/deploy/compose.yaml', import.meta.url)
);
const NEW_PASSWORD = 'a long e2e passphrase';

/** Accounts are made on the server, as at installation. Returns the one-time password. */
export function createAccount(username: string, name: string, role: string): string {
  const args = ['compose', '-f', COMPOSE, 'exec', '-T', 'api', 'python', '-m', 'app.cli'];
  args.push('create-user', username, '--name', name, '--role', role);
  const output = execFileSync('docker', args).toString();
  return output.trim().split(': ').at(-1)!;
}

/** A required field's label ends in " *". */
export const field = (label: string) =>
  new RegExp(`^${label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}( \\*)?$`);

export async function firstSignIn(page: Page, username: string, oneTime: string) {
  await page.goto('/');
  await page.getByLabel(field('Username')).fill(username);
  await page.getByLabel(field('Password')).fill(oneTime);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Choose a new password' })).toBeVisible();
  await page.getByLabel(field('Current password')).fill(oneTime);
  await page.getByLabel(field('New password')).fill(NEW_PASSWORD);
  await page.getByLabel(field('Repeat the new password')).fill(NEW_PASSWORD);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
}

export async function signOut(page: Page, name: string) {
  await page.getByRole('button', { name: new RegExp(name) }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
}

/** "Students" is a group in the sidebar: open it if it is shut, then go to the list. */
export async function openStudents(page: Page) {
  const list = page.getByRole('link', { name: 'All students', exact: true });
  if (!(await list.isVisible())) {
    await page.locator('[data-sidebar="menu-button"]', { hasText: 'Students' }).click();
  }
  await list.click();
  await expect(page.getByRole('heading', { name: 'Students', exact: true })).toBeVisible();
}

/** One of the three pages of "Rooms and cameras" in the sidebar. */
export async function openRooms(page: Page, name: 'Overview' | 'Rooms' | 'Cameras') {
  const url = { Overview: '/overview', Rooms: '', Cameras: '/cameras' }[name];
  const link = page.locator(`a[href="/dashboard/rooms${url}"][aria-label="${name}"]`);
  if (!(await link.isVisible())) {
    await page.locator('[data-sidebar="menu-button"]', { hasText: 'Rooms and cameras' }).click();
  }
  await link.click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText(name);
}

const AREAS = {
  Exams: { Overview: 'exams/overview', 'All exams': 'exams' },
  Alerts: { Overview: 'alerts/overview', Queue: 'alerts', History: 'alerts/history' },
  Cases: { Overview: 'cases/overview', 'All cases': 'cases', Appeals: 'cases/appeals' },
  Analytics: {
    Overview: 'analytics/overview',
    Enrolment: 'analytics/enrolment',
    'Exam day': 'analytics/exam-day'
  },
  Users: { Overview: 'users/overview', 'All users': 'users', 'Role approvals': 'users/approvals' },
  'Audit log': { Overview: 'audit/overview', Log: 'audit' }
} as const;

/** One page of an area that is a group in the sidebar. */
export async function openArea<A extends keyof typeof AREAS>(
  page: Page,
  area: A,
  name: keyof (typeof AREAS)[A] & string
) {
  const url = `/dashboard/${(AREAS[area] as Record<string, string>)[name]}`;
  const link = page.locator(`a[href="${url}"][aria-label="${name}"]`);
  if (!(await link.isVisible())) {
    await page.locator('[data-sidebar="menu-button"]', { hasText: area }).click();
  }
  await link.click();
  await page.waitForURL((now) => now.pathname === url);
}
