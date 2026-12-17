import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const routerPushMock = vi.fn();
const pushToastMock = vi.fn();
let currentAdminView = "disputes";

const authState = {
  user: { id: "user-1", email: "user@test.local" },
  profile: {
    id: "user-1",
    email: "user@test.local",
    display_name: "Người dùng Test",
    is_tutor: true,
    active_role: "tutor" as "learner" | "tutor",
  },
  mode: "tutor" as "learner" | "tutor",
  isTutor: true,
  isAdmin: true,
  isLoading: false,
  switchMode: vi.fn(),
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: routerPushMock, refresh: vi.fn() }),
  usePathname: () => "/support/new",
  useSearchParams: () => new URLSearchParams(`view=${currentAdminView}`),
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

vi.mock("@/components/ui/ToastHost", () => ({
  useToast: () => ({ pushToast: pushToastMock }),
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

import { ApiClientError } from "@/lib/apiClient";
import { InsuranceEstimatorView } from "@/components/transactions/InsuranceEstimatorView";
import { TicketDetailView } from "@/components/support/TicketDetailView";
import { TicketFormStepper } from "@/components/support/TicketFormStepper";
import { ScheduleReportForm } from "@/components/bookings/ScheduleReportForm";
import { AdminDisputeDetail } from "@/components/admin/disputes/AdminDisputeDetail";
import { AdminDisputeQueue } from "@/components/admin/disputes/AdminDisputeQueue";

describe("Admin queue search", () => {
  const response = (summary: string, total = 21) => Response.json({
    items: [{ case_id: "case-1234", item_kind: "ticket", category: "general", status: "pending",
      created_at: "2026-12-10T08:00:00Z", summary }],
    total,
  });
  const fetchMock = vi.fn<typeof fetch>();
  const advance = async (ms = 0) => {
    await act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  };
  const change = (value: string) => fireEvent.change(screen.getByRole("searchbox"), { target: { value } });
  const enter = () => fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Enter" });
  const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

  beforeEach(() => {
    vi.useFakeTimers();
    sessionStorage.clear();
    currentAdminView = "disputes";
    vi.stubGlobal("fetch", fetchMock.mockReset().mockImplementation(async () => response("Initial")));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test.each(["disputes", "transactions", "payouts"])("GET failure on %s is not an empty result", async (view) => {
    currentAdminView = view === "disputes" ? "disputes" : "transactions";
    fetchMock.mockImplementation(async () => new Response(null, { status: 500 }));
    render(<AdminDisputeQueue />);
    if (view === "payouts") click("Tài khoản nhận hoàn của gia sư");
    await advance();
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText(/khớp bộ lọc|phù hợp bộ lọc|Không có tài khoản|Chưa có hồ sơ|Chưa có giao dịch/)).toBeNull();
    fetchMock.mockResolvedValueOnce(Response.json({ items: [], total: 0 }));
    click("Làm mới dữ liệu");
    await advance();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText(/Chưa có hồ sơ|Chưa có giao dịch|Không có tài khoản/)).toBeInTheDocument();
  });

  test.each(["disputes", "transactions"] as const)("separates filtered and empty results on %s", async (view) => {
    currentAdminView = view;
    fetchMock.mockImplementation(async () => Response.json({ items: [], total: 0 }));
    render(<AdminDisputeQueue />);
    await advance();
    expect(screen.getByText(/Chưa có hồ sơ|Chưa có giao dịch/)).toBeInTheDocument();
    change("missing");
    expect(screen.queryByText(/Không tìm thấy|Chưa có hồ sơ|Chưa có giao dịch/)).toBeNull();
    await advance(300);
    expect(screen.getByText(/Không tìm thấy/)).toBeInTheDocument();
  });

  test("debounces six keystrokes, resets pagination and flushes Enter only once", async () => {
    render(<AdminDisputeQueue />);
    await advance();
    click("Sau");
    await advance();
    expect(fetchMock.mock.lastCall?.[0]).toContain("page=2");
    fetchMock.mockClear();
    for (let i = 1; i <= 6; i++) {
      change("abcdef".slice(0, i));
      await advance(150);
    }
    await advance(149);
    expect(fetchMock).not.toHaveBeenCalled();
    await advance(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.lastCall?.[0]).toContain("page=1&page_size=10&search=abcdef");
    change("next");
    enter();
    await advance();
    expect(fetchMock.mock.lastCall?.[0]).toContain("search=next");
    await advance(350);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    click("Làm mới dữ liệu");
    await advance();
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  test.each(["success", "error"])("ignores stale %s after newer results", async (outcome) => {
    // This transport deliberately completes even if the caller aborts.
    let finish!: (res: Response) => void;
    fetchMock.mockImplementationOnce(() => new Promise<Response>((resolve) => { finish = resolve; }));
    render(<AdminDisputeQueue />);
    await advance();
    change("new");
    enter();
    await advance();
    finish(outcome === "success" ? response("Old", 99) : new Response(null, { status: 500 }));
    await advance();
    expect(screen.getByText("Initial")).toBeInTheDocument();
    expect(screen.getByText(/21 hồ sơ/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("reset cancels pending text and stale completions cannot end loading", async () => {
    render(<AdminDisputeQueue />);
    await advance();
    const finishes: Array<(res: Response) => void> = [];
    fetchMock.mockImplementation(() => new Promise<Response>((resolve) => finishes.push(resolve)));
    change("first");
    enter();
    await advance();
    change("pending");
    click("Xóa bộ lọc");
    await advance(350);
    expect(finishes).toHaveLength(2);
    expect(fetchMock.mock.lastCall?.[0]).not.toContain("search=");
    finishes[0](response("Stale"));
    await advance();
    expect(screen.getByRole("button", { name: "Làm mới dữ liệu" })).toBeDisabled();
    finishes[1](response("Reset"));
    await advance();
    expect(screen.getByText("Reset")).toBeInTheDocument();
  });

  test("switching to payouts cancels the ledger timer and returning restores search", async () => {
    currentAdminView = "transactions";
    fetchMock.mockImplementation(async () => Response.json({ items: [], total: 0 }));
    render(<AdminDisputeQueue />);
    await advance();
    change("ledger");
    await advance(150);
    click("Tài khoản nhận hoàn của gia sư");
    await advance(500);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.lastCall?.[0]).toContain("/payout-accounts?status=pending");
    click("Danh sách dòng tiền & nghĩa vụ");
    await advance();
    expect(fetchMock.mock.lastCall?.[0]).toContain("search=ledger");
  });

  test("keeps the new error instead of showing old rows, then retries the current filter", async () => {
    render(<AdminDisputeQueue />);
    await advance();
    let finish!: (res: Response) => void;
    fetchMock.mockImplementationOnce(() => new Promise<Response>((resolve) => { finish = resolve; }));
    change("old");
    await advance(300);
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 500 }));
    change("current");
    await advance(300);
    finish(response("Stale"));
    await advance();
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText(/Initial|Stale|21 hồ sơ/)).toBeNull();
    click("Làm mới dữ liệu");
    await advance();
    expect(fetchMock.mock.lastCall?.[0]).toContain("search=current");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test.each(["tab", "filter"])("ignores late payout feedback after changing %s", async (change) => {
    currentAdminView = "transactions";
    let finish!: (res: Response) => void;
    fetchMock.mockResolvedValueOnce(Response.json({ items: [], total: 0 }))
      .mockResolvedValueOnce(Response.json({ items: [{
        id: "p1", tutor_display_name: "Test tutor", verification_status: "pending",
        created_at: "2026-12-10T08:00:00Z",
      }] }))
      .mockImplementationOnce(() => new Promise<Response>((resolve) => { finish = resolve; }))
      .mockImplementation(async () => Response.json({ items: [], total: 0 }));
    render(<AdminDisputeQueue />);
    await advance();
    click("Tài khoản nhận hoàn của gia sư");
    await advance();
    click("Xác minh tài khoản");
    await advance();
    if (change === "tab") click("Danh sách dòng tiền & nghĩa vụ");
    else fireEvent.change(document.getElementById("payout-account-filter")!, { target: { value: "verified" } });
    await advance();
    finish(change === "tab" ? Response.json({ id: "p1", verification_status: "verified" }) : new Response(null, { status: 500 }));
    await advance();
    expect(screen.queryByText(/Đã xác minh tài khoản nhận hoàn/)).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  test.each([0, 408, 503])("a lost review response (%i) requires a read before further action", async (status) => {
    currentAdminView = "transactions";
    const row = { id: "lost", tutor_display_name: "Review tutor", verification_status: "pending", created_at: "2026-12-10T08:00:00Z" };
    fetchMock.mockResolvedValueOnce(Response.json({ items: [], total: 0 }))
      .mockResolvedValueOnce(Response.json({ items: [row] }))
      .mockImplementationOnce(async () => {
        if (!status) throw new TypeError("connection lost");
        return new Response(null, { status });
      })
      .mockResolvedValueOnce(Response.json({ items: [row] }))
      .mockResolvedValueOnce(Response.json({ items: [] }))
      .mockResolvedValueOnce(Response.json({ items: [row] }))
      .mockResolvedValueOnce(Response.json({ items: [] }));
    render(<AdminDisputeQueue />);
    await advance();
    click("Tài khoản nhận hoàn của gia sư");
    await advance();
    click("Xác minh tài khoản");
    await advance();
    expect(screen.getByRole("button", { name: "Xác minh tài khoản" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Từ chối" })).toBeDisabled();
    click("Kiểm tra trạng thái");
    await advance();
    click("Danh sách dòng tiền & nghĩa vụ");
    await advance();
    expect(screen.queryByText(/Chưa xác định được kết quả duyệt/)).toBeNull();
    click("Tài khoản nhận hoàn của gia sư");
    await advance();
    expect(screen.getByRole("button", { name: "Xác minh tài khoản" })).toBeDisabled();
    click("Kiểm tra trạng thái");
    await advance();
    expect(screen.queryByText("Review tutor")).toBeNull();
    expect(fetchMock.mock.calls.filter(([, options]) => options?.method === "POST")).toHaveLength(1);
  });

  test.each(["timeout", "lost", "mismatched"])("keeps a %s payout decision locked across navigation until a terminal read", async (scenario) => {
    currentAdminView = "transactions";
    const row = { id: "pending-review", tutor_display_name: "Test tutor", verification_status: "pending", created_at: "2026-12-10T08:00:00Z" };
    let resolved = false;
    fetchMock.mockImplementation(async (url, options) => {
      if (options?.method === "POST") {
        if (scenario === "lost") throw new TypeError("response lost");
        if (scenario === "mismatched") return Response.json({ id: "different", verification_status: "verified" });
        return new Promise<Response>((_, reject) => {
          options.signal?.addEventListener("abort", () => reject(new DOMException("Timeout", "AbortError")));
        });
      }
      if (String(url).includes("/payout-accounts")) {
        return Response.json({ items: [resolved ? { ...row, verification_status: "verified" } : row] });
      }
      return Response.json({ items: [], total: 0 });
    });
    const first = render(<AdminDisputeQueue />);
    await advance();
    click("Tài khoản nhận hoàn của gia sư");
    await advance();
    const button = screen.getByRole("button", { name: "Xác minh tài khoản" });
    fireEvent.click(button);
    fireEvent.click(button);
    await advance();
    if (scenario === "timeout") await advance(30_000);
    expect(screen.getByRole("button", { name: "Kiểm tra trạng thái" })).toBeEnabled();
    first.unmount();
    render(<AdminDisputeQueue />);
    await advance();
    click("Tài khoản nhận hoàn của gia sư");
    await advance();
    expect(screen.getByRole("button", { name: "Xác minh tài khoản" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Từ chối" })).toBeDisabled();
    resolved = true;
    fireEvent.change(document.getElementById("payout-account-filter")!, { target: { value: "all" } });
    await advance();
    expect(screen.getByText("Đã xác minh", { selector: "span" })).toBeVisible();
    expect(screen.queryByRole("button", { name: "Kiểm tra trạng thái" })).toBeNull();
    expect(fetchMock.mock.calls.filter(([, options]) => options?.method === "POST")).toHaveLength(1);
  });

  test("reloads stale pending rows if a review completes after returning to payouts", async () => {
    currentAdminView = "transactions";
    const row = { id: "p1", tutor_display_name: "Review tutor", verification_status: "pending", created_at: "2026-12-10T08:00:00Z" };
    let finish!: (res: Response) => void;
    fetchMock.mockResolvedValueOnce(Response.json({ items: [], total: 0 }))
      .mockResolvedValueOnce(Response.json({ items: [row] }))
      .mockImplementationOnce(() => new Promise<Response>((resolve) => { finish = resolve; }))
      .mockResolvedValueOnce(Response.json({ items: [], total: 0 }))
      .mockResolvedValueOnce(Response.json({ items: [row] }))
      .mockResolvedValueOnce(Response.json({ items: [] }));
    render(<AdminDisputeQueue />);
    await advance();
    click("Tài khoản nhận hoàn của gia sư");
    await advance();
    click("Xác minh tài khoản");
    await advance();
    click("Danh sách dòng tiền & nghĩa vụ");
    await advance();
    click("Tài khoản nhận hoàn của gia sư");
    await advance();
    expect(screen.getByText("Review tutor")).toBeVisible();
    finish(Response.json({ id: "p1", verification_status: "verified" }));
    await advance();
    expect(screen.queryByText("Review tutor")).toBeNull();
    expect(screen.queryByText(/Đã xác minh tài khoản nhận hoàn/)).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(6);
  });

  test("ignores an in-flight ledger error and refreshes pending payouts after approval", async () => {
    currentAdminView = "transactions";
    let finish!: (res: Response) => void;
    fetchMock.mockImplementationOnce(() => new Promise<Response>((resolve) => { finish = resolve; }))
      .mockResolvedValueOnce(Response.json({ items: [{
        id: "p1", tutor_display_name: "Test tutor", verification_status: "pending",
        created_at: "2026-12-10T08:00:00Z",
      }] }))
      .mockResolvedValueOnce(Response.json({ id: "p1", verification_status: "verified" }))
      .mockResolvedValueOnce(Response.json({ items: [] }));
    render(<AdminDisputeQueue />);
    await advance();
    click("Tài khoản nhận hoàn của gia sư");
    await advance();
    finish(new Response(null, { status: 500 }));
    await advance();
    expect(screen.queryByRole("alert")).toBeNull();
    click("Xác minh tài khoản");
    await advance();
    expect(fetchMock.mock.calls[2][0]).toContain("/payout-accounts/p1/review");
    expect(fetchMock.mock.calls[2][1]?.method).toBe("POST");
    expect(fetchMock.mock.lastCall?.[0]).toContain("/payout-accounts?status=pending");
    expect(screen.queryByText("Test tutor")).toBeNull();
  });
});

describe("T036: PA5 InsuranceEstimatorView, TicketFormStepper, ScheduleReportForm & AdminDisputeDetail contracts", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    routerPushMock.mockReset();
    pushToastMock.mockReset();
    authState.mode = "tutor";
    authState.isTutor = true;
    authState.isAdmin = true;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  test("InsuranceEstimatorView supports Prepaid declared_start_date + live estimate, 0-session pre_start without stop_date, and 409 existingId link", async () => {
    const estimateMock = vi.fn().mockResolvedValue({
      claim_kind: "in_coverage",
      estimated_refund_vnd: 450000,
      coverage_end_at: "2026-12-30T16:59:59Z",
      label: "Ước tính hoàn phí · Chưa được duyệt",
    });
    const submitMock = vi.fn().mockRejectedValue(
      new ApiClientError("conflict", 409, "Hồ sơ bảo hiểm đã tồn tại.", "tkt-dup-77"),
    );

    const { container } = render(
      <InsuranceEstimatorView
        engagementId="eng-ins-1"
        transport={{
          load: async () => ({
            eligible: true,
            fee_paid_vnd: 600000,
            commission_rate: 0.3,
            tuition_per_session_vnd: 250000,
            engagement: {
              id: "eng-ins-1",
              payment_plan: "prepaid",
              fee_due_vnd: 600000,
              official_start_date: null,
            },
            trial_reference_date: "2026-12-02",
          }),
          estimate: estimateMock,
          submit: submitMock,
          lookup: async () => ({ found: false }),
        }}
      />,
    );

    const startInput = await waitFor(() => {
      const el = container.querySelector("#ins-start-date") as HTMLInputElement | null;
      expect(el).not.toBeNull();
      return el!;
    });
    expect(startInput.value).toBe("2026-12-02");

    const stopInput = container.querySelector("#ins-stop-date") as HTMLInputElement;
    fireEvent.change(stopInput, { target: { value: "2026-12-10" } });

    await waitFor(() => {
      expect(estimateMock).toHaveBeenCalledWith(
        "eng-ins-1",
        expect.objectContaining({
          claim_kind: "in_coverage",
          declared_start_date: "2026-12-02",
          stop_date: "2026-12-10",
          sessions_taught: 1,
        }),
      );
    });
    await screen.findByText(/450\.000/);

    // Switch to 0 sessions -> pre_start hides start_date and stop_date and submits without them
    const sessionsInput = container.querySelector("#ins-sessions") as HTMLInputElement;
    fireEvent.change(sessionsInput, { target: { value: "0" } });

    await waitFor(() => {
      expect(container.querySelector("#ins-start-date")).toBeNull();
      expect(container.querySelector("#ins-stop-date")).toBeNull();
    });

    const reasonBox = container.querySelector("#ins-reason") as HTMLTextAreaElement;
    fireEvent.change(reasonBox, { target: { value: "Người học báo hủy lớp trước buổi dạy đầu tiên." } });

    const submitBtn = screen.getByRole("button", { name: /Gửi yêu cầu hoàn phí/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(submitMock).toHaveBeenCalledWith(
        "eng-ins-1",
        expect.objectContaining({
          claim_kind: "pre_start",
          sessions_taught: 0,
        }),
      );
    });
    const sentPayload = submitMock.mock.calls[0][1];
    expect(sentPayload.stop_date).toBeUndefined();
    expect(sentPayload.declared_start_date).toBeUndefined();

    const dupLink = await screen.findByRole("link", { name: /Xem yêu cầu hoàn phí/i });
    expect(dupLink.getAttribute("href")).toBe("/support/tickets/tkt-dup-77");
  });

  test("InsuranceEstimatorView caps session dropdown to 4-week scheduled maximum (8 for 2/wk class)", async () => {
    const { container } = render(
      <InsuranceEstimatorView
        engagementId="eng-ins-cap"
        transport={{
          load: async () => ({
            eligible: true,
            fee_paid_vnd: 700000,
            commission_rate: 0.35,
            tuition_per_session_vnd: 250000,
            max_sessions_in_coverage: 8,
            engagement: {
              id: "eng-ins-cap",
              payment_plan: "postpaid",
              fee_due_vnd: 700000,
              sessions_per_week: 2,
              official_start_date: "2026-12-02",
            },
            trial_reference_date: "2026-12-02",
          }),
          submit: vi.fn(),
          lookup: async () => ({ found: false }),
        }}
      />,
    );

    const sessionsSelect = await waitFor(() => {
      const el = container.querySelector("#ins-sessions") as HTMLSelectElement | null;
      expect(el).not.toBeNull();
      return el!;
    });

    expect(Array.from(sessionsSelect.options).map((o) => o.value)).toEqual(["0", "1", "2", "3", "4", "5", "6", "7", "8"]);
    expect(screen.getByText(/Tối đa 8 buổi trong chu kỳ bảo hiểm 4 tuần của lớp/i)).toBeInTheDocument();
  });

  test("TicketFormStepper hides Tutor-only categories in Learner Mode, populates engagement <select>, and redirects Tutor insurance selection", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [{ engagement_id: "eng-42", class_title: "Tiếng Anh 8", status: "assigned" }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    authState.mode = "learner";
    authState.isTutor = false;

    const { container, unmount } = render(<TicketFormStepper />);
    await waitFor(() => {
      const sel = container.querySelector("#ticket-engagement") as HTMLSelectElement;
      expect(sel).toBeTruthy();
      expect(sel.value).toBe("eng-42");
    });

    expect(screen.queryByText(/Hoàn phí bảo hiểm 30 ngày/i)).toBeNull();
    expect(screen.queryByText(/Hoàn cọc do phía người học/i)).toBeNull();
    unmount();

    // Tutor Mode -> selecting insurance shows guidance Alert WITHOUT auto-redirect; clicking Continue navigates
    authState.mode = "tutor";
    authState.isTutor = true;
    const { container: tutorContainer } = render(<TicketFormStepper initialEngagementId="eng-42" />);

    const catSelect = await waitFor(() => {
      const el = tutorContainer.querySelector("#ticket-category") as HTMLSelectElement | null;
      expect(el).not.toBeNull();
      return el!;
    });
    fireEvent.change(catSelect, { target: { value: "insurance" } });

    expect(routerPushMock).not.toHaveBeenCalled();
    expect(
      screen.getByText(/Yêu cầu hoàn phí bảo hiểm 30 ngày được thực hiện trên trang thẩm định bảo hiểm riêng của lớp học/i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Tiếp tục đến trang bảo hiểm 30 ngày/i }));
    await waitFor(() => {
      expect(routerPushMock).toHaveBeenCalledWith("/transactions/eng-42/insurance");
    });
  });

  test("ScheduleReportForm allows 2 non-overlapping slots on the same weekday when available_weekdays < sessions_per_week and links back to /tutors/schedule", async () => {
    const submitMock = vi.fn().mockResolvedValue({ id: "rep-1" });
    const { container } = render(
      <ScheduleReportForm
        engagementId="eng-flex-1"
        transport={{
          load: async () => ({
            engagement: { id: "eng-flex-1", status: "assigned" },
            class_title: "Toán 10 Cuối Tuần",
            schedule_type: "flexible",
            payment_plan: "prepaid",
            applicable_case: "prepaid_flexible",
            sessions_per_week: 2,
            session_duration_minutes: 90,
            available_weekdays: ["saturday"],
            posted_slots: [{ day_of_week: "saturday", start_time: "08:00", end_time: "18:00" }],
            contact_released: true,
            paid_at: "2026-12-06T01:00:00Z",
            report_due_at: "2026-12-07T01:00:00Z",
            is_overdue: false,
            submitted_report: null,
          }),
          submit: submitMock,
        }}
      />,
    );

    const backLinks = await screen.findAllByRole("link", { name: /Quay lại Lịch dạy/i });
    expect(backLinks[0].getAttribute("href")).toBe("/tutors/schedule");

    const user = userEvent.setup();
    // Pick Saturday for slot 0 and slot 1
    const trigger0 = container.querySelector("#weekday-0") as HTMLButtonElement;
    await user.click(trigger0);
    await user.click(screen.getByRole("option", { name: /Thứ Bảy/i }));

    const trigger1 = container.querySelector("#weekday-1") as HTMLButtonElement;
    await user.click(trigger1);
    await user.click(screen.getByRole("option", { name: /Thứ Bảy/i }));

    fireEvent.change(container.querySelector("#weekly-start-0") as HTMLSelectElement, { target: { value: "08:30" } });
    fireEvent.change(container.querySelector("#weekly-end-0") as HTMLSelectElement, { target: { value: "10:00" } });
    fireEvent.change(container.querySelector("#weekly-start-1") as HTMLSelectElement, { target: { value: "14:00" } });
    fireEvent.change(container.querySelector("#weekly-end-1") as HTMLSelectElement, { target: { value: "15:30" } });

    fireEvent.click(screen.getByRole("button", { name: /Kiểm tra thông tin/i }));
    const submitBtn = await screen.findByRole("button", { name: /Gửi thông báo lịch học/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(submitMock).toHaveBeenCalledWith(
        "eng-flex-1",
        expect.objectContaining({
          weekly_slots: [
            { weekday: "saturday", start_time: "08:30", end_time: "10:00" },
            { weekday: "saturday", start_time: "14:00", end_time: "15:30" },
          ],
        }),
      );
    });
  });

  test("AdminDisputeDetail renders canonical action enums, DTO fields (official_start_date, sessions_taught, ****last4, supplements), and sends approved_refund_vnd: 0 on non-refund outcomes", async () => {
    const decisionPayloads: Record<string, unknown>[] = [];
    const exceptionPayloads: Record<string, unknown>[] = [];

    globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      const u = String(url);
      if (u.endsWith("/api/admin/disputes/tkt-admin-1") && (!init?.method || init.method === "GET")) {
        return new Response(
          JSON.stringify({
            ticket: {
              id: "tkt-admin-1",
              engagement_id: "eng-1",
              category: "insurance",
              description: "Lớp dừng sớm sau 2 buổi.",
              status: "open",
              created_at: "2026-12-06T03:00:00Z",
            },
            engagement: {
              id: "eng-1",
              tutor_id: "tutor-1",
              status: "disputed",
              monthly_tuition_vnd: 2000000,
              fee_due_vnd: 600000,
              official_start_date: "2026-12-01",
            },
            insurance_claim: {
              id: "cl-1",
              official_start_date: "2026-12-01",
              stop_date: "2026-12-05",
              sessions_taught: 2,
              calculated_refund_vnd: 450000,
            },
            evidence: [{ id: "ev-1", storage_path: "tutor-1/bien-lai-buoi-hoc.png", signed_url: "https://signed.test/ev1" }],
            supplements: [
              { id: "supp-0", author_role: "admin", note: "Vui lòng gửi biên nhận xác nhận buổi học.", created_at: "2026-12-06T03:30:00Z" },
              { id: "supp-1", author_role: "tutor", note: "Bổ sung ảnh xác nhận từ phụ huynh.", created_at: "2026-12-06T04:00:00Z" },
            ],
            decisions: [
              {
                id: "dec-prev-1",
                outcome: "clarification_requested",
                reason: "Cần đối chiếu buổi học ngày 03/12.",
                internal_note: "Đã gọi điện xác minh.",
                admin_contact_record: "Gọi phụ huynh 09:15",
                decided_at: "2026-12-06T03:30:00Z",
              },
            ],
            payout: { id: "pay-1", amount_vnd: 450000, status: "approved" },
            verified_payout_accounts: [{ bank_name: "Vietcombank", account_number_last4: "5678" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (u.endsWith("/api/admin/disputes/tkt-admin-1/decisions") && init?.method === "POST") {
        decisionPayloads.push(JSON.parse(String(init.body || "{}")));
        return new Response(JSON.stringify({ decision_id: "dec-1", ticket_status: "closed" }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (u.endsWith("/api/admin/payment-exceptions/led-1") && (!init?.method || init.method === "GET")) {
        return new Response(
          JSON.stringify({
            ledger: {
              id: "led-1",
              amount_received_vnd: 480000,
              exception_reason: "late",
              bank_completed_at: "2026-12-06T05:00:00Z",
            },
            disposition: null,
            verified_payout_accounts: [{ bank_name: "Techcombank", account_number_last4: "9012" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (u.endsWith("/api/admin/payment-exceptions/led-1/resolve") && init?.method === "POST") {
        exceptionPayloads.push(JSON.parse(String(init.body || "{}")));
        return new Response(JSON.stringify({ disposition_id: "disp-1", status: "closed_no_payout" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;

    const { container, unmount } = render(<AdminDisputeDetail caseId="tkt-admin-1" caseKind="ticket" />);
    await screen.findByText(/Hồ sơ yêu cầu hoàn phí bảo hiểm 30 ngày/i);
    expect(screen.getByText(/Bổ sung ảnh xác nhận từ phụ huynh/i)).toBeInTheDocument();
    expect(screen.getByText("Quản trị viên")).toBeInTheDocument();
    expect(screen.getByText("Gia sư")).toBeInTheDocument();
    expect(screen.getAllByText(/Yêu cầu bổ sung thông tin \/ minh chứng/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Cần đối chiếu buổi học ngày 03\/12\./i)).toBeInTheDocument();
    expect(screen.getByText(/Ghi chú nội bộ: Đã gọi điện xác minh\./i)).toBeInTheDocument();
    expect(screen.getByText(/Biên bản liên hệ: Gọi phụ huynh 09:15/i)).toBeInTheDocument();
    expect(screen.getByText(/bien-lai-buoi-hoc\.png/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Vietcombank · \*\*\*\*5678/).length).toBeGreaterThanOrEqual(1);

    const verifiedSessionsInput = container.querySelector("#verified-sessions") as HTMLInputElement;
    const verifiedStartInput = container.querySelector("#verified-start-date") as HTMLInputElement;
    expect(verifiedSessionsInput.value).toBe("2");
    expect(verifiedStartInput.value).toBe("2026-12-01");

    const actionSelect = container.querySelector("#decision-action") as HTMLSelectElement;
    const optionValues = Array.from(actionSelect.options).map((o) => o.value);
    expect(optionValues).toEqual([
      "approve_insurance_refund",
      "approve_deposit_refund",
      "reverse_deposit_forfeiture",
      "accept_late_reinstatement",
      "approve_unapplied_payment_refund",
      "request_clarification",
      "no_payout",
      "reject",
    ]);

    // Check payout modal destination label uses ****5678 (never undefined)
    fireEvent.click(screen.getByRole("button", { name: /Xác nhận đã chuyển hoàn & tải chứng từ/i }));
    expect((await screen.findAllByText(/Vietcombank · \*\*\*\*5678/)).length).toBeGreaterThanOrEqual(2);
    fireEvent.click(screen.getByRole("button", { name: /^Đóng$/i }));

    // Submit non-refund ticket outcome ("reject") -> approved_refund_vnd === 0
    fireEvent.change(actionSelect, { target: { value: "reject" } });
    fireEvent.change(container.querySelector("#participant-reason") as HTMLTextAreaElement, {
      target: { value: "Yêu cầu không đủ điều kiện theo chính sách bảo hiểm 30 ngày." },
    });
    fireEvent.click(screen.getByRole("button", { name: /Ban hành quyết định thẩm định/i }));

    await waitFor(() => {
      expect(decisionPayloads).toHaveLength(1);
      expect(decisionPayloads[0].action).toBe("reject");
      expect(decisionPayloads[0].approved_refund_vnd).toBe(0);
    });
    unmount();

    // Submit non-refund payment_exception disposition ("apply_or_close_no_refund") -> approved_refund_vnd === 0 (never null)
    const { container: excContainer } = render(<AdminDisputeDetail caseId="led-1" caseKind="payment_exception" />);
    expect(await screen.findByText(/Techcombank · \*\*\*\*9012/)).toBeInTheDocument();
    expect(
      screen.getByText(/Chuyển khoản ngoài thời hạn hiệu lực của phiên QR hoặc thời hạn giữ suất/i),
    ).toBeInTheDocument();
    const dispSelect = await waitFor(() => {
      const el = excContainer.querySelector("#exception-disposition") as HTMLSelectElement | null;
      expect(el).not.toBeNull();
      return el!;
    });
    fireEvent.change(dispSelect, { target: { value: "apply_or_close_no_refund" } });
    fireEvent.change(excContainer.querySelector("#participant-reason") as HTMLTextAreaElement, {
      target: { value: "Khoản chuyển trùng đã được đối chiếu và đóng ngoại lệ." },
    });
    fireEvent.click(screen.getByRole("button", { name: /Ban hành quyết định thẩm định/i }));

    await waitFor(() => {
      expect(exceptionPayloads).toHaveLength(1);
      expect(exceptionPayloads[0].disposition).toBe("apply_or_close_no_refund");
      expect(exceptionPayloads[0].approved_refund_vnd).toBe(0);
    });
  });

  test("AdminDisputeQueue shows view-specific headings and removes umbrella chrome on both /admin?view=transactions and /admin?view=disputes", async () => {
    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("/api/admin/transactions")) {
        return new Response(JSON.stringify({ items: [], total: 0 }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ items: [], total: 0 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as unknown as typeof fetch;

    currentAdminView = "transactions";
    const { unmount } = render(<AdminDisputeQueue key="transactions" />);
    expect(await screen.findByRole("heading", { name: "Quản trị giao dịch" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Làm mới dữ liệu" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Danh sách dòng tiền & nghĩa vụ" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tài khoản nhận hoàn của gia sư" })).toBeInTheDocument();
    expect(screen.queryByText(/Trung tâm điều phối & thẩm định/i)).toBeNull();
    expect(screen.queryByText(/Theo dõi dòng tiền, duyệt tài khoản nhận hoàn/i)).toBeNull();
    expect(screen.queryByRole("tab", { name: /Hàng đợi thẩm định & hoàn tiền/i })).toBeNull();
    expect(screen.queryByRole("tab", { name: /Giám sát giao dịch & tài khoản nhận hoàn/i })).toBeNull();
    expect(screen.queryByText(/Quản trị giao dịch, bảo hiểm & tranh chấp/i)).toBeNull();
    unmount();

    currentAdminView = "disputes";
    render(<AdminDisputeQueue key="disputes" />);
    expect(await screen.findByRole("heading", { name: "Bảo hiểm & tranh chấp" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Làm mới dữ liệu" })).toBeInTheDocument();
    expect(screen.queryByText(/Trung tâm điều phối & thẩm định/i)).toBeNull();
    expect(screen.queryByRole("tab", { name: /Hàng đợi thẩm định & hoàn tiền/i })).toBeNull();
    expect(screen.queryByRole("tab", { name: /Giám sát giao dịch & tài khoản nhận hoàn/i })).toBeNull();

    // Status filter removal chip displays Vietnamese label instead of raw DB enum
    fireEvent.change(screen.getByLabelText("Trạng thái xử lý"), { target: { value: "under_review" } });
    expect(await screen.findByRole("button", { name: /Trạng thái: Đang thẩm định ×/i })).toBeInTheDocument();
  });

  test("AdminDisputeDetail exposes full unmasked payout bank account and hides decision/referral forms when case is already processed", async () => {
    let mode: "resolved_no_referral" | "closed_with_referral" | "resolved_exception" | "rejected_deposit_refund" = "resolved_no_referral";

    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
      const u = String(url);
      if (u.endsWith("/api/admin/disputes/tkt-done-1")) {
        return new Response(
          JSON.stringify({
            ticket: {
              id: "tkt-done-1",
              engagement_id: "eng-done-1",
              category: "insurance",
              description: "Lớp dừng sớm.",
              status: mode === "closed_with_referral" ? "closed" : "resolved",
              created_at: "2026-12-06T03:00:00Z",
            },
            engagement: {
              id: "eng-done-1",
              tutor_id: "tutor-1",
              status: "cancelled",
              monthly_tuition_vnd: 2000000,
              fee_due_vnd: 600000,
            },
            payout: { id: "pay-1", amount_vnd: 450000, status: "approved" },
            target_payout_account: {
              bank_code: "970436",
              bank_name: "Vietcombank",
              account_number_last4: "5678",
              account_number_ref: "0071001235678",
              account_holder_name: "NGUYEN GIA SU",
            },
            verified_payout_accounts: [
              {
                bank_code: "970436",
                bank_name: "Vietcombank",
                account_number_last4: "5678",
                account_number_ref: "0071001235678",
                account_holder_name: "NGUYEN GIA SU",
              },
            ],
            suspension_referral:
              mode === "closed_with_referral"
                ? {
                    id: "ref-99",
                    tutor_profile_id: "tp-1",
                    account_id: "tutor-1",
                    source_ticket_id: "tkt-done-1",
                    reason_summary: "Đã chuyển xem xét vi phạm trước khi đóng hồ sơ.",
                    status: "pending",
                    referred_at: "2026-12-06T05:00:00Z",
                  }
                : null,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (u.endsWith("/api/admin/deposit-refunds/dr-rej-1")) {
        return new Response(
          JSON.stringify({
            deposit_refund: {
              id: "dr-rej-1",
              engagement_id: "eng-dr-1",
              status: "rejected",
              approved_amount_vnd: 100000,
              review_reason: "Gia sư tự ý hủy lịch học thử.",
            },
            engagement: {
              id: "eng-dr-1",
              tutor_id: "tutor-1",
              status: "cancelled",
              monthly_tuition_vnd: 2000000,
              fee_due_vnd: 700000,
            },
            target_payout_account: {
              bank_code: "970436",
              bank_name: "Vietcombank",
              account_number_last4: "5678",
              account_number_ref: "0071001235678",
              account_holder_name: "NGUYEN GIA SU",
              verification_status: "pending",
            },
            verified_payout_accounts: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          ledger: {
            id: "led-done-1",
            amount_received_vnd: 480000,
            exception_reason: "late",
            bank_completed_at: "2026-12-06T05:00:00Z",
          },
          disposition: {
            id: "disp-done-1",
            disposition: "refund_unapplied_transfer",
            status: "completed",
            approved_refund_vnd: 480000,
            participant_reason: "Đã hoàn tiền chuyển khoản trễ.",
            transfer_reference: "FT999888",
          },
          target_payout_account: {
            bank_code: "970407",
            bank_name: "Techcombank",
            account_number_last4: "9012",
            account_number_ref: "1903344559012",
            account_holder_name: "TRAN GIA SU",
          },
          verified_payout_accounts: [],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const first = render(<AdminDisputeDetail caseId="tkt-done-1" caseKind="ticket" />);
    expect(await screen.findByText("0071001235678")).toBeInTheDocument();
    expect(screen.getByText("NGUYEN GIA SU")).toBeInTheDocument();
    expect(screen.queryByText(/Biên bản quyết định của quản trị viên/i)).toBeNull();
    expect(screen.queryByText(/Đề xuất xem xét tạm ngưng gia sư/i)).toBeNull();

    // One-click copy account number shows immediate feedback
    fireEvent.click(screen.getByRole("button", { name: /Sao chép số TK/i }));
    expect(await screen.findByRole("button", { name: /Đã sao chép/i })).toBeInTheDocument();

    // Still permits manual bank transfer completion on approved payout and exposes full STK in modal
    fireEvent.click(screen.getByRole("button", { name: /Xác nhận đã chuyển hoàn & tải chứng từ/i }));
    expect((await screen.findAllByText("0071001235678")).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("NGUYEN GIA SU").length).toBeGreaterThanOrEqual(2);
    fireEvent.click(screen.getByRole("button", { name: /^Đóng$/i }));
    first.unmount();

    // Closed ticket WITH existing referral shows read-only audit card (no textarea) and hides decision form
    mode = "closed_with_referral";
    const second = render(<AdminDisputeDetail caseId="tkt-done-1" caseKind="ticket" />);
    expect(await screen.findByText(/Đã chuyển xem xét vi phạm trước khi đóng hồ sơ\./i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Mở hồ sơ bên Xác minh gia sư/i })).toBeInTheDocument();
    expect(screen.queryByLabelText(/Tóm tắt căn cứ vi phạm/i)).toBeNull();
    expect(screen.queryByText(/Biên bản quyết định của quản trị viên/i)).toBeNull();
    second.unmount();

    // Disposed payment exception hides decision form and renders saved disposition details + unmasked STK
    mode = "resolved_exception";
    const third = render(<AdminDisputeDetail caseId="led-done-1" caseKind="payment_exception" />);
    expect(await screen.findByText("1903344559012")).toBeInTheDocument();
    expect(screen.getByText(/Đã hoàn tiền chuyển khoản trễ\./i)).toBeInTheDocument();
    expect(screen.queryByText(/Biên bản quyết định của quản trị viên/i)).toBeNull();
    third.unmount();

    // Rejected deposit refund hides decision form initially, shows pending account verification badge, and reveals 22-R2 reversal only on click
    mode = "rejected_deposit_refund";
    render(<AdminDisputeDetail caseId="dr-rej-1" caseKind="deposit_refund" />);
    expect(await screen.findByText("0071001235678")).toBeInTheDocument();
    expect(screen.getByText("Chờ xác minh tài khoản")).toBeInTheDocument();
    expect(screen.queryByText(/Biên bản quyết định của quản trị viên/i)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Khôi phục quyền hoàn cọc \(lỗi do người học\)/i }));
    expect(await screen.findByText(/Biên bản quyết định của quản trị viên/i)).toBeInTheDocument();
    expect((screen.getByLabelText(/Quyết định hồ sơ hoàn cọc/i) as HTMLSelectElement).value).toBe("reverse_forfeiture");
  });

  test("AdminDisputeQueue syncs disposed payment exceptions to resolved badges while keeping unresolved ones actionable", async () => {
    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
      if (String(url).includes("/api/admin/transactions")) {
        return new Response(
          JSON.stringify({
            items: [
              {
                record_kind: "obligation",
                id: "ob-done",
                engagement_id: "043521d7-0000-4000-8000-000000000001",
                kind: "prepaid_fee",
                amount_vnd: 264000,
                status: "completed",
                open_due_at: "2026-12-08T06:05:00Z",
                latest_ledger: {
                  id: "led-done",
                  status: "exception",
                  exception_reason: "late",
                  amount_received_vnd: 264000,
                },
                exception_disposition: {
                  id: "disp-1",
                  disposition: "refund_unapplied_transfer",
                  status: "completed",
                  approved_refund_vnd: 264000,
                },
              },
              {
                record_kind: "obligation",
                id: "ob-pending",
                engagement_id: "043521d8-0000-4000-8000-000000000002",
                kind: "prepaid_fee",
                amount_vnd: 300000,
                status: "exception",
                open_due_at: "2026-12-08T06:05:00Z",
                latest_ledger: {
                  id: "led-pending",
                  status: "exception",
                  exception_reason: "late",
                  amount_received_vnd: 300000,
                },
                exception_disposition: null,
              },
            ],
            total: 2,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ items: [], total: 0 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as unknown as typeof fetch;

    currentAdminView = "transactions";
    render(<AdminDisputeQueue key="tx-sync" />);

    expect(await screen.findByText("Đã hoàn tiền")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Xem hồ sơ ngoại lệ" })).toHaveAttribute(
      "href",
      "/admin/disputes/led-done?kind=payment_exception",
    );
    expect(screen.getByText("Chờ quản trị viên xử lý", { selector: "span" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Xử lý ngoại lệ" })).toHaveAttribute(
      "href",
      "/admin/disputes/led-pending?kind=payment_exception",
    );
  });

  test("AdminDisputeDetail supports inline Tutor suspension referral opt-in during decision submit and partial-failure retry recovery", async () => {
    let failFirstReferral = true;
    let ticketStatus = "open";
    let savedReferral: {
      id: string;
      tutor_profile_id: string;
      account_id: string;
      source_ticket_id: string;
      reason_summary: string;
      status: "pending";
      referred_at: string;
    } | null = null;
    const decisionCalls: Array<Record<string, unknown>> = [];
    const referralCalls: Array<Record<string, unknown>> = [];

    globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      const u = String(url);
      if (u.endsWith("/api/admin/disputes/tkt-inline-1/decisions") && init?.method === "POST") {
        decisionCalls.push(JSON.parse(String(init.body || "{}")));
        ticketStatus = "resolved";
        return new Response(
          JSON.stringify({ ticket_id: "tkt-inline-1", decision_id: "dec-inline-1", ticket_status: "resolved" }),
          { status: 201, headers: { "Content-Type": "application/json" } },
        );
      }
      if (u.endsWith("/api/tutors/admin/suspension-referrals") && init?.method === "POST") {
        const body = JSON.parse(String(init.body || "{}"));
        referralCalls.push(body);
        if (failFirstReferral) {
          failFirstReferral = false;
          return new Response(
            JSON.stringify({ detail: "Tạm thời không kết nối được hàng đợi tạm ngưng." }),
            { status: 503, headers: { "Content-Type": "application/json" } },
          );
        }
        savedReferral = {
          id: "ref-inline-1",
          tutor_profile_id: "tp-inline-1",
          account_id: "tutor-inline-1",
          source_ticket_id: "tkt-inline-1",
          reason_summary: String(body.reason_summary || ""),
          status: "pending",
          referred_at: "2026-12-07T12:00:00Z",
        };
        return new Response(JSON.stringify(savedReferral), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(
        JSON.stringify({
          ticket: {
            id: "tkt-inline-1",
            engagement_id: "eng-inline-1",
            category: "insurance",
            description: "Gia sư tự ý bỏ dạy.",
            status: ticketStatus,
            created_at: "2026-12-07T10:00:00Z",
          },
          engagement: {
            id: "eng-inline-1",
            tutor_id: "tutor-inline-1",
            status: ticketStatus === "resolved" ? "cancelled" : "disputed",
            monthly_tuition_vnd: 2000000,
            fee_due_vnd: 600000,
          },
          insurance_claim: {
            id: "cl-inline-1",
            claim_kind: "pre_start",
            sessions_taught: 0,
            calculated_refund_vnd: 600000,
          },
          suspension_referral: savedReferral,
          verified_payout_accounts: [],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }) as unknown as typeof fetch;

    const { container } = render(<AdminDisputeDetail caseId="tkt-inline-1" caseKind="ticket" />);

    const optInCheckbox = await screen.findByRole("checkbox", {
      name: /Đồng thời chuyển hồ sơ đề xuất xem xét tạm ngưng gia sư/i,
    });
    expect(optInCheckbox).not.toBeChecked();
    expect(screen.queryByRole("heading", { name: /Đề xuất xem xét tạm ngưng gia sư/i })).toBeNull();
    expect(container.querySelector("#referral-reason-summary")).toBeNull();

    // Ticking reveals the violation summary input; too-short summary blocks submit without API calls
    fireEvent.click(optInCheckbox);
    const summaryInput = container.querySelector("#referral-reason-summary") as HTMLTextAreaElement;
    expect(summaryInput).not.toBeNull();

    fireEvent.change(container.querySelector("#participant-reason") as HTMLTextAreaElement, {
      target: { value: "Hoàn tiền 100% do gia sư vi phạm cam kết nhận lớp." },
    });
    fireEvent.change(summaryInput, { target: { value: "Ngắn" } });
    fireEvent.click(
      screen.getByRole("button", { name: /Ban hành quyết định & chuyển đề xuất tạm ngưng/i }),
    );
    expect(await screen.findByText(/Tóm tắt căn cứ vi phạm cần dài từ 10 đến 1\.000 ký tự\./i)).toBeInTheDocument();
    expect(decisionCalls).toHaveLength(0);
    expect(referralCalls).toHaveLength(0);

    // Valid summary -> chains decision + referral; partial referral 503 reveals retry card preserving typed text
    fireEvent.change(summaryInput, {
      target: { value: "Gia sư nhận phí nhưng không liên hệ phụ huynh và tự ý bỏ dạy nhiều lần." },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Ban hành quyết định & chuyển đề xuất tạm ngưng/i }),
    );

    await waitFor(() => {
      expect(decisionCalls).toHaveLength(1);
      expect(referralCalls).toHaveLength(1);
    });
    expect(
      await screen.findByText(/Quyết định thẩm định đã được lưu\. Hãy thử gửi lại hồ sơ đề xuất tạm ngưng/i),
    ).toBeInTheDocument();
    const retryTextarea = container.querySelector("#referral-retry-reason-summary") as HTMLTextAreaElement;
    expect(retryTextarea.value).toBe(
      "Gia sư nhận phí nhưng không liên hệ phụ huynh và tự ý bỏ dạy nhiều lần.",
    );

    // Retry succeeds -> read-only referral card rendered with link to Verification queue
    fireEvent.click(screen.getByRole("button", { name: /Thử gửi lại đề xuất tạm ngưng/i }));
    expect(await screen.findByRole("link", { name: /Mở hồ sơ bên Xác minh gia sư/i })).toHaveAttribute(
      "href",
      "/admin?view=verification&referralId=ref-inline-1",
    );
    expect(referralCalls).toHaveLength(2);
    expect(referralCalls[1]).toEqual({
      source_ticket_id: "tkt-inline-1",
      tutor_account_id: "tutor-inline-1",
      reason_summary: "Gia sư nhận phí nhưng không liên hệ phụ huynh và tự ý bỏ dạy nhiều lần.",
    });
  });

  test("TicketDetailView shows explicit rejection badge, consequence summary, admin reason, and 0 VND approved refund on rejected claim", async () => {
    authState.isAdmin = false;
    authState.mode = "tutor";
    authState.isTutor = true;

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ticket: {
            id: "tkt-rej-1",
            engagement_id: "eng-rej-1",
            category: "insurance",
            description: "Yêu cầu thẩm định hoàn phí bảo hiểm.",
            status: "closed",
            created_at: "2026-12-07T15:00:00Z",
          },
          evidence: [],
          supplements: [],
          insurance_claim: {
            id: "cl-rej-1",
            claim_kind: "in_coverage",
            official_start_date: "2026-12-01",
            coverage_end_at: "2026-12-31T16:59:59Z",
            sessions_taught: 2,
            calculated_refund_vnd: 600000,
            status: "rejected",
          },
          decisions: [
            {
              id: "dec-rej-1",
              outcome: "reject",
              reason: "Ngày bắt đầu dạy và số buổi kê khai lệch nhau",
              decided_at: "2026-12-07T16:47:00Z",
            },
          ],
          payout: null,
          can_supplement: false,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    render(<TicketDetailView ticketId="tkt-rej-1" />);

    expect(await screen.findByRole("heading", { name: "Kết quả thẩm định" })).toBeInTheDocument();
    expect(screen.getAllByText("Từ chối yêu cầu").length).toBeGreaterThanOrEqual(2);
    expect(
      screen.getByText("Yêu cầu không được chấp thuận, không phát sinh khoản hoàn tiền và hồ sơ đã đóng."),
    ).toBeInTheDocument();
    expect(screen.getByText("Lý do từ quản trị viên")).toBeInTheDocument();
    expect(screen.getByText("Ngày bắt đầu dạy và số buổi kê khai lệch nhau")).toBeInTheDocument();
    expect(screen.getByText("(Yêu cầu bị từ chối)")).toBeInTheDocument();
    expect(screen.getByText("0 ₫")).toBeInTheDocument();
    expect(screen.queryByText(/600\.000/)).toBeNull();
  });

  test("TicketDetailView shows approved insurance refund verdict, claim approval status, and payout block", async () => {
    authState.isAdmin = false;
    authState.mode = "tutor";
    authState.isTutor = true;

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ticket: {
            id: "tkt-app-1",
            engagement_id: "eng-app-1",
            category: "insurance",
            description: "Học sinh dừng học trong thời hạn 30 ngày.",
            status: "resolved",
            created_at: "2026-12-07T15:00:00Z",
          },
          evidence: [],
          supplements: [],
          insurance_claim: {
            id: "cl-app-1",
            claim_kind: "in_coverage",
            official_start_date: "2026-12-01",
            coverage_end_at: "2026-12-31T16:59:59Z",
            sessions_taught: 2,
            calculated_refund_vnd: 450000,
            status: "approved",
          },
          decisions: [
            {
              id: "dec-app-1",
              outcome: "approve_insurance_refund",
              reason: "Đủ điều kiện hoàn phí theo số buổi đã dạy thực tế.",
              decided_at: "2026-12-07T17:00:00Z",
            },
          ],
          payout: {
            id: "pay-1",
            amount_vnd: 450000,
            status: "approved",
          },
          can_supplement: false,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    render(<TicketDetailView ticketId="tkt-app-1" />);

    expect(await screen.findByRole("heading", { name: "Kết quả thẩm định" })).toBeInTheDocument();
    expect(screen.getAllByText("Chấp thuận hoàn phí bảo hiểm").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Đã duyệt hoàn")).toBeInTheDocument();
    expect(screen.getByText(/Khoản chi hoàn:\s*450\.000 ₫/)).toBeInTheDocument();
    expect(screen.getByText("Đủ điều kiện hoàn phí theo số buổi đã dạy thực tế.")).toBeInTheDocument();
  });

  test("TicketDetailView hides Tutor fee/deposit terms when Learner views a resolved no_payout decision", async () => {
    authState.isAdmin = false;
    authState.mode = "learner";
    authState.isTutor = false;

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ticket: {
            id: "tkt-lrn-1",
            engagement_id: "eng-lrn-1",
            category: "trial_dispute",
            description: "Cần hỗ trợ điều chỉnh lịch học thử.",
            status: "resolved",
            created_at: "2026-12-07T15:00:00Z",
          },
          evidence: [],
          supplements: [],
          insurance_claim: null,
          decisions: [
            {
              id: "dec-lrn-1",
              outcome: "no_payout",
              reason: "Hai bên đã thống nhất tiếp tục theo lịch mới.",
              decided_at: "2026-12-07T17:30:00Z",
            },
          ],
          payout: null,
          can_supplement: false,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    render(<TicketDetailView ticketId="tkt-lrn-1" />);

    expect(await screen.findByRole("heading", { name: "Kết quả thẩm định" })).toBeInTheDocument();
    expect(screen.getAllByText("Đã giải quyết · Đóng hồ sơ").length).toBeGreaterThanOrEqual(2);
    expect(screen.getByText("Hồ sơ hỗ trợ đã được quản trị viên xử lý và đóng.")).toBeInTheDocument();
    expect(screen.getByText("Hai bên đã thống nhất tiếp tục theo lịch mới.")).toBeInTheDocument();
    expect(screen.queryByText(/phí môi giới|tiền đặt cọc|chi hoàn/i)).toBeNull();
  });

  test("TicketDetailView withholds Tutor insurance_claim card from Learner even if included in payload", async () => {
    authState.isAdmin = false;
    authState.mode = "learner";
    authState.isTutor = false;

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ticket: {
            id: "tkt-lrn-leak-guard",
            engagement_id: "eng-lrn-leak",
            category: "insurance",
            description: "Lớp đã hủy.",
            status: "resolved",
            created_at: "2026-12-07T15:00:00Z",
          },
          evidence: [],
          supplements: [],
          insurance_claim: {
            id: "cl-leak-1",
            claim_kind: "in_coverage",
            official_start_date: "2026-12-01",
            coverage_end_at: "2026-12-31T16:59:59Z",
            sessions_taught: 2,
            calculated_refund_vnd: 600000,
            status: "approved",
          },
          decisions: [
            {
              id: "dec-leak-1",
              outcome: "approve_insurance_refund",
              reason: "Lớp học đã chấm dứt theo kết quả thẩm định.",
              decided_at: "2026-12-07T17:30:00Z",
            },
          ],
          payout: null,
          can_supplement: false,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    render(<TicketDetailView ticketId="tkt-lrn-leak-guard" />);

    expect(await screen.findByRole("heading", { name: "Kết quả thẩm định" })).toBeInTheDocument();
    expect(screen.queryByText(/Yêu cầu bảo hiểm 30 ngày/i)).toBeNull();
    expect(screen.queryByText(/600\.000/)).toBeNull();
  });

  test("TicketDetailView withholds Tutor payout card from Learner even if included in payment ticket payload", async () => {
    authState.isAdmin = false;
    authState.mode = "learner";
    authState.isTutor = false;

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          ticket: {
            id: "tkt-lrn-payout-guard",
            engagement_id: "eng-lrn-pay",
            category: "payment",
            description: "Kiểm tra tiến độ lớp học.",
            status: "resolved",
            created_at: "2026-12-07T15:00:00Z",
          },
          evidence: [],
          supplements: [],
          decisions: [
            {
              id: "dec-pay-1",
              outcome: "approve_unapplied_payment_refund",
              reason: "Đã xử lý hồ sơ thanh toán.",
              decided_at: "2026-12-07T17:30:00Z",
            },
          ],
          payout: {
            id: "pay-secret-1",
            status: "completed",
            amount_vnd: 480000,
            transfer_reference: "FT-SECRET-99",
          },
          can_supplement: false,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    render(<TicketDetailView ticketId="tkt-lrn-payout-guard" />);

    expect(await screen.findByRole("heading", { name: "Kết quả thẩm định" })).toBeInTheDocument();
    expect(screen.queryByText(/Chi hoàn thẩm định/i)).toBeNull();
    expect(screen.queryByText(/FT-SECRET-99/)).toBeNull();
  });

  test("AdminDisputeDetail ticket view renders manual disbursement card when payment_exception_dispositions exists", async () => {
    authState.isAdmin = true;
    authState.mode = "tutor";

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          item_kind: "ticket",
          ticket: {
            id: "tkt-disp-1",
            engagement_id: "eng-disp-1",
            category: "payment",
            description: "Hoàn tiền chuyển khoản trễ qua phiếu hỗ trợ.",
            status: "resolved",
            created_at: "2026-12-07T10:00:00Z",
          },
          engagement: {
            id: "eng-disp-1",
            tutor_id: "tutor-disp-1",
            status: "cancelled",
            monthly_tuition_vnd: 1600000,
            fee_due_vnd: 480000,
          },
          payment_exception_dispositions: [
            {
              id: "disp-ticket-1",
              ledger_id: "led-disp-1",
              engagement_id: "eng-disp-1",
              disposition: "refund_unapplied_transfer",
              status: "approved",
              approved_refund_vnd: 480000,
              payout_account_id: "tpa-disp-1",
            },
          ],
          verified_payout_accounts: [
            {
              id: "tpa-disp-1",
              bank_name: "Vietcombank",
              bank_code: "970436",
              account_number_last4: "2222",
              account_number_ref: "0071000002222",
              account_holder_name: "GIA SU B",
              verification_status: "verified",
            },
          ],
          target_payout_account: {
            id: "tpa-disp-1",
            bank_name: "Vietcombank",
            bank_code: "970436",
            account_number_last4: "2222",
            account_number_ref: "0071000002222",
            account_holder_name: "GIA SU B",
            verification_status: "verified",
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    render(<AdminDisputeDetail caseId="tkt-disp-1" caseKind="ticket" />);

    expect(await screen.findByText("Hoàn trả khoản chuyển khoản chưa áp dụng")).toBeInTheDocument();
    expect(screen.getAllByText(/480\.000 ₫/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("button", { name: /Xác nhận đã chuyển hoàn & tải biên lai/i })).toBeInTheDocument();
  });

  test("AdminDisputeDetail ticket payment exception selector targets un-disposed exception ledger and submits ledger_id", async () => {
    authState.isAdmin = true;
    authState.mode = "tutor";

    const decisionBodies: Array<Record<string, any>> = [];
    globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      const u = String(url);
      if (u.endsWith("/api/admin/disputes/tkt-exc-multi") && (!init?.method || init.method === "GET")) {
        return new Response(
          JSON.stringify({
            item_kind: "ticket",
            ticket: {
              id: "tkt-exc-multi",
              engagement_id: "eng-exc-multi",
              category: "payment",
              description: "Chuyển thừa / trùng hai lần cần hoàn đúng bút toán.",
              status: "open",
              created_at: "2026-12-07T10:00:00Z",
            },
            engagement: {
              id: "eng-exc-multi",
              tutor_id: "tutor-exc-1",
              status: "cancelled",
              monthly_tuition_vnd: 1600000,
              fee_due_vnd: 480000,
            },
            ledger: [
              {
                id: "led-done-1",
                status: "exception",
                amount_received_vnd: 480000,
                exception_reason: "duplicate",
                provider_transaction_id: "FT-DONE-1",
              },
              {
                id: "led-open-2",
                status: "exception",
                amount_received_vnd: 320000,
                exception_reason: "underpaid",
                provider_transaction_id: "FT-OPEN-2",
              },
            ],
            payment_exception_dispositions: [
              {
                id: "disp-done-1",
                ledger_id: "led-done-1",
                disposition: "refund_unapplied_transfer",
                status: "completed",
                approved_refund_vnd: 480000,
              },
            ],
            verified_payout_accounts: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (u.endsWith("/api/admin/disputes/tkt-exc-multi/decisions") && init?.method === "POST") {
        decisionBodies.push(JSON.parse(String(init.body || "{}")));
        return new Response(JSON.stringify({ decision_id: "dec-multi-1", ticket_status: "resolved" }), {
          status: 201,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;

    const { container } = render(<AdminDisputeDetail caseId="tkt-exc-multi" caseKind="ticket" />);
    const ledgerSelect = await waitFor(() => {
      const el = container.querySelector("#exception-ledger-select") as HTMLSelectElement | null;
      expect(el).not.toBeNull();
      return el!;
    });
    expect(ledgerSelect.value).toBe("led-open-2");
    expect((container.querySelector("#approved-refund-vnd") as HTMLInputElement).value).toBe("320000");
    expect(ledgerSelect.options.length).toBe(1);
    expect(ledgerSelect.options[0].value).toBe("led-open-2");
    expect(ledgerSelect.options[0].disabled).toBe(false);

    fireEvent.change(container.querySelector("#participant-reason") as HTMLTextAreaElement, {
      target: { value: "Hoàn trả khoản chuyển khoản thiếu đang treo trên sổ cái." },
    });
    fireEvent.click(screen.getByRole("button", { name: /Ban hành quyết định thẩm định/i }));

    await waitFor(() => {
      expect(decisionBodies).toHaveLength(1);
      expect(decisionBodies[0].action).toBe("approve_unapplied_payment_refund");
      expect(decisionBodies[0].ledger_id).toBe("led-open-2");
      expect(decisionBodies[0].approved_refund_vnd).toBe(320000);
    });
  });

  test("AdminDisputeDetail disables approve_unapplied_payment_refund and defaults to no_payout when all exception ledgers are completed", async () => {
    authState.isAdmin = true;
    authState.mode = "tutor";

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          item_kind: "ticket",
          ticket: {
            id: "tkt-exc-all-done",
            engagement_id: "eng-exc-done",
            category: "payment",
            description: "Khoản ngoại lệ đã hoàn tiền xong.",
            status: "open",
            created_at: "2026-12-08T10:00:00Z",
          },
          engagement: {
            id: "eng-exc-done",
            tutor_id: "tutor-exc-2",
            status: "cancelled",
            monthly_tuition_vnd: 1600000,
            fee_due_vnd: 560000,
          },
          ledger: [
            {
              id: "led-done-only",
              status: "exception",
              amount_received_vnd: 100000,
              exception_reason: "late",
              provider_transaction_id: "105992318",
            },
          ],
          payment_exception_dispositions: [
            {
              id: "disp-done-only",
              ledger_id: "led-done-only",
              disposition: "refund_unapplied_transfer",
              status: "completed",
              approved_refund_vnd: 100000,
            },
          ],
          verified_payout_accounts: [],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    const { container } = render(<AdminDisputeDetail caseId="tkt-exc-all-done" caseKind="ticket" />);
    const actionSelect = await waitFor(() => {
      const el = container.querySelector("#decision-action") as HTMLSelectElement | null;
      expect(el).not.toBeNull();
      return el!;
    });
    expect(actionSelect.value).toBe("no_payout");
    const unappliedOption = Array.from(actionSelect.options).find(
      (o) => o.value === "approve_unapplied_payment_refund",
    );
    expect(unappliedOption?.disabled).toBe(true);
    expect(container.querySelector("#exception-ledger-select")).toBeNull();
  });

  test("AdminDisputeQueue hides raw internal UUIDs and shows readable class, tutor, and payment references", async () => {
    currentAdminView = "disputes";
    authState.isAdmin = true;
    authState.mode = "tutor";

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [
            {
              item_kind: "payment_exception",
              case_id: "40c4ea91-0000-4000-8000-000000000001",
              engagement_id: "eng-1",
              category: "payment",
              status: "completed",
              exception_reason: "late",
              amount_vnd: 540000,
              created_at: "2026-12-08T16:16:00Z",
              summary: "Ngoại lệ thanh toán (Chuyển khoản trễ hạn)",
              request_code: "REQ-ABC123",
              class_title: "Toán lớp 9",
              tutor_name: "Gia sư Lan",
              payment_reference: "SEPAY-540000",
            },
          ],
          total: 1,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    render(<AdminDisputeQueue />);
    expect(await screen.findByText(/Lớp: REQ-ABC123 — Toán lớp 9/i)).toBeInTheDocument();
    expect(screen.getByText(/Gia sư: Gia sư Lan/i)).toBeInTheDocument();
    expect(screen.getByText(/Mã GD: SEPAY-540000/i)).toBeInTheDocument();
    expect(screen.queryByText(/Mã hồ sơ:/i)).toBeNull();
  });

  test("AdminDisputeQueue transactions tab renders 'Đã nộp tiền cọc' for paid deposit and readable class/tutor info", async () => {
    currentAdminView = "transactions";
    authState.isAdmin = true;
    authState.mode = "tutor";

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          items: [
            {
              record_kind: "obligation",
              id: "ob-dep-1",
              engagement_id: "eng-dep-1",
              kind: "postpaid_deposit",
              amount_vnd: 100000,
              status: "paid",
              open_due_at: "2026-12-18T16:00:00Z",
              request_code: "REQ-ABC123",
              class_title: "Toán lớp 9",
              tutor_name: "Gia sư Minh Quân",
              latest_ledger: null,
              exception_disposition: null,
            },
          ],
          total: 1,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    render(<AdminDisputeQueue />);
    expect(await screen.findByText("Đã nộp tiền cọc")).toBeInTheDocument();
    expect(screen.queryByText("Đã thanh toán phí môi giới")).toBeNull();
    expect(screen.getByText(/Lớp: REQ-ABC123 — Toán lớp 9 · Gia sư: Gia sư Minh Quân/i)).toBeInTheDocument();
    expect(screen.queryByText(/Mã lớp:/i)).toBeNull();
  });

  test("AdminDisputeDetail renders Lớp học liên quan, Gia sư, Mã giao dịch ngân hàng and hides raw Mã hồ sơ UUID", async () => {
    authState.isAdmin = true;
    authState.mode = "tutor";

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          item_kind: "payment_exception",
          ledger: {
            id: "40c4ea91-0000-4000-8000-000000000001",
            status: "exception",
            amount_received_vnd: 540000,
            exception_reason: "late",
            provider_transaction_id: "SEPAY-540000",
            bank_completed_at: "2026-12-08T16:16:00Z",
          },
          engagement: {
            id: "eng-exc-1",
            tutor_id: "tutor-exc-1",
            status: "cancelled",
            monthly_tuition_vnd: 1800000,
            fee_due_vnd: 540000,
          },
          tuition_request: {
            id: "abc12300-0000-4000-8000-000000000001",
            title: "Toán lớp 9",
            status: "closed",
          },
          tutor_name: "Gia sư Minh Quân",
          disposition: null,
          verified_payout_accounts: [],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    render(<AdminDisputeDetail caseId="40c4ea91-0000-4000-8000-000000000001" caseKind="payment_exception" />);
    expect(await screen.findByText("Lớp học liên quan")).toBeInTheDocument();
    expect(screen.getByText("REQ-ABC123 — Toán lớp 9")).toBeInTheDocument();
    expect(screen.getByText("Gia sư Minh Quân")).toBeInTheDocument();
    expect(screen.getByText("SEPAY-540000")).toBeInTheDocument();
    expect(screen.queryByText("Mã hồ sơ")).toBeNull();
  });
});
