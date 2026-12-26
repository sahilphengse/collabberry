import Link from 'next/link';
import { signOut } from '@/app/actions/auth';
import { getProfile, getUser, homeFor } from '@/lib/auth';
import { isCreatorsFirst, isTeaser } from '@/lib/launch';
import { Logo } from './logo';

const NAV: Record<string, [string, string][]> = {
  brand: [['/b', 'Orders'], ['/creators', 'Creators'], ['/b/results', 'Results'], ['/b/products', 'Products'], ['/b/cart', 'Cart']],
  creator: [['/cr', 'Bookings'], ['/cr/packages', 'Packages'], ['/cr/earnings', 'Earnings'], ['/cr/onboarding', 'Profile'], ['/cr/invite', 'Invite']],
  admin: [['/admin', 'Waitlist'], ['/admin/creators', 'Creators'], ['/admin/bookings', 'Bookings'], ['/admin/disputes', 'Disputes']],
  guest: [['/creators', 'Creators'], ['/pricing', 'Pricing']],
  ...(isCreatorsFirst && { brand: [], guest: [], creator: [['/cr/packages', 'Packages'], ['/cr/onboarding', 'Profile'], ['/cr/invite', 'Invite']] }),
};
const FOOTER = [['/creators', 'Creators'], ['/pricing', 'Pricing'], ['/legal/terms', 'Terms'], ['/legal/privacy', 'Privacy']].slice(isCreatorsFirst ? 2 : 0);

export async function Shell({ children, wide }: { children: React.ReactNode; wide?: boolean }) {
  const user = await getUser();
  const role = (await getProfile())?.role;
  const links = NAV[role ?? 'guest']!;
  const small = 'inline-flex min-h-11 items-center rounded-full px-3 text-[15px] text-muted transition-colors hover:text-cream';
  return (
    <div className="flex min-h-svh flex-col">
      <a href="#main" className="btn-primary sr-only z-50 focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-1 px-5 py-3 sm:px-8">
          <Link href={isTeaser ? '/' : role ? homeFor(role) : '/'} aria-label="CollabBerry home" className="flex min-h-11 items-center"><Logo /></Link>
          {links.length > 0 && <nav aria-label="Main" className="order-last -mx-3 flex w-[calc(100%+1.5rem)] overflow-x-auto sm:order-none sm:mx-0 sm:w-auto">
            {links.map(([href, name]) => <Link key={href} href={href} className={small}>{name}</Link>)}
          </nav>}
          {user
            ? <form action={signOut}><button className={small}>Sign out</button></form>
            : <Link href="/login" className="btn-ghost">Sign in</Link>}
        </div>
      </header>
      <main id="main" className={wide ? 'flex-1' : 'mx-auto w-full max-w-7xl flex-1 px-5 py-12 sm:px-8 sm:py-16'}>{children}</main>
      {!isTeaser && (
        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-8 gap-y-2 px-5 py-8 text-sm text-muted sm:px-8">
            <span className="mr-auto">CollabBerry · {isCreatorsFirst ? 'Get booked for what you sell.' : 'Book creators who sell.'}</span>
            {FOOTER.map(([href, name]) => (
              <Link key={href} href={href!} className="inline-flex min-h-11 items-center hover:text-cream">{name}</Link>
            ))}
            <a href="mailto:hello@collabberry.com" className="inline-flex min-h-11 items-center hover:text-cream">hello@collabberry.com</a>
          </div>
        </footer>
      )}
    </div>
  );
}
