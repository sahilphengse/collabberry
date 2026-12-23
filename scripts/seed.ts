// Local development only: 16 obviously fake creators, plus paid-and-delivered sample bookings so the Menu has ROAS to rank.
import { platformFeeCents } from '../src/lib/money';
import type { Platform } from '../src/lib/constants';
import { admin, isLocal, must, url } from './local-env';

if (!isLocal) throw new Error(`Refusing to seed sample data into ${url}. This script only runs against a local database.`);
const db = admin();

// name, city, categories, platforms, followers, avg views, starting price, sales per dollar spent (0 = no history)
const CREATORS: [string, string, string[], Platform[], number, number, number, number][] = [
  ['Sadie', 'Austin', ['beauty', 'wellness'], ['tiktok', 'instagram'], 84_000, 31_000, 450, 6.2],
  ['Milo', 'Chicago', ['food'], ['tiktok', 'youtube'], 212_000, 58_000, 900, 4.8],
  ['Priya', 'San Jose', ['tech'], ['youtube'], 143_000, 72_000, 1800, 3.1],
  ['Jonah', 'Denver', ['fitness', 'wellness'], ['instagram'], 38_000, 12_500, 300, 7.4],
  ['Wren', 'Portland', ['home'], ['instagram', 'tiktok'], 67_000, 19_000, 520, 5.1],
  ['Theo', 'Atlanta', ['fashion'], ['tiktok'], 410_000, 96_000, 2200, 1.9],
  ['Lucia', 'Miami', ['beauty', 'fashion'], ['instagram', 'tiktok'], 129_000, 44_000, 1100, 4.2],
  ['Hank', 'Nashville', ['pets'], ['tiktok', 'instagram'], 95_000, 40_000, 380, 5.9],
  ['Amara', 'Brooklyn', ['parenting', 'home'], ['instagram'], 52_000, 16_000, 420, 3.7],
  ['Felix', 'Seattle', ['tech', 'home'], ['youtube', 'tiktok'], 76_000, 28_000, 850, 0],
  ['Nora', 'Boston', ['wellness'], ['podcast', 'instagram'], 29_000, 9_000, 600, 2.6],
  ['Dev', 'Houston', ['food', 'travel'], ['youtube'], 188_000, 61_000, 1500, 2.3],
  ['Ivy', 'Phoenix', ['beauty'], ['tiktok'], 18_000, 14_000, 150, 8.1],
  ['Cole', 'Salt Lake City', ['travel', 'fitness'], ['instagram', 'youtube'], 231_000, 53_000, 1950, 1.4],
  ['Mei', 'Los Angeles', ['fashion', 'beauty'], ['tiktok', 'instagram'], 320_000, 110_000, 2600, 3.3],
  ['Otis', 'Detroit', ['pets', 'home'], ['tiktok'], 11_000, 8_500, 120, 0],
];

await must(db.from('brands').delete().eq('name', 'Sample Brand').select());
await must(db.from('creators').delete().eq('is_sample', true).select());

const [brand] = await must(db.from('brands').insert({ name: 'Sample Brand', category: 'beauty' }).select());
let order = 0;

for (const [name, city, categories, platforms, followers, avgViews, base, returnOnSpend] of CREATORS) {
  const [creator] = await must(db.from('creators').insert({
    is_sample: true, approval_status: 'approved', display_name: `Sample ${name}`, handle: `sample_${name.toLowerCase()}`,
    bio: `Sample profile for local development. ${name} is not a real person.`,
    niche: categories[0], categories, city, followers, avg_views: avgViews,
    engagement_rate: Math.round((avgViews / followers) * 1000) / 100, verified: returnOnSpend > 5,
    audience: { age: { '18-24': 34, '25-34': 41, '35-44': 17, '45+': 8 }, female_pct: categories.includes('tech') ? 38 : 71 },
  }).select());

  const packages = await must(db.from('creator_packages').insert([
    { creator_id: creator!.id, name: '1 short video', platform: platforms[0], price: base, delivery_days: 7, deliverables: 'One 30 to 45 second video, posted to my feed. One round of changes.', usage_rights: 'Paid ads rights for 30 days', sort_order: 0 },
    { creator_id: creator!.id, name: '3 video series', platform: platforms.at(-1), price: Math.round(base * 2.6), delivery_days: 14, deliverables: 'Three videos over two weeks with one hook tested three ways.', usage_rights: 'Paid ads rights for 60 days', sort_order: 1 },
  ]).select());
  await must(db.from('creator_accounts').insert(platforms.map((platform) => ({ creator_id: creator!.id, platform, handle: `sample_${name.toLowerCase()}` }))).select());
  if (!returnOnSpend) continue;

  const [product] = await must(db.from('products').insert({ brand_id: brand!.id, name: `Sample product for ${name}`, category: categories[0] }).select());
  for (const [i, pack] of packages.entries()) {
    const priceCents = Math.round(pack.price * 100);
    const fee = platformFeeCents(priceCents) / 100;
    const [booking] = await must(db.from('bookings').insert({
      brand_id: brand!.id, creator_id: creator!.id, package_id: pack.id, product_id: product!.id, package_name: pack.name,
      price: pack.price, platform_fee: fee, stage: 'results',
      booked_at: new Date(Date.now() - (60 - i * 20) * 86_400_000).toISOString(), live_at: new Date(Date.now() - (53 - i * 20) * 86_400_000).toISOString(),
      released_at: new Date(Date.now() - (50 - i * 20) * 86_400_000).toISOString(),
    }).select());
    await must(db.from('orders').insert({
      brand_id: brand!.id, creator_id: creator!.id, booking_id: booking!.id, product_id: product!.id, status: 'confirmed',
      channel: (['amazon', 'shopify', 'tiktok_shop'] as const)[order++ % 3]!, external_order_id: `sample-${order}`,
      amount: Math.round((pack.price + fee) * returnOnSpend * 100) / 100,
    }).select());
    await must(db.from('reviews').insert({ booking_id: booking!.id, creator_id: creator!.id, brand_id: brand!.id, rating: Math.min(5, 3 + Math.round(returnOnSpend / 3)), body: 'Sample review for local development.' }).select());
  }
}
console.log(`Seeded ${CREATORS.length} sample creators into ${url}`);
