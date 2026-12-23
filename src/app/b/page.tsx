import Link from 'next/link';
import { Empty, PageHead, StageTag } from '@/components/ui/bits';
import { requireBrand } from '@/lib/auth';
import { BOARD_STAGES, formatDate, label } from '@/lib/constants';
import { usd } from '@/lib/money';
import { serviceClient } from '@/lib/supabase/server';

export const metadata = { title: 'Orders' };

export default async function Orders() {
  const { brand } = await requireBrand();
  const { data, error } = await serviceClient().from('bookings')
    .select('id, stage, package_name, price, due_on, refund_started_at, creators(display_name), deliverables_list:deliverables(status), disputes(status)')
    .eq('brand_id', brand.id).order('booked_at', { ascending: false }).limit(500);
  if (error) throw error;
  const closed = data.filter((b) => b.stage === 'refunded' || b.stage === 'cancelled');
  const flag = (b: (typeof data)[number]) => b.disputes.some((d) => d.status === 'open') ? 'In dispute' : b.refund_started_at ? 'Refund on its way' : b.deliverables_list.some((d) => d.status === 'submitted') ? 'Needs your review' : null;
  return (
    <>
      <PageHead title="Orders" action={<Link href="/creators" className="btn-primary">Book a creator</Link>} />
      {data.length === 0 ? <Empty title="No orders yet." href="/creators" cta="Open the menu">Pick a creator and your booking shows up here, stage by stage.</Empty> : (
        <div className="-mx-5 flex gap-4 overflow-x-auto px-5 pb-4 sm:-mx-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-6 lg:px-0" tabIndex={0} role="region" aria-label="Orders by stage">
          {BOARD_STAGES.map((stage) => {
            const items = data.filter((b) => b.stage === stage);
            return (
              <section key={stage} className="w-64 shrink-0 lg:w-auto" aria-labelledby={`s-${stage}`}>
                <h2 id={`s-${stage}`} className="mb-4 flex justify-between border-t-2 border-line-strong pt-3">{label(stage)} <span className="num text-muted">{items.length}</span></h2>
                <ul className="space-y-3">
                  {items.map((b) => (
                    <li key={b.id}>
                      <Link href={`/b/orders/${b.id}`} className="block rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-cream">
                        <span className="display block text-xl">{b.creators.display_name}</span>
                        <span className="mt-1 block text-sm text-muted">{b.package_name}</span>
                        <span className="num mt-3 block text-sm">{usd(b.price)}</span>
                        {flag(b) ? <span className="mt-1 block text-sm text-berry-bright">{flag(b)}</span> : b.due_on && !['live', 'results'].includes(stage) && <span className="mt-1 block text-sm text-muted">Due {formatDate(b.due_on)}</span>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
      {closed.length > 0 && (
        <section className="mt-14">
          <h2 className="display mb-4 text-3xl">Cancelled</h2>
          <ul className="border-t border-line">
            {closed.map((b) => <li key={b.id} className="border-b border-line"><Link href={`/b/orders/${b.id}`} className="flex min-h-14 items-center justify-between gap-4 hover:text-berry-bright"><span>{b.creators.display_name}, {b.package_name}</span><StageTag stage={b.stage} /></Link></li>)}
          </ul>
        </section>
      )}
    </>
  );
}
