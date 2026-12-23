import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { PasswordInput } from "@/components/ui/PasswordInput";

describe("PasswordInput", () => {
  it("toggles password visibility, updates ARIA state, and does not submit enclosing form", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault());
    const inputRef = React.createRef<HTMLInputElement>();

    render(
      <form onSubmit={onSubmit}>
        <label htmlFor="pw-field">Mật khẩu</label>
        <PasswordInput
          ref={inputRef}
          id="pw-field"
          placeholder="Nhập mật khẩu"
          showLabel="Hiện mật khẩu"
          hideLabel="Ẩn mật khẩu"
        />
      </form>
    );

    const input = screen.getByLabelText("Mật khẩu") as HTMLInputElement;
    const toggle = screen.getByRole("button", { name: "Hiện mật khẩu" });

    expect(input.type).toBe("password");
    expect(inputRef.current).toBe(input);
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    expect(toggle).toHaveAttribute("aria-controls", "pw-field");

    await user.click(toggle);
    expect(input.type).toBe("text");
    expect(screen.getByRole("button", { name: "Ẩn mật khẩu" })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
    expect(onSubmit).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Ẩn mật khẩu" }));
    expect(input.type).toBe("password");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("applies error border styling when hasError is true", () => {
    render(<PasswordInput id="pw-err" hasError aria-invalid="true" />);
    const input = document.getElementById("pw-err");
    expect(input?.className).toContain("border-error");
  });
});
