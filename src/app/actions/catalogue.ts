'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { dbFail, done, fail, optionalText, parseForm, text, uuid, type ActionState } from '@/lib/action';
import { requireBrand, requireCreator } from '@/lib/auth';
import { CATEGORIES, CHANNELS, PLATFORMS } from '@/lib/constants';
import { userClient } from '@/lib/supabase/server';

const price = z.coerce.number('Enter a price.').min(5, 'The lowest price is $5.').max(100_000, 'The highest price is $100,000.').multipleOf(0.01, 'Use whole cents.');

const packageSchema = z.object({
  id: uuid.optional(),
  name: text('Name', 80),
  platform: z.enum(PLATFORMS),
  deliverables: text('What you deliver', 1000),
  usage_rights: optionalText(200),
  price,
  delivery_days: z.coerce.number('Enter a number of days.').int().min(1, 'Allow at least one day.').max(90, 'Keep it under 90 days.'),
});

export async function savePackage(_: ActionState, form: FormData): Promise<ActionState> {
  const { creator } = await requireCreator();
  const { data, error: invalid } = parseForm(packageSchema, form);
  if (invalid) return invalid;
  const { id, ...row } = data;
  const db = await userClient();
  const { error } = id
    ? await db.from('creator_packages').update(row).eq('id', id).eq('creator_id', creator.id)
    : await db.from('creator_packages').insert({ ...row, creator_id: creator.id });
  if (error) return dbFail(error);
  revalidatePath('/cr/packages');
  return done(id ? 'Saved.' : 'Package added.');
}

export async function setPackageActive(_: ActionState, form: FormData): Promise<ActionState> {
  const { creator } = await requireCreator();
  const { data, error: invalid } = parseForm(z.object({ id: uuid, active: z.enum(['true', 'false']) }), form);
  if (invalid) return invalid;
  const { error } = await (await userClient()).from('creator_packages').update({ active: data.active === 'true' }).eq('id', data.id).eq('creator_id', creator.id);
  if (error) return dbFail(error);
  revalidatePath('/cr/packages');
  return done();
}

const productSchema = z.object({
  name: text('Product name', 160),
  category: z.enum(CATEGORIES),
  channel: z.enum(CHANNELS),
  url: z.string().trim().max(2000).regex(/^https:\/\/[^\s]+\.[^\s]+$/i, 'Enter the product page link starting with https://'),
});

export async function addProduct(_: ActionState, form: FormData): Promise<ActionState> {
  const { brand } = await requireBrand();
  const { data, error: invalid } = parseForm(productSchema, form);
  if (invalid) return invalid;
  const db = await userClient();
  const { data: product, error } = await db.from('products').insert({ brand_id: brand.id, name: data.name, category: data.category }).select('id').single();
  if (error) return dbFail(error);
  const { error: linkError } = await db.from('product_destinations').insert({ product_id: product.id, channel: data.channel, url: data.url });
  if (linkError) {
    await db.from('products').delete().eq('id', product.id);
    return dbFail(linkError);
  }
  revalidatePath('/b', 'layout');
  return done('Product added.');
}

const destinationSchema = z.object({ product_id: uuid, channel: productSchema.shape.channel, url: productSchema.shape.url });

/** Adds a store for a product, or replaces the link for a store it already has. */
export async function saveDestination(_: ActionState, form: FormData): Promise<ActionState> {
  await requireBrand();
  const { data, error: invalid } = parseForm(destinationSchema, form);
  if (invalid) return invalid;
  const { error } = await (await userClient()).from('product_destinations').upsert(data, { onConflict: 'product_id,channel' });
  if (error) return error.code === '42501' ? fail('That product is not yours.') : dbFail(error);
  revalidatePath('/b/products');
  return done('Store link saved.');
}
