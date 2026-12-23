import { adminRefund } from '@/app/actions/admin';
import { ActionForm } from '@/components/ui/action-form';
import { Empty, PageHead, StageTag } from '@/components/ui/bits';
import { Pager, pageOf, rangeOf } from '@/components/pager';
import { requireAdmin } from '@/lib/auth';
import { formatDate, formatDateTime, label } from '@/lib/constants';
import { usd } from '@/lib/money';
import { isSelfRefundable } from '@/lib/release';
import { serviceClient } from '@/lib/supabase/server';

export const metadata = { title: 'Bookings' };

export default async function AdminBookings({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireAdmin();
  const page = pageOf((await searchParams).page);
  const { data, count, error } = await serviceClient().from('bookings')
    .select('*, brands(name), creators(display_name), booking_events(id, kind, stage, note, amount, stripe_ref, created_at)', { count: 'exact' })
    .order('booked_at', { ascending: false }).range(...rangeOf(page));
  if (error) throw error;
  return (
    <>
      <PageHead title="Bookings">Refunds are open until a draft is delivered. After that, refund through a dispute.</PageHead>
      {!data.length && <Empty title="No bookings yet.">Paid bookings appear here.</Empty>}
      <ul className="border-t border-line">
        {data.map((b) => (
          <li key={b.id} className="border-b border-line">
            <details>
              <summary className="grid gap-x-6 gap-y-1 px-2 py-4 sm:grid-cols-[1fr_9rem_8rem_7rem] sm:items-center">
                <span>{b.brands.name} booked {b.creators.display_name}<span className="block text-sm text-muted">{b.package_name}</span></span>
                <StageTag stage={b.stage} /><span className="text-sm text-muted">{formatDate(b.booked_at)}</span><span className="num sm:text-right">{usd(b.price + b.platform_fee)}</span>
              </summary>
              <div className="grid gap-8 px-2 pb-7 pt-3 lg:grid-cols-2">
                <ol className="space-y-2 text-sm">{[...b.booking_events].sort((x, y) => x.id - y.id).map((e) => <li key={e.id}><span className="text-muted">{formatDateTime(e.created_at)}</span> {e.note ?? label(e.stage)}{e.amount != null && `, ${usd(e.amount)}`}{e.stripe_ref && <span className="break-all text-muted"> {e.stripe_ref}</span>}</li>)}</ol>
                <div className="space-y-3 text-sm">
                  <p className="break-all text-muted">Booking {b.id}</p>
                  {b.stripe_payment_ref && <p className="break-all text-muted">Payment {b.stripe_payment_ref}</p>}
                  {isSelfRefundable(b) && b.stripe_payment_ref && <ActionForm action={adminRefund} submit="Refund in full" variant="btn-ghost" hidden={{ booking_id: b.id }} confirm={`Refund ${usd(b.price + b.platform_fee)} to ${b.brands.name}?`} />}
                </div>
              </div>
            </details>
          </li>
        ))}
      </ul>
      <Pager page={page} total={count ?? 0} base="/admin/bookings" />
    </>
  );
}
