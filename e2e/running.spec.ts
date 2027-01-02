import { expect, test } from '@playwright/test';
import { createAccount, field, firstSignIn, signOut } from './accounts';

const run = Date.now().toString(36);

/** A local date and time a few minutes from now, as the input wants it. */
function soon() {
  const at = new Date(Date.now() + 10 * 60_000);
  return new Date(at.getTime() - at.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

test('a room is started, paused, extended and ended (UC-07)', async ({ page }) => {
  test.setTimeout(240_000);
  const admin = createAccount(`runadmin-${run}`, `Run ${run}`, 'ADMIN');
  const officer = createAccount(`runofficer-${run}`, `Runner ${run}`, 'OFFICER');
  createAccount(`runwatch-${run}`, `Guard ${run}`, 'INVIGILATOR');

  await firstSignIn(page, `runadmin-${run}`, admin);
  await page.getByRole('link', { name: 'Rooms and cameras' }).click();
  await page.getByRole('button', { name: 'New room' }).click();
  await page.getByLabel(field('Building')).fill('Live');
  await page.getByLabel(field('Room')).fill(run);
  await page.getByRole('dialog').getByLabel(field('Seats')).fill('5');
  await page.getByRole('button', { name: 'Add room' }).click();
  await expect(page.getByRole('cell', { name: run, exact: true })).toBeVisible();

  await signOut(page, `Run ${run}`);
  await firstSignIn(page, `runofficer-${run}`, officer);
  await page.locator('[data-sidebar="menu-button"][aria-label="Students"]').click();
  await page.getByRole('button', { name: 'New student' }).click();
  await page.getByLabel(field('Matricule')).fill(`run-${run}`);
  await page.getByLabel(field('Full name')).fill(`Sitter ${run}`);
  await page.getByRole('button', { name: 'Add student' }).click();

  await page.locator('[data-sidebar="menu-button"][aria-label="Exams"]').click();
  await page.getByRole('link', { name: 'New exam' }).click();
  await page.getByLabel(field('Course code')).fill(`R-${run}`.slice(0, 20));
  await page.getByLabel(field('Course name')).fill('Running');
  await page.getByLabel(field('Date and start time')).fill(soon());
  await page.getByRole('button', { name: 'Save draft and continue' }).click();
  const saved = page.getByRole('status').filter({ hasText: 'All changes saved' });
  await page.getByRole('checkbox', { name: new RegExp(`Live ${run}`) }).check();
  await expect(saved).toBeVisible();
  await page.getByRole('button', { name: /3\. Students/ }).click();
  await page.getByRole('checkbox', { name: new RegExp(`Sitter ${run}`) }).check();
  await expect(saved).toBeVisible();
  await page.getByRole('button', { name: /4\. Invigilators/ }).click();
  await page.getByRole('checkbox', { name: `Guard ${run}` }).check();
  await expect(saved).toBeVisible();
  await page.getByRole('button', { name: /5\. Rules and check/ }).click();
  await page.getByRole('button', { name: 'Schedule exam' }).click();
  await page.getByRole('button', { name: 'Save and finish' }).click();

  const room = page.getByRole('group', { name: `Live ${run}` });
  const panel = page.getByRole('dialog');
  // Too early, by the browser's clock: said in a pop-up, not in the side panel.
  await page.clock.setFixedTime(new Date(Date.now() - 3 * 60 * 60_000));
  await room.getByRole('button', { name: 'Start room' }).click();
  await expect(panel).toContainText('cannot be started yet');
  await expect(panel).toContainText('60 minutes before');
  await panel.getByRole('button', { name: 'OK' }).click();
  await expect(panel).toBeHidden();
  await page.clock.setFixedTime(new Date());
  await room.getByRole('button', { name: 'Start room' }).click();
  await expect(panel).toContainText('This room has no camera in use.');
  await panel.getByRole('button', { name: 'Start anyway' }).click();
  await expect(room).toContainText('Running');
  await room.getByRole('link', { name: 'Watch live' }).click();
  await expect(page.getByText('This room has no camera in use.')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Alerts' })).toContainText(
    'Nothing has been observed'
  );
  // Nobody consented here, so faces are not checked and staff mark who came.
  const attendance = page.getByRole('region', { name: 'Attendance' });
  await expect(attendance).toContainText('Faces are not checked');
  await attendance.getByRole('button', { name: `Edit Sitter ${run}` }).click();
  await panel.getByLabel('Reason').fill('card checked');
  await panel.getByRole('button', { name: 'Save' }).click();
  await expect(attendance).toContainText('1 of 1 present');
  await page.getByRole('link', { name: 'Back to the exam' }).click();
  await room.getByRole('button', { name: 'Pause' }).click();
  await panel.getByLabel('Reason').fill('fire alarm');
  await panel.getByRole('button', { name: 'Pause' }).click();
  await expect(room).toContainText('Paused');
  await room.getByRole('button', { name: 'Resume' }).click();
  await expect(room).toContainText('Running');
  await room.getByRole('button', { name: 'Extend' }).click();
  await panel.getByLabel('Extra minutes').fill('15');
  await panel.getByLabel('Reason').fill('late start');
  await panel.getByRole('button', { name: 'Extend' }).click();
  await expect(page.getByText('Room extended.')).toBeVisible();
  await room.getByRole('button', { name: 'End room' }).click();
  await panel.getByRole('button', { name: 'End room' }).click();
  await expect(page.getByText('Ended', { exact: true }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start room' })).toBeHidden();
});
