# Deploy checklist

Part 0 puts the teaser online with Netlify alone. Part A adds Supabase and email. Part A2 opens the site to creators. Do Part B before switching to `live`.

## 0. Teaser without Supabase

The page now at collabberry.com is a separate static copy of this teaser. Deploying this repository to that Netlify site replaces it. The form is also called `waitlist`, so export the existing signups first.

Signups are stored in Netlify Forms. There is no admin page, confirmation email, duplicate check or per-visitor limit in this mode; Netlify filters spam.

- [ ] Netlify > Add new project > Import from GitHub > `collabberry`. Keep the build settings it reads from `netlify.toml`.
- [ ] Set two variables: `NEXT_PUBLIC_LAUNCH_MODE` = `teaser` and `NEXT_PUBLIC_SITE_URL` = `https://collabberry.com`. Do not set `NEXT_PUBLIC_SUPABASE_URL`.
- [ ] Forms > **Enable form detection**, then Deploys > Trigger deploy. Detection only starts with the next deploy.
- [ ] Join the waitlist on the site and check that the signup appears under Forms > waitlist. Do not share the link before it does. Look in the spam list too.
- [ ] Connect the domain (step 4 below).

To move to Supabase later, do Part A, set its variables and deploy again. The site switches over by itself. Export the Netlify signups as CSV first. Import them into the `waitlist` table before anyone else can sign up, **oldest first** and with their original `created_at`: the import gives each creator their Founding Creator number in that order.

## A. Teaser

### 1. Supabase
- [ ] Create a new project at supabase.com in a US region. Do not reuse another product's project.
- [ ] Push the schema:

```bash
pnpm exec supabase login
pnpm exec supabase link --project-ref YOUR_PROJECT_REF
pnpm exec supabase db push
```

- [ ] Authentication > URL Configuration: Site URL `https://collabberry.com`, redirect URL `https://collabberry.com/**`.
- [ ] Authentication > Emails > SMTP: turn on custom SMTP with Resend (host `smtp.resend.com`, port `465`, user `resend`, password = a Resend API key). Supabase's built-in mailer is only for testing.
- [ ] Authentication > Emails > Templates: paste `supabase/templates/sign-in.html` into both **Magic Link** and **Confirm signup**, with the subject "Your CollabBerry sign-in code". Without this, people get no code, and links fail when they open in another browser.
- [ ] Authentication > Providers > Email: OTP length 6, expiry 3600 seconds.
- [ ] Authentication > Rate Limits: raise emails to at least 200 an hour, and sign-ups and token verifications to 300 per 5 minutes. All sign-ins reach Supabase from Netlify's addresses, so the default limits are shared by everyone.
- [ ] Never run `pnpm db:seed` here. It refuses anything that is not local.

### 2. Resend
- [ ] Add the domain `collabberry.com`, create the DNS records it shows, wait for "Verified".
- [ ] Create an API key with sending access.

### 3. Netlify
```bash
npx netlify-cli login
npx netlify-cli init
```
- [ ] Set the variables (table below). Mark everything without `NEXT_PUBLIC_` as secret.
- [ ] Deploy:

```bash
npx netlify-cli deploy --build --prod
```

### 4. Domain
- [ ] Netlify > Domain management > Add a domain: `collabberry.com`, and make it the primary domain. Netlify adds `www.collabberry.com` and redirects it. Webhook addresses must use the primary domain, because Stripe does not follow redirects.
- [ ] At your DNS provider, create the records Netlify shows. Usually `www` CNAME `YOUR-SITE.netlify.app`, and an ALIAS/ANAME for `collabberry.com` to `apex-loadbalancer.netlify.com` (or an A record to `75.2.60.5`).
- [ ] Wait for the HTTPS certificate, then join the waitlist yourself and check the email arrives.

### 5. Your admin account
```bash
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co SUPABASE_SECRET_KEY=sb_secret_... pnpm admin:grant you@example.com
```
- [ ] Sign in at `/login`. The waitlist and CSV export are at `/admin`.

## A2. Creators first

Creators sign up, build a page and set prices. Brands join the waitlist. Nothing can be booked or paid, so Stripe is not needed yet.

