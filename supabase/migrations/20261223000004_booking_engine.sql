-- The booking state machine. Every transition locks the booking, checks who is asking, moves it once,
-- and writes a booking_events row. All functions run as the caller and only the service role may call them.

create function private.lock_booking(p_booking uuid)
returns public.bookings language plpgsql set search_path = '' as $$
declare b public.bookings;
begin
  select * into b from public.bookings where id = p_booking for update;
  if not found then raise exception 'Booking not found' using errcode = 'P0002'; end if;
  return b;
end $$;

create function private.assert_brand(b public.bookings, p_actor uuid)
returns void language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.brand_members m where m.brand_id = b.brand_id and m.user_id = p_actor) then
    raise exception 'Only the brand on this booking can do that' using errcode = '42501';
  end if;
end $$;

create function private.assert_creator(b public.bookings, p_actor uuid)
returns void language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.creators c where c.id = b.creator_id and c.user_id = p_actor) then
    raise exception 'Only the creator on this booking can do that' using errcode = '42501';
  end if;
end $$;

create function private.assert_admin(p_actor uuid)
returns void language plpgsql set search_path = '' as $$
begin
  if not exists (select 1 from public.profiles where id = p_actor and role = 'admin') then
    raise exception 'Admins only' using errcode = '42501';
  end if;
end $$;

create function private.assert_active(b public.bookings)
returns void language plpgsql set search_path = '' as $$
begin
  if b.refund_started_at is not null then raise exception 'This booking is being refunded'; end if;
  if exists (select 1 from public.disputes where booking_id = b.id and status = 'open') then
    raise exception 'This booking is paused while a dispute is open';
  end if;
end $$;

-- ---------- Payment confirmed: turn the frozen checkout into bookings ----------
create function public.fulfil_checkout(p_checkout uuid, p_payment text, p_charge text, p_amount_cents bigint, p_currency text)
returns setof uuid language plpgsql set search_path = '' as $$
declare c public.checkouts; i public.checkout_items; v_booking uuid;
begin
  select * into c from public.checkouts where id = p_checkout for update;
  if not found then raise exception 'Checkout % not found', p_checkout; end if;
  if c.status = 'paid' then return; end if;                         -- webhook replay
  if round(c.amount_total * 100) <> p_amount_cents or lower(c.currency) <> lower(p_currency) then
    raise exception 'Checkout % was paid % % but expected % %', p_checkout, p_amount_cents, p_currency, round(c.amount_total * 100), c.currency;
  end if;

  for i in select * from public.checkout_items where checkout_id = p_checkout order by id loop
    insert into public.bookings (brand_id, creator_id, package_id, product_id, package_name, deliverables, usage_rights,
      price, platform_fee, currency, brief, stripe_payment_ref, stripe_charge_ref, due_on, checkout_item_id)
    values (c.brand_id, i.creator_id, i.package_id, i.product_id, i.package_name, i.deliverables, i.usage_rights,
      i.price, i.platform_fee, c.currency, i.brief, p_payment, p_charge, current_date + i.delivery_days, i.id)
    returning id into v_booking;
    if i.product_id is not null then
      insert into public.links (creator_id, product_id, booking_id) values (i.creator_id, i.product_id, v_booking);
    end if;
    insert into public.booking_events (booking_id, stage, kind, actor, note, amount, stripe_ref)
    values (v_booking, 'booked', 'payment', c.created_by, 'Payment received and held', i.price + i.platform_fee, p_payment);
    return next v_booking;
  end loop;

  delete from public.cart_items ci using public.checkout_items x
    where x.checkout_id = p_checkout and ci.brand_id = c.brand_id and ci.package_id = x.package_id;
  update public.checkouts set status = 'paid', paid_at = now(), stripe_payment_ref = p_payment where id = p_checkout;
end $$;

