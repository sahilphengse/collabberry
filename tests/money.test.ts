import { describe, expect, it } from 'vitest';
import { cartTotals, formatRoas, formatUsd, platformFeeCents, roas, toCents } from '@/lib/money';

describe('platform fee', () => {
  it.each([[50000, 7500], [33333, 5000], [500, 75], [1, 0], [3, 0], [4, 1], [10, 2], [0, 0], [10_000_000, 1_500_000]])('15%% of %i cents is %i', (price, fee) => {
    expect(platformFeeCents(price)).toBe(fee);
  });
  it('refuses fractions and negatives', () => {
    expect(() => platformFeeCents(10.5)).toThrow(RangeError);
    expect(() => platformFeeCents(-1)).toThrow(RangeError);
  });
  it('sums per-booking fees, so refunds always match the charge', () => {
    const t = cartTotals([10, 10, 10]);
    expect(t).toEqual({ subtotal: 30, fee: 6, total: 36 }); // 15% of 30 would round to 5
    expect([10, 10, 10].reduce((n, p) => n + p + platformFeeCents(p), 0)).toBe(t.total);
  });
  it('converts dollars without float drift', () => {
    expect([19.99, 1.005 * 1000, '333.33', 0.1 + 0.2].map(toCents)).toEqual([1999, 100500, 33333, 30]);
  });
});

describe('ROAS', () => {
  it('divides sales by price plus fee', () => {
    expect(roas(46000, 10000, 1500)).toBe(4);
    expect(roas(46000, 10000, 0)).toBe(4.6);
  });
  it('is zero without sales and empty without spend', () => {
    expect(roas(0, 10000, 1500)).toBe(0);
    expect(roas(100, 0, 0)).toBeNull();
  });
  it('formats', () => {
    expect([formatRoas(4), formatRoas(0), formatRoas(null), formatUsd(50000), formatUsd(38333)]).toEqual(['4.0x', '0.0x', 'New', '$500', '$383.33']);
  });
});
