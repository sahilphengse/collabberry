'use client';

import { joinWaitlist } from '@/app/actions/waitlist';
import type { ActionState } from '@/lib/action';
import { ActionForm } from './ui/action-form';
import { Field, Select } from './ui/fields';

const join = async (prev: ActionState, form: FormData) => {
  const result = await joinWaitlist(prev, form);
  return result?.ok ? { ok: true, message: "You're on the list. Watch your inbox." } : result;
};

export function WaitlistForm({ role }: { role?: 'brand' | 'creator' }) {
  return (
    <ActionForm action={join} submit="Join the list" resetOnSuccess hidden={{ source: 'home', ...(role && { role }) }}>
      {!role && <Select label="I am a" name="role" options={[['brand', 'Brand'], ['creator', 'Creator']]} />}
      <Field label="Email" name="email" type="email" autoComplete="email" required />
      <div className="absolute -left-[9999px]" aria-hidden="true"><label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
    </ActionForm>
  );
}
