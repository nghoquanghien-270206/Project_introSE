import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const routerPushMock = vi.fn();
const pushToastMock = vi.fn();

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
import { TicketFormStepper } from "@/components/support/TicketFormStepper";
import { ScheduleReportForm } from "@/components/bookings/ScheduleReportForm";
import { AdminDisputeDetail } from "@/components/admin/disputes/AdminDisputeDetail";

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

    // Tutor Mode -> selecting insurance redirects directly to /transactions/{engagementId}/insurance
    authState.mode = "tutor";
    authState.isTutor = true;
    const { container: tutorContainer } = render(<TicketFormStepper initialEngagementId="eng-42" />);

    const catSelect = await waitFor(() => {
      const el = tutorContainer.querySelector("#ticket-category") as HTMLSelectElement | null;
      expect(el).not.toBeNull();
      return el!;
    });
    fireEvent.change(catSelect, { target: { value: "insurance" } });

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
    expect(screen.getByText(/Vietcombank · \*\*\*\*5678/)).toBeInTheDocument();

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
});
