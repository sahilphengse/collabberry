import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { addToCart } from '@/app/actions/cart';
import { Avatar } from '@/components/menu/avatar';
import { Shell } from '@/components/shell';
import { ActionForm } from '@/components/ui/action-form';
import { getProfile } from '@/lib/auth';
import { AGE_BANDS, compact, formatDate, label } from '@/lib/constants';
import { isLive } from '@/lib/launch';
import { loadPublicCreator } from '@/lib/menu';
import { formatRoas, roas, toCents, usd } from '@/lib/money';

type Props = { params: Promise<{ handle: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await loadPublicCreator((await params).handle);
  return c ? { title: c.display_name, description: c.bio ?? undefined } : {};
}

export default async function CreatorPage({ params }: Props) {
  const c = await loadPublicCreator((await params).handle);
  if (!c) notFound();
  const isCreator = (await getProfile())?.role === 'creator';
  const audience = c.audience as { age?: Record<string, number>; female_pct?: number };
  const hasAges = AGE_BANDS.some((a) => audience.age?.[a]);
  const totals = c.proof.reduce((t, p) => ({ sales: t.sales + toCents(p.sales ?? 0), spend: t.spend + toCents(p.spend ?? 0), bookings: t.bookings + (p.live_bookings ?? 0) }), { sales: 0, spend: 0, bookings: 0 });

  return (
    <Shell>
      <header className="grid items-end gap-8 lg:grid-cols-[1fr_auto]">
        <div className="flex flex-wrap items-center gap-6">
          <Avatar name={c.display_name} path={c.avatar_path} size={112} />
          <div className="min-w-0">
            <h1 className="display text-5xl sm:text-7xl">{c.display_name}</h1>
            <p className="mt-3 text-muted">{[c.categories.map(label).join(', '), c.city].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
        <div className="lg:text-right">
          <p className={`num text-6xl ${totals.spend ? 'text-berry-bright' : 'text-muted'}`}>{formatRoas(roas(totals.sales, totals.spend, 0))}</p>
          <p className="mt-1 text-sm text-muted">{totals.spend ? `ROAS across ${totals.bookings} ${totals.bookings === 1 ? 'booking' : 'bookings'}` : 'No tracked bookings yet'}</p>
        </div>
      </header>
      {c.bio && <p className="mt-8 max-w-2xl text-lg leading-relaxed">{c.bio}</p>}

      <section aria-labelledby="packages" className="mt-16">
        <h2 id="packages" className="display mb-6 text-4xl">Packages</h2>
        {c.packages.length === 0 && <p className="text-muted">No packages on sale right now.</p>}
        <ul className="grid gap-5 md:grid-cols-2">
          {c.packages.map((p) => (
            <li key={p.id} className="card flex flex-col p-7">
              <div className="flex items-baseline justify-between gap-4">
                <h3 className="display text-3xl">{p.name}</h3>
                <span className="num text-2xl">{usd(p.price)}</span>
              </div>
              <p className="mt-4 whitespace-pre-line text-[15px] leading-relaxed">{p.deliverables}</p>
              <p className="mb-7 mt-4 text-sm text-muted">{[p.platform && label(p.platform), `Delivered in ${p.delivery_days} days`, p.usage_rights].filter(Boolean).join(' · ')}</p>
              {!isLive && <p className="mt-auto text-sm text-muted">Booking opens soon.</p>}
              {isLive && !isCreator && <div className="mt-auto"><ActionForm action={addToCart} submit="Add to cart" className="" hidden={{ package_id: p.id, handle: c.handle }} /></div>}
            </li>
          ))}
        </ul>
      </section>

      <div className="mt-20 grid gap-16 lg:grid-cols-2">
        <section aria-labelledby="audience">
          <h2 id="audience" className="display mb-6 text-4xl">Audience</h2>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-5 border-t border-line pt-6">
            <div><dt className="text-sm text-muted">Followers</dt><dd className="num text-2xl">{compact(c.followers)}</dd></div>
            <div><dt className="text-sm text-muted">Average views</dt><dd className="num text-2xl">{c.avg_views ? compact(c.avg_views) : 'Not given'}</dd></div>
            {hasAges && AGE_BANDS.map((a) => (
              <div key={a} className="col-span-2 grid grid-cols-[4rem_1fr_3rem] items-center gap-3 text-sm">
                <dt>{a}</dt>
                <dd className="contents">
                  <span aria-hidden className="h-1.5 rounded-full bg-raised"><span className="block h-full rounded-full bg-cream" style={{ width: `${audience.age?.[a] ?? 0}%` }} /></span>
                  <span className="text-right tabular-nums">{audience.age?.[a] ?? 0}%</span>
                </dd>
              </div>
            ))}
            {audience.female_pct != null && hasAges && <div className="col-span-2 text-sm text-muted">{audience.female_pct}% women</div>}
          </dl>
          <p className="mt-5 text-sm text-muted">{c.verified ? 'CollabBerry checked these numbers against the creator’s accounts.' : 'Reported by the creator. Not checked yet.'}</p>
          <p className="mt-3 text-sm">{c.accounts.map((a) => `${label(a.platform)} @${a.handle}`).join(' · ')}</p>
        </section>

        <section aria-labelledby="results">
          <h2 id="results" className="display mb-6 text-4xl">Past results</h2>
          {c.proof.length ? (
            <table className="w-full border-t border-line text-left text-[15px]">
              <thead className="text-sm text-muted"><tr><th className="py-3 font-normal">Category</th><th className="py-3 text-right font-normal">Bookings</th><th className="py-3 text-right font-normal">Orders</th><th className="py-3 text-right font-normal">ROAS</th></tr></thead>
              <tbody>
                {c.proof.map((p) => (
                  <tr key={p.category} className="border-t border-line"><td className="py-3">{label(p.category ?? 'other')}</td><td className="num py-3 text-right">{p.live_bookings}</td><td className="num py-3 text-right">{p.orders}</td><td className="num py-3 text-right text-berry-bright">{formatRoas(p.roas)}</td></tr>
                ))}
              </tbody>
            </table>
          ) : <p className="border-t border-line pt-6 text-muted">Results appear after the first booking goes live.</p>}
          {c.avg_delivery_days != null && <p className="mt-5 text-sm text-muted">Goes live {c.avg_delivery_days} days after booking, on average.</p>}
        </section>
      </div>

      <section aria-labelledby="reviews" className="mt-20">
        <h2 id="reviews" className="display mb-6 text-4xl">Reviews{c.rating != null && <span className="num ml-4 text-2xl text-muted">{c.rating.toFixed(1)} / 5</span>}</h2>
        {c.reviews.length ? (
          <ul className="grid gap-5 md:grid-cols-2">
            {c.reviews.map((r) => (
              <li key={r.booking_id} className="card p-7">
                <p className="num text-lg">{r.rating} / 5</p>
                {r.body && <p className="mt-3 leading-relaxed">{r.body}</p>}
                <p className="mt-4 text-sm text-muted">{r.bookings?.package_name} · {formatDate(r.created_at)}</p>
              </li>
            ))}
          </ul>
        ) : <p className="border-t border-line pt-6 text-muted">Only brands that booked and saw the post go live can leave a review.</p>}
      </section>
    </Shell>
  );
}
