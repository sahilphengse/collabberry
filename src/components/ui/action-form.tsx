'use client';

import { startTransition, useActionState, useEffect, useRef } from 'react';
import type { FormAction } from '@/lib/action';
import { useReady } from './use-ready';

type Props = {
  action: FormAction;
  children?: React.ReactNode;
  submit?: React.ReactNode;
  variant?: 'btn-primary' | 'btn-ghost' | 'btn-quiet';
  className?: string;
  confirm?: string;
  resetOnSuccess?: boolean;
  hidden?: Record<string, string>;
};

/** Submits a Server Action, keeps what was typed when it fails, and announces the result. */
export function ActionForm({ action, children, submit, variant = 'btn-primary', className = 'space-y-5', confirm, resetOnSuccess, hidden }: Props) {
  const [state, run, pending] = useActionState(action, null);
  const ready = useReady();
  const form = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state?.ok && resetOnSuccess) form.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form
      ref={form}
      onSubmit={(e) => {
        e.preventDefault();
        if (confirm && !window.confirm(confirm)) return;
        const data = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => run(data));
      }}
    >
      {hidden && Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <fieldset disabled={pending} className={`min-w-0 ${className}`}>
        {children}
        {submit && <button className={variant} disabled={!ready}>{submit}</button>}
      </fieldset>
      <p aria-live="polite" className={`mt-3 text-sm empty:hidden ${state?.ok ? 'text-cream' : 'text-berry-bright'}`}>{state?.message}</p>
    </form>
  );
}
