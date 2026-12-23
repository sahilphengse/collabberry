import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import type { Database } from '@/lib/database.types';
import { env } from '@/lib/env';

/** Acts as the signed-in user. RLS applies. */
export async function userClient() {
  const store = await cookies();
  return createServerClient<Database>(env.supabaseUrl, env.supabasePublishableKey, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (all) => {
        try {
          all.forEach(({ name, value, options }) => store.set(name, value, options));
        } catch {
          // Server Components cannot set cookies; the middleware refreshes the session instead.
        }
      },
    },
  });
}

const stateless = { auth: { persistSession: false, autoRefreshToken: false } };

/** Anonymous visitor. RLS applies. */
export const anonClient = () => createClient<Database>(env.supabaseUrl, env.supabasePublishableKey, stateless);

/** Bypasses RLS. Only call after the request has been authorised. */
export const serviceClient = () => createClient<Database>(env.supabaseUrl, env.supabaseSecretKey, stateless);
