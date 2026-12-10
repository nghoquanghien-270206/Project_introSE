import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { AvatarCropModal } from "../AvatarCropModal";

describe("AvatarCropModal (R5 3:4 tutor portrait card & 1:1 account avatar)", () => {
  test("renders 360x480 rectangular 3:4 crop frame when aspectRatio='3:4'", () => {
    render(
      <AvatarCropModal
        aspectRatio="3:4"
        imageSrc="data:image/png;base64,iVBORw0KGgo="
        onClose={vi.fn()}
        onApply={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: /Cắt ảnh thẻ gia sư \(tỉ lệ 3×4\)/i })).toBeInTheDocument();
    const dialog = screen.getByRole("dialog");
    const canvas = dialog.querySelector("canvas");
    expect(canvas).not.toBeNull();
    expect(canvas).toHaveAttribute("width", "360");
    expect(canvas).toHaveAttribute("height", "480");
    expect(canvas?.className).toContain("aspect-[3/4]");
    expect(canvas?.className).not.toContain("rounded-full");
  });

  test("preserves 320x320 circular 1:1 crop frame by default", () => {
    render(
      <AvatarCropModal
        imageSrc="data:image/png;base64,iVBORw0KGgo="
        onClose={vi.fn()}
        onApply={vi.fn()}
      />,
    );

    expect(screen.getByRole("heading", { name: "Chọn vùng ảnh đại diện" })).toBeInTheDocument();
    const dialog = screen.getByRole("dialog");
    const canvas = dialog.querySelector("canvas");
    expect(canvas).not.toBeNull();
    expect(canvas).toHaveAttribute("width", "320");
    expect(canvas).toHaveAttribute("height", "320");
    expect(canvas?.className).toContain("rounded-full");
  });
});
