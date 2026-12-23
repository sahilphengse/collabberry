import 'server-only';
import type Stripe from 'stripe';
import type { Database } from './database.types';
import { emailAdmins, emailBrand, emailCreator } from './email';
import { env } from './env';
import { cartTotals, fromCents, platformFeeCents, toCents, usd } from './money';
import { isDefinitiveRefusal, stripe } from './stripe';
import { serviceClient } from './supabase/server';

type Booking = Database['public']['Tables']['bookings']['Row'];

export type CheckoutLine = {
  creatorId: string; creatorName: string; packageId: string; productId: string; packageName: string;
  deliverables: string | null; usageRights: string | null; deliveryDays: number; price: number; brief: string | null;
};

/** Freezes the cart, then hands over to Stripe. Bookings are created by the webhook once payment is confirmed. */
export async function startStripeCheckout(brandId: string, userId: string, userEmail: string | undefined, lines: CheckoutLine[]): Promise<string> {
  const db = serviceClient();
  const totals = cartTotals(lines.map((l) => toCents(l.price)));

  // A second tab must not be able to pay for the same cart twice.
  const { data: open } = await db.from('checkouts').select('id, stripe_session_ref').eq('brand_id', brandId).eq('status', 'open');
  for (const old of open ?? []) {
    if (!old.stripe_session_ref) continue;
    await stripe().checkout.sessions.expire(old.stripe_session_ref).catch((e) => {
      if (!isDefinitiveRefusal(e)) throw e; // already paid or expired is fine; its webhook decides
    });
  }

  const { data: checkout, error } = await db.from('checkouts')
    .insert({ brand_id: brandId, created_by: userId, amount_total: fromCents(totals.total) }).select('id').single();
  if (error) throw error;
  const { error: itemsError } = await db.from('checkout_items').insert(lines.map((l) => ({
    checkout_id: checkout.id, creator_id: l.creatorId, package_id: l.packageId, product_id: l.productId, package_name: l.packageName,
    deliverables: l.deliverables, usage_rights: l.usageRights, delivery_days: l.deliveryDays, price: l.price,
    platform_fee: fromCents(platformFeeCents(toCents(l.price))), brief: l.brief,
  })));
  if (itemsError) throw itemsError;

  const metadata = { checkout_id: checkout.id };
  const session = await stripe().checkout.sessions.create({
    mode: 'payment',
    allowed_payment_method_types: ['card'],
    client_reference_id: checkout.id,
    customer_email: userEmail,
    metadata,
    payment_intent_data: { metadata, transfer_group: `checkout_${checkout.id}` },
    line_items: [
      ...lines.map((l) => ({
        quantity: 1,
        price_data: { currency: 'usd', unit_amount: toCents(l.price), product_data: { name: `${l.packageName} by ${l.creatorName}` } },
      })),
      { quantity: 1, price_data: { currency: 'usd', unit_amount: totals.fee, product_data: { name: 'CollabBerry platform fee (15%)' } } },
    ],
    expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
    success_url: `${env.siteUrl}/b/checkout/${checkout.id}`,
    cancel_url: `${env.siteUrl}/b/cart`,
  }, { idempotencyKey: `checkout_${checkout.id}` });
  const { error: refError } = await db.from('checkouts').update({ stripe_session_ref: session.id }).eq('id', checkout.id);
  if (refError) throw refError;
  if (!session.url) throw new Error('Stripe did not return a checkout URL');
  return session.url;
}

/** Returns a one-time Stripe link where the creator enters bank and tax details. */
export async function connectOnboardingUrl(creator: { id: string; stripe_account_ref: string | null }, email: string | undefined) {
  let account = creator.stripe_account_ref;
  if (!account) {
    const created = await stripe().accounts.create(
      { type: 'express', country: 'US', email, capabilities: { transfers: { requested: true } }, metadata: { creator_id: creator.id } },
      { idempotencyKey: `account_${creator.id}` },
    );
    account = created.id;
    const { error } = await serviceClient().from('creators').update({ stripe_account_ref: account }).eq('id', creator.id);
    if (error) throw error;
  }
  const link = await stripe().accountLinks.create({
    account, type: 'account_onboarding', refresh_url: `${env.siteUrl}/cr/earnings`, return_url: `${env.siteUrl}/cr/earnings`,
  });
  return link.url;
}

