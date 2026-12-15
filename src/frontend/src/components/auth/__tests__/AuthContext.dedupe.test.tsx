import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  PUBLIC_CLASS_CACHE_STORAGE_KEY,
  clearPublicClassCache,
  writePublicClassCache,
} from "@/lib/tuition/publicClassCache";

type AuthEventCallback = (event: string, session: unknown) => void | Promise<void>;

let authChangeCallback: AuthEventCallback | null = null;
const getSessionMock = vi.fn();
const signOutMock = vi.fn();
const profileSingleMock = vi.fn();

vi.mock("@/lib/supabase", () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      getSession: (...args: unknown[]) => getSessionMock(...args),
      onAuthStateChange: (cb: AuthEventCallback) => {
        authChangeCallback = cb;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      },
      signOut: (...args: unknown[]) => signOutMock(...args),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          single: () => profileSingleMock(),
        }),
      }),
    }),
  },
}));

import { AuthProvider, useAuth } from "@/context/AuthContext";

function AuthProbe() {
  const { user, profile, isLoading, refreshProfile, signOut } = useAuth();
  return (
    <div>
      <span data-testid="auth-loading">{String(isLoading)}</span>
      <span data-testid="auth-user">{user?.id || "guest"}</span>
      <span data-testid="auth-name">{profile?.display_name || "none"}</span>
      <button type="button" onClick={() => void refreshProfile()}>
        Refresh
      </button>
      <button type="button" onClick={() => void signOut()}>
        SignOut
      </button>
    </div>
  );
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function makeProfileResponse(id: string, displayName: string) {
  return new Response(
    JSON.stringify({
      id,
      email: `${id}@example.test`,
      display_name: displayName,
      contact_phone: "0901234567",
      avatar_url: "",
      is_parent: true,
      is_tutor: true,
      is_admin: false,
      active_role: "tutor",
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

describe("AuthContext profile fetch deduplication & session correctness", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
    clearPublicClassCache();
    authChangeCallback = null;
    signOutMock.mockResolvedValue({ error: null });
    profileSingleMock.mockResolvedValue({ data: null });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  test("deduplicates simultaneous profile fetches for the same user and token while allowing later refreshes", async () => {
    const session = {
      user: { id: "user-1", email: "user1@example.test" },
      access_token: "token-1",
    };
    getSessionMock.mockResolvedValue({ data: { session } });

    const firstMeFetch = deferred<Response>();
    const fetchMock = vi.fn().mockReturnValueOnce(firstMeFetch.promise);
    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    // Simultaneous onAuthStateChange and refreshProfile for the same user+token reuse the in-flight request
    await act(async () => {
      void authChangeCallback?.("INITIAL_SESSION", session);
    });
    await user.click(screen.getByRole("button", { name: "Refresh" }));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      firstMeFetch.resolve(makeProfileResponse("user-1", "Gia sư An"));
      await Promise.resolve();
    });

    expect(await screen.findByTestId("auth-name")).toHaveTextContent("Gia sư An");
    expect(screen.getByTestId("auth-loading")).toHaveTextContent("false");

    // After settlement, an explicit refreshProfile issues a fresh request
    fetchMock.mockResolvedValueOnce(makeProfileResponse("user-1", "Gia sư An Mới"));
    await user.click(screen.getByRole("button", { name: "Refresh" }));
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(await screen.findByTestId("auth-name")).toHaveTextContent("Gia sư An Mới");
  });

  test("does not reuse stale-token promise on TOKEN_REFRESHED and blocks out-of-order profile overwrite", async () => {
    const session1 = {
      user: { id: "user-1", email: "user1@example.test" },
      access_token: "token-1",
    };
    const session2 = {
      user: { id: "user-1", email: "user1@example.test" },
      access_token: "token-2",
    };
    getSessionMock.mockResolvedValue({ data: { session: session1 } });

    const fetch1 = deferred<Response>();
    const fetch2 = deferred<Response>();
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(fetch1.promise)
      .mockReturnValueOnce(fetch2.promise);
    vi.stubGlobal("fetch", fetchMock);

    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    await act(async () => {
      void authChangeCallback?.("TOKEN_REFRESHED", session2);
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    await act(async () => {
      fetch2.resolve(makeProfileResponse("user-1", "Tên Token Mới"));
      await Promise.resolve();
    });
    expect(await screen.findByTestId("auth-name")).toHaveTextContent("Tên Token Mới");

    // Stale token-1 response resolving late must not clobber token-2 profile
    await act(async () => {
      fetch1.resolve(makeProfileResponse("user-1", "Tên Token Cũ"));
      await Promise.resolve();
    });
    expect(screen.getByTestId("auth-name")).toHaveTextContent("Tên Token Mới");
  });

  test("discards late in-flight profile response and clears public class cache on signOut", async () => {
    writePublicClassCache(
      {
        viewer: "user-1",
        role: "tutor",
        filters: { subject: "", grade: "", area: "", scheduleType: "", salaryRange: "" },
        page: 1,
        pageSize: 12,
      },
      {
        items: [],
        total: 0,
        page: 1,
        page_size: 12,
      },
    );
    expect(window.sessionStorage.getItem(PUBLIC_CLASS_CACHE_STORAGE_KEY)).toBeTruthy();

    const session1 = {
      user: { id: "user-1", email: "user1@example.test" },
      access_token: "token-1",
    };
    getSessionMock.mockResolvedValue({ data: { session: session1 } });

    const fetch1 = deferred<Response>();
    const fetchMock = vi.fn().mockReturnValueOnce(fetch1.promise);
    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>,
    );

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    await user.click(screen.getByRole("button", { name: "SignOut" }));
    expect(screen.getByTestId("auth-user")).toHaveTextContent("guest");
    expect(window.sessionStorage.getItem(PUBLIC_CLASS_CACHE_STORAGE_KEY)).toBeNull();

    await act(async () => {
      fetch1.resolve(makeProfileResponse("user-1", "Hồ sơ cũ"));
      await Promise.resolve();
    });

    expect(screen.getByTestId("auth-user")).toHaveTextContent("guest");
    expect(screen.getByTestId("auth-name")).toHaveTextContent("none");
  });
});
