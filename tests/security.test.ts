import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import Stripe from 'stripe';
import { beforeAll, describe, expect, it } from 'vitest';
import { renderEmail } from '@/lib/email';
import { verifyStripeEvent } from '@/lib/stripe';

describe('Stripe signatures', () => {
  beforeAll(() => { process.env.STRIPE_WEBHOOK_SECRET = 'whsec_a'; process.env.STRIPE_CONNECT_WEBHOOK_SECRET = 'whsec_b'; });
  const payload = JSON.stringify({ id: 'evt_1', object: 'event' });
  const sign = (secret: string, timestamp?: number) => Stripe.webhooks.generateTestHeaderString({ payload, secret, timestamp });
  it('accepts both endpoints', () => expect([verifyStripeEvent(payload, sign('whsec_a'))?.id, verifyStripeEvent(payload, sign('whsec_b'))?.id]).toEqual(['evt_1', 'evt_1']));
  it('rejects a wrong secret, a changed body, an old event and junk', () => {
    expect(verifyStripeEvent(payload, sign('whsec_c'))).toBeNull();
    expect(verifyStripeEvent(payload.replace('evt_1', 'evt_2'), sign('whsec_a'))).toBeNull();
    expect(verifyStripeEvent(payload, sign('whsec_a', Math.floor(Date.now() / 1000) - 3600))).toBeNull();
    expect(verifyStripeEvent(payload, 'junk')).toBeNull();
  });
});

it('emails escape what people typed', () => {
  const { html } = renderEmail({ subject: 's', heading: 'h', lines: ['<img src=x onerror=alert(1)>'], action: { label: 'Go', path: '/b' } }, 'https://x.test');
  expect(html).not.toContain('<img');
  expect(html).toContain('https://x.test/b');
});

it('server modules cannot be bundled for the browser, and client code never reads secrets', () => {
  const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : [join(dir, f)]));
  for (const f of ['env', 'stripe', 'payments', 'email', 'auth', 'supabase/server']) expect(readFileSync(`src/lib/${f}.ts`, 'utf8'), f).toContain("import 'server-only'");
  for (const f of files('src').filter((x) => x.endsWith('.tsx'))) {
    const code = readFileSync(f, 'utf8');
    if (code.startsWith("'use client'")) expect(code, f).not.toMatch(/process\.env|serviceClient|lib\/env/);
  }
});
