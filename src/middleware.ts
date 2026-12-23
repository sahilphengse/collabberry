import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { isTeaser } from '@/lib/launch';

// Sign-in needs its callback, and escrow already held must still be released if the site goes back to teaser.
const TEASER_PATHS = ['/login', '/admin', '/auth', '/api/webhooks', '/api/jobs'];
const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (isTeaser) {
    if (path === '/') return NextResponse.next();
    if (!TEASER_PATHS.some((p) => under(path, p))) {
      return NextResponse.rewrite(new URL('/_closed', request.url), { status: 404 });
    }
  }
  if (path.startsWith('/api/') || path.startsWith('/r/')) return NextResponse.next();

  let response = NextResponse.next({ request });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (all) => {
        all.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        all.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  await supabase.auth.getUser(); // refreshes an expiring session
  return response;
}

export const config = { matcher: ['/((?!_next/|icon.svg|robots.txt|favicon.ico).*)'] };
