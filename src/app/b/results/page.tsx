import Link from 'next/link';
import { Empty, PageHead, Stat } from '@/components/ui/bits';
import { requireBrand } from '@/lib/auth';
import { label } from '@/lib/constants';
import { formatRoas, formatUsd } from '@/lib/money';
import { summarise } from '@/lib/results';
import { serviceClient } from '@/lib/supabase/server';

export const metadata = { title: 'Results' };

async function allOrders(brandId: string) {
  const rows: { booking_id: string | null; amount: number; status: string; channel: string }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await serviceClient().from('orders').select('booking_id, amount, status, channel').eq('brand_id', brandId).order('id').range(from, from + 999);
    if (error) throw error;
    rows.push(...data);
    if (data.length < 1000) return rows;
  }
}

function Bar({ value, max }: { value: number; max: number }) {
  return <span aria-hidden className="block h-2 w-full min-w-24 rounded-r bg-raised"><span className="block h-full rounded-r bg-berry-bright" style={{ width: `${max ? (value / max) * 100 : 0}%` }} /></span>;
}

export default async function Results() {
  const { brand } = await requireBrand('/b/results');
  const [{ data: bookings, error }, orders] = await Promise.all([
    serviceClient().from('bookings').select('id, stage, price, platform_fee, creator_id, creators(display_name), links(clicks(count))').eq('brand_id', brand.id).limit(1000),
    allOrders(brand.id),
  ]);
  if (error) throw error;
  const r = summarise(bookings.map((b) => ({ ...b, creatorName: b.creators.display_name, clicks: b.links?.clicks[0]?.count ?? 0 })), orders);
  const importLink = <Link href="/b/orders/import" className="btn-ghost">Add orders</Link>;
  if (!r.creators.length) return <><PageHead title="Results" action={importLink} /><Empty title="No live posts yet." href="/b" cta="See your orders">Spend, sales and ROAS appear here once your first post is live.</Empty></>;
  const topCreator = Math.max(...r.creators.map((c) => c.roas ?? 0));
  const topChannel = Math.max(0, ...r.channels.map((c) => c.roas ?? 0));
  return (
    <>
      <PageHead title="Results" action={importLink}>Posts that are live or finished. Sales are confirmed orders matched to a booking.</PageHead>
      <div className="grid gap-5 sm:grid-cols-3">
        <Stat name="ROAS" value={formatRoas(r.roas)} note="Sales for each dollar spent" />
        <Stat name="Attributed sales" value={formatUsd(r.sales)} note={`${r.orders} ${r.orders === 1 ? 'order' : 'orders'}`} />
        <Stat name="Spend" value={formatUsd(r.spend)} note="Packages plus the 15% fee" />
      </div>
      <section className="mt-14" aria-labelledby="by-creator">
        <h2 id="by-creator" className="display mb-5 text-4xl">By creator</h2>
        <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="by-creator">
          <table>
            <thead><tr><th>Creator</th><th className="w-1/4"><span className="sr-only">ROAS bar</span></th><th className="text-right!">ROAS</th><th className="text-right!">Sales</th><th className="text-right!">Spend</th><th className="text-right!">Orders</th><th className="text-right!">Clicks</th></tr></thead>
            <tbody>{r.creators.map((c) => (
              <tr key={c.id}><td>{c.name}</td><td className="align-middle!"><Bar value={c.roas ?? 0} max={topCreator} /></td><td className="num text-right">{formatRoas(c.roas)}</td><td className="num text-right">{formatUsd(c.sales)}</td><td className="num text-right">{formatUsd(c.spend)}</td><td className="num text-right">{c.orders}</td><td className="num text-right">{c.clicks}</td></tr>
            ))}</tbody>
          </table>
        </div>
      </section>
      <section className="mt-14" aria-labelledby="by-channel">
        <h2 id="by-channel" className="display mb-2 text-4xl">By store</h2>
        <p className="mb-5 max-w-xl text-sm text-muted">One post can sell in several stores, so each store is measured against your total spend. Together they add up to your ROAS.</p>
        {r.channels.length ? (
          <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="by-channel">
            <table>
              <thead><tr><th>Store</th><th className="w-1/3"><span className="sr-only">ROAS bar</span></th><th className="text-right!">ROAS</th><th className="text-right!">Sales</th><th className="text-right!">Orders</th></tr></thead>
              <tbody>{r.channels.map((c) => (
                <tr key={c.channel}><td>{label(c.channel)}</td><td className="align-middle!"><Bar value={c.roas ?? 0} max={topChannel} /></td><td className="num text-right">{formatRoas(c.roas)}</td><td className="num text-right">{formatUsd(c.sales)}</td><td className="num text-right">{c.orders}</td></tr>
              ))}</tbody>
            </table>
          </div>
        ) : <Empty title="No matched orders yet." href="/b/orders/import" cta="Add orders">Connect Shopify or upload an order report.</Empty>}
      </section>
    </>
  );
}
