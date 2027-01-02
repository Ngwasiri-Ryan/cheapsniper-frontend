import { expect, test, type Page } from '@playwright/test';
import { createAccount, field, firstSignIn, openStudents, signOut, openArea } from './accounts';

const run = Date.now().toString(36);

/** What the sidebar offers, in order. */
const menu = (page: Page) =>
  page.locator('[data-slot="sidebar-content"] [data-sidebar="menu-button"]');

test('each role is shown only what it may use (project.md 4.3)', async ({ page }) => {
  test.setTimeout(240_000);
  const admin = createAccount(`rladmin-${run}`, `Admin ${run}`, 'ADMIN');
  const officer = createAccount(`rlofficer-${run}`, `Officer ${run}`, 'OFFICER');
  const guard = createAccount(`rlguard-${run}`, `Guard ${run}`, 'INVIGILATOR');
  const judge = createAccount(`rljudge-${run}`, `Judge ${run}`, 'REVIEWER');
  const tab = (name: string) => page.getByRole('tab', { name, exact: true });

  await firstSignIn(page, `rladmin-${run}`, admin);
  await expect(menu(page)).toHaveText([
    'Overview',
    'Exams',
    'Attendance',
    'Cases',
    'Students',
    'Rooms and cameras',
    'Analytics',
    'Users',
    'Audit log',
    'My account'
  ]);
  await openArea(page, 'Exams', 'All exams');
  await expect(page.getByRole('heading', { name: 'Exams' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'New exam' })).toHaveCount(0);

  // An administrator has attendance totals, and no way to anybody's record.
  const records = page.getByRole('link', { name: 'Records', exact: true });
  const group = page.locator('[data-sidebar="menu-button"]', { hasText: 'Attendance' });
  await group.click();
  await expect(page.getByRole('link', { name: 'By programme', exact: true })).toBeVisible();
  await expect(records).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'By student', exact: true })).toHaveCount(0);

  await openStudents(page);
  await page.getByRole('button', { name: 'New student' }).click();
  await page.getByLabel(field('Matricule')).fill(`rl-${run}`);
  await page.getByLabel(field('Full name')).fill(`Role ${run}`);
  await page.getByRole('button', { name: 'Add student' }).click();
  await page.getByRole('link', { name: `Role ${run}` }).click();
  await expect(tab('Cases')).toBeVisible();
  await expect(tab('Alerts')).toHaveCount(0);
  await expect(tab('Attendance')).toHaveCount(0);
  await signOut(page, `Admin ${run}`);

  await firstSignIn(page, `rlofficer-${run}`, officer);
  // No tile for cameras, which only an administrator looks after.
  await expect(page.getByRole('group', { name: 'Students', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Cameras', exact: true })).toHaveCount(0);
  await openArea(page, 'Users', 'Overview');
  await expect(page.getByRole('group', { name: 'Awaiting approval', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Never signed in', exact: true })).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Sign-ins per week', exact: true })).toHaveCount(0);
  await expect(menu(page)).toHaveText([
    'Overview',
    'Exams',
    'Attendance',
    'Alerts',
    'Cases',
    'Students',
    'Analytics',
    'Users',
    'My account'
  ]);
  await page.locator('[data-sidebar="menu-button"]', { hasText: 'Attendance' }).click();
  await page.getByRole('link', { name: 'Records', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Records' })).toBeVisible();
  await openStudents(page);
  await page.getByRole('link', { name: `Role ${run}` }).click();
  await expect(tab('Alerts')).toBeVisible();
  await expect(tab('Attendance')).toBeVisible();
  await signOut(page, `Officer ${run}`);

  await firstSignIn(page, `rlguard-${run}`, guard);
  await expect(page.getByRole('group', { name: 'My rooms today', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Exams', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Students', exact: true })).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Staff', exact: true })).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Buildings', exact: true })).toHaveCount(0);
  await expect(menu(page)).toHaveText(['Overview', 'Exams', 'Attendance', 'Alerts', 'My account']);
  // An invigilator has the figures of their rooms, and none of the office's graphs.
  await openArea(page, 'Exams', 'Overview');
  await expect(page.getByRole('group', { name: 'Running now' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Exams per week' })).toHaveCount(0);
  await openArea(page, 'Alerts', 'Overview');
  await expect(page.getByRole('group', { name: 'Alerts per week' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'What alerts come to' })).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Waiting for a second look' })).toHaveCount(0);
  await openArea(page, 'Alerts', 'Queue');
  await expect(page.getByRole('button', { name: /Waiting for a second look/ })).toHaveCount(0);
  await signOut(page, `Guard ${run}`);

  await firstSignIn(page, `rljudge-${run}`, judge);
  await expect(menu(page)).toHaveText(['Overview', 'Cases', 'My account']);
  await openArea(page, 'Cases', 'Overview');
  await expect(page.getByRole('group', { name: 'Age of open cases' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Opened and decided per month' })).toHaveCount(0);
});
