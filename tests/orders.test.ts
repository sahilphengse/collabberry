import { describe, expect, it } from 'vitest';
import { csvLine, parseCsv, readOrdersCsv, shopifyCode, shopifyStatus } from '@/lib/orders';
import { summarise } from '@/lib/results';
import { destinationUrl, deviceOf, isBot } from '@/lib/tracking';

describe('CSV', () => {
  it('handles quotes, commas, line breaks, BOM and CRLF', () => {
    expect(parseCsv('\uFEFFa,b\r\n"x, ""y""","1\n2"\r\n\r\n')).toEqual([['a', 'b'], ['x, "y"', '1\n2']]);
  });
  it('reads marketplace headers and adds up items of one order', () => {
    const { orders, errors } = readOrdersCsv('Amazon Order ID,Item Price,Purchase Date,Order Status,Quantity\nA1,"$1,200.10",2027-01-02,Shipped,1\nA1,0.20,2027-01-02,Shipped,2\nA2,5,2027-01-02,Cancelled,1');
    expect(errors).toEqual([]);
    expect(orders).toMatchObject([{ orderId: 'A1', amount: 1200.3, quantity: 3, status: 'confirmed' }, { orderId: 'A2', status: 'cancelled' }]);
  });
  it('reports bad rows by number and keeps the good ones', () => {
    const { orders, errors } = readOrdersCsv('order_id,amount,ordered_at,status\n1,abc,2027-01-01,paid\n2,,2027-01-01,paid\n3,5,someday,paid\n4,5,2027-01-01,odd\n5,-1,2027-01-01,paid\n6,5,2027-01-01,paid');
    expect(orders.map((o) => o.orderId)).toEqual(['6']);
    expect(errors.map((e) => e.slice(0, 5))).toEqual(['Row 2', 'Row 3', 'Row 4', 'Row 5', 'Row 6']);
  });
  it('does not count unpaid or cancelled words as sales', () => {
    const status = (s: string) => readOrdersCsv(`order_id,amount,ordered_at,status\n1,5,2027-01-01,${s}`).orders[0]?.status;
    expect(['Unpaid', 'Pending', 'Refunded', 'Delivered', 'Shipped', 'Canceled'].map(status)).toEqual(['pending', 'pending', 'returned', 'delivered', 'confirmed', 'cancelled']);
  });
  it('names missing columns', () => expect(readOrdersCsv('order_id,foo\n1,2').errors).toEqual(['Missing columns: amount, ordered_at, status.']));
  it('exports are safe to open in a spreadsheet', () => expect(csvLine(['=cmd()', 'a"b', null, 3])).toBe(`"'=cmd()","a""b","","3"`));
});

describe('Shopify', () => {
  it('finds the code', () => {
    expect(shopifyCode({ landing_site: '/p/x?utm=1&cb=abc123', note_attributes: null })).toBe('abc123');
    expect(shopifyCode({ landing_site: '/p?cb=abc', note_attributes: [{ name: 'cb', value: 'zzz' }] })).toBe('zzz');
    expect(shopifyCode({ landing_site: null, note_attributes: [] })).toBeNull();
    expect(shopifyCode({ landing_site: 'http://[bad', note_attributes: null })).toBeNull();
  });
  it('only counts paid orders as confirmed', () => {
    const s = (financial_status: string, cancelled_at: string | null = null) => shopifyStatus({ financial_status, cancelled_at });
    expect([s('paid'), s('partially_refunded'), s('pending'), s('authorized'), s('refunded'), s('voided'), s('paid', 'x')]).toEqual(['confirmed', 'confirmed', 'pending', 'pending', 'returned', 'cancelled', 'cancelled']);
  });
});

describe('results', () => {
  const b = (id: string, stage: string, creator_id: string) => ({ id, stage, price: 100, platform_fee: 15, creator_id, creatorName: creator_id, clicks: 2 });
  const o = (booking_id: string, amount: number, channel: string, status = 'confirmed') => ({ booking_id, amount, channel, status });
  const r = summarise([b('1', 'results', 'ann'), b('2', 'live', 'bob'), b('3', 'draft', 'bob')], [o('1', 460, 'shopify'), o('2', 115, 'amazon'), o('2', 115, 'amazon', 'pending'), o('1', 999, 'amazon', 'returned'), o('3', 999, 'amazon')]);
  it('counts live bookings and confirmed orders only', () => expect(r).toMatchObject({ spend: 23000, sales: 57500, roas: 2.5, orders: 2 }));
  it('splits by creator', () => expect(r.creators.map((c) => [c.name, c.roas])).toEqual([['ann', 4], ['bob', 1]]));
  it('splits by store, adding up to the total', () => expect(r.channels.map((c) => [c.channel, c.roas])).toEqual([['shopify', 2], ['amazon', 0.5]]));
});

describe('tracking', () => {
  it('keeps the store link intact', () => {
    expect(destinationUrl('https://s.test/p?variant=1#top', 'abc')).toBe('https://s.test/p?variant=1&cb=abc&utm_source=collabberry&utm_medium=creator&utm_campaign=abc#top');
    expect(destinationUrl('https://s.test/p?utm_source=own', 'abc')).toBe('https://s.test/p?utm_source=own&cb=abc');
    expect(() => destinationUrl('javascript:alert(1)', 'abc')).toThrow();
  });
  it('ignores bots and names devices', () => {
    expect([isBot('facebookexternalhit/1.1'), isBot(''), isBot('Mozilla/5.0 (iPhone) Mobile Safari')]).toEqual([true, true, false]);
    expect([deviceOf('iPhone Mobile'), deviceOf('iPad'), deviceOf('Macintosh')]).toEqual(['mobile', 'tablet', 'desktop']);
  });
});
