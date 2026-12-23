import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const routerPushMock = vi.fn();
const pushToastMock = vi.fn();

const authState = {
  user: { id: "tutor-1", email: "tutor@test.local" },
  profile: {
    id: "tutor-1",
    email: "tutor@test.local",
    display_name: "Gia sư Lan",
    contact_phone: "0901234567",
    avatar_url: "",
    is_parent: true,
    is_tutor: true,
    active_role: "tutor" as "learner" | "tutor",
  },
  mode: "tutor" as "learner" | "tutor",
  isTutor: true,
  isAdmin: false,
  isLoading: false,
  switchMode: vi.fn(),
  updateProfile: vi.fn(),
  refreshProfile: vi.fn(),
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: routerPushMock, refresh: vi.fn() }),
  usePathname: () => "/transactions",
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

import AccountSettingsPage from "@/app/account/settings/page";
import { apiFetch, ApiClientError, bumpApiSessionGeneration } from "@/lib/apiClient";
import { MyApplicationsList } from "@/components/applications/MyApplicationsList";
import { PublicClassDetail } from "@/components/classes/PublicClassDetail";
import { FeePlanSelector } from "@/components/transactions/FeePlanSelector";
import { TransactionDetailView } from "@/components/transactions/TransactionDetailView";
import { TransactionListView } from "@/components/transactions/TransactionListView";
import { VietQrPaymentView } from "@/components/transactions/VietQrPaymentView";
import { ScheduleReportForm } from "@/components/bookings/ScheduleReportForm";

