import { act, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { VerificationStatusView } from "../VerificationStatusView";

const { getStatus, refresh, auth } = vi.hoisted(() => ({
  getStatus: vi.fn(), refresh: vi.fn(), auth: { user: { id: "first" }, isTutor: false },
}));

vi.mock("@/lib/tutors/api", () => ({ getVerificationStatus: getStatus }));
vi.mock("@/context/AuthContext", () => ({
  useAuth: () => ({ ...auth, refreshProfile: () => refresh() }),
}));

test("discards a late verification response after account changes and retries only on request", async () => {
  let finish!: (data: object) => void;
  getStatus.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }))
    .mockRejectedValueOnce(new Error("New account offline"))
    .mockRejectedValueOnce(new Error("Still offline"));
  const { rerender } = render(<VerificationStatusView />);
  auth.user = { id: "second" };
  rerender(<VerificationStatusView />);
  await screen.findByText("New account offline");
  await act(async () => finish({ is_verified_tutor: true }));
  expect(refresh).not.toHaveBeenCalled();
  rerender(<VerificationStatusView />);
  expect(getStatus).toHaveBeenCalledTimes(2);
  await act(async () => screen.getByRole("button", { name: "Thử lại" }).click());
  await screen.findByText("Still offline");
  expect(getStatus).toHaveBeenCalledTimes(3);
});
