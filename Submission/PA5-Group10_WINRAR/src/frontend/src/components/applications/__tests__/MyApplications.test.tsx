import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";

const switchModeMock = vi.fn();

const authState = {
  user: { id: "tutor-1", email: "tutor@test.local" },
  profile: {
    id: "tutor-1",
    email: "tutor@test.local",
    display_name: "Gia sư Lan",
    is_tutor: true,
    active_role: "tutor" as "learner" | "tutor",
  },
  mode: "tutor" as "learner" | "tutor",
  isTutor: true,
  isAdmin: false,
  isLoading: false,
  switchMode: switchModeMock,
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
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

const fetchMyApplicationsMock = vi.fn();
const withdrawApplicationMock = vi.fn();
const apiFetchMock = vi.fn();

vi.mock("@/lib/apiClient", async () => {
  const actual = await vi.importActual<typeof import("@/lib/apiClient")>("@/lib/apiClient");
  return {
    ...actual,
    apiFetch: (...args: unknown[]) => apiFetchMock(...args),
  };
});

vi.mock("@/lib/tuition/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/tuition/api")>("@/lib/tuition/api");
  return {
    ...actual,
    fetchMyApplications: (...args: unknown[]) => fetchMyApplicationsMock(...args),
    withdrawApplication: (...args: unknown[]) => withdrawApplicationMock(...args),
  };
});

import { MyApplicationsList } from "../MyApplicationsList";
import type { TutorApplicationItem } from "@/lib/tuition/constants";

function makeApp(
  id: string,
  status: TutorApplicationItem["status"],
  classStatus: TutorApplicationItem["class_summary"]["status"],
  unit: "session" | "hour" = "session",
): TutorApplicationItem {
  return {
    id,
    request_id: `req-${id}`,
    tutor_id: "tutor-1",
    tutor_profile_id: "tp-1",
    tutor_display_name: "Gia sư Lan",
    note: `Note ${id}`,
    proposed_rate: unit === "hour" ? 200000 : 250000,
    proposed_rate_unit: unit,
    status,
    applied_at: "2026-11-30T08:00:00Z",
    updated_at: "2026-11-30T09:00:00Z",
    selected_at: status === "selected" ? "2026-11-30T09:00:00Z" : null,
    can_withdraw: status === "pending",
    engagement_id: null,
    engagement_status: null,
    class_summary: {
      title: `Lớp ${id}`,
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
      budget: unit === "hour" ? 200000 : 250000,
      price_unit: unit,
      four_week_estimate_vnd: 2000000,
      status: classStatus,
    },
  };
}