-- ---------- Script and draft ----------
create function public.submit_deliverable(p_booking uuid, p_actor uuid, p_kind text, p_body text, p_url text, p_path text)
returns void language plpgsql set search_path = '' as $$
declare b public.bookings := private.lock_booking(p_booking); last public.deliverables;
begin
  perform private.assert_creator(b, p_actor);
  perform private.assert_active(b);
  select * into last from public.deliverables where booking_id = b.id and kind = p_kind order by version desc limit 1;
  if last.status = 'submitted' then raise exception 'The last % is still waiting for the brand', p_kind; end if;
  if last.status = 'approved' then raise exception 'The % is already approved', p_kind; end if;
  if p_kind = 'script' and b.stage not in ('booked', 'script') then raise exception 'The script stage is over'; end if;
  if p_kind = 'draft' then
    if b.stage not in ('script', 'draft') or not exists (
      select 1 from public.deliverables where booking_id = b.id and kind = 'script' and status = 'approved') then
      raise exception 'The script must be approved before the draft';
    end if;
  end if;
  insert into public.deliverables (booking_id, kind, version, body, external_url, storage_path)
  values (b.id, p_kind, coalesce(last.version, 0) + 1, nullif(p_body, ''), nullif(p_url, ''), nullif(p_path, ''));
  update public.bookings set stage = p_kind::public.booking_stage,
    draft_url = case when p_kind = 'draft' then coalesce(nullif(p_url, ''), nullif(p_path, '')) else draft_url end
  where id = b.id;
  insert into public.booking_events (booking_id, stage, actor, note)
  values (b.id, p_kind::public.booking_stage, p_actor, initcap(p_kind) || ' v' || coalesce(last.version, 0) + 1 || ' submitted');
end $$;

create function public.review_deliverable(p_booking uuid, p_actor uuid, p_kind text, p_approve boolean, p_feedback text)
returns void language plpgsql set search_path = '' as $$
declare b public.bookings := private.lock_booking(p_booking); d public.deliverables;
begin
  perform private.assert_brand(b, p_actor);
  perform private.assert_active(b);
  select * into d from public.deliverables where booking_id = b.id and kind = p_kind order by version desc limit 1;
  if d.id is null or d.status <> 'submitted' or b.stage::text <> p_kind then
    raise exception 'There is no % waiting for review', p_kind;
  end if;
  if not p_approve and coalesce(trim(p_feedback), '') = '' then raise exception 'Say what should change'; end if;
  update public.deliverables set status = case when p_approve then 'approved' else 'changes_requested' end,
    feedback = nullif(trim(p_feedback), ''), reviewed_at = now() where id = d.id;
  if p_kind = 'draft' and p_approve then
    update public.bookings set stage = 'approved' where id = b.id;
    b.stage := 'approved';
  end if;
  insert into public.booking_events (booking_id, stage, actor, note)
  values (b.id, b.stage, p_actor, initcap(p_kind) || ' v' || d.version || case when p_approve then ' approved' else ': changes requested' end);
end $$;

create function public.mark_live(p_booking uuid, p_actor uuid, p_url text)
returns void language plpgsql set search_path = '' as $$
declare b public.bookings := private.lock_booking(p_booking);
begin
  perform private.assert_creator(b, p_actor);
  perform private.assert_active(b);
  if b.stage <> 'approved' then raise exception 'The draft must be approved before going live'; end if;
  if p_url !~* '^https://[^\s]+$' then raise exception 'Enter the https link of the live post'; end if;
  update public.bookings set stage = 'live', live_post_url = p_url, live_at = now() where id = b.id;
  update public.links set post_url = p_url where booking_id = b.id;
  update public.creators set avg_delivery_days = (
    select round(avg(extract(epoch from x.live_at - x.booked_at) / 86400)::numeric, 1)
    from public.bookings x where x.creator_id = b.creator_id and x.live_at is not null) where id = b.creator_id;
  insert into public.booking_events (booking_id, stage, actor, note) values (b.id, 'live', p_actor, 'Post is live');
end $$;

-- ---------- Release: 72 hours after live, or as soon as the brand approves ----------
create function public.approve_release(p_booking uuid, p_actor uuid)
returns void language plpgsql set search_path = '' as $$
declare b public.bookings := private.lock_booking(p_booking);
begin
  perform private.assert_brand(b, p_actor);
  perform private.assert_active(b);
  if b.stage <> 'live' then raise exception 'Payment can be released once the post is live'; end if;
  if b.release_approved_at is not null then return; end if;
  update public.bookings set release_approved_at = now() where id = b.id;
  insert into public.booking_events (booking_id, stage, kind, actor, note) values (b.id, b.stage, 'note', p_actor, 'Brand approved release');
