import { expect, test } from '@playwright/test'

test('the status page loads over TLS and reports the system ready', async ({ page }) => {
  const problems: string[] = []
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) problems.push(message.text())
  })
  const response = await page.goto('/status')
  expect(response?.status()).toBe(200)
  await expect(page.getByRole('heading', { name: 'CheatSniper' })).toBeVisible()
  await expect(page.getByRole('status')).toContainText('The system is ready.')
  // Nothing may be blocked by the content security policy.
  expect(problems).toEqual([])
})

test('security headers are sent', async ({ request }) => {
  const headers = (await request.get('/')).headers()
  expect(headers['content-security-policy']).toContain("default-src 'self'")
  expect(headers['x-content-type-options']).toBe('nosniff')
  expect(headers['x-frame-options']).toBe('DENY')
  expect(headers['referrer-policy']).toBe('no-referrer')
  expect(headers['server']).toBeUndefined()
})

test('internal routes and metrics are not published', async ({ request }) => {
  expect((await request.get('/api/v1/internal/assignments')).status()).toBe(404)
  expect((await request.get('/metrics')).status()).toBe(404)
})
