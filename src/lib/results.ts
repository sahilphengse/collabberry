import { roas, toCents } from './money';

type Booking = { id: string; stage: string; price: number; platform_fee: number; creator_id: string; creatorName: string; clicks: number };
type Order = { booking_id: string | null; amount: number; status: string; channel: string };

/** Spend counts every booking that has gone live; sales count confirmed and delivered orders on those bookings. */
export function summarise(bookings: Booking[], orders: Order[]) {
  const live = bookings.filter((b) => b.stage === 'live' || b.stage === 'results');
  const ids = new Map(live.map((b) => [b.id, b]));
  const counted = orders.filter((o) => (o.status === 'confirmed' || o.status === 'delivered') && o.booking_id && ids.has(o.booking_id));
  const price = live.reduce((n, b) => n + toCents(b.price), 0);
  const fee = live.reduce((n, b) => n + toCents(b.platform_fee), 0);
  const spend = price + fee;
  const sales = counted.reduce((n, o) => n + toCents(o.amount), 0);

  const creators = [...Map.groupBy(live, (b) => b.creator_id).entries()].map(([id, own]) => {
    const p = own.reduce((n, b) => n + toCents(b.price), 0);
    const f = own.reduce((n, b) => n + toCents(b.platform_fee), 0);
    const mine = counted.filter((o) => ids.get(o.booking_id!)!.creator_id === id);
    const s = mine.reduce((n, o) => n + toCents(o.amount), 0);
    return { id, name: own[0]!.creatorName, bookings: own.length, clicks: own.reduce((n, b) => n + b.clicks, 0), orders: mine.length, spend: p + f, sales: s, roas: roas(s, p, f) };
  }).sort((a, b) => (b.roas ?? 0) - (a.roas ?? 0));

  // A booking's cost is not split by store, so each store is measured against the whole spend. The rows add up to the total ROAS.
  const channels = [...Map.groupBy(counted, (o) => o.channel).entries()].map(([channel, own]) => {
    const s = own.reduce((n, o) => n + toCents(o.amount), 0);
    return { channel, orders: own.length, sales: s, roas: roas(s, price, fee) };
  }).sort((a, b) => b.sales - a.sales);

  return { spend, sales, roas: roas(sales, price, fee), orders: counted.length, creators, channels };
}