// ---------- Money out ----------

async function transferExists(booking: Booking): Promise<boolean> {
  const { data } = await serviceClient().from('checkout_items').select('checkout_id').eq('id', booking.checkout_item_id!).single();
  for await (const t of stripe().transfers.list({ transfer_group: `checkout_${data!.checkout_id}`, limit: 100 })) {
    if (t.metadata.booking_id === booking.id) return true;
  }
  return false;
}

/**
 * Pays the creator if, and only if, the database hands us the claim. The booking moves to Results when the
 * transfer.created webhook arrives, not here. Stripe forgets idempotency keys after a day, so retries look first.
 */
export async function releaseBooking(bookingId: string): Promise<'sent' | 'not_due' | 'failed'> {
  const db = serviceClient();
  const { data, error } = await db.rpc('claim_release', { p_booking: bookingId });
  if (error) throw error;
  const booking = data[0] as Booking | undefined;
  if (!booking) return 'not_due';
  try {
    if (!booking.stripe_charge_ref) throw new Error(`Booking ${booking.id} has no Stripe charge`);
    if (await transferExists(booking)) return 'sent';
    const { data: creator } = await db.from('creators').select('stripe_account_ref').eq('id', booking.creator_id).single();
    await stripe().transfers.create({
      amount: toCents(booking.price), currency: booking.currency.toLowerCase(), destination: creator!.stripe_account_ref!,
      source_transaction: booking.stripe_charge_ref, metadata: { booking_id: booking.id },
    }, { idempotencyKey: `release_${booking.id}_${booking.release_attempt}` });
    return 'sent';
  } catch (e) {
    console.error(`Release of booking ${booking.id} failed:`, e);
    // On an ambiguous error the claim stays, and the hourly job retries with the same key.
    if (isDefinitiveRefusal(e)) await db.rpc('fail_release', { p_booking: booking.id, p_note: `Stripe declined the transfer: ${e.message}` });
    return 'failed';
  }
}

/** Creates the Stripe refund for a booking already claimed with claim_refund. refund.* webhooks finish the job. */
async function sendRefund(booking: Booking): Promise<boolean> {
  try {
    for await (const r of stripe().refunds.list({ payment_intent: booking.stripe_payment_ref!, limit: 100 })) {
      if (r.metadata?.booking_id === booking.id && r.status !== 'failed' && r.status !== 'canceled') return true;
    }
    await stripe().refunds.create({
      payment_intent: booking.stripe_payment_ref!, amount: toCents(booking.price) + toCents(booking.platform_fee), metadata: { booking_id: booking.id },
    }, { idempotencyKey: `refund_${booking.id}_${booking.refund_attempt}` });
    return true;
  } catch (e) {
    console.error(`Refund of booking ${booking.id} failed:`, e);
    if (isDefinitiveRefusal(e)) {
      await serviceClient().rpc('fail_refund', { p_booking: booking.id, p_note: `Stripe declined the refund: ${e.message}` });
      return false;
    }
    return true; // still claimed; the hourly job retries
  }
}

export async function refundBooking(bookingId: string, actor: string, asAdmin: boolean, reason: string) {
  const { data, error } = await serviceClient().rpc('claim_refund', { p_booking: bookingId, p_actor: actor, p_as_admin: asAdmin, p_reason: reason });
  if (error) return { error, sent: false };
  return { error: null, sent: await sendRefund(data[0] as Booking) };
}

/** Hourly: release everything past its 72 hours and retry refunds that were interrupted. */
export async function runMoneyJob() {
  const db = serviceClient();
  const { data: due, error } = await db.rpc('due_releases', { p_limit: 50 });
  if (error) throw error;
  const counts = { sent: 0, not_due: 0, failed: 0, refunds_retried: 0 };
  for (const id of due) counts[await releaseBooking(id)]++;
  const { data: stuck, error: stuckError } = await db.rpc('reclaim_refunds', { p_limit: 50 });
  if (stuckError) throw stuckError;
  for (const booking of stuck as Booking[]) {
    await sendRefund(booking);
    counts.refunds_retried++;
  }
  return counts;
}

