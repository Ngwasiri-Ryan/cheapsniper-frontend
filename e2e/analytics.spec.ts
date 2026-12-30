import { expect, test } from '@playwright/test';
import { createAccount, firstSignIn } from './accounts';

const run = Date.now().toString(36);

test('an officer sees the planning charts', async ({ page }) => {
  await firstSignIn(page, `ana-${run}`, createAccount(`ana-${run}`, `Ana ${run}`, 'OFFICER'));
  await page.getByRole('link', { name: 'Analytics' }).click();
  await expect(page.getByRole('heading', { name: 'Analytics' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Enrolment readiness' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Consent status' })).toBeVisible();
  await page.getByRole('tab', { name: 'Exam day' }).click();
  await expect(page.getByRole('group', { name: 'Busiest exam times' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Camera status' })).toBeVisible();
});
