'use server';

import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { after } from 'next/server';
import { z } from 'zod';
import { dbFail, done, fail, httpsUrl, optionalText, parseForm, text, uuid, type ActionState } from '@/lib/action';
import { requireBrand, requireCreator, requireUser } from '@/lib/auth';
import { emailAdmins, emailBrand, emailCreator } from '@/lib/email';
import { refundBooking, releaseBooking } from '@/lib/payments';
import { serviceClient, userClient } from '@/lib/supabase/server';

const kind = z.enum(['script', 'draft']);
const refresh = () => { revalidatePath('/b', 'layout'); revalidatePath('/cr', 'layout'); };
const names = async (id: string) =>
  (await serviceClient().from('bookings').select('brand_id, creator_id, package_name').eq('id', id).single()).data!;

const UPLOADS: Record<string, { ext: string; max: number }> = {
  'video/mp4': { ext: 'mp4', max: 500 }, 'video/quicktime': { ext: 'mov', max: 500 }, 'video/webm': { ext: 'webm', max: 500 },
  'image/jpeg': { ext: 'jpg', max: 50 }, 'image/png': { ext: 'png', max: 50 }, 'image/webp': { ext: 'webp', max: 50 },
  'application/pdf': { ext: 'pdf', max: 50 }, 'text/plain': { ext: 'txt', max: 5 },
};

type Upload = { ok: true; url: string; path: string } | { ok: false; message: string };

/** Files go straight from the browser to private storage. This only hands out a one-time URL for one path. */
export async function createUpload(target: { bookingId: string } | 'avatar', type: string, size: number): Promise<Upload> {
  const { creator } = await requireCreator();
  const spec = UPLOADS[type];
  const avatar = target === 'avatar';
  if (!spec || (avatar && !['image/jpeg', 'image/png', 'image/webp'].includes(type))) return { ok: false, message: 'That file type is not supported.' };
  const max = avatar ? 5 : spec.max;
  if (!(size > 0 && size <= max * 1024 * 1024)) return { ok: false, message: `Files can be up to ${max} MB.` };
  if (!avatar) {
    const id = uuid.safeParse(target.bookingId);
    const { data } = id.success ? await (await userClient()).from('bookings').select('id').eq('id', id.data).eq('creator_id', creator.id).maybeSingle() : { data: null };
    if (!data) return { ok: false, message: 'Booking not found.' };
  }
  const path = `${avatar ? creator.id : target.bookingId}/${randomUUID()}.${spec.ext}`;
  const { data, error } = await serviceClient().storage.from(avatar ? 'avatars' : 'deliverables').createSignedUploadUrl(path);
  if (error) {
    console.error('Upload URL failed:', error.message);
    return { ok: false, message: 'Upload is not available right now. Please try again.' };
  }
  return { ok: true, url: data.signedUrl, path };
}

export async function saveAvatar(path: string): Promise<ActionState> {
  const { creator } = await requireCreator();
  if (!new RegExp(`^${creator.id}/[0-9a-f-]{36}\\.(jpg|png|webp)$`).test(path)) return fail('Upload the photo again.');
  const db = serviceClient();
  const { error } = await db.from('creators').update({ avatar_path: path }).eq('id', creator.id);
  if (error) return dbFail(error);
  if (creator.avatar_path) await db.storage.from('avatars').remove([creator.avatar_path]);
  revalidatePath('/cr/onboarding');
  return done('Photo saved.');
}

export async function submitDeliverable(_: ActionState, form: FormData): Promise<ActionState> {
  const { user } = await requireCreator();
  const { data, error: invalid } = parseForm(z.object({
    booking_id: uuid, kind, body: optionalText(20000), external_url: httpsUrl.or(z.literal('')).optional(), storage_path: z.string().max(200).optional(),
  }), form);
  if (invalid) return invalid;
  if (!data.body && !data.external_url && !data.storage_path) return fail('Add text, a file or a link.');
  const db = serviceClient();
  if (data.storage_path) {
    // the path must sit in this booking's folder and the file must really be there
    const [folder, file, ...rest] = data.storage_path.split('/');
    const { data: found } = folder === data.booking_id && file && !rest.length ? await db.storage.from('deliverables').list(folder, { search: file }) : { data: null };
    if (!found?.some((f) => f.name === file)) return fail('The upload did not finish. Add the file again.');
  }
  const { error } = await db.rpc('submit_deliverable', {
    p_booking: data.booking_id, p_actor: user.id, p_kind: data.kind, p_body: data.body ?? '', p_url: data.external_url ?? '', p_path: data.storage_path ?? '',
  });
  if (error) return dbFail(error);
  after(async () => {
    const b = await names(data.booking_id);
    await emailBrand(b.brand_id, { subject: `A ${data.kind} is ready for you`, heading: `Your ${data.kind} is ready.`, lines: [`${b.package_name}: approve it or ask for changes.`], action: { label: `Review the ${data.kind}`, path: `/b/orders/${data.booking_id}` } });
  });
  refresh();
  return done(`${data.kind === 'script' ? 'Script' : 'Draft'} sent to the brand.`);
}

