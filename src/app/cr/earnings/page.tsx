import Link from 'next/link';
import { openStripeDashboard, startPayoutSetup, submitTaxForm } from '@/app/actions/onboarding';
import { ActionForm } from '@/components/ui/action-form';
import { PageHead, StageTag, Stat } from '@/components/ui/bits';
import { requireCreator } from '@/lib/auth';
import { formatDate, formatDateTime } from '@/lib/constants';
import { earnings } from '@/lib/earnings';
import { formatUsd, usd } from '@/lib/money';
import { autoReleaseAt } from '@/lib/release';
import { serviceClient } from '@/lib/supabase/server';

export const metadata = { title: 'Earnings' };

export default async function Earnings() {
  const { creator } = await requireCreator('/cr/earnings');
  const db = serviceClient();
  const [{ data: bookings, error }, { data: payouts }] = await Promise.all([
    db.from('bookings').select('id, package_name, price, stage, live_at, released_at, refund_started_at, refunded_at, release_approved_at').eq('creator_id', creator.id).order('booked_at', { ascending: false }).limit(1000),
    db.from('payouts').select('id, net_amount, status, paid_at, created_at').eq('creator_id', creator.id).order('created_at', { ascending: false }).limit(1000),
  ]);
  if (error) throw error;
  const e = earnings(bookings, payouts ?? []);
  const tax = creator.tax_form_status;
  return (
    <>
      <PageHead title="Earnings" />
      <div className="grid gap-5 sm:grid-cols-3">
        <Stat name="Held" value={formatUsd(e.held)} note="Paid by brands, released after your post is live" />
        <Stat name="Released" value={formatUsd(e.released)} note="In your Stripe account, on its way to your bank" />
        <Stat name="Paid" value={formatUsd(e.paid)} note="Sent to your bank" />
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="card p-7">
          <h2 className="display text-3xl">Payouts</h2>
          {creator.payouts_enabled ? (
            <><p className="mb-6 mt-3 text-muted">Ready. Stripe sends released money to your bank.</p><ActionForm action={openStripeDashboard} submit="Open Stripe" variant="btn-ghost" /></>
          ) : (
            <><p className="mb-6 mt-3 text-muted">{creator.stripe_account_ref ? 'Stripe still needs something from you, or is checking what you sent.' : 'Stripe collects your bank details. We never see them.'}</p><ActionForm action={startPayoutSetup} submit={creator.stripe_account_ref ? 'Continue setup' : 'Set up payouts'} /></>
          )}
        </section>
        <section className="card p-7">
          <h2 className="display text-3xl">Tax form</h2>
          {tax !== 'missing' ? <p className="mt-3 text-muted">{tax === 'w9_received' ? 'We have your W-9.' : 'We have your W-8BEN.'}</p>
            : creator.tax_form_submitted_at ? <p className="mt-3 text-muted">You sent it on {formatDate(creator.tax_form_submitted_at)}. We are confirming it.</p>
              : <><p className="mb-6 mt-3 text-muted">We need a W-9 before the end of the tax year. Email the signed form to hello@collabberry.com, then tell us here.</p><ActionForm action={submitTaxForm} submit="I sent my W-9" variant="btn-ghost" /></>}
        </section>
      </div>
      <section className="mt-14" aria-labelledby="by-booking">
        <h2 id="by-booking" className="display mb-5 text-4xl">By booking</h2>
        {bookings.length ? (
          <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="by-booking">
            <table>
              <thead><tr><th>Booking</th><th>Stage</th><th>Payment</th><th className="text-right!">Amount</th></tr></thead>
              <tbody>{bookings.map((b) => (
                <tr key={b.id}>
                  <td><Link href={`/cr/bookings/${b.id}`} className="underline underline-offset-4">{b.package_name}</Link></td><td><StageTag stage={b.stage} /></td>
                  <td>{b.refunded_at ? 'Refunded to the brand' : b.refund_started_at ? 'Being refunded' : b.released_at ? `Released ${formatDate(b.released_at)}` : b.live_at ? `Held, released by ${formatDateTime(autoReleaseAt(b.live_at))}` : 'Held'}</td>
                  <td className="num text-right">{usd(b.price)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="text-muted">Your first booking will show up here.</p>}
      </section>
      {!!payouts?.length && (
        <section className="mt-14" aria-labelledby="payouts">
          <h2 id="payouts" className="display mb-5 text-4xl">Bank payouts</h2>
          <ul className="border-t border-line">{payouts.map((p) => <li key={p.id} className="flex justify-between border-b border-line py-4"><span>{formatDate(p.paid_at ?? p.created_at)}{p.status === 'failed' && ', failed. Check your bank details in Stripe.'}</span><span className="num">{usd(p.net_amount)}</span></li>)}</ul>
        </section>
      )}
    </>
  );
}
