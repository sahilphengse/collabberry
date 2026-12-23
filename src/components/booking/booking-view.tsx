import {
  approveRelease, markLive, openDispute, requestRefund, reviewDeliverable, saveDiscountCode, submitDeliverable, submitReview,
} from '@/app/actions/bookings';
import { StageTag } from '@/components/ui/bits';
import { ActionForm } from '@/components/ui/action-form';
import { Field, Select, TextArea } from '@/components/ui/fields';
import { Upload } from '@/components/ui/upload';
import type { BookingDetail } from '@/lib/bookings';
import { BOARD_STAGES, formatDate, formatDateTime, label } from '@/lib/constants';
import { env } from '@/lib/env';
import { usd } from '@/lib/money';
import { autoReleaseAt, isSelfRefundable } from '@/lib/release';

type Side = 'brand' | 'creator';

export function BookingView({ booking: b, side }: { booking: BookingDetail; side: Side }) {
  const hidden = { booking_id: b.id };
  const brand = side === 'brand';
  const latest = (kind: string) => b.deliverables_list.filter((d) => d.kind === kind).sort((x, y) => y.version - x.version)[0];
  const script = latest('script');
  const draft = latest('draft');
  const dispute = b.disputes.find((d) => d.status === 'open');
  const waiting = script?.status === 'submitted' && b.stage === 'script' ? script : draft?.status === 'submitted' && b.stage === 'draft' ? draft : null;
  const paused = !!dispute || !!b.refund_started_at;
  const creatorTurn: 'script' | 'draft' | 'live' | null = paused ? null
    : b.stage === 'booked' || (b.stage === 'script' && script?.status === 'changes_requested') ? 'script'
      : (b.stage === 'script' && script?.status === 'approved') || (b.stage === 'draft' && draft?.status === 'changes_requested') ? 'draft'
        : b.stage === 'approved' ? 'live' : null;
  const link = b.links && `${env.siteUrl}/r/${b.links.code}`;
  const stageIndex = (BOARD_STAGES as readonly string[]).indexOf(b.stage);
  const canDispute = ['draft', 'approved', 'live'].includes(b.stage) && !paused && !b.release_started_at;

  const next = b.refunded_at ? 'This booking was refunded.'
    : b.refund_started_at ? 'A refund is on its way. Stripe usually confirms within minutes.'
      : dispute ? 'A dispute is open. The payment stays on hold until we settle it.'
        : b.released_at ? (brand ? 'Done. The creator has been paid.' : 'Done. The payment is in your Stripe account.')
          : b.stage === 'live' ? (b.release_approved_at || b.release_started_at ? 'The payment is being released to the creator.' : `The payment is released automatically on ${formatDateTime(autoReleaseAt(b.live_at!))}.`)
            : waiting ? (brand ? `Read the ${waiting.kind}, then approve it or ask for changes.` : `The brand is reviewing your ${waiting.kind}.`)
              : creatorTurn === 'live' ? (brand ? 'Approved. The creator will publish next.' : 'Approved. Publish the post with your tracked link, then add its address here.')
                : creatorTurn ? (brand ? `Waiting for the creator’s ${creatorTurn}.` : `Your turn: send the ${creatorTurn}.`) : '';

  return (
    <>
      <header>
        <p className="text-muted">{brand ? b.creators.display_name : b.brands.name}</p>
        <h1 className="display mt-2 text-5xl sm:text-6xl">{b.package_name}</h1>
        {stageIndex >= 0 ? (
          <ol className="mt-8 flex gap-1.5 overflow-x-auto pb-1" aria-label="Progress">
            {BOARD_STAGES.map((s, i) => (
              <li key={s} aria-current={i === stageIndex ? 'step' : undefined} className={`min-w-20 flex-1 border-t-2 pt-2 text-sm ${i <= stageIndex ? 'border-berry-bright text-cream' : 'border-line text-muted'}`}>{label(s)}</li>
            ))}
          </ol>
        ) : <div className="mt-6"><StageTag stage={b.stage} /></div>}
        <p className="mt-6 text-lg" role="status">{next}</p>
      </header>

      <div className="mt-12 grid items-start gap-10 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-8">
          {brand && waiting && !paused && (
            <section className="card p-7">
              <h2 className="display mb-5 text-3xl">Review the {waiting.kind}</h2>
              <Deliverable d={waiting} />
              <ActionForm action={reviewDeliverable} hidden={{ ...hidden, kind: waiting.kind }} className="mt-7 space-y-5">
                <TextArea label="What should change? (only needed for changes)" name="feedback" />
                <div className="flex flex-wrap gap-3">
                  <button className="btn-primary" name="decision" value="approve">Approve {waiting.kind}</button>
                  <button className="btn-ghost" name="decision" value="changes">Request changes</button>
                </div>
              </ActionForm>
            </section>
          )}

          {!brand && (creatorTurn === 'script' || creatorTurn === 'draft') && (
            <section className="card p-7">
              <h2 className="display mb-5 text-3xl">Send your {creatorTurn}</h2>
              {(creatorTurn === 'script' ? script : draft)?.feedback && (
                <p className="mb-5 border-l-2 border-berry-bright pl-4 leading-relaxed"><span className="text-muted">The brand asked: </span>{(creatorTurn === 'script' ? script : draft)!.feedback}</p>
              )}
              <ActionForm key={creatorTurn} action={submitDeliverable} submit={`Send ${creatorTurn}`} hidden={{ ...hidden, kind: creatorTurn }}>
                <TextArea label={creatorTurn === 'script' ? 'Script' : 'Note (optional)'} name="body" rows={creatorTurn === 'script' ? 10 : 3} />
                <Upload target={{ bookingId: b.id }} name="storage_path" label="File (optional)" accept="video/mp4,video/quicktime,video/webm,image/jpeg,image/png,image/webp,application/pdf,text/plain" hint="Video up to 500 MB. Images and PDFs up to 50 MB." />
                <Field label="Or a link (optional)" name="external_url" type="url" placeholder="https://" />
              </ActionForm>
            </section>
          )}

          {!brand && creatorTurn === 'live' && (
            <section className="card p-7">
              <h2 className="display mb-5 text-3xl">Is it live?</h2>
              <ActionForm action={markLive} submit="Mark as live" hidden={hidden}>
                <Field label="Link to the live post" name="url" type="url" placeholder="https://" required />
              </ActionForm>
            </section>
          )}

          {brand && b.stage === 'live' && !paused && !b.release_approved_at && !b.release_started_at && (
            <section className="card p-7">
              <h2 className="display text-3xl">Happy with the post?</h2>
              <p className="mb-6 mt-3 text-muted">You can release {usd(b.price)} to {b.creators.display_name} now instead of waiting.</p>
              <ActionForm action={approveRelease} submit="Approve and release payment" hidden={hidden} confirm={`Release ${usd(b.price)} to ${b.creators.display_name}? This cannot be undone.`} />
            </section>
          )}

          {brand && (b.stage === 'live' || b.stage === 'results') && (b.reviews ? (
            <section className="card p-7"><h2 className="display text-3xl">Your review</h2><p className="num mt-4">{b.reviews.rating} / 5</p>{b.reviews.body && <p className="mt-2">{b.reviews.body}</p>}</section>
          ) : (
            <section className="card p-7">
              <h2 className="display mb-5 text-3xl">Leave a review</h2>
              <ActionForm action={submitReview} submit="Post review" hidden={hidden}>
                <Select label="Rating" name="rating" defaultValue="" required options={[['', 'Choose'], ['5', '5, excellent'], ['4', '4, good'], ['3', '3, fine'], ['2', '2, poor'], ['1', '1, bad']]} />
                <TextArea label="Review (public)" name="body" />
              </ActionForm>
            </section>
          ))}

          <section className="card p-7">
            <h2 className="display text-3xl">Brief</h2>
            <p className="mt-4 whitespace-pre-line leading-relaxed">{b.brief || 'No brief was added.'}</p>
            {b.deliverables && <><h3 className="mt-6 text-sm text-muted">Package includes</h3><p className="mt-1 whitespace-pre-line">{b.deliverables}</p></>}
            {b.usage_rights && <><h3 className="mt-6 text-sm text-muted">Usage rights</h3><p className="mt-1">{b.usage_rights}</p></>}
          </section>

          {b.deliverables_list.some((d) => d !== waiting || !brand) && (
            <section className="card p-7">
              <h2 className="display mb-2 text-3xl">Scripts and drafts</h2>
              {b.deliverables_list.filter((d) => d !== waiting || !brand).map((d) => (
                <details key={d.id} className="border-b border-line py-2 last:border-0">
                  <summary className="flex min-h-11 items-center gap-3">{label(d.kind)} v{d.version}<span className="text-sm text-muted">{label(d.status)}, {formatDate(d.submitted_at)}</span></summary>
                  <div className="pb-4 pt-2"><Deliverable d={d} />{d.feedback && <p className="mt-4 border-l-2 border-line-strong pl-4 text-muted">{d.feedback}</p>}</div>
                </details>
              ))}
            </section>
          )}
        </div>

        <aside className="space-y-8">
          <section className="card p-7">
            <h2 className="display text-3xl">Payment</h2>
            <dl className="mt-5 space-y-3">
              <Row k="Package" v={usd(b.price)} />
              {brand && <><Row k="Platform fee (15%)" v={usd(b.platform_fee)} /><Row k="You paid" v={usd(b.price + b.platform_fee)} /></>}
              <Row k="Status" v={b.refunded_at ? 'Refunded' : b.released_at ? 'Released' : 'Held'} />
              {b.due_on && <Row k="Due" v={formatDate(b.due_on)} />}
            </dl>
          </section>

          <section className="card p-7">
            <h2 className="display text-3xl">Tracking</h2>
            {b.products && <p className="mt-4">{b.products.name}</p>}
            {link ? <p className="mt-3 break-all rounded-xl bg-ink px-4 py-3 font-mono text-sm select-all">{link}</p> : <p className="mt-3 text-muted">No product was linked.</p>}
            <p className="mt-3 text-sm text-muted">{brand ? 'The creator puts this link in the post. Sales that come through it count towards ROAS.' : 'Use this link in the post or your bio. It proves the sales are yours.'}</p>
            {brand ? (
              <ActionForm action={saveDiscountCode} submit="Save code" variant="btn-ghost" hidden={hidden} className="mt-6 space-y-4">
                <Field label="Discount code (optional)" name="code" defaultValue={b.discount_code ?? ''} hint="Create it in your store first. Orders that use it are matched too." />
              </ActionForm>
            ) : b.discount_code && <p className="mt-5">Discount code: <strong className="select-all">{b.discount_code}</strong></p>}
            {b.live_post_url && <a href={b.live_post_url} target="_blank" rel="noopener noreferrer nofollow" className="btn-quiet mt-3">Open the live post</a>}
          </section>

          {brand && isSelfRefundable(b) && !dispute && (
            <section className="card p-7">
              <h2 className="display text-3xl">Cancel</h2>
              <p className="mb-5 mt-3 text-sm text-muted">You get {usd(b.price + b.platform_fee)} back, fee included. This ends once a draft is delivered.</p>
              <ActionForm action={requestRefund} submit="Cancel and refund" variant="btn-ghost" hidden={hidden} confirm="Cancel this booking and refund it in full?">
                <Field label="Reason (optional)" name="reason" />
              </ActionForm>
            </section>
          )}
          {canDispute && (
            <details className="card p-7">
              <summary className="flex min-h-11 items-center">Something is wrong</summary>
              <ActionForm action={openDispute} submit="Open a dispute" variant="btn-ghost" hidden={hidden} className="mt-4 space-y-5">
                <TextArea label="What happened?" name="reason" required hint="The payment is put on hold and we contact both sides." />
              </ActionForm>
            </details>
          )}

          <section className="card p-7">
            <h2 className="display mb-4 text-3xl">History</h2>
            <ol className="space-y-4 text-sm">
              {b.booking_events.filter((e) => brand || e.kind !== 'refund_requested').map((e) => (
                <li key={e.id}><p>{e.note ?? label(e.stage)}{e.amount != null && brand && `, ${usd(e.amount)}`}</p><p className="text-muted">{formatDateTime(e.created_at)}</p></li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return <div className="flex justify-between gap-4"><dt className="text-muted">{k}</dt><dd className="num">{v}</dd></div>;
}

function Deliverable({ d }: { d: BookingDetail['deliverables_list'][number] }) {
  const video = d.storage_path && /\.(mp4|mov|webm)$/.test(d.storage_path);
  const image = d.storage_path && /\.(jpg|png|webp)$/.test(d.storage_path);
  return (
    <div className="space-y-4">
      {d.body && <p className="whitespace-pre-line leading-relaxed">{d.body}</p>}
      {d.fileUrl && video && <video controls preload="metadata" src={d.fileUrl} className="max-h-[70vh] w-full rounded-xl bg-black" />}
      {/* eslint-disable-next-line @next/next/no-img-element -- signed URL, expires in an hour */}
      {d.fileUrl && image && <img src={d.fileUrl} alt={`${label(d.kind)} version ${d.version}`} className="max-h-[70vh] rounded-xl" />}
      <div className="flex flex-wrap gap-x-6">
        {d.fileUrl && <a href={d.fileUrl} target="_blank" rel="noopener noreferrer" className="btn-quiet">Open the file</a>}
        {d.external_url && <a href={d.external_url} target="_blank" rel="noopener noreferrer nofollow" className="btn-quiet">Open the link</a>}
      </div>
    </div>
  );
}
