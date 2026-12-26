import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { signInWithGoogle } from '@/app/actions/auth';
import { Logo } from '@/components/logo';
import { LoginForm } from '@/components/login-form';
import { getProfile, getUser, homeFor, safeNext } from '@/lib/auth';
import { isCreatorsFirst, isTeaser } from '@/lib/launch';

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
        <p className="mt-4 text-muted">{isCreatorsFirst ? 'New or returning, it works the same way. We email you a code, so there is no password.' : 'No password. We email you a code.'}</p>
      </div>
      {q.error && (
        <p role="alert" className="text-berry-bright">
          {q.error === 'google' ? 'Google sign-in is not available right now. Use your email instead.' : 'That link has expired or was already used. Ask for a new code.'}
        </p>
      )}
      <LoginForm next={next} />
      {process.env.NEXT_PUBLIC_GOOGLE_SIGN_IN === 'on' && (
        <form action={signInWithGoogle}>
          <input type="hidden" name="next" value={next} />
          <button className="btn-ghost w-full">Continue with Google</button>
        </form>
      )}
      {!isTeaser && <p className="text-sm text-muted">By continuing you agree to our <Link href="/legal/terms" className="underline underline-offset-4">terms</Link> and <Link href="/legal/privacy" className="underline underline-offset-4">privacy policy</Link>.</p>}
    </main>
  );
}