end $$;

create function private.is_releasable(b public.bookings)
returns boolean language sql stable set search_path = '' as $$
  select b.stage = 'live' and b.released_at is null and b.refund_started_at is null and b.refunded_at is null
    and (b.release_approved_at is not null or b.live_at <= now() - interval '72 hours')
    and (b.release_started_at is null or b.release_started_at < now() - interval '10 minutes')
    and not exists (select 1 from public.disputes d where d.booking_id = b.id and d.status = 'open')
    and exists (select 1 from public.creators c where c.id = b.creator_id and c.payouts_enabled and c.stripe_account_ref is not null);
$$;

create function public.due_releases(p_limit int default 50)
returns setof uuid language sql stable set search_path = '' as $$
  select b.id from public.bookings b where b.stage = 'live' and b.released_at is null and private.is_releasable(b)
  order by b.live_at limit p_limit;
$$;

-- Returns the booking only to the one caller allowed to create the transfer.
create function public.claim_release(p_booking uuid)
returns setof public.bookings language plpgsql set search_path = '' as $$
declare b public.bookings := private.lock_booking(p_booking);
begin
  if not private.is_releasable(b) then return; end if;
  return query update public.bookings set release_started_at = now() where id = b.id returning *;
end $$;

-- Stripe definitively refused: drop the claim and use a fresh idempotency key next time.
create function public.fail_release(p_booking uuid, p_note text)
returns void language plpgsql set search_path = '' as $$
declare b public.bookings := private.lock_booking(p_booking);
begin
  if b.released_at is not null or b.release_started_at is null then return; end if;
  update public.bookings set release_started_at = null, release_attempt = release_attempt + 1 where id = b.id;
  insert into public.booking_events (booking_id, stage, kind, note) values (b.id, b.stage, 'release_failed', left(p_note, 500));
end $$;

create function public.confirm_release(p_booking uuid, p_transfer text, p_amount_cents bigint)
returns boolean language plpgsql set search_path = '' as $$
declare b public.bookings := private.lock_booking(p_booking);
begin
  if b.released_at is not null then
    if b.stripe_transfer_ref is distinct from p_transfer then
      raise exception 'Booking % already released by %, got second transfer %', b.id, b.stripe_transfer_ref, p_transfer;
    end if;
    return false;
  end if;
  if round(b.price * 100) <> p_amount_cents then
    raise exception 'Transfer % for booking % has the wrong amount', p_transfer, b.id;
  end if;
  update public.bookings set stage = 'results', released_at = now(), stripe_transfer_ref = p_transfer,
    release_started_at = coalesce(release_started_at, now()) where id = b.id;
  insert into public.booking_events (booking_id, stage, kind, note, amount, stripe_ref)
  values (b.id, 'results', 'release', 'Payment released to the creator', b.price, p_transfer);
  return true;
end $$;

-- ---------- Refunds: brand before 'draft'; an admin also when settling a dispute ----------
create function public.claim_refund(p_booking uuid, p_actor uuid, p_as_admin boolean, p_reason text)
returns setof public.bookings language plpgsql set search_path = '' as $$
declare b public.bookings := private.lock_booking(p_booking); v_dispute boolean;
begin
  if p_as_admin then perform private.assert_admin(p_actor); else perform private.assert_brand(b, p_actor); end if;
  select exists (select 1 from public.disputes where booking_id = b.id and status = 'open') into v_dispute;
  if exists (select 1 from public.disputes where booking_id = b.id and status = 'open' and source = 'chargeback') then
    raise exception 'The bank has already taken this payment back. Refunding it would pay the brand twice';
  end if;
  if b.released_at is not null or b.release_started_at is not null then raise exception 'The payment has already been released'; end if;
  if b.refunded_at is not null or b.refund_started_at is not null then raise exception 'This booking is already being refunded'; end if;
  if not (b.stage in ('booked', 'script') or (p_as_admin and v_dispute)) then
    raise exception 'Refunds are only available before the draft is delivered. Open a dispute instead';
  end if;
  insert into public.booking_events (booking_id, stage, kind, actor, note, amount)
  values (b.id, b.stage, 'refund_requested', p_actor, coalesce(nullif(trim(p_reason), ''), 'Refund requested'), b.price + b.platform_fee);
  return query update public.bookings set refund_started_at = now() where id = b.id returning *;
