import 'server-only';
import { notFound, redirect } from 'next/navigation';
import { cache } from 'react';
import { isCreatorsFirst } from './launch';
import { serviceClient, userClient } from './supabase/server';

/** Verified with the auth server, once per request. */
export const getUser = cache(async () => (await (await userClient()).auth.getUser()).data.user);

export const getProfile = cache(async () => {
  const user = await getUser();
  if (!user) return null;
  const { data } = await (await userClient()).from('profiles').select('*').eq('id', user.id).maybeSingle();
  return data;
});

/** The signed-in user's own creator row, including the columns other users cannot read. */
export const getMyCreator = cache(async () => {
  const user = await getUser();
  if (!user) return null;
  const { data } = await serviceClient().from('creators').select('*').eq('user_id', user.id).maybeSingle();
  return data;
});

export const getMyBrand = cache(async () => {
  const user = await getUser();
  if (!user) return null;
  const { data } = await (await userClient()).from('brand_members').select('brands(*)').eq('user_id', user.id).limit(1).maybeSingle();
  return data?.brands ?? null;
});

export async function requireUser(next = '/onboarding') {
  const user = await getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export async function requireBrand(next = '/b') {
  const user = await requireUser(next);
  const brand = await getMyBrand();
  if (!brand) redirect((await getProfile())?.role === 'brand' ? '/b/onboarding' : '/onboarding');
  return { user, brand };
}

export async function requireCreator(next = '/cr') {
  const user = await requireUser(next);
  const creator = await getMyCreator();
  if (!creator) redirect((await getProfile())?.role === 'creator' ? '/cr/onboarding' : '/onboarding');
  return { user, creator };
}

/** Everyone except an admin sees a 404, so the page does not advertise itself. */
export async function requireAdmin() {
  const user = await requireUser('/admin');
  if ((await getProfile())?.role !== 'admin') notFound();
  return user;
}

export const homeFor = (role: string | undefined) => (role === 'admin' ? '/admin' : role === 'brand' ? (isCreatorsFirst ? '/' : '/b') : role === 'creator' ? (isCreatorsFirst ? '/cr/packages' : '/cr') : '/onboarding');

/** Where to go once someone has proved who they are. */
export async function afterSignIn(userId: string, next: unknown) {
  const { data: profile } = await (await userClient()).from('profiles').select('role').eq('id', userId).maybeSingle();
  const path = safeNext(next);
  return profile ? path ?? homeFor(profile.role) : `/onboarding${path ? `?next=${encodeURIComponent(path)}` : ''}`;
}

/** Only same-site paths: "//evil.com" and "/\evil.com" are other hosts to a browser. */
export const safeNext = (next: unknown) => (typeof next === 'string' && /^\/(?![/\\])[^\s\\]*$/.test(next) ? next : null);
