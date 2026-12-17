// @vitest-environment node
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { NextRequest } from "next/server";

const { createServerClientMock } = vi.hoisted(() => ({
  createServerClientMock: vi.fn(),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: createServerClientMock,
}));

import { middleware } from "@/middleware";

function makeCookieHeader(profile: Record<string, unknown> | null) {
  if (!profile) return "";
  return `tb_simulated_user=${encodeURIComponent(JSON.stringify(profile))}`;
}

describe("Next.js middleware route guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test("redirects unauthenticated guests on /admin?view=verification and /admin/disputes/123 to / with 307", async () => {
    const resQueue = await middleware(
      new NextRequest("http://localhost:3000/admin?view=verification"),
    );
    expect(resQueue.status).toBe(307);
    expect(new URL(resQueue.headers.get("location")!).pathname).toBe("/");

    const resDispute = await middleware(
      new NextRequest("http://localhost:3000/admin/disputes/123"),
    );
    expect(resDispute.status).toBe(307);
    expect(new URL(resDispute.headers.get("location")!).pathname).toBe("/");
  });

  test("lets signed-in non-admin reach /admin?view=verification shell for PrivateArea notice", async () => {
    const res = await middleware(
      new NextRequest("http://localhost:3000/admin?view=verification", {
        headers: {
          cookie: makeCookieHeader({
            id: "learner-1",
            email: "learner@example.test",
            is_admin: false,
          }),
        },
      }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  test("lets signed-in admin access /admin?view=verification", async () => {
    const res = await middleware(
      new NextRequest("http://localhost:3000/admin?view=verification", {
        headers: {
          cookie: makeCookieHeader({
            id: "admin-1",
            email: "admin@example.test",
            is_admin: true,
          }),
        },
      }),
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });

  test("redirects guests on /account/settings?tab=x to /sign-in with encoded next", async () => {
    const res = await middleware(
      new NextRequest("http://localhost:3000/account/settings?tab=x"),
    );
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location")!);
    expect(location.pathname).toBe("/sign-in");
    expect(location.searchParams.get("next")).toBe("/account/settings?tab=x");
  });

  test("redirects authenticated users on /sign-in according to role", async () => {
    const nonAdminRes = await middleware(
      new NextRequest("http://localhost:3000/sign-in", {
        headers: {
          cookie: makeCookieHeader({
            id: "learner-1",
            email: "learner@example.test",
            is_admin: false,
          }),
        },
      }),
    );
    expect(nonAdminRes.status).toBe(307);
    expect(new URL(nonAdminRes.headers.get("location")!).pathname).toBe("/");

    const adminRes = await middleware(
      new NextRequest("http://localhost:3000/sign-in", {
        headers: {
          cookie: makeCookieHeader({
            id: "admin-1",
            email: "admin@example.test",
            is_admin: true,
          }),
        },
      }),
    );
    expect(adminRes.status).toBe(307);
    expect(new URL(adminRes.headers.get("location")!).pathname).toBe("/admin");
  });

  test("blocks unverified OTP account (email_confirmed_at: null) on /account/settings with 307 redirect to /sign-in", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "test-anon-key");
    const getUserMock = vi.fn().mockResolvedValue({
      data: {
        user: {
          id: "unverified-1",
          email: "unverified@example.test",
          email_confirmed_at: null,
        },
      },
      error: null,
    });
    createServerClientMock.mockReturnValueOnce({
      auth: { getUser: getUserMock },
    });

    const res = await middleware(
      new NextRequest("http://localhost:3000/account/settings"),
    );

    expect(createServerClientMock).toHaveBeenCalledTimes(1);
    expect(getUserMock).toHaveBeenCalledTimes(1);
    expect(res.status).toBe(307);
    const location = new URL(res.headers.get("location")!);
    expect(location.pathname).toBe("/sign-in");
    expect(location.searchParams.get("next")).toBe("/account/settings");
    expect(location.search).toBe("?next=%2Faccount%2Fsettings");
  });
});
