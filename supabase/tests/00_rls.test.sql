begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
truncate brands, creators, profiles, waitlist cascade;  -- ignore seeded rows; rolled back at the end
select plan(50);

-- ---------- fixtures: two brands, two creators, one admin ----------
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-0000000000b1', 'b1@test.dev'), ('00000000-0000-0000-0000-0000000000b2', 'b2@test.dev'),
  ('00000000-0000-0000-0000-0000000000c1', 'c1@test.dev'), ('00000000-0000-0000-0000-0000000000c2', 'c2@test.dev'),
  ('00000000-0000-0000-0000-0000000000d1', 'new@test.dev');
insert into profiles (id, role) values
  ('00000000-0000-0000-0000-0000000000b1', 'brand'), ('00000000-0000-0000-0000-0000000000b2', 'brand'),
  ('00000000-0000-0000-0000-0000000000c1', 'creator'), ('00000000-0000-0000-0000-0000000000c2', 'creator');
insert into brands (id, name) values ('10000000-0000-0000-0000-0000000000b1', 'One'), ('10000000-0000-0000-0000-0000000000b2', 'Two');
insert into brand_members (brand_id, user_id, role) values
  ('10000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b1', 'owner'),
  ('10000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000b2', 'owner');
insert into creators (id, user_id, display_name, handle, approval_status, stripe_account_ref) values
  ('20000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000c1', 'C1', 'c1', 'approved', 'acct_1'),
  ('20000000-0000-0000-0000-0000000000c2', '00000000-0000-0000-0000-0000000000c2', 'C2', 'c2', 'pending', null);
insert into creator_packages (id, creator_id, name, price) values ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-0000000000c1', 'P', 100);
insert into products (id, brand_id, name) values ('40000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-0000000000b1', 'Prod1'), ('40000000-0000-0000-0000-0000000000b2', '10000000-0000-0000-0000-0000000000b2', 'Prod2');
insert into bookings (id, brand_id, creator_id, product_id, package_name, price, platform_fee, stage, live_at) values
  ('50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-0000000000b1', '20000000-0000-0000-0000-0000000000c1', '40000000-0000-0000-0000-0000000000b1', 'P', 100, 15, 'live', now());
insert into booking_events (booking_id, stage) values ('50000000-0000-0000-0000-000000000001', 'live');
insert into deliverables (booking_id, kind, version, body) values ('50000000-0000-0000-0000-000000000001', 'script', 1, 'secret script');
insert into disputes (booking_id, reason) values ('50000000-0000-0000-0000-000000000001', 'secret reason');
insert into links (id, code, creator_id, product_id, booking_id) values ('60000000-0000-0000-0000-000000000001', 'abc123', '20000000-0000-0000-0000-0000000000c1', '40000000-0000-0000-0000-0000000000b1', '50000000-0000-0000-0000-000000000001');
insert into clicks (link_id) values ('60000000-0000-0000-0000-000000000001');
insert into orders (brand_id, creator_id, booking_id, channel, external_order_id, amount, status) values ('10000000-0000-0000-0000-0000000000b1', '20000000-0000-0000-0000-0000000000c1', '50000000-0000-0000-0000-000000000001', 'shopify', 'o1', 460, 'confirmed');
insert into payouts (creator_id, period_start, period_end, gross_amount) values ('20000000-0000-0000-0000-0000000000c1', current_date, current_date, 100);
insert into campaigns (id, brand_id, name) values ('70000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-0000000000b1', 'Camp');
insert into campaign_creators (campaign_id, creator_id, fee) values ('70000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-0000000000c1', 50);
insert into waitlist (email, role) values ('w@test.dev', 'brand');
insert into cart_items (brand_id, package_id) values ('10000000-0000-0000-0000-0000000000b1', '30000000-0000-0000-0000-000000000001');
insert into checkouts (id, brand_id, amount_total) values ('80000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-0000000000b1', 115);
insert into brand_shops (shop_domain, brand_id) values ('one.myshopify.com', '10000000-0000-0000-0000-0000000000b1');

create function pg_temp.act_as(u text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
end $$;

-- ---------- structure ----------
select is((select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname in ('public', 'private') and c.relkind = 'r' and not c.relrowsecurity), 0, 'RLS is on for every table');
select is((select count(*)::int from information_schema.role_table_grants where grantee = 'anon' and table_schema = 'public'), 0, 'anon has no table-wide grants');
select is((select string_agg(distinct table_name || ':' || privilege_type, ',') from information_schema.column_privileges where grantee = 'anon' and table_schema = 'public'), 'waitlist:INSERT', 'anon can only insert into the waitlist');
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'
  and (has_function_privilege('anon', p.oid, 'execute') or has_function_privilege('authenticated', p.oid, 'execute'))), 0, 'no public function is callable by users');

-- ---------- anon ----------
set local role anon;
select lives_ok($$insert into waitlist (email, role, source) values ('x@test.dev', 'creator', 'teaser')$$, 'anon joins the waitlist');
select throws_ok($$select * from waitlist$$, '42501', null, 'anon cannot read the waitlist');
select throws_ok($$update waitlist set role = 'brand'$$, '42501', null, 'anon cannot update the waitlist');
select throws_ok($$delete from waitlist$$, '42501', null, 'anon cannot delete from the waitlist');
select throws_ok($$insert into waitlist (email, role) values ('nope', 'brand')$$, '23514', null, 'invalid email is rejected by the database');
select throws_ok($$insert into waitlist (email, role) values ('y@test.dev', 'admin')$$, '42501', null, 'invalid role is rejected');
select throws_ok($$select * from creators$$, '42501', null, 'anon cannot read creators directly');
select throws_ok($$select public.search_creators()$$, '42501', null, 'anon cannot call server functions');
reset role;

