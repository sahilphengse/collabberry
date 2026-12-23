import Link from 'next/link';
import { compact, label } from '@/lib/constants';
import type { MenuCreator } from '@/lib/menu';
import { formatRoas, usd } from '@/lib/money';
import { Avatar } from './avatar';

/** Set like a restaurant menu: name, what it is, a rule across to the price. The proof sits where the stars would. */
export function MenuList({ creators, heading: H = 'h2' }: { creators: MenuCreator[]; heading?: 'h2' | 'h3' }) {
  return (
    <ul className="border-t border-line">
      {creators.map((c) => (
        <li key={c.id} className="group relative border-b border-line transition-colors hover:bg-surface has-focus-visible:bg-surface">
          <div className="grid grid-cols-[auto_1fr_auto] items-center gap-x-4 px-2 py-6 sm:gap-x-6 sm:px-4">
            <Avatar name={c.display_name} path={c.avatar_path} />
            <div className="min-w-0">
              <div className="flex items-baseline gap-3">
                <H className="display truncate text-2xl leading-tight sm:text-3xl">
                  <Link href={`/c/${c.handle}`} className="after:absolute after:inset-0">{c.display_name}</Link>
                </H>
                <span aria-hidden className="hidden min-w-6 flex-1 translate-y-[-0.25em] border-b border-dotted border-line-strong sm:block" />
                <span className="hidden whitespace-nowrap sm:block"><span className="text-sm text-muted">from </span><span className="num text-lg">{usd(c.from_price)}</span></span>
              </div>
              <p className="mt-1 text-sm text-muted">
                {[c.categories.slice(0, 2).map(label).join(', '), c.city, `${compact(c.followers)} followers`, c.rating && `${c.rating.toFixed(1)} rating (${c.review_count})`].filter(Boolean).join(' · ')}
              </p>
              <p className="mt-1 text-sm sm:hidden">from <span className="num">{usd(c.from_price)}</span></p>
            </div>
            <div className="w-20 text-right sm:w-28">
              <p className={`num text-2xl sm:text-3xl ${c.roas == null ? 'text-muted' : 'text-berry-bright'}`}>{formatRoas(c.roas)}</p>
              <p className="text-xs text-muted">{c.roas == null ? 'no sales yet' : `ROAS, ${c.live_bookings} ${c.live_bookings === 1 ? 'booking' : 'bookings'}`}</p>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
