import { defineConfig } from '@playwright/test';

/**
 * The cache rules in sw.js decide what a returning visitor is served offline and
 * cannot be seen from the unit tests, which never open a page. Everything runs
 * against the dependency-free server on a port of its own.
 */
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 7_000 },
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['list'], ['github']] : [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4198',
    viewport: { width: 1280, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node server.mjs',
    url: 'http://127.0.0.1:4198',
    env: { PORT: '4198' },
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});