describe("T035: PA5 apiClient, MyApplications fallback, FeePlanSelector HTML & VietQrPaymentView lifecycle", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    routerPushMock.mockReset();
    pushToastMock.mockReset();
    fetchMyApplicationsMock.mockReset();
    withdrawApplicationMock.mockReset();
    authState.isTutor = true;
    authState.mode = "tutor";
    authState.profile.is_tutor = true;
    authState.profile.active_role = "tutor";
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.useRealTimers();
  });

  test("apiClient surfaces explicit server detail on GET 503, preserves outcome_unknown on POST 503, and extracts 409 existingId", async () => {
    globalThis.fetch = vi.fn().mockImplementation(async (_url: string, init?: RequestInit) => {
      const method = (init?.method || "GET").toUpperCase();
      if (method === "GET") {
        return new Response(JSON.stringify({ detail: "Dịch vụ lưu trữ tạm bảo trì." }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (method === "POST") {
        return new Response(JSON.stringify({ detail: "Gateway timeout" }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;

    await expect(apiFetch("/api/transactions")).rejects.toMatchObject({
      kind: "server",
      status: 503,
      message: "Dịch vụ lưu trữ tạm bảo trì.",
    });

    await expect(apiFetch("/api/transactions/eng-1/plans", { method: "POST", body: {} })).rejects.toMatchObject({
      kind: "outcome_unknown",
      status: 503,
    });

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          detail: "Yêu cầu bảo hiểm đang chờ xử lý.",
          existing_id: "tkt-existing-99",
        }),
        { status: 409, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    try {
      await apiFetch("/api/transactions/eng-1/insurance/claim", { method: "POST", body: {} });
      expect.unreachable("Should have thrown 409 ApiClientError");
    } catch (err) {
      expect(err).toBeInstanceOf(ApiClientError);
      const apiErr = err as ApiClientError;
      expect(apiErr.kind).toBe("conflict");
      expect(apiErr.existingId).toBe("tkt-existing-99");
    }
  });

  test("MyApplicationsList renders idempotent fallback provision button when selected application lacks engagement_id", async () => {
    fetchMyApplicationsMock.mockResolvedValue([
      {
        id: "app-selected-legacy",
        request_id: "req-1",
        tutor_id: "tutor-1",
        tutor_profile_id: "tp-1",
        tutor_display_name: "Gia sư Lan",
        note: "Sẵn sàng nhận lớp",
        proposed_rate: 250000,
        proposed_rate_unit: "session",
        status: "selected",
        applied_at: "2026-12-05T08:00:00Z",
        updated_at: "2026-12-05T09:00:00Z",
        selected_at: "2026-12-05T09:00:00Z",
        can_withdraw: false,
        engagement_id: null,
        engagement_status: null,
        class_summary: {
          title: "Toán 12 Ôn Thi",
          subject: "Toán",
          additional_subjects: [],
          grade: "grade_12",
          learning_mode: "in_person",
          public_street: "Nguyễn Văn Cừ",
          district: "Quận 5",
          public_area: "TP.HCM",
          schedule_type: "fixed",
          sessions_per_week: 2,
          session_minutes: 90,
          budget: 250000,
          price_unit: "session",
          four_week_estimate_vnd: 2000000,
          status: "available",
        },
      },
    ]);

    const fetchCalls: string[] = [];
    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
      fetchCalls.push(String(url));
      return new Response(JSON.stringify({ engagement_id: "eng-provisioned-123" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as unknown as typeof fetch;

    const user = userEvent.setup();
    render(<MyApplicationsList />);

    const provisionBtn = await screen.findByRole("button", { name: /Khởi tạo kết nối lớp học/i });
    await user.click(provisionBtn);

    await waitFor(() => {
      expect(fetchCalls.some((u) => u.includes("/api/transactions/from-application/app-selected-legacy"))).toBe(true);
      expect(routerPushMock).toHaveBeenCalledWith("/transactions/eng-provisioned-123");
    });
  });

  describe("Fee plan safety", () => {
    const plans = {
      engagement: { id: "eng-1", status: "selected", payment_plan: "prepaid" },
      quote: { tuition_amount_vnd: 250000, tuition_unit: "session", sessions_per_week: 2,
        session_duration_minutes: 90, monthly_tuition_vnd: 2000000, quote_changed: true },
      initial_payment_open_due_at: "2026-12-07T12:00:00Z",
      is_pilot_window: true,
      has_verified_payout_account: true,
      offers: [
        { payment_plan: "prepaid", label: "Trả trước", selectable: true, fee_due_vnd: 600000 },
        { payment_plan: "postpaid", label: "Trả sau", selectable: true, fee_due_vnd: 700000, deposit_vnd: 100000 },
      ],
    };
    const submit = () => screen.getByRole("button", { name: /Tiếp tục mở/ });
    const check = () => screen.findByRole("button", { name: "Kiểm tra trạng thái" });

    beforeEach(() => {
      bumpApiSessionGeneration();
      globalThis.fetch = vi.fn().mockResolvedValueOnce(Response.json(plans));
    });

    test.each(["prepaid", "postpaid"])("locks %s during delayed POST and ignores double click", async (plan) => {
      let finish!: (response: Response) => void;
      vi.mocked(fetch).mockReturnValueOnce(new Promise((resolve) => { finish = resolve; }));
      render(<FeePlanSelector engagementId="eng-1" />);
      const radios = await screen.findAllByRole("radio");
      const index = plan === "postpaid" ? 1 : 0;
      fireEvent.click(radios[index]);
      const button = submit();
      fireEvent.click(button);
      fireEvent.click(button);
      await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
      expect(button).toBeDisabled();
      expect(screen.getByRole("button", { name: /Làm mới báo giá/ })).toBeDisabled();
      radios.forEach((radio) => expect(radio).toBeDisabled());
      await userEvent.click(radios[1 - index]);
      expect(radios[index]).toBeChecked();
      expect(JSON.parse(String(vi.mocked(fetch).mock.calls[1][1]?.body))).toEqual({
        operation_id: expect.any(String), payment_plan: plan, expected_monthly_vnd: 2000000,
        expected_fee_vnd: index ? 700000 : 600000,
      });
      finish(Response.json({ engagement_id: "eng-1", status: "awaiting_payment",
        obligation_id: "ob-1", obligation_kind: index ? "postpaid_deposit" : "prepaid_fee" }));
      await waitFor(() => expect(routerPushMock).toHaveBeenCalledWith("/transactions/eng-1/pay"));
      expect(fetch).toHaveBeenCalledTimes(2);
      expect(button).toBeDisabled();
    });

    test("timeout survives navigation and inconclusive checks until the exact postpaid operation matches", async () => {
      vi.mocked(fetch).mockRejectedValueOnce(new DOMException("Timeout", "TimeoutError"));
      const view = render(<FeePlanSelector engagementId="eng-1" />);
      fireEvent.click(await screen.findByRole("radio", { name: /Trả sau/ }));
      fireEvent.click(submit());
      await check();
      expect(submit()).toBeDisabled();
      const { operation_id } = JSON.parse(String(vi.mocked(fetch).mock.calls[1][1]?.body));
      expect(operation_id).toBeTruthy();
      view.unmount();
      vi.mocked(fetch).mockResolvedValueOnce(Response.json(plans));
      render(<FeePlanSelector engagementId="eng-1" />);
      const saved = { ...plans.engagement, status: "awaiting_payment", payment_plan: "postpaid", commit_operation_id: operation_id };
      for (const response of [
        Response.json({}, { status: 503 }),
        Response.json({ ...plans, engagement: { ...saved, commit_operation_id: "other" } }),
        Response.json({ ...plans, engagement: { ...saved, payment_plan: "prepaid" } }),
        Response.json({ ...plans, engagement: { ...saved, id: "other" } }),
      ]) {
        vi.mocked(fetch).mockResolvedValueOnce(response);
        fireEvent.click(await check());
        await check();
        expect(screen.getByRole("radio", { name: /Trả sau/ })).toBeChecked();
        expect(submit()).toBeDisabled();
        expect(routerPushMock).not.toHaveBeenCalled();
      }
      vi.mocked(fetch).mockResolvedValueOnce(Response.json({ ...plans, engagement: saved }));
      fireEvent.click(await check());
      expect(await screen.findByRole("link", { name: /Tiếp tục mở/ })).toHaveAttribute("href", "/transactions/eng-1/pay");
      expect(vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === "POST")).toHaveLength(1);
      expect(routerPushMock).not.toHaveBeenCalled();
    });

    test("failed refresh after conflict cannot submit a stale offer", async () => {
      vi.mocked(fetch).mockResolvedValueOnce(Response.json({ detail: "Báo giá đã đổi" }, { status: 409 }))
        .mockResolvedValueOnce(Response.json({}, { status: 503 }))
        .mockResolvedValueOnce(Response.json({ ...plans, offers: [plans.offers[0]] }));
      render(<FeePlanSelector engagementId="eng-1" />);
      fireEvent.click(await screen.findByRole("button", { name: /Tiếp tục mở/ }));
      const retry = await screen.findByRole("button", { name: "Thử lại" });
      expect(screen.queryByText(/Tiếp tục mở/)).toBeNull();
      fireEvent.click(retry);
      await screen.findByText("Trả trước");
      expect(screen.getAllByRole("radio")).toHaveLength(1);
      expect(fetch).toHaveBeenCalledTimes(4);
    });

    test("a new authenticated session cannot inherit a pending operation", async () => {
      vi.mocked(fetch).mockRejectedValueOnce(new TypeError("Offline"))
        .mockResolvedValueOnce(Response.json(plans));
      const view = render(<FeePlanSelector engagementId="eng-1" />);
      fireEvent.click(await screen.findByRole("button", { name: /Tiếp tục mở/ }));
      await check();
      view.unmount();
      bumpApiSessionGeneration();
      render(<FeePlanSelector engagementId="eng-1" />);
      expect(await screen.findByRole("button", { name: /Tiếp tục mở/ })).toBeEnabled();
      expect(screen.queryByText("Kiểm tra trạng thái")).toBeNull();
    });

    test.each([408, 503, 200])("keeps a lock on ambiguous HTTP %i until cancellation", async (status) => {
      vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status }))
        .mockResolvedValueOnce(Response.json({ ...plans, engagement: { ...plans.engagement, status: "cancelled" } }));
      render(<FeePlanSelector engagementId="eng-1" />);
      fireEvent.click(await screen.findByRole("button", { name: /Tiếp tục mở/ }));
      fireEvent.click(await check());
      await screen.findByText(/đã kết thúc hoặc bị hủy/);
      expect(screen.queryByText(/Tiếp tục mở/)).toBeNull();
      expect(routerPushMock).not.toHaveBeenCalled();
    });

    test("409 refreshes changed quote before explicit resubmission and respects expiry", async () => {
      const conflict = () => Response.json({ detail: "Báo giá đã đổi" }, { status: 409 });
      vi.mocked(fetch).mockResolvedValueOnce(conflict())
        .mockResolvedValueOnce(Response.json({ ...plans, offers: [{ ...plans.offers[0], fee_due_vnd: 630000 }] }))
        .mockResolvedValueOnce(conflict())
        .mockResolvedValueOnce(Response.json({ ...plans, is_open_window_expired: true }));
      render(<FeePlanSelector engagementId="eng-1" />);
      fireEvent.click(await screen.findByRole("button", { name: /Tiếp tục mở/ }));
      await screen.findByText(/630\.000/);
      expect(fetch).toHaveBeenCalledTimes(3);
      fireEvent.click(submit());
      await screen.findByText(/Đã quá thời hạn/);
      const bodies = [1, 3].map((i) => JSON.parse(String(vi.mocked(fetch).mock.calls[i][1]?.body)));
      expect(bodies[1].operation_id).not.toBe(bodies[0].operation_id);
      expect(bodies[1].expected_fee_vnd).toBe(630000);
      expect(screen.queryByText(/Tiếp tục mở/)).toBeNull();
    });
  });

  test("FeePlanSelector renders valid <label> HTML hierarchy without block <div>/<p> descendants and gates FR-018 Postpaid", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          engagement: { id: "eng-1", payment_plan: "prepaid", fee_due_vnd: 600000 },
          quote: {
            tuition_amount_vnd: 250000,
            tuition_unit: "session",
            sessions_per_week: 2,
            session_duration_minutes: 90,
            slot_durations_minutes: [90, 90],
            monthly_tuition_vnd: 2000000,
            quote_changed: false,
          },
          is_pilot_window: true,
          pilot_ends_at: "2026-12-31T16:59:59Z",
          initial_payment_open_due_at: "2026-12-07T12:00:00Z",
          has_verified_payout_account: false,
          verified_payout_account: null,
          offers: [
            {
              payment_plan: "prepaid",
              label: "Trả trước (30%)",
              commission_rate: 0.3,
              fee_due_vnd: 600000,
              deposit_vnd: 0,
              selectable: true,
              disabled_reason: null,
            },
            {
              payment_plan: "postpaid",
              label: "Trả sau thí điểm (35% + cọc 100.000 ₫)",
              commission_rate: 0.35,
              fee_due_vnd: 700000,
              deposit_vnd: 100000,
              selectable: false,
              disabled_reason: "Cần xác minh tài khoản ngân hàng nhận hoàn cọc trước khi chọn Trả sau.",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    const { container } = render(<FeePlanSelector engagementId="eng-1" />);
    await screen.findByText(/Trả trước \(30%\)/i);

    expect(container.querySelectorAll("label div, label p").length).toBe(0);
    expect(screen.getByText(/Cần xác minh tài khoản ngân hàng nhận hoàn cọc/i)).toBeInTheDocument();
  });

  test("FeePlanSelector renders expired alert and hides payment CTA when engagement is cancelled or 24h window expired", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          engagement: { id: "eng-expired", status: "cancelled", payment_plan: "prepaid", fee_due_vnd: 600000 },
          quote: {
            tuition_amount_vnd: 250000,
            tuition_unit: "session",
            sessions_per_week: 2,
            session_duration_minutes: 90,
            slot_durations_minutes: [90, 90],
            monthly_tuition_vnd: 2000000,
            quote_changed: false,
          },
          is_pilot_window: true,
          pilot_ends_at: "2026-12-31T16:59:59Z",
          initial_payment_open_due_at: "2026-12-06T12:00:00Z",
          is_open_window_expired: true,
          has_verified_payout_account: false,
          verified_payout_account: null,
          offers: [
            {
              payment_plan: "prepaid",
              label: "Trả trước (30%)",
              commission_rate: 0.3,
              fee_due_vnd: 600000,
              deposit_vnd: 0,
              selectable: false,
              disabled_reason: "Đã quá 24 giờ mở thanh toán, lớp đã tự động hủy.",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    render(<FeePlanSelector engagementId="eng-expired" />);
    const alertBox = await screen.findByRole("alert");
    expect(alertBox).toHaveTextContent(/Đã quá thời hạn 24 giờ mở thanh toán/i);
    expect(screen.queryByRole("button", { name: /Tiếp tục mở mã thanh toán QR/i })).toBeNull();
  });

  test("VietQrPaymentView renders receipt on already-paid refresh, polls every 5s, regenerates fresh opId on expiry, and shows non-prod sandbox controls", async () => {
    const postSessionOpIds: string[] = [];
    let statusPollCount = 0;

    // 1. Already-paid obligation renders receipt without POST /sessions
    globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      const u = String(url);
      if (u.endsWith("/api/transactions/eng-paid")) {
        return new Response(
          JSON.stringify({
            engagement: { id: "eng-paid", status: "assigned", contact_released_at: "2026-12-06T08:00:00Z" },
            obligations: [{ id: "ob-1", kind: "prepaid_fee", amount_due_vnd: 480000, status: "paid" }],
            ledger: [{ obligation_id: "ob-1", status: "matched", reconciled_at: "2026-12-06T08:00:00Z" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (u.includes("/sessions") && init?.method === "POST") {
        postSessionOpIds.push("unexpected");
      }
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;

    const { unmount } = render(<VietQrPaymentView engagementId="eng-paid" />);
    await screen.findByText(/Đã đối soát thanh toán thành công/i);
    expect(postSessionOpIds).toHaveLength(0);
    unmount();

    // 2. Open session with sandbox_enabled=true -> auto-polls at 5s & regenerates QR with fresh operation_id when expired
    vi.useFakeTimers({ shouldAdvanceTime: true });
    let dueAtIso = new Date(Date.now() + 600_000).toISOString();

    globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      const u = String(url);
      if (u.endsWith("/api/transactions/eng-open")) {
        return new Response(
          JSON.stringify({
            engagement: { id: "eng-open", status: "fee_pending" },
            obligations: [{ id: "ob-2", kind: "prepaid_fee", amount_due_vnd: 480000, status: "open" }],
            ledger: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (u.endsWith("/api/payments/eng-open/sessions") && init?.method === "POST") {
        const parsed = JSON.parse(String(init.body || "{}"));
        postSessionOpIds.push(parsed.operation_id);
        return new Response(
          JSON.stringify({
            session: {
              id: "sess-1",
              reference: "TB0123456789ABCD",
              amount_vnd: 480000,
              qr_created_at: new Date().toISOString(),
              payment_due_at: dueAtIso,
              status: "open",
            },
            qr: {
              reference: "TB0123456789ABCD",
              qr_image_url: "data:image/svg+xml,<svg/>",
              qr_payload: "VIETQR|SANDBOX",
              bank_name: "Vietcombank",
              bank_bin: "970436",
              account_no: "1029384756",
              account_name: "CONG TY TUTORBRIDGE",
              amount_vnd: 480000,
            },
            sandbox_enabled: true,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (u.endsWith("/api/payments/sessions/sess-1/status")) {
        statusPollCount += 1;
        return new Response(
          JSON.stringify({
            session: { id: "sess-1", status: "open", payment_due_at: dueAtIso },
            ledger: null,
            bank_completed_at: null,
            payment_reconciled_at: null,
            sandbox_enabled: true,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;

    render(<VietQrPaymentView engagementId="eng-open" />);
    await screen.findByText(/Chế độ thử nghiệm \(Sandbox\)/i);
    expect(screen.getByText(/1029 3847 56/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Sao chép số TK/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Sao chép nội dung CK/i })).toBeInTheDocument();
    expect(postSessionOpIds).toHaveLength(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5200);
    });
    expect(statusPollCount).toBeGreaterThanOrEqual(1);

    // Expire countdown and click Tạo mã QR mới -> fresh operation_id
    dueAtIso = new Date(Date.now() + 900_000).toISOString();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(605_000);
    });

    const regenBtn = await screen.findByRole("button", { name: /Tạo mã QR mới/i });
    fireEvent.click(regenBtn);

    await waitFor(() => {
      expect(postSessionOpIds).toHaveLength(2);
      expect(postSessionOpIds[1]).not.toBe(postSessionOpIds[0]);
    });
  });

  test("PublicClassDetail distinguishes suspended-tutor lockout messaging from unverified-applicant copy (T043)", async () => {
    authState.isTutor = false;
    authState.mode = "learner";
    authState.profile.is_tutor = false;
    authState.profile.active_role = "learner";

    let suspended = true;
    globalThis.fetch = vi.fn().mockImplementation(async (url: string) => {
      const u = String(url);
      if (u.endsWith("/api/classes/cls-susp-1")) {
        return new Response(
          JSON.stringify({
            id: "cls-susp-1",
            title: "Lớp Lý 11 Ôn Thi",
            subject: "Vật lý",
            additional_subjects: [],
            grade: "grade_11",
            learning_mode: "online",
            public_street: "",
            district: "",
            public_area: "Online",
            schedule_type: "flexible",
            sessions_per_week: 2,
            session_minutes: 90,
            budget: 220000,
            price_unit: "session",
            four_week_estimate_vnd: 1760000,
            status: "available",
            created_at: "2026-12-06T08:00:00Z",
            student_information: "Cần ôn tập điện học.",
            tutor_requirements: "Kiên nhẫn.",
            student_notes: "",
            schedule_slots: [{ day_of_week: "saturday", start_time: "09:00", end_time: "11:00" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (u.includes("/viewer-state")) {
        return new Response(
          JSON.stringify({
            can_apply: false,
            reason: "not_tutor_role",
            message: "Cần ở chế độ Gia sư",
            existing_application: null,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (u.includes("/api/tutors/verification-status")) {
        return new Response(
          JSON.stringify({
            has_application: suspended,
            is_verified_tutor: false,
            current_verification: null,
            tutor_profile: suspended
              ? { id: "tp-1", verification_status: "suspended", suspended_reason: "Vi phạm quy định cam kết lịch dạy." }
              : null,
            update_revision: null,
            suspension: suspended
              ? { verification_status: "suspended", suspended_reason: "Vi phạm quy định cam kết lịch dạy.", suspension_version: 1 }
              : null,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;

    const { unmount } = render(<PublicClassDetail classId="cls-susp-1" />);
    await screen.findByText("Hồ sơ gia sư đang tạm ngưng");
    expect(screen.getByText(/Vi phạm quy định cam kết lịch dạy/i)).toBeInTheDocument();
    expect(screen.queryByText("Cần ở chế độ Gia sư để ứng tuyển")).toBeNull();
    unmount();

    suspended = false;
    render(<PublicClassDetail classId="cls-susp-1" />);
    await screen.findByText("Cần ở chế độ Gia sư để ứng tuyển");
    expect(screen.getByText(/chưa đăng ký hoặc chưa có hồ sơ Gia sư được phê duyệt/i)).toBeInTheDocument();
    expect(screen.queryByText("Hồ sơ gia sư đang tạm ngưng")).toBeNull();
  });

  test("AccountSettingsPage renders TutorPayoutAccountSection with contextual refund note for suspended tutors while hiding it for unverified learners (T052, T054)", async () => {
    authState.isTutor = false;
    authState.mode = "learner";
    authState.profile.is_tutor = false;
    authState.profile.active_role = "learner";

    let suspended = true;
    const payoutCalls: Array<{ method: string; url: string }> = [];

    globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      const u = String(url);
      const method = (init?.method || "GET").toUpperCase();
      if (u.includes("/api/tutors/verification-status")) {
        return new Response(
          JSON.stringify({
            has_application: suspended,
            is_verified_tutor: false,
            current_verification: null,
            tutor_profile: suspended
              ? { id: "tp-1", verification_status: "suspended", suspended_reason: "Đang chờ đối soát hoàn phí" }
              : null,
            update_revision: null,
            suspension: suspended
              ? { verification_status: "suspended", suspended_reason: "Đang chờ đối soát hoàn phí", suspension_version: 1 }
              : null,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (u.includes("/api/tutors/me/payout-accounts")) {
        payoutCalls.push({ method, url: u });
        if (method === "GET") {
          return new Response(JSON.stringify({ active_account: null }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        if (method === "POST") {
          return new Response(
            JSON.stringify({
              active_account: {
                id: "pa-susp-1",
                bank_code: "970436",
                bank_name: "Vietcombank",
                account_number_last4: "6666",
                account_holder_name: "GIA SU LAN",
                verification_status: "pending",
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (method === "DELETE") {
          return new Response(JSON.stringify({ deactivated: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
      }
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;

    const user = userEvent.setup();
    const { unmount } = render(<AccountSettingsPage />);

    await screen.findByText("Tài khoản ngân hàng nhận hoàn phí / hoàn cọc");
    expect(screen.getByText(/Hồ sơ gia sư hiện đang tạm ngưng/i)).toBeInTheDocument();
    expect(screen.getByText(/Đang chờ đối soát hoàn phí/i)).toBeInTheDocument();

    const accInput = await screen.findByLabelText(/Số tài khoản/i);
    const holderInput = screen.getByLabelText(/Tên chủ tài khoản/i);
    await user.type(accInput, "0071009996666");
    await user.type(holderInput, "GIA SU LAN");
    await user.click(screen.getByRole("button", { name: /Lưu & gửi xác minh/i }));

    await screen.findByText(/Vietcombank \(970436\) · \*\*\*\*6666/i);
    expect(payoutCalls.some((c) => c.method === "POST")).toBe(true);

    await user.click(screen.getByRole("button", { name: /Gỡ tài khoản/i }));
    await screen.findByRole("heading", { name: /Xác nhận gỡ tài khoản ngân hàng/i });
    expect(payoutCalls.some((c) => c.method === "DELETE")).toBe(false);
    await user.click(screen.getByRole("button", { name: /Xác nhận gỡ/i }));
    await waitFor(() => {
      expect(payoutCalls.some((c) => c.method === "DELETE" && c.url.includes("pa-susp-1"))).toBe(true);
    });
    unmount();

    // Unverified learner (is_tutor = false, verification_status not suspended) does NOT render payout section
    suspended = false;
    payoutCalls.length = 0;
    render(<AccountSettingsPage />);
    await waitFor(() => {
      expect(screen.getByText(/Gia sư Lan/i)).toBeInTheDocument();
    });
    expect(screen.queryByText("Tài khoản ngân hàng nhận hoàn phí / hoàn cọc")).toBeNull();
    expect(payoutCalls.length).toBe(0);
  });

  test("TransactionListView hides description and 4 summary statistic/skeleton cards while retaining title, refresh, filters, and items", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          summary: {
            total_paid_vnd: 1200000,
            pending_count: 1,
            held_deposit_vnd: 100000,
            pending_refund_vnd: 0,
          },
          items: [
            {
              engagement_id: "eng-tx-1",
              class_title: "Vật lý 11",
              subject: "Vật lý",
              district: "Quận 3",
              payment_plan: "prepaid",
              commission_rate: 0.3,
              monthly_tuition_vnd: 2400000,
              fee_due_vnd: 720000,
              status: "assigned",
              selected_at: "2026-12-06T08:00:00Z",
            },
          ],
          page: 1,
          page_size: 10,
          total: 1,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    render(<TransactionListView />);
    expect(screen.getByRole("heading", { name: "Giao dịch" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Làm mới/i })).toBeInTheDocument();

    // During initial load or after ready, neither subtitle nor the 4 summary cards appear
    expect(screen.queryByText(/Theo dõi phí nhận lớp, khoản cọc trả sau/i)).toBeNull();
    expect(screen.queryByText("Tổng phí đã đối soát")).toBeNull();
    expect(screen.queryByText("Giao dịch đang chờ")).toBeNull();
    expect(screen.queryByText("Tiền cọc đang giữ")).toBeNull();
    expect(screen.queryByText("Chờ hoàn cọc / hoàn phí")).toBeNull();

    await screen.findByText("Vật lý 11");
    const tabs = screen.getAllByRole("tab");
    expect(screen.getByRole("tab", { name: "Tất cả" })).toBeInTheDocument();
    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: "ArrowLeft" });
    expect(tabs.at(-1)).toHaveFocus();
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveAccessibleName("Tất cả");
    fireEvent.keyDown(tabs.at(-1)!, { key: "Home" });
    expect(tabs[0]).toHaveFocus();
    expect(screen.getByRole("searchbox", { name: /Tìm theo tên lớp hoặc mã lớp/i })).toBeInTheDocument();
    expect(screen.queryByText("Tổng phí đã đối soát")).toBeNull();
  });

  test("TransactionDetailView displays arbitration/parent cancellation cause instead of 24h payment timeout when engagement cancelled after payment", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          engagement: {
            id: "eng-parent-cancel",
            status: "cancelled",
            payment_plan: "postpaid",
            commission_rate: 0.35,
            monthly_tuition_vnd: 2000000,
            fee_due_vnd: 700000,
            selected_at: "2026-12-01T08:00:00Z",
            contact_released_at: "2026-12-01T08:10:00Z",
          },
          tuition_request: {
            id: "req-1",
            title: "Toán 9 · Quận 1",
            subject: "Toán",
            grade: "grade_9",
            recruitment_pause_reason: "class_cancelled",
          },
          obligations: [
            {
              id: "ob-dep",
              kind: "postpaid_deposit",
              amount_due_vnd: 100000,
              open_due_at: "2026-12-02T08:00:00Z",
              status: "paid",
            },
          ],
          sessions: [],
          ledger: [
            {
              id: "led-dep",
              obligation_id: "ob-dep",
              status: "matched",
              amount_received_vnd: 100000,
              provider_transaction_id: "FT123",
              bank_completed_at: "2026-12-01T08:09:00Z",
              reconciled_at: "2026-12-01T08:10:00Z",
            },
          ],
          deposit_refunds: [
            {
              id: "dr-1",
              approved_amount_vnd: 100000,
              status: "approved",
              payout_destination_ref: "Vietcombank ****5678",
              review_reason: "Phụ huynh xin dừng lớp trước khi bắt đầu.",
            },
          ],
          payouts: [],
          payment_exception_dispositions: [],
          insurance_claim: null,
          decisions: [
            {
              id: "dec-1",
              outcome: "approve_deposit_refund",
              reason: "Phụ huynh hủy lớp, duyệt hoàn trả cọc 100.000 ₫ cho gia sư.",
              decided_at: "2026-12-02T10:00:00Z",
            },
          ],
          schedule_report: null,
          tickets: [],
          released_contact: null,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    render(<TransactionDetailView engagementId="eng-parent-cancel" />);
    const alertBox = await screen.findByRole("alert");
    expect(alertBox).toHaveTextContent(/Lượt nhận lớp đã hủy và được duyệt hoàn trả tiền đặt cọc/i);
    expect(alertBox).toHaveTextContent(/Phụ huynh hủy lớp, duyệt hoàn trả cọc 100\.000 ₫/i);
    expect(screen.queryByText(/quá thời hạn 24 giờ mở thanh toán/i)).toBeNull();
  });

  test("TransactionDetailView hides deposit card and ledger accordion for prepaid without exceptions, and reveals them when exception exists", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          engagement: {
            id: "eng-prepaid-clean",
            status: "contact_unlocked",
            payment_plan: "prepaid",
            commission_rate: 0.3,
            monthly_tuition_vnd: 2000000,
            fee_due_vnd: 600000,
            selected_at: "2026-12-01T08:00:00Z",
            contact_released_at: "2026-12-01T08:10:00Z",
          },
          tuition_request: {
            id: "req-prepaid-1",
            title: "Toán 10 · Trả trước",
            subject: "Toán",
            grade: "grade_10",
          },
          obligations: [
            {
              id: "ob-pre",
              kind: "prepaid_fee",
              amount_due_vnd: 600000,
              open_due_at: "2026-12-02T08:00:00Z",
              status: "paid",
            },
          ],
          sessions: [],
          ledger: [
            {
              id: "led-pre",
              obligation_id: "ob-pre",
              status: "matched",
              amount_received_vnd: 600000,
              provider_transaction_id: "FT-PRE-1",
              bank_completed_at: "2026-12-01T08:09:00Z",
              reconciled_at: "2026-12-01T08:10:00Z",
            },
          ],
          deposit_refunds: [],
          payouts: [],
          payment_exception_dispositions: [],
          insurance_claim: null,
          decisions: [],
          schedule_report: null,
          tickets: [],
          released_contact: null,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    const { unmount } = render(<TransactionDetailView engagementId="eng-prepaid-clean" />);
    await screen.findByRole("heading", { name: "Phí môi giới nhận lớp" });
    expect(screen.queryByRole("heading", { name: /Khoản cọc tách biệt/i })).toBeNull();
    expect(screen.queryByRole("heading", { name: /Hoàn tiền bảo hiểm/i })).toBeNull();
    expect(screen.queryByText(/Phương án Trả trước không áp dụng khoản cọc/i)).toBeNull();
    expect(screen.queryByText(/Lịch sử đối soát ngân hàng/i)).toBeNull();
    unmount();

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          engagement: {
            id: "eng-prepaid-exc",
            status: "selected_pending_payment",
            payment_plan: "prepaid",
            commission_rate: 0.3,
            monthly_tuition_vnd: 2000000,
            fee_due_vnd: 600000,
            selected_at: "2026-12-01T08:00:00Z",
            contact_released_at: null,
          },
          tuition_request: {
            id: "req-prepaid-2",
            title: "Toán 10 · Ngoại lệ",
            subject: "Toán",
            grade: "grade_10",
          },
          obligations: [
            {
              id: "ob-pre-2",
              kind: "prepaid_fee",
              amount_due_vnd: 600000,
              open_due_at: "2026-12-02T08:00:00Z",
              status: "pending",
            },
          ],
          sessions: [],
          ledger: [
            {
              id: "led-exc-1",
              obligation_id: "ob-pre-2",
              status: "exception",
              amount_received_vnd: 500000,
              provider_transaction_id: "FT-EXC-1",
              bank_completed_at: "2026-12-01T08:09:00Z",
              reconciled_at: "2026-12-01T08:10:00Z",
            },
          ],
          deposit_refunds: [],
          payouts: [],
          payment_exception_dispositions: [
            {
              id: "ed-pre-1",
              disposition: "refund_unapplied_transfer",
              participant_reason: "Đã duyệt hoàn khoản chuyển thiếu.",
            },
          ],
          insurance_claim: null,
          decisions: [],
          schedule_report: null,
          tickets: [],
          released_contact: null,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    render(<TransactionDetailView engagementId="eng-prepaid-exc" />);
    expect(await screen.findByRole("heading", { name: "Hoàn tiền bảo hiểm & Xử lý ngoại lệ" })).toBeInTheDocument();
    expect(screen.getByText(/Lịch sử đối soát ngân hàng/i)).toBeInTheDocument();
  });

  test("TransactionDetailView renders 'Đã nộp tiền cọc' for paid deposit and 'Đã thanh toán phí môi giới' for paid fee", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          engagement: {
            id: "eng-dep-and-fee",
            payment_plan: "postpaid",
            commission_rate: 0.35,
            monthly_tuition_vnd: 2040000,
            fee_due_vnd: 714000,
            status: "assigned",
          },
          tuition_request: {
            id: "req-dep-and-fee",
            title: "Gia sư Ngữ văn lớp 10",
            request_code: "REQ-B0FF2A",
            subject: "Ngữ văn",
            grade: "grade_10",
          },
          obligations: [
            {
              id: "ob-dep",
              kind: "postpaid_deposit",
              amount_due_vnd: 100000,
              status: "paid",
              open_due_at: "2026-12-18T16:00:00Z",
            },
            {
              id: "ob-fee",
              kind: "postpaid_fee",
              amount_due_vnd: 714000,
              status: "paid",
              open_due_at: "2026-12-19T16:00:00Z",
            },
          ],
          sessions: [],
          ledger: [],
          deposit_refunds: [],
          payouts: [],
          payment_exception_dispositions: [],
          insurance_claim: null,
          decisions: [],
          schedule_report: null,
          tickets: [],
          released_contact: null,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    render(<TransactionDetailView engagementId="eng-dep-and-fee" />);
    expect(await screen.findByText("Đã nộp tiền cọc")).toBeInTheDocument();
    expect(screen.getByText("Đã thanh toán phí môi giới")).toBeInTheDocument();
  });

  test("VietQrPaymentView shows centered prepaid success view without QR or sandbox once prepaid_fee matches", async () => {
    const user = userEvent.setup();
    const dueAtIso = new Date(Date.now() + 600_000).toISOString();
    globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
      const u = String(url);
      if (u.endsWith("/api/transactions/eng-pre-1")) {
        return new Response(
          JSON.stringify({
            engagement: { id: "eng-pre-1", payment_plan: "prepaid", status: "selected_pending_payment" },
            obligations: [{ id: "ob-pre-1", kind: "prepaid_fee", amount_due_vnd: 600000, status: "open" }],
            ledger: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (u.endsWith("/api/payments/eng-pre-1/sessions") && init?.method === "POST") {
        return new Response(
          JSON.stringify({
            session: {
              id: "sess-pre-1",
              reference: "TB-PRE-1",
              amount_vnd: 600000,
              qr_created_at: new Date().toISOString(),
              payment_due_at: dueAtIso,
              status: "open",
            },
            qr: {
              bank_bin: "970422",
              bank_name: "MB Bank",
              account_no: "0312345678",
              account_name: "TUTORBRIDGE",
              amount_vnd: 600000,
              reference: "TB-PRE-1",
              qr_image_url: "data:image/png;base64,iVBORw0KGgo=",
              qr_payload: "VIETQR|PREPAID",
            },
            sandbox_enabled: true,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (u.includes("/sandbox-simulate")) {
        return new Response(
          JSON.stringify({ matched: true }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (u.endsWith("/api/payments/sessions/sess-pre-1/status")) {
        return new Response(
          JSON.stringify({
            session: { id: "sess-pre-1", status: "paid", payment_due_at: dueAtIso },
            ledger: { status: "matched", amount_received_vnd: 600000 },
            bank_completed_at: "2026-12-08T10:01:00Z",
            payment_reconciled_at: "2026-12-08T10:01:02Z",
            sandbox_enabled: true,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;

    render(<VietQrPaymentView engagementId="eng-pre-1" />);
    expect(await screen.findByText(/Mã chuyển khoản VietQR/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Mô phỏng thanh toán đúng hạn \(Sandbox\)/i }));

    expect(await screen.findByRole("heading", { name: "Đóng phí nhận lớp thành công" })).toBeInTheDocument();
    expect(screen.getByText(/600\.000 ₫/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Xem thông tin người học" })).toBeInTheDocument();
    expect(screen.queryByText(/Mã chuyển khoản VietQR/i)).toBeNull();
    expect(screen.queryByText(/Chế độ thử nghiệm \(Sandbox\)/i)).toBeNull();
  });

  test("ScheduleReportForm enforces distinct weekdays when available_weekdays >= sessions_per_week and allows same-day slots otherwise", async () => {
    const user = userEvent.setup();
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          engagement: { id: "eng-sched-1" },
          class_title: "Toán 11 · Lịch linh hoạt",
          schedule_type: "flexible",
          payment_plan: "prepaid",
          applicable_case: "prepaid_flexible",
          sessions_per_week: 2,
          session_duration_minutes: 90,
          available_weekdays: ["monday", "wednesday", "friday"],
          posted_slots: [],
          contact_released: true,
          paid_at: "2026-12-01T08:10:00Z",
          report_due_at: "2026-12-04T08:10:00Z",
          is_overdue: false,
          submitted_report: null,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    const { unmount } = render(<ScheduleReportForm engagementId="eng-sched-1" />);
    const combo1 = await screen.findByRole("combobox", { name: /Buổi thứ 1/i });
    await user.click(combo1);
    await user.click(screen.getByRole("option", { name: /Thứ Hai/i }));

    const combo2 = screen.getByRole("combobox", { name: /Buổi thứ 2/i });
    await user.click(combo2);
    const monOption2 = screen.getByRole("option", { name: /Thứ Hai/i });
    expect(monOption2).toHaveAttribute("aria-disabled", "true");
    expect(monOption2).toHaveTextContent("Đã chọn");
    unmount();

    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          engagement: { id: "eng-sched-uc14b" },
          class_title: "Lý 11 · UC-14b cùng thứ",
          schedule_type: "flexible",
          payment_plan: "prepaid",
          applicable_case: "prepaid_flexible",
          sessions_per_week: 2,
          session_duration_minutes: 90,
          available_weekdays: ["saturday"],
          posted_slots: [],
          contact_released: true,
          paid_at: "2026-12-01T08:10:00Z",
          report_due_at: "2026-12-04T08:10:00Z",
          is_overdue: false,
          submitted_report: null,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    render(<ScheduleReportForm engagementId="eng-sched-uc14b" />);
    const combo1b = await screen.findByRole("combobox", { name: /Buổi thứ 1/i });
    await user.click(combo1b);
    await user.click(screen.getByRole("option", { name: /Thứ Bảy/i }));

    const combo2b = screen.getByRole("combobox", { name: /Buổi thứ 2/i });
    await user.click(combo2b);
    const satOption2 = screen.getByRole("option", { name: /Thứ Bảy/i });
    expect(satOption2).toHaveAttribute("aria-disabled", "false");
  });

  test("VietQrPaymentView hides QR and Sandbox and shows tailored success card for postpaid_deposit and postpaid_fee", async () => {
    const user = userEvent.setup();
    const dueAtIso = new Date(Date.now() + 600_000).toISOString();

    const makeMockFetch = (engId: string, kind: "postpaid_deposit" | "postpaid_fee", amount: number) =>
      vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        const u = String(url);
        if (u.endsWith(`/api/transactions/${engId}`)) {
          return new Response(
            JSON.stringify({
              engagement: { id: engId, payment_plan: "postpaid", status: "selected_pending_payment" },
              obligations: [{ id: `ob-${engId}`, kind, amount_due_vnd: amount, status: "open" }],
              ledger: [],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (u.endsWith(`/api/payments/${engId}/sessions`) && init?.method === "POST") {
          return new Response(
            JSON.stringify({
              session: {
                id: `sess-${engId}`,
                reference: `TB-${engId}`,
                amount_vnd: amount,
                qr_created_at: new Date().toISOString(),
                payment_due_at: dueAtIso,
                status: "open",
              },
              qr: {
                bank_bin: "970422",
                bank_name: "MB Bank",
                account_no: "0312345678",
                account_name: "TUTORBRIDGE",
                amount_vnd: amount,
                reference: `TB-${engId}`,
                qr_image_url: "data:image/png;base64,iVBORw0KGgo=",
                qr_payload: "VIETQR|POSTPAID",
              },
              sandbox_enabled: true,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (u.includes("/sandbox-simulate")) {
          return new Response(JSON.stringify({ matched: true }), { status: 200, headers: { "Content-Type": "application/json" } });
        }
        if (u.endsWith(`/api/payments/sessions/sess-${engId}/status`)) {
          return new Response(
            JSON.stringify({
              session: { id: `sess-${engId}`, status: "paid", payment_due_at: dueAtIso },
              ledger: { status: "matched", amount_received_vnd: amount },
              bank_completed_at: "2026-12-08T10:01:00Z",
              payment_reconciled_at: "2026-12-08T10:01:02Z",
              sandbox_enabled: true,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response("{}", { status: 200 });
      }) as unknown as typeof fetch;

    globalThis.fetch = makeMockFetch("eng-dep-1", "postpaid_deposit", 100000);
    const { unmount } = render(<VietQrPaymentView engagementId="eng-dep-1" />);
    expect(await screen.findByText(/Mã chuyển khoản VietQR/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Mô phỏng thanh toán đúng hạn \(Sandbox\)/i }));
    expect(await screen.findByRole("heading", { name: "Thanh toán tiền cọc thành công" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Xem thông tin người học" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Thông báo lịch học" })).toBeInTheDocument();
    expect(screen.queryByText(/Mã chuyển khoản VietQR/i)).toBeNull();
    expect(screen.queryByText(/Chế độ thử nghiệm \(Sandbox\)/i)).toBeNull();
    unmount();

    globalThis.fetch = makeMockFetch("eng-fee-1", "postpaid_fee", 700000);
    render(<VietQrPaymentView engagementId="eng-fee-1" />);
    expect(await screen.findByText(/Mã chuyển khoản VietQR/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Mô phỏng thanh toán đúng hạn \(Sandbox\)/i }));
    expect(await screen.findByRole("heading", { name: "Đóng phí nhận lớp thành công" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Về chi tiết giao dịch" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Thông báo lịch học" })).toBeNull();
    expect(screen.queryByText(/Mã chuyển khoản VietQR/i)).toBeNull();
    expect(screen.queryByText(/Chế độ thử nghiệm \(Sandbox\)/i)).toBeNull();
  });

  test("VietQrPaymentView auto-polls status after 5 seconds while countdown ticks every second and switches to confirmation card on match", async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-12-09T10:00:00.000Z"));
      const dueAtIso = "2026-12-09T10:15:00.000Z";
      let statusCalls = 0;

      globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        const u = String(url);
        if (u.endsWith("/api/transactions/eng-autopoll")) {
          return new Response(
            JSON.stringify({
              engagement: { id: "eng-autopoll", payment_plan: "postpaid", status: "selected_pending_payment" },
              obligations: [{ id: "ob-autopoll", kind: "postpaid_deposit", amount_due_vnd: 100000, status: "open" }],
              ledger: [],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (u.endsWith("/api/payments/eng-autopoll/sessions") && init?.method === "POST") {
          return new Response(
            JSON.stringify({
              session: {
                id: "sess-autopoll",
                reference: "TB-AUTOPOLL",
                amount_vnd: 100000,
                qr_created_at: "2026-12-09T10:00:00.000Z",
                payment_due_at: dueAtIso,
                status: "open",
              },
              qr: {
                bank_bin: "970422",
                bank_name: "MB Bank",
                account_no: "0312345678",
                account_name: "TUTORBRIDGE",
                amount_vnd: 100000,
                reference: "TB-AUTOPOLL",
                qr_image_url: "data:image/png;base64,iVBORw0KGgo=",
                qr_payload: "VIETQR|AUTOPOLL",
              },
              sandbox_enabled: true,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        if (u.endsWith("/api/payments/sessions/sess-autopoll/status")) {
          statusCalls += 1;
          return new Response(
            JSON.stringify({
              session: { id: "sess-autopoll", status: "paid", payment_due_at: dueAtIso },
              ledger: { status: "matched", exception_reason: null, amount_received_vnd: 100000 },
              bank_completed_at: "2026-12-09T10:00:04Z",
              payment_reconciled_at: "2026-12-09T10:00:05Z",
              sandbox_enabled: true,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          );
        }
        return new Response("{}", { status: 200 });
      }) as unknown as typeof fetch;

      render(<VietQrPaymentView engagementId="eng-autopoll" />);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });

      expect(screen.getByText(/Mã chuyển khoản VietQR/i)).toBeInTheDocument();
      expect(screen.getByText("15:00")).toBeInTheDocument();
      expect(statusCalls).toBe(0);

      for (let s = 0; s < 4; s++) {
        await act(async () => {
          await vi.advanceTimersByTimeAsync(1000);
        });
      }
      expect(screen.getByText("14:56")).toBeInTheDocument();
      expect(statusCalls).toBe(0);

      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });

      expect(statusCalls).toBe(1);
      expect(screen.getByRole("heading", { name: "Thanh toán tiền cọc thành công" })).toBeInTheDocument();
      expect(screen.queryByText(/Mã chuyển khoản VietQR/i)).toBeNull();
      expect(screen.queryByText("14:55")).toBeNull();
      expect(screen.queryByText(/Chế độ thử nghiệm \(Sandbox\)/i)).toBeNull();

      await act(async () => {
        await vi.advanceTimersByTimeAsync(10_000);
      });
      expect(statusCalls).toBe(1);
    } finally {
      vi.useRealTimers();
    }
  });

  test("ScheduleReportForm displays posted_slots reference in flexible schedule and auto-suggests end time", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          engagement: { id: "eng-sched-slots" },
          class_title: "Hóa 11 · Lịch linh hoạt",
          schedule_type: "flexible",
          payment_plan: "postpaid",
          applicable_case: "postpaid_flexible",
          sessions_per_week: 2,
          session_duration_minutes: 120,
          available_weekdays: ["tuesday", "thursday"],
          posted_slots: [
            { day_of_week: "tuesday", start_time: "18:00:00", end_time: "21:00:00" },
            { day_of_week: "thursday", start_time: "18:30:00", end_time: "21:30:00" },
          ],
          contact_released: true,
          paid_at: "2026-12-08T08:10:00Z",
          report_due_at: "2026-12-09T08:10:00Z",
          is_overdue: false,
          submitted_report: null,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    ) as unknown as typeof fetch;

    const { container } = render(<ScheduleReportForm engagementId="eng-sched-slots" />);
    expect(await screen.findByText(/Khung giờ rảnh người học đã đăng/i)).toBeInTheDocument();
    expect(screen.getByText(/Thứ Ba: 18:00 – 21:00/i)).toBeInTheDocument();
    expect(screen.getByText(/Thứ Năm: 18:30 – 21:30/i)).toBeInTheDocument();
    expect(screen.getByText(/Thời lượng mỗi buổi:\s*2 giờ \(120 phút\)/i)).toBeInTheDocument();

    const startSelect = container.querySelector("#weekly-start-0") as HTMLSelectElement;
    const endSelect = container.querySelector("#weekly-end-0") as HTMLSelectElement;
    fireEvent.change(startSelect, { target: { value: "18:00" } });
    expect(endSelect.value).toBe("20:00");
  });
});