end $$;

-- Refunds that were claimed but never confirmed by Stripe (crash, timeout): safe to retry with the same key.
create function public.reclaim_refunds(p_limit int default 50)
returns setof public.bookings language sql set search_path = '' as $$
  update public.bookings set refund_started_at = now()
  where id in (select id from public.bookings where refund_started_at < now() - interval '10 minutes'
    and refunded_at is null and stripe_refund_ref is null order by refund_started_at limit p_limit for update skip locked)
  returning *;
$$;

create function public.fail_refund(p_booking uuid, p_note text)
returns void language plpgsql set search_path = '' as $$
declare b public.bookings := private.lock_booking(p_booking);
begin
  if b.refunded_at is not null or b.refund_started_at is null then return; end if;
  update public.bookings set refund_started_at = null, refund_attempt = refund_attempt + 1 where id = b.id;
  insert into public.booking_events (booking_id, stage, kind, note) values (b.id, b.stage, 'refund_failed', left(p_note, 500));
end $$;

create function public.confirm_refund(p_booking uuid, p_refund text, p_amount_cents bigint)
returns boolean language plpgsql set search_path = '' as $$
declare b public.bookings := private.lock_booking(p_booking);
begin
  if b.refunded_at is not null then return false; end if;
  if round((b.price + b.platform_fee) * 100) <> p_amount_cents then
    raise exception 'Refund % for booking % has the wrong amount', p_refund, b.id;
  end if;
  update public.bookings set stage = 'refunded', refunded_at = now(), stripe_refund_ref = p_refund,
    refund_started_at = coalesce(refund_started_at, now()) where id = b.id;
  update public.disputes set status = 'refunded', resolved_at = now() where booking_id = b.id and status = 'open';
  update public.links set active = false where booking_id = b.id;
  insert into public.booking_events (booking_id, stage, kind, note, amount, stripe_ref)
  values (b.id, 'refunded', 'refund', 'Refunded to the brand', b.price + b.platform_fee, p_refund);
  return true;
end $$;

-- ---------- Disputes ----------
create function public.open_dispute(p_booking uuid, p_actor uuid, p_reason text)
returns void language plpgsql set search_path = '' as $$
declare b public.bookings := private.lock_booking(p_booking);
begin
  if not exists (select 1 from public.brand_members where brand_id = b.brand_id and user_id = p_actor)
     and not exists (select 1 from public.creators where id = b.creator_id and user_id = p_actor) then
    raise exception 'Only the brand or creator on this booking can do that' using errcode = '42501';
  end if;
  if b.release_started_at is not null or b.released_at is not null then raise exception 'The payment has already been released'; end if;
  if b.refund_started_at is not null then raise exception 'This booking is being refunded'; end if;
  if b.stage not in ('draft', 'approved', 'live') then raise exception 'A dispute can be opened once a draft has been delivered'; end if;
  if exists (select 1 from public.disputes where booking_id = b.id and status = 'open') then raise exception 'A dispute is already open'; end if;
  insert into public.disputes (booking_id, opened_by, reason) values (b.id, p_actor, p_reason);
  insert into public.booking_events (booking_id, stage, kind, actor, note) values (b.id, b.stage, 'dispute', p_actor, 'Dispute opened');
end $$;

-- The brand's bank opened a chargeback: freeze whatever has not been paid out yet.
create function public.open_chargeback(p_payment text, p_ref text)
returns int language plpgsql set search_path = '' as $$
declare b public.bookings; n int := 0;
begin
  for b in select * from public.bookings where stripe_payment_ref = p_payment and refunded_at is null for update loop
    insert into public.booking_events (booking_id, stage, kind, note, stripe_ref)
    values (b.id, b.stage, 'dispute', 'Card chargeback opened with the bank', p_ref) on conflict do nothing;
    if b.released_at is null then
      insert into public.disputes (booking_id, source, reason)
      select b.id, 'chargeback', 'Card chargeback ' || p_ref
      where not exists (select 1 from public.disputes where booking_id = b.id and reason = 'Card chargeback ' || p_ref)
      on conflict do nothing;
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

