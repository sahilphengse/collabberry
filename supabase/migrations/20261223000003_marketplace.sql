-- Tables and columns the MVP needs on top of the core schema.

-- ---------- Waitlist: anon may insert, only the service role may read ----------
create table waitlist (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email) and length(email) <= 254 and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role text not null check (role in ('brand', 'creator')),
  source text check (length(source) <= 64),
  created_at timestamptz not null default now()
);
alter table waitlist enable row level security;
create policy waitlist_anon_insert on waitlist for insert to anon
  with check (role in ('brand', 'creator') and length(email) <= 254);
grant insert (email, role, source) on waitlist to anon;

-- ---------- Creators ----------
alter table creators
  add column is_sample boolean not null default false,
  add column bio text check (length(bio) <= 600),
  add column categories text[] not null default '{}',
  add column avatar_path text,
  add column approval_status text not null default 'pending' check (approval_status in ('pending', 'approved', 'rejected')),
  add column payouts_enabled boolean not null default false,     -- mirrors Stripe, set by account.updated
  add column tax_form_submitted_at timestamptz,                  -- creator says it is done; an admin confirms tax_form_status
  add constraint creators_handle_format check (handle ~ '^[a-z0-9][a-z0-9_.]{1,29}$');
create unique index creators_stripe_account_key on creators (stripe_account_ref);
create index creators_approved_idx on creators (approval_status);
grant select (is_sample, bio, categories, avatar_path, approval_status) on creators to authenticated;
grant insert (bio, categories), update (bio, categories, avatar_path) on creators to authenticated;

drop policy creators_read on creators;
create policy creators_read on creators for select to authenticated
  using (approval_status = 'approved' or user_id = (select auth.uid()));

alter table creator_packages add constraint creator_packages_price_range check (price between 5 and 100000);

-- ---------- Brands ----------
alter table brands
  add column categories text[] not null default '{}',
  add column target_audience jsonb not null default '{}'::jsonb;
grant update (categories, target_audience) on brands to authenticated;

-- a tracked link redirects shoppers here, so only web URLs
alter table product_destinations add constraint product_destinations_url_web check (url ~* '^https?://[^\s]+$');

create table brand_shops (                        -- maps a Shopify store to the brand that owns it
  shop_domain text primary key check (shop_domain ~ '^[a-z0-9][a-z0-9-]*\.myshopify\.com$'),
  brand_id uuid not null references brands(id) on delete cascade,
  created_at timestamptz not null default now()
);
create index on brand_shops (brand_id);
alter table brand_shops enable row level security;
create policy brand_shops_read on brand_shops for select to authenticated using (private.is_brand_member(brand_id));
grant select on brand_shops to authenticated;