describe("T028: MyApplicationsList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.mode = "tutor";
    authState.isTutor = true;
    authState.profile.active_role = "tutor";
  });

  test("engagement identifier without server status does not enable a handoff", async () => {
    const selected = { ...makeApp("selected-engagement", "selected", "available"), engagement_id: "existing-engagement" };
    fetchMyApplicationsMock.mockResolvedValue([selected]);
    render(<MyApplicationsList />);
    await waitFor(() => expect(screen.getByText("Lớp selected-engagement")).toBeInTheDocument());
    expect(screen.queryByRole("link", { name: "Xem kết nối lớp học" })).toBeNull();
    expect(screen.getByText(/Chưa có kết nối lớp học khả dụng/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Thanh toán" })).toBeNull();
  });

  test("renders all mutually exclusive badges, safe missing-engagement handling, legacy hour units, and withdraw Dialog", async () => {
    const apps: TutorApplicationItem[] = [
      makeApp("pending", "pending", "available", "session"),
      makeApp("selected", "selected", "available", "hour"),
      makeApp("taken", "closed_unselected", "assigned", "session"),
      makeApp("closed", "closed_unselected", "cancelled", "session"),
      makeApp("withdrawn", "withdrawn", "available", "session"),
      makeApp("assigned", "assigned", "assigned", "session"),
    ];
    fetchMyApplicationsMock.mockResolvedValue(apps);
    withdrawApplicationMock.mockResolvedValue({
      application_id: "pending",
      status: "withdrawn",
    });

    const user = userEvent.setup();
    const { container } = render(<MyApplicationsList />);
    expect(container.querySelectorAll("main").length).toBe(0);

    await waitFor(() => {
      expect(screen.getByText("Lớp pending")).toBeInTheDocument();
    });

    // Exclusive status badges & legacy 'hour' rate preserved without conversion
    expect(screen.getAllByText(/200\.000 ₫\/giờ/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("Đã có gia sư nhận")).toBeInTheDocument();

    // Missing engagements never grant transaction or direct financial/report actions.
    expect(screen.queryByRole("link", { name: "Xem kết nối lớp học" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Thông báo lịch học" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Thanh toán" })).toBeNull();

    const pendingArticle = screen.getByText("Lớp pending").closest("article")!;
    expect(within(pendingArticle).queryByRole("button", { name: "Thanh toán" })).toBeNull();
    expect(within(pendingArticle).getByRole("button", { name: "Rút đơn ứng tuyển" })).toBeInTheDocument();

    // Open withdraw Dialog and confirm withdrawal
    await user.click(within(pendingArticle).getByRole("button", { name: "Rút đơn ứng tuyển" }));
    expect(screen.getByRole("heading", { name: "Rút đơn ứng tuyển?" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Xác nhận rút đơn" }));

    await waitFor(() => {
      expect(withdrawApplicationMock).toHaveBeenCalledWith("pending");
    });
  });

  test.each(["selected", "trial_scheduled", "assigned"] as const)("%s offers read-only navigation for every known noncancelled engagement status", async (status) => {
    const states = ["selected", "awaiting_payment", "trial_pending", "awaiting_postpaid_fee", "assigned", "disputed"];
    fetchMyApplicationsMock.mockResolvedValue(states.map((engagement_status) => ({
      ...makeApp(engagement_status, status, "available"), engagement_id: `eng-${engagement_status}`, engagement_status,
    })));
    render(<MyApplicationsList />);
    const links = await screen.findAllByRole("link", { name: "Xem kết nối lớp học" });
    expect(links).toHaveLength(states.length);
    states.forEach((state, i) => expect(links[i]).toHaveAttribute("href", `/transactions/eng-${state}`));
    expect(screen.queryByRole("button", { name: "Thanh toán" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Thông báo lịch học" })).toBeNull();
    const network = vi.fn();
    vi.stubGlobal("fetch", network);
    links[0].addEventListener("click", (event) => event.preventDefault());
    await userEvent.setup().click(links[0]);
    expect(network).not.toHaveBeenCalled();
    expect(withdrawApplicationMock).not.toHaveBeenCalled();
    expect(fetchMyApplicationsMock).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });

  test.each([
    ["selected", null, "selected"], ["selected", "", "selected"], ["selected", "   ", "assigned"],
    ["selected", "eng", null], ["selected", "eng", "cancelled"], ["selected", "eng", "future_unknown"],
    ["trial_scheduled", "eng", "cancelled"], ["assigned", "eng", "cancelled"],
    ["pending", "eng", "assigned"], ["withdrawn", "eng", "selected"], ["closed_unselected", "eng", "assigned"],
  ] as const)("no handoff for stale or incomplete state %s / %s / %s", async (status, engagement_id, engagement_status) => {
    fetchMyApplicationsMock.mockResolvedValue([{ ...makeApp("stale", status, "available"), engagement_id, engagement_status }]);
    render(<MyApplicationsList />);
    await screen.findByText("Lớp stale");
    expect(screen.queryByRole("link", { name: "Xem kết nối lớp học" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Thanh toán" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Thông báo lịch học" })).toBeNull();
    expect(withdrawApplicationMock).not.toHaveBeenCalled();
  });

  test("trial tab counts and filters trial-scheduled applications without losing other states", async () => {
    fetchMyApplicationsMock.mockResolvedValue([
      makeApp("waiting-filter", "pending", "available"),
      makeApp("trial-filter", "trial_scheduled", "in_trial"),
    ]);
    render(<MyApplicationsList />);
    await screen.findByText("Lớp waiting-filter");
    const user = userEvent.setup();
    const tabs = screen.getAllByRole("tab");
    tabs[0].focus();
    await user.keyboard("{ArrowLeft}");
    expect(tabs.at(-1)).toHaveFocus();
    await user.keyboard("{ArrowRight}");
    expect(tabs[0]).toHaveFocus();
    await user.keyboard("{End}");
    expect(tabs.at(-1)).toHaveFocus();
    await user.keyboard("{Home}");
    expect(tabs[0]).toHaveFocus();
    expect(tabs[1]).toHaveAttribute("tabindex", "-1");
    await user.click(screen.getByRole("tab", { name: "Đang học thử (1)" }));
    expect(screen.getByRole("tabpanel")).toHaveAccessibleName("Đang học thử (1)");
    expect(screen.getByText("Lớp trial-filter")).toBeInTheDocument();
    expect(screen.queryByText("Lớp waiting-filter")).toBeNull();
    await user.click(screen.getByRole("tab", { name: "Tất cả (2)" }));
    expect(screen.getByText("Lớp waiting-filter")).toBeInTheDocument();
    expect(screen.getByText("Lớp trial-filter")).toBeInTheDocument();
  });

  test("scopes engagement provisioning error to the clicked application card", async () => {
    fetchMyApplicationsMock.mockResolvedValue([
      makeApp("first", "selected", "available"),
      makeApp("second", "selected", "available"),
    ]);
    apiFetchMock.mockRejectedValueOnce(new Error("Không thể khởi tạo"));

    const user = userEvent.setup();
    render(<MyApplicationsList />);

    const firstHeading = await screen.findByText("Lớp first");
    const firstArticle = firstHeading.closest("article")!;
    const secondArticle = screen.getByText("Lớp second").closest("article")!;

    await user.click(within(firstArticle).getByRole("button", { name: "Khởi tạo kết nối lớp học" }));

    expect(await within(firstArticle).findByText("Không thể khởi tạo")).toBeInTheDocument();
    expect(within(secondArticle).queryByText("Không thể khởi tạo")).toBeNull();
    const alerts = screen.getAllByRole("alert");
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toHaveTextContent("Không thể khởi tạo");
  });

  test("B3: Tutor-mode class board links point to /classes while preserving engagement recovery", async () => {
    fetchMyApplicationsMock.mockResolvedValueOnce([]);
    render(<MyApplicationsList />);
    await screen.findByText("Bạn chưa gửi đơn ứng tuyển");
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.getByRole("link", { name: "Xem bảng tin lớp" })).toHaveAttribute("href", "/classes");
  });

  test("AV-PA5-003 & OBS-01: Keeps status badges anchored top-right and replaces ambiguous withdrawn copy with direct reapply guidance", async () => {
    fetchMyApplicationsMock.mockResolvedValueOnce([
      makeApp("pending-layout", "pending", "available", "session"),
      makeApp("withdrawn-open", "withdrawn", "available", "session"),
    ]);

    render(<MyApplicationsList />);
    const pendingHeading = await screen.findByText("Lớp pending-layout");
    const pendingCard = pendingHeading.closest("article")!;
    const pendingHeader = pendingHeading.parentElement!.parentElement!;
    expect(pendingHeader.className).not.toContain("flex-wrap");
    expect(within(pendingCard).getByText("Đang chờ").className).toContain("shrink-0");
    expect(within(pendingCard).getByText("Đang chờ").className).toContain("whitespace-nowrap");

    const withdrawnCard = screen.getByText("Lớp withdrawn-open").closest("article")!;
    expect(withdrawnCard).toHaveTextContent(
      "Lớp đang mở nhận đơn — bạn có thể ứng tuyển lại trực tiếp trên trang chi tiết lớp.",
    );
    expect(withdrawnCard).not.toHaveTextContent(/liên hệ quy trình lớp/i);
    expect(
      within(withdrawnCard).getByRole("link", { name: "Xem lớp / Ứng tuyển lại" }),
    ).toHaveAttribute("href", "/classes/req-withdrawn-open");
    expect(screen.queryByText(/Mã đơn:/i)).toBeNull();
  });

});
