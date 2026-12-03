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

  test("engagement identifier does not enable unintegrated schedule/payment navigation", async () => {
    const selected = { ...makeApp("selected-engagement", "selected", "available"), engagement_id: "existing-engagement" };
    fetchMyApplicationsMock.mockResolvedValue([selected]);
    render(<MyApplicationsList />);
    await waitFor(() => expect(screen.getByText("Lớp selected-engagement")).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "Thông báo lịch học" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Thanh toán" })).toBeDisabled();
    expect(screen.getByText(/chỉ bàn giao, chưa tích hợp/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Thanh toán" })).toBeNull();
  });

  test("renders all mutually exclusive badges, conditional handoffs ONLY on selected, legacy hour units, and withdraw Dialog", async () => {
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

    // Handoff buttons ("Thông báo lịch học", "Thanh toán") appear ONLY on 'selected' card (1 pair)
    expect(screen.getAllByRole("button", { name: "Thông báo lịch học" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: "Thanh toán" })).toHaveLength(1);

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
});
