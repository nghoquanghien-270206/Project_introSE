"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  GraduationCap,
  DollarSign,
  MapPin,
  Calendar,
  AlertCircle,
  CheckCircle2,
  Send,
  Loader2,
  FileText,
  Clock,
  Sparkles,
  ArrowLeft,
} from "lucide-react";
import { WeeklyAvailabilityGrid } from "./WeeklyAvailabilityGrid";
import { SUBJECT_OPTIONS, DISTRICT_OPTIONS } from "./SearchFilterBar";

export interface NewTuitionRequestData {
  title: string;
  subject: string;
  grade: string;
  budget: number;
  learningMode: "offline" | "online";
  district: string;
  address: string;
  sessionsPerWeek: number;
  studentNotes: string;
  availabilitySlots: string[];
}

export const GRADE_OPTIONS = [
  "Lớp 1", "Lớp 2", "Lớp 3", "Lớp 4", "Lớp 5",
  "Lớp 6", "Lớp 7", "Lớp 8", "Lớp 9 (Luyện thi vào 10)",
  "Lớp 10", "Lớp 11", "Lớp 12 (Ôn thi Tốt nghiệp & ĐH)",
  "Luyện thi IELTS / Tiếng Anh giao tiếp",
  "Đại học / Người đi làm",
];

