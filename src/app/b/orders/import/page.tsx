import { connectShop, importOrders } from '@/app/actions/orders';
import { ActionForm } from '@/components/ui/action-form';
import { PageHead } from '@/components/ui/bits';
import { Field, Select } from '@/components/ui/fields';
import { requireBrand } from '@/lib/auth';
import { serviceClient } from '@/lib/supabase/server';

export const metadata = { title: 'Add orders' };

export default async function ImportOrders() {
  const { brand } = await requireBrand('/b/orders/import');
  const db = serviceClient();
  const [{ data: shops }, { data: bookings }] = await Promise.all([
    db.from('brand_shops').select('shop_domain').eq('brand_id', brand.id),
    db.from('bookings').select('id, package_name, creators(display_name), links(code)').eq('brand_id', brand.id).in('stage', ['live', 'results']).order('booked_at', { ascending: false }),
  ]);
  return (
    <>
      <PageHead title="Add orders">We only keep orders that match one of your bookings, and never your customers’ details.</PageHead>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <section className="card p-7">
          <h2 className="display text-3xl">Upload a report</h2>
          <p className="mb-6 mt-3 text-muted">For Amazon, TikTok Shop, Walmart, Target or your own site. The CSV needs order_id, amount, ordered_at and status. Add a code or discount_code column to match orders to bookings, or choose one booking for the whole file.</p>
          <ActionForm action={importOrders} submit="Upload orders">
            <Select label="Store" name="channel" options={[['amazon', 'Amazon'], ['tiktok_shop', 'TikTok Shop'], ['walmart', 'Walmart'], ['target', 'Target'], ['brand_site', 'Brand site']]} />
            <Select label="Orders without a code belong to" name="booking_id" options={[['', 'No booking, skip them'], ...(bookings ?? []).map((b) => [b.id, `${b.creators.display_name}, ${b.package_name} (${b.links?.code ?? 'no code'})`] as const)]} />
            <Field label="CSV file" name="file" type="file" accept=".csv,text/csv" required hint="Uploading the same order again updates it." />
          </ActionForm>
        </section>
        <section className="card p-7">
          <h2 className="display text-3xl">Shopify</h2>
          <p className="mb-6 mt-3 text-muted">Orders arrive by themselves once your store is connected.</p>
          {!!shops?.length && <ul className="mb-6 space-y-2">{shops.map((s) => <li key={s.shop_domain}>{s.shop_domain}</li>)}</ul>}
          <ActionForm action={connectShop} submit="Add store" variant="btn-ghost" resetOnSuccess>
            <Field label="Store address" name="shop" required placeholder="yourstore.myshopify.com" />
          </ActionForm>
        </section>
      </div>
    </>
  );
}
