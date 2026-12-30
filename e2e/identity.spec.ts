import { expect, test } from '@playwright/test';
import { createAccount, field, firstSignIn, signOut } from './accounts';

const run = Date.now().toString(36);

test('sign in, create a user, and have a second person approve the role', async ({ browser }) => {
  // Two people, two first sign-ins and two commands in the container.
  test.setTimeout(150_000);
  const admin = await (await browser.newContext({ ignoreHTTPSErrors: true })).newPage();
  const officer = await (await browser.newContext({ ignoreHTTPSErrors: true })).newPage();
  const blocked: string[] = [];
  admin.on('console', (m) => m.text().includes('Content Security Policy') && blocked.push(m.text()));

  const adminPassword = createAccount(`admin-${run}`, `Admin ${run}`, 'ADMIN');
  const officerPassword = createAccount(`officer-${run}`, `Officer ${run}`, 'OFFICER');
  const reviewer = `Reviewer ${run}`;

  await firstSignIn(admin, `admin-${run}`, adminPassword);
  await admin.getByRole('link', { name: 'Users' }).click();
  await admin.getByRole('button', { name: 'New user' }).click();
  await admin.getByLabel(field('Username')).fill(`reviewer-${run}`);
  await admin.getByLabel(field('Full name')).fill(reviewer);
  await admin.getByRole('checkbox', { name: 'Reviewer' }).check();
  await admin.getByRole('button', { name: 'Create user' }).click();
  await expect(admin.getByText(`One-time password for ${reviewer}`)).toBeVisible();

  await firstSignIn(officer, `officer-${run}`, officerPassword);
  await officer.getByRole('link', { name: 'Users' }).click();
  await officer.getByLabel('Search by name').fill(reviewer);
  await officer.getByRole('button', { name: 'Approve Reviewer' }).click();
  await expect(officer.getByRole('button', { name: 'Approve Reviewer' })).toHaveCount(0);

  // A reload keeps the session; the audit log shows who approved.
  await admin.getByRole('link', { name: 'Audit log' }).click();
  await expect(admin.getByRole('heading', { name: 'Audit log' })).toBeVisible();
  await admin.reload();
  await admin.getByLabel('Filter by action').fill('user.role_approved');
  await expect(admin.getByRole('cell', { name: `Officer ${run}` }).first()).toBeVisible();

  await admin.getByRole('link', { name: 'My account' }).click();
  await expect(admin.getByText('this device')).toBeVisible();
  // An officer has no audit log, however the address is reached.
  await officer.goto('/dashboard/audit');
  await expect(officer.getByText('Access restricted')).toBeVisible();

  await signOut(admin, `Admin ${run}`);
  await admin.goto('/dashboard/users');
  await expect(admin.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  expect(blocked).toEqual([]);
});
