import { toCents } from './money';

type Booking = { price: number; released_at: string | null; refund_started_at: string | null; refunded_at: string | null; stage: string };
type Payout = { net_amount: number | null; status: string };

/** Held: with us. Released: in the creator's Stripe balance. Paid: sent to their bank. Each dollar is in one place. */
export function earnings(bookings: Booking[], payouts: Payout[]) {
  const sum = (list: Booking[]) => list.reduce((n, b) => n + toCents(b.price), 0);
  const transferred = sum(bookings.filter((b) => b.released_at));
  const paid = payouts.filter((p) => p.status === 'paid').reduce((n, p) => n + toCents(p.net_amount ?? 0), 0);
  return {
    held: sum(bookings.filter((b) => !b.released_at && !b.refund_started_at && !b.refunded_at && b.stage !== 'cancelled')),
    released: Math.max(0, transferred - paid),
    paid,
  };
}