// ---------- Webhooks: the only place Stripe changes our state ----------

const idOf = (x: string | { id: string } | null | undefined) => (typeof x === 'string' ? x : x?.id);

async function onCheckoutPaid(session: Stripe.Checkout.Session) {
  const checkoutId = session.metadata?.checkout_id;
  if (!checkoutId || session.payment_status !== 'paid') return;
  const db = serviceClient();
  const intent = await stripe().paymentIntents.retrieve(idOf(session.payment_intent)!, { expand: ['latest_charge'] });
  const { data: ids, error } = await db.rpc('fulfil_checkout', {
    p_checkout: checkoutId, p_payment: intent.id, p_charge: idOf(intent.latest_charge)!, p_amount_cents: session.amount_total!, p_currency: session.currency!,
  });
  if (error) throw error;
  if (!ids.length) return;
  const { data: bookings } = await db.from('bookings').select('id, brand_id, creator_id, package_name, price').in('id', ids);
  for (const b of bookings ?? []) {
    await emailCreator(b.creator_id, {
      subject: `New booking: ${b.package_name}`, heading: 'You have been booked.',
      lines: [`${b.package_name} for ${usd(b.price)}. The brand has paid and the money is held for you until the post is live.`, 'Next step: read the brief and send your script.'],
      action: { label: 'Open the booking', path: `/cr/bookings/${b.id}` },
    });
  }
  if (bookings?.[0]) {
    await emailBrand(bookings[0].brand_id, {
      subject: 'Your booking is confirmed', heading: 'Booked and paid.',
      lines: [`${bookings.length === 1 ? 'Your creator has' : `Your ${bookings.length} creators have`} been told. We hold the money until the content is live.`],
      action: { label: 'See your orders', path: '/b' },
    });
  }
}

async function onTransferCreated(transfer: Stripe.Transfer) {
  const bookingId = transfer.metadata.booking_id;
  if (!bookingId) return;
  const db = serviceClient();
  const { data: first, error } = await db.rpc('confirm_release', { p_booking: bookingId, p_transfer: transfer.id, p_amount_cents: transfer.amount });
  if (error) throw error;
  if (!first) return;
  const { data: b } = await db.from('bookings').select('creator_id, package_name, price').eq('id', bookingId).single();
  if (b) await emailCreator(b.creator_id, {
    subject: `${usd(b.price)} released`, heading: 'You have been paid.',
    lines: [`${usd(b.price)} for ${b.package_name} is in your Stripe account. Stripe sends it to your bank on your payout schedule.`],
    action: { label: 'See your earnings', path: '/cr/earnings' },
  });
}

async function onRefund(refund: Stripe.Refund) {
  const bookingId = refund.metadata?.booking_id;
  if (!bookingId) {
    console.warn(`Refund ${refund.id} was made outside CollabBerry and is not linked to a booking`);
    return;
  }
  const db = serviceClient();
  if (refund.status === 'failed' || refund.status === 'canceled') {
    const { error } = await db.rpc('fail_refund', { p_booking: bookingId, p_note: `Stripe reported the refund as ${refund.status}` });
    if (error) throw error;
    await emailAdmins({ subject: 'A refund failed', heading: 'A refund failed.', lines: [`Refund ${refund.id} did not go through.`], action: { label: 'Open bookings', path: '/admin/bookings' } });
    return;
  }
  if (refund.status !== 'succeeded') return;
  const { data: first, error } = await db.rpc('confirm_refund', { p_booking: bookingId, p_refund: refund.id, p_amount_cents: refund.amount });
  if (error) throw error;
  if (!first) return;
  const { data: b } = await db.from('bookings').select('brand_id, creator_id, package_name, price, platform_fee').eq('id', bookingId).single();
  if (!b) return;
  await emailBrand(b.brand_id, { subject: 'Your refund is on its way', heading: 'Refunded.', lines: [`${usd(b.price + b.platform_fee)} for ${b.package_name} is going back to your card, platform fee included.`], action: { label: 'See your orders', path: '/b' } });
  await emailCreator(b.creator_id, { subject: `Booking cancelled: ${b.package_name}`, heading: 'This booking was cancelled.', lines: [`${b.package_name} was refunded to the brand. There is nothing more to deliver.`], action: { label: 'See your bookings', path: '/cr' } });
}

