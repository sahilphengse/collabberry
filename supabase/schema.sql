-- Creator commerce engine: core schema (v1)
-- Creators, brands, products, universal links, clicks, orders, campaigns, payouts, lift tests.
-- Row Level Security on every table. Clicks and orders are written by server-side code (service role) only.

create extension if not exists pgcrypto;

-- ---------- Enums ----------
create type user_role as enum ('creator','brand','admin');
create type social_platform as enum ('instagram','youtube','whatsapp','moj','sharechat','josh','tiktok','x','snapchat','threads','linkedin','podcast','other');
create type sales_channel as enum ('amazon','shopify','tiktok_shop','walmart','target','brand_site','instagram_dm_checkout','retail_store','other');
create type booking_stage as enum ('booked','script','draft','approved','live','results','cancelled','refunded');
create type offer_status as enum ('offered','accepted','declined','live','completed','cancelled');
create type order_status as enum ('pending','confirmed','delivered','returned','cancelled');
create type attribution_type as enum ('link','code','partnership_ad','dm_checkout','lift_test');
create type payout_status as enum ('pending','processing','paid','failed');
create type campaign_status as enum ('draft','active','paused','completed');

-- ---------- People ----------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role user_role not null,
  full_name text,
  phone text,
  created_at timestamptz not null default now()
);

