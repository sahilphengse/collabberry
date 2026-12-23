'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { dbFail, done, fail, parseForm, uuid, type ActionState } from '@/lib/action';
import { requireBrand } from '@/lib/auth';
import { readOrdersCsv } from '@/lib/orders';
import { serviceClient } from '@/lib/supabase/server';

export async function connectShop(_: ActionState, form: FormData): Promise<ActionState> {
  const { brand } = await requireBrand();
  const { data, error: invalid } = parseForm(z.object({
    shop: z.string().trim().toLowerCase().transform((s) => s.replace(/^https?:\/\//, '').replace(/\/.*$/, '')).pipe(z.string().regex(/^[a-z0-9][a-z0-9-]*\.myshopify\.com$/, 'Enter your store address, like yourstore.myshopify.com.')),
  }), form);
  if (invalid) return invalid;
  const { error } = await serviceClient().from('brand_shops').insert({ shop_domain: data.shop, brand_id: brand.id });
  if (error) return error.code === '23505' ? fail('That store is already connected.') : dbFail(error);
  revalidatePath('/b/orders/import');
  return done('Store added. Orders appear once the CollabBerry app is installed on it.');
}

export async function importOrders(_: ActionState, form: FormData): Promise<ActionState> {
  const { brand } = await requireBrand();
  const { data, error: invalid } = parseForm(z.object({ channel: z.enum(['amazon', 'tiktok_shop', 'walmart', 'target', 'brand_site']), booking_id: uuid.or(z.literal('')) }), form);
  if (invalid) return invalid;
  const file = form.get('file');
  if (!(file instanceof File) || !file.size) return fail('Choose a CSV file.');
  if (file.size > 900_000) return fail('Files can be up to 900 KB. Split the export by month.');
  const { orders, errors } = readOrdersCsv(await file.text());
  if (orders.length > 2000) return fail('Upload up to 2,000 orders at a time.');

  const counts: Record<string, number> = {};
  const db = serviceClient();
  for (let i = 0; i < orders.length; i += 20) {
    const results = await Promise.all(orders.slice(i, i + 20).map((o) => db.rpc('ingest_order', {
      p_brand: brand.id, p_channel: data.channel, p_external_id: o.orderId, p_code: o.code!, p_discount: o.discount!, p_booking: (data.booking_id || null)!,
      p_amount: o.amount, p_currency: o.currency, p_quantity: o.quantity, p_status: o.status, p_ordered_at: o.orderedAt, p_updated_at: null as unknown as string,
    })));
    for (const r of results) {
      if (r.error) return dbFail(r.error);
      counts[r.data] = (counts[r.data] ?? 0) + 1;
    }
  }
  revalidatePath('/b/results');
  const parts = [
    counts.attributed && `${counts.attributed} matched to a booking`, counts.updated && `${counts.updated} updated`,
    counts.unmatched && `${counts.unmatched} had no booking code and were not stored`, counts.currency && `${counts.currency} were not in US dollars`,
  ].filter(Boolean);
  const problems = errors.length ? ` ${errors.slice(0, 5).join(' ')}${errors.length > 5 ? ` And ${errors.length - 5} more rows.` : ''}` : '';
  return parts.length ? done(`${parts.join(', ')}.${problems}`) : fail(problems.trim() || 'No orders found in that file.');
}
