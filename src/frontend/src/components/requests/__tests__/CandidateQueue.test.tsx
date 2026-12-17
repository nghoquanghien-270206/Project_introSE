import React from "react";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";

const switchModeMock = vi.fn();

const authState = {
  user: { id: "admin-1", email: "admin@test.local" },
  profile: {
    id: "admin-1",
    email: "admin@test.local",
    display_name: "Quản trị viên",
    is_tutor: false,
    is_admin: true,
    active_role: "learner" as "learner" | "tutor",
  },
  mode: "learner" as "learner" | "tutor",
  isTutor: false,
  isAdmin: true,
  isLoading: false,
  switchMode: switchModeMock,
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => "/requests/req-1/applications",
  useSearchParams: () => new URLSearchParams(),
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

vi.mock("@/lib/supabase", () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({
        data: { session: { access_token: "test-jwt-token" } },
      }),
    },
  },
}));

const fetchCandidateQueueMock = vi.fn();
const selectCandidateMock = vi.fn();
const fetchAdminTuitionQueueMock = vi.fn();

vi.mock("@/lib/tuition/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/tuition/api")>("@/lib/tuition/api");
  return {
    ...actual,
    fetchCandidateQueue: (...args: unknown[]) => fetchCandidateQueueMock(...args),
    selectCandidate: (...args: unknown[]) => selectCandidateMock(...args),
    fetchAdminTuitionQueue: (...args: unknown[]) => fetchAdminTuitionQueueMock(...args),
  };
});

import { TuitionApiError } from "@/lib/tuition/api";
import { AdminCandidateSelectionPortal } from "@/components/admin/selections/AdminCandidateSelectionPortal";
import { CandidateQueueView } from "../CandidateQueueView";
import type { CandidateQueueResponse } from "@/lib/tuition/constants";

function makeQueue(overrides: Partial<CandidateQueueResponse> = {}): CandidateQueueResponse {
  return {
    request_id: "req-1",
    request_title: "Toán 12 ôn thi THPT",
    request_subject: "Toán",
    request_grade: "grade_12",
    request_learning_mode: "in_person",
    request_schedule_type: "fixed",
    request_sessions_per_week: 2,
    request_session_minutes: 90,
    request_budget: 250000,
    request_price_unit: "session",
    request_four_week_estimate_vnd: 2000000,
    request_status: "available",
    request_public_location: "Nguyễn Văn Cừ, Quận 5",
    request_schedule_slots: [
      { day_of_week: "tuesday", start_time: "18:30", end_time: "20:00" },
    ],
    has_active_selection: false,
    selected_application_id: null,
    engagement_id: null,
    engagement_status: null,
    released_contact: null,
    items: [
      {
        id: "app-a",
        request_id: "req-1",
        tutor_id: "tutor-a",
        tutor_profile_id: "tp-a",
        tutor_display_name: "Gia sư Lan",
        tutor_avatar_url: null,
        tutor_school: "ĐH Sư Phạm",
        tutor_subjects: ["Toán"],
        tutor_areas: ["Quận 5"],
        note: "Kinh nghiệm 4 năm",
        proposed_rate: 250000,
        proposed_rate_unit: "session",
        status: "pending",
        applied_at: "2026-11-30T08:00:00Z",
        updated_at: "2026-11-30T08:00:00Z",
        selected_at: null,
      },
      {
        id: "app-b",
        request_id: "req-1",
        tutor_id: "tutor-b",
        tutor_profile_id: "tp-b",
        tutor_display_name: "Thầy Hưng",
        tutor_avatar_url: null,
        tutor_school: "ĐH Bách Khoa",
        tutor_subjects: ["Toán"],
        tutor_areas: ["Quận 5"],
        note: "Dự phòng",
        proposed_rate: null,
        proposed_rate_unit: "session",
        status: "pending",
        applied_at: "2026-11-30T09:00:00Z",
        updated_at: "2026-11-30T09:00:00Z",
        selected_at: null,
      },
    ],
    ...overrides,
  };
}

