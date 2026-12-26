import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { CREATORS, MAILPIT } from './config';
import { db, emailsTo, makeAdmin, makePair, signIn, unique } from './helpers';

test.use({ baseURL: CREATORS });
const ip = () => ({ 'x-forwarded-for': `10.7.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}` });

async function inbox(email: string) {
  let html = '';
  await expect(async () => {
    const found = await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json() as { messages: { ID: string }[] };
    html = (await (await fetch(`${MAILPIT}/api/v1/message/${found.messages[0]!.ID}`)).json() as { HTML: string }).HTML;
  }).toPass();
  return { code: html.match(/>(\d{6})</)![1]!, link: html.match(/href="([^"]+)"/)![1]!.replaceAll('&amp;', '&') };
}

test('a creator joins with the emailed code, sets a price and is approved', async ({ browser }) => {
  const key = unique(); const email = `insta-${key}@test.dev`; const handle = `ig_${key}`;
  const page = await (await browser.newContext({ baseURL: CREATORS, extraHTTPHeaders: ip(), viewport: { width: 390, height: 844 } })).newPage();
  await page.goto('/');
  await page.getByRole('link', { name: 'Create your page' }).first().click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible(); // the home page has an Email field too
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: 'Email me a code' }).click();
  await expect(page.getByText('Check your inbox.')).toBeVisible();
  const { code } = await inbox(email);
  await page.getByLabel('6-digit code').fill(code === '000000' ? '111111' : '000000');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByText('That code is wrong or has expired.')).toBeVisible();
  await page.getByLabel('6-digit code').fill(code);
  await page.getByRole('button', { name: 'Sign in' }).click();

  await page.getByRole('button', { name: 'Start my creator profile' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Insta Test');
  await page.getByLabel('CollabBerry handle').fill(handle);
  await page.getByText('Beauty', { exact: true }).click();
  await page.getByLabel('Instagram').fill('@insta');
  await page.getByLabel('Followers, all accounts').fill('20000');
  await page.getByLabel('Average views per post').fill('5000');
  await page.getByRole('button', { name: 'Continue to packages' }).click();
  await page.getByLabel('Name', { exact: true }).fill('1 Reel');
  await page.getByLabel('Price (USD)').fill('400');
  await page.getByLabel('What you deliver').fill('One 30 second Reel');
  await page.getByRole('button', { name: 'Add package' }).click();
  await expect(page.getByText('You are all set. We are reviewing your profile')).toBeVisible();
  await expect(page.getByRole('link', { name: /payouts|Earnings|Bookings/ })).toHaveCount(0);

  const admin = await signIn(browser, await makeAdmin(), CREATORS);
  await admin.goto('/admin/creators');
  await admin.getByRole('listitem').filter({ hasText: `@${handle}` }).getByRole('button', { name: 'Approve' }).click();
  await expect(admin.getByText(`@${handle}`)).toBeHidden();
  expect((await emailsTo(email))[0]!.text).toContain('We will email you when brands can book.');

  const guest = await (await browser.newContext({ baseURL: CREATORS })).newPage();
  await guest.goto(`/c/${handle}`);
  await expect(guest.getByText('Booking opens soon.')).toBeVisible();
  await expect(guest.getByRole('button', { name: 'Add to cart' })).toHaveCount(0);
});

test('an approved creator invites another, who gets their waitlist number', async ({ browser }) => {
  const { creator, creatorEmail } = await makePair();
  const inviter = await signIn(browser, creatorEmail, CREATORS);
  await inviter.goto('/cr/invite');
  await expect(inviter.getByRole('heading', { level: 1 })).toContainText(`No. ${creator.number.toLocaleString('en-US')}`);
  const card = await inviter.request.get('/cr/card.png');
  expect(card.headers()['content-type']).toBe('image/png');
  expect((await card.body()).readUInt32BE(16)).toBe(1080);
  const download = inviter.waitForEvent('download');
  await inviter.getByRole('button', { name: 'Share card' }).click();
  expect((await download).suggestedFilename()).toBe(`collabberry-${creator.number}.png`);

  // the friend joined the waitlist earlier, then opens the invite link
  const email = `friend-${unique()}@test.dev`; const handle = `fr_${unique()}`;
  const { data: spot } = await db.from('waitlist').insert({ email, role: 'creator' }).select('creator_number').single();
  const context = await browser.newContext({ baseURL: CREATORS, extraHTTPHeaders: ip() });
  const friend = await context.newPage();
  await friend.goto(`/join/${creator.number}`);
  await expect(friend.getByText(`${creator.display_name}, Founding Creator`)).toBeVisible();
  const preview = await friend.locator('meta[property="og:image"]').getAttribute('content');
  expect((await friend.request.get(new URL(preview!).pathname)).headers()['content-type']).toBe('image/png');
  await friend.getByRole('link', { name: 'Create your page' }).click();
  await friend.getByLabel('Email').fill(email);
  await friend.getByRole('button', { name: 'Email me a code' }).click();
  await expect(friend.getByText('Check your inbox.')).toBeVisible();
  await friend.getByLabel('6-digit code').fill((await inbox(email)).code);
  await friend.getByRole('button', { name: 'Sign in' }).click();
  await friend.getByRole('button', { name: 'Start my creator profile' }).click();
  await friend.getByLabel('Name', { exact: true }).fill('Secret Name');
  await friend.getByLabel('CollabBerry handle').fill(handle);
  await friend.getByText('Beauty', { exact: true }).click();
  await friend.getByLabel('Instagram').fill('@friend');
  await friend.getByLabel('Followers, all accounts').fill('900');
  await friend.getByLabel('Average views per post').fill('300');
  await friend.getByRole('button', { name: 'Continue to packages' }).click();
  await expect(friend.getByRole('heading', { name: 'Packages', exact: true })).toBeVisible();

  const { data: joined } = await db.from('creators').select('number, invited_by').eq('handle', handle).single();
  expect(joined).toEqual({ number: spot!.creator_number, invited_by: creator.id });
  expect((await context.cookies()).some((c) => c.name === 'cb_invite')).toBe(false);
  await inviter.reload();
  await expect(inviter.getByText('Joined through you').locator('..')).toContainText('1');

  // not approved yet: the link works, but shows no name. Strangers cannot open the card.
  const guest = await (await browser.newContext({ baseURL: CREATORS })).newPage();
  await guest.goto(`/join/${joined!.number}`);
  await expect(guest.getByText('You are invited.')).toBeVisible();
  expect(await guest.content()).not.toContain('Secret Name');
  expect((await guest.request.get('/cr/card.png', { maxRedirects: 0 })).status()).toBe(307);
  expect((await guest.request.get('/join/abc')).status()).toBe(404);
});

