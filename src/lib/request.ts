import 'server-only';
import { createHmac } from 'node:crypto';
import { headers } from 'next/headers';
import { env } from './env';
import { serviceClient } from './supabase/server';

/** Netlify sets x-nf-client-connection-ip itself, so a visitor cannot spoof it. x-forwarded-for is the local fallback. */
export function clientIp(h: Headers): string {
  return h.get('x-nf-client-connection-ip') || h.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

/** Keyed hash: raw IP addresses are never stored. */
export const privateHash = (...parts: string[]) => createHmac('sha256', env.hashSalt).update(parts.join('|')).digest('hex').slice(0, 32);

/** False once this visitor has used up `limit` tries of `action` in the current window. */
export async function withinRateLimit(action: string, limit: number, windowSeconds = 60): Promise<boolean> {
  const ip = clientIp(await headers());
  const { data, error } = await serviceClient().rpc('hit_rate_limit', {
    p_key: privateHash('rate', action, ip), p_limit: limit, p_window_seconds: windowSeconds,
  });
  if (error) throw new Error(`Rate limiter failed: ${error.message}`);
  return data;
}
