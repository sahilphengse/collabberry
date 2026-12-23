import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { homeFor, safeNext } from '@/lib/auth';
import { env } from '@/lib/env';
import { userClient } from '@/lib/supabase/server';

/** Handles Google and magic links (?code=), and email templates that use a token hash (?token_hash=&type=). */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  const supabase = await userClient();
  const code = q.get('code');
  const tokenHash = q.get('token_hash');
  const { data, error } = code
    ? await supabase.auth.exchangeCodeForSession(code)
    : tokenHash
      ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type: (q.get('type') ?? 'email') as EmailOtpType })
      : { data: { user: null }, error: true };
  if (error || !data.user) return NextResponse.redirect(`${env.siteUrl}/login?error=link`);

  const { data: profile } = await supabase.from('profiles').select('role').eq('id', data.user.id).maybeSingle();
  const next = safeNext(q.get('next'));
  return NextResponse.redirect(`${env.siteUrl}${profile ? next ?? homeFor(profile.role) : `/onboarding${next ? `?next=${encodeURIComponent(next)}` : ''}`}`);
}