- [ ] Finish Part A, including your admin account. Check your Resend plan's daily and monthly sending limits: every sign-in is one email.
- [ ] Have the terms and privacy pages reviewed. Creators agree to them when they sign in.
- [ ] Set `NEXT_PUBLIC_LAUNCH_MODE=creators` and deploy again.
- [ ] On a phone, open the site from inside Instagram and sign up with the code from the email.
- [ ] Approve creators at `/admin/creators`. They get an email, and their page at `/c/handle` becomes public.
- [ ] Open `/cr/invite` on a phone, inside Instagram, and post a card to a story.
- [ ] The home page promises the first 1,000 priority placement. That is not built. Build it before switching to `live`.

## B. Live

### 6. Stripe
Do all of this in test mode first, then repeat with live keys.
- [ ] Activate the account and Connect, with Express accounts. Complete the platform profile and tell Stripe you hold payments until delivery.
- [ ] Stripe now calls Express a legacy account type and recommends Accounts v2 for new platforms. Confirm that your new account can still create Express accounts.
- [ ] **Settings > Payouts: set your own payouts to manual.** Otherwise Stripe sends money you are holding for creators to your bank.
- [ ] Developers > Webhooks, API version `2026-12-16.endive`, both to `https://collabberry.com/api/webhooks/stripe`:
  - "Your account" (secret goes in `STRIPE_WEBHOOK_SECRET`): `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.expired`, `transfer.created`, `transfer.reversed`, `refund.created`, `refund.updated`, `refund.failed`, `charge.dispute.created`, `charge.dispute.closed`
  - "Connected accounts" (secret goes in `STRIPE_CONNECT_WEBHOOK_SECRET`): `account.updated`, `payout.paid`, `payout.failed`, `payout.canceled`
- [ ] Make one full booking in test mode with card `4000 0000 0000 0077`, which makes the funds available at once. Follow it to a payout. The automated tests use a fake Stripe, so this is the first run against the real one.

### 7. Google sign-in
- [ ] Google Cloud > Credentials > OAuth client (Web), redirect URI `https://YOUR_PROJECT_REF.supabase.co/auth/v1/callback`. Paste the id and secret in Supabase > Authentication > Providers > Google. Then set `NEXT_PUBLIC_GOOGLE_SIGN_IN=on` and deploy again.

### 8. Shopify
- [ ] Create one CollabBerry app with the `read_orders` scope and webhooks `orders/create` and `orders/updated` to `https://collabberry.com/api/webhooks/shopify`. Its client secret is `SHOPIFY_WEBHOOK_SECRET`.
- [ ] To install it on stores of different brands, the app needs public distribution, and Shopify reviews that. Until then brands can upload order CSVs.

### 9. Uploads
- [ ] Supabase > Storage > Settings: raise the upload limit to 500 MB. The free plan stops at 50 MB.

### 10. Legal, before taking money
- [ ] Have a US lawyer review `/legal/terms` and `/legal/privacy`. They are first drafts.
- [ ] Ask the lawyer about holding customer funds. The site says "held", never "escrow", because escrow is a licensed activity in several states.
- [ ] Decide with an accountant how you collect W-9s and file 1099s. The app stores a status only and does not withhold tax.

### 11. Switch
- [ ] Approve your first creators at `/admin/creators`. Part A2 collects them before launch.
- [ ] Set `NEXT_PUBLIC_LAUNCH_MODE=live` and deploy again. The mode is built in, so changing the variable alone does nothing.
- [ ] Netlify > Functions: `release-escrow` shows as Scheduled and its log says `Release job: {...}`.

## Variables

| Name | Needed for | Where it comes from |
|---|---|---|
| `NEXT_PUBLIC_LAUNCH_MODE` | A | `teaser`, `creators` or `live` |
| `NEXT_PUBLIC_SITE_URL` | A | `https://collabberry.com` |
| `NEXT_PUBLIC_SUPABASE_URL` | A | Supabase > Project Settings |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | A | Supabase > API keys (`sb_publishable_`) |
| `SUPABASE_SECRET_KEY` | A | Supabase > API keys (`sb_secret_`) |
| `RESEND_API_KEY` | A | Resend |
| `EMAIL_FROM` | A | `CollabBerry <hello@collabberry.com>` |
| `HASH_SALT` | A | `openssl rand -hex 32` |
| `CRON_SECRET` | A | `openssl rand -hex 32` |
| `STRIPE_SECRET_KEY` | B | Stripe > API keys |
| `STRIPE_WEBHOOK_SECRET` | B | Stripe webhook, your account |
| `STRIPE_CONNECT_WEBHOOK_SECRET` | B | Stripe webhook, connected accounts |
| `SHOPIFY_WEBHOOK_SECRET` | B | Shopify app client secret |
