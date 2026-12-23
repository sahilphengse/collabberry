import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { createHmac } from 'node:crypto';
import { APP, FAKES, MAILPIT, SHOPIFY_SECRET } from './config';
import { bookAndPay, db, emailsTo, makeAdmin, makePair, runReleaseJob, setUpPayouts, signIn, stripeState, submit, unique } from './helpers';

test.use({ baseURL: APP });

const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
const booking = async (id: string) => (await db.from('bookings').select('*').eq('id', id).single()).data!;
const shopify = (shop: string, order: object, secret = SHOPIFY_SECRET) => {
  const body = JSON.stringify(order);
  return fetch(`${APP}/api/webhooks/shopify`, { method: 'POST', body, headers: { 'x-shopify-topic': 'orders/create', 'x-shopify-shop-domain': shop, 'x-shopify-hmac-sha256': createHmac('sha256', secret).update(body).digest('base64') } });
};

/** Script and draft, straight through. */
async function deliverUntilApproved(brand: Page, creator: Page, id: string) {
  for (const kind of ['script', 'draft']) {
    await submit(creator, `/cr/bookings/${id}`, (p) => p.locator('textarea[name=body]').fill(`My ${kind}`), `Send ${kind}`, (p) => p.getByText(`The brand is reviewing your ${kind}.`));
    await submit(brand, `/b/orders/${id}`, async () => {}, `Approve ${kind}`, (p) => p.getByText(kind === 'script' ? 'Waiting for the creator’s draft.' : 'The creator will publish next.'));
  }
}
const goLive = (creator: Page, id: string) =>
  submit(creator, `/cr/bookings/${id}`, (p) => p.getByLabel('Link to the live post').fill('https://www.tiktok.com/@x/video/1'), 'Mark as live', (p) => p.getByText('released automatically on'));