create table creators (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  display_name text not null,
  handle text unique not null,
  niche text,
  city text,
  country text not null default 'US',
  primary_language text,
  verified boolean not null default false,
  followers bigint not null default 0,
  engagement_rate numeric(5,2),
  avg_views bigint,
  price_per_post numeric(12,2),
  currency text not null default 'USD',
  fake_follower_pct numeric(5,2),
  audience jsonb not null default '{}'::jsonb,   -- {"age":{"18-24":52,...},"female_pct":86,"tiers":{"metro":48,...},"languages":{...}}
  stripe_account_ref text,                       -- Stripe Connect account id; bank details live at Stripe, never here
  tax_form_status text not null default 'missing' check (tax_form_status in ('missing','w9_received','w8ben_received')),
  rating numeric(3,2),
  review_count int not null default 0,
  avg_delivery_days numeric(4,1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table creator_accounts (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references creators(id) on delete cascade,
  platform social_platform not null,
  external_id text,
  handle text,
  token_ref text,                                -- reference to an encrypted token in Supabase Vault, never the token itself
  connected_at timestamptz not null default now(),
  last_synced_at timestamptz,
  unique (creator_id, platform)
);

create table brands (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  website text,
  category text,
  country text not null default 'US',
  plan text not null default 'starter',
  created_at timestamptz not null default now()
);

create table brand_members (
  brand_id uuid not null references brands(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','admin','member')),
  primary key (brand_id, user_id)
);

-- ---------- Catalogue ----------
create table products (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references brands(id) on delete cascade,
  sku text,
  name text not null,
  category text,
  price numeric(12,2),
  currency text not null default 'USD',
  image_url text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (brand_id, sku)
);

-- Where a universal link can send a shopper for this product (WhatsApp checkout, Amazon, Blinkit...)
create table product_destinations (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products(id) on delete cascade,
  channel sales_channel not null,
  url text not null,
  priority int not null default 100,             -- lower = preferred
  regions text[],                                -- e.g. quick commerce only where it delivers
  active boolean not null default true,
  unique (product_id, channel)
);

-- ---------- Campaigns ----------
create table campaigns (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references brands(id) on delete cascade,
  name text not null,
  status campaign_status not null default 'draft',
  budget numeric(14,2),
  currency text not null default 'USD',
  brief jsonb not null default '{}'::jsonb,      -- category, target ages, gender, tiers, language
  starts_on date,
  ends_on date,
  created_at timestamptz not null default now()
);

create table campaign_creators (
  campaign_id uuid not null references campaigns(id) on delete cascade,
  creator_id uuid not null references creators(id) on delete cascade,
  status offer_status not null default 'offered',
  fee numeric(12,2) not null default 0,
  commission_pct numeric(5,2) not null default 0,
  deliverables text,
  offered_at timestamptz not null default now(),
  responded_at timestamptz,
  primary key (campaign_id, creator_id)
);

-- ---------- Marketplace: the menu, the cart, the delivery ----------
-- Fixed-price packages a creator sells (the "dishes")
create table creator_packages (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references creators(id) on delete cascade,
  name text not null,                            -- "1 TikTok video", "UGC ad, 3 cuts", "Monthly ambassador"
  platform social_platform,
  deliverables text,
  price numeric(12,2) not null check (price >= 0),
  currency text not null default 'USD',
  delivery_days int not null default 7 check (delivery_days > 0),
  usage_rights text,                             -- e.g. "Spark Ads rights 30 days"
  active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- A brand buying a package (one cart line becomes one booking). Money sits in escrow until 'live'.
create table bookings (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references brands(id) on delete cascade,
  creator_id uuid not null references creators(id) on delete restrict,
  package_id uuid references creator_packages(id) on delete set null,
  campaign_id uuid references campaigns(id) on delete set null,
  product_id uuid references products(id) on delete set null,
  package_name text not null,                    -- snapshot at purchase time
  price numeric(12,2) not null check (price >= 0),
  platform_fee numeric(12,2) not null default 0 check (platform_fee >= 0),
  currency text not null default 'USD',
  stage booking_stage not null default 'booked',
  brief text,
  draft_url text,
  live_post_url text,
  stripe_payment_ref text,                       -- PaymentIntent id for the escrowed charge
  stripe_transfer_ref text,                      -- Transfer id when released to the creator
  due_on date,
  booked_at timestamptz not null default now(),
  live_at timestamptz,
  released_at timestamptz
);

-- Audit trail of every stage change (who moved it, when)
create table booking_events (
  id bigint generated always as identity primary key,
  booking_id uuid not null references bookings(id) on delete cascade,
  stage booking_stage not null,
  actor uuid references auth.users(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

create table reviews (
  booking_id uuid primary key references bookings(id) on delete cascade,
  creator_id uuid not null references creators(id) on delete cascade,
  brand_id uuid not null references brands(id) on delete cascade,
  rating int not null check (rating between 1 and 5),
  body text,
  created_at timestamptz not null default now()
);

-- ---------- Universal links and tracking ----------
create table links (
  id uuid primary key default gen_random_uuid(),
  code text unique not null default encode(gen_random_bytes(5),'hex'),
  creator_id uuid not null references creators(id) on delete cascade,
  product_id uuid not null references products(id) on delete cascade,
  campaign_id uuid references campaigns(id) on delete set null,
  platform social_platform,
  post_url text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table clicks (
  id bigint generated always as identity primary key,
  link_id uuid not null references links(id) on delete cascade,
  clicked_at timestamptz not null default now(),
  platform social_platform,
  routed_channel sales_channel,
  device text,
  country text,
  region text,
  city text,
  visitor_hash text,                             -- salted hash, no raw IP stored
  session_id text
);

create table orders (
  id uuid primary key default gen_random_uuid(),
  link_id uuid references links(id) on delete set null,
  click_id bigint references clicks(id) on delete set null,
  creator_id uuid references creators(id) on delete set null,
  brand_id uuid not null references brands(id) on delete cascade,
  product_id uuid references products(id) on delete set null,
  campaign_id uuid references campaigns(id) on delete set null,
  booking_id uuid references bookings(id) on delete set null,
  channel sales_channel not null,
  external_order_id text not null,
  quantity int not null default 1 check (quantity > 0),
  amount numeric(14,2) not null check (amount >= 0),
  currency text not null default 'USD',
  status order_status not null default 'pending',
  attribution attribution_type not null default 'link',
  ordered_at timestamptz not null default now(),
  unique (channel, external_order_id)
);

-- ---------- Money out ----------
create table payouts (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references creators(id) on delete cascade,
  period_start date not null,
  period_end date not null,
  gross_amount numeric(14,2) not null default 0,
  backup_withholding numeric(14,2) not null default 0,   -- only if the creator has no valid W-9 on file
  adjustments numeric(14,2) not null default 0,
  net_amount numeric(14,2) generated always as (gross_amount - backup_withholding + adjustments) stored,
  currency text not null default 'USD',
  status payout_status not null default 'pending',
  provider_reference text,
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create table payout_items (
  id uuid primary key default gen_random_uuid(),
  payout_id uuid not null references payouts(id) on delete cascade,
  order_id uuid references orders(id) on delete set null,
  campaign_id uuid references campaigns(id) on delete set null,
  booking_id uuid references bookings(id) on delete set null,
  kind text not null check (kind in ('commission','fee','bonus','adjustment')),
  amount numeric(14,2) not null
);

-- ---------- Proof: lift tests ----------
create table lift_tests (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references campaigns(id) on delete cascade,
  test_regions text[] not null,
  control_regions text[] not null,
  channels sales_channel[],
  baseline_start date,
  test_start date,
  test_end date,
  test_growth_pct numeric(7,2),
  control_growth_pct numeric(7,2),
  incremental_sales numeric(14,2),
  status text not null default 'planned' check (status in ('planned','running','analysed')),
  created_at timestamptz not null default now()
);

-- ---------- Indexes ----------
create index on creator_accounts (creator_id);
create index on products (brand_id);
create index on product_destinations (product_id);
create index on campaigns (brand_id);
create index on campaign_creators (creator_id);
create index on links (creator_id);
create index on links (product_id);
create index on links (campaign_id);
create index on clicks (link_id, clicked_at);
create index on orders (creator_id, ordered_at);
create index on orders (brand_id, ordered_at);
create index on orders (campaign_id);
create index on orders (link_id);
create index on orders (click_id);
create index on orders (product_id);
create index on payouts (creator_id);
create index on payout_items (payout_id);
create index on payout_items (order_id);
create index on payout_items (campaign_id);
create index on lift_tests (campaign_id);
create index on creator_packages (creator_id);
create index on bookings (brand_id, booked_at);
create index on bookings (creator_id, booked_at);
create index on bookings (package_id);
create index on bookings (campaign_id);
create index on bookings (product_id);
create index on booking_events (booking_id);
create index on booking_events (actor);
create index on reviews (creator_id);
create index on reviews (brand_id);
create index on orders (booking_id);
create index on payout_items (booking_id);
create index on brand_members (user_id);

-- ---------- Helper functions for RLS ----------
create or replace function public.is_brand_member(b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from brand_members where brand_id = b and user_id = (select auth.uid()));
$$;

create or replace function public.my_creator_id()
returns uuid language sql stable security definer set search_path = public as $$
  select id from creators where user_id = (select auth.uid());
$$;

revoke execute on function public.is_brand_member(uuid) from anon;
revoke execute on function public.my_creator_id() from anon;

-- ---------- Row Level Security ----------
alter table profiles enable row level security;
alter table creators enable row level security;
alter table creator_accounts enable row level security;
alter table brands enable row level security;
alter table brand_members enable row level security;
alter table products enable row level security;
alter table product_destinations enable row level security;
alter table campaigns enable row level security;
alter table campaign_creators enable row level security;
alter table links enable row level security;
alter table clicks enable row level security;
alter table orders enable row level security;
alter table payouts enable row level security;
alter table payout_items enable row level security;
alter table lift_tests enable row level security;
alter table creator_packages enable row level security;
alter table bookings enable row level security;
alter table booking_events enable row level security;
alter table reviews enable row level security;

-- packages: the public menu; creators edit their own
create policy pkg_read on creator_packages for select to authenticated using (true);
create policy pkg_owner_write on creator_packages for all to authenticated
  using (creator_id = (select public.my_creator_id())) with check (creator_id = (select public.my_creator_id()));

-- bookings: brand and creator on the booking can read. Creation, payment and stage changes
-- go through server functions (service role) so escrow and Stripe stay in sync.
create policy bk_brand_read on bookings for select to authenticated using ((select public.is_brand_member(brand_id)));
create policy bk_creator_read on bookings for select to authenticated using (creator_id = (select public.my_creator_id()));

create policy be_read on booking_events for select to authenticated
  using (exists (select 1 from bookings b where b.id = booking_id
    and ((select public.is_brand_member(b.brand_id)) or b.creator_id = (select public.my_creator_id()))));

-- reviews: public; only the booking's brand can write one, after the post is live
create policy rv_read on reviews for select to authenticated using (true);
create policy rv_brand_insert on reviews for insert to authenticated
  with check ((select public.is_brand_member(brand_id)) and exists (
    select 1 from bookings b where b.id = booking_id and b.brand_id = reviews.brand_id
      and b.creator_id = reviews.creator_id and b.stage in ('live','results')));

-- profiles: each user sees and edits only their own
create policy profiles_self_select on profiles for select to authenticated using (id = (select auth.uid()));
create policy profiles_self_insert on profiles for insert to authenticated with check (id = (select auth.uid()));
create policy profiles_self_update on profiles for update to authenticated using (id = (select auth.uid()));

-- creators: public profile is readable by any signed-in user (the LinkedIn side); owner edits
create policy creators_read on creators for select to authenticated using (true);
create policy creators_insert_self on creators for insert to authenticated with check (user_id = (select auth.uid()));
create policy creators_update_self on creators for update to authenticated using (user_id = (select auth.uid()));

-- creator_accounts: owner only
create policy ca_owner_all on creator_accounts for all to authenticated
  using (creator_id = (select public.my_creator_id())) with check (creator_id = (select public.my_creator_id()));

-- brands and members
create policy brands_member_read on brands for select to authenticated using ((select public.is_brand_member(id)));
create policy brands_member_update on brands for update to authenticated using ((select public.is_brand_member(id)));
create policy bm_self_read on brand_members for select to authenticated using (user_id = (select auth.uid()) or (select public.is_brand_member(brand_id)));

-- products: readable by signed-in users (creators browse catalogue), managed by brand members
create policy products_read on products for select to authenticated using (true);
create policy products_brand_write on products for insert to authenticated with check ((select public.is_brand_member(brand_id)));
create policy products_brand_update on products for update to authenticated using ((select public.is_brand_member(brand_id)));
create policy products_brand_delete on products for delete to authenticated using ((select public.is_brand_member(brand_id)));

create policy pd_read on product_destinations for select to authenticated using (true);
create policy pd_brand_write on product_destinations for all to authenticated
  using ((select public.is_brand_member((select brand_id from products p where p.id = product_id))))
  with check ((select public.is_brand_member((select brand_id from products p where p.id = product_id))));

-- campaigns: brand members manage; creators see campaigns they are offered
create policy campaigns_brand_all on campaigns for all to authenticated
  using ((select public.is_brand_member(brand_id))) with check ((select public.is_brand_member(brand_id)));
create policy campaigns_creator_read on campaigns for select to authenticated
  using (exists (select 1 from campaign_creators cc where cc.campaign_id = id and cc.creator_id = (select public.my_creator_id())));

create policy cc_brand_all on campaign_creators for all to authenticated
  using ((select public.is_brand_member((select brand_id from campaigns c where c.id = campaign_id))))
  with check ((select public.is_brand_member((select brand_id from campaigns c where c.id = campaign_id))));
create policy cc_creator_read on campaign_creators for select to authenticated using (creator_id = (select public.my_creator_id()));
create policy cc_creator_respond on campaign_creators for update to authenticated using (creator_id = (select public.my_creator_id()));

-- links: creator owns; brand sees links to its products
create policy links_creator_all on links for all to authenticated
  using (creator_id = (select public.my_creator_id())) with check (creator_id = (select public.my_creator_id()));
create policy links_brand_read on links for select to authenticated
  using ((select public.is_brand_member((select brand_id from products p where p.id = product_id))));

-- clicks and orders: read-only for the parties involved; written by the server (service role bypasses RLS)
create policy clicks_creator_read on clicks for select to authenticated
  using (exists (select 1 from links l where l.id = link_id and l.creator_id = (select public.my_creator_id())));
create policy clicks_brand_read on clicks for select to authenticated
  using (exists (select 1 from links l join products p on p.id = l.product_id where l.id = link_id and (select public.is_brand_member(p.brand_id))));

create policy orders_creator_read on orders for select to authenticated using (creator_id = (select public.my_creator_id()));
create policy orders_brand_read on orders for select to authenticated using ((select public.is_brand_member(brand_id)));

-- payouts: creator sees own
create policy payouts_creator_read on payouts for select to authenticated using (creator_id = (select public.my_creator_id()));
create policy pi_creator_read on payout_items for select to authenticated
  using (exists (select 1 from payouts po where po.id = payout_id and po.creator_id = (select public.my_creator_id())));

-- lift tests: brand members
create policy lift_brand_all on lift_tests for all to authenticated
  using ((select public.is_brand_member((select brand_id from campaigns c where c.id = campaign_id))))
  with check ((select public.is_brand_member((select brand_id from campaigns c where c.id = campaign_id))));

-- ---------- The ranking engine's data: proven ROAS per creator per category ----------
-- Spend = what brands paid for live bookings; sales = confirmed orders attributed to those bookings.
create view creator_category_roas with (security_invoker = true) as
select
  b.creator_id,
  coalesce(p.category, cr.niche) as category,
  sum(b.price) as spend,
  sum(s.sales) as sales,
  case when sum(b.price) > 0 then round(sum(s.sales) / sum(b.price), 2) end as roas,
  sum(s.orders) as orders,
  count(*) as live_bookings
from bookings b
join creators cr on cr.id = b.creator_id
left join products p on p.id = b.product_id
cross join lateral (
  select coalesce(sum(o.amount), 0) as sales, count(*) as orders
  from orders o
  where o.booking_id = b.id and o.status in ('confirmed','delivered')
) s
where b.stage in ('live','results')
group by b.creator_id, coalesce(p.category, cr.niche);

-- keep updated_at fresh
create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;
create trigger creators_touch before update on creators for each row execute function public.touch_updated_at();
