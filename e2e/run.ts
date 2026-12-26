// pnpm e2e: checks local Supabase, builds teaser (with and without Supabase) and live, then runs Playwright against both. Extra arguments go to Playwright.
// SKIP_BUILD=1 reuses the last builds.
import { execFileSync, spawn } from 'node:child_process';
import { NO_KEYS, APP, CREATORS, CONNECT_SECRET, CRON_SECRET, FAKES, PLATFORM_SECRET, SHOPIFY_SECRET, TEASER, TEASER_FORMS } from './config';

let status: { API_URL: string; PUBLISHABLE_KEY: string; SECRET_KEY: string };
try {
  const out = execFileSync('pnpm', ['exec', 'supabase', 'status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  status = JSON.parse(out.slice(out.indexOf('{')));
} catch {
  console.error('Local Supabase is not running. Start Docker, then run: pnpm db:start');
  process.exit(1);
}

// Everything is set here on purpose: real keys in the shell or .env.local are never used by these tests.
const env = {
  ...process.env,
  NEXT_TELEMETRY_DISABLED: '1',
  NEXT_PUBLIC_SUPABASE_URL: status.API_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY, SUPABASE_SECRET_KEY: status.SECRET_KEY,
  STRIPE_SECRET_KEY: 'sk_test_fake', STRIPE_API_BASE: FAKES, STRIPE_WEBHOOK_SECRET: PLATFORM_SECRET, STRIPE_CONNECT_WEBHOOK_SECRET: CONNECT_SECRET,
  RESEND_API_KEY: 're_fake', RESEND_BASE_URL: FAKES, EMAIL_FROM: 'CollabBerry <hello@collabberry.com>',
  SHOPIFY_WEBHOOK_SECRET: SHOPIFY_SECRET, CRON_SECRET, HASH_SALT: 'e2e-salt',
};
const run = (command: string[], extra: Record<string, string> = {}) => new Promise<void>((resolve, reject) => {
  spawn('pnpm', ['exec', ...command], { stdio: 'inherit', env: { ...env, ...extra } }).on('exit', (code) => (code ? reject(new Error(`${command.join(' ')} failed`)) : resolve()));
});

try {
  if (!process.env.SKIP_BUILD) {
    await Promise.all([
      run(['next', 'build'], { NEXT_PUBLIC_LAUNCH_MODE: 'teaser', NEXT_DIST_DIR: '.next-teaser', NEXT_PUBLIC_SITE_URL: TEASER }),
      run(['next', 'build'], { NEXT_PUBLIC_LAUNCH_MODE: 'teaser', NEXT_DIST_DIR: '.next-forms', NEXT_PUBLIC_SITE_URL: TEASER_FORMS, ...NO_KEYS }),
      run(['next', 'build'], { NEXT_PUBLIC_LAUNCH_MODE: 'creators', NEXT_DIST_DIR: '.next-creators', NEXT_PUBLIC_SITE_URL: CREATORS, STRIPE_SECRET_KEY: '' }),
      run(['next', 'build'], { NEXT_PUBLIC_LAUNCH_MODE: 'live', NEXT_DIST_DIR: '.next-live', NEXT_PUBLIC_SITE_URL: APP }),
    ]);
  }
  await run(['playwright', 'test', ...process.argv.slice(2)]);
} catch (e) {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
}
