import { z } from "zod";

/**
 * Validation schema for creating a new tuition request (Phân hệ 3 - Ức Nguyễn Anh Võ)
 * Rules:
 * - Budget >= 100.000 VNĐ/buổi (Quy chuẩn bảo vệ gia sư sinh viên)
 * - Availability slots >= 2 ca rảnh/tuần (Quy chuẩn ma trận lịch rảnh)
 * - Required address when learning_mode is offline
 */
export const createTuitionRequestSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(5, "Tiêu đề yêu cầu cần ít nhất 5 ký tự.")
      .max(120, "Tiêu đề không dài quá 120 ký tự."),
    subject: z.string().min(1, "Vui lòng chọn môn học cần tìm gia sư."),
    grade: z.string().min(1, "Vui lòng chọn khối lớp học."),
    budget: z
      .number({ invalid_type_error: "Học phí phải là một chữ số hợp lệ." })
      .min(100000, "Mức học phí tối thiểu là 100.000 VNĐ/buổi theo quy định sàn."),
    learning_mode: z.enum(["offline", "online"], {
      errorMap: () => ({ message: "Vui lòng chọn hình thức: Tại nhà hoặc Online." }),
    }),
    district: z.string().min(1, "Vui lòng chọn quận/huyện tại TP.HCM."),
    address: z.string().trim().optional(),
    sessions_per_week: z
      .number()
      .min(1, "Tối thiểu 1 buổi/tuần.")
      .max(7, "Tối đa 7 buổi/tuần.")
      .default(2),
    student_notes: z.string().trim().max(1000, "Ghi chú không dài quá 1000 ký tự.").optional(),
    availability_slots: z
      .array(z.string())
      .min(2, "Vui lòng chọn tối thiểu 2 khung giờ rảnh trong tuần để gia sư tiện sắp xếp ca học thử."),
  })
  .refine(
    (data) => {
      if (data.learning_mode === "offline") {
        return Boolean(data.address && data.address.trim().length > 0);
      }
      return true;
    },
    {
      message: "Vui lòng nhập địa chỉ cụ thể khi chọn hình thức học tại nhà.",
      path: ["address"],
    }
  );

export type CreateTuitionRequestInput = z.infer<typeof createTuitionRequestSchema>;

/**
 * Filter schema for tutor search marketplace
 */
export const searchTutorFilterSchema = z.object({
  keyword: z.string().trim().optional(),
  subject: z.string().optional(),
  district: z.string().optional(),
  min_rate: z.number().min(0).optional(),
  max_rate: z.number().min(0).optional(),
  learning_mode: z.enum(["all", "offline", "online"]).default("all"),
  verified_only: z.boolean().default(false),
});

export type SearchTutorFilterInput = z.infer<typeof searchTutorFilterSchema>;

/**
 * Schema for tutor applying to a tuition request class (UC-15, UC-16)
 */
export const applyClassRequestSchema = z.object({
  request_id: z.string().min(1, "Thiếu mã yêu cầu lớp học."),
  proposed_slot: z.string().min(1, "Vui lòng chọn 1 ca dạy thử phù hợp từ lịch rảnh của học viên."),
  intro_note: z
    .string()
    .trim()
    .min(10, "Lời giới thiệu tối thiểu 10 ký tự để phụ huynh nắm thông tin.")
    .max(500, "Lời giới thiệu không vượt quá 500 ký tự."),
});

export type ApplyClassRequestInput = z.infer<typeof applyClassRequestSchema>;
