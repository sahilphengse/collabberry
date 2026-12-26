'use server';

import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { dbFail, done, fail, list, optionalText, parseForm, text, type ActionState } from '@/lib/action';
import { getMyBrand, getMyCreator, getProfile, requireCreator, requireUser } from '@/lib/auth';
import { AGE_BANDS, CATEGORIES, PLATFORMS } from '@/lib/constants';
import { INVITE_COOKIE, parseNumber } from '@/lib/founding';
import { loadInviter } from '@/lib/invites';
import { isLive } from '@/lib/launch';
import { connectOnboardingUrl } from '@/lib/payments';
import { stripe } from '@/lib/stripe';
import { serviceClient, userClient } from '@/lib/supabase/server';

export async function chooseRole(form: FormData) {
  const user = await requireUser();
  const role = z.enum(['brand', 'creator']).parse(form.get('role'));
  if (role === 'brand' && !isLive) redirect('/'); // brands wait until booking opens
  if (!(await getProfile())) {
    const { error } = await (await userClient()).from('profiles').insert({ id: user.id, role });
    if (error && error.code !== '23505') throw error;
  }
  redirect(role === 'brand' ? '/b/onboarding' : '/cr/onboarding');
}

const categories = list(z.enum(CATEGORIES)).pipe(z.array(z.enum(CATEGORIES)).min(1, 'Pick at least one category.').max(4, 'Pick up to four categories.'));
const count = z.coerce.number('Enter a number.').int('Enter a whole number.').min(0).max(1_000_000_000);
const percent = z.coerce.number('Enter a percentage.').min(0).max(100, 'Percentages go up to 100.');

const brandSchema = z.object({
  name: text('Company name', 120),
  website: z.string().trim().max(300).regex(/^https?:\/\/[^\s]+\.[^\s]+$/i, 'Enter your website starting with https://'),
  categories,
  ages: list(z.enum(AGE_BANDS)),
  gender: z.enum(['any', 'women', 'men']),
  audience_note: optionalText(500),
});

export async function saveBrand(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser('/b/onboarding');
  if ((await getProfile())?.role !== 'brand') return fail('This account is not a brand account.');
  const { data, error: invalid } = parseForm(brandSchema, form);
  if (invalid) return invalid;
  const row = {
    name: data.name, website: data.website, category: data.categories[0]!, categories: data.categories,
    target_audience: { ages: data.ages, gender: data.gender, note: data.audience_note },
  };
  const existing = await getMyBrand();
  if (existing) {
    const { error } = await (await userClient()).from('brands').update(row).eq('id', existing.id);
    if (error) return dbFail(error);
    revalidatePath('/b', 'layout');
    return done('Saved.');
  }
  const db = serviceClient();
  const { data: brand, error } = await db.from('brands').insert(row).select('id').single();
  if (error) return dbFail(error);
  const { error: memberError } = await db.from('brand_members').insert({ brand_id: brand.id, user_id: user.id, role: 'owner' });
  if (memberError) {
    await db.from('brands').delete().eq('id', brand.id);
    return dbFail(memberError);
  }
  redirect('/creators');
}

const creatorSchema = z.object({
  display_name: text('Name', 80),
  handle: z.string().trim().toLowerCase().transform((h) => h.replace(/^@/, '')).pipe(z.string().regex(/^[a-z0-9][a-z0-9_.]{1,29}$/, 'Handles use 2 to 30 letters, numbers, dots or underscores.')),
  bio: optionalText(600),
  city: optionalText(80),
  categories,
  followers: count,
  avg_views: count,
  female_pct: percent,
  ...Object.fromEntries(AGE_BANDS.map((a) => [`age_${a}`, percent])) as Record<`age_${(typeof AGE_BANDS)[number]}`, typeof percent>,
  ...Object.fromEntries(PLATFORMS.map((p) => [`social_${p}`, optionalText(60)])) as Record<`social_${(typeof PLATFORMS)[number]}`, ReturnType<typeof optionalText>>,
});

