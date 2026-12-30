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
