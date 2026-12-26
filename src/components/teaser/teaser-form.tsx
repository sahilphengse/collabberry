'use client';

import { useRef, useState, useTransition } from 'react';
import { joinWaitlist } from '@/app/actions/waitlist';
import { hasDatabase } from '@/lib/launch';
import { joinNetlifyWaitlist } from '@/lib/netlify-waitlist';
import { useReady } from '@/components/ui/use-ready';
import s from './teaser.module.css';

export function TeaserForm() {
  const email = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const [joined, setJoined] = useState(false);
  const ready = useReady();
  const [pending, start] = useTransition();

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!email.current?.value || !email.current.checkValidity()) {
      setError('Please enter a valid email.');
      email.current?.focus();
      return;
    }
    setError('');
    const form = new FormData(e.currentTarget);
    start(async () => {
      try {
        const result = await (hasDatabase ? joinWaitlist(null, form) : joinNetlifyWaitlist(form));
        if (result?.ok) setJoined(true);
        else setError(result?.message ?? 'Please try again.');
      } catch {
        setError('We could not reach the server. Please try again.');
      }
    });
  }

  return (
    <div className={s.signup}>
      {!joined && (
        <form onSubmit={submit} noValidate>
          <div className={s.roles} role="radiogroup" aria-label="I am a">
            <label><input type="radio" name="role" value="creator" defaultChecked /><span>I&apos;m a creator</span></label>
            <label><input type="radio" name="role" value="brand" /><span>I&apos;m a brand</span></label>
          </div>
          <div className={s.field}>
            <label className={s.sr} htmlFor="email">Email</label>
            <input ref={email} id="email" name="email" type="email" required placeholder="Your email" autoComplete="email" />
            <button type="submit" disabled={pending || !ready}>Request an invitation</button>
          </div>
          <div className={s.trap} aria-hidden="true">
            <label>Website<input name="website" tabIndex={-1} autoComplete="off" /></label>
          </div>
          <input type="hidden" name="source" value="teaser" />
          <p className={s.err} role="alert">{error}</p>
        </form>
      )}
      <div role="status">
        {joined && (
          <div className={s.thanks}>
            <p className={s.serif}>You&apos;re on the list.</p>
            <p className={s.small}>Founding Creator spots are reserved in signup order. Watch your inbox.</p>
          </div>
        )}
      </div>
    </div>
  );
}
