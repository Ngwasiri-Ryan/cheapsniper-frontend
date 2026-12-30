import { defineConfig } from '@playwright/test';

// E2E_BASE_URL points at a running system, e.g. https://localhost:8443 (its certificate is local).
export default defineConfig({
  testDir: 'e2e',
  retries: 0,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'https://localhost:8443',
    ignoreHTTPSErrors: true
  }
});