-- Chargeback lost: the bank returned the money to the brand, so unreleased bookings end as refunded.
-- Won: nothing moves by itself, an admin closes the dispute and the payment is released.
create function public.close_chargeback(p_payment text, p_ref text, p_lost boolean)
returns void language plpgsql set search_path = '' as $$
declare b public.bookings;
begin
  for b in select * from public.bookings where stripe_payment_ref = p_payment and refunded_at is null for update loop
    if p_lost and b.released_at is null then
      update public.bookings set stage = 'refunded', refunded_at = now(), refund_started_at = coalesce(refund_started_at, now()),
        release_started_at = null where id = b.id;
      update public.disputes set status = 'refunded', resolved_at = now(), resolution_note = 'Chargeback lost' where booking_id = b.id and status = 'open';
      update public.links set active = false where booking_id = b.id;
      insert into public.booking_events (booking_id, stage, kind, note, amount, stripe_ref)
      values (b.id, 'refunded', 'refund', 'Returned to the brand by its bank', b.price + b.platform_fee, p_ref) on conflict do nothing;
    else
      insert into public.booking_events (booking_id, stage, kind, note, stripe_ref)
      values (b.id, b.stage, 'note', case when p_lost then 'Chargeback lost after the creator was paid' else 'Chargeback won' end, p_ref) on conflict do nothing;
    end if;
  end loop;
end $$;

create function public.continue_dispute(p_dispute uuid, p_actor uuid, p_note text)
returns uuid language plpgsql set search_path = '' as $$
declare v_booking uuid; b public.bookings;
begin
  perform private.assert_admin(p_actor);
  select booking_id into v_booking from public.disputes where id = p_dispute and status = 'open';
  if v_booking is null then raise exception 'This dispute is already closed'; end if;
  b := private.lock_booking(v_booking);
  if b.refund_started_at is not null then raise exception 'This booking is being refunded'; end if;
  update public.disputes set status = 'continued', resolution_note = nullif(trim(p_note), ''), resolved_by = p_actor, resolved_at = now()
    where id = p_dispute and status = 'open';
  if b.stage = 'live' then
    update public.bookings set release_approved_at = coalesce(release_approved_at, now()) where id = b.id;
  end if;
  insert into public.booking_events (booking_id, stage, kind, actor, note)
  values (b.id, b.stage, 'dispute', p_actor, 'Dispute closed in favour of the creator');
  return b.id;
end $$;

-- ---------- Attribution ----------
-- Only orders that carry this brand's booking code are stored; everything else is ignored.
create function public.ingest_order(p_brand uuid, p_channel public.sales_channel, p_external_id text, p_code text, p_discount text,
  p_booking uuid, p_amount numeric, p_currency text, p_quantity int, p_status public.order_status, p_ordered_at timestamptz, p_updated_at timestamptz)
returns text language plpgsql set search_path = '' as $$
declare b public.bookings; v_link uuid; v_how public.attribution_type := 'link'::public.attribution_type; v_existing uuid;
begin
  select id into v_existing from public.orders
    where brand_id = p_brand and channel = p_channel and external_order_id = p_external_id for update;
  if v_existing is not null then
    update public.orders set amount = p_amount, quantity = p_quantity, status = p_status, source_updated_at = p_updated_at
      where id = v_existing and upper(currency) = upper(p_currency)
        and (source_updated_at is null or p_updated_at is null or source_updated_at <= p_updated_at);
    return case when found then 'updated' else 'skipped' end;
  end if;

  if p_code is not null then
    select bk.* into b from public.links l join public.bookings bk on bk.id = l.booking_id
      where l.code = lower(p_code) and bk.brand_id = p_brand;
  end if;
  if b.id is null and p_discount is not null then
    select * into b from public.bookings where brand_id = p_brand and lower(discount_code) = lower(p_discount);
    v_how := 'code';
  end if;
  if b.id is null and p_booking is not null then
    select * into b from public.bookings where brand_id = p_brand and id = p_booking;
    v_how := 'link';
  end if;
  if b.id is null then return 'unmatched'; end if;
  if upper(b.currency) <> upper(p_currency) then return 'currency'; end if;

  select id into v_link from public.links where booking_id = b.id;
  insert into public.orders (link_id, creator_id, brand_id, product_id, campaign_id, booking_id, channel, external_order_id,
    quantity, amount, currency, status, attribution, ordered_at, source_updated_at)
  values (v_link, b.creator_id, p_brand, b.product_id, b.campaign_id, b.id, p_channel, p_external_id,
    p_quantity, p_amount, upper(p_currency), p_status, v_how, p_ordered_at, p_updated_at)
  on conflict (brand_id, channel, external_order_id) do nothing;
  return 'attributed';
