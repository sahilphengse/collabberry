-- Hardens the v1 schema without dropping its tables, enums or policies.
--
-- RLS decides which ROWS a user can touch, not which COLUMNS. With v1 alone a signed-in user could set
-- profiles.role = 'admin', and a creator could set their own rating, verified flag or Stripe account.
-- Column-level grants close that. Everything not granted here is written by the server (service role).

-- ---------- Helpers move out of the API schema (policies follow by OID) ----------
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated, service_role;

alter function public.is_brand_member(uuid) set schema private;
alter function public.my_creator_id() set schema private;
revoke execute on function private.is_brand_member(uuid) from public, anon;
revoke execute on function private.my_creator_id() from public, anon;
grant execute on function private.is_brand_member(uuid) to authenticated, service_role;
grant execute on function private.my_creator_id() to authenticated, service_role;

revoke execute on function public.touch_updated_at() from public, anon, authenticated;

-- v1: campaigns -> campaign_creators -> campaigns policies recursed and every read failed.
create function private.is_offered_campaign(c uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.campaign_creators cc
    where cc.campaign_id = c and cc.creator_id = (select private.my_creator_id()));
$$;
revoke execute on function private.is_offered_campaign(uuid) from public, anon;
grant execute on function private.is_offered_campaign(uuid) to authenticated, service_role;

drop policy campaigns_creator_read on campaigns;
create policy campaigns_creator_read on campaigns for select to authenticated
  using (private.is_offered_campaign(id));

-- ---------- Start from zero, then grant exactly what is needed ----------
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges revoke execute on functions from public;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant execute on functions to service_role;

-- profiles: nobody can make themselves an admin
drop policy profiles_self_insert on profiles;
create policy profiles_self_insert on profiles for insert to authenticated
  with check (id = (select auth.uid()) and role in ('brand', 'creator'));
grant select on profiles to authenticated;
grant insert (id, role, full_name, phone) on profiles to authenticated;
grant update (full_name, phone) on profiles to authenticated;

-- creators: sensitive columns (stripe_account_ref, tax_form_status, user_id) are not readable by other users;
-- trust signals (verified, rating, followers...) are not writable by the creator.
grant select (id, display_name, handle, niche, city, country, primary_language, verified, followers,
  engagement_rate, avg_views, price_per_post, currency, audience, rating, review_count,
  avg_delivery_days, created_at) on creators to authenticated;
grant insert (user_id, display_name, handle, niche, city, country, primary_language) on creators to authenticated;
grant update (display_name, niche, city, country, primary_language) on creators to authenticated;

grant select (id, creator_id, platform, handle, connected_at, last_synced_at) on creator_accounts to authenticated;
grant insert (creator_id, platform, handle), update (handle), delete on creator_accounts to authenticated;

-- brands: plan is billing state, so not self-editable
grant select on brands to authenticated;
grant update (name, website, category, country) on brands to authenticated;
grant select on brand_members to authenticated;

grant select, insert, update, delete on products, product_destinations, campaigns, campaign_creators,
  creator_packages, lift_tests to authenticated;
grant select on clicks, orders, payouts, payout_items, bookings, booking_events to authenticated;
grant select, insert on reviews to authenticated;
grant select, delete on links to authenticated;
grant insert (creator_id, product_id, platform, post_url), update (platform, post_url, active) on links to authenticated;

-- a creator may answer an offer, not rewrite its fee or commission
create function private.guard_campaign_creator_update()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then return new; end if;  -- server code
  if private.is_brand_member((select brand_id from public.campaigns where id = old.campaign_id)) then
    if new.campaign_id <> old.campaign_id or new.creator_id <> old.creator_id then
      raise exception 'An offer cannot be moved to another campaign or creator' using errcode = '42501';
    end if;
    return new;
  end if;
  if (to_jsonb(new) - 'status' - 'responded_at') <> (to_jsonb(old) - 'status' - 'responded_at')
     or old.status <> 'offered' or new.status not in ('accepted', 'declined') then
    raise exception 'Creators can only accept or decline an open offer' using errcode = '42501';
  end if;
  return new;
end $$;
revoke execute on function private.guard_campaign_creator_update() from public, anon, authenticated;
create trigger campaign_creators_guard before update on campaign_creators
  for each row execute function private.guard_campaign_creator_update();

-- ROAS counts what the brand actually paid: price + platform fee (v1 used price alone).
create or replace view creator_category_roas with (security_invoker = true) as
select
  b.creator_id,
  coalesce(p.category, cr.niche) as category,
  sum(b.price + b.platform_fee) as spend,
  sum(s.sales) as sales,
  case when sum(b.price + b.platform_fee) > 0
    then round(sum(s.sales) / sum(b.price + b.platform_fee), 2) end as roas,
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
grant select on creator_category_roas to authenticated;
