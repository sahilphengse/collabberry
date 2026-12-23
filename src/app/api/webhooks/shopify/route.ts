import { createHmac, timingSafeEqual } from 'node:crypto';
import { env } from '@/lib/env';
import { shopifyCode, shopifyOrder, shopifyStatus } from '@/lib/orders';
import { serviceClient } from '@/lib/supabase/server';

/** Topics: orders/create, orders/updated. Everything a shopper would recognise is dropped here and never stored. */
export async function POST(request: Request) {
  const body = await request.text();
  const given = Buffer.from(request.headers.get('x-shopify-hmac-sha256') ?? '', 'base64');
  const expected = createHmac('sha256', env.shopifyWebhookSecret).update(body, 'utf8').digest();
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return new Response('Invalid signature', { status: 401 });

  if (!request.headers.get('x-shopify-topic')?.startsWith('orders/')) return Response.json({ result: 'ignored' });
  const db = serviceClient();
  const { data: shop } = await db.from('brand_shops').select('brand_id').eq('shop_domain', (request.headers.get('x-shopify-shop-domain') ?? '').toLowerCase()).maybeSingle();
  if (!shop) return Response.json({ result: 'unknown_shop' });

  let json: unknown;
  try { json = JSON.parse(body); } catch { return new Response('Invalid JSON', { status: 400 }); }
  const parsed = shopifyOrder.safeParse(json);
  if (!parsed.success) return new Response('Unexpected order format', { status: 422 });
  const o = parsed.data;
  const { data, error } = await db.rpc('ingest_order', {
    p_brand: shop.brand_id, p_channel: 'shopify', p_external_id: o.id, p_code: shopifyCode(o)!, p_discount: (o.discount_codes?.[0]?.code ?? null)!,
    p_booking: null as unknown as string, p_amount: Number(o.current_subtotal_price ?? o.subtotal_price ?? 0), p_currency: o.currency,
    p_quantity: Math.max(1, o.line_items?.reduce((n, l) => n + l.quantity, 0) ?? 1), p_status: shopifyStatus(o), p_ordered_at: o.created_at, p_updated_at: o.updated_at,
  });
  if (error) {
    console.error('Shopify order failed:', error.message);
    return new Response('Failed, please retry', { status: 500 });
  }
  return Response.json({ result: data });
}
