import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { safeReturnPath } from "@/lib/authReturn";

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let authenticated = false;
  let admin = false;

  const pathname = request.nextUrl.pathname;
  const needsAdminRole = ["/sign-in", "/register"].includes(pathname);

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
      authenticated = Boolean(data.user && data.user.email_confirmed_at);
      if (authenticated && data.user && needsAdminRole) {
        const { data: profile } = await supabase.from("profiles").select("is_admin").eq("id", data.user.id).single();
        admin = profile?.is_admin === true;
      }
    } catch { /* Fail closed; private pages withhold their content. */ }
  } else {
    // Local demo only: never trust these cookies with a configured Supabase project.
    try {
      const profile = JSON.parse(decodeURIComponent(request.cookies.get("tb_simulated_user")?.value || "null"));
      authenticated = Boolean(profile?.id && profile?.email);
      admin = authenticated && needsAdminRole && profile.is_admin === true;
    } catch { /* Ignore invalid demo state. */ }
  }

  // 1. Chặn khách chưa đăng nhập truy cập /account/* -> redirect 307 về /sign-in?next=...
  if (!authenticated && (pathname === "/account" || pathname.startsWith("/account/"))) {
    const nextParam = encodeURIComponent(pathname + request.nextUrl.search);
    const destination = new URL(`/sign-in?next=${nextParam}`, request.url);
    const redirect = NextResponse.redirect(destination);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  // 2. Chuyển hướng khách chưa đăng nhập truy cập /admin/* về / (307); tài khoản đã đăng nhập nhưng không phải admin vào shell trang để PrivateArea hiện thông báo không có quyền mà không tải dữ liệu quản trị.
  if (!authenticated && (pathname === "/admin" || pathname.startsWith("/admin/"))) {
    const destination = new URL("/", request.url);
    const redirect = NextResponse.redirect(destination);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  // 3. Giữ nguyên redirect khi user đã đăng nhập vào /sign-in hoặc /register
  if (authenticated && needsAdminRole) {
    const next = request.nextUrl.searchParams.get("next");
    const destination = new URL(next ? safeReturnPath(next) : admin ? "/admin" : "/", request.url);
    const redirect = NextResponse.redirect(destination);
    response.cookies.getAll().forEach((cookie) => redirect.cookies.set(cookie));
    return redirect;
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ttf|woff2?|txt)$).*)"],
};
