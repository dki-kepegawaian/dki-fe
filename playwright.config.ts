import { defineConfig, devices } from '@playwright/test';
import { API_URL, APP_URL } from './e2e/support/env';

const { port } = new URL(APP_URL);

export default defineConfig({
  testDir: './e2e/specs',
  outputDir: './e2e/.hasil/artefak',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { outputFolder: './e2e/.hasil/laporan', open: 'never' }]],
  use: {
    baseURL: APP_URL,
    locale: 'id-ID',
    timezoneId: 'Asia/Jakarta',
    actionTimeout: 10_000,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `bun run build && bun run start -p ${port}`,
    url: `${APP_URL}/auth/sign-in`,
    env: { NEXT_PUBLIC_API_URL: API_URL, NEXT_PUBLIC_SENTRY_DISABLED: 'true' },
    reuseExistingServer: !process.env.CI,
    timeout: 300_000
  }
});
