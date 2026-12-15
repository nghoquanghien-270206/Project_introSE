import { z } from "zod";

export const registerSchema = z
  .object({
    email: z
      .string()
      .trim()
      .min(1, "Nhập địa chỉ email.")
      .email("Nhập địa chỉ email hợp lệ."),
    password: z
      .string()
      .min(8, "Dùng ít nhất 8 ký tự.")
      .regex(/^(?=.*[A-Za-z])(?=.*\d)/, "Mật khẩu phải có cả chữ và số."),
    confirmation: z.string().min(1, "Nhập lại mật khẩu để xác nhận."),
  })
  .refine((data) => data.password === data.confirmation, {
    message: "Nhập lại đúng mật khẩu.",
    path: ["confirmation"],
  });

export type RegisterInput = z.infer<typeof registerSchema>;

export const verifyOtpSchema = z.object({
  code: z
    .string()
    .trim()
    .min(6, "Mã xác minh phải có ít nhất 6 chữ số.")
    .max(10, "Mã xác minh không quá 10 chữ số.")
    .regex(/^\d{6,10}$/, "Mã xác minh chỉ gồm các chữ số."),
});

export type VerifyOtpInput = z.infer<typeof verifyOtpSchema>;

export const signInSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Nhập địa chỉ email.")
    .email("Nhập địa chỉ email hợp lệ."),
  password: z.string().min(1, "Nhập mật khẩu."),
});

export type SignInInput = z.infer<typeof signInSchema>;

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Nhập địa chỉ email.")
    .email("Nhập địa chỉ email hợp lệ."),
});

export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Dùng ít nhất 8 ký tự.")
      .regex(/^(?=.*[A-Za-z])(?=.*\d)/, "Mật khẩu phải có cả chữ và số."),
    confirmation: z.string().min(1, "Nhập lại mật khẩu để xác nhận."),
  })
  .refine((data) => data.password === data.confirmation, {
    message: "Nhập lại đúng mật khẩu.",
    path: ["confirmation"],
  });

export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const accountSettingsSchema = z.object({
  display_name: z
    .string()
    .trim()
    .min(1, "Nhập tên hiển thị.")
    .max(100, "Tên hiển thị tối đa 100 ký tự."),
  contact_phone: z
    .string()
    .trim()
    .refine(
      (val) => !val || /^\+?\d{8,15}$/.test(val.replace(/\s+/g, "")),
      "Dùng 8–15 chữ số, có thể bắt đầu bằng dấu +."
    ),
  avatar_url: z.string().optional(),
});

export type AccountSettingsInput = z.infer<typeof accountSettingsSchema>;
