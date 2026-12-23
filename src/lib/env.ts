import 'server-only';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}. See .env.example.`);
  return value;
}

/** Read lazily so a missing Stripe key never takes down the teaser page. */
export const env = {
  get siteUrl() { return (process.env.NEXT_PUBLIC_SITE_URL || 'http://127.0.0.1:3000').replace(/\/$/, ''); },
  get supabaseUrl() { return required('NEXT_PUBLIC_SUPABASE_URL'); },
  get supabasePublishableKey() { return required('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'); },
  get supabaseSecretKey() { return required('SUPABASE_SECRET_KEY'); },
  get stripeSecretKey() { return required('STRIPE_SECRET_KEY'); },
  get stripeWebhookSecrets() {
    const secrets = [process.env.STRIPE_WEBHOOK_SECRET, process.env.STRIPE_CONNECT_WEBHOOK_SECRET].filter((s): s is string => !!s);
    if (!secrets.length) throw new Error('Missing environment variable STRIPE_WEBHOOK_SECRET. See .env.example.');
    return secrets;
  },
  get resendApiKey() { return required('RESEND_API_KEY'); },
  get emailFrom() { return process.env.EMAIL_FROM || 'CollabBerry <hello@collabberry.com>'; },
  get shopifyWebhookSecret() { return required('SHOPIFY_WEBHOOK_SECRET'); },
  get cronSecret() { return required('CRON_SECRET'); },
  get hashSalt() { return required('HASH_SALT'); },
};

/** Sample creators exist only in local databases and are only ever shown there. */
export const isLocalDatabase = () => ['127.0.0.1', 'localhost'].includes(new URL(env.supabaseUrl).hostname);
