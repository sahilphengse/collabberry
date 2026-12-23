import 'server-only';
import Stripe from 'stripe';
import { env } from './env';

let client: Stripe | undefined;

export function stripe(): Stripe {
  if (client) return client;
  // STRIPE_API_BASE points tests at a fake on this machine. Any other host is refused so live keys cannot be redirected.
  const base = process.env.STRIPE_API_BASE ? new URL(process.env.STRIPE_API_BASE) : null;
  if (base && !['127.0.0.1', 'localhost'].includes(base.hostname)) throw new Error('STRIPE_API_BASE may only point to localhost');
  client = new Stripe(env.stripeSecretKey, {
    appInfo: { name: 'CollabBerry' },
    maxNetworkRetries: 2,
    ...(base && { host: base.hostname, port: base.port, protocol: 'http' as const }),
  });
  return client;
}

/** Platform events and connected-account events come from two endpoints with two secrets. */
export function verifyStripeEvent(payload: string, signature: string): Stripe.Event | null {
  for (const secret of env.stripeWebhookSecrets) {
    try {
      return Stripe.webhooks.constructEvent(payload, signature, secret);
    } catch (e) {
      if (!(e instanceof Stripe.errors.StripeSignatureVerificationError)) throw e;
    }
  }
  return null;
}

/** Stripe understood the request and said no. Anything else (timeout, 5xx, rate limit) may still have gone through. */
export const isDefinitiveRefusal = (e: unknown): e is Stripe.errors.StripeError =>
  e instanceof Stripe.errors.StripeError && !!e.statusCode && e.statusCode >= 400 && e.statusCode < 500 && ![408, 409, 429].includes(e.statusCode);