export function TuitionRequestForm() {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("Toán học");
  const [grade, setGrade] = useState("Lớp 12 (Ôn thi Tốt nghiệp & ĐH)");
  const [budget, setBudget] = useState<number>(200000);
  const [learningMode, setLearningMode] = useState<"offline" | "online">("offline");
  const [district, setDistrict] = useState("Quận 5");
  const [address, setAddress] = useState("");
  const [sessionsPerWeek, setSessionsPerWeek] = useState<number>(2);
  const [studentNotes, setStudentNotes] = useState("");
  const [selectedSlots, setSelectedSlots] = useState<string[]>([
    "1-evening",
    "3-evening",
    "5-evening",
  ]);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  // Auto-generate a descriptive title if left blank
  const effectiveTitle =
    title.trim() || `Tìm gia sư ${subject} cho học sinh ${grade} (${learningMode === "offline" ? district : "Online"})`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    if (budget < 100000) {
      setErrorMessage("Mức học phí tối thiểu phải từ 100.000 ₫/buổi theo quy định bảo hiểm lớp học.");
      return;
    }
    const distinctDays = new Set(selectedSlots.map((s) => s.split("-")[0]));
    if (distinctDays.size < 2) {
      setErrorMessage("Yêu cầu tìm gia sư bắt buộc phải có lịch rảnh ở tối thiểu 2 ngày khác nhau trong tuần để đảm bảo khả năng ghép lớp (Quy tắc P2).");
      return;
    }
    if (learningMode === "offline" && !address.trim()) {
      setErrorMessage("Vui lòng nhập địa chỉ cụ thể (tên đường/phường) để gia sư biết lộ trình di chuyển.");
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    try {
      // Simulate API or Supabase insert
      await new Promise((resolve) => setTimeout(resolve, 1000));

      const newRequest: NewTuitionRequestData = {
        title: effectiveTitle,
        subject,
        grade,
        budget,
        learningMode,
        district,
        address,
        sessionsPerWeek,
        studentNotes,
        availabilitySlots: selectedSlots,
      };

      // Save to localStorage mock pool for demo
      if (typeof window !== "undefined") {
        const stored = JSON.parse(localStorage.getItem("tb_my_requests") || "[]");
        stored.unshift({
          ...newRequest,
          id: `req-${Date.now()}`,
          status: "open",
          createdAt: new Date().toISOString(),
          applicantsCount: 0,
        });
        localStorage.setItem("tb_my_requests", JSON.stringify(stored));
      }

      setIsSuccess(true);
    } catch {
      setErrorMessage("Đã xảy ra lỗi khi đăng yêu cầu. Vui lòng thử lại sau.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatVND = (val: number) => {
    return new Intl.NumberFormat("vi-VN").format(val) + " ₫/buổi";
  };

  if (isSuccess) {
    return (
      <div className="bg-white border border-gold-line rounded-3xl p-8 sm:p-10 text-center space-y-5 max-w-xl mx-auto shadow-sm animate-in fade-in zoom-in-95">
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 grid place-items-center mx-auto">
          <CheckCircle2 className="w-10 h-10" />
        </div>
        <div>
          <h2 className="text-2xl font-extrabold text-ink">
            Đăng yêu cầu tìm gia sư thành công!
          </h2>
          <p className="text-sm text-muted mt-2 leading-relaxed">
            Yêu cầu <strong>"{effectiveTitle}"</strong> của bạn đã được đưa lên Bảng tin lớp học. Các gia sư phù hợp sẽ xem xét và nộp hồ sơ ứng tuyển kèm ca học thử.
          </p>
        </div>

        <div className="bg-[#fbf8f2] p-4 rounded-2xl border border-gold-line/60 text-xs text-left space-y-2">
          <div className="font-bold text-ink flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-accent" />
            Quy trình ghép lớp, Bảo lưu ứng viên (Trial Reserve) & Phí kết nối:
          </div>
          <div className="text-muted leading-relaxed space-y-1">
            <p>• <strong>Học thử 01 buổi miễn phí:</strong> Phụ huynh và học sinh hoàn toàn không mất chi phí cho buổi học đầu tiên.</p>
            <p>• <strong>Hàng chờ dự phòng (Reserve Pool):</strong> Khi bạn chọn 1 gia sư dạy thử, các gia sư còn lại được bảo lưu trong hàng chờ. Nếu không ưng ý sau buổi thử, bạn có thể chọn ngay gia sư tiếp theo mà không cần đăng lại tin.</p>
            <p>• <strong>Chính sách kết nối:</strong> Sau buổi học đầu tiên, gia sư có 24 giờ để xác nhận tiếp tục hợp tác và thanh toán 35% phí kết nối (nền tảng sẽ hoàn trả 100.000 ₫ tiền cọc giữ lớp).</p>
          </div>
        </div>

        <div className="pt-3 flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => {
              setIsSuccess(false);
              setTitle("");
              setAddress("");
              setStudentNotes("");
            }}
            className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-gold-line font-bold text-sm text-ink hover:bg-gray-50 transition-colors"
          >
            Đăng thêm yêu cầu khác
          </button>
          <button
            type="button"
            onClick={() => router.push("/requests")}
            className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-accent text-white font-bold text-sm hover:bg-accent-hover transition-colors shadow-xs"
          >
            Xem Bảng tin lớp học
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-gold-line rounded-3xl p-6 sm:p-9 shadow-sm max-w-[720px] mx-auto space-y-6"
    >
      {/* Form Title & Overview */}
      <div className="border-b border-gold-line/50 pb-5">
        <h2 className="text-2xl font-extrabold text-ink tracking-tight flex items-center gap-2">
          <FileText className="w-6 h-6 text-accent" />
          Đăng yêu cầu tìm gia sư
        </h2>
        <p className="text-xs sm:text-sm text-muted mt-1 leading-relaxed">
          Điền các thông tin về môn học, học phí và lịch rảnh hàng tuần để hệ thống kết nối bạn với những gia sư chất lượng và phù hợp nhất.
        </p>
      </div>

      {/* Error Alert */}
      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-error/10 border border-error/20 text-error flex items-start gap-2.5 text-xs sm:text-sm font-semibold">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Section 1: Thông tin lớp học */}
      <div className="space-y-4">
        <h3 className="font-bold text-ink text-sm sm:text-base flex items-center gap-2">
          <BookOpen className="w-4 h-4 text-accent" />
          1. Thông tin môn học & Khối lớp
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {/* Môn học */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-ink block">
              Môn học cần kèm <span className="text-error">*</span>
            </label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full py-2.5 px-3 rounded-xl border border-gold-line bg-[#fcfbf9] text-ink text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-accent/30"
            >
              {SUBJECT_OPTIONS.filter((s) => s !== "Tất cả môn học").map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Khối lớp */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-ink block">
              Khối lớp <span className="text-error">*</span>
            </label>
            <select
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              className="w-full py-2.5 px-3 rounded-xl border border-gold-line bg-[#fcfbf9] text-ink text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-accent/30"
            >
              {GRADE_OPTIONS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Tiêu đề tùy chọn */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-ink block">
              Tiêu đề bài đăng
            </label>
            <span className="text-[11px] text-muted italic">Tùy chọn (tự động gợi ý)</span>
          </div>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={effectiveTitle}
            className="w-full py-2.5 px-3 rounded-xl border border-gold-line bg-[#fcfbf9] text-ink text-xs sm:text-sm placeholder:text-muted/60 focus:outline-hidden focus:ring-2 focus:ring-accent/30"
          />
        </div>
      </div>

      {/* Section 2: Học phí & Hình thức học */}
      <div className="space-y-4 pt-2 border-t border-gold-line/40">
        <h3 className="font-bold text-ink text-sm sm:text-base flex items-center gap-2">
          <DollarSign className="w-4 h-4 text-accent" />
          2. Học phí dự kiến & Hình thức học
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Mức học phí */}
          <div className="space-y-1.5 sm:col-span-1">
            <label className="text-xs font-bold text-ink block">
              Học phí mong muốn <span className="text-error">*</span>
            </label>
            <div className="relative">
              <input
                type="number"
                step="10000"
                min="100000"
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="w-full py-2.5 pl-3 pr-8 rounded-xl border border-gold-line bg-[#fcfbf9] text-ink text-xs sm:text-sm font-bold focus:outline-hidden focus:ring-2 focus:ring-accent/30"
              />
              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-muted font-bold">
                ₫
              </span>
            </div>
            <div className="text-[11px] text-accent font-semibold">
              ≈ {formatVND(budget)}
            </div>
          </div>

          {/* Số buổi/tuần */}
          <div className="space-y-1.5 sm:col-span-1">
            <label className="text-xs font-bold text-ink block">
              Số buổi / tuần <span className="text-error">*</span>
            </label>
            <select
              value={sessionsPerWeek}
              onChange={(e) => setSessionsPerWeek(Number(e.target.value))}
              className="w-full py-2.5 px-3 rounded-xl border border-gold-line bg-[#fcfbf9] text-ink text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-accent/30"
            >
              <option value={1}>1 buổi / tuần</option>
              <option value={2}>2 buổi / tuần</option>
              <option value={3}>3 buổi / tuần</option>
              <option value={4}>4 buổi / tuần</option>
            </select>
          </div>

          {/* Hình thức học */}
          <div className="space-y-1.5 sm:col-span-1">
            <label className="text-xs font-bold text-ink block">
              Hình thức học <span className="text-error">*</span>
            </label>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => setLearningMode("offline")}
                className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all ${
                  learningMode === "offline"
                    ? "bg-accent text-white border-accent shadow-xs"
                    : "bg-[#fcfbf9] text-ink border-gold-line hover:bg-gray-50"
                }`}
              >
                Tại nhà
              </button>
              <button
                type="button"
                onClick={() => setLearningMode("online")}
                className={`py-2 px-2 rounded-xl text-xs font-bold border transition-all ${
                  learningMode === "online"
                    ? "bg-accent text-white border-accent shadow-xs"
                    : "bg-[#fcfbf9] text-ink border-gold-line hover:bg-gray-50"
                }`}
              >
                Online
              </button>
            </div>
          </div>
        </div>

        {/* Địa chỉ & Khu vực (Nếu học tại nhà) */}
        {learningMode === "offline" ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[#fbf8f2] p-3.5 rounded-2xl border border-gold-line/50">
            <div className="space-y-1 sm:col-span-1">
              <label className="text-xs font-bold text-ink block">
                Quận / Huyện <span className="text-error">*</span>
              </label>
              <select
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full py-2 px-2.5 rounded-lg border border-gold-line bg-white text-ink text-xs focus:outline-hidden"
              >
                {DISTRICT_OPTIONS.filter(
                  (d) => d !== "Tất cả khu vực" && !d.includes("Trực tuyến")
                ).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-bold text-ink block">
                Địa chỉ chi tiết (Số nhà, Tên đường, Phường) <span className="text-error">*</span>
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Ví dụ: 227 Nguyễn Văn Cừ, Phường 4"
                className="w-full py-2 px-3 rounded-lg border border-gold-line bg-white text-ink text-xs focus:outline-hidden"
              />
            </div>
          </div>
        ) : (
          <div className="p-3 rounded-xl bg-sage/60 border border-accent/20 text-xs text-accent font-medium">
            ✓ Hình thức trực tuyến: Bạn và gia sư sẽ học qua Google Meet hoặc Zoom với bảng vẽ điện tử.
          </div>
        )}
      </div>

      {/* Section 3: Lưới chọn lịch rảnh hàng tuần */}
      <div className="space-y-3 pt-2 border-t border-gold-line/40">
        <div className="flex items-center justify-between">
          <h3 className="font-bold text-ink text-sm sm:text-base flex items-center gap-2">
            <Calendar className="w-4 h-4 text-accent" />
            3. Khung giờ rảnh có thể học trong tuần
          </h3>
          <span className="text-xs text-muted">Chọn tối thiểu 2 ca</span>
        </div>

        <WeeklyAvailabilityGrid
          selectedSlots={selectedSlots}
          onChange={setSelectedSlots}
          minSlots={2}
        />
      </div>

      {/* Section 4: Ghi chú thêm cho gia sư */}
      <div className="space-y-2 pt-2 border-t border-gold-line/40">
        <label className="text-xs font-bold text-ink block">
          4. Yêu cầu chi tiết & Tình hình học lực của học sinh
        </label>
        <textarea
          rows={3}
          value={studentNotes}
          onChange={(e) => setStudentNotes(e.target.value)}
          placeholder="Mô tả cụ thể: Học lực hiện tại, tính cách của bé, mục tiêu cần đạt (ví dụ: đạt điểm 8+ thi tốt nghiệp, ôn thi học kỳ,...)"
          className="w-full p-3 rounded-xl border border-gold-line bg-[#fcfbf9] text-ink text-xs sm:text-sm focus:outline-hidden focus:ring-2 focus:ring-accent/30 resize-none"
        />
      </div>

      {/* Submit Button */}
      <div className="pt-4 border-t border-gold-line/50 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="text-xs text-muted">
          Khi đăng yêu cầu, bạn đồng ý với{" "}
          <span className="text-accent font-semibold underline">
            Quy định bảo hiểm 30 ngày
          </span>{" "}
          của TutorBridge.
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full sm:w-auto py-3 px-8 rounded-xl bg-accent text-white font-extrabold text-sm hover:bg-accent-hover transition-colors shadow-sm flex items-center justify-center gap-2"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Đang gửi yêu cầu...</span>
            </>
          ) : (
            <>
              <Send className="w-4 h-4" />
              <span>Đăng yêu cầu ngay</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
