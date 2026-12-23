import { describe, expect, it } from 'vitest';
import { earnings } from '@/lib/earnings';
import { autoReleaseAt, isReleaseDue, isSelfRefundable } from '@/lib/release';

const live = { stage: 'live', live_at: '2027-01-01T00:00:00Z', released_at: null, refund_started_at: null, release_approved_at: null };
const at = (s: string) => new Date(s);

describe('release rules', () => {
  it('waits exactly 72 hours', () => {
    expect(autoReleaseAt(live.live_at)).toEqual(at('2027-01-04T00:00:00Z'));
    expect(isReleaseDue(live, false, at('2027-01-03T23:59:59Z'))).toBe(false);
    expect(isReleaseDue(live, false, at('2027-01-04T00:00:00Z'))).toBe(true);
  });
  it('releases at once when the brand approves', () => {
    expect(isReleaseDue({ ...live, release_approved_at: '2027-01-01T01:00:00Z' }, false, at('2027-01-01T01:00:00Z'))).toBe(true);
  });
  it('never releases with an open dispute, a refund, twice, or before live', () => {
    const late = at('2027-02-01T00:00:00Z');
    expect(isReleaseDue(live, true, late)).toBe(false);
    expect(isReleaseDue({ ...live, release_approved_at: live.live_at }, true, late)).toBe(false);
    expect(isReleaseDue({ ...live, refund_started_at: live.live_at }, false, late)).toBe(false);
    expect(isReleaseDue({ ...live, released_at: live.live_at }, false, late)).toBe(false);
    for (const stage of ['booked', 'script', 'draft', 'approved', 'results', 'refunded']) expect(isReleaseDue({ ...live, stage }, false, late)).toBe(false);
  });
  it('lets a brand cancel only before the draft', () => {
    const can = (stage: string) => isSelfRefundable({ stage, refund_started_at: null });
    expect(['booked', 'script', 'draft', 'approved', 'live', 'results'].map(can)).toEqual([true, true, false, false, false, false]);
    expect(isSelfRefundable({ stage: 'booked', refund_started_at: live.live_at })).toBe(false);
  });
});

it('earnings put every dollar in one place', () => {
  const b = { price: 100, released_at: null, refund_started_at: null, refunded_at: null, stage: 'booked' };
  const done = { ...b, released_at: 'x', stage: 'results' };
  expect(earnings([b, done, { ...done, price: 50 }, { ...b, refunded_at: 'x', stage: 'refunded' }], [{ net_amount: 100, status: 'paid' }, { net_amount: 50, status: 'failed' }]))
    .toEqual({ held: 10000, released: 5000, paid: 10000 });
});
