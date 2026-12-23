import { z } from 'zod';
import type { Database } from './database.types';

export type OrderStatus = Database['public']['Enums']['order_status'];

// ---------- Shopify ----------
export const shopifyOrder = z.object({
  id: z.number().or(z.string()).transform(String),
  currency: z.string(),
  current_subtotal_price: z.string().optional(), // products after discounts and refunds; no tax or shipping
  subtotal_price: z.string().optional(),
  financial_status: z.string().nullish(),
  cancelled_at: z.string().nullish(),
  created_at: z.string(),
  updated_at: z.string(),
  landing_site: z.string().nullish(),
  note_attributes: z.array(z.object({ name: z.string(), value: z.string().nullish() })).nullish(),
  discount_codes: z.array(z.object({ code: z.string() })).nullish(),
  line_items: z.array(z.object({ quantity: z.number() })).nullish(),
});
export type ShopifyOrder = z.infer<typeof shopifyOrder>;

export function shopifyStatus(o: Pick<ShopifyOrder, 'cancelled_at' | 'financial_status'>): OrderStatus {
  if (o.cancelled_at || o.financial_status === 'voided') return 'cancelled';
  if (o.financial_status === 'refunded') return 'returned';
  return o.financial_status === 'paid' || o.financial_status === 'partially_refunded' ? 'confirmed' : 'pending';
}

/** The tracked link adds ?cb=CODE to the store URL. Shopify reports it back as landing_site. */
export function shopifyCode(o: Pick<ShopifyOrder, 'landing_site' | 'note_attributes'>): string | null {
  const attribute = o.note_attributes?.find((a) => a.name === 'cb')?.value;
  if (attribute) return attribute;
  if (!o.landing_site) return null;
  try {
    return new URL(o.landing_site, 'https://store.invalid').searchParams.get('cb');
  } catch {
    return null;
  }
}

// ---------- CSV ----------
/** RFC 4180: quoted fields, doubled quotes, commas and line breaks inside quotes, BOM, CRLF. */
export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}

const COLUMNS: Record<string, string[]> = {
  order_id: ['order_id', 'amazon_order_id', 'order_number', 'purchase_order_id', 'id'],
  amount: ['amount', 'order_amount', 'item_price', 'sku_subtotal_after_discount', 'item_total', 'total'],
  ordered_at: ['ordered_at', 'order_date', 'purchase_date', 'created_time', 'date'],
  status: ['status', 'order_status'],
  quantity: ['quantity', 'quantity_purchased', 'qty'],
  currency: ['currency', 'currency_code'],
  code: ['code', 'tracking_code', 'link_code'],
  discount_code: ['discount_code', 'promotion_id', 'promotion_ids', 'coupon'],
};
const STATUS: [RegExp, OrderStatus][] = [
  [/cancel|void/, 'cancelled'], [/return|refund/, 'returned'], [/deliver|complete/, 'delivered'],
  [/pending|unpaid|hold/, 'pending'], [/ship|paid|confirm|acknowledg|process|transit|awaiting/, 'confirmed'],
];

export type CsvOrder = {
  line: number; orderId: string; amount: number; orderedAt: string; status: OrderStatus; quantity: number; currency: string; code: string | null; discount: string | null;
};

/** Reads an Amazon, TikTok Shop or Walmart export, or our own template. Several rows with one order id are items of one order. */
export function readOrdersCsv(input: string): { orders: CsvOrder[]; errors: string[] } {
  const [header, ...rows] = parseCsv(input);
  if (!header) return { orders: [], errors: ['The file is empty.'] };
  const names = header.map((h) => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''));
  const column = (key: string) => COLUMNS[key]!.map((n) => names.indexOf(n)).find((i) => i >= 0) ?? -1;
  const at = Object.fromEntries(Object.keys(COLUMNS).map((k) => [k, column(k)])) as Record<keyof typeof COLUMNS, number>;
  const missing = ['order_id', 'amount', 'ordered_at', 'status'].filter((k) => at[k]! < 0);
  if (missing.length) return { orders: [], errors: [`Missing columns: ${missing.join(', ')}.`] };

  const orders = new Map<string, CsvOrder>();
  const errors: string[] = [];
  rows.forEach((cells, i) => {
    const line = i + 2;
    const get = (k: string) => (at[k]! >= 0 ? cells[at[k]!]?.trim() ?? '' : '');
    const orderId = get('order_id');
    const rawAmount = get('amount').replace(/[$,\s]/g, '');
    const amount = Number(rawAmount);
    const date = new Date(get('ordered_at'));
    const quantity = get('quantity') ? Number(get('quantity')) : 1;
    const status = STATUS.find(([re]) => re.test(get('status').toLowerCase()))?.[1];
    if (!orderId || orderId.length > 100) errors.push(`Row ${line}: no order id.`);
    else if (!rawAmount || !Number.isFinite(amount) || amount < 0 || amount > 1e9) errors.push(`Row ${line}: "${get('amount')}" is not an amount.`);
    else if (Number.isNaN(date.getTime())) errors.push(`Row ${line}: "${get('ordered_at')}" is not a date.`);
    else if (!status) errors.push(`Row ${line}: unknown status "${get('status')}".`);
    else if (!Number.isInteger(quantity) || quantity < 1) errors.push(`Row ${line}: "${get('quantity')}" is not a quantity.`);
    else {
      const known = orders.get(orderId);
      if (known && known.status === status) {
        known.amount = Math.round((known.amount + amount) * 100) / 100;
        known.quantity += quantity;
      } else if (known) errors.push(`Row ${line}: order ${orderId} has items with different statuses. Upload it with one status.`);
      else orders.set(orderId, { line, orderId, amount, orderedAt: date.toISOString(), status, quantity, currency: get('currency') || 'USD', code: get('code') || null, discount: get('discount_code') || null });
    }
  });
  return { orders: [...orders.values()], errors };
}

/** Quotes every cell and defuses values a spreadsheet would run as a formula. */
export const csvLine = (cells: (string | number | null)[]) =>
  cells.map((c) => `"${String(c ?? '').replace(/^([=+\-@\t\r])/, "'$1").replaceAll('"', '""')}"`).join(',');
