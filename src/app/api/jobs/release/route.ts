import { timingSafeEqual } from 'node:crypto';
import { env } from '@/lib/env';
import { runMoneyJob } from '@/lib/payments';

/** Called hourly by netlify/functions/release-escrow.mts. Looks like a 404 to anyone without the secret. */
export async function POST(request: Request) {
  const given = Buffer.from(request.headers.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${env.cronSecret}`);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return new Response('Not found', { status: 404 });
  return Response.json(await runMoneyJob());
}
