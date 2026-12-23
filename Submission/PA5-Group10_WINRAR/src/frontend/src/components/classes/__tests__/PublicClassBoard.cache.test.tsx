import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  PUBLIC_CLASS_CACHE_MAX_ENTRIES,
  PUBLIC_CLASS_CACHE_STORAGE_KEY,
  PUBLIC_CLASS_CACHE_TTL_MS,
  clearPublicClassCache,
  readPublicClassCache,
  writePublicClassCache,
} from "@/lib/tuition/publicClassCache";
import type { PublicClassListResponse, PublicClassSummary } from "@/lib/tuition/constants";

const routerReplaceMock = vi.fn();
let currentPathname = "/classes";
let currentSearch = "";

const authState: {
  user: { id: string; email?: string } | null;
  profile: { id: string; active_role?: "learner" | "tutor"; is_admin?: boolean } | null;
  mode: "learner" | "tutor";
  isTutor: boolean;
  isAdmin: boolean;
  isLoading: boolean;
} = {
  user: null,
  profile: null,
  mode: "learner",
  isTutor: false,
  isAdmin: false,
  isLoading: false,
};

const fetchPublicClassesMock = vi.fn();
const getSessionMock = vi.fn();

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    onClick,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a
      href={href}
      onClick={(e) => {
        e.preventDefault();
        onClick?.(e);
      }}
      {...props}
    >
      {children}
    </a>
  ),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: routerReplaceMock }),
  usePathname: () => currentPathname,
  useSearchParams: () => new URLSearchParams(currentSearch),
}));

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => authState,
}));

vi.mock("@/lib/supabase", () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      getSession: (...args: unknown[]) => getSessionMock(...args),
    },
  },
}));

vi.mock("@/lib/tuition/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/tuition/api")>("@/lib/tuition/api");
  return {
    ...actual,
    fetchPublicClasses: (...args: Parameters<typeof actual.fetchPublicClasses>) =>
      fetchPublicClassesMock(...args),
  };
});

import { PublicClassBoard } from "../PublicClassBoard";
import {
  TuitionApiError,
  acceptDirectClass,
  closeTuitionRequest,
  declineDirectClass,
  publishTuitionRequest,
  selectCandidate,
} from "@/lib/tuition/api";

