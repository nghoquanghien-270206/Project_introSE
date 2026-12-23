import React from "react";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const switchModeMock = vi.fn();
let mockSearch = "";

const authState = {
  user: { id: "learner-a", email: "learner-a@test.local" },
  profile: {
    id: "learner-a",
    email: "learner-a@test.local",
    display_name: "Người học A",
    contact_phone: "0901234567",
    avatar_url: "",
    is_parent: true,
    is_tutor: true,
    is_admin: false,
    active_role: "learner" as "learner" | "tutor",
  },
  mode: "learner" as "learner" | "tutor",
  isTutor: true,
  isAdmin: false,
  isLoading: false,
  switchMode: switchModeMock,
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(mockSearch),
  usePathname: () => "/requests",
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => authState,
}));

const fetchMyTuitionRequestsMock = vi.fn();
const closeTuitionRequestMock = vi.fn();

vi.mock("@/lib/tuition/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/tuition/api")>("@/lib/tuition/api");
  return {
    ...actual,
    fetchMyTuitionRequests: (...args: unknown[]) => fetchMyTuitionRequestsMock(...args),
    closeTuitionRequest: (...args: unknown[]) => closeTuitionRequestMock(...args),
  };
});

import { bumpApiSessionGeneration } from "@/lib/apiClient";
import { TuitionApiError } from "@/lib/tuition/api";
import type { OwnedTuitionRequest } from "@/lib/tuition/constants";
import {
  clearPrivateListCache,
  PRIVATE_LIST_CACHE_TTL_MS,
} from "@/lib/tuition/privateListCache";
import { MyRequestsList } from "../MyRequestsList";

