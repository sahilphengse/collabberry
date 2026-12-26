import Link from 'next/link';
import { Shell } from './shell';
import { WaitlistForm } from './waitlist-form';

const STEPS = [
  ['Build your page', 'Add your accounts, your audience and the categories you sell in. We review every creator.'],
  ['Set your prices', 'List fixed-price packages: one Reel, three Stories, whatever you make. You keep the full price.'],
  ['Get booked when brands arrive', 'We email you when booking opens. The brand pays before you start, and every post gets a link that shows what it sold.'],
] as const;

export function CreatorsHome() {
  const section = 'mx-auto w-full max-w-7xl px-5 sm:px-8';
  return (
    <Shell wide>
      <section className="relative overflow-hidden">
        <div aria-hidden className="glow pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[min(1000px,150vw)] -translate-x-1/2 -translate-y-1/2" />
        <div className={`${section} relative py-20 sm:py-32`}>
          <h1 className="display max-w-5xl text-[clamp(3.6rem,11vw,9rem)]">Get booked for <em className="text-berry-bright">what you sell.</em></h1>
          <div className="mt-10 flex flex-wrap items-end justify-between gap-8">
            <p className="max-w-lg text-lg leading-relaxed">CollabBerry is open to creators. Build your page and set your prices now, so you are ready when brands arrive.</p>
            <Link href="/login" className="btn-primary">Create your page</Link>
          </div>
          <p className="mt-10 max-w-lg border-t border-line-strong pt-5 text-muted"><strong className="font-medium text-berry-bright">Founding Creators.</strong> The first 1,000 get priority placement and stay free forever.</p>
        </div>
      </section>

      <section className={`${section} py-16 sm:py-20`} aria-labelledby="how">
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

      <section className={`${section} grid gap-5 py-16 sm:py-20 lg:grid-cols-2`} aria-label="For creators and brands">
        <div className="rounded-card bg-plum p-9 sm:p-12">
          <h2 className="display text-5xl">Free for creators</h2>
          <p className="mt-6 max-w-md text-lg leading-relaxed">Brands pay our fee on top of your price. A small audience that buys ranks above a large one that scrolls.</p>
          <Link href="/login" className="btn-primary mt-9">Create your page</Link>
        </div>
        <div id="brands" className="card p-9 sm:p-12">
          <h2 className="display text-5xl">Are you a brand?</h2>
          <p className="mb-7 mt-6 max-w-md text-lg leading-relaxed text-muted">Booking opens soon. Leave your email and we will write when you can book creators by the sales they drive.</p>
          <WaitlistForm role="brand" />
        </div>
      </section>
    </Shell>
  );
}
