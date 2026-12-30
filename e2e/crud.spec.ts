import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { createAccount, field, firstSignIn, signOut } from './accounts';

const run = Date.now().toString(36);
const face = fileURLToPath(new URL('fixtures/drawn-face.jpg', import.meta.url));

/** The side panel that is open. */
const panel = (page: Page) => page.getByRole('dialog');

async function confirmDelete(page: Page) {
  await panel(page).getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(panel(page)).toBeHidden();
}

test('every table edits and deletes its rows', async ({ page }) => {
  test.setTimeout(400_000);
  const admin = createAccount(`crud-${run}`, `Crud ${run}`, 'ADMIN');
  const officer = createAccount(`crudo-${run}`, `Officer ${run}`, 'OFFICER');
  createAccount(`crudi-${run}`, `Watcher ${run}`, 'INVIGILATOR');
  await firstSignIn(page, `crud-${run}`, admin);

  // Rooms: add, edit, and a refused delete while a camera is in it.
  await page.getByRole('link', { name: 'Rooms and cameras' }).click();
  for (const name of [`A-${run}`, `B-${run}`]) {
    await page.getByRole('button', { name: 'New room' }).click();
    await panel(page).getByLabel(field('Building')).fill('Crud');
    await panel(page).getByLabel(field('Room')).fill(name);
    await panel(page).getByLabel(field('Seats')).fill('20');
    await panel(page).getByRole('button', { name: 'Add room' }).click();
    await expect(panel(page)).toBeHidden();
  }
  await page.getByLabel('Search rooms').fill(run);
  await page.getByRole('button', { name: `Edit Crud A-${run}` }).click();
  await panel(page).getByLabel(field('Seats')).fill('25');
  await panel(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('row', { name: `A-${run}` })).toContainText('25');

  // The camera registry: add to a room, move it to another, then delete it.
  await page.getByRole('tab', { name: 'Cameras' }).click();
  await page.getByRole('button', { name: 'New camera' }).click();
  await panel(page).getByRole('combobox', { name: 'Room' }).click();
  await page.getByRole('option', { name: `Crud A-${run}` }).click();
  await panel(page).getByLabel(field('Label')).fill(`Cam ${run}`);
  await panel(page).getByLabel(field('IP address')).fill('192.168.1.30');
  await panel(page).getByRole('button', { name: 'Add camera' }).click();
  await expect(panel(page)).toBeHidden();
  await page.getByLabel('Search by label or address').fill(run);
  await expect(page.getByRole('row', { name: `Cam ${run}` })).toContainText(`Crud A-${run}`);

  await page.getByRole('tab', { name: 'Rooms' }).click();
  await page.getByLabel('Search rooms').fill(run);
  await page.getByRole('button', { name: `Delete Crud A-${run}` }).click();
  await panel(page).getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('This room still has cameras or exams.')).toBeVisible();
  await panel(page).getByRole('button', { name: 'Cancel' }).click();

  await page.getByRole('tab', { name: 'Cameras' }).click();
  await page.getByRole('button', { name: `Edit Cam ${run}` }).click();
  await panel(page).getByRole('combobox', { name: 'Room' }).click();
  await page.getByRole('option', { name: `Crud B-${run}` }).click();
  await panel(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('row', { name: `Cam ${run}` })).toContainText(`Crud B-${run}`);

  // A student with three headshots.
  await page.getByRole('link', { name: 'Students' }).click();
  await page.getByRole('button', { name: 'New student' }).click();
  await panel(page).getByLabel(field('Matricule')).fill(`cr-${run}`);
  await panel(page).getByLabel(field('Full name')).fill(`Person ${run}`);
  await panel(page)
    .getByRole('checkbox', { name: /signed the consent/ })
    .check();
  await panel(page)
    .getByRole('checkbox', { name: /ID card/ })
    .check();
  for (const angle of ['Front', 'Left', 'Right']) {
    await panel(page).getByLabel(`${angle} headshot`).setInputFiles(face);
  }
  await panel(page).getByRole('button', { name: 'Add student' }).click();
  await expect(page.getByRole('heading', { name: `Person ${run}` })).toBeVisible({
    timeout: 60_000
  });
  for (const angle of ['Front', 'Left', 'Right']) {
    const picture = page.getByRole('img', { name: `${angle} photo of Person ${run}` });
    await expect(picture).toBeVisible();
    await expect
      .poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
  }
  const details = page.getByRole('group', { name: 'Details' });
  await expect(details).toContainText('3/3');
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await panel(page).getByLabel(field('Full name')).fill(`Renamed ${run}`);
  await panel(page).getByRole('button', { name: 'Save' }).click();
  await expect(details).toContainText(`Renamed ${run}`);

  // From the list too.
  await page.locator('[data-sidebar="menu-button"][aria-label="Students"]').click();
  await page.getByLabel('Search by name or matricule').fill(run);
  await page.getByRole('button', { name: `Edit Renamed ${run}` }).click();
  await panel(page).getByLabel(field('Programme (optional)')).fill('Physics');
  await panel(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('row', { name: `Renamed ${run}` })).toContainText('Physics');

  // Users: an unused account can be edited and deleted.
  await page.getByRole('link', { name: 'Users' }).click();
  await page.getByRole('button', { name: 'New user' }).click();
  await panel(page).getByLabel(field('Username')).fill(`spare-${run}`);
  await panel(page).getByLabel(field('Full name')).fill(`Spare ${run}`);
  await panel(page).getByRole('button', { name: 'Create user' }).click();
  await expect(panel(page)).toBeHidden();
  await page.getByLabel('Search by name').fill(`Spare ${run}`);
  await page.getByRole('button', { name: `Edit Spare ${run}` }).click();
  await panel(page).getByLabel(field('Full name')).fill(`Extra ${run}`);
  await panel(page).getByRole('button', { name: 'Save' }).click();
  await expect(panel(page)).toBeHidden();
  await page.getByLabel('Search by name').fill(`Extra ${run}`);
  await page.getByRole('button', { name: `Delete Extra ${run}` }).click();
  await confirmDelete(page);
  await expect(page.getByRole('cell', { name: `Extra ${run}` })).toBeHidden();

  // An officer plans an exam with the student in it.
  await signOut(page, `Crud ${run}`);
  await firstSignIn(page, `crudo-${run}`, officer);
  await page.locator('[data-sidebar="menu-button"][aria-label="Exams"]').click();
  await page.getByRole('link', { name: 'New exam' }).click();
  await page.getByLabel(field('Course code')).fill(`K-${run}`.slice(0, 20));
  await page.getByLabel(field('Course name')).fill('Deletion');
  await page.getByLabel(field('Date and start time')).fill('2032-03-01T09:00');
  await page.getByRole('button', { name: 'Save draft and continue' }).click();
  await page.getByRole('checkbox', { name: new RegExp(`Crud B-${run}`) }).check();
  await expect(page.getByRole('status')).toHaveText('All changes saved');
  await page.getByRole('button', { name: /3\. Students/ }).click();
  await page.getByLabel('Search by name or matricule').fill(run);
  await page.getByRole('checkbox', { name: new RegExp(`Renamed ${run}`) }).check();
  await expect(page.getByRole('heading', { name: '1 student enrolled' })).toBeVisible();

  // Exam detail: its rooms and its students.
  await page.getByRole('link', { name: 'View this exam' }).click();
  await page.getByRole('button', { name: `Edit Crud B-${run}` }).click();
  await panel(page)
    .getByRole('checkbox', { name: `Watcher ${run}` })
    .check();
  await expect(panel(page).getByRole('status')).toHaveText('All changes saved');
  await panel(page).getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('row', { name: `B-${run}` })).toContainText(`Watcher ${run}`);
  await page.getByRole('tab', { name: 'Students' }).click();
  await page.getByRole('button', { name: `Edit Renamed ${run}` }).click();
  await panel(page).getByLabel('Extra time in minutes').fill('15');
  await panel(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('row', { name: `Renamed ${run}` })).toContainText('+15 minutes');
  await page.getByRole('button', { name: `Delete Renamed ${run}` }).click();
  await confirmDelete(page);
  await expect(page.getByRole('row', { name: `Renamed ${run}` })).toBeHidden();
  await page.getByRole('tab', { name: 'Rooms' }).click();
  await page.getByRole('button', { name: `Delete Crud B-${run}` }).click();
  await confirmDelete(page);
  await expect(page.getByRole('cell', { name: `Crud B-${run}` })).toBeHidden();

  // The exam itself, from the list: edit, then delete.
  await page.locator('[data-sidebar="menu-button"][aria-label="Exams"]').click();
  await page.getByLabel('Search by course').fill(`K-${run}`.slice(0, 20));
  await page.getByRole('button', { name: /^Edit K-/ }).click();
  await panel(page).getByLabel(field('Course name')).fill('Removal');
  await panel(page).getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('row', { name: /Removal/ })).toBeVisible();
  await page.getByRole('button', { name: /^Delete K-/ }).click();
  await confirmDelete(page);
  await expect(page.getByRole('row', { name: /Removal/ })).toBeHidden();

  // The student, erased from the list: the matricule has to be typed.
  await page.getByRole('link', { name: 'Students' }).click();
  await page.getByLabel('Search by name or matricule').fill(run);
  await page.getByRole('button', { name: `Delete Renamed ${run}` }).click();
  const erase = panel(page).getByRole('button', { name: 'Delete', exact: true });
  await panel(page).getByLabel('Reason').fill('asked to be removed');
  await expect(erase).toBeDisabled();
  await panel(page)
    .getByLabel(/to confirm/)
    .fill(`CR-${run.toUpperCase()}`);
  await confirmDelete(page);
  await expect(page.getByRole('row', { name: `Renamed ${run}` })).toBeHidden();

  // The administrator removes the camera and both rooms.
  await signOut(page, `Officer ${run}`);
  await page.getByLabel(field('Username')).fill(`crud-${run}`);
  await page.getByLabel(field('Password')).fill('a long e2e passphrase');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('link', { name: 'Rooms and cameras' }).click();
  await page.getByRole('tab', { name: 'Cameras' }).click();
  await page.getByLabel('Search by label or address').fill(run);
  await page.getByRole('button', { name: `Delete Cam ${run}` }).click();
  await confirmDelete(page);
  await page.getByRole('tab', { name: 'Rooms' }).click();
  await page.getByLabel('Search rooms').fill(run);
  for (const name of [`A-${run}`, `B-${run}`]) {
    await page.getByRole('button', { name: `Delete Crud ${name}` }).click();
    await confirmDelete(page);
  }
  await expect(page.getByRole('row', { name: run })).toBeHidden();
});

test('long lists are paged', async ({ page }) => {
  await firstSignIn(page, `page-${run}`, createAccount(`page-${run}`, `Pager ${run}`, 'ADMIN'));
  await page.getByRole('link', { name: 'Audit log' }).click();
  await page.getByLabel('Rows per page').selectOption('5');
  await expect(page.locator('tbody tr')).toHaveCount(5);
  const first = await page.locator('tbody tr').first().innerText();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(page.getByRole('navigation', { name: 'Pages' })).toHaveText('Page 2');
  await expect(page.locator('tbody tr').first()).not.toHaveText(first);
  await page.getByRole('button', { name: 'Previous' }).click();
  await expect(page.getByRole('navigation', { name: 'Pages' })).toHaveText('Page 1');
});