test('new brand and creator sign up, book, deliver, sell and get paid', async ({ browser }) => {
  test.setTimeout(180_000);
  const key = unique();
  const handle = `ada_${key}`;
  const brandEmail = `new-brand-${key}@test.dev`; const creatorEmail = `new-creator-${key}@test.dev`;

  // ---------- creator signs up ----------
  const creator = await signIn(browser, creatorEmail);
  await creator.getByRole('button', { name: /I’m a creator/ }).click();
  await creator.getByLabel('Name', { exact: true }).fill('Ada Test');
  await creator.getByLabel('CollabBerry handle').fill(handle);
  await creator.getByText('Beauty', { exact: true }).click();
  await creator.getByLabel('TikTok').fill('@ada');
  await creator.getByLabel('Followers, all accounts').fill('12000');
  await creator.getByLabel('Average views per post').fill('4000');
  await creator.getByLabel('Age 18-24 (%)').fill('60');
  await creator.getByRole('button', { name: 'Continue to packages' }).click();
  await expect(creator.getByText('Your age groups add up to 60%')).toBeVisible();
  await expect(creator.getByLabel('Followers, all accounts')).toHaveValue('12000'); // nothing typed is lost
  await creator.getByLabel('Age 25-34 (%)').fill('40');
  await creator.getByRole('button', { name: 'Continue to packages' }).click();
  await expect(creator.getByRole('heading', { name: 'Packages', exact: true })).toBeVisible();
  await creator.getByLabel('Name', { exact: true }).fill('1 TikTok video');
  await creator.getByLabel('Price (USD)').fill('333.33');
  await creator.getByLabel('What you deliver').fill('One 30 second video');
  await creator.getByRole('button', { name: 'Add package' }).click();
  await expect(creator.getByRole('heading', { name: '1 TikTok video' })).toBeVisible();
  await setUpPayouts(creator);

  // ---------- not public until approved ----------
  expect((await creator.request.get(`/c/${handle}`)).status()).toBe(404);
  const admin = await signIn(browser, await makeAdmin());
  await admin.goto('/admin/creators');
  await admin.getByRole('listitem').filter({ hasText: `@${handle}` }).getByRole('button', { name: 'Approve' }).click();
  await expect(admin.getByText(`@${handle}`)).toBeHidden();
  expect((await emailsTo(creatorEmail)).map((m) => m.subject)).toContain('You are on the menu');

  // ---------- brand signs up with a real magic link ----------
  const brand = await (await browser.newContext({ baseURL: APP, extraHTTPHeaders: { 'x-forwarded-for': `10.1.1.${Math.floor(Math.random() * 255)}` } })).newPage();
  await brand.goto(`/c/${handle}`);
  await brand.getByRole('button', { name: 'Add to cart' }).click();
  await brand.getByLabel('Email').fill(brandEmail);
  await brand.getByRole('button', { name: 'Email me a link' }).click();
  await expect(brand.getByText('Check your inbox.')).toBeVisible();
  let link = '';
  await expect(async () => {
    const found = await (await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${brandEmail}`)}`)).json() as { messages: { ID: string }[] };
    const mail = await (await fetch(`${MAILPIT}/api/v1/message/${found.messages[0]!.ID}`)).json() as { HTML: string };
    link = mail.HTML.match(/href="([^"]+)"/)![1]!.replaceAll('&amp;', '&');
  }).toPass();
  await brand.goto(link);
  await brand.getByRole('button', { name: /I’m a brand/ }).click();
  await brand.getByLabel('Company name').fill(`Glow ${key}`);
  await brand.getByLabel('Website').fill('https://glow.test');
  await brand.getByText('Beauty', { exact: true }).click();
  await brand.getByRole('button', { name: 'Continue to the menu' }).click();

  // ---------- menu, cart, checkout ----------
  await expect(brand.getByRole('heading', { name: 'The Menu' })).toBeVisible();
  await brand.getByLabel('Search').fill(handle);
  await brand.getByLabel('Max price (USD)').fill('400');
  await brand.getByRole('button', { name: 'Show' }).click();
  await expect(brand.getByText('1 creator')).toBeVisible();
  await brand.goto('/b/products');
  await brand.getByLabel('Product name').fill('Night serum');
  await brand.getByLabel('Store', { exact: true }).first().selectOption('shopify');
  await brand.getByLabel('Product page link').fill('https://glow.test/products/night-serum?variant=2');
  await brand.getByRole('button', { name: 'Add product' }).click();
  await expect(brand.getByRole('heading', { name: 'Night serum' })).toBeVisible();
  const id = await bookAndPay(brand, handle, 'Night serum');
  let b = await booking(id);
  expect([b.price, b.platform_fee, b.stage]).toEqual([333.33, 50, 'booked']);
  expect((await db.from('bookings').select('id').eq('brand_id', b.brand_id)).data).toHaveLength(1); // webhook was delivered twice
  expect((await emailsTo(creatorEmail)).map((m) => m.subject)).toContain('New booking: 1 TikTok video');

  // ---------- script with a round of changes, draft with a private file, live ----------
  await submit(creator, `/cr/bookings/${id}`, (p) => p.getByLabel('Script', { exact: true }).fill('First idea'), 'Send script', (p) => p.getByText('The brand is reviewing your script.'));
  await submit(brand, `/b/orders/${id}`, (p) => p.getByLabel(/What should change/).fill('Open on the texture'), 'Request changes', (p) => p.getByText('Waiting for the creator’s script.'));
  await submit(creator, `/cr/bookings/${id}`, async (p) => { await expect(p.getByText('Open on the texture').first()).toBeVisible(); await p.getByLabel('Script', { exact: true }).fill('Second idea'); }, 'Send script', (p) => p.getByText('The brand is reviewing your script.'));
  await submit(brand, `/b/orders/${id}`, async () => {}, 'Approve script', (p) => p.getByText('Waiting for the creator’s draft.'));
  await submit(creator, `/cr/bookings/${id}`, async (p) => {
    await p.getByLabel('File (optional)').setInputFiles({ name: 'draft.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') });
    await expect(p.getByText('draft.png is ready to send.')).toBeVisible();
  }, 'Send draft', (p) => p.getByText('The brand is reviewing your draft.'));
  await brand.goto(`/b/orders/${id}`);
  await expect(brand.getByRole('img', { name: 'Draft version 1' })).toHaveJSProperty('naturalWidth', 1); // signed URL really loads
  const { data: stored } = await db.from('deliverables').select('storage_path').eq('booking_id', id).eq('kind', 'draft').single();
  expect((await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/deliverables/${stored!.storage_path}`)).ok).toBe(false);
  await submit(brand, `/b/orders/${id}`, async () => {}, 'Approve draft', (p) => p.getByText('The creator will publish next.'));
  await goLive(creator, id);

  // ---------- tracked link ----------
  const { data: tracked } = await db.from('links').select('id, code').eq('booking_id', id).single();
  const hop = await fetch(`${APP}/r/${tracked!.code}`, { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0 (iPhone)', 'x-forwarded-for': '203.0.113.9' } });
  const to = new URL(hop.headers.get('location')!);
  expect([hop.status, to.origin + to.pathname, to.searchParams.get('variant'), to.searchParams.get('cb')]).toEqual([302, 'https://glow.test/products/night-serum', '2', tracked!.code]);
  const { data: clicks } = await db.from('clicks').select('*').eq('link_id', tracked!.id);
  expect(clicks).toHaveLength(1);
  expect(clicks![0]!.device).toBe('mobile');
  expect(JSON.stringify(clicks)).not.toContain('203.0.113.9');

  // ---------- orders: Shopify and CSV ----------
  const shop = `glow-${key}.myshopify.com`;
  await brand.goto('/b/orders/import');
  await brand.getByLabel('Store address').fill(shop);
  await brand.getByRole('button', { name: 'Add store' }).click();
  await expect(brand.getByText('Store added.')).toBeVisible();
  const order = { id: Number(BigInt(`0x${key}`)), currency: 'USD', current_subtotal_price: '1000.00', financial_status: 'paid', created_at: hoursAgo(1), updated_at: hoursAgo(1), landing_site: `/products/night-serum?cb=${tracked!.code}`, email: 'shopper@private.test', line_items: [{ quantity: 2 }] };
  expect((await shopify(shop, order, 'wrong')).status).toBe(401);
  expect(await (await shopify(shop, order)).json()).toEqual({ result: 'attributed' });
  expect(await (await shopify(shop, { ...order, id: order.id + 1, landing_site: '/' })).json()).toEqual({ result: 'unmatched' });
  await brand.goto('/b/orders/import');
  await brand.getByLabel('CSV file').setInputFiles({ name: 'amazon.csv', mimeType: 'text/csv', buffer: Buffer.from(`Amazon Order ID,Item Price,Purchase Date,Order Status,Code\r\n111-${key},"$533.32",2026-12-20,Shipped,${tracked!.code}\r\n112-${key},50,2026-12-20,Shipped,\r\n`) });
  await brand.getByRole('button', { name: 'Upload orders' }).click();
  await expect(brand.getByText('1 matched to a booking, 1 had no booking code and were not stored.')).toBeVisible();
  await brand.goto('/b/results');
  await expect(brand.getByText('$1,533.32').first()).toBeVisible();
  await expect(brand.getByText('$383.33').first()).toBeVisible();
  await expect(brand.getByText('4.0x').first()).toBeVisible(); // 1533.32 / 383.33

  // ---------- release after 72 hours, exactly once ----------
  await runReleaseJob();
  expect((await booking(id)).released_at).toBeNull();
  await db.from('bookings').update({ live_at: hoursAgo(72.1) }).eq('id', id);
  await Promise.all([runReleaseJob(), runReleaseJob()]);
  await expect.poll(async () => (await booking(id)).stage).toBe('results');
  await runReleaseJob();
  b = await booking(id);
  const mine = (await stripeState()).transfers.filter((t) => t.metadata.booking_id === id);
  expect(mine.map((t) => t.amount)).toEqual([33333]);
  await creator.goto('/cr/earnings');
  await expect(creator.locator('.card', { hasText: 'In your Stripe account' })).toContainText('$333.33');
  await fetch(`${FAKES}/_payout`, { method: 'POST', body: JSON.stringify({ account: mine[0]!.destination, amount: 33333 }) });
  await creator.reload();
  await expect(creator.locator('.card', { hasText: 'Sent to your bank' })).toContainText('$333.33');
  const { data: events } = await db.from('booking_events').select('kind, amount').eq('booking_id', id).in('kind', ['payment', 'release']).order('id');
  expect(events).toEqual([{ kind: 'payment', amount: 383.33 }, { kind: 'release', amount: 333.33 }]);

  // ---------- review shows on the public profile, with the ROAS ----------
  await submit(brand, `/b/orders/${id}`, async (p) => { await p.getByLabel('Rating').selectOption('5'); await p.getByLabel('Review (public)').fill('Sold out in a day.'); }, 'Post review', (p) => p.getByRole('heading', { name: 'Your review' }));
  const guest = await (await browser.newContext({ baseURL: APP })).newPage();
  await guest.goto(`/c/${handle}`);
  await expect(guest.getByText('Sold out in a day.')).toBeVisible();
  await expect(guest.getByText('4.0x').first()).toBeVisible();
});

test('brand can cancel before the draft, and gets the fee back', async ({ browser }) => {
  const { creator: c, brandEmail, creatorEmail } = await makePair();
  const brand = await signIn(browser, brandEmail);
  const id = await bookAndPay(brand, c.handle, 'Test serum');
  await submit(brand, `/b/orders/${id}`, async () => {}, 'Cancel and refund', (p) => p.getByText('Refund requested.').or(p.getByText('This booking was refunded.')).or(p.getByText('A refund is on its way.')).first());
  await expect.poll(async () => (await booking(id)).stage).toBe('refunded');
  expect((await stripeState()).refunds.filter((r) => r.metadata.booking_id === id).map((r) => r.amount)).toEqual([23000]);
  await expect.poll(async () => (await emailsTo(creatorEmail)).map((m) => m.subject)).toContain('Booking cancelled: 1 test video');
});

test('brand releases early', async ({ browser }) => {
  const pair = await makePair();
  const [brand, creator] = await Promise.all([signIn(browser, pair.brandEmail), signIn(browser, pair.creatorEmail)]);
  await setUpPayouts(creator);
  const id = await bookAndPay(brand, pair.creator.handle, 'Test serum');
  await deliverUntilApproved(brand, creator, id);
  await goLive(creator, id);
  await brand.goto(`/b/orders/${id}`);
  await brand.getByRole('button', { name: 'Approve and release payment' }).click();
  await expect.poll(async () => (await booking(id)).stage).toBe('results');
  expect((await stripeState()).transfers.filter((t) => t.metadata.booking_id === id).map((t) => t.amount)).toEqual([20000]);
});

test('a dispute freezes the payment until an admin settles it', async ({ browser }) => {
  const pair = await makePair();
  const [brand, creator, admin] = await Promise.all([signIn(browser, pair.brandEmail), signIn(browser, pair.creatorEmail), signIn(browser, await makeAdmin())]);
  await setUpPayouts(creator);
  const id = await bookAndPay(brand, pair.creator.handle, 'Test serum');
  await deliverUntilApproved(brand, creator, id);
  await goLive(creator, id);
  await brand.goto(`/b/orders/${id}`);
  await expect(brand.getByRole('button', { name: 'Cancel and refund' })).toBeHidden();
  await brand.getByText('Something is wrong').click();
  await brand.getByLabel('What happened?').fill(`Wrong product ${pair.key}`);
  await brand.getByRole('button', { name: 'Open a dispute' }).click();
  await expect(brand.getByText('A dispute is open.')).toBeVisible();
  await db.from('bookings').update({ live_at: hoursAgo(100) }).eq('id', id);
  await runReleaseJob();
  expect((await booking(id)).released_at).toBeNull();
  await admin.goto('/admin/disputes');
  await admin.getByRole('listitem').filter({ hasText: `Wrong product ${pair.key}` }).getByRole('button', { name: 'Refund $230 to the brand' }).click();
  await expect.poll(async () => (await booking(id)).stage).toBe('refunded');
  expect((await stripeState()).transfers.some((t) => t.metadata.booking_id === id)).toBe(false);
});

test('strangers, forged webhooks and open redirects get nowhere', async ({ browser, request }) => {
  const [mine, other] = await Promise.all([makePair(), makePair()]);
  const brand = await signIn(browser, mine.brandEmail);
  const id = await bookAndPay(brand, mine.creator.handle, 'Test serum');
  const stranger = await signIn(browser, other.brandEmail);
  expect((await stranger.request.get(`/b/orders/${id}`)).status()).toBe(404);
  expect((await stranger.request.get('/admin')).status()).toBe(404);
  expect(await (await stranger.request.get('/admin/waitlist.csv')).text()).not.toContain('@test.dev');
  expect((await request.post('/api/webhooks/stripe', { data: JSON.stringify({ id: 'evt_x', type: 'transfer.created' }), headers: { 'stripe-signature': 't=1,v1=00' } })).status()).toBe(400);
  expect((await request.post('/api/jobs/release', { headers: { authorization: 'Bearer nope' } })).status()).toBe(404);
  for (const next of ['//evil.test', '/\\evil.test', 'https://evil.test']) {
    await stranger.goto(`/login?next=${encodeURIComponent(next)}`);
    expect(new URL(stranger.url()).origin).toBe(APP);
  }
});

test('main pages are accessible and fit a phone', async ({ browser }) => {
  const pair = await makePair();
  const brand = await signIn(browser, pair.brandEmail);
  const creator = await signIn(browser, pair.creatorEmail);
  const id = await bookAndPay(brand, pair.creator.handle, 'Test serum');
  const pages: [Page, string][] = [
    ...['/', '/creators', '/pricing', '/legal/terms', '/b', `/b/orders/${id}`, '/b/cart', '/b/products', '/b/results', '/b/orders/import', '/b/onboarding', `/c/${pair.creator.handle}`].map((p) => [brand, p] as [Page, string]),
    ...['/cr', `/cr/bookings/${id}`, '/cr/packages', '/cr/earnings', '/cr/onboarding'].map((p) => [creator, p] as [Page, string]),
  ];
  for (const [page, path] of pages) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(path);
    const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze();
    expect.soft(violations.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(' ')).join(', ')}`), path).toEqual([]);
    expect.soft(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${path} scrolls sideways`).toBeLessThanOrEqual(0);
  }
});
