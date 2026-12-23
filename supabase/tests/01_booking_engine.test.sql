begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
truncate brands, creators, profiles, waitlist cascade;  -- ignore seeded rows; rolled back at the end
select plan(54);

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000b1', 'b1@test.dev'), ('00000000-0000-0000-0000-0000000000c1', 'c1@test.dev'), ('00000000-0000-0000-0000-0000000000a1', 'a1@test.dev');
insert into profiles (id, role) values ('00000000-0000-0000-0000-0000000000a1', 'admin');
insert into brands (id, name) values ('10000000-0000-0000-0000-0000000000b1', 'One'), ('10000000-0000-0000-0000-0000000000b2', 'Two');
insert into brand_members values ('10000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b1', 'owner');
insert into creators (id, user_id, display_name, handle, approval_status, stripe_account_ref, payouts_enabled, categories) values
  ('20000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000c1', 'C1', 'c1', 'approved', 'acct_1', true, '{beauty}');
insert into creator_packages (id, creator_id, name, price, platform) values ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-0000000000c1', 'P', 100, 'tiktok');
insert into products (id, brand_id, name, category) values ('40000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-0000000000b1', 'Prod', 'beauty');
insert into cart_items (brand_id, package_id) values ('10000000-0000-0000-0000-0000000000b1', '30000000-0000-0000-0000-000000000001');
insert into checkouts (id, brand_id, amount_total) values ('80000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-0000000000b1', 460);
insert into checkout_items (id, checkout_id, creator_id, package_id, product_id, package_name, delivery_days, price, platform_fee)
select ('90000000-0000-0000-0000-00000000000' || n)::uuid, '80000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-0000000000c1', '30000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-0000000000b1', 'P' || n, 7, 100, 15
from generate_series(1, 4) n;

-- ids: b(n) = booking created from checkout item n
create function pg_temp.b(n int) returns uuid language sql as $$ select id from public.bookings where checkout_item_id = ('90000000-0000-0000-0000-00000000000' || n)::uuid $$;
grant execute on function pg_temp.b(int) to service_role;
\set brand '''00000000-0000-0000-0000-0000000000b1'''
\set creator '''00000000-0000-0000-0000-0000000000c1'''
\set admin '''00000000-0000-0000-0000-0000000000a1'''

-- the functions run with the privileges the app has
set local role service_role;

-- ---------- payment ----------
select throws_ok($$select fulfil_checkout('80000000-0000-0000-0000-000000000001', 'pi_1', 'ch_1', 100, 'usd')$$, 'P0001', null, 'wrong amount creates nothing');
select is((select count(*)::int from bookings), 0, 'no booking before payment');
select is((select count(*)::int from fulfil_checkout('80000000-0000-0000-0000-000000000001', 'pi_1', 'ch_1', 46000, 'usd')), 4, 'one booking per item');
select is((select count(*)::int from fulfil_checkout('80000000-0000-0000-0000-000000000001', 'pi_1', 'ch_1', 46000, 'usd')), 0, 'webhook replay is a no-op');
select is((select count(*)::int from bookings), 4, 'still four bookings');
select is((select count(*)::int from links where booking_id is not null), 4, 'each booking has a tracked link');
select is((select sum(amount) from booking_events where kind = 'payment'), 460.00, 'payments are on the audit trail');
select is((select count(*)::int from cart_items), 0, 'cart is emptied');

-- ---------- happy path (booking 1) ----------
select throws_ok(format('select mark_live(%L, %L, %L)', pg_temp.b(1), :creator, 'https://x.co/1'), 'P0001', null, 'cannot go live before approval');
select throws_ok(format('select submit_deliverable(%L, %L, %L, %L, null, null)', pg_temp.b(1), :brand, 'script', 'hi'), '42501', null, 'brand cannot submit the script');
select throws_ok(format('select submit_deliverable(%L, %L, %L, %L, null, null)', pg_temp.b(1), :creator, 'draft', 'hi'), 'P0001', null, 'no draft before an approved script');
select lives_ok(format('select submit_deliverable(%L, %L, %L, %L, null, null)', pg_temp.b(1), :creator, 'script', 'hi'), 'creator submits a script');
select throws_ok(format('select review_deliverable(%L, %L, %L, true, null)', pg_temp.b(1), :creator, 'script'), '42501', null, 'creator cannot approve their own script');
select throws_ok(format('select review_deliverable(%L, %L, %L, false, %L)', pg_temp.b(1), :brand, 'script', ' '), 'P0001', null, 'change requests need feedback');
select lives_ok(format('select review_deliverable(%L, %L, %L, false, %L)', pg_temp.b(1), :brand, 'script', 'shorter'), 'brand requests changes');
select lives_ok(format('select submit_deliverable(%L, %L, %L, %L, null, null)', pg_temp.b(1), :creator, 'script', 'v2'), 'creator resubmits');
select is((select max(version) from deliverables where booking_id = pg_temp.b(1)), 2, 'versions are kept');
select lives_ok(format('select review_deliverable(%L, %L, %L, true, null)', pg_temp.b(1), :brand, 'script'), 'brand approves the script');
select lives_ok(format('select submit_deliverable(%L, %L, %L, null, %L, null)', pg_temp.b(1), :creator, 'draft', 'https://x.co/d'), 'creator submits a draft');
select throws_ok(format('select claim_refund(%L, %L, false, null)', pg_temp.b(1), :brand), 'P0001', null, 'no self-serve refund once the draft is in');
select throws_ok(format('select claim_refund(%L, %L, true, null)', pg_temp.b(1), :admin), 'P0001', null, 'not even an admin without a dispute');
select lives_ok(format('select review_deliverable(%L, %L, %L, true, null)', pg_temp.b(1), :brand, 'draft'), 'brand approves the draft');
select is((select stage from bookings where id = pg_temp.b(1)), 'approved', 'stage is approved');
select throws_ok(format('select mark_live(%L, %L, %L)', pg_temp.b(1), :creator, 'javascript:alert(1)'), 'P0001', null, 'post url must be https');
select lives_ok(format('select mark_live(%L, %L, %L)', pg_temp.b(1), :creator, 'https://x.co/1'), 'creator marks it live');

