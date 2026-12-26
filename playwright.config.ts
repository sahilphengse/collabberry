import { defineConfig } from '@playwright/test';
import { existsSync } from 'node:fs';
import { APP, CREATORS, FAKES, NO_KEYS, TEASER, TEASER_FORMS } from './e2e/config';

const chromium = '/opt/pw-browsers/chromium'; // preinstalled in some cloud containers
const server = (url: string, dir: string, mode: string, extra: Record<string, string> = {}) => ({
  command: `pnpm exec next start -H 127.0.0.1 -p ${new URL(url).port}`, url: `${url}/icon.svg`,
  env: { NEXT_DIST_DIR: dir, NEXT_PUBLIC_LAUNCH_MODE: mode, NEXT_PUBLIC_SITE_URL: url, ...extra }, reuseExistingServer: false,
});

export default defineConfig({
  testDir: './e2e',
  testMatch: '*.spec.ts',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 3,
  reporter: 'list',
  use: { trace: 'retain-on-failure', ...(existsSync(chromium) && { launchOptions: { executablePath: chromium } }) },
  webServer: [
    { command: 'pnpm exec tsx e2e/fakes.ts', url: `${FAKES}/health`, reuseExistingServer: false },
    server(TEASER, '.next-teaser', 'teaser'),
    server(TEASER_FORMS, '.next-forms', 'teaser', NO_KEYS),
    server(CREATORS, '.next-creators', 'creators', { STRIPE_SECRET_KEY: '' }),
    server(APP, '.next-live', 'live'),
  ],
});
