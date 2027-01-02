import { expect, test } from '@playwright/test';
import { createAccount, field, firstSignIn, signOut, openStudents, openRooms, openArea } from './accounts';

const run = Date.now().toString(36);

/** A local date and time a few minutes from now, as the input wants it. */
function soon() {
  const at = new Date(Date.now() + 10 * 60_000);
  return new Date(at.getTime() - at.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

test('an observation becomes a case, is decided and the student is told (UC-08, 09, 11, 17, 19)', async ({
  page
}) => {
  test.setTimeout(420_000);
  const admin = createAccount(`revadmin-${run}`, `Admin ${run}`, 'ADMIN');
  const officer = createAccount(`revofficer-${run}`, `Officer ${run}`, 'OFFICER');
  const second = createAccount(`revsecond-${run}`, `Second ${run}`, 'OFFICER');
  createAccount(`revguard-${run}`, `Watch ${run}`, 'INVIGILATOR');
  const reviewer = createAccount(`revjudge-${run}`, `Judge ${run}`, 'REVIEWER');
  const panel = page.getByRole('dialog');

  await firstSignIn(page, `revadmin-${run}`, admin);
  await openRooms(page, 'Rooms');
  await page.getByRole('button', { name: 'New room' }).click();
  await page.getByLabel(field('Building')).fill('Review');
  await page.getByLabel(field('Room')).fill(run);
  await panel.getByLabel(field('Seats')).fill('5');
  await page.getByRole('button', { name: 'Add room' }).click();
  await expect(page.getByRole('cell', { name: run, exact: true })).toBeVisible();
  await signOut(page, `Admin ${run}`);

  // The officer plans an exam and starts its room.
  await firstSignIn(page, `revofficer-${run}`, officer);
  await openStudents(page);
  await page.getByRole('button', { name: 'New student' }).click();
  await page.getByLabel(field('Matricule')).fill(`rev-${run}`);
  await page.getByLabel(field('Full name')).fill(`Candidate ${run}`);
  await page.getByRole('button', { name: 'Add student' }).click();
  await openArea(page, 'Exams', 'All exams');
  await page.getByRole('link', { name: 'New exam' }).click();
  await page.getByLabel(field('Course code')).fill(`V-${run}`.slice(0, 20));
  await page.getByLabel(field('Course name')).fill('Reviewing');
  await page.getByLabel(field('Date and start time')).fill(soon());
  await page.getByRole('button', { name: 'Save draft and continue' }).click();
  const saved = page.getByRole('status').filter({ hasText: 'All changes saved' });
  await page.getByRole('checkbox', { name: new RegExp(`Review ${run}`) }).check();
  await expect(saved).toBeVisible();
  await page.getByRole('button', { name: /3\. Students/ }).click();
  await page.getByRole('checkbox', { name: new RegExp(`Candidate ${run}`) }).check();
  await expect(saved).toBeVisible();
  await page.getByRole('button', { name: /4\. Invigilators/ }).click();
  await page.getByRole('checkbox', { name: `Watch ${run}` }).check();
  await expect(saved).toBeVisible();
  await page.getByRole('button', { name: /5\. Rules and check/ }).click();
  await page.getByRole('button', { name: 'Schedule exam' }).click();
  await page.getByRole('button', { name: 'Save and finish' }).click();
  const room = page.getByRole('group', { name: `Review ${run}` });
  await room.getByRole('button', { name: 'Start room' }).click();
  await panel.getByRole('button', { name: 'Start anyway' }).click();
  await expect(room).toContainText('Running');
  await room.getByRole('link', { name: 'Watch live' }).click();

  // A break, recorded and ended.
  const attendance = page.getByRole('region', { name: 'Attendance' });
  await attendance.getByRole('button', { name: `Edit Candidate ${run}` }).click();
  await panel.getByLabel('Reason').fill('card checked');
  await panel.getByRole('button', { name: 'Save' }).click();
  await attendance.getByRole('button', { name: `Left the room: Candidate ${run}` }).click();
  await panel.getByLabel('Reason').fill('toilet');
  await panel.getByRole('button', { name: 'Save' }).click();
  await expect(attendance).toContainText('Out since');
  await attendance.getByRole('button', { name: `Returned: Candidate ${run}` }).click();
  await expect(attendance).not.toContainText('Out since');

  // Two things noted by hand: one is dismissed, one becomes a case.
  const alerts = page.getByRole('region', { name: 'Alerts' });
  async function note(kind: string, text: string) {
    await alerts.getByRole('button', { name: 'Note what you saw' }).click();
    await panel
      .getByLabel('Student')
      .selectOption({ label: `Candidate ${run} (REV-${run.toUpperCase()})` });
    await panel.getByLabel('Kind').selectOption(kind);
    await panel.getByLabel('Severity').selectOption('HIGH');
    await panel.getByLabel('What you saw').fill(text);
    await panel.getByRole('button', { name: 'Save' }).click();
    await expect(panel).toBeHidden();
  }
  await note('OTHER', 'A paper was passed.');
  await note('PHONE', 'A phone under the desk.');
  await expect(alerts).toContainText('Alerts (2)');

  await alerts.getByRole('button', { name: /Observation noted/ }).click();
  await panel.getByRole('button', { name: 'Acknowledge' }).click();
  await expect(panel).toContainText('took the alert');
  await panel.getByRole('button', { name: 'Dismiss' }).click();
  await panel.getByLabel('Note (required for a serious alert)').fill('It was a blank sheet.');
  await panel.getByRole('button', { name: 'Dismiss' }).click();
  await expect(panel).toContainText('Waiting for another officer');
  await expect(panel.getByRole('button', { name: 'Second look' })).toBeHidden();
  await page.keyboard.press('Escape');

  await alerts.getByRole('button', { name: /Phone noted by staff/ }).click();
  await panel.getByRole('button', { name: 'Escalate' }).click();
  await panel.getByLabel('What happened').fill('Phone used during the exam.');
  await panel.getByRole('button', { name: 'Escalate' }).click();
  await expect(panel).toContainText('In a case');
  await page.keyboard.press('Escape');

  // The officer who opened the case gives it to the reviewer.
  await openArea(page, 'Cases', 'All cases');
  await page.getByRole('link', { name: /INC-/ }).first().click();
  await page.getByRole('button', { name: 'Assign reviewer' }).click();
  await panel.getByLabel('Reviewer').selectOption({ label: `Judge ${run}` });
  await panel.getByRole('button', { name: 'Assign reviewer' }).click();
  await expect(page.getByText('With a reviewer')).toBeVisible();
  await page.getByRole('button', { name: 'Legal hold' }).click();
  await panel.getByLabel('Reason').fill('complaint received');
  await panel.getByRole('button', { name: 'Legal hold' }).click();
  await expect(page.getByRole('button', { name: 'Ask to release the hold' })).toBeVisible();
  await signOut(page, `Officer ${run}`);

  // A second officer looks at the dismissal.
  await firstSignIn(page, `revsecond-${run}`, second);
  await openArea(page, 'Alerts', 'Queue');
  await page.getByRole('button', { name: /Waiting for a second look/ }).click();
  await page
    .getByRole('row', { name: new RegExp(`Candidate ${run}`) })
    .getByRole('button')
    .click();
  await panel.getByRole('button', { name: 'Second look' }).click();
  await panel.getByRole('button', { name: 'Save' }).click();
  await expect(panel).toContainText('agreed with the dismissal');
  await page.keyboard.press('Escape');
  await signOut(page, `Second ${run}`);

  await firstSignIn(page, `revjudge-${run}`, reviewer);
  await expect(page.getByRole('group', { name: 'Open cases' })).toContainText('1');
  await openArea(page, 'Cases', 'All cases');
  await page.getByRole('link', { name: /INC-/ }).click();
  await expect(page.getByRole('button', { name: 'Assign reviewer' })).toBeHidden();
  await page.getByRole('radio', { name: 'Confirmed' }).check();
  await page.getByLabel(/Justification/).fill('The invigilator saw a phone in use under the desk.');
  await page.getByRole('button', { name: 'Record decision' }).click();
  await expect(page.getByText('Decided', { exact: true })).toBeVisible();
  await signOut(page, `Judge ${run}`);

  await page.getByLabel(field('Username')).fill(`revofficer-${run}`);
  await page.getByLabel(field('Password')).fill('a long e2e passphrase');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
  await openArea(page, 'Cases', 'All cases');
  await page.getByRole('link', { name: /INC-/ }).first().click();
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Letter handed to the student' }).click();
  expect((await download).suggestedFilename()).toMatch(/^INC-.*\.pdf$/);
  await expect(page.getByText(/may appeal until/)).toBeVisible();
});
