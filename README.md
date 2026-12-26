# CollabBerry

A US marketplace where brands book creators at fixed prices, ranked by the sales they drove.
Next.js 15, Supabase, Stripe Connect, Resend, Netlify. To put it online, follow [DEPLOY.md](DEPLOY.md).

## Run it locally

You need Node 22, pnpm 10 and Docker.

```bash
pnpm install
cp .env.example .env.local
pnpm db:start        # prints the local keys: copy Publishable and Secret into .env.local
pnpm db:seed         # 16 fake creators, local databases only
pnpm dev             # http://127.0.0.1:3000
```

Also set `CRON_SECRET` and `HASH_SALT` in `.env.local` (any text works locally). Set `NEXT_PUBLIC_LAUNCH_MODE=live` to see the marketplace.
Sign-in emails land in the local inbox at http://127.0.0.1:54324. Make yourself an admin with `pnpm admin:grant you@example.com`.

A variable set in your shell wins over `.env.local`. If the app says "permission denied", check for an old `SUPABASE_SECRET_KEY`.

To try payments with Stripe test keys, forward events and copy the printed secret into `STRIPE_WEBHOOK_SECRET`:

```bash
stripe listen --forward-to 127.0.0.1:3000/api/webhooks/stripe --forward-connect-to 127.0.0.1:3000/api/webhooks/stripe
```

## Check it

| Command | What it checks |
|---|---|
| `pnpm test` | Fee, ROAS and release rules, CSV and Shopify parsing, signatures |
| `pnpm test:db` | RLS for every role, and the booking engine, inside Postgres |
| `pnpm db:lint`, `pnpm db:advisors` | Supabase's own linter and security advisor |
| `pnpm e2e` | Builds every launch mode, then runs every flow in a browser |

`pnpm e2e` uses the local Supabase and a fake Stripe and Resend (`e2e/fakes.ts`), so it needs no keys and never touches real accounts.

## How it fits together

- **Launch mode.** `src/middleware.ts` closes everything except the teaser, `/login`, `/admin`, `/auth` and `/api` hooks unless the mode is `live`. The mode `creators` also opens creator sign-up, profiles, packages and public creator pages; brands join the waitlist and nothing can be booked. If `NEXT_PUBLIC_SUPABASE_URL` is empty, only the teaser is open and signups go to Netlify Forms (`public/__forms.html`).
- **Money.** Checkout freezes the cart. The Stripe webhook creates the bookings. Every later step is a SQL function in `supabase/migrations/*_booking_engine.sql` that locks the booking, checks who is asking and writes `booking_events`. `src/lib/payments.ts` calls Stripe, and only webhooks change payment state.
- **Release.** `netlify/functions/release-escrow.mts` runs hourly and calls `/api/jobs/release`. A payment is due 72 hours after live, or when the brand approves, unless a dispute is open.
- **Access.** RLS decides rows and column grants decide fields. `serviceClient()` skips both, so it is only used after an `auth.ts` check.
- **Creator numbers.** Every creator gets a number in signup order, and joining the waitlist reserves one (`*_founding_creators.sql`). `/cr/invite` shows the card, `/join/NUMBER` is the invite link.
- **Tracking.** `/r/[code]` logs a click and adds `?cb=CODE` to the store link. Shopify sends that back with the order. CSV uploads use a code column or a chosen booking.

After changing a migration run `pnpm db:reset && pnpm db:types`.