end $$;

-- ---------- The Menu ----------
create function public.search_creators(p_query text default null, p_category text default null, p_platform public.social_platform default null,
  p_max_price numeric default null, p_sort text default 'roas', p_include_samples boolean default false, p_limit int default 24, p_offset int default 0)
returns table (id uuid, handle text, display_name text, bio text, niche text, categories text[], city text, country text, verified boolean, avatar_path text,
  followers bigint, rating numeric, review_count int, avg_delivery_days numeric, from_price numeric, platforms public.social_platform[],
  roas numeric, live_bookings bigint, total bigint)
language sql stable set search_path = '' as $$
  with proof as (
    select v.creator_id, sum(v.live_bookings)::bigint as live_bookings,
      case when sum(v.spend) > 0 then round(sum(v.sales) / sum(v.spend), 2) end as roas
    from public.creator_category_roas v
    where p_category is null or v.category = p_category
    group by v.creator_id
  ), menu as (
    select k.creator_id, min(k.price) as from_price,
      array_agg(distinct k.platform) filter (where k.platform is not null) as platforms
    from public.creator_packages k
    where k.active and (p_platform is null or k.platform = p_platform) and (p_max_price is null or k.price <= p_max_price)
    group by k.creator_id
  )
  select c.id, c.handle, c.display_name, c.bio, c.niche, c.categories, c.city, c.country, c.verified, c.avatar_path,
    c.followers, c.rating, c.review_count, c.avg_delivery_days, m.from_price, m.platforms,
    p.roas, coalesce(p.live_bookings, 0), count(*) over ()
  from public.creators c
  join menu m on m.creator_id = c.id
  left join proof p on p.creator_id = c.id
  where c.approval_status = 'approved' and (p_include_samples or not c.is_sample)
    and (p_category is null or p_category = any (c.categories) or c.niche = p_category)
    and (p_query is null or position(lower(p_query) in lower(concat_ws(' ', c.display_name, c.handle, c.niche, c.city, array_to_string(c.categories, ' '), c.bio))) > 0)
  order by
    case when p_sort = 'price' then m.from_price end asc,
    case when p_sort = 'rating' then c.rating end desc nulls last,
    p.roas desc nulls last, p.live_bookings desc nulls last, c.rating desc nulls last, c.created_at, c.id
  limit p_limit offset p_offset;
$$;

-- ---------- Bookkeeping ----------
create function public.stripe_event_seen(p_id text)
returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from private.stripe_events where id = p_id);
$$;
create function public.record_stripe_event(p_id text, p_type text)
returns void language sql set search_path = '' as $$
  insert into private.stripe_events (id, type) values (p_id, p_type) on conflict do nothing;
$$;

-- true when this hit is within the limit
create function public.hit_rate_limit(p_key text, p_limit int, p_window_seconds int)
returns boolean language plpgsql set search_path = '' as $$
declare v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds); v_hits int;
begin
  insert into private.rate_limits as r (key, window_start) values (p_key, v_window)
    on conflict (key, window_start) do update set hits = r.hits + 1 returning hits into v_hits;
  if v_hits = 1 then delete from private.rate_limits where window_start < now() - interval '1 day'; end if;
  return v_hits <= p_limit;
end $$;

-- ---------- Only the server may call any of this ----------
revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
revoke execute on all functions in schema private from public, anon;
revoke execute on function private.lock_booking(uuid), private.assert_brand(public.bookings, uuid), private.assert_creator(public.bookings, uuid),
  private.assert_admin(uuid), private.assert_active(public.bookings), private.is_releasable(public.bookings) from authenticated;
grant execute on all functions in schema private to service_role;
