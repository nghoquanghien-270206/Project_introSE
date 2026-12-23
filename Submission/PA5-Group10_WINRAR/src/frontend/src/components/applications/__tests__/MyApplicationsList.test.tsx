import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const pushMock = vi.fn();
const switchModeMock = vi.fn();

const authState = {
  user: { id: "tutor-a", email: "tutor-a@test.local" },
  profile: {
    id: "tutor-a",
    email: "tutor-a@test.local",
    display_name: "Gia sư A",
    contact_phone: "0908887777",
    avatar_url: "",
    is_parent: true,
    is_tutor: true,
    is_admin: false,
    active_role: "tutor" as "learner" | "tutor",
  },
  mode: "tutor" as "learner" | "tutor",
  isTutor: true,
  isAdmin: false,
  isLoading: false,
  switchMode: switchModeMock,
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/applications",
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

const apiFetchMock = vi.fn();

vi.mock("@/lib/apiClient", async () => {
  const actual = await vi.importActual<typeof import("@/lib/apiClient")>("@/lib/apiClient");
  return {
    ...actual,
    apiFetch: (...args: unknown[]) => apiFetchMock(...args),
  };
});

const fetchMyApplicationsMock = vi.fn();
const withdrawApplicationMock = vi.fn();

vi.mock("@/lib/tuition/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/tuition/api")>("@/lib/tuition/api");
  return {
    ...actual,
    fetchMyApplications: (...args: unknown[]) => fetchMyApplicationsMock(...args),
    withdrawApplication: (...args: unknown[]) => withdrawApplicationMock(...args),
  };
});

import { bumpApiSessionGeneration } from "@/lib/apiClient";
import { TuitionApiError } from "@/lib/tuition/api";
import type { TutorApplicationItem } from "@/lib/tuition/constants";
import {
  clearPrivateListCache,
  PRIVATE_LIST_CACHE_TTL_MS,
} from "@/lib/tuition/privateListCache";
import { MyApplicationsList } from "../MyApplicationsList";

