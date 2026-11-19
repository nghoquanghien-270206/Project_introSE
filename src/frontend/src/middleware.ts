import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://dummy.supabase.co";
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "dummy-anon-key";
  const isSupabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );

  let user: any = null;
  let isSupabaseAdmin = false;

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options?: any }>) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  // Refresh token on edge if configured
  if (isSupabaseConfigured) {
    try {
      const { data } = await supabase.auth.getUser();
      user = data.user;
      if (user) {
        if (user.app_metadata?.is_admin || user.user_metadata?.is_admin) {
          isSupabaseAdmin = true;
        } else {
          const { data: prof } = await supabase
            .from("profiles")
            .select("is_admin")
            .eq("id", user.id)
            .single();
          if (prof?.is_admin) {
            isSupabaseAdmin = true;
          }
        }
      }
    } catch {
      // Offline fallback
    }
  }

  // Cookie and session simulation check
  const authUserCookie = request.cookies.get("tb_auth_user")?.value;
  const isAdminCookie = request.cookies.get("tb_is_admin")?.value;
  const simUserCookie = request.cookies.get("tb_simulated_user")?.value;

  let isSimulatedUser = false;
  let isSimulatedAdmin = false;

  if (simUserCookie) {
    try {
      const decoded = decodeURIComponent(simUserCookie);
      const parsed = JSON.parse(decoded);
      if (parsed && parsed.id && parsed.email) {
        isSimulatedUser = true;
        if (parsed.is_admin === true) {
          isSimulatedAdmin = true;
        }
      }
    } catch {
      // Ignore json parse error
    }
  }

  const isAuthenticated = Boolean(user || authUserCookie === "true" || isSimulatedUser);
  const isAdmin = Boolean(isSupabaseAdmin || isAdminCookie === "true" || isSimulatedAdmin);

  // Guard 1: /account and /account/* requires authentication
  if (pathname.startsWith("/account")) {
    if (!isAuthenticated) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/sign-in";
      redirectUrl.search = `?next=${encodeURIComponent(pathname + search)}`;
      return NextResponse.redirect(redirectUrl);
    }
  }

  // Guard 2: /admin and /admin/* requires authentication AND is_admin == true
  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    if (!isAuthenticated || !isAdmin) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/";
      redirectUrl.search = "";
      return NextResponse.redirect(redirectUrl);
    }
  }

  // Guard 3: /sign-in and /register redirects already authenticated users
  if (pathname === "/sign-in" || pathname === "/register") {
    if (isAuthenticated) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = isAdmin ? "/admin" : "/";
      redirectUrl.search = "";
      return NextResponse.redirect(redirectUrl);
    }
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - Static images and assets (svg, png, jpg, etc.)
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
