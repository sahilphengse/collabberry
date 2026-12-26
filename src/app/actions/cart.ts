'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { dbFail, done, fail, optionalText, parseForm, uuid, type ActionState } from '@/lib/action';
import { getProfile, getUser, requireBrand } from '@/lib/auth';
import { loadCart } from '@/lib/cart';
import { isLive } from '@/lib/launch';
import { startStripeCheckout } from '@/lib/payments';
import { serviceClient, userClient } from '@/lib/supabase/server';

export async function addToCart(_: ActionState, form: FormData): Promise<ActionState> {
  const { data, error: invalid } = parseForm(z.object({ package_id: uuid, handle: z.string().regex(/^[a-z0-9_.]+$/) }), form);
  if (invalid) return invalid;
  if (!(await getUser())) redirect(`/login?next=/c/${data.handle}`);
  if ((await getProfile())?.role === 'creator') return fail('Only brand accounts can book.');
  const { brand } = await requireBrand();
  const { error } = await (await userClient()).from('cart_items').upsert({ brand_id: brand.id, package_id: data.package_id }, { onConflict: 'brand_id,package_id', ignoreDuplicates: true });
  if (error) return dbFail(error);
  redirect('/b/cart');
}

export async function updateCartItem(_: ActionState, form: FormData): Promise<ActionState> {
  const { data, error: invalid } = parseForm(z.object({ id: uuid, product_id: uuid.or(z.literal('')), brief: optionalText(4000) }), form);
  if (invalid) return invalid;
  const { brand } = await requireBrand();
  const { error } = await (await userClient()).from('cart_items').update({ product_id: data.product_id || null, brief: data.brief }).eq('id', data.id).eq('brand_id', brand.id);
  if (error) return dbFail(error);
  revalidatePath('/b/cart');
  return done('Saved.');
}

export async function removeCartItem(_: ActionState, form: FormData): Promise<ActionState> {
  const { data, error: invalid } = parseForm(z.object({ id: uuid }), form);
  if (invalid) return invalid;
  const { brand } = await requireBrand();
  const { error } = await (await userClient()).from('cart_items').delete().eq('id', data.id).eq('brand_id', brand.id);
  if (error) return dbFail(error);
  revalidatePath('/b/cart');
  return done();
}

export async function checkout(_: ActionState, form: FormData): Promise<ActionState> {
  if (!isLive) return fail('Booking is not open yet.');
  const { user, brand } = await requireBrand('/b/cart');
  const { data: seen, error: invalid } = parseForm(z.object({ total: z.coerce.number().int() }), form);
  if (invalid) return invalid;
  const cart = await loadCart(brand.id);
  if (!cart.items.length) return fail('Your cart is empty.');
  if (cart.items.some((i) => !i.available)) return fail('Remove the packages that are no longer available.');
  if (cart.items.some((i) => !i.productId)) return fail('Choose and save a product for every booking.');
  if (cart.total !== seen.total) {
    revalidatePath('/b/cart');
    return fail('A price changed since you opened the cart. Check the new total, then pay.');
  }
  const { data: withStore } = await serviceClient().from('product_destinations').select('product_id').eq('active', true).in('product_id', cart.items.map((i) => i.productId!));
  if (cart.items.some((i) => !withStore?.some((d) => d.product_id === i.productId))) return fail('Every product needs a store link so we can track its sales. Add one under Products.');
  let url: string;
  try {
    url = await startStripeCheckout(brand.id, user.id, user.email, cart.items.map((i) => ({ ...i, productId: i.productId! })));
  } catch (e) {
    console.error('Checkout failed:', e);
    return fail('We could not reach Stripe. You have not been charged. Please try again.');
  }
  redirect(url);
}
