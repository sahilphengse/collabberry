'use client';

import { useState } from 'react';
import { signInWithCode, signInWithEmail } from '@/app/actions/auth';
import type { ActionState } from '@/lib/action';
import { ActionForm } from './ui/action-form';
import { Field } from './ui/fields';

/** The code matters most on phones: the email opens in another browser than the one inside Instagram or TikTok. */
export function LoginForm({ next }: { next: string }) {
  const [email, setEmail] = useState('');
  const send = async (prev: ActionState, form: FormData) => {
    const result = await signInWithEmail(prev, form);
    if (result?.ok) setEmail(String(form.get('email')));
    return result;
  };
  if (!email) {
    return (
      <ActionForm action={send} submit="Email me a code" hidden={{ next }}>
        <Field label="Email" name="email" type="email" autoComplete="email" required />
      </ActionForm>
    );
  }
  return (
    <div>
      <p role="status" className="mb-6">Check your inbox. We sent a code to {email}.</p>
      <ActionForm action={signInWithCode} submit="Sign in" hidden={{ next, email }}>
        <Field label="6-digit code" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,8}" maxLength={8} required autoFocus hint="It can take a minute. Check your spam folder too." />
      </ActionForm>
      <button type="button" className="btn-quiet mt-4" onClick={() => setEmail('')}>Use another email or send a new code</button>
    </div>
  );
}