function makeRequest(overrides: Partial<OwnedTuitionRequest> = {}): OwnedTuitionRequest {
  return {
    id: "req-1",
    user_id: "learner-a",
    publication_key: "pub-1",
    title: "Toán 12 ôn thi",
    subject: "Toán",
    additional_subjects: [],
    grade: "grade_12",
    learning_mode: "online",
    public_street: "",
    district: "",
    public_area: "Online",
    full_address: "",
    schedule_type: "fixed",
    sessions_per_week: 2,
    session_minutes: 90,
    budget: 250000,
    price_unit: "session",
    four_week_estimate_vnd: 2000000,
    status: "available",
    closure_reason: "",
    closed_at: null,
    created_at: "2026-12-01T08:00:00Z",
    student_information: "Lớp 12",
    tutor_requirements: "Kinh nghiệm",
    student_notes: "",
    schedule_slots: [{ day_of_week: "tuesday", start_time: "18:30", end_time: "20:00" }],
    application_count: 1,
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

describe("MyRequestsList private list cache & safety", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    clearPrivateListCache();
    mockSearch = "";
    authState.user = { id: "learner-a", email: "learner-a@test.local" };
    authState.profile = {
      id: "learner-a",
      email: "learner-a@test.local",
      display_name: "Người học A",
      contact_phone: "0901234567",
      avatar_url: "",
      is_parent: true,
      is_tutor: true,
      is_admin: false,
      active_role: "learner",
    };
    authState.mode = "learner";
    authState.isTutor = true;
    authState.isLoading = false;
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    clearPrivateListCache();
  });

  test("reuses brief in-memory cache on return without storage, always refreshes, and disables stale actions until fresh data arrives", async () => {
    const initial = makeRequest({ id: "req-1", title: "Toán 12 lượt đầu" });
    const refreshed = makeRequest({ id: "req-1", title: "Toán 12 đã làm mới" });

    fetchMyTuitionRequestsMock.mockResolvedValueOnce([initial]);
    const first = render(<MyRequestsList />);
    expect(screen.getByText("Đang tải danh sách yêu cầu học…")).toBeInTheDocument();

    expect(await screen.findByText("Toán 12 lượt đầu")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Đóng yêu cầu" })).toBeEnabled();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);

    first.unmount();

    const refreshDef = deferred<OwnedTuitionRequest[]>();
    fetchMyTuitionRequestsMock.mockReturnValueOnce(refreshDef.promise);

    render(<MyRequestsList />);
    // Immediate cached reuse without loading spinner, but refresh is in-flight and action is disabled
    expect(screen.queryByText("Đang tải danh sách yêu cầu học…")).toBeNull();
    expect(screen.getByText("Toán 12 lượt đầu")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Đóng yêu cầu" })).toBeDisabled();
    expect(fetchMyTuitionRequestsMock).toHaveBeenCalledTimes(2);
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);

    await act(async () => {
      refreshDef.resolve([refreshed]);
    });

    await waitFor(() => {
      expect(screen.getByText("Toán 12 đã làm mới")).toBeInTheDocument();
    });
    expect(screen.getByRole("button", { name: "Đóng yêu cầu" })).toBeEnabled();
  });

  test("published redirect bypasses and invalidates cache", async () => {
    fetchMyTuitionRequestsMock.mockResolvedValueOnce([
      makeRequest({ id: "req-old", title: "Yêu cầu cũ" }),
    ]);
    const first = render(<MyRequestsList />);
    expect(await screen.findByText("Yêu cầu cũ")).toBeInTheDocument();
    first.unmount();

    const redirectDef = deferred<OwnedTuitionRequest[]>();
    fetchMyTuitionRequestsMock.mockReturnValueOnce(redirectDef.promise);
    mockSearch = "published=req-new";

    render(<MyRequestsList />);
    expect(screen.getByText("Đang tải danh sách yêu cầu học…")).toBeInTheDocument();
    expect(screen.queryByText("Yêu cầu cũ")).toBeNull();

    await act(async () => {
      redirectDef.resolve([
        makeRequest({ id: "req-new", title: "Yêu cầu vừa đăng" }),
        makeRequest({ id: "req-old", title: "Yêu cầu cũ" }),
      ]);
    });

    expect(await screen.findByText("Yêu cầu vừa đăng")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Yêu cầu học của bạn đã được ghi nhận.");
  });

  test("isolates per account, role, and session generation with zero cross-account flash and discards late responses", async () => {
    fetchMyTuitionRequestsMock.mockResolvedValueOnce([
      makeRequest({ id: "req-a", user_id: "learner-a", title: "Lớp riêng của A" }),
    ]);
    const view = render(<MyRequestsList />);
    expect(await screen.findByText("Lớp riêng của A")).toBeInTheDocument();

    // Switch to account B while A has cache and B's fetch is still pending -> zero flash of A
    const defB = deferred<OwnedTuitionRequest[]>();
    fetchMyTuitionRequestsMock.mockReturnValueOnce(defB.promise);
    authState.user = { id: "learner-b", email: "learner-b@test.local" };
    authState.profile = { ...authState.profile, id: "learner-b", email: "learner-b@test.local" };
    view.rerender(<MyRequestsList />);

    expect(screen.queryByText("Lớp riêng của A")).toBeNull();
    expect(screen.getByText("Đang tải danh sách yêu cầu học…")).toBeInTheDocument();

    await act(async () => {
      defB.resolve([makeRequest({ id: "req-b", user_id: "learner-b", title: "Lớp riêng của B" })]);
    });
    expect(await screen.findByText("Lớp riêng của B")).toBeInTheDocument();

    // Start slow fetch for C, then switch back to A after bumping session generation -> late C response ignored, A's old-gen cache NOT reused
    const slowC = deferred<OwnedTuitionRequest[]>();
    fetchMyTuitionRequestsMock.mockReturnValueOnce(slowC.promise);
    authState.user = { id: "learner-c", email: "learner-c@test.local" };
    authState.profile = { ...authState.profile, id: "learner-c", email: "learner-c@test.local" };
    view.rerender(<MyRequestsList />);
    expect(screen.queryByText("Lớp riêng của B")).toBeNull();

    // Switch back to learner-a with a new session generation (sign out -> sign in)
    bumpApiSessionGeneration();
    const freshA = deferred<OwnedTuitionRequest[]>();
    fetchMyTuitionRequestsMock.mockReturnValueOnce(freshA.promise);
    authState.user = { id: "learner-a", email: "learner-a@test.local" };
    authState.profile = { ...authState.profile, id: "learner-a", email: "learner-a@test.local" };
    view.rerender(<MyRequestsList />);

    // Must NOT reuse learner-a's pre-signout cache
    expect(screen.queryByText("Lớp riêng của A")).toBeNull();
    expect(screen.getByText("Đang tải danh sách yêu cầu học…")).toBeInTheDocument();

    // Resolve slowC late -> must be ignored
    await act(async () => {
      slowC.resolve([makeRequest({ id: "req-c", user_id: "learner-c", title: "Lớp của C đến trễ" })]);
    });
    expect(screen.queryByText("Lớp của C đến trễ")).toBeNull();

    await act(async () => {
      freshA.resolve([makeRequest({ id: "req-a-2", user_id: "learner-a", title: "Lớp A phiên mới" })]);
    });
    expect(await screen.findByText("Lớp A phiên mới")).toBeInTheDocument();

    // Role switch hides learner cards immediately
    authState.mode = "tutor";
    authState.profile = { ...authState.profile, active_role: "tutor" };
    view.rerender(<MyRequestsList />);
    expect(screen.queryByText("Lớp A phiên mới")).toBeNull();
    expect(screen.getByText("Chuyển sang chế độ Người học")).toBeInTheDocument();
  });

  test("invalidates cache on close mutation and ignores late close response after account change", async () => {
    const user = userEvent.setup();
    const openItem = makeRequest({ id: "req-close", title: "Lớp sắp đóng" });
    const closedItem = {
      ...openItem,
      status: "cancelled" as const,
      closure_reason: "Đã tìm được lịch khác",
      closed_at: "2026-12-02T10:00:00Z",
    };

    fetchMyTuitionRequestsMock.mockResolvedValueOnce([openItem]);
    closeTuitionRequestMock.mockResolvedValueOnce(closedItem);

    const first = render(<MyRequestsList />);
    expect(await screen.findByText("Lớp sắp đóng")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Đóng yêu cầu" }));
    await user.type(screen.getByLabelText(/Lý do đóng yêu cầu/i), "Đã tìm được lịch khác");
    await user.click(screen.getByRole("button", { name: "Xác nhận đóng" }));

    await waitFor(() => {
      expect(screen.getByText(/Đã tìm được lịch khác/)).toBeInTheDocument();
    });
    first.unmount();

    // Returning after mutation must NOT show stale pre-close cache
    const afterMutationDef = deferred<OwnedTuitionRequest[]>();
    fetchMyTuitionRequestsMock.mockReturnValueOnce(afterMutationDef.promise);
    const second = render(<MyRequestsList />);
    expect(screen.getByText("Đang tải danh sách yêu cầu học…")).toBeInTheDocument();
    expect(screen.queryByText("Lớp sắp đóng")).toBeNull();

    await act(async () => {
      afterMutationDef.resolve([closedItem]);
    });
    expect(await screen.findByText("Lớp sắp đóng")).toBeInTheDocument();
    expect(within(screen.getByText("Lớp sắp đóng").closest("article")!).queryByRole("button", { name: "Đóng yêu cầu" })).toBeNull();

    second.unmount();

    // Late close response after account switch must not touch new account
    const reopenable = makeRequest({ id: "req-late", title: "Lớp đóng trễ" });
    clearPrivateListCache();
    fetchMyTuitionRequestsMock.mockResolvedValueOnce([reopenable]);
    const third = render(<MyRequestsList />);
    expect(await screen.findByText("Lớp đóng trễ")).toBeInTheDocument();

    const lateCloseDef = deferred<OwnedTuitionRequest>();
    closeTuitionRequestMock.mockReturnValueOnce(lateCloseDef.promise);
    await user.click(screen.getByRole("button", { name: "Đóng yêu cầu" }));
    await user.type(screen.getByLabelText(/Lý do đóng yêu cầu/i), "Đổi kế hoạch");
    await user.click(screen.getByRole("button", { name: "Xác nhận đóng" }));

    fetchMyTuitionRequestsMock.mockResolvedValueOnce([
      makeRequest({ id: "req-b-2", user_id: "learner-b", title: "Lớp của B" }),
    ]);
    authState.user = { id: "learner-b", email: "learner-b@test.local" };
    authState.profile = { ...authState.profile, id: "learner-b", email: "learner-b@test.local" };
    third.rerender(<MyRequestsList />);
    expect(await screen.findByText("Lớp của B")).toBeInTheDocument();

    await act(async () => {
      lateCloseDef.resolve({ ...reopenable, status: "cancelled", closure_reason: "Đổi kế hoạch" });
    });
    expect(screen.getByText("Lớp của B")).toBeInTheDocument();
    expect(screen.queryByText("Lớp đóng trễ")).toBeNull();
  });

  test("expires cache after brief TTL and keeps stale actions disabled on refresh failure (clearing on 401)", async () => {
    let now = 1_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);

    fetchMyTuitionRequestsMock.mockResolvedValueOnce([
      makeRequest({ id: "req-ttl", title: "Lớp kiểm tra TTL" }),
    ]);
    const first = render(<MyRequestsList />);
    expect(await screen.findByText("Lớp kiểm tra TTL")).toBeInTheDocument();
    first.unmount();

    // Within TTL: refresh fails with 503 -> shows error alert, keeps cached card read-only with disabled action
    fetchMyTuitionRequestsMock.mockRejectedValueOnce(new TuitionApiError(503, "Máy chủ tạm bận"));
    const second = render(<MyRequestsList />);
    expect(screen.getByText("Lớp kiểm tra TTL")).toBeInTheDocument();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Máy chủ tạm bận");
    expect(screen.getByRole("button", { name: "Đóng yêu cầu" })).toBeDisabled();

    // Refresh fails with 401 -> clears cached cards immediately
    fetchMyTuitionRequestsMock.mockRejectedValueOnce(new TuitionApiError(401, "Phiên đăng nhập đã hết hạn."));
    await userEvent.setup().click(screen.getByRole("button", { name: "Thử lại" }));
    await waitFor(() => {
      expect(screen.queryByText("Lớp kiểm tra TTL")).toBeNull();
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Phiên đăng nhập đã hết hạn.");
    second.unmount();

    // Repopulate then expire TTL
    fetchMyTuitionRequestsMock.mockResolvedValueOnce([
      makeRequest({ id: "req-ttl-2", title: "Lớp TTL mới" }),
    ]);
    const third = render(<MyRequestsList />);
    expect(await screen.findByText("Lớp TTL mới")).toBeInTheDocument();
    third.unmount();

    now += PRIVATE_LIST_CACHE_TTL_MS + 1;
    const afterExpiry = deferred<OwnedTuitionRequest[]>();
    fetchMyTuitionRequestsMock.mockReturnValueOnce(afterExpiry.promise);
    render(<MyRequestsList />);
    expect(screen.getByText("Đang tải danh sách yêu cầu học…")).toBeInTheDocument();
    expect(screen.queryByText("Lớp TTL mới")).toBeNull();
    await act(async () => {
      afterExpiry.resolve([]);
    });
  });
});
