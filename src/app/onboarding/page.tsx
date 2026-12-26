import { redirect } from 'next/navigation';
import { chooseRole } from '@/app/actions/onboarding';
import { getProfile, homeFor, requireUser } from '@/lib/auth';
import { isCreatorsFirst } from '@/lib/launch';
import Link from 'next/link';

export const metadata = { title: 'Welcome' };

export default async function Onboarding() {
  await requireUser();
  const profile = await getProfile();
  if (profile) redirect(homeFor(profile.role));
  if (isCreatorsFirst) {
    return (
      <form action={chooseRole} className="mx-auto max-w-2xl">
        <h1 className="display text-5xl sm:text-6xl">Welcome.</h1>
        <p className="mb-9 mt-6 text-lg leading-relaxed text-muted">Next: your profile, then your prices. It takes about ten minutes. Have your account insights open for your audience numbers.</p>
        <button name="role" value="creator" className="btn-primary">Start my creator profile</button>
        <p className="mt-9 text-muted">Are you a brand? <Link href="/#brands" className="underline underline-offset-4">Join the brand waitlist</Link> instead. This email address cannot switch later.</p>
      </form>
    );
  }
  return (
    <form action={chooseRole} className="mx-auto max-w-4xl">
      <h1 className="display mb-10 text-center text-5xl sm:text-6xl">What brings you here?</h1>
      <div className="grid gap-5 sm:grid-cols-2">
        {[['brand', 'I’m a brand', 'Book creators and track what they sell.'], ['creator', 'I’m a creator', 'List packages and get paid. Always free.']].map(([role, title, body]) => (
          <button key={role} name="role" value={role} className="card p-10 text-left transition-colors hover:border-cream">
            <span className="display block text-4xl">{title}</span>
            <span className="mt-3 block text-muted">{body}</span>
          </button>
        ))}
      </div>
      <p className="mt-6 text-center text-sm text-muted">This cannot be changed later for this email address.</p>
    </form>
  );
}
