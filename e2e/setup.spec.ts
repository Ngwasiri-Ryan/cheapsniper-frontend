import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { createAccount, field, firstSignIn, openStudents, openRooms } from './accounts';

const run = Date.now().toString(36);

test('set up a room, a camera and a student with consent', async ({ page }) => {
  test.setTimeout(150_000);
  await firstSignIn(page, `setup-${run}`, createAccount(`setup-${run}`, `Setup ${run}`, 'ADMIN'));

  await openRooms(page, 'Rooms');
  await page.getByRole('button', { name: 'New room' }).click();
  await page.getByLabel(field('Building')).fill('Main');
  await page.getByLabel(field('Room')).fill(run);
  await page.getByRole('dialog').getByLabel(field('Seats')).fill('30');
  await page.getByRole('button', { name: 'Add room' }).click();
  await page.getByRole('row', { name: run }).getByRole('link', { name: '0 cameras' }).click();

  await page.getByRole('button', { name: 'New camera' }).click();
  await page.getByLabel(field('Label')).fill('Front');
  await page.getByLabel(field('IP address')).fill('8.8.8.8');
  await page.getByRole('button', { name: 'Add camera' }).click();
  await expect(page.getByText('IP address on the exam network')).toBeVisible();
  await page.getByLabel(field('IP address')).fill('192.168.1.20');
  await page.getByLabel(field('Camera password (optional)')).fill('camera-secret');
  await page.getByRole('button', { name: 'Add camera' }).click();
  await expect(page.getByRole('row', { name: 'Front' })).toContainText('rtsp://192.168.1.20:8080');

  // No camera is at that address: the test says so, after setup mode is on.
  await page.getByRole('button', { name: 'Open menu Front' }).click();
  await page.getByRole('menuitem', { name: 'Test connection' }).click();
  await expect(page.getByText('Start setup mode first.')).toBeVisible();
  await page.getByRole('button', { name: 'Start setup mode' }).click();
  await expect(page.getByRole('status')).toContainText('Setup mode is on');
  await page.getByRole('button', { name: 'Open menu Front' }).click();
  await page.getByRole('menuitem', { name: 'Test connection' }).click();
  await expect(page.getByText(/cannot be reached|did not answer/)).toBeVisible({ timeout: 20_000 });

  await openStudents(page);
  await page.getByRole('button', { name: 'New student' }).click();
  await page.getByLabel(field('Matricule')).fill(`e2e-${run}`);
  await page.getByLabel(field('Full name')).fill(`Demo ${run}`);
  await page.getByRole('button', { name: 'Add student' }).click();
  await page.getByRole('link', { name: `Demo ${run}` }).click();
  await page.getByRole('tab', { name: 'Photos and consent' }).click();
  await page.getByRole('button', { name: 'Record consent' }).click();
  await expect(page.getByRole('button', { name: 'Withdraw consent' })).toBeVisible();
  // A picture without a face is refused; a drawn (invented) face is accepted.
  await page.getByRole('checkbox', { name: /ID card/ }).check();
  const picture = { name: 'f.png', mimeType: 'image/png', buffer: await page.screenshot() };
  await page.getByLabel('Add Front photo').setInputFiles(picture);
  await expect(page.getByText('No face was found in the picture.')).toBeVisible({ timeout: 20_000 });
  await page
    .getByLabel('Add Front photo')
    .setInputFiles(fileURLToPath(new URL('fixtures/drawn-face.jpg', import.meta.url)));
  await expect(page.getByText('Accepted', { exact: true })).toBeVisible({ timeout: 20_000 });
  const shown = page.getByRole('img', { name: `Front photo of Demo ${run}` });
  await expect(shown).toBeVisible();
  await expect
    .poll(() => shown.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByLabel(field('Programme (optional)')).fill('Computer Science');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();
  await page.getByRole('tab', { name: 'Overview' }).click();
  await expect(page.getByRole('group', { name: 'Details' })).toContainText('Computer Science');

  // Import: look first, then apply.
  await openStudents(page);
  await page.getByRole('link', { name: 'Import students' }).click();
  const csv = `matricule,full_name,programme\nimp-${run},Imported ${run},Physics\nx,Short,\n`;
  await page
    .getByLabel('CSV file')
    .setInputFiles({ name: 's.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
  await expect(page.getByRole('status')).toContainText('1 to add');
  await expect(page.getByRole('list', { name: 'Rows left out' })).toContainText('invalid matricule');
  await page.getByRole('button', { name: 'Import 1 students' }).click();
  await expect(page.getByRole('status')).toContainText('1 added');
});
