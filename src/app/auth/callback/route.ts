import type { EmailOtpType } from '@supabase/supabase-js';
import { NextResponse, type NextRequest } from 'next/server';
import { afterSignIn } from '@/lib/auth';
import { env } from '@/lib/env';
import { userClient } from '@/lib/supabase/server';

/** Handles the link in our email (?token_hash=&type=), which works in any browser, and Google (?code=). */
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

  return NextResponse.redirect(`${env.siteUrl}${await afterSignIn(data.user.id, q.get('next'))}`);
}
