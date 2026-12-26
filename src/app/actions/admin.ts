'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { dbFail, done, fail, optionalText, parseForm, uuid, type ActionState } from '@/lib/action';
import { requireAdmin } from '@/lib/auth';
import { isLive } from '@/lib/launch';
import { emailBrand, emailCreator } from '@/lib/email';
import { refundBooking, releaseBooking } from '@/lib/payments';
import { serviceClient } from '@/lib/supabase/server';

export async function reviewCreator(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const { data, error: invalid } = parseForm(z.object({ id: uuid, decision: z.enum(['approved', 'rejected']) }), form);
  if (invalid) return invalid;
  const { data: changed, error } = await serviceClient().from('creators').update({ approval_status: data.decision }).eq('id', data.id).neq('approval_status', data.decision).select('handle').maybeSingle();
  if (error) return dbFail(error);
  if (changed) {
    await emailCreator(data.id, data.decision === 'approved'
      ? { subject: 'You are on the menu', heading: 'You are on the menu.', lines: [isLive ? 'Your profile is approved. Brands can book your packages now.' : 'Your profile is approved and your page is ready to share. We will email you when brands can book.'], action: { label: 'See your page', path: `/c/${changed.handle}` } }
      : { subject: 'About your CollabBerry profile', heading: 'Not yet.', lines: ['We could not approve your profile. Update it and we will look again.'], action: { label: 'Update your profile', path: '/cr/onboarding' } });
  }
  revalidatePath('/admin/creators');
  return done();
}

export async function setCreatorFlag(_: ActionState, form: FormData): Promise<ActionState> {
  await requireAdmin();
  const { data, error: invalid } = parseForm(z.object({ id: uuid, set: z.enum(['verified', 'unverified', 'w9_received', 'w8ben_received']) }), form);
  if (invalid) return invalid;
  const change = data.set === 'verified' || data.set === 'unverified' ? { verified: data.set === 'verified' } : { tax_form_status: data.set };
  const { error } = await serviceClient().from('creators').update(change).eq('id', data.id);
  if (error) return dbFail(error);
  revalidatePath('/admin/creators');
  return done();
}

export async function adminRefund(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireAdmin();
  const { data, error: invalid } = parseForm(z.object({ booking_id: uuid, note: optionalText(1000) }), form);
  if (invalid) return invalid;
  const { error, sent } = await refundBooking(data.booking_id, user.id, true, data.note ?? 'Refunded by CollabBerry');
  if (error) return dbFail(error);
  revalidatePath('/admin', 'layout');
  return sent ? done('Refund sent to Stripe. The booking updates when Stripe confirms.') : fail('Stripe declined the refund. The reason is in the booking’s history.');
}

export async function settleForCreator(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireAdmin();
  const { data, error: invalid } = parseForm(z.object({ dispute_id: uuid, note: optionalText(1000) }), form);
  if (invalid) return invalid;
  const db = serviceClient();
  const { data: bookingId, error } = await db.rpc('continue_dispute', { p_dispute: data.dispute_id, p_actor: user.id, p_note: data.note ?? '' });
  if (error) return dbFail(error);
  const { data: b } = await db.from('bookings').select('brand_id, creator_id, package_name, stage').eq('id', bookingId).single();
  if (b?.stage === 'live') await releaseBooking(bookingId).catch((e) => console.error('Release after dispute failed, leaving it to the hourly job:', e));
  if (b) {
    const lines = [`${b.package_name}: ${b.stage === 'live' ? 'the payment is being released to the creator.' : 'the booking continues where it stopped.'}`, ...(data.note ? [data.note] : [])];
    await emailBrand(b.brand_id, { subject: 'Dispute settled', heading: 'The dispute is settled.', lines, action: { label: 'Open the booking', path: `/b/orders/${bookingId}` } });
    await emailCreator(b.creator_id, { subject: 'Dispute settled', heading: 'The dispute is settled.', lines, action: { label: 'Open the booking', path: `/cr/bookings/${bookingId}` } });
  }
  revalidatePath('/admin', 'layout');
  return done('Settled.');
}
