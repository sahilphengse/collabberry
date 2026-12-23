import 'server-only';
import { cartTotals, toCents } from './money';
import { serviceClient } from './supabase/server';

/** Call only with a brand id the signed-in user belongs to. Prices always come from the live package. */
export async function loadCart(brandId: string) {
  const { data, error } = await serviceClient().from('cart_items')
    .select('id, brief, product_id, creator_packages(*, creators(id, display_name, handle, approval_status))')
    .eq('brand_id', brandId).order('created_at');
  if (error) throw error;
  const items = data.map((row) => {
    const p = row.creator_packages;
    return {
      id: row.id, brief: row.brief, productId: row.product_id, packageId: p.id, packageName: p.name, deliverables: p.deliverables,
      usageRights: p.usage_rights, deliveryDays: p.delivery_days, price: p.price,
      creatorId: p.creators.id, creatorName: p.creators.display_name, handle: p.creators.handle,
      available: p.active && p.creators.approval_status === 'approved',
    };
  });
  return { items, ...cartTotals(items.map((i) => toCents(i.price))) };
}
