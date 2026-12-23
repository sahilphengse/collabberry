import { notFound } from 'next/navigation';
import { AutoRefresh } from '@/components/ui/auto-refresh';
import { Empty } from '@/components/ui/bits';
import { requireBrand } from '@/lib/auth';
import { userClient } from '@/lib/supabase/server';

export const metadata = { title: 'Payment' };

/** Stripe sends people here. The webhook, not this page, decides whether the payment counts. */
export default async function CheckoutResult({ params }: { params: Promise<{ id: string }> }) {
  await requireBrand();
  const { data } = await (await userClient()).from('checkouts').select('status').eq('id', (await params).id).maybeSingle();
  if (!data) notFound();
  if (data.status === 'paid') return <Empty title="Booked and paid." href="/b" cta="See your orders">Your creators have been told. The money stays on hold until the content is live.</Empty>;
  if (data.status === 'expired') return <Empty title="That checkout expired." href="/b/cart" cta="Back to the cart">You were not charged.</Empty>;
  return <><AutoRefresh /><Empty title="Confirming your payment." href="/b" cta="See your orders">This usually takes a few seconds. You can leave this page; we will email you.</Empty></>;
}