test('the emailed link works in a different browser', async ({ browser }) => {
  const email = `other-${unique()}@test.dev`;
  const inApp = await (await browser.newContext({ baseURL: CREATORS, extraHTTPHeaders: ip() })).newPage();
  await inApp.goto('/login');
  await inApp.getByLabel('Email').fill(email);
  await inApp.getByRole('button', { name: 'Email me a code' }).click();
  await expect(inApp.getByText('Check your inbox.')).toBeVisible();
  const safari = await (await browser.newContext()).newPage();
  await safari.goto((await inbox(email)).link);
  await expect(safari.getByRole('button', { name: 'Start my creator profile' })).toBeVisible();
});

test('brands wait: no sign-up, no booking, only the waitlist', async ({ browser, request }) => {
  for (const path of ['/creators', '/pricing', '/b', '/b/cart', '/b/onboarding', '/cr/earnings', '/cr/bookings/x', '/r/abcdef']) expect((await request.get(path)).status(), path).toBe(404);
  for (const path of ['/', '/login', '/legal/terms', '/legal/privacy']) expect((await request.get(path)).status(), path).toBe(200);

  // someone who edits the form cannot become a brand
  const email = `sneaky-${unique()}@test.dev`;
  const page = await signIn(browser, email, CREATORS);
  await page.locator('button[value=creator]').evaluate((b: HTMLButtonElement) => { b.value = 'brand'; });
  await page.locator('button[name=role]').click();
  await expect(page).toHaveURL(`${CREATORS}/`);
  const { data: users } = await db.auth.admin.listUsers({ perPage: 1000 });
  expect((await db.from('profiles').select('role').eq('id', users.users.find((u) => u.email === email)!.id)).data).toEqual([]);

  const brandMail = `brand-wait-${unique()}@test.dev`;
  const guest = await (await browser.newContext({ baseURL: CREATORS, extraHTTPHeaders: ip() })).newPage();
  await guest.goto('/');
  await guest.getByLabel('Email').fill(brandMail);
  await guest.getByRole('button', { name: 'Join the list' }).click();
  await expect(guest.getByText("You're on the list.")).toBeVisible();
  expect((await db.from('waitlist').select('role, source').eq('email', brandMail)).data).toEqual([{ role: 'brand', source: 'home' }]);

  // an existing brand account lands on the home page, not on a closed one
  const { brandEmail } = await makePair();
  const brand = await signIn(browser, brandEmail, CREATORS);
  await expect(brand.getByRole('heading', { name: /Get booked for/ })).toBeVisible();
});

test('accessible, and fits a phone', async ({ browser }) => {
  const { creatorEmail } = await makePair();
  const page = await signIn(browser, creatorEmail, CREATORS);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 375, height: 812 });
  for (const path of ['/', '/join/1', '/cr/packages', '/cr/onboarding', '/cr/invite']) {
    await page.goto(path);
    expect((await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()).violations, path).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path).toBe(true);
  }
});

test('a form used before the scripts have loaded still works', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: CREATORS, extraHTTPHeaders: ip() });
  const page = await context.newPage();
  await page.route('**/_next/static/**/*.js', async (route) => { await new Promise((r) => setTimeout(r, 2000)); await route.continue(); });
  await page.goto('/login', { waitUntil: 'commit' });
  await page.getByLabel('Email').fill(`slow-${unique()}@test.dev`);
  await page.getByRole('button', { name: 'Email me a code' }).click();
  await expect(page.getByText('Check your inbox.')).toBeVisible();
  expect(page.url()).not.toContain('@');
});
