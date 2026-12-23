import { adminRefund, settleForCreator } from '@/app/actions/admin';
import { ActionForm } from '@/components/ui/action-form';
import { Empty, PageHead } from '@/components/ui/bits';
import { Field } from '@/components/ui/fields';
import { Pager, pageOf, rangeOf } from '@/components/pager';
import { requireAdmin } from '@/lib/auth';
import { formatDateTime, label } from '@/lib/constants';
import { usd } from '@/lib/money';
import { serviceClient } from '@/lib/supabase/server';

export const metadata = { title: 'Disputes' };

export default async function Disputes({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireAdmin();
  const page = pageOf((await searchParams).page);
  const { data, count, error } = await serviceClient().from('disputes')
    .select('*, bookings(id, brand_id, creator_id, stage, package_name, price, platform_fee, brief, live_post_url, refund_started_at, brands(name), creators(display_name, user_id), deliverables_list:deliverables(kind, version, body, external_url, storage_path, submitted_at))', { count: 'exact' })
    .order('resolved_at', { ascending: false, nullsFirst: true }).order('created_at').range(...rangeOf(page));
  if (error) throw error;
  const db = serviceClient();
  const files = new Map(await Promise.all(data.filter((d) => d.status === 'open').flatMap((d) => d.bookings.deliverables_list).filter((d) => d.storage_path)
    .map(async (d) => [d.storage_path!, (await db.storage.from('deliverables').createSignedUrl(d.storage_path!, 3600)).data?.signedUrl] as const)));
  return (
    <>
      <PageHead title="Disputes" />
      {!data.length && <Empty title="No disputes.">Payments under dispute stay on hold until you settle them here.</Empty>}
      <ul className="space-y-5">
        {data.map((d) => {
          const b = d.bookings;
          return (
            <li key={d.id} className="card p-7">
              <div className="flex flex-wrap items-baseline justify-between gap-4"><h2 className="display text-3xl">{b.brands.name} and {b.creators.display_name}</h2><span className="num">{usd(b.price + b.platform_fee)}</span></div>
              <p className="mt-2 text-sm text-muted">{b.package_name} · {label(b.stage)} · opened {formatDateTime(d.created_at)} by {d.source === 'chargeback' ? 'the card’s bank' : d.opened_by === b.creators.user_id ? 'the creator' : 'the brand'}</p>
              <p className="mt-5 max-w-2xl whitespace-pre-line leading-relaxed">{d.reason}</p>
              {d.status === 'open' ? (
                <>
                  <details className="mt-4"><summary className="inline-flex min-h-11 items-center">What was agreed and delivered</summary>
                    <div className="space-y-4 pb-2 pt-2 text-sm">
                      <p className="whitespace-pre-line"><span className="text-muted">Brief: </span>{b.brief || 'none'}</p>
                      {b.deliverables_list.sort((x, y) => x.submitted_at.localeCompare(y.submitted_at)).map((x) => (
                        <p key={`${x.kind}${x.version}`} className="whitespace-pre-line"><span className="text-muted">{label(x.kind)} v{x.version}: </span>{x.body} {[x.external_url, x.storage_path && files.get(x.storage_path)].filter(Boolean).map((u) => <a key={u} href={u!} target="_blank" rel="noopener noreferrer nofollow" className="underline">open</a>)}</p>
                      ))}
                      {b.live_post_url && <p><a href={b.live_post_url} target="_blank" rel="noopener noreferrer nofollow" className="underline">Live post</a></p>}
                    </div>
                  </details>
                  {b.refund_started_at ? <p className="mt-6">Refund sent. Waiting for Stripe.</p> : (
                    <div className="mt-6 grid gap-8 border-t border-line pt-6 lg:grid-cols-2">
                      <ActionForm action={settleForCreator} submit={b.stage === 'live' ? `Release ${usd(b.price)} to the creator` : 'Close and continue the booking'} hidden={{ dispute_id: d.id }} confirm={b.stage === 'live' ? 'Release the payment? This cannot be undone.' : 'Close the dispute and let the booking continue?'}>
                        <Field label="Note to both sides (optional)" name="note" maxLength={1000} />
                      </ActionForm>
                      {d.source === 'chargeback' ? <p className="text-sm text-muted">Do not refund this here. The bank already took the money back, and a refund would pay the brand twice. Answer the chargeback in Stripe. If you win it, release the payment.</p> : (
                        <ActionForm action={adminRefund} submit={`Refund ${usd(b.price + b.platform_fee)} to the brand`} variant="btn-ghost" hidden={{ booking_id: b.id }} confirm="Refund the brand in full?">
                          <Field label="Reason (kept in the history)" name="note" maxLength={1000} />
                        </ActionForm>
                      )}
                    </div>
                  )}
                </>
              ) : <p className="mt-5 border-t border-line pt-5 text-sm">{d.status === 'refunded' ? 'Refunded to the brand' : 'Settled for the creator'}{d.resolved_at && ` on ${formatDateTime(d.resolved_at)}`}. {d.resolution_note}</p>}
            </li>
          );
        })}
      </ul>
      <Pager page={page} total={count ?? 0} base="/admin/disputes" />
    </>
  );
}
