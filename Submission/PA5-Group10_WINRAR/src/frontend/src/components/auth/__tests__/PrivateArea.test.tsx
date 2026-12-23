import React, { useEffect } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, test, vi } from "vitest";

const replaceMock = vi.fn();
const refreshProfileMock = vi.fn();

const authState: {
  user: { id: string } | null;
  profile: { id: string; is_admin?: boolean } | null;
  isLoading: boolean;
  isAdmin: boolean;
  refreshProfile: typeof refreshProfileMock;
} = {
  user: null,
  profile: null,
  isLoading: false,
  isAdmin: false,
  refreshProfile: refreshProfileMock,
};

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: replaceMock }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => authState,
}));

import { PrivateArea } from "../PrivateArea";

describe("PrivateArea admin authorization guard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.user = { id: "user-1" };
    authState.profile = { id: "user-1", is_admin: false };
    authState.isLoading = false;
    authState.isAdmin = false;
  });

  test("shows access denied heading and home link to signed-in non-admin without rendering children or firing child effects", () => {
    const childEffectSpy = vi.fn();
    function AdminOnlyChild() {
      useEffect(() => {
        childEffectSpy();
      }, []);
      return <div>Restricted admin queue</div>;
    }

    render(
      <PrivateArea action="vào trang quản trị" next="/admin" admin>
        <AdminOnlyChild />
      </PrivateArea>,
    );

    expect(
      screen.getByRole("heading", { name: "Bạn không có quyền truy cập trang này" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Về trang chủ" })).toHaveAttribute("href", "/");
    expect(screen.queryByText("Restricted admin queue")).not.toBeInTheDocument();
    expect(childEffectSpy).not.toHaveBeenCalled();
  });

  test("shows loading status while checking session", () => {
    authState.isLoading = true;
    render(
      <PrivateArea action="vào trang quản trị" next="/admin" admin>
        <div>Restricted admin queue</div>
      </PrivateArea>,
    );

    expect(screen.getByRole("status")).toHaveTextContent("Đang kiểm tra phiên đăng nhập");
    expect(screen.queryByText("Restricted admin queue")).not.toBeInTheDocument();
  });

  test("prompts guest users to sign in with SignInRequired targeting next", () => {
    authState.user = null;
    authState.profile = null;
    render(
      <PrivateArea action="gửi yêu cầu hỗ trợ và hoàn tiền" next="/support/new">
        <div>Support form</div>
      </PrivateArea>,
    );

    expect(screen.getByRole("heading", { name: "Yêu cầu đăng nhập" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Đăng nhập" })).toHaveAttribute(
      "href",
      "/sign-in?next=%2Fsupport%2Fnew",
    );
    expect(screen.queryByText("Support form")).not.toBeInTheDocument();
  });

  test("shows retry button calling refreshProfile when user exists but profile failed to load", async () => {
    const user = userEvent.setup();
    authState.user = { id: "user-1" };
    authState.profile = null;
    render(
      <PrivateArea action="vào trang quản trị" next="/admin" admin>
        <div>Restricted admin queue</div>
      </PrivateArea>,
    );

    await user.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(refreshProfileMock).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Restricted admin queue")).not.toBeInTheDocument();
  });

  test("renders restricted children for authorized admin", () => {
    authState.profile = { id: "admin-1", is_admin: true };
    authState.isAdmin = true;

    render(
      <PrivateArea action="vào trang quản trị" next="/admin" admin>
        <div>Restricted admin queue</div>
      </PrivateArea>,
    );

    expect(screen.getByText("Restricted admin queue")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Bạn không có quyền truy cập trang này" }),
    ).not.toBeInTheDocument();
  });
});