export async function reviewDeliverable(_: ActionState, form: FormData): Promise<ActionState> {
  const { user } = await requireBrand();
  const { data, error: invalid } = parseForm(z.object({ booking_id: uuid, kind, decision: z.enum(['approve', 'changes']), feedback: optionalText(4000) }), form);
  if (invalid) return invalid;
  const approve = data.decision === 'approve';
  const { error } = await serviceClient().rpc('review_deliverable', { p_booking: data.booking_id, p_actor: user.id, p_kind: data.kind, p_approve: approve, p_feedback: data.feedback ?? '' });
  if (error) return dbFail(error);
  after(async () => {
    const b = await names(data.booking_id);
    await emailCreator(b.creator_id, {
      subject: approve ? `Your ${data.kind} is approved` : `Changes requested on your ${data.kind}`,
      heading: approve ? 'Approved.' : 'A few changes.',
      lines: approve ? [`${b.package_name}: ${data.kind === 'script' ? 'you can make the draft now.' : 'publish the post, then add its link.'}`] : [`${b.package_name}: ${data.feedback}`],
      action: { label: 'Open the booking', path: `/cr/bookings/${data.booking_id}` },
    });
  });
  refresh();
  return done(approve ? 'Approved.' : 'Changes requested.');
}

export async function markLive(_: ActionState, form: FormData): Promise<ActionState> {
  const { user } = await requireCreator();
  const { data, error: invalid } = parseForm(z.object({ booking_id: uuid, url: httpsUrl }), form);
  if (invalid) return invalid;
  const { error } = await serviceClient().rpc('mark_live', { p_booking: data.booking_id, p_actor: user.id, p_url: data.url });
  if (error) return dbFail(error);
  after(async () => {
    const b = await names(data.booking_id);
    await emailBrand(b.brand_id, { subject: `${b.package_name} is live`, heading: 'Your post is live.', lines: ['Check it in the next 72 hours. If you do nothing, the payment is released to the creator after that. If something is wrong, open a dispute before then.'], action: { label: 'See the post', path: `/b/orders/${data.booking_id}` } });
  });
  refresh();
  return done('Marked as live.');
}

export async function approveRelease(_: ActionState, form: FormData): Promise<ActionState> {
  const { user } = await requireBrand();
  const { data, error: invalid } = parseForm(z.object({ booking_id: uuid }), form);
  if (invalid) return invalid;
  const { error } = await serviceClient().rpc('approve_release', { p_booking: data.booking_id, p_actor: user.id });
  if (error) return dbFail(error);
  try {
    await releaseBooking(data.booking_id); // if this does not go through, the hourly job picks it up
  } catch (e) {
    console.error('Immediate release failed, leaving it to the hourly job:', e);
  }
  refresh();
  return done('Approved. The payment is on its way to the creator.');
}

export async function requestRefund(_: ActionState, form: FormData): Promise<ActionState> {
  const { user } = await requireBrand();
  const { data, error: invalid } = parseForm(z.object({ booking_id: uuid, reason: optionalText(1000) }), form);
  if (invalid) return invalid;
  const { error, sent } = await refundBooking(data.booking_id, user.id, false, data.reason ?? '');
  if (error) return dbFail(error);
  refresh();
  return sent ? done('Refund requested. We will email you when Stripe confirms it.') : fail('Stripe declined the refund. Email hello@collabberry.com and we will sort it out.');
}

export async function openDispute(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const { data, error: invalid } = parseForm(z.object({ booking_id: uuid, reason: text('A reason', 4000) }), form);
  if (invalid) return invalid;
  const { error } = await serviceClient().rpc('open_dispute', { p_booking: data.booking_id, p_actor: user.id, p_reason: data.reason });
  if (error) return dbFail(error);
  after(async () => {
    const b = await names(data.booking_id);
    const lines = [`${b.package_name}: a dispute is open. The payment stays on hold until we settle it.`];
    await emailAdmins({ subject: 'New dispute', heading: 'A dispute was opened.', lines, action: { label: 'Open disputes', path: '/admin/disputes' } });
    await emailBrand(b.brand_id, { subject: 'Dispute opened', heading: 'We are looking into it.', lines, action: { label: 'Open the booking', path: `/b/orders/${data.booking_id}` } });
    await emailCreator(b.creator_id, { subject: 'Dispute opened', heading: 'We are looking into it.', lines, action: { label: 'Open the booking', path: `/cr/bookings/${data.booking_id}` } });
  });
  refresh();
  return done('Dispute opened. The payment is on hold and we will be in touch.');
}

export async function saveDiscountCode(_: ActionState, form: FormData): Promise<ActionState> {
  const { brand } = await requireBrand();
  const { data, error: invalid } = parseForm(z.object({ booking_id: uuid, code: z.string().trim().regex(/^([A-Za-z0-9_-]{2,40})?$/, 'Codes use 2 to 40 letters, numbers, dashes or underscores.') }), form);
  if (invalid) return invalid;
  const { error } = await serviceClient().from('bookings').update({ discount_code: data.code || null }).eq('id', data.booking_id).eq('brand_id', brand.id);
  if (error) return error.code === '23505' ? fail('Another booking already uses that code.') : dbFail(error);
  refresh();
  return done('Saved.');
}

export async function submitReview(_: ActionState, form: FormData): Promise<ActionState> {
  const { brand } = await requireBrand();
  const { data, error: invalid } = parseForm(z.object({ booking_id: uuid, rating: z.coerce.number('Choose a rating.').int().min(1, 'Choose a rating.').max(5), body: optionalText(2000) }), form);
  if (invalid) return invalid;
  const db = await userClient();
  const { data: b } = await db.from('bookings').select('creator_id').eq('id', data.booking_id).eq('brand_id', brand.id).maybeSingle();
  if (!b) return fail('Booking not found.');
  const { error } = await db.from('reviews').insert({ ...data, creator_id: b.creator_id, brand_id: brand.id });
  if (error) return error.code === '23505' ? fail('You have already reviewed this booking.') : error.code === '42501' ? fail('You can review once the post is live.') : dbFail(error);
  refresh();
  return done('Thank you for the review.');
}
