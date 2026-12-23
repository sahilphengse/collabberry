import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { signInWithEmail, signInWithGoogle } from '@/app/actions/auth';
import { Logo } from '@/components/logo';
import { ActionForm } from '@/components/ui/action-form';
import { Field } from '@/components/ui/fields';
import { getProfile, getUser, homeFor, safeNext } from '@/lib/auth';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const q = await searchParams;
  const next = safeNext(q.next) ?? '';
  if (await getUser()) {
    const role = (await getProfile())?.role;
    redirect(role ? next || homeFor(role) : '/onboarding');
  }
  return (
    <main className="mx-auto flex min-h-svh w-full max-w-md flex-col justify-center gap-10 px-6 py-12">
      <Link href="/" aria-label="CollabBerry home"><Logo /></Link>
      <div>
        <h1 className="display text-6xl">Sign in</h1>
        <p className="mt-4 text-muted">No password. We email you a link.</p>
      </div>
      {q.error && (
        <p role="alert" className="text-berry-bright">
          {q.error === 'google' ? 'Google sign-in is not available right now. Use your email instead.' : 'That link has expired or was opened in another browser. Request a new one.'}
        </p>
      )}
      <ActionForm action={signInWithEmail} submit="Email me a link" hidden={{ next }}>
        <Field label="Email" name="email" type="email" autoComplete="email" required />
      </ActionForm>
      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={next} />
        <button className="btn-ghost w-full">Continue with Google</button>
      </form>
    </main>
  );
}