function makeClassSummary(
  id: string,
  overrides: Partial<PublicClassSummary> = {},
): PublicClassSummary {
  return {
    id,
    title: `Lớp ${id}`,
    subject: "Toán",
    additional_subjects: [],
    grade: "grade_9",
    learning_mode: "in_person",
    public_street: "Nguyễn Văn Cừ",
    district: "Quận 5",
    public_area: "TP. Hồ Chí Minh",
    schedule_type: "fixed",
    sessions_per_week: 2,
    session_minutes: 90,
    budget: 250000,
    price_unit: "session",
    four_week_estimate_vnd: 2000000,
    status: "available",
    recruitment_paused: false,
    created_at: "2026-12-01T08:00:00Z",
    student_information: "Học sinh lớp 9",
    tutor_requirements: "Kiên nhẫn",
    student_notes: "",
    schedule_slots: [
      { day_of_week: "tuesday", start_time: "18:30", end_time: "20:00" },
    ],
    ...overrides,
  };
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

describe("PublicClassBoard scoped sessionStorage cache & speed guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
    clearPublicClassCache();
    currentPathname = "/classes";
    currentSearch = "";
    authState.user = null;
    authState.profile = null;
    authState.mode = "learner";
    authState.isTutor = false;
    authState.isAdmin = false;
    authState.isLoading = false;
    getSessionMock.mockResolvedValue({
      data: { session: { access_token: "token-1", user: { id: "tutor-1" } } },
      error: null,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  test("hydrates safe public cards across back/reload without storing private invitations and refreshes in background", async () => {
    authState.user = { id: "tutor-1" };
    authState.profile = { id: "tutor-1", active_role: "tutor" };
    authState.mode = "tutor";
    authState.isTutor = true;

    const publicCard = makeClassSummary("pub-1", { title: "Toán 9 công khai" });
    const privateInvite = makeClassSummary("priv-1", {
      title: "Lớp mời riêng cho bạn",
      is_direct_booking: true,
      is_targeted_for_viewer: true,
      direct_booking_expires_at: "2026-12-20T00:00:00Z",
    });

    fetchPublicClassesMock.mockResolvedValueOnce({
      items: [privateInvite, publicCard],
      total: 2,
      page: 1,
      page_size: 12,
    } satisfies PublicClassListResponse);

    const { unmount } = render(<PublicClassBoard showMonthlyIncome />);

    expect(await screen.findByText("Toán 9 công khai")).toBeInTheDocument();
    expect(screen.getByText("Lớp mời riêng cho bạn")).toBeInTheDocument();
    expect(screen.getByTestId("class-board-card").parentElement).not.toHaveClass("tb-stagger-grid");

    const storedRaw = window.sessionStorage.getItem(PUBLIC_CLASS_CACHE_STORAGE_KEY);
    expect(storedRaw).toBeTruthy();
    expect(storedRaw).toContain("Toán 9 công khai");
    expect(storedRaw).not.toContain("priv-1");
    expect(storedRaw).not.toContain("Lớp mời riêng cho bạn");
    expect(storedRaw).not.toContain("is_direct_booking");
    expect(storedRaw).not.toContain("is_targeted_for_viewer");

    unmount();

    const refreshDeferred = deferred<PublicClassListResponse>();
    fetchPublicClassesMock.mockReturnValueOnce(refreshDeferred.promise);

    render(<PublicClassBoard showMonthlyIncome />);

    // Cached safe card renders immediately while background refresh is in flight
    expect(screen.getByText("Toán 9 công khai")).toBeInTheDocument();
    expect(screen.queryByText(/Đang tải lớp học/i)).toBeNull();
    expect(screen.queryByText("Lớp mời riêng cho bạn")).toBeNull();

    const updatedPublic = makeClassSummary("pub-2", { title: "Lý 10 mới cập nhật" });
    await act(async () => {
      refreshDeferred.resolve({
        items: [privateInvite, updatedPublic],
        total: 2,
        page: 1,
        page_size: 12,
      });
      await Promise.resolve();
    });

    expect(await screen.findByText("Lý 10 mới cập nhật")).toBeInTheDocument();
    expect(screen.getByText("Lớp mời riêng cho bạn")).toBeInTheDocument();
    expect(screen.queryByText("Toán 9 công khai")).toBeNull();
  });

  test("retains safe cached cards when background refresh fails", async () => {
    authState.user = { id: "viewer-1" };
    authState.profile = { id: "viewer-1", active_role: "learner" };
    authState.mode = "learner";

    const safeCard = makeClassSummary("pub-keep", { title: "Hóa 11 ổn định" });
    writePublicClassCache(
      {
        viewer: "viewer-1",
        role: "learner",
        filters: { subject: "", grade: "", area: "", scheduleType: "", salaryRange: "" },
        page: 1,
        pageSize: 12,
      },
      { items: [safeCard], total: 1, page: 1, page_size: 12 },
    );

    const failingRefresh = deferred<PublicClassListResponse>();
    fetchPublicClassesMock.mockReturnValueOnce(failingRefresh.promise);

    render(<PublicClassBoard showMonthlyIncome />);
    expect(screen.getByText("Hóa 11 ổn định")).toBeInTheDocument();

    await act(async () => {
      failingRefresh.reject(new TuitionApiError(503, "Máy chủ tạm gián đoạn"));
      await Promise.resolve();
    });

    expect(screen.getByText("Hóa 11 ổn định")).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent("Máy chủ tạm gián đoạn");
    expect(screen.getByRole("button", { name: "Thử lại" })).toBeInTheDocument();
  });

  test("isolates cache by viewer, role, filters, page, and size and prevents cross-scope flash", async () => {
    const baseFilters = { subject: "", grade: "" as const, area: "", scheduleType: "" as const, salaryRange: "" };
    writePublicClassCache(
      { viewer: "guest", role: "learner", filters: baseFilters, page: 1, pageSize: 12 },
      { items: [makeClassSummary("guest-1", { title: "Lớp khách" })], total: 1, page: 1, page_size: 12 },
    );
    writePublicClassCache(
      { viewer: "tutor-1", role: "tutor", filters: baseFilters, page: 1, pageSize: 12 },
      { items: [makeClassSummary("tutor-c1", { title: "Lớp chế độ gia sư" })], total: 1, page: 1, page_size: 12 },
    );

    expect(
      readPublicClassCache({ viewer: "tutor-1", role: "learner", filters: baseFilters, page: 1, pageSize: 12 }),
    ).toBeNull();
    expect(
      readPublicClassCache({
        viewer: "tutor-1",
        role: "tutor",
        filters: { ...baseFilters, subject: "Toán" },
        page: 1,
        pageSize: 12,
      }),
    ).toBeNull();
    expect(
      readPublicClassCache({ viewer: "tutor-1", role: "tutor", filters: baseFilters, page: 2, pageSize: 12 }),
    ).toBeNull();
    expect(
      readPublicClassCache({ viewer: "tutor-1", role: "tutor", filters: baseFilters, page: 1, pageSize: 6 }),
    ).toBeNull();

    // While authLoading is true, guest cache must NOT flash
    authState.isLoading = true;
    authState.user = null;
    authState.mode = "learner";
    const { rerender } = render(<PublicClassBoard showMonthlyIncome />);
    expect(screen.queryByText("Lớp khách")).toBeNull();
    expect(screen.getByText(/Đang tải lớp học/i)).toBeInTheDocument();

    // Auth resolves as tutor-1 in tutor mode -> shows tutor-1 cache, never guest cache
    const tutorRefresh = deferred<PublicClassListResponse>();
    fetchPublicClassesMock.mockReturnValueOnce(tutorRefresh.promise);
    authState.isLoading = false;
    authState.user = { id: "tutor-1" };
    authState.profile = { id: "tutor-1", active_role: "tutor" };
    authState.mode = "tutor";
    rerender(<PublicClassBoard showMonthlyIncome />);

    expect(screen.getByText("Lớp chế độ gia sư")).toBeInTheDocument();
    expect(screen.queryByText("Lớp khách")).toBeNull();

    // Switching role to learner must immediately hide tutor-mode cards (no cross-scope flash)
    const learnerFetch = deferred<PublicClassListResponse>();
    fetchPublicClassesMock.mockReturnValueOnce(learnerFetch.promise);
    authState.mode = "learner";
    authState.profile = { id: "tutor-1", active_role: "learner" };
    rerender(<PublicClassBoard showMonthlyIncome />);

    expect(screen.queryByText("Lớp chế độ gia sư")).toBeNull();
    expect(screen.getByText(/Đang tải lớp học/i)).toBeInTheDocument();

    await act(async () => {
      learnerFetch.resolve({
        items: [makeClassSummary("learner-c1", { title: "Lớp chế độ người học" })],
        total: 1,
        page: 1,
        page_size: 12,
      });
      await Promise.resolve();
    });
    expect(await screen.findByText("Lớp chế độ người học")).toBeInTheDocument();

    // Switching account tutor-1 -> tutor-2 clears cache and hides tutor-1 cards
    const user2Fetch = deferred<PublicClassListResponse>();
    fetchPublicClassesMock.mockReturnValueOnce(user2Fetch.promise);
    authState.user = { id: "tutor-2" };
    authState.profile = { id: "tutor-2", active_role: "tutor" };
    authState.mode = "tutor";
    rerender(<PublicClassBoard showMonthlyIncome />);

    expect(screen.queryByText("Lớp chế độ người học")).toBeNull();
    expect(window.sessionStorage.getItem(PUBLIC_CLASS_CACHE_STORAGE_KEY)).toBeNull();

    await act(async () => {
      user2Fetch.resolve({ items: [], total: 0, page: 1, page_size: 12 });
      await Promise.resolve();
    });
  });

  test("bounds cache entry count and expires entries past TTL", () => {
    const baseFilters = { subject: "", grade: "" as const, area: "", scheduleType: "" as const, salaryRange: "" };
    const startMs = 1_700_000_000_000;

    for (let i = 1; i <= PUBLIC_CLASS_CACHE_MAX_ENTRIES + 4; i += 1) {
      writePublicClassCache(
        { viewer: "u-bound", role: "tutor", filters: baseFilters, page: i, pageSize: 12 },
        { items: [makeClassSummary(`p-${i}`)], total: 1, page: i, page_size: 12 },
        startMs + i * 100,
      );
    }

    const stored = JSON.parse(
      window.sessionStorage.getItem(PUBLIC_CLASS_CACHE_STORAGE_KEY) || "{}",
    ) as { entries: Array<{ page: number }> };
    expect(stored.entries).toHaveLength(PUBLIC_CLASS_CACHE_MAX_ENTRIES);
    expect(
      readPublicClassCache(
        { viewer: "u-bound", role: "tutor", filters: baseFilters, page: 1, pageSize: 12 },
        startMs + 5000,
      ),
    ).toBeNull();
    expect(
      readPublicClassCache(
        {
          viewer: "u-bound",
          role: "tutor",
          filters: baseFilters,
          page: PUBLIC_CLASS_CACHE_MAX_ENTRIES + 4,
          pageSize: 12,
        },
        startMs + 5000,
      ),
    ).not.toBeNull();

    // Expired past TTL returns null
    expect(
      readPublicClassCache(
        {
          viewer: "u-bound",
          role: "tutor",
          filters: baseFilters,
          page: PUBLIC_CLASS_CACHE_MAX_ENTRIES + 4,
          pageSize: 12,
        },
        startMs + 5000 + PUBLIC_CLASS_CACHE_TTL_MS + 1,
      ),
    ).toBeNull();
  });

  test("clears cache on relevant tuition mutations", async () => {
    const scope = {
      viewer: "u-1",
      role: "learner",
      filters: { subject: "", grade: "" as const, area: "", scheduleType: "" as const, salaryRange: "" },
      page: 1,
      pageSize: 12,
    };
    const fetchStub = vi.fn().mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ id: "req-1", engagement_id: "eng-1", status: "available" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );
    vi.stubGlobal("fetch", fetchStub);

    const seed = () =>
      writePublicClassCache(scope, {
        items: [makeClassSummary("cached-1")],
        total: 1,
        page: 1,
        page_size: 12,
      });

    seed();
    await publishTuitionRequest({
      publication_key: "pub-key-1",
      title: "Tìm gia sư Toán",
      subject: "Toán",
      additional_subjects: [],
      grade: "grade_9",
      learning_mode: "online",
      public_street: "",
      district: "",
      public_area: "",
      full_address: "",
      schedule_type: "fixed",
      sessions_per_week: 2,
      session_minutes: 90,
      budget: 200000,
      price_unit: "session",
      student_information: "Học sinh lớp 9",
      tutor_requirements: "Vững kiến thức",
      student_notes: "",
      schedule_slots: [{ day_of_week: "monday", start_time: "18:00", end_time: "19:30" }],
    });
    expect(window.sessionStorage.getItem(PUBLIC_CLASS_CACHE_STORAGE_KEY)).toBeNull();

    seed();
    await closeTuitionRequest("req-1", "Đã tìm được gia sư");
    expect(window.sessionStorage.getItem(PUBLIC_CLASS_CACHE_STORAGE_KEY)).toBeNull();

    seed();
    await acceptDirectClass("req-1");
    expect(window.sessionStorage.getItem(PUBLIC_CLASS_CACHE_STORAGE_KEY)).toBeNull();

    seed();
    await declineDirectClass("req-1", "Bận lịch");
    expect(window.sessionStorage.getItem(PUBLIC_CLASS_CACHE_STORAGE_KEY)).toBeNull();

    seed();
    await selectCandidate("req-1", "app-1");
    expect(window.sessionStorage.getItem(PUBLIC_CLASS_CACHE_STORAGE_KEY)).toBeNull();
  });

  test("revalidates on focus, visibilitychange, and bfcache pageshow while keeping safe cards visible", async () => {
    authState.user = { id: "tutor-1" };
    authState.profile = { id: "tutor-1", active_role: "tutor" };
    authState.mode = "tutor";

    const safeCard = makeClassSummary("safe-1", { title: "Tiếng Anh 8 công khai" });
    const privateInvite = makeClassSummary("priv-1", {
      title: "Lời mời riêng tư",
      is_direct_booking: true,
      is_targeted_for_viewer: true,
    });

    fetchPublicClassesMock.mockResolvedValueOnce({
      items: [privateInvite, safeCard],
      total: 2,
      page: 1,
      page_size: 12,
    });

    render(<PublicClassBoard showMonthlyIncome />);
    expect(await screen.findByText("Tiếng Anh 8 công khai")).toBeInTheDocument();
    expect(screen.getByText("Lời mời riêng tư")).toBeInTheDocument();

    // Window focus triggers background refresh while retaining safe cards
    const focusDeferred = deferred<PublicClassListResponse>();
    fetchPublicClassesMock.mockReturnValueOnce(focusDeferred.promise);
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });
    expect(fetchPublicClassesMock).toHaveBeenCalledTimes(2);
    expect(screen.getByText("Tiếng Anh 8 công khai")).toBeInTheDocument();

    await act(async () => {
      focusDeferred.resolve({
        items: [privateInvite, safeCard],
        total: 2,
        page: 1,
        page_size: 12,
      });
      await Promise.resolve();
    });

    // pageshow with persisted=true strips private invitations during background revalidation
    const pageshowDeferred = deferred<PublicClassListResponse>();
    fetchPublicClassesMock.mockReturnValueOnce(pageshowDeferred.promise);
    act(() => {
      const evt = new Event("pageshow") as PageTransitionEvent;
      Object.defineProperty(evt, "persisted", { value: true });
      window.dispatchEvent(evt);
    });

    expect(fetchPublicClassesMock).toHaveBeenCalledTimes(3);
    expect(screen.getByText("Tiếng Anh 8 công khai")).toBeInTheDocument();
    expect(screen.queryByText("Lời mời riêng tư")).toBeNull();

    await act(async () => {
      pageshowDeferred.resolve({
        items: [safeCard],
        total: 1,
        page: 1,
        page_size: 12,
      });
      await Promise.resolve();
    });

    // visibilitychange to visible triggers revalidation
    fetchPublicClassesMock.mockResolvedValueOnce({
      items: [safeCard],
      total: 1,
      page: 1,
      page_size: 12,
    });
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await waitFor(() => {
      expect(fetchPublicClassesMock).toHaveBeenCalledTimes(4);
    });
  });

  test("preserves the page size and page in the detail return link", async () => {
    currentSearch = "page=2&page_size=5";
    fetchPublicClassesMock.mockResolvedValueOnce({
      items: [makeClassSummary("p2")], total: 6, page: 2, page_size: 5,
    });
    render(<PublicClassBoard />);
    const link = await screen.findByRole("link", { name: /Xem chi tiết/ });
    expect(new URL(link.getAttribute("href")!, "https://example.test").searchParams.get("returnTo"))
      .toBe("/classes?page=2&page_size=5");
  });

  test("refetches after a mutation invalidates an in-flight page", async () => {
    const stale = deferred<PublicClassListResponse>();
    fetchPublicClassesMock.mockReturnValueOnce(stale.promise).mockResolvedValueOnce({
      items: [makeClassSummary("latest", { title: "Lớp mới sau cập nhật" })],
      total: 1, page: 1, page_size: 12,
    });
    render(<PublicClassBoard />);
    await waitFor(() => expect(fetchPublicClassesMock).toHaveBeenCalledTimes(1));
    clearPublicClassCache();
    stale.resolve({ items: [], total: 0, page: 1, page_size: 12 });
    expect(await screen.findByText("Lớp mới sau cập nhật")).toBeVisible();
    expect(fetchPublicClassesMock).toHaveBeenCalledTimes(2);
  });

  test("preserves scroll restoration on cached mount and guards against stale out-of-order responses", async () => {
    authState.user = { id: "tutor-1" };
    authState.profile = { id: "tutor-1", active_role: "tutor" };
    authState.mode = "tutor";

    const baseFilters = { subject: "", grade: "" as const, area: "", scheduleType: "" as const, salaryRange: "" };
    writePublicClassCache(
      { viewer: "tutor-1", role: "tutor", filters: baseFilters, page: 1, pageSize: 12 },
      { items: [makeClassSummary("scroll-1", { title: "Lớp lưu cuộn" })], total: 1, page: 1, page_size: 12 },
    );
    window.sessionStorage.setItem("tb:class-board-scroll:classes", "480");

    const scrollToSpy = vi.fn();
    vi.stubGlobal("scrollTo", scrollToSpy);
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      cb(0);
      return 1;
    });

    const firstFetch = deferred<PublicClassListResponse>();
    fetchPublicClassesMock.mockReturnValueOnce(firstFetch.promise);

    const user = userEvent.setup();
    render(<PublicClassBoard showMonthlyIncome />);

    // Scroll restores immediately once cached cards render, and is not repeated when background refresh ends
    await waitFor(() => {
      expect(scrollToSpy).toHaveBeenCalledWith({ top: 480, behavior: "auto" });
    });
    expect(scrollToSpy).toHaveBeenCalledTimes(1);

    // Trigger filter change before firstFetch resolves (out-of-order stale response test)
    const secondFetch = deferred<PublicClassListResponse>();
    fetchPublicClassesMock.mockReturnValueOnce(secondFetch.promise);
    await user.selectOptions(screen.getByLabelText("Môn học"), "Toán");

    await act(async () => {
      secondFetch.resolve({
        items: [makeClassSummary("new-math", { title: "Lớp Toán mới nhất" })],
        total: 1,
        page: 1,
        page_size: 12,
      });
      await Promise.resolve();
    });
    expect(await screen.findByText("Lớp Toán mới nhất")).toBeInTheDocument();

    // Late resolution of stale firstFetch must not overwrite active filter cards or cache
    await act(async () => {
      firstFetch.resolve({
        items: [makeClassSummary("stale-1", { title: "Lớp cũ bị trễ" })],
        total: 1,
        page: 1,
        page_size: 12,
      });
      await Promise.resolve();
    });

    expect(screen.getByText("Lớp Toán mới nhất")).toBeInTheDocument();
    expect(screen.queryByText("Lớp cũ bị trễ")).toBeNull();
    expect(scrollToSpy).toHaveBeenCalledTimes(1);
    const cachedBase = readPublicClassCache({
      viewer: "tutor-1",
      role: "tutor",
      filters: baseFilters,
      page: 1,
      pageSize: 12,
    });
    expect(cachedBase?.items.map((item) => item.id)).toEqual(["scroll-1"]);
  });
});
