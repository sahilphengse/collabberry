import Link from 'next/link';
import { CreatorStatus } from '@/components/creator-status';
import { Empty, PageHead, StageTag } from '@/components/ui/bits';
import { requireCreator } from '@/lib/auth';
import { formatDate } from '@/lib/constants';
import { usd } from '@/lib/money';
import { serviceClient } from '@/lib/supabase/server';

export const metadata = { title: 'Bookings' };

export default async function Bookings() {
  const { creator } = await requireCreator();
  const db = serviceClient();
  const [{ data, error }, { count }] = await Promise.all([
    db.from('bookings').select('id, stage, package_name, price, due_on, refund_started_at, brands(name), deliverables_list:deliverables(kind, status, version), disputes(status)').eq('creator_id', creator.id).order('booked_at', { ascending: false }).limit(500),
    db.from('creator_packages').select('id', { count: 'exact', head: true }).eq('creator_id', creator.id).eq('active', true),
  ]);
  if (error) throw error;
  const todo = (b: (typeof data)[number]) => {
    if (b.refund_started_at || b.disputes.some((d) => d.status === 'open')) return b.stage === 'refunded' ? null : b.refund_started_at ? 'Being cancelled' : 'In dispute';
    if (b.stage === 'booked') return 'Send your script';
    if (b.stage === 'approved') return 'Publish and mark live';
    if (b.stage !== 'script' && b.stage !== 'draft') return null;
    const last = b.deliverables_list.filter((d) => d.kind === b.stage).sort((x, y) => y.version - x.version)[0];
    return last?.status === 'changes_requested' ? `Update your ${b.stage}` : last?.status === 'approved' ? 'Send your draft' : 'With the brand';
  };
  return (
    <>
      <PageHead title="Bookings" />
      <CreatorStatus creator={creator} hasPackages={!!count} />
      {data.length === 0 ? <Empty title="No bookings yet." href="/cr/packages" cta="Edit packages">When a brand books you, it appears here with the brief.</Empty> : (
        <ul className="border-t border-line">
          {data.map((b) => (
            <li key={b.id} className="border-b border-line transition-colors hover:bg-surface">
              <Link href={`/cr/bookings/${b.id}`} className="grid gap-x-6 gap-y-2 px-2 py-5 sm:grid-cols-[1fr_9rem_11rem_6rem] sm:items-center sm:px-4">
                <span><span className="display block text-2xl">{b.package_name}</span><span className="text-sm text-muted">{b.brands.name}{b.due_on && `, due ${formatDate(b.due_on)}`}</span></span>
                <StageTag stage={b.stage} />
                <span className={`text-sm ${todo(b) === 'With the brand' ? 'text-muted' : 'text-berry-bright'}`}>{todo(b)}</span>
                <span className="num sm:text-right">{usd(b.price)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