async function onAccountUpdated(accountId: string) {
  const account = await stripe().accounts.retrieve(accountId); // events can arrive out of order, so read the current state
  const { error } = await serviceClient().from('creators')
    .update({ payouts_enabled: account.payouts_enabled && account.capabilities?.transfers === 'active' }).eq('stripe_account_ref', accountId);
  if (error) throw error;
}

async function onPayout(payout: Stripe.Payout, accountId: string | undefined) {
  if (!accountId) return; // our own platform payout
  const db = serviceClient();
  const { data: creator } = await db.from('creators').select('id').eq('stripe_account_ref', accountId).maybeSingle();
  if (!creator) return;
  const day = new Date(payout.created * 1000).toISOString().slice(0, 10);
  const paid = payout.status === 'paid';
  const { error } = await db.from('payouts').upsert({
    creator_id: creator.id, provider_reference: payout.id, period_start: day, period_end: day, gross_amount: fromCents(payout.amount),
    currency: payout.currency.toUpperCase(), status: paid ? 'paid' : 'failed', paid_at: paid ? new Date(payout.arrival_date * 1000).toISOString() : null,
  }, { onConflict: 'provider_reference' });
  if (error) throw error;
}

/** Every handler is safe to run twice. An event is only recorded after it worked, so a failure is retried by Stripe. */
export async function handleStripeEvent(event: Stripe.Event) {
  const db = serviceClient();
  const { data: seen } = await db.rpc('stripe_event_seen', { p_id: event.id });
  if (seen) return;

  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
      await onCheckoutPaid(event.data.object);
      break;
    case 'checkout.session.expired':
      await db.from('checkouts').update({ status: 'expired' }).eq('stripe_session_ref', event.data.object.id).eq('status', 'open');
      break;
    case 'transfer.created':
      await onTransferCreated(event.data.object);
      break;
    case 'transfer.reversed': {
      const t = event.data.object;
      if (t.metadata.booking_id) {
        const { error } = await db.from('booking_events').upsert(
          { booking_id: t.metadata.booking_id, stage: 'results', kind: 'release_reversed', note: 'Transfer reversed in Stripe', amount: fromCents(t.amount_reversed), stripe_ref: event.id },
          { onConflict: 'booking_id,kind,stripe_ref', ignoreDuplicates: true });
        if (error) throw error;
      }
      break;
    }
    case 'refund.created':
    case 'refund.updated':
    case 'refund.failed':
      await onRefund(event.data.object);
      break;
    case 'charge.dispute.created': {
      const d = event.data.object;
      const payment = idOf(d.payment_intent);
      if (payment) {
        const { error } = await db.rpc('open_chargeback', { p_payment: payment, p_ref: d.id });
        if (error) throw error;
        await emailAdmins({ subject: 'Card chargeback opened', heading: 'A brand opened a chargeback.', lines: [`Chargeback ${d.id}. Unreleased bookings on this payment are frozen. Respond in the Stripe dashboard before the deadline.`], action: { label: 'Open disputes', path: '/admin/disputes' } });
      }
      break;
    }
    case 'charge.dispute.closed': {
      const d = event.data.object;
      const payment = idOf(d.payment_intent);
      if (payment && (d.status === 'lost' || d.status === 'won')) {
        const { error } = await db.rpc('close_chargeback', { p_payment: payment, p_ref: d.id, p_lost: d.status === 'lost' });
        if (error) throw error;
        await emailAdmins({ subject: `Chargeback ${d.status}`, heading: `Chargeback ${d.status}.`, lines: [d.status === 'won' ? 'Close the dispute to release the payment.' : 'Unreleased bookings on this payment are now marked as refunded.'], action: { label: 'Open disputes', path: '/admin/disputes' } });
      }
      break;
    }
    case 'account.updated':
      await onAccountUpdated(event.data.object.id);
      break;
    case 'payout.paid':
    case 'payout.failed':
    case 'payout.canceled':
      await onPayout(event.data.object, event.account);
      break;
  }
  await db.rpc('record_stripe_event', { p_id: event.id, p_type: event.type });
}