-- ---------- release rules ----------
select is((select count(*)::int from claim_release(pg_temp.b(1))), 0, 'not releasable right after going live');
update bookings set live_at = now() - interval '71 hours 59 minutes' where id = pg_temp.b(1);
select is((select count(*)::int from due_releases()), 0, 'not releasable at 71h59');
update bookings set live_at = now() - interval '72 hours' where id = pg_temp.b(1);
select is((select count(*)::int from due_releases()), 1, 'releasable at 72h');
update creators set payouts_enabled = false;
select is((select count(*)::int from due_releases()), 0, 'held until the creator can receive payouts');
update creators set payouts_enabled = true;
select is((select count(*)::int from claim_release(pg_temp.b(1))), 1, 'first claim wins');
select is((select count(*)::int from claim_release(pg_temp.b(1))), 0, 'second claim gets nothing');
select throws_ok(format('select open_dispute(%L, %L, %L)', pg_temp.b(1), :brand, 'late'), 'P0001', null, 'no dispute once release started');
select throws_ok(format('select confirm_release(%L, %L, 11500)', pg_temp.b(1), 'tr_1'), 'P0001', null, 'transfer must equal the package price');
select is(confirm_release(pg_temp.b(1), 'tr_1', 10000), true, 'transfer webhook completes the release');
select is(confirm_release(pg_temp.b(1), 'tr_1', 10000), false, 'replay is a no-op');
select throws_ok(format('select confirm_release(%L, %L, 10000)', pg_temp.b(1), 'tr_2'), 'P0001', null, 'a second transfer is flagged');
select is((select stage from bookings where id = pg_temp.b(1)), 'results', 'stage is results');

-- ---------- brand approval releases early; a dispute blocks it (booking 2) ----------
update bookings set stage = 'live', live_at = now() where id = pg_temp.b(2);
select lives_ok(format('select approve_release(%L, %L)', pg_temp.b(2), :brand), 'brand approves early release');
select is((select count(*)::int from due_releases()), 1, 'approved booking is due immediately');
select lives_ok(format('select open_dispute(%L, %L, %L)', pg_temp.b(2), :brand, 'wrong product'), 'brand opens a dispute');
select is((select count(*)::int from due_releases()), 0, 'an open dispute blocks release');
select throws_ok(format('select continue_dispute((select id from disputes limit 1), %L, null)', :brand), '42501', null, 'only an admin settles disputes');
select is((select count(*)::int from claim_refund(pg_temp.b(2), :admin, true, 'agreed')), 1, 'admin can refund a disputed booking');
select is(confirm_refund(pg_temp.b(2), 're_2', 11500), true, 'refund webhook completes it');
select is((select status from disputes where booking_id = pg_temp.b(2)), 'refunded', 'dispute is closed as refunded');

-- ---------- refund before draft (booking 3), chargeback (booking 4) ----------
select is((select count(*)::int from claim_refund(pg_temp.b(3), :brand, false, null)), 1, 'brand refunds before draft');
select throws_ok(format('select submit_deliverable(%L, %L, %L, %L, null, null)', pg_temp.b(3), :creator, 'script', 'x'), 'P0001', null, 'work stops once a refund is requested');
select is(open_chargeback('pi_1', 'dp_1'), 2, 'chargeback freezes every unpaid, unrefunded booking');

select throws_ok(format('select claim_refund(%L, %L, false, null)', pg_temp.b(4), :brand), 'P0001', null, 'a chargeback cannot also be refunded');
select is(open_chargeback('pi_1', 'dp_1') >= 0 and (select count(*) from disputes where booking_id = pg_temp.b(4)) = 1, true, 'chargeback replay opens nothing new');
select lives_ok($$select close_chargeback('pi_1', 'dp_1', true)$$, 'chargeback lost');
select is((select stage from bookings where id = pg_temp.b(4)), 'refunded', 'an unreleased booking ends as refunded');

-- ---------- attribution ----------
select is(ingest_order('10000000-0000-0000-0000-0000000000b1', 'shopify', 'o1', (select code from links where booking_id = pg_temp.b(1)), null, null, 460, 'USD', 1, 'confirmed', now(), now()), 'attributed', 'order with a tracked code is attributed');
select is(ingest_order('10000000-0000-0000-0000-0000000000b2', 'shopify', 'o2', (select code from links where booking_id = pg_temp.b(1)), null, null, 460, 'USD', 1, 'confirmed', now(), now()), 'unmatched', 'another brand cannot claim the code');

select * from finish();
rollback;
