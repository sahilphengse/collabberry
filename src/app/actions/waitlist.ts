'use server';

import { done, fail, parseForm, type ActionState } from '@/lib/action';
import { sendEmail } from '@/lib/email';
import { withinRateLimit } from '@/lib/request';
import { anonClient } from '@/lib/supabase/server';
import { waitlistSchema } from '@/lib/waitlist-schema';

export async function joinWaitlist(_: ActionState, form: FormData): Promise<ActionState> {
  const { data, error: invalid } = parseForm(waitlistSchema, form);
  if (invalid) return invalid;
  if (data.website) return done();
  try {
    if (!(await withinRateLimit('waitlist', 5))) return fail('Too many tries. Please wait a minute.');
    const { error } = await anonClient().from('waitlist').insert({ email: data.email, role: data.role, source: data.source });
    if (error?.code === '23505') return done(); // already on the list: same answer, no second email
    if (error) throw new Error(error.message);
  } catch (e) {
    console.error('Waitlist signup failed:', e);
    return fail('We could not save that. Please try again.');
  }
  await sendEmail(data.email, {
    subject: "You're on the CollabBerry list",
    heading: "You're on the list.",
    lines: [
      data.role === 'brand'
        ? 'You asked for an invitation as a brand. When your wave opens, you will be able to book creators by the sales they drive.'
        : 'You asked for an invitation as a creator. When your wave opens, you will be able to list your packages. It is always free for creators.',
      'Invitations go out in waves. If you did not ask for this, you can ignore this email.',
    ],
  });
  return done();
}
