import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { safeReturnPath } from "@/lib/authReturn";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const oauthError = searchParams.get("error");
  const type = searchParams.get("type");
  const isRecovery = type === "recovery";
  const next = isRecovery ? "/reset-password" : safeReturnPath(searchParams.get("next") ?? "/");

  const failUrl = isRecovery
    ? new URL("/reset-password?expired=true", origin)
    : new URL("/sign-in", origin);
  if (!isRecovery) {
    failUrl.searchParams.set("error", "oauth_failed");
    if (next && next !== "/") failUrl.searchParams.set("next", next);
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (oauthError || !code || !supabaseUrl || !supabaseAnonKey) {
    return NextResponse.redirect(failUrl);
  }

  const response = NextResponse.redirect(new URL(next, origin));

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options?: CookieOptions }[]) {
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (!error) {
    return response;
  }

  return NextResponse.redirect(failUrl);
}