describe("T034: CandidateQueueView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.mode = "learner";
    authState.isAdmin = true;
    authState.profile.is_admin = true;
  });

  test("Admin mode renders selection Dialog warning on reserve/contact/trial, handles 409 stale conflict reload, and displays in_trial/assigned states honestly", async () => {
    fetchCandidateQueueMock
      .mockResolvedValueOnce(makeQueue())
      .mockResolvedValueOnce(
        makeQueue({
          has_active_selection: true,
          selected_application_id: "app-a",
          items: [
            {
              ...makeQueue().items[0],
              status: "selected",
            },
            makeQueue().items[1],
          ],
        }),
      );

    selectCandidateMock.mockRejectedValueOnce(
      new TuitionApiError(409, "Yêu cầu học này đã có ứng viên được chọn. Đang tải lại hàng đợi."),
    );

    const user = userEvent.setup();
    const { container, rerender } = render(<CandidateQueueView requestId="req-1" isAdminMode />);
    expect(container.querySelectorAll("main").length).toBe(0);

    await waitFor(() => {
      expect(screen.getByText("Gia sư Lan")).toBeInTheDocument();
    });

    const profileLinks = screen.getAllByRole("link", { name: "Xem hồ sơ công khai" });
    expect(profileLinks[0]).toHaveAttribute(
      "href",
      "/tutors/tp-a?from=admin-selections&requestId=req-1",
    );

    // Click Chọn gia sư -> inspect modal warning text
    await user.click(screen.getAllByRole("button", { name: /Chọn gia sư/ })[0]);
    expect(
      screen.getByText(/chưa giao lớp, chưa mở khóa liên hệ trả phí và chưa đặt lịch học thử/i),
    ).toBeInTheDocument();
    expect(screen.getByText(/giữ các ứng viên còn lại ở trạng thái/i)).toBeInTheDocument();

    // Confirm triggers 409 stale conflict -> reloads queue cleanly and displays stale banner
    await user.click(screen.getByRole("button", { name: "Xác nhận chọn gia sư" }));
    await waitFor(() => {
      expect(
        screen.getByText("Yêu cầu học này đã có ứng viên được chọn. Đang tải lại hàng đợi."),
      ).toBeInTheDocument();
    });
    expect(screen.getByText(/Đã chọn Gia sư Lan/)).toBeInTheDocument();
    // Reserve candidate remains Đang chờ, with no Chọn gia sư button remaining
    expect(screen.getByText("Đang chờ")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Chọn gia sư" })).toBeNull();

    // Read-only in_trial state keeps reserve waiting ('Đang chờ · Dự phòng')
    fetchCandidateQueueMock.mockResolvedValueOnce(
      makeQueue({
        request_status: "in_trial",
        has_active_selection: true,
        selected_application_id: "app-a",
        items: [
          { ...makeQueue().items[0], status: "trial_scheduled" },
          { ...makeQueue().items[1], status: "pending" },
        ],
      }),
    );
    rerender(<CandidateQueueView requestId="req-trial" isAdminMode />);
    await waitFor(() => {
      expect(screen.getByText("Đang học thử · Giữ ứng viên dự phòng")).toBeInTheDocument();
    });
    expect(screen.getByText("Đang chờ · Dự phòng")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Chọn gia sư" })).toBeNull();

    // Read-only assigned state shows closed reserve badge and zero payment/contact-bypass actions
    fetchCandidateQueueMock.mockResolvedValueOnce(
      makeQueue({
        request_status: "assigned",
        has_active_selection: true,
        selected_application_id: "app-a",
        items: [
          { ...makeQueue().items[0], status: "assigned" },
          { ...makeQueue().items[1], status: "closed_unselected" },
        ],
      }),
    );
    rerender(<CandidateQueueView requestId="req-2" isAdminMode />);
    await waitFor(() => {
      expect(screen.getByText("Đã đóng · Lớp đã giao")).toBeInTheDocument();
    });
    expect(screen.queryByRole("button", { name: "Chọn gia sư" })).toBeNull();

    // Paused recruitment banner blocks selection and provides link to /bookings
    fetchCandidateQueueMock.mockResolvedValueOnce(
      makeQueue({
        request_status: "available",
        request_recruitment_paused_at: "2026-12-01T00:00:00Z",
        request_recruitment_pause_reason: "Tạm dừng sau tranh chấp trước khi bắt đầu",
        has_active_selection: false,
        selected_application_id: null,
      }),
    );
    rerender(<CandidateQueueView requestId="req-paused" isAdminMode />);
    await waitFor(() => {
      expect(screen.getByText("Đang tạm dừng tuyển gia sư")).toBeInTheDocument();
    });
    expect(screen.getByRole("link", { name: "Kiểm tra tranh chấp / mở lại tại Quản trị" })).toHaveAttribute(
      "href",
      "/admin?view=disputes",
    );
    expect(screen.queryByRole("link", { name: "Mở lại tuyển gia sư tại Lịch học" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Chọn gia sư" })).toBeNull();
  });

  test("Learner mode is strictly read-only, shows non-contradictory copy, and never renders Chọn gia sư controls", async () => {
    authState.isAdmin = false;
    authState.profile.is_admin = false;
    authState.mode = "learner";
    fetchCandidateQueueMock.mockResolvedValueOnce(makeQueue());

    render(<CandidateQueueView requestId="req-1" />);

    await waitFor(() => {
      expect(screen.getByText("Gia sư Lan")).toBeInTheDocument();
    });
    expect(screen.getByText(/Chế độ theo dõi kết quả:/)).toBeInTheDocument();
    expect(screen.getByText(/Quản trị viên sẽ xem xét hồ sơ và chọn 1 gia sư phù hợp/)).toBeInTheDocument();
    expect(screen.queryByText(/Chọn 1 gia sư phù hợp;/)).toBeNull();
    expect(screen.queryByRole("button", { name: /Chọn gia sư/ })).toBeNull();
    expect(screen.getAllByRole("link", { name: "Xem hồ sơ công khai" })[0]).toHaveAttribute(
      "href",
      "/tutors/tp-a?from=applications&requestId=req-1",
    );
  });

  test("Translates raw selection_expired pause reason to Vietnamese and lets Admin reopen with Learner consent", async () => {
    authState.isAdmin = true;
    authState.profile.is_admin = true;
    authState.mode = "learner";

    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ engagement_id: "eng-paused-1", status: "available" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    const prevFetch = globalThis.fetch;
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    try {
      fetchCandidateQueueMock
        .mockResolvedValueOnce(
          makeQueue({
            request_id: "req-expired-raw",
            request_status: "available",
            request_recruitment_paused_at: "2026-12-07T08:00:00Z",
            request_recruitment_pause_reason: "selection_expired",
            reopenable_engagement_id: "eng-paused-1",
            has_active_selection: false,
            selected_application_id: null,
          }),
        )
        .mockResolvedValueOnce(
          makeQueue({
            request_id: "req-expired-raw",
            request_status: "available",
            request_recruitment_paused_at: null,
            request_recruitment_pause_reason: "",
            reopenable_engagement_id: null,
            has_active_selection: false,
            selected_application_id: null,
          }),
        );

      const user = userEvent.setup();
      render(<CandidateQueueView requestId="req-expired-raw" isAdminMode />);

      expect(
        await screen.findByText(/Ứng viên được chọn trước đó đã quá hạn 24 giờ mở thanh toán/i),
      ).toBeInTheDocument();
      expect(screen.queryByText(/\bselection_expired\b/)).toBeNull();

      await user.click(screen.getByRole("button", { name: "Mở lại tuyển gia sư" }));
      await user.click(
        screen.getByRole("checkbox", {
          name: /Tôi xác nhận người học đã đồng ý mở lại tuyển gia sư cho yêu cầu học này/i,
        }),
      );
      await user.click(screen.getByRole("button", { name: "Xác nhận mở lại tuyển" }));

      await waitFor(() => {
        expect(fetchMock).toHaveBeenCalledTimes(1);
      });
      expect(String(fetchMock.mock.calls[0][0])).toContain("/api/bookings/engagements/eng-paused-1/reopen");
      expect(
        await screen.findByText(/Đã mở lại tuyển gia sư theo xác nhận của người học/i),
      ).toBeInTheDocument();
    } finally {
      globalThis.fetch = prevFetch;
    }
  });

  test("B7: CandidateQueueView & AdminCandidateSelectionPortal highlight preferred tutor summary and matching applicant badge while keeping UC-16 Admin-only", async () => {
    authState.isAdmin = true;
    authState.profile.is_admin = true;
    authState.mode = "learner";

    const nominatedQueue = makeQueue({
      preferred_tutor_profile_id: "tp-a",
      preferred_tutor: {
        profile_id: "tp-a",
        display_name: "Gia sư Lan",
        avatar_url: "",
      },
      items: [
        { ...makeQueue().items[0], is_preferred_tutor: true },
        { ...makeQueue().items[1], is_preferred_tutor: false },
      ],
    });
    fetchCandidateQueueMock.mockResolvedValueOnce(nominatedQueue);

    const { unmount } = render(<CandidateQueueView requestId="req-1" isAdminMode />);
    await screen.findByText("Gia sư người học đề xuất:");
    expect(screen.getByRole("link", { name: "Gia sư Lan" })).toHaveAttribute(
      "href",
      "/tutors/tp-a?from=admin-selections&requestId=req-1",
    );
    const badges = screen.getAllByTestId("preferred-tutor-applicant-badge");
    expect(badges).toHaveLength(1);
    expect(badges[0]).toHaveTextContent("Người học đề xuất");
    expect(screen.getAllByRole("button", { name: /Chọn gia sư/ })).toHaveLength(2);
    unmount();

    // Admin portal request list also renders Người học đề xuất meta line
    fetchAdminTuitionQueueMock.mockResolvedValueOnce([
      {
        id: "req-1",
        user_id: "learner-1",
        title: "Toán 12 ôn thi THPT",
        subject: "Toán",
        grade: "grade_12",
        learning_mode: "in_person",
        schedule_type: "fixed",
        sessions_per_week: 2,
        session_minutes: 90,
        budget: 250000,
        price_unit: "session",
        four_week_estimate_vnd: 2000000,
        status: "available",
        public_location: "Quận 5",
        application_count: 2,
        pending_count: 2,
        has_active_selection: false,
        preferred_tutor_profile_id: "tp-a",
        preferred_tutor: { profile_id: "tp-a", display_name: "Gia sư Lan", avatar_url: "" },
        created_at: "2026-12-01T08:00:00Z",
      },
    ]);
    render(<AdminCandidateSelectionPortal />);
    expect(await screen.findByText(/Người học đề xuất: Gia sư Lan/)).toBeInTheDocument();
  });

  test("admin filters ignore an older failure", async () => {
    let fail!: (err: Error) => void;
    fetchAdminTuitionQueueMock.mockImplementationOnce(() => new Promise((_, reject) => { fail = reject; }))
      .mockResolvedValueOnce([]);
    render(<AdminCandidateSelectionPortal />);
    const user = userEvent.setup();
    await user.click(screen.getByRole("tab", { name: "Tất cả" }));
    await screen.findByText("Không có lớp học nào ở trạng thái này.");
    await act(async () => fail(new Error("Old filter failed")));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("tabpanel")).toHaveAccessibleName("Tất cả");
    expect(fetchAdminTuitionQueueMock).toHaveBeenCalledTimes(2);
  });

  test("admin arrow focus never fetches until activation", async () => {
    fetchAdminTuitionQueueMock.mockResolvedValue([]);
    render(<AdminCandidateSelectionPortal />);
    const user = userEvent.setup();
    await screen.findByText("Không có lớp học nào ở trạng thái này.");
    screen.getByRole("tab", { name: "Đang tuyển" }).focus();
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Tất cả" })).toHaveFocus();
    expect(fetchAdminTuitionQueueMock).toHaveBeenCalledTimes(1);
    await user.keyboard("{Enter}");
    expect(screen.getByRole("tabpanel")).toHaveAccessibleName("Tất cả");
    expect(fetchAdminTuitionQueueMock).toHaveBeenCalledTimes(2);
  });

  test("AV-PA5-004: 10s Admin polling detects withdrawn -> pending status drift (same count) and pauses while modal open", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      authState.isAdmin = true;
      authState.profile.is_admin = true;
      authState.mode = "learner";

      const initialQueue = makeQueue({
        items: [
          { ...makeQueue().items[0], status: "withdrawn", note: "Rút trước", updated_at: "2026-12-10T08:00:00Z" },
          makeQueue().items[1],
        ],
      });
      const reappliedQueue = makeQueue({
        items: [
          { ...makeQueue().items[0], status: "pending", note: "Ứng tuyển lại", updated_at: "2026-12-12T08:05:00Z" },
          makeQueue().items[1],
        ],
      });

      fetchCandidateQueueMock
        .mockResolvedValueOnce(initialQueue)
        .mockResolvedValue(reappliedQueue);

      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const { unmount } = render(<CandidateQueueView requestId="req-1" isAdminMode />);
      await screen.findByText("Gia sư Lan");
      expect(screen.getByText("Đã rút đơn")).toBeInTheDocument();

      // Open selection modal -> polling tick at 10s MUST be suppressed while modal is open
      await user.click(screen.getAllByRole("button", { name: /Chọn gia sư/ })[0]);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10_500);
      });
      expect(fetchCandidateQueueMock).toHaveBeenCalledTimes(1);

      // Close modal -> next 10s tick detects same-ID/same-count withdrawn -> pending transition
      await user.click(screen.getByRole("button", { name: "Quay lại" }));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10_500);
      });
      expect(await screen.findByTestId("admin-queue-update-banner")).toBeInTheDocument();

      // Clicking "Cập nhật danh sách" merges fresh applicant state in place
      await user.click(screen.getByRole("button", { name: "Cập nhật danh sách" }));
      expect(screen.queryByTestId("admin-queue-update-banner")).toBeNull();
      expect(screen.getByText("“Ứng tuyển lại”")).toBeInTheDocument();
      expect(screen.getAllByRole("button", { name: /Chọn gia sư/ })).toHaveLength(2);
      unmount();

      // Portal index list also polls every 10s cleanly
      const listV1 = [
        {
          id: "req-1",
          user_id: "learner-1",
          title: "Toán 12 ôn thi THPT",
          subject: "Toán",
          grade: "grade_12" as const,
          learning_mode: "in_person" as const,
          schedule_type: "fixed" as const,
          sessions_per_week: 2,
          session_minutes: 90,
          budget: 250000,
          price_unit: "session" as const,
          four_week_estimate_vnd: 2000000,
          status: "available" as const,
          public_location: "Quận 5",
          application_count: 2,
          pending_count: 1,
          has_active_selection: false,
          created_at: "2026-12-01T08:00:00Z",
        },
      ];
      const listV2 = [{ ...listV1[0], pending_count: 2 }];
      fetchAdminTuitionQueueMock.mockResolvedValueOnce(listV1).mockResolvedValue(listV2);

      render(<AdminCandidateSelectionPortal />);
      await screen.findByText(/1 đang chờ/);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10_500);
      });
      expect(await screen.findByTestId("admin-selection-list-update-banner")).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: "Cập nhật danh sách" }));
      expect(screen.getByText(/2 đang chờ/)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  test("DEF-AV-05: Admin selection card header keeps status pills pinned top-right beside long titles and locations", async () => {
    authState.isAdmin = true;
    authState.profile.is_admin = true;
    authState.mode = "learner";

    fetchAdminTuitionQueueMock.mockResolvedValueOnce([
      {
        id: "4f667d00-0000-4000-8000-000000000001",
        user_id: "learner-1",
        title: "[Test #50] Gia sư IELTS Người đi làm / Học thêm - Tổng ôn 4 kỹ năng IELTS 7.0+ chuẩn bị du học (Online)",
        subject: "IELTS",
        grade: "other",
        learning_mode: "in_person",
        schedule_type: "fixed",
        sessions_per_week: 2,
        session_minutes: 90,
        budget: 250000,
        price_unit: "session",
        four_week_estimate_vnd: 2000000,
        status: "available",
        public_location: "Đường Nguyễn Văn Cừ, Phường 4, Quận 5, TP. Hồ Chí Minh",
        application_count: 2,
        pending_count: 2,
        has_active_selection: false,
        created_at: "2026-12-12T08:00:00Z",
      },
      {
        id: "247d4c00-0000-4000-8000-000000000002",
        user_id: "learner-2",
        title: "Lớp Toán nâng cao tạm dừng do hết hạn 24 giờ thanh toán",
        subject: "Toán",
        grade: "grade_10",
        learning_mode: "online",
        schedule_type: "fixed",
        sessions_per_week: 2,
        session_minutes: 90,
        budget: 200000,
        price_unit: "session",
        four_week_estimate_vnd: 1600000,
        status: "available",
        recruitment_paused_at: "2026-12-17T07:12:00Z",
        public_location: "Trực tuyến (Online)",
        application_count: 1,
        pending_count: 1,
        has_active_selection: true,
        created_at: "2026-12-16T07:12:00Z",
      },
    ]);

    render(<AdminCandidateSelectionPortal />);
    const longTitleHeading = await screen.findByRole("heading", {
      name: /Tổng ôn 4 kỹ năng IELTS 7\.0\+/,
    });
    const firstCard = longTitleHeading.closest("article");
    expect(firstCard).not.toBeNull();
    const headerRow = firstCard!.firstElementChild as HTMLElement;
    expect(headerRow.className).toContain("flex");
    expect(headerRow.className).toContain("justify-between");
    expect(headerRow.className).not.toContain("flex-wrap");

    const titleColumn = longTitleHeading.parentElement as HTMLElement;
    expect(titleColumn.className).toContain("min-w-0");
    expect(titleColumn.className).toContain("flex-1");

    const recruitingPill = within(firstCard!).getByText("Đang tuyển");
    expect(recruitingPill.className).toContain("shrink-0");
    expect(recruitingPill.className).toContain("whitespace-nowrap");
    expect(recruitingPill.parentElement?.className).toContain("shrink-0");

    const pausedHeading = screen.getByRole("heading", {
      name: /Lớp Toán nâng cao tạm dừng/,
    });
    const secondCard = pausedHeading.closest("article");
    expect(secondCard).not.toBeNull();
    const pausedPill = within(secondCard!).getByText("Đang tạm dừng tuyển");
    const activeSelectionPill = within(secondCard!).getByText("Đã có gia sư được chọn");
    expect(pausedPill.className).toContain("shrink-0");
    expect(activeSelectionPill.className).toContain("shrink-0");
    expect(pausedPill.parentElement?.className).toContain("items-end");
  });

  test("omits raw engagement UUID from selection banner and selected summary box", async () => {
    authState.isAdmin = true;
    authState.profile.is_admin = true;
    authState.mode = "learner";
    const rawEngagementUuid = "2fbb0d29-ad62-4da7-8849-77f1fb9d9546";

    fetchCandidateQueueMock
      .mockResolvedValueOnce(makeQueue())
      .mockResolvedValueOnce(
        makeQueue({
          has_active_selection: true,
          selected_application_id: "app-a",
          engagement_id: rawEngagementUuid,
          engagement_status: "selected",
          items: [
            { ...makeQueue().items[0], status: "selected" },
            { ...makeQueue().items[1], status: "pending" },
          ],
        }),
      );
    selectCandidateMock.mockResolvedValueOnce({
      engagement_id: rawEngagementUuid,
    });

    const user = userEvent.setup();
    render(<CandidateQueueView requestId="req-1" isAdminMode />);
    await screen.findByText("Gia sư Lan");

    await user.click(screen.getAllByRole("button", { name: /Chọn gia sư/ })[0]);
    await user.click(screen.getByRole("button", { name: "Xác nhận chọn gia sư" }));

    expect(
      await screen.findByText(
        "Đã chọn gia sư Gia sư Lan. Các ứng viên còn lại vẫn giữ ở hàng đợi dự phòng.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/Đã chọn Gia sư Lan · Chờ gia sư hoàn tất các bước nhận lớp/)).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(rawEngagementUuid, "i"))).toBeNull();
    expect(screen.queryByText(/Mã phiên kết nối|mã kết nối/i)).toBeNull();
  });
});
