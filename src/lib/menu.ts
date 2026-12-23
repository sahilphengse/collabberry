import 'server-only';
import { cache } from 'react';
import type { Platform } from './constants';
import { env, isLocalDatabase } from './env';
import { serviceClient } from './supabase/server';

export const PAGE_SIZE = 24;
export type MenuFilters = { q?: string; category?: string; platform?: Platform; max?: number; sort?: 'roas' | 'price' | 'rating'; page?: number };

/** The public Menu. ROAS has to add up every brand's bookings, so it runs server-side and returns only public columns. */
export async function searchMenu(f: MenuFilters, limit = PAGE_SIZE) {
  const { data, error } = await serviceClient().rpc('search_creators', {
    p_query: f.q || undefined, p_category: f.category, p_platform: f.platform, p_max_price: f.max, p_sort: f.sort ?? 'roas',
    p_include_samples: isLocalDatabase(), p_limit: limit, p_offset: ((f.page ?? 1) - 1) * limit,
  });
  if (error) throw error;
  return { creators: data, total: Number(data[0]?.total ?? 0) };
}
export type MenuCreator = Awaited<ReturnType<typeof searchMenu>>['creators'][number];

export const loadPublicCreator = cache(async (handle: string) => {
  const db = serviceClient();
  const { data: c } = await db.from('creators')
    .select('id, handle, display_name, bio, niche, categories, city, country, verified, avatar_path, followers, avg_views, audience, rating, review_count, avg_delivery_days, is_sample')
    .eq('handle', handle.toLowerCase()).eq('approval_status', 'approved').maybeSingle();
  if (!c || (c.is_sample && !isLocalDatabase())) return null;
  const [packages, accounts, proof, reviews] = await Promise.all([
    db.from('creator_packages').select('*').eq('creator_id', c.id).eq('active', true).order('sort_order').order('price'),
    db.from('creator_accounts').select('platform, handle').eq('creator_id', c.id),
    db.from('creator_category_roas').select('*').eq('creator_id', c.id),
    db.from('reviews').select('booking_id, rating, body, created_at, bookings(package_name)').eq('creator_id', c.id).order('created_at', { ascending: false }).limit(20),
  ]);
  return { ...c, packages: packages.data ?? [], accounts: accounts.data ?? [], proof: proof.data ?? [], reviews: reviews.data ?? [] };
});

export const avatarUrl = (path: string | null) => (path ? `${env.supabaseUrl}/storage/v1/object/public/avatars/${path}` : null);
