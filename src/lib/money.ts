export const PLATFORM_FEE_PERCENT = 15;

/** Dollars from the database to integer cents. All arithmetic happens in cents. */
export const toCents = (amount: number | string) => Math.round(Number(amount) * 100);
export const fromCents = (cents: number) => cents / 100;

/** 15% of the package price, rounded half up to the cent. */
export function platformFeeCents(priceCents: number): number {
  if (!Number.isInteger(priceCents) || priceCents < 0) throw new RangeError('Price must be a whole number of cents');
  return Math.floor((priceCents * PLATFORM_FEE_PERCENT + 50) / 100);
}

/** Each booking carries its own fee, so per-booking refunds always add up to what was charged. */
export function cartTotals(pricesCents: number[]) {
  const subtotal = pricesCents.reduce((a, b) => a + b, 0);
  const fee = pricesCents.reduce((a, p) => a + platformFeeCents(p), 0);
  return { subtotal, fee, total: subtotal + fee };
}

/** Attributed confirmed sales / (price + fee). Null when nothing was spent. */
export function roas(salesCents: number, priceCents: number, feeCents: number): number | null {
  const spend = priceCents + feeCents;
  return spend > 0 ? Math.round((salesCents / spend) * 100) / 100 : null;
}

export const formatRoas = (value: number | null | undefined) => (value == null ? 'New' : `${value.toFixed(1)}x`);

export function formatUsd(cents: number): string {
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(cents / 100);
}
export const usd = (amount: number | string | null | undefined) => formatUsd(toCents(amount ?? 0));
