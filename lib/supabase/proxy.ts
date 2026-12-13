import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return response;
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, cacheHeaders) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(cacheHeaders ?? {}).forEach(([name, value]) => response.headers.set(name, value));
      },
    },
  });
  const { data: claimData } = await supabase.auth.getClaims();
  if (claimData?.claims?.sub) {
    const { data: access } = await supabase.rpc('get_my_access_status');
    if (access?.is_banned && request.nextUrl.pathname !== '/suspended') {
    const blocked = NextResponse.redirect(new URL('/suspended', request.url));
    response.cookies.getAll().forEach(cookie => blocked.cookies.set(cookie));
      return blocked;
    }
  }
  return response;
}
