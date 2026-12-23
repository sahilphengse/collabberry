import { saveDestination } from '@/app/actions/catalogue';
import { AddProduct, CHANNEL_OPTIONS } from '@/components/add-product';
import { ActionForm } from '@/components/ui/action-form';
import { PageHead } from '@/components/ui/bits';
import { Field, Select } from '@/components/ui/fields';
import { requireBrand } from '@/lib/auth';
import { label } from '@/lib/constants';
import { serviceClient } from '@/lib/supabase/server';

export const metadata = { title: 'Products' };

export default async function Products() {
  const { brand } = await requireBrand('/b/products');
  const { data, error } = await serviceClient().from('products').select('id, name, category, product_destinations(id, channel, url, priority)').eq('brand_id', brand.id).order('created_at', { ascending: false });
  if (error) throw error;
  return (
    <>
      <PageHead title="Products">Tracked links send shoppers to these store pages.</PageHead>
      <section className="card mb-10 p-7"><h2 className="display mb-6 text-3xl">Add a product</h2><AddProduct /></section>
      <ul className="space-y-5">
        {data.map((p) => (
          <li key={p.id} className="card p-7">
            <h2 className="display text-3xl">{p.name}</h2>
            {p.category && <p className="mt-1 text-sm text-muted">{label(p.category)}</p>}
            <ul className="mt-5 space-y-2 text-sm">
              {p.product_destinations.map((d) => <li key={d.id} className="grid gap-x-4 sm:grid-cols-[8rem_1fr]"><span>{label(d.channel)}</span><span className="break-all text-muted">{d.url}</span></li>)}
            </ul>
            <details className="mt-4">
              <summary className="inline-flex min-h-11 items-center text-sm">Add or replace a store link</summary>
              <ActionForm action={saveDestination} submit="Save link" variant="btn-ghost" hidden={{ product_id: p.id }} resetOnSuccess className="mt-3 grid items-end gap-4 sm:grid-cols-[1fr_2fr_auto]">
                <Select label="Store" name="channel" options={CHANNEL_OPTIONS} />
                <Field label="Link" name="url" type="url" required placeholder="https://" />
              </ActionForm>
            </details>
          </li>
        ))}
      </ul>
    </>
  );
}