-- ---------- brand 1 ----------
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b1');
select throws_ok($$select * from waitlist$$, '42501', null, 'signed-in users cannot read the waitlist');
select throws_ok($$update profiles set role = 'admin'$$, '42501', null, 'nobody can promote themselves to admin');
select throws_ok($$update brands set plan = 'enterprise'$$, '42501', null, 'a brand cannot change its plan');
select throws_ok($$select stripe_account_ref from creators$$, '42501', null, 'Stripe ids are not readable');
select throws_ok($$select user_id from creators$$, '42501', null, 'creator user ids are not readable');
select throws_ok($$select token_ref from creator_accounts$$, '42501', null, 'token references are not readable');
select is((select count(*)::int from creators), 1, 'only approved creators are visible');
select is((select count(*)::int from bookings), 1, 'brand sees its booking');
select throws_ok($$update bookings set stage = 'results'$$, '42501', null, 'brand cannot move a booking directly');
select throws_ok($$insert into brand_members (brand_id, user_id) values ('10000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-0000000000b1')$$, '42501', null, 'brand cannot join another brand');
select is((select count(*)::int from campaigns), 1, 'campaign read no longer recurses');
select is((select count(*)::int from orders), 1, 'brand sees its orders');
select is((select count(*)::int from payouts), 0, 'brand cannot see creator payouts');
select is((select roas from creator_category_roas), 4.00, 'ROAS = 460 / (100 + 15)');
select throws_ok($$insert into cart_items (brand_id, package_id, product_id) values ('10000000-0000-0000-0000-0000000000b1', '30000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-0000000000b2')$$, '42501', null, 'cart cannot use another brand''s product');
reset role;

-- ---------- brand 2 is a stranger to all of it ----------
select pg_temp.act_as('00000000-0000-0000-0000-0000000000b2');
select is((select count(*)::int from bookings) + (select count(*)::int from booking_events) + (select count(*)::int from deliverables) + (select count(*)::int from disputes), 0, 'stranger sees no booking data');
select is((select count(*)::int from orders) + (select count(*)::int from clicks) + (select count(*)::int from links), 0, 'stranger sees no tracking data');
select is((select count(*)::int from cart_items) + (select count(*)::int from checkouts) + (select count(*)::int from brand_shops), 0, 'stranger sees no cart, checkout or shop');
select is((select count(*)::int from campaigns), 0, 'stranger sees no campaigns');
select is((select count(*)::int from creator_category_roas), 0, 'stranger sees no raw ROAS rows');
select throws_ok($$insert into reviews (booking_id, creator_id, brand_id, rating) values ('50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-0000000000c1', '10000000-0000-0000-0000-0000000000b2', 1)$$, '42501', null, 'stranger cannot review');
select is_empty($$update products set name = 'hacked' where brand_id = '10000000-0000-0000-0000-0000000000b1' returning 1$$, 'stranger cannot edit products');
reset role;

-- ---------- creator 1 ----------
select pg_temp.act_as('00000000-0000-0000-0000-0000000000c1');
select throws_ok($$update creators set verified = true$$, '42501', null, 'creator cannot verify themselves');
select throws_ok($$update creators set rating = 5$$, '42501', null, 'creator cannot set their rating');
select throws_ok($$update creators set approval_status = 'approved'$$, '42501', null, 'creator cannot approve themselves');
select is((select count(*)::int from campaigns), 1, 'creator sees the campaign they were offered');
select throws_ok($$update campaign_creators set fee = 99999$$, '42501', null, 'creator cannot raise an offer');
select lives_ok($$update campaign_creators set status = 'accepted', responded_at = now()$$, 'creator can accept an offer');
select is_empty($$delete from links returning 1$$, 'creator cannot delete a booking link');
select throws_ok($$insert into links (creator_id, product_id, booking_id) values ('20000000-0000-0000-0000-0000000000c1', '40000000-0000-0000-0000-0000000000b1', '50000000-0000-0000-0000-000000000001')$$, '42501', null, 'creator cannot forge a booking link');
select throws_ok($$insert into orders (brand_id, channel, external_order_id, amount) values ('10000000-0000-0000-0000-0000000000b1', 'shopify', 'fake', 1)$$, '42501', null, 'creator cannot invent orders');
select is((select count(*)::int from payouts), 1, 'creator sees their payouts');
reset role;

-- ---------- creator 2 and a brand-new user ----------
select pg_temp.act_as('00000000-0000-0000-0000-0000000000c2');
select is((select count(*)::int from creators), 2, 'pending creator sees themselves and approved creators');
select is((select count(*)::int from bookings) + (select count(*)::int from payouts) + (select count(*)::int from campaign_creators), 0, 'other creator sees nothing private');
select throws_ok($$insert into creator_packages (creator_id, name, price) values ('20000000-0000-0000-0000-0000000000c1', 'x', 10)$$, '42501', null, 'creator cannot add packages for someone else');
reset role;
select pg_temp.act_as('00000000-0000-0000-0000-0000000000d1');
select throws_ok($$insert into profiles (id, role) values ('00000000-0000-0000-0000-0000000000d1', 'admin')$$, '42501', null, 'new user cannot sign up as admin');
select lives_ok($$insert into profiles (id, role) values ('00000000-0000-0000-0000-0000000000d1', 'brand')$$, 'new user can sign up as a brand');
reset role;

-- ---------- storage ----------
select is((select public from storage.buckets where id = 'deliverables'), false, 'deliverables bucket is private');

select * from finish();
rollback;
