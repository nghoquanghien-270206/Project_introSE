import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { safeReturnPath } from "@/lib/authReturn";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let authenticated = false;
  let admin = false;
  if (url && key) {
    const supabase = createServerClient(url, key, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(values: { name: string; value: string; options?: CookieOptions }[]) {
          values.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          values.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    });
    try {
      const { data } = await supabase.auth.getUser();
      authenticated = Boolean(data.user);
      if (data.user) {
        const { data: profile } = await supabase.from("profiles").select("is_admin").eq("id", data.user.id).single();
        admin = profile?.is_admin === true;
      }
    } catch { /* Fail closed; private pages withhold their content. */ }
  } else {
    // Local demo only: never trust these cookies with a configured Supabase project.
    try {
      const profile = JSON.parse(decodeURIComponent(request.cookies.get("tb_simulated_user")?.value || "null"));
      authenticated = Boolean(profile?.id && profile?.email);
      admin = authenticated && profile.is_admin === true;
    } catch { /* Ignore invalid demo state. */ }
  }
  if (authenticated && ["/sign-in", "/register"].includes(request.nextUrl.pathname)) {
    const next = request.nextUrl.searchParams.get("next");
    const destination = new URL(next ? safeReturnPath(next) : admin ? "/admin" : "/", request.url);
    const redirect = NextResponse.redirect(destination);
    response.cookies.getAll().forEach(cookie => redirect.cookies.set(cookie));
    return redirect;
  }
  // PrivateArea renders the shared sign-in prompt without exposing private content.
  // API/RLS authorization remains independent of this navigation middleware.
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ttf|woff2?|txt)$).*)"],
};
