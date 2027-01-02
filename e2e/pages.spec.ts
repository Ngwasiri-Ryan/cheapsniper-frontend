import { expect, test, type Page } from '@playwright/test';
import { createAccount, firstSignIn } from './accounts';

const run = Date.now().toString(36);

type Role = 'ADMIN' | 'OFFICER' | 'INVIGILATOR' | 'REVIEWER' | 'AUDITOR';
const ALL: Role[] = ['ADMIN', 'OFFICER', 'INVIGILATOR', 'REVIEWER', 'AUDITOR'];
const OFFICE: Role[] = ['ADMIN', 'OFFICER'];
const WATCH: Role[] = ['OFFICER', 'INVIGILATOR'];
const PLAN: Role[] = ['ADMIN', 'OFFICER', 'INVIGILATOR'];
const REVIEW: Role[] = ['ADMIN', 'OFFICER', 'REVIEWER'];

/** Every page of the sidebar and who may open it (project.md 4.3). */
const PAGES: Record<string, Role[]> = {
  overview: ALL,
  'exams/overview': PLAN,
  exams: PLAN,
  'attendance/overview': PLAN,
  'attendance/programmes': PLAN,
  'attendance/records': WATCH,
  'attendance/students': WATCH,
  'alerts/overview': WATCH,
  alerts: WATCH,
  'alerts/history': WATCH,
  'cases/overview': REVIEW,
  cases: REVIEW,
  'cases/appeals': REVIEW,
  'students/overview': OFFICE,
  students: OFFICE,
  'students/import': OFFICE,
  'rooms/overview': ['ADMIN'],
  rooms: ['ADMIN'],
  'rooms/cameras': ['ADMIN'],
  'analytics/overview': OFFICE,
  'analytics/enrolment': OFFICE,
  'analytics/exam-day': OFFICE,
  'users/overview': OFFICE,
  users: OFFICE,
  'users/approvals': OFFICE,
  'audit/overview': ['ADMIN', 'AUDITOR'],
  audit: ['ADMIN', 'AUDITOR'],
  account: ALL
};

async function settle(page: Page) {
  // Screens that poll are never quiet for long; a short wait is enough.
  await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {});
}

/** Anything sticking out to the right that cannot be scrolled to inside its own box. */
const spill = (page: Page) =>
  page.evaluate(() => {
    const contained = (element: Element) => {
      for (let at = element.parentElement; at && at !== document.body; at = at.parentElement) {
        const flow = getComputedStyle(at).overflowX;
        if (flow !== 'visible' && at.getBoundingClientRect().right <= innerWidth + 1) return true;
      }
      return false;
    };
    const found = [...document.querySelectorAll('main *')].find((element) => {
      const box = element.getBoundingClientRect();
      return box.width > 0 && box.right > innerWidth + 1 && !contained(element);
    });
    return found ? `${found.tagName} ${found.textContent?.slice(0, 40)}` : null;
  });

for (const role of ALL) {
  test(`every page for ${role.toLowerCase()}: light, dark and phone`, async ({ page }) => {
    test.setTimeout(600_000);
    const problems: string[] = [];
    let current = '';
    let allowed = true;
    // A page a role may open asks for nothing it may not have, and nothing fails.
    page.on('response', (response) => {
      if (allowed && current && response.url().includes('/api/') && response.status() >= 400) {
        problems.push(`${current}: ${response.status()} ${new URL(response.url()).pathname}`);
      }
    });
    page.on('pageerror', (error) => problems.push(`${current}: ${error.message}`));

    const user = `pg${role.slice(0, 3).toLowerCase()}-${run}`;
    await firstSignIn(page, user, createAccount(user, `Pages ${role} ${run}`, role));

    for (const mode of ['light', 'dark', 'phone'] as const) {
      await page.emulateMedia({ colorScheme: mode === 'dark' ? 'dark' : 'light' });
      await page.setViewportSize(
        mode === 'phone' ? { width: 390, height: 844 } : { width: 1440, height: 900 }
      );
      for (const [path, roles] of Object.entries(PAGES)) {
        allowed = roles.includes(role);
        // What is forbidden is checked once.
        if (!allowed && mode !== 'light') continue;
        current = `${mode} ${path}`;
        await page.goto(`/dashboard/${path}`);
        await settle(page);
        const restricted = page.getByText('Access restricted');
        if (!allowed) {
          if (!(await restricted.isVisible())) problems.push(`${current}: not restricted`);
          continue;
        }
        if (await restricted.isVisible()) problems.push(`${current}: restricted`);
        await page
          .locator('h1')
          .first()
          .waitFor({ state: 'attached', timeout: 20_000 })
          .catch(() => problems.push(`${current}: no heading`));
        if (mode === 'phone') {
          const out = await spill(page);
          if (out) problems.push(`${current}: wider than the screen: ${out}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });
}