-- ---------- Cart and checkout ----------
create table cart_items (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references brands(id) on delete cascade,
  package_id uuid not null references creator_packages(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  brief text check (length(brief) <= 4000),
  created_at timestamptz not null default now(),
  unique (brand_id, package_id)
);
create index on cart_items (package_id);
create index on cart_items (product_id);
alter table cart_items enable row level security;
create policy cart_brand_all on cart_items for all to authenticated
  using (private.is_brand_member(brand_id))
  with check (private.is_brand_member(brand_id)
    and (product_id is null or exists (select 1 from products p where p.id = product_id and p.brand_id = cart_items.brand_id)));
grant select, insert, update, delete on cart_items to authenticated;

-- One Stripe Checkout Session. Prices are frozen here; bookings only exist once Stripe confirms payment.
create table checkouts (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references brands(id) on delete cascade,
  created_by uuid references auth.users(id) on delete set null,
  status text not null default 'open' check (status in ('open', 'paid', 'expired')),
  currency text not null default 'USD',
  amount_total numeric(14,2) not null check (amount_total > 0),
  stripe_session_ref text unique,
  stripe_payment_ref text,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index on checkouts (brand_id);
create index on checkouts (created_by);
alter table checkouts enable row level security;
create policy checkouts_brand_read on checkouts for select to authenticated using (private.is_brand_member(brand_id));
grant select on checkouts to authenticated;

create table checkout_items (
  id uuid primary key default gen_random_uuid(),
  checkout_id uuid not null references checkouts(id) on delete cascade,
  creator_id uuid not null references creators(id) on delete restrict,
  package_id uuid references creator_packages(id) on delete set null,
  product_id uuid references products(id) on delete set null,
  package_name text not null,
  deliverables text,
  usage_rights text,
  delivery_days int not null,
  price numeric(12,2) not null check (price > 0),
  platform_fee numeric(12,2) not null check (platform_fee >= 0),
  brief text
);
create index on checkout_items (checkout_id);
create index on checkout_items (creator_id);
create index on checkout_items (package_id);
create index on checkout_items (product_id);
alter table checkout_items enable row level security;
create policy checkout_items_brand_read on checkout_items for select to authenticated
  using (exists (select 1 from checkouts c where c.id = checkout_id and private.is_brand_member(c.brand_id)));
grant select on checkout_items to authenticated;

-- ---------- Bookings ----------
alter table bookings
  add column checkout_item_id uuid unique references checkout_items(id) on delete set null,
  add column deliverables text,
  add column usage_rights text,
  add column discount_code text check (discount_code ~ '^[A-Za-z0-9_-]{2,40}$'),
  add column stripe_charge_ref text,
  add column stripe_refund_ref text,
  add column release_approved_at timestamptz,       -- brand released early, or an admin closed a dispute
  add column release_started_at timestamptz,        -- claim: a transfer is being created
  add column release_attempt int not null default 1,
  add column refund_started_at timestamptz,         -- claim: a refund is being created
  add column refund_attempt int not null default 1,
  add column refunded_at timestamptz,
  add constraint bookings_one_money_out check (released_at is null or refunded_at is null),
  add constraint bookings_one_claim check (release_started_at is null or refund_started_at is null);
create unique index bookings_discount_code_key on bookings (brand_id, lower(discount_code)) where discount_code is not null;
create index bookings_payment_ref_idx on bookings (stripe_payment_ref);
create index bookings_awaiting_release_idx on bookings (live_at) where stage = 'live' and released_at is null;

alter table booking_events
  add column kind text not null default 'stage'
    check (kind in ('stage', 'note', 'payment', 'release', 'release_failed', 'release_reversed', 'refund_requested', 'refund', 'refund_failed', 'dispute')),
  add column amount numeric(14,2),
  add column stripe_ref text;
-- the same Stripe object can never be booked twice
create unique index booking_events_money_key on booking_events (booking_id, kind, stripe_ref) where stripe_ref is not null;

create table deliverables (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  kind text not null check (kind in ('script', 'draft')),
  version int not null,
  body text check (length(body) <= 20000),
  external_url text check (external_url ~* '^https://[^\s]+$'),
  storage_path text,
  status text not null default 'submitted' check (status in ('submitted', 'changes_requested', 'approved')),
  feedback text check (length(feedback) <= 4000),
  submitted_at timestamptz not null default now(),
  reviewed_at timestamptz,
  unique (booking_id, kind, version),
  check (body is not null or external_url is not null or storage_path is not null)
);
alter table deliverables enable row level security;
create policy deliverables_party_read on deliverables for select to authenticated
  using (exists (select 1 from bookings b where b.id = booking_id));   -- bookings RLS already limits this to the two parties
grant select on deliverables to authenticated;

create table disputes (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  source text not null default 'party' check (source in ('party', 'chargeback')),
  opened_by uuid references auth.users(id) on delete set null,
  reason text not null check (length(reason) between 1 and 4000),
  status text not null default 'open' check (status in ('open', 'continued', 'refunded')),
  resolution_note text,
  resolved_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create unique index disputes_one_open on disputes (booking_id) where status = 'open';
create index on disputes (booking_id);
create index on disputes (opened_by);
create index on disputes (resolved_by);
alter table disputes enable row level security;
create policy disputes_party_read on disputes for select to authenticated
  using (exists (select 1 from bookings b where b.id = booking_id));
grant select on disputes to authenticated;

-- ---------- Tracking ----------
alter table links add column booking_id uuid unique references bookings(id) on delete cascade;
grant select (booking_id) on links to authenticated;
-- creators manage their own ad-hoc links; the link that proves a paid booking belongs to the server
drop policy links_creator_all on links;
create policy links_creator_read on links for select to authenticated using (creator_id = (select private.my_creator_id()));
create policy links_creator_insert on links for insert to authenticated
  with check (creator_id = (select private.my_creator_id()) and booking_id is null);
create policy links_creator_update on links for update to authenticated
  using (creator_id = (select private.my_creator_id()) and booking_id is null)
  with check (creator_id = (select private.my_creator_id()) and booking_id is null);
create policy links_creator_delete on links for delete to authenticated
  using (creator_id = (select private.my_creator_id()) and booking_id is null);

-- order ids are only unique within one brand's store; v1 let one brand's upload collide with another's
alter table orders drop constraint orders_channel_external_order_id_key;
alter table orders add constraint orders_brand_channel_external_key unique (brand_id, channel, external_order_id);
alter table orders add column source_updated_at timestamptz;

alter table payouts add constraint payouts_provider_reference_key unique (provider_reference);

-- ---------- Reviews keep the creator's rating current ----------
create function private.sync_creator_rating()
returns trigger language plpgsql security definer set search_path = '' as $$
declare c uuid := coalesce(new.creator_id, old.creator_id);
begin
  update public.creators set
    rating = (select round(avg(r.rating), 2) from public.reviews r where r.creator_id = c),
    review_count = (select count(*) from public.reviews r where r.creator_id = c)
  where id = c;
  return null;
end $$;
revoke execute on function private.sync_creator_rating() from public, anon, authenticated;
create trigger reviews_sync_rating after insert or update or delete on reviews
  for each row execute function private.sync_creator_rating();

-- ---------- Server-only bookkeeping (not reachable through the API) ----------
create table private.stripe_events (
  id text primary key,
  type text not null,
  processed_at timestamptz not null default now()
);
create table private.rate_limits (
  key text not null,
  window_start timestamptz not null,
  hits int not null default 1,
  primary key (key, window_start)
);
alter table private.stripe_events enable row level security;
alter table private.rate_limits enable row level security;
grant select, insert, update, delete on private.stripe_events, private.rate_limits to service_role;

-- ---------- Storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('deliverables', 'deliverables', false, 524288000,
   array['video/mp4','video/quicktime','video/webm','image/jpeg','image/png','image/webp','application/pdf','text/plain']),
  ('avatars', 'avatars', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;
-- No storage.objects policies on purpose: uploads and downloads only happen through URLs the server signs.
