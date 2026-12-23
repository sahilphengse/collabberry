import { NextResponse, type NextRequest } from 'next/server';
import { clientIp, privateHash } from '@/lib/request';
import { serviceClient } from '@/lib/supabase/server';
import { destinationUrl, deviceOf, isBot } from '@/lib/tracking';

/** Tracked short link. ?to=amazon picks a store; otherwise the product's preferred one. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const code = (await params).code.toLowerCase();
  const gone = () => new NextResponse('This link is no longer active.', { status: 404, headers: { 'content-type': 'text/plain' } });
  if (!/^[0-9a-z]{4,32}$/.test(code)) return gone();
  const db = serviceClient();
  const { data: link } = await db.from('links').select('id, platform, products(product_destinations(channel, url, priority, active))').eq('code', code).eq('active', true).maybeSingle();
  const stores = (link?.products.product_destinations ?? []).filter((d) => d.active).sort((a, b) => a.priority - b.priority || a.channel.localeCompare(b.channel));
  const store = stores.find((d) => d.channel === request.nextUrl.searchParams.get('to')) ?? stores[0];
  if (!link || !store) return gone();

  const ua = request.headers.get('user-agent') ?? '';
  if (!isBot(ua)) {
    let geo: { country?: { code?: string }; subdivision?: { code?: string }; city?: string } = {};
    try {
      geo = JSON.parse(Buffer.from(request.headers.get('x-nf-geo') ?? '', 'base64').toString() || '{}');
    } catch { /* location is optional */ }
    const { error } = await db.from('clicks').insert({
      link_id: link.id, platform: link.platform, routed_channel: store.channel, device: deviceOf(ua),
      country: geo.country?.code, region: geo.subdivision?.code, city: geo.city,
      visitor_hash: privateHash('visitor', new Date().toISOString().slice(0, 10), clientIp(request.headers), ua), // changes daily, cannot be reversed
    });
    if (error) console.error('Click was not recorded:', error.message); // the shopper still gets to the store
  }
  return NextResponse.redirect(destinationUrl(store.url, code), { status: 302, headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' } });
}
