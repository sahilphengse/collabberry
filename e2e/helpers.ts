import { expect, type Browser, type Locator, type Page } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import type { Database } from '../src/lib/database.types';
import { APP, CRON_SECRET, FAKES } from './config';

export const db = createClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
export const unique = () => randomUUID().slice(0, 8);

type Mail = { to: string | string[]; subject: string; text: string };
export const emailsTo = async (address: string) => ((await (await fetch(`${FAKES}/emails`)).json()) as Mail[]).filter((m) => [m.to].flat().includes(address));
export const stripeState = async () => (await (await fetch(`${FAKES}/_state`)).json()) as { transfers: { amount: number; destination: string; metadata: { booking_id: string } }[]; refunds: { amount: number; metadata: { booking_id: string } }[] };
export const runReleaseJob = async () => (await fetch(`${APP}/api/jobs/release`, { method: 'POST', headers: { authorization: `Bearer ${CRON_SECRET}` } })).json() as Promise<{ sent: number }>;

/** Signs in through the real callback, with a link the admin API generates instead of an inbox. */
export async function signIn(browser: Browser, email: string, base = APP): Promise<Page> {
  const { data, error } = await db.auth.admin.generateLink({ type: 'magiclink', email });
  if (error) throw error;
  const page = await (await browser.newContext({ baseURL: base, extraHTTPHeaders: { 'x-forwarded-for': `10.0.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}` } })).newPage();
  page.on('dialog', (d) => d.accept());
  await page.goto(`/auth/callback?token_hash=${data.properties.hashed_token}&type=email`);
  return page;
}

async function user(email: string, role: 'brand' | 'creator' | 'admin') {
  const { data, error } = await db.auth.admin.createUser({ email, email_confirm: true });
  if (error) throw error;
  const { error: e } = await db.from('profiles').insert({ id: data.user.id, role });
  if (e) throw e;
  return data.user.id;
}
async function one<R extends { data: unknown; error: { message: string } | null }>(q: PromiseLike<R>) {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data as NonNullable<R['data']>;
}

export async function makeAdmin() { const email = `admin-${unique()}@test.dev`; await user(email, 'admin'); return email; }

/** A brand with a product, and an approved creator with one $200 package and working payouts. */
export async function makePair() {
  const key = unique();
  const brandEmail = `brand-${key}@test.dev`; const creatorEmail = `creator-${key}@test.dev`;
  const [brandUser, creatorUser] = await Promise.all([user(brandEmail, 'brand'), user(creatorEmail, 'creator')]);
  const brand = await one(db.from('brands').insert({ name: `Brand ${key}`, website: 'https://brand.test' }).select().single());
  await one(db.from('brand_members').insert({ brand_id: brand.id, user_id: brandUser, role: 'owner' }).select());
  const product = await one(db.from('products').insert({ brand_id: brand.id, name: 'Test serum', category: 'beauty' }).select().single());
  await one(db.from('product_destinations').insert({ product_id: product.id, channel: 'shopify', url: 'https://store.test/serum' }).select());
  const creator = await one(db.from('creators').insert({ user_id: creatorUser, display_name: `Creator ${key}`, handle: `c${key}`, categories: ['beauty'], niche: 'beauty', approval_status: 'approved' }).select().single());
  await one(db.from('creator_packages').insert({ creator_id: creator.id, name: '1 test video', platform: 'tiktok', price: 200, deliverables: 'One video' }).select());
  return { key, brand, creator, brandEmail, creatorEmail };
}

export async function setUpPayouts(page: Page) {
  await page.goto('/cr/earnings');
  await page.getByRole('button', { name: 'Set up payouts' }).click();
  await page.getByRole('button', { name: 'Finish setup' }).click();
  await expect(page.getByText('Ready. Stripe sends')).toBeVisible();
}

/** Book a creator's first package and pay. Returns the booking id. */
export async function bookAndPay(page: Page, handle: string, product: string) {
  await page.goto(`/c/${handle}`);
  await page.getByRole('button', { name: 'Add to cart' }).first().click();
  await expect(page.getByRole('heading', { name: 'Cart' })).toBeVisible();
  await page.getByLabel('Product', { exact: true }).selectOption({ label: product });
  await page.getByLabel('Brief').fill('Show the texture. Mention the refill.');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Pay with Stripe' }).click();
  await page.getByRole('button', { name: /^Pay \$/ }).click();
  await expect(page.getByRole('heading', { name: 'Booked and paid.' })).toBeVisible();
  await page.getByRole('link', { name: 'See your orders' }).click();
  const link = page.locator('a[href^="/b/orders/"]').filter({ hasNotText: 'import' }).first();
  return (await link.getAttribute('href'))!.split('/').pop()!;
}

export async function submit(page: Page, path: string, fill: (p: Page) => Promise<void>, button: string, seen: (p: Page) => Locator) {
  await page.goto(path);
  await fill(page);
  await page.getByRole('button', { name: button, exact: true }).click();
  await expect(seen(page)).toBeVisible();
}
