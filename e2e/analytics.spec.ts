import { expect, test } from '@playwright/test';
import { createAccount, firstSignIn, openArea } from './accounts';

const run = Date.now().toString(36);

test('an officer sees the planning charts', async ({ page }) => {
  await firstSignIn(page, `ana-${run}`, createAccount(`ana-${run}`, `Ana ${run}`, 'OFFICER'));
  await openArea(page, 'Analytics', 'Enrolment');
  await expect(page.getByRole('heading', { name: 'Enrolment' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Enrolment readiness' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Consent status' })).toBeVisible();
  await openArea(page, 'Analytics', 'Exam day');
  await expect(page.getByRole('group', { name: 'Busiest exam times' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Camera status' })).toBeVisible();
});