export async function saveCreator(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser('/cr/onboarding');
  if ((await getProfile())?.role !== 'creator') return fail('This account is not a creator account.');
  const { data, error: invalid } = parseForm(creatorSchema, form);
  if (invalid) return invalid;

  const age = Object.fromEntries(AGE_BANDS.map((a) => [a, data[`age_${a}`]]));
  const sum = Object.values(age).reduce((a, b) => a + b, 0);
  if (sum && Math.abs(sum - 100) > 2) return fail(`Your age groups add up to ${sum}%. They should add up to 100%.`);
  const socials = PLATFORMS.flatMap((platform) => (data[`social_${platform}`] ? [{ platform, handle: data[`social_${platform}`]!.replace(/^@/, '') }] : []));
  if (!socials.length) return fail('Add at least one social account.');

  const db = serviceClient();
  const existing = await getMyCreator();
  const audience = { age, female_pct: data.female_pct };
  const claims = JSON.stringify([data.followers, data.avg_views, age, data.female_pct]);
  const old = existing?.audience as { age?: Record<string, number>; female_pct?: number } | undefined;
  const oldAge = Object.fromEntries(AGE_BANDS.map((a) => [a, old?.age?.[a] ?? 0]));
  const changed = !existing || claims !== JSON.stringify([existing.followers, existing.avg_views, oldAge, old?.female_pct ?? 0]);
  const row = {
    display_name: data.display_name, handle: data.handle, bio: data.bio, city: data.city, categories: data.categories, niche: data.categories[0]!,
    followers: data.followers, avg_views: data.avg_views, audience,
    ...(changed && { verified: false }), // new numbers have to be checked again
    ...(existing?.approval_status === 'rejected' && { approval_status: 'pending' }),
  };
  const inviter = existing ? null : await loadInviter(parseNumber((await cookies()).get(INVITE_COOKIE)?.value));
  const { data: creator, error } = existing
    ? await db.from('creators').update(row).eq('id', existing.id).select('id').single()
    : await db.from('creators').insert({ ...row, user_id: user.id, invited_by: inviter?.id ?? null }).select('id').single();
  if (error?.code === '23505') return fail('That handle is taken.');
  if (error) return dbFail(error);

  await db.from('creator_accounts').delete().eq('creator_id', creator.id).not('platform', 'in', `(${socials.map((s) => s.platform).join(',')})`);
  const { error: socialError } = await db.from('creator_accounts').upsert(socials.map((s) => ({ ...s, creator_id: creator.id })), { onConflict: 'creator_id,platform' });
  if (socialError) return dbFail(socialError);
  if (!existing) {
    (await cookies()).delete(INVITE_COOKIE);
    redirect('/cr/packages');
  }
  revalidatePath('/cr', 'layout');
  return done('Saved.');
}

export async function startPayoutSetup(): Promise<ActionState> {
  const { user, creator } = await requireCreator();
  let url: string;
  try {
    url = await connectOnboardingUrl(creator, user.email);
  } catch (e) {
    console.error('Connect onboarding failed:', e);
    return fail('Stripe is not reachable right now. Please try again.');
  }
  redirect(url);
}

export async function openStripeDashboard(): Promise<ActionState> {
  const { creator } = await requireCreator();
  if (!creator.stripe_account_ref) return fail('Set up payouts first.');
  let url: string;
  try {
    url = (await stripe().accounts.createLoginLink(creator.stripe_account_ref)).url;
  } catch (e) {
    console.error('Stripe login link failed:', e);
    return fail('Finish your payout setup first.');
  }
  redirect(url);
}

/** The creator says the form is done. Only an admin can confirm it was received. */
export async function submitTaxForm(): Promise<ActionState> {
  const { creator } = await requireCreator();
  const { error } = await serviceClient().from('creators').update({ tax_form_submitted_at: new Date().toISOString() }).eq('id', creator.id);
  if (error) return dbFail(error);
  revalidatePath('/cr/earnings');
  return done('Thank you. We will confirm it.');
}
