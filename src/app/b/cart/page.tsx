import Link from 'next/link';
import { checkout, removeCartItem, updateCartItem } from '@/app/actions/cart';
import { AddProduct } from '@/components/add-product';
import { ActionForm } from '@/components/ui/action-form';
import { Empty, PageHead } from '@/components/ui/bits';
import { Select, TextArea } from '@/components/ui/fields';
import { requireBrand } from '@/lib/auth';
import { loadCart } from '@/lib/cart';
import { formatUsd, usd } from '@/lib/money';
import { serviceClient } from '@/lib/supabase/server';

export const metadata = { title: 'Cart' };

export default async function Cart() {
  const { brand } = await requireBrand('/b/cart');
  const [cart, { data: products }] = await Promise.all([
    loadCart(brand.id),
    serviceClient().from('products').select('id, name').eq('brand_id', brand.id).eq('active', true).order('created_at'),
  ]);
  if (!cart.items.length) return <><PageHead title="Cart" /><Empty title="Nothing here yet." href="/creators" cta="Open the menu">Add a package and it will wait for you here.</Empty></>;
  const ready = cart.items.every((i) => i.productId && i.available);
  return (
    <>
      <PageHead title="Cart" />
      <div className="grid items-start gap-10 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-5">
          {!products?.length && (
            <section className="card p-7">
              <h2 className="display text-3xl">What are you promoting?</h2>
              <p className="mb-6 mt-3 text-muted">Add the product first. Its store link is how we track the sales.</p>
              <AddProduct />
            </section>
          )}
          {cart.items.map((i) => (
            <section key={i.id} className="card p-7" aria-label={`${i.packageName} by ${i.creatorName}`}>
              <div className="flex items-baseline justify-between gap-4"><h2 className="display text-3xl">{i.packageName}</h2><span className="num text-xl">{usd(i.price)}</span></div>
              <p className="mt-2 text-muted">by <Link className="underline underline-offset-4 hover:text-cream" href={`/c/${i.handle}`}>{i.creatorName}</Link>, delivered in {i.deliveryDays} days</p>
              {!i.available && <p className="mt-3 text-berry-bright">No longer available. Remove it to check out.</p>}
              {!!products?.length && i.available && (
                <ActionForm action={updateCartItem} submit="Save" variant="btn-ghost" hidden={{ id: i.id }} className="mt-6 space-y-5">
                  <Select label="Product" name="product_id" defaultValue={i.productId ?? ''} options={[['', 'Choose a product'], ...products.map((p) => [p.id, p.name] as const)]} />
                  <TextArea label="Brief" name="brief" defaultValue={i.brief ?? ''} maxLength={4000} hint="What to show, what to say, what to avoid." />
                </ActionForm>
              )}
              <ActionForm action={removeCartItem} submit="Remove" variant="btn-quiet" hidden={{ id: i.id }} className="mt-2" />
            </section>
          ))}
        </div>
        <section className="card p-7 lg:sticky lg:top-8" aria-labelledby="total">
          <h2 id="total" className="display text-3xl">Total</h2>
          <dl className="mt-6 space-y-3">
            <div className="flex justify-between"><dt>Packages</dt><dd className="num">{formatUsd(cart.subtotal)}</dd></div>
            <div className="flex justify-between"><dt>Platform fee (15%)</dt><dd className="num">{formatUsd(cart.fee)}</dd></div>
            <div className="flex justify-between border-t border-line pt-4 text-lg"><dt>You pay</dt><dd className="num text-2xl">{formatUsd(cart.total)}</dd></div>
          </dl>
          <p className="my-6 text-sm text-muted">We hold your payment until the content is live. Cancel before the draft for a full refund.</p>
          {ready ? <ActionForm action={checkout} submit="Pay with Stripe" hidden={{ total: String(cart.total) }} className="space-y-3" /> : <p className="text-sm">Choose and save a product for each booking to continue.</p>}
        </section>
      </div>
    </>
  );
}
