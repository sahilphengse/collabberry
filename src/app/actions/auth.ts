'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { done, email, fail, parseForm, type ActionState } from '@/lib/action';
import { afterSignIn, safeNext } from '@/lib/auth';
import { env } from '@/lib/env';
import { isTeaser } from '@/lib/launch';
import { withinRateLimit } from '@/lib/request';
import { userClient } from '@/lib/supabase/server';

// Always has a query: supabase/templates/sign-in.html adds &token_hash= to it.
const callback = (next: string | null) => `${env.siteUrl}/auth/callback?next=${encodeURIComponent(next ?? '')}`;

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
    return fail('We could not send the code. Please try again in a minute.');
  }
  return done();
}

export async function signInWithCode(_: ActionState, form: FormData): Promise<ActionState> {
  const { data, error: invalid } = parseForm(z.object({
    email, next: z.string().optional(), code: z.string().transform((c) => c.replace(/\s/g, '')).pipe(z.string().regex(/^\d{6}$/, 'The code has 6 digits.')),
  }), form);
  if (invalid) return invalid;
  // Per visitor and per address, so a code cannot be guessed from many machines at once.
  if (!(await withinRateLimit('code', 10)) || !(await withinRateLimit('code-email', 15, 3600, data.email))) return fail('Too many tries. Use the link in the email, or try again later.');
  const { data: session, error } = await (await userClient()).auth.verifyOtp({ email: data.email, token: data.code, type: 'email' });
  if (error || !session.user) return fail('That code is wrong or has expired. Check it, or ask for a new one.');
  redirect(await afterSignIn(session.user.id, data.next));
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
