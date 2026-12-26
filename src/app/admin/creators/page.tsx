import Link from 'next/link';
import { reviewCreator, setCreatorFlag } from '@/app/actions/admin';
import { ActionForm } from '@/components/ui/action-form';
import { Empty, PageHead } from '@/components/ui/bits';
import { Pager, pageOf, rangeOf } from '@/components/pager';
import { requireAdmin } from '@/lib/auth';
import { compact, formatDate, label } from '@/lib/constants';
import { formatNumber } from '@/lib/founding';
import { usd } from '@/lib/money';
import { serviceClient } from '@/lib/supabase/server';

export const metadata = { title: 'Creators' };

const STATUSES = ['pending', 'approved', 'rejected'] as const;

export default async function AdminCreators({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  await requireAdmin();
  const q = await searchParams;
  const status = STATUSES.find((s) => s === q.status) ?? 'pending';
  const page = pageOf(q.page);
  const { data, count, error } = await serviceClient().from('creators')
    .select('*, creator_accounts(platform, handle), creator_packages(name, price, active), inviter:invited_by(handle, number)', { count: 'exact' })
    .eq('approval_status', status).order('created_at', { ascending: status === 'pending' }).range(...rangeOf(page));
  if (error) throw error;
  return (
    <>
      <PageHead title="Creators" />
      <nav aria-label="Status" className="mb-8 flex flex-wrap gap-2">{STATUSES.map((s) => <Link key={s} href={`/admin/creators?status=${s}`} aria-current={s === status ? 'true' : undefined} className={`chip ${s === status ? 'chip-on' : ''}`}>{label(s)}</Link>)}</nav>
      {!data.length && <Empty title={status === 'pending' ? 'The queue is clear.' : 'No one here.'}>New creators wait here until you approve them.</Empty>}
      <ul className="space-y-5">
        {data.map((c) => {
          const audience = c.audience as { female_pct?: number };
          return (
            <li key={c.id} className="card p-7">
              <div className="flex flex-wrap items-baseline justify-between gap-4"><h2 className="display text-3xl">{c.display_name}{c.is_sample && ' (sample)'}</h2><span className="text-sm text-muted">{formatNumber(c.number)} · Joined {formatDate(c.created_at)}{c.inviter && ` · Invited by @${c.inviter.handle}`}</span></div>
              <p className="mt-2 text-sm text-muted">@{c.handle} · {c.categories.map(label).join(', ')} · {c.city}</p>
              {c.bio && <p className="mt-4 max-w-2xl">{c.bio}</p>}
              <p className="mt-4 text-sm">{c.creator_accounts.map((a) => `${label(a.platform)} @${a.handle}`).join(' · ')}</p>
              <p className="mt-1 text-sm">Says: {compact(c.followers)} followers, {compact(c.avg_views ?? 0)} average views{audience.female_pct != null && `, ${audience.female_pct}% women`}. {c.verified ? 'Numbers verified.' : 'Numbers not verified.'}</p>
              <p className="mt-1 text-sm">{c.creator_packages.length ? c.creator_packages.map((p) => `${p.name} ${usd(p.price)}${p.active ? '' : ' (hidden)'}`).join(' · ') : 'No packages yet'}</p>
              <p className="mt-1 text-sm">Payouts {c.payouts_enabled ? 'ready' : 'not set up'}. Tax form: {c.tax_form_status !== 'missing' ? label(c.tax_form_status) : c.tax_form_submitted_at ? 'says it was sent, check your inbox' : 'missing'}.</p>
              <div className="mt-6 flex flex-wrap gap-3">
                {status !== 'approved' && <ActionForm action={reviewCreator} submit="Approve" hidden={{ id: c.id, decision: 'approved' }} className="" />}
                {status !== 'rejected' && <ActionForm action={reviewCreator} submit={status === 'approved' ? 'Remove from menu' : 'Reject'} variant="btn-ghost" hidden={{ id: c.id, decision: 'rejected' }} className="" confirm={`${status === 'approved' ? 'Remove' : 'Reject'} ${c.display_name}? They will get an email.`} />}
                <ActionForm action={setCreatorFlag} submit={c.verified ? 'Unverify numbers' : 'Verify numbers'} variant="btn-ghost" hidden={{ id: c.id, set: c.verified ? 'unverified' : 'verified' }} className="" />
                {c.tax_form_status === 'missing' && <ActionForm action={setCreatorFlag} submit="W-9 received" variant="btn-ghost" hidden={{ id: c.id, set: 'w9_received' }} className="" />}
              </div>
            </li>
          );
        })}
      </ul>
      <Pager page={page} total={count ?? 0} base={`/admin/creators?status=${status}`} />
    </>
  );
}
