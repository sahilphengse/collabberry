export const TEASER = 'http://127.0.0.1:3101';
export const TEASER_FORMS = 'http://127.0.0.1:3102'; // teaser without Supabase
export const CREATORS = 'http://127.0.0.1:3103';
export const APP = 'http://127.0.0.1:3100';
export const FAKES = 'http://127.0.0.1:3199';
export const MAILPIT = 'http://127.0.0.1:54324';
export const PLATFORM_SECRET = 'whsec_e2e_platform';
export const CONNECT_SECRET = 'whsec_e2e_connect';
export const SHOPIFY_SECRET = 'e2e_shopify_secret';
export const CRON_SECRET = 'e2e_cron_secret';
export const NO_KEYS = Object.fromEntries(['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY', 'SUPABASE_SECRET_KEY', 'STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'STRIPE_CONNECT_WEBHOOK_SECRET', 'SHOPIFY_WEBHOOK_SECRET', 'RESEND_API_KEY', 'CRON_SECRET', 'HASH_SALT'].map((k) => [k, '']));
