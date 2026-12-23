import Link from 'next/link';
import { searchMenu } from '@/lib/menu';
import { cartTotals, formatUsd } from '@/lib/money';
import { MenuList } from './menu/menu-list';
import { Shell } from './shell';
import { WaitlistForm } from './waitlist-form';

const STEPS = [
  ['Choose from the menu', 'Every creator lists fixed-price packages. Sort by the sales they have driven, then add to cart.'],
  ['Pay once, held by us', 'Your payment stays on hold while you approve the script and the draft. Cancel before the draft for a full refund.'],
  ['See what it sold', 'The post goes live with a tracked link. Orders from your stores land in one dashboard, and the creator is paid 72 hours later.'],
] as const;

export async function Marketing() {
  const { creators } = await searchMenu({}, 5);
  const example = cartTotals([50000]);
  const section = 'mx-auto w-full max-w-7xl px-5 sm:px-8';
  return (
    <Shell wide>
      <section className="relative overflow-hidden">
        <div aria-hidden className="glow pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[min(1000px,150vw)] -translate-x-1/2 -translate-y-1/2" />
        <div className={`${section} relative py-24 sm:py-36`}>
          <h1 className="display max-w-5xl text-[clamp(4rem,12vw,9.5rem)]">Book creators <em className="text-berry-bright">who sell.</em></h1>
          <div className="mt-10 flex flex-wrap items-end justify-between gap-8">
            <p className="max-w-lg text-lg leading-relaxed">Fixed-price packages, ranked by the sales each creator has driven. Follower counts come second. No agencies.</p>
            <div className="flex flex-wrap gap-3">
              <Link href="/creators" className="btn-primary">Browse creators</Link>
              <Link href="/login" className="btn-ghost">List your packages</Link>
            </div>
          </div>
        </div>
      </section>

      {creators.length > 0 && (
        <section className={`${section} py-20`} aria-labelledby="menu">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <h2 id="menu" className="display text-5xl sm:text-6xl">On the menu</h2>
            <Link href="/creators" className="btn-quiet">See everyone</Link>
          </div>
          <MenuList creators={creators} heading="h3" />
        </section>
      )}

      <section className={`${section} py-20`} aria-labelledby="how">
        <h2 id="how" className="display mb-12 text-5xl sm:text-6xl">How it works</h2>
        <ol className="grid gap-10 md:grid-cols-3">
          {STEPS.map(([title, body], i) => (
            <li key={title} className="border-t border-line-strong pt-6">
              <p className="num text-berry-bright">{i + 1}</p>
              <h3 className="display mt-6 text-3xl">{title}</h3>
              <p className="mt-3 leading-relaxed text-muted">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className={`${section} grid gap-5 py-20 lg:grid-cols-2`} aria-label="For brands and creators">
        <div className="rounded-card bg-cream p-9 text-ink sm:p-12">
          <h2 className="display text-5xl">For brands</h2>
          <p className="mt-6 max-w-md text-lg leading-relaxed">Track sales from Amazon, Shopify, TikTok Shop, Walmart, Target and your own site. See ROAS for every creator you book, with our fee counted in.</p>
          <Link href="/creators" className="btn-primary mt-9">Find a creator</Link>
        </div>
        <div className="rounded-card bg-plum p-9 sm:p-12">
          <h2 className="display text-5xl">For creators</h2>
          <p className="mt-6 max-w-md text-lg leading-relaxed">Set your own price and keep all of it. The brand pays before you start, so you never chase an invoice. A small audience that buys ranks above a large one that scrolls.</p>
          <Link href="/login" className="btn-primary mt-9">Start selling</Link>
        </div>
      </section>

      <section className={`${section} grid gap-12 py-20 lg:grid-cols-2`}>
        <div>
          <h2 className="display text-5xl sm:text-6xl">One fee, paid by brands</h2>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-muted">Brands pay 15% on top of each package. Creators pay nothing. A {formatUsd(example.subtotal)} package costs a brand {formatUsd(example.total)}, and the creator receives {formatUsd(example.subtotal)}.</p>
          <Link href="/pricing" className="btn-quiet mt-4">See pricing</Link>
        </div>
        <div className="card relative overflow-hidden p-8 sm:p-10">
          <h2 className="display text-4xl">Not ready yet?</h2>
          <p className="mb-7 mt-3 text-muted">Leave your email and we will write when there is something for you.</p>
          <WaitlistForm />
        </div>
      </section>
    </Shell>
  );
}
