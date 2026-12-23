import AxeBuilder from '@axe-core/playwright';
import { createClient } from '@supabase/supabase-js';
import { expect, test } from '@playwright/test';
import { TEASER } from './config';
import { db, emailsTo, makeAdmin, signIn, unique } from './helpers';

const ip = () => ({ 'x-forwarded-for': `10.9.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}` });
test.use({ baseURL: TEASER });

test('waitlist signup is stored once and confirmed by email', async ({ browser }) => {
  const page = await (await browser.newContext({ baseURL: TEASER, extraHTTPHeaders: ip() })).newPage();
  const email = `wait-${unique()}@test.dev`;
  for (let i = 0; i < 2; i++) {
    await page.goto('/');
    await page.getByText("I'm a creator").click();
    await page.getByLabel('Email').fill(email.toUpperCase());
    await page.getByRole('button', { name: 'Request an invitation' }).click();
    await expect(page.getByText("You're on the list.")).toBeVisible();
  }
  const { data } = await db.from('waitlist').select('role, source').eq('email', email);
  expect(data).toEqual([{ role: 'creator', source: 'teaser' }]);
  expect((await emailsTo(email)).map((m) => m.subject)).toEqual(["You're on the CollabBerry list"]);
});

test('bad email, honeypot and rate limit', async ({ browser }) => {
  const page = await (await browser.newContext({ baseURL: TEASER, extraHTTPHeaders: ip() })).newPage();
  await page.goto('/');
  await page.getByLabel('Email').fill('nope');
  await page.getByRole('button', { name: 'Request an invitation' }).click();
  await expect(page.getByText('Please enter a valid email.')).toBeVisible();

  const bot = `bot-${unique()}@test.dev`;
  await page.getByLabel('Email').fill(bot);
  await page.locator('input[name=website]').fill('https://spam.test', { force: true });
  await page.getByRole('button', { name: 'Request an invitation' }).click();
  await expect(page.getByText("You're on the list.")).toBeVisible();
  expect((await db.from('waitlist').select('id').eq('email', bot)).data).toEqual([]);

  // the limit is per clock minute: stay clear of the boundary so all six land in one window
  const left = 60_000 - (Date.now() % 60_000);
  if (left < 15_000) await page.waitForTimeout(left + 500);
  for (let i = 1; i <= 6; i++) {
    await page.goto('/');
    await page.getByLabel('Email').fill(`rate-${unique()}@test.dev`);
    await page.getByRole('button', { name: 'Request an invitation' }).click();
    await expect(page.getByText(i <= 5 ? "You're on the list." : 'Too many tries. Please wait a minute.')).toBeVisible();
  }
});

test('everything except login, admin and webhooks is closed', async ({ request }) => {
  for (const path of ['/creators', '/c/sample_ivy', '/pricing', '/legal/terms', '/legal/privacy', '/b', '/b/cart', '/cr', '/cr/packages', '/onboarding', '/r/abcdef', '/robots.txt/x']) {
    expect((await request.get(path)).status(), path).toBe(404);
  }
  expect((await request.get('/login')).status()).toBe(200);
  expect((await request.post('/api/webhooks/stripe', { data: '{}' })).status()).toBe(400); // reachable, unsigned
  expect((await request.post('/api/jobs/release')).status()).toBe(404);
});

test('admin works in teaser mode and is hidden from others', async ({ browser }) => {
  await db.from('waitlist').upsert({ email: 'formula@test.dev', role: 'brand', source: '=1+1' }, { onConflict: 'email' });
  const admin = await signIn(browser, await makeAdmin(), TEASER);
  await expect(admin.getByRole('heading', { name: 'Waitlist' })).toBeVisible();
  const csv = await admin.request.get('/admin/waitlist.csv');
  expect(csv.headers()['content-type']).toContain('text/csv');
  expect(await csv.text()).toContain(`"formula@test.dev","brand","'=1+1"`);

  const guest = await (await browser.newContext({ baseURL: TEASER })).newPage();
  await guest.goto('/admin');
  await expect(guest).toHaveURL(/\/login/);
  expect(await (await guest.request.get('/admin/waitlist.csv')).text()).not.toContain('@test.dev');
});

test('the public key cannot read the waitlist', async () => {
  const anon = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
  const { data, error } = await anon.from('waitlist').select('*');
  expect(data).toBeNull();
  expect(error?.code).toBe('42501');
});

test('accessible', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations).toEqual([]);
});
