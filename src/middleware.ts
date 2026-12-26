import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { hasDatabase, isTeaser } from '@/lib/launch';

// Sign-in needs its callback, and escrow already held must still be released if the site goes back to teaser.
const TEASER_PATHS = !hasDatabase ? [] : ['/login', '/admin', '/auth', '/api/webhooks', '/api/jobs'];
// Answered here rather than by a rewrite, which Next proxies (and breaks) when the host name differs from its own.
const CLOSED = `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width"><title>Not found · CollabBerry</title>
<body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:24px;text-align:center;background:#0E0D0C;color:#F4EFE8;font:400 18px system-ui,sans-serif"><h1 style="margin:0;font:400 56px Georgia,serif">Nothing here.</h1><a href="/" style="color:#FF5A87;padding:12px">Go to the home page</a></body></html>`;
const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`);

export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;
  if (isTeaser) {
    if (path === '/') return NextResponse.next();
    if (!TEASER_PATHS.some((p) => under(path, p))) {
      return new NextResponse(CLOSED, { status: 404, headers: { 'content-type': 'text/html; charset=utf-8' } });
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

export const config = { matcher: ['/((?!_next/|icon.svg|icon-192.png|icon-512.png|apple-icon.png|site.webmanifest|robots.txt|favicon.ico|__forms.html).*)'] };
