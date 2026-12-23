import { Empty, PageHead } from '@/components/ui/bits';
import { Pager, pageOf, rangeOf } from '@/components/pager';
import { requireAdmin } from '@/lib/auth';
import { formatDateTime, label } from '@/lib/constants';
import { serviceClient } from '@/lib/supabase/server';

export const metadata = { title: 'Waitlist' };

export default async function Waitlist({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await requireAdmin();
  const page = pageOf((await searchParams).page);
  const { data, count, error } = await serviceClient().from('waitlist').select('*', { count: 'exact' }).order('created_at', { ascending: false }).range(...rangeOf(page));
  if (error) throw error;
  return (
    <>
      {/* a plain link: this is a file download, not a page */}
      <PageHead title="Waitlist" action={!!count && <a href="/admin/waitlist.csv" className="btn-ghost">Export CSV</a>}>{`${count} ${count === 1 ? 'person' : 'people'}`}</PageHead>
      {data.length ? (
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Waitlist">
          <table>
            <thead><tr><th>Email</th><th>Role</th><th>Source</th><th>Joined</th></tr></thead>
            <tbody>{data.map((w) => <tr key={w.id}><td>{w.email}</td><td>{label(w.role)}</td><td>{w.source}</td><td>{formatDateTime(w.created_at)}</td></tr>)}</tbody>
          </table>
        </div>
      ) : <Empty title="Nobody yet.">Signups from the home page appear here.</Empty>}
      <Pager page={page} total={count ?? 0} base="/admin" />
    </>
  );
}
