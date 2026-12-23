import { handleStripeEvent } from '@/lib/payments';
import { verifyStripeEvent } from '@/lib/stripe';

export async function POST(request: Request) {
  const signature = request.headers.get('stripe-signature');
  const event = signature ? verifyStripeEvent(await request.text(), signature) : null;
  if (!event) return new Response('Invalid signature', { status: 400 });
  try {
    await handleStripeEvent(event);
  } catch (e) {
    console.error(`Stripe event ${event.id} (${event.type}) failed:`, e);
    return new Response('Failed, please retry', { status: 500 }); // Stripe retries for three days
  }
  return Response.json({ received: true });
}
