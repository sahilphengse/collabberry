import { createClient } from '@supabase/supabase-js';
import type { Database } from '../src/lib/database.types';

try { process.loadEnvFile('.env.local'); } catch { /* fall back to the shell environment */ }

export const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
export const isLocal = /^http:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(url);

export function admin() {
  if (!url || !process.env.SUPABASE_SECRET_KEY) throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY first.');
  return createClient<Database>(url, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

export async function must<T>(query: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<NonNullable<T>> {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data as NonNullable<T>;
}
