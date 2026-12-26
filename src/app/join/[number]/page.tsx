import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Shell } from '@/components/shell';
import { creatorTitle, formatNumber, parseNumber } from '@/lib/founding';
import { loadInviter } from '@/lib/invites';
import { isLive } from '@/lib/launch';

type Props = { params: Promise<{ number: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const name = (await loadInviter(parseNumber((await params).number)))?.name;
  const title = name ? `${name} invited you to CollabBerry` : 'You are invited to CollabBerry';
  const description = 'Get booked for what you sell. Free for creators.';
  return { title: { absolute: title }, description, robots: { index: false }, openGraph: { title, description }, twitter: { card: 'summary_large_image' } };
}

/** The middleware remembers the number, so the invitation still counts after signing in. An unknown number gets the same page. */
export default async function Join({ params }: Props) {
  const number = parseNumber((await params).number);
  if (!number) notFound();
  const inviter = await loadInviter(number);
  return (
    <Shell wide>
      <section className="relative overflow-hidden">
        <div aria-hidden className="glow pointer-events-none absolute left-1/2 top-1/2 aspect-square w-[min(1000px,150vw)] -translate-x-1/2 -translate-y-1/2" />
        <div className="relative mx-auto w-full max-w-7xl px-5 py-20 sm:px-8 sm:py-32">
          <p className="text-lg">{inviter?.name ? <>{inviter.name}, <span className="text-berry-bright">{creatorTitle(inviter.number)} {formatNumber(inviter.number)}</span>, invited you.</> : 'You are invited.'}</p>
          <h1 className="display mt-6 max-w-5xl text-[clamp(3.6rem,11vw,9rem)]">Get booked for <em className="text-berry-bright">what you sell.</em></h1>
          <p className="mt-10 max-w-lg text-lg leading-relaxed">Set your own prices and keep all of it. When a brand books you, it pays before you start, and you see what your post sold.{!isLive && ' Booking opens soon.'}</p>
          <div className="mt-9 flex flex-wrap items-center gap-3"><Link href="/login" className="btn-primary">Create your page</Link><Link href="/" className="btn-ghost">How it works</Link></div>
          <p className="mt-10 max-w-lg border-t border-line-strong pt-5 text-muted">The first 1,000 creators are Founding Creators and stay free forever.</p>
        </div>
      </section>
    </Shell>
  );
}
