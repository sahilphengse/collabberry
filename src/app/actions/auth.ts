'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { done, email, fail, parseForm, type ActionState } from '@/lib/action';
import { safeNext } from '@/lib/auth';
import { env } from '@/lib/env';
import { isTeaser } from '@/lib/launch';
import { withinRateLimit } from '@/lib/request';
import { userClient } from '@/lib/supabase/server';

const callback = (next: string | null) => `${env.siteUrl}/auth/callback${next ? `?next=${encodeURIComponent(next)}` : ''}`;

export async function signInWithEmail(_: ActionState, form: FormData): Promise<ActionState> {
  const { data, error: invalid } = parseForm(z.object({ email, next: z.string().optional() }), form);
  if (invalid) return invalid;
  if (!(await withinRateLimit('login', 5))) return fail('Too many tries. Please wait a minute.');
  const { error } = await (await userClient()).auth.signInWithOtp({
    email: data.email,
    options: { emailRedirectTo: callback(safeNext(data.next)), shouldCreateUser: !isTeaser },
  });
  // In teaser mode only existing accounts can sign in. The answer is the same either way.
  if (error && !(isTeaser && error.code === 'otp_disabled')) {
    console.error('Magic link failed:', error.code, error.message);
    return fail('We could not send the link. Please try again in a minute.');
  }
  return done('Check your inbox. Open the link in this browser to sign in.');
}

export async function signInWithGoogle(form: FormData) {
  const { data, error } = await (await userClient()).auth.signInWithOAuth({
    provider: 'google', options: { redirectTo: callback(safeNext(form.get('next'))) },
  });
  if (error || !data.url) redirect('/login?error=google');
  redirect(data.url);
}

export async function signOut() {
  await (await userClient()).auth.signOut();
  redirect('/');
}
