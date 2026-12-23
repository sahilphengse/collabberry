import { requireAdmin } from '@/lib/auth';
import { csvLine } from '@/lib/orders';
import { serviceClient } from '@/lib/supabase/server';

export async function GET() {
  await requireAdmin();
  const lines = [csvLine(['email', 'role', 'source', 'created_at'])];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await serviceClient().from('waitlist').select('email, role, source, created_at').order('created_at').order('id').range(from, from + 999);
    if (error) throw error;
    lines.push(...data.map((w) => csvLine([w.email, w.role, w.source, w.created_at])));
    if (data.length < 1000) break;
  }
  return new Response(`${lines.join('\r\n')}\r\n`, {
    headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="collabberry-waitlist-${new Date().toISOString().slice(0, 10)}.csv"`, 'cache-control': 'no-store' },
  });
}