function makeApplication(overrides: Partial<TutorApplicationItem> = {}): TutorApplicationItem {
  return {
    id: "app-pending-1",
    request_id: "req-111111",
    tutor_id: "tutor-a",
    tutor_profile_id: "tp-a",
    tutor_display_name: "Gia sư A",
    note: "Xin nhận lớp",
    proposed_rate: 250000,
    proposed_rate_unit: "session",
    status: "pending",
    applied_at: "2026-12-01T08:00:00Z",
    updated_at: "2026-12-01T08:00:00Z",
    selected_at: null,
    closed_by_assignment_id: null,
    can_withdraw: true,
    engagement_id: null,
    engagement_status: null,
    class_summary: {
      title: "Toán 12 Thủ Đức",
      subject: "Toán",
      additional_subjects: [],
      grade: "grade_12",
      learning_mode: "in_person",
      public_street: "Võ Văn Ngân",
      district: "Thủ Đức",
      public_area: "TP. Hồ Chí Minh",
      schedule_type: "fixed",
      sessions_per_week: 2,
      session_minutes: 90,
      budget: 250000,
      price_unit: "session",
      four_week_estimate_vnd: 2000000,
      status: "available",
      recruitment_paused: false,
    },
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

describe("MyApplicationsList private list cache & safety", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
    clearPrivateListCache();
    authState.user = { id: "tutor-a", email: "tutor-a@test.local" };
    authState.profile = {
      id: "tutor-a",
      email: "tutor-a@test.local",
      display_name: "Gia sư A",
      contact_phone: "0908887777",
      avatar_url: "",
      is_parent: true,
      is_tutor: true,
      is_admin: false,
      active_role: "tutor",
    };
    authState.mode = "tutor";
    authState.isTutor = true;
    authState.isLoading = false;
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    clearPrivateListCache();
  });

  test("reuses brief in-memory cache on return without storage, always refreshes, and blocks stale withdraw/provision actions", async () => {
    const pendingApp = makeApplication();
    const selectedApp = makeApplication({
      id: "app-selected-1",
      request_id: "req-222222",
      status: "selected",
      can_withdraw: false,
      class_summary: {
        ...makeApplication().class_summary,
        title: "Lý 11 cần khởi tạo kết nối",
      },
    });

    fetchMyApplicationsMock.mockResolvedValueOnce([pendingApp, selectedApp]);
    const first = render(<MyApplicationsList />);
    expect(screen.getByText("Đang tải danh sách đơn ứng tuyển của bạn...")).toBeInTheDocument();

    expect(await screen.findByText("Toán 12 Thủ Đức")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Rút đơn ứng tuyển" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Khởi tạo kết nối lớp học" })).toBeEnabled();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
    first.unmount();

    const refreshDef = deferred<TutorApplicationItem[]>();
    fetchMyApplicationsMock.mockReturnValueOnce(refreshDef.promise);

    render(<MyApplicationsList />);
    expect(screen.queryByText("Đang tải danh sách đơn ứng tuyển của bạn...")).toBeNull();
    expect(screen.getByText("Toán 12 Thủ Đức")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Rút đơn ứng tuyển" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Khởi tạo kết nối lớp học" })).toBeDisabled();
    expect(fetchMyApplicationsMock).toHaveBeenCalledTimes(2);

    await act(async () => {
      refreshDef.resolve([
        makeApplication({
          class_summary: { ...pendingApp.class_summary, title: "Toán 12 đã cập nhật" },
        }),
        selectedApp,
      ]);
    });

    expect(await screen.findByText("Toán 12 đã cập nhật")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Rút đơn ứng tuyển" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Khởi tạo kết nối lớp học" })).toBeEnabled();
  });

  test("isolates per account, role, isTutor, and session generation with zero flash and discards late responses", async () => {
    fetchMyApplicationsMock.mockResolvedValueOnce([
      makeApplication({
        id: "app-a",
        class_summary: { ...makeApplication().class_summary, title: "Đơn của Gia sư A" },
      }),
    ]);
    const view = render(<MyApplicationsList />);
    expect(await screen.findByText("Đơn của Gia sư A")).toBeInTheDocument();

    // Account switch A -> B while B's fetch is pending: zero flash of A
    const defB = deferred<TutorApplicationItem[]>();
    fetchMyApplicationsMock.mockReturnValueOnce(defB.promise);
    authState.user = { id: "tutor-b", email: "tutor-b@test.local" };
    authState.profile = { ...authState.profile, id: "tutor-b", email: "tutor-b@test.local" };
    view.rerender(<MyApplicationsList />);

    expect(screen.queryByText("Đơn của Gia sư A")).toBeNull();
    expect(screen.getByText("Đang tải danh sách đơn ứng tuyển của bạn...")).toBeInTheDocument();

    await act(async () => {
      defB.resolve([
        makeApplication({
          id: "app-b",
          tutor_id: "tutor-b",
          class_summary: { ...makeApplication().class_summary, title: "Đơn của Gia sư B" },
        }),
      ]);
    });
    expect(await screen.findByText("Đơn của Gia sư B")).toBeInTheDocument();

    // Switch to C (slow) then back to A with bumped session generation
    const slowC = deferred<TutorApplicationItem[]>();
    fetchMyApplicationsMock.mockReturnValueOnce(slowC.promise);
    authState.user = { id: "tutor-c", email: "tutor-c@test.local" };
    authState.profile = { ...authState.profile, id: "tutor-c", email: "tutor-c@test.local" };
    view.rerender(<MyApplicationsList />);
    expect(screen.queryByText("Đơn của Gia sư B")).toBeNull();

    bumpApiSessionGeneration();
    const freshA = deferred<TutorApplicationItem[]>();
    fetchMyApplicationsMock.mockReturnValueOnce(freshA.promise);
    authState.user = { id: "tutor-a", email: "tutor-a@test.local" };
    authState.profile = { ...authState.profile, id: "tutor-a", email: "tutor-a@test.local" };
    view.rerender(<MyApplicationsList />);

    expect(screen.queryByText("Đơn của Gia sư A")).toBeNull();
    expect(screen.getByText("Đang tải danh sách đơn ứng tuyển của bạn...")).toBeInTheDocument();

    // Late C response must be ignored
    await act(async () => {
      slowC.resolve([
        makeApplication({
          id: "app-c",
          tutor_id: "tutor-c",
          class_summary: { ...makeApplication().class_summary, title: "Đơn của C đến trễ" },
        }),
      ]);
    });
    expect(screen.queryByText("Đơn của C đến trễ")).toBeNull();

    await act(async () => {
      freshA.resolve([
        makeApplication({
          id: "app-a-new",
          class_summary: { ...makeApplication().class_summary, title: "Đơn A phiên mới" },
        }),
      ]);
    });
    expect(await screen.findByText("Đơn A phiên mới")).toBeInTheDocument();

    // Losing tutor mode or isTutor immediately clears tutor cards
    authState.mode = "learner";
    authState.profile = { ...authState.profile, active_role: "learner" };
    view.rerender(<MyApplicationsList />);
    expect(screen.queryByText("Đơn A phiên mới")).toBeNull();
    expect(screen.getByText("Cần chế độ Gia sư để xem đơn ứng tuyển")).toBeInTheDocument();

    authState.mode = "tutor";
    authState.isTutor = false;
    authState.profile = { ...authState.profile, active_role: "tutor", is_tutor: false };
    view.rerender(<MyApplicationsList />);
    expect(screen.queryByText("Đơn A phiên mới")).toBeNull();
    expect(screen.getByRole("link", { name: "Trạng thái xác minh" })).toBeInTheDocument();
  });

  test("invalidates cache on withdraw and provision mutations and ignores late mutation completions", async () => {
    const user = userEvent.setup();
    const pendingApp = makeApplication({ id: "app-w", class_summary: { ...makeApplication().class_summary, title: "Lớp rút đơn" } });
    const withdrawnApp = { ...pendingApp, status: "withdrawn" as const, can_withdraw: false };

    fetchMyApplicationsMock.mockResolvedValueOnce([pendingApp]);
    withdrawApplicationMock.mockResolvedValueOnce({ application_id: "app-w", status: "withdrawn" });
    fetchMyApplicationsMock.mockResolvedValueOnce([withdrawnApp]);

    const first = render(<MyApplicationsList />);
    expect(await screen.findByText("Lớp rút đơn")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Rút đơn ứng tuyển" }));
    await user.click(screen.getByRole("button", { name: "Xác nhận rút đơn" }));

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("Đã rút đơn ứng tuyển");
    });

    // Provision mutation invalidates cache before navigating away
    first.unmount();
    clearPrivateListCache();
    const selectedApp = makeApplication({
      id: "app-p",
      status: "selected",
      can_withdraw: false,
      class_summary: { ...makeApplication().class_summary, title: "Lớp khởi tạo" },
    });
    fetchMyApplicationsMock.mockResolvedValueOnce([selectedApp]);
    apiFetchMock.mockResolvedValueOnce({ engagement_id: "eng-99" });

    const second = render(<MyApplicationsList />);
    expect(await screen.findByText("Lớp khởi tạo")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Khởi tạo kết nối lớp học" }));

    await waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith("/transactions/eng-99");
    });
    second.unmount();

    // Returning after provision must NOT show stale cached selected card without engagement_id
    const postProvisionDef = deferred<TutorApplicationItem[]>();
    fetchMyApplicationsMock.mockReturnValueOnce(postProvisionDef.promise);
    const third = render(<MyApplicationsList />);
    expect(screen.getByText("Đang tải danh sách đơn ứng tuyển của bạn...")).toBeInTheDocument();
    expect(screen.queryByText("Lớp khởi tạo")).toBeNull();
    await act(async () => {
      postProvisionDef.resolve([{ ...selectedApp, engagement_id: "eng-99", engagement_status: "selected" }]);
    });
    expect(await screen.findByRole("link", { name: "Xem kết nối lớp học" })).toHaveAttribute(
      "href",
      "/transactions/eng-99",
    );
    third.unmount();

    // Late withdraw completion after account switch must not update new account
    clearPrivateListCache();
    fetchMyApplicationsMock.mockResolvedValueOnce([pendingApp]);
    const fourth = render(<MyApplicationsList />);
    expect(await screen.findByText("Lớp rút đơn")).toBeInTheDocument();

    const lateWithdrawDef = deferred<{ application_id: string; status: "withdrawn" }>();
    withdrawApplicationMock.mockReturnValueOnce(lateWithdrawDef.promise);
    await user.click(screen.getByRole("button", { name: "Rút đơn ứng tuyển" }));
    await user.click(screen.getByRole("button", { name: "Xác nhận rút đơn" }));

    fetchMyApplicationsMock.mockResolvedValueOnce([
      makeApplication({
        id: "app-b-only",
        tutor_id: "tutor-b",
        class_summary: { ...makeApplication().class_summary, title: "Đơn riêng của B" },
      }),
    ]);
    authState.user = { id: "tutor-b", email: "tutor-b@test.local" };
    authState.profile = { ...authState.profile, id: "tutor-b", email: "tutor-b@test.local" };
    fourth.rerender(<MyApplicationsList />);
    expect(await screen.findByText("Đơn riêng của B")).toBeInTheDocument();

    await act(async () => {
      lateWithdrawDef.resolve({ application_id: "app-w", status: "withdrawn" });
    });
    expect(screen.queryByText(/Đã rút đơn ứng tuyển/)).toBeNull();
    expect(screen.getByText("Đơn riêng của B")).toBeInTheDocument();
  });

  test("expires cache after TTL and handles background refresh failure safely", async () => {
    let now = 2_000_000;
    vi.spyOn(Date, "now").mockImplementation(() => now);

    fetchMyApplicationsMock.mockResolvedValueOnce([
      makeApplication({ id: "app-ttl", class_summary: { ...makeApplication().class_summary, title: "Đơn kiểm tra TTL" } }),
    ]);
    const first = render(<MyApplicationsList />);
    expect(await screen.findByText("Đơn kiểm tra TTL")).toBeInTheDocument();
    first.unmount();

    // Within TTL, background refresh fails with 503 -> alert shown, stale action remains disabled
    fetchMyApplicationsMock.mockRejectedValueOnce(new TuitionApiError(503, "Dịch vụ tạm gián đoạn"));
    const second = render(<MyApplicationsList />);
    expect(screen.getByText("Đơn kiểm tra TTL")).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent("Dịch vụ tạm gián đoạn");
    expect(screen.getByRole("button", { name: "Rút đơn ứng tuyển" })).toBeDisabled();

    // Retry fails with 403 -> cached cards cleared immediately
    fetchMyApplicationsMock.mockRejectedValueOnce(new TuitionApiError(403, "Không có quyền truy cập"));
    await userEvent.setup().click(screen.getByRole("button", { name: "Thử lại" }));
    await waitFor(() => {
      expect(screen.queryByText("Đơn kiểm tra TTL")).toBeNull();
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Không có quyền truy cập");
    second.unmount();

    // Repopulate and expire TTL
    fetchMyApplicationsMock.mockResolvedValueOnce([
      makeApplication({ id: "app-ttl-2", class_summary: { ...makeApplication().class_summary, title: "Đơn TTL mới" } }),
    ]);
    const third = render(<MyApplicationsList />);
    expect(await screen.findByText("Đơn TTL mới")).toBeInTheDocument();
    third.unmount();

    now += PRIVATE_LIST_CACHE_TTL_MS + 1;
    const expiredDef = deferred<TutorApplicationItem[]>();
    fetchMyApplicationsMock.mockReturnValueOnce(expiredDef.promise);
    render(<MyApplicationsList />);
    expect(screen.getByText("Đang tải danh sách đơn ứng tuyển của bạn...")).toBeInTheDocument();
    expect(screen.queryByText("Đơn TTL mới")).toBeNull();
    await act(async () => {
      expiredDef.resolve([]);
    });
  });
});
