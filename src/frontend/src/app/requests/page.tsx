"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  FileText,
  MapPin,
  Calendar,
  DollarSign,
  PlusCircle,
  Clock,
  CheckCircle2,
  AlertCircle,
  Filter,
  Send,
  Users,
  ShieldCheck,
  Search,
  BookOpen,
} from "lucide-react";
import { SUBJECT_OPTIONS, DISTRICT_OPTIONS } from "@/components/tuition-request/SearchFilterBar";

interface ClassRequestItem {
  id: string;
  title: string;
  subject: string;
  grade: string;
  budget: number;
  learningMode: "offline" | "online";
  district: string;
  address?: string;
  sessionsPerWeek: number;
  studentNotes: string;
  slots: string[];
  status: "open" | "in_trial" | "assigned";
  applicantsCount: number;
  createdAt: string;
}

// 5 Sample classes matching our SQL seed data
const SAMPLE_CLASSES: ClassRequestItem[] = [
  {
    id: "req-1",
    title: "Tìm gia sư kèm Toán 12 ôn thi tốt nghiệp THPT và ĐH",
    subject: "Toán học",
    grade: "Lớp 12",
    budget: 250000,
    learningMode: "offline",
    district: "Quận 5",
    address: "Đường Nguyễn Văn Cừ, Phường 4",
    sessionsPerWeek: 3,
    studentNotes: "Học sinh học lực khá nhưng yếu phần Hình học không gian và Tích phân. Cần gia sư kiên nhẫn, có phương pháp giải nhanh trắc nghiệm.",
    slots: ["1-evening", "3-evening", "5-evening"],
    status: "open",
    applicantsCount: 2,
    createdAt: "Vừa đăng hôm nay",
  },
  {
    id: "req-2",
    title: "Luyện thi IELTS cấp tốc mục tiêu 6.5+ cho học sinh lớp 11",
    subject: "Tiếng Anh",
    grade: "Lớp 11",
    budget: 300000,
    learningMode: "online",
    district: "Học Online",
    sessionsPerWeek: 2,
    studentNotes: "Bé cần tập trung rèn kỹ năng Speaking và Writing task 2 để kịp thi chứng chỉ vào đầu năm lớp 12.",
    slots: ["2-evening", "4-evening", "0-morning"],
    status: "open",
    applicantsCount: 1,
    createdAt: "1 ngày trước",
  },
  {
    id: "req-3",
    title: "Gia sư kèm môn Vật lý lớp 10 cơ bản và nâng cao",
    subject: "Vật lý",
    grade: "Lớp 10",
    budget: 200000,
    learningMode: "offline",
    district: "Quận 10",
    address: "Đường Tô Hiến Thành, Phường 13",
    sessionsPerWeek: 2,
    studentNotes: "Cần kèm theo chương trình GDPT mới, chú trọng bài tập cơ học và định luật bảo toàn.",
    slots: ["1-evening", "5-evening"],
    status: "in_trial",
    applicantsCount: 3,
    createdAt: "2 ngày trước",
  },
  {
    id: "req-4",
    title: "Cần tìm sinh viên dạy kèm Hóa học lớp 9 thi vào lớp 10",
    subject: "Hóa học",
    grade: "Lớp 9",
    budget: 180000,
    learningMode: "offline",
    district: "Quận Bình Thạnh",
    address: "Đường Bạch Đằng, Phường 24",
    sessionsPerWeek: 2,
    studentNotes: "Học sinh mất gốc phần bảng tuần hoàn và tính toán mol. Cần dạy từ căn bản để bé không bị sợ môn Hóa.",
    slots: ["2-evening", "6-evening", "0-afternoon"],
    status: "open",
    applicantsCount: 0,
    createdAt: "3 ngày trước",
  },
  {
    id: "req-5",
    title: "Kèm Ngữ văn 11 và rèn kỹ năng viết nghị luận văn học",
    subject: "Ngữ văn",
    grade: "Lớp 11",
    budget: 200000,
    learningMode: "online",
    district: "Học Online",
    sessionsPerWeek: 2,
    studentNotes: "Rèn cách lập dàn ý logic, phát triển luận điểm mạch lạc và dẫn chứng phong phú.",
    slots: ["3-evening", "6-morning"],
    status: "open",
    applicantsCount: 1,
    createdAt: "3 ngày trước",
  },
];

export default function ClassRequestsPage() {
  const [selectedSubject, setSelectedSubject] = useState("Tất cả môn học");
  const [selectedDistrict, setSelectedDistrict] = useState("Tất cả khu vực");
  const [keyword, setKeyword] = useState("");
  const [applyingClass, setApplyingClass] = useState<ClassRequestItem | null>(null);
  const [tutorBio, setTutorBio] = useState("");
  const [proposedSlot, setProposedSlot] = useState("");
  const [isApplying, setIsApplying] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const formatVND = (val: number) => {
    return new Intl.NumberFormat("vi-VN").format(val) + " ₫/buổi";
  };

  const filteredClasses = useMemo(() => {
    return SAMPLE_CLASSES.filter((c) => {
      if (selectedSubject !== "Tất cả môn học" && c.subject !== selectedSubject) {
        return false;
      }
      if (selectedDistrict !== "Tất cả khu vực" && !c.district.includes(selectedDistrict)) {
        return false;
      }
      if (keyword.trim()) {
        const kw = keyword.toLowerCase().trim();
        const matchTitle = c.title.toLowerCase().includes(kw);
        const matchNotes = c.studentNotes.toLowerCase().includes(kw);
        if (!matchTitle && !matchNotes) return false;
      }
      return true;
    });
  }, [selectedSubject, selectedDistrict, keyword]);

  const handleApplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyingClass) return;

    setIsApplying(true);
    setTimeout(() => {
      setIsApplying(false);
      setToastMessage(
        `Đã nộp đơn ứng tuyển dạy lớp "${applyingClass.title}" thành công! Hồ sơ của bạn đã được thêm vào hàng chờ xét duyệt của phụ huynh.`
      );
      setApplyingClass(null);
      setTutorBio("");
      setProposedSlot("");

      setTimeout(() => {
        setToastMessage(null);
      }, 6000);
    }, 700);
  };

  const translateSlot = (s: string) => {
    const [day, shift] = s.split("-");
    const dayNames: { [k: string]: string } = {
      "1": "T2", "2": "T3", "3": "T4", "4": "T5", "5": "T6", "6": "T7", "0": "CN"
    };
    const shiftNames: { [k: string]: string } = {
      morning: "Sáng", afternoon: "Chiều", evening: "Tối"
    };
    return `${dayNames[day] || "T2"} (${shiftNames[shift] || "Tối"})`;
  };

  return (
    <div className="min-h-screen bg-paper py-8 px-4 sm:px-6">
      <div className="max-w-[1200px] mx-auto space-y-7">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-muted mb-1 flex items-center gap-1.5">
              <Link href="/" className="hover:text-ink">Trang chủ</Link>
              <span>/</span>
              <span className="text-ink font-semibold">Bảng tin lớp học</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight flex items-center gap-2.5">
              <FileText className="w-8 h-8 text-accent" />
              Bảng tin tìm gia sư & Sàn nhận lớp
            </h1>
            <p className="text-xs sm:text-sm text-muted mt-1">
              Dành cho gia sư tìm lớp dạy phù hợp, và phụ huynh/học viên theo dõi tình trạng ghép lớp với cơ chế Bảo lưu ứng viên (Trial Reserve).
            </p>
          </div>

          <Link
            href="/requests/new"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-white font-extrabold text-xs sm:text-sm hover:bg-accent-hover transition-colors shadow-xs shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Đăng lớp mới</span>
          </Link>
        </div>

        {/* Toast Alert */}
        {toastMessage && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-between gap-3 shadow-xs animate-in fade-in">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{toastMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="text-xs text-emerald-700 hover:underline font-bold"
            >
              Đóng
            </button>
          </div>
        )}

        {/* Search & Filter Bar for Class Board */}
        <div className="bg-white border border-gold-line rounded-2xl p-4 sm:p-5 shadow-sm space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                placeholder="Tìm theo môn hoặc yêu cầu..."
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-gold-line bg-[#fcfbf9] text-ink text-xs sm:text-sm focus:outline-hidden"
              />
            </div>

            <div>
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="w-full py-2 px-3 rounded-xl border border-gold-line bg-[#fcfbf9] text-ink text-xs sm:text-sm focus:outline-hidden"
              >
                {SUBJECT_OPTIONS.map((sub) => (
                  <option key={sub} value={sub}>{sub}</option>
                ))}
              </select>
            </div>

            <div>
              <select
                value={selectedDistrict}
                onChange={(e) => setSelectedDistrict(e.target.value)}
                className="w-full py-2 px-3 rounded-xl border border-gold-line bg-[#fcfbf9] text-ink text-xs sm:text-sm focus:outline-hidden"
              >
                {DISTRICT_OPTIONS.map((dist) => (
                  <option key={dist} value={dist}>{dist}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Classes Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredClasses.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-gold-line rounded-2xl p-5 shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                {/* Header row with badges */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="bg-accent text-white px-2.5 py-0.5 rounded-full font-extrabold text-xs">
                      {item.subject}
                    </span>
                    <span className="bg-[#fbf4e8] text-ink border border-gold-line px-2 py-0.5 rounded-full font-bold text-xs">
                      {item.grade}
                    </span>
                    <span className="text-xs text-muted">
                      {item.sessionsPerWeek} buổi/tuần
                    </span>
                  </div>

                  {item.status === "open" ? (
                    <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0">
                      Đang tuyển gia sư
                    </span>
                  ) : (
                    <span className="bg-amber-50 text-amber-700 border border-amber-200 text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0">
                      Đang học thử (Bảo lưu hàng chờ)
                    </span>
                  )}
                </div>

                <h3 className="font-extrabold text-ink text-base hover:text-accent transition-colors leading-snug">
                  {item.title}
                </h3>

                {/* Location & Budget */}
                <div className="flex flex-wrap items-center justify-between py-2 px-3 rounded-xl bg-[#fbf8f2] border border-gold-line/40 text-xs gap-2">
                  <div className="flex items-center gap-1.5 text-muted">
                    <MapPin className="w-3.5 h-3.5 text-accent shrink-0" />
                    <span>{item.district} {item.address ? `(${item.address})` : ""}</span>
                  </div>
                  <div className="font-extrabold text-accent text-sm">
                    {formatVND(item.budget)}
                  </div>
                </div>

                {/* Availability Slots Required */}
                <div className="space-y-1 text-xs">
                  <div className="text-muted font-bold flex items-center gap-1">
                    <Clock className="w-3 h-3 text-accent" />
                    Lịch rảnh phụ huynh đăng ký:
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {item.slots.map((s, idx) => (
                      <span
                        key={idx}
                        className="bg-sage text-accent px-2 py-0.5 rounded text-[11px] font-medium"
                      >
                        {translateSlot(s)}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Student Notes */}
                <p className="text-xs text-muted line-clamp-2 italic bg-gray-50/70 p-2.5 rounded-xl border border-gray-100">
                  "{item.studentNotes}"
                </p>
              </div>

              {/* Card Footer: Applicants Queue and Apply Button */}
              <div className="pt-3 border-t border-gold-line/40 flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-1.5 text-muted">
                  <Users className="w-3.5 h-3.5 text-accent" />
                  <span>
                    <strong>{item.applicantsCount}</strong> gia sư đã nộp đơn
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setApplyingClass(item);
                    setProposedSlot(item.slots[0] || "");
                  }}
                  className="py-2 px-4 rounded-xl bg-accent text-white font-bold hover:bg-accent-hover transition-colors shadow-xs flex items-center gap-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Ứng tuyển nhận lớp</span>
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Modal: Tutor Apply for Class */}
        {applyingClass && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white border border-gold-line rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl relative my-8 animate-in fade-in zoom-in-95">
              <h3 className="text-lg font-extrabold text-ink mb-1">
                Nộp hồ sơ ứng tuyển dạy lớp
              </h3>
              <p className="text-xs text-muted mb-4">
                Lớp: <strong className="text-ink">{applyingClass.title}</strong>
              </p>

              <form onSubmit={handleApplySubmit} className="space-y-4 text-xs sm:text-sm">
                <div className="space-y-1">
                  <label className="font-bold text-ink block text-xs">
                    Chọn ca dạy thử đề xuất (trong các ca rảnh của phụ huynh):
                  </label>
                  <select
                    value={proposedSlot}
                    onChange={(e) => setProposedSlot(e.target.value)}
                    className="w-full py-2 px-3 rounded-lg border border-gold-line bg-[#fcfbf9] text-ink text-xs focus:outline-hidden"
                  >
                    {applyingClass.slots.map((s, idx) => (
                      <option key={idx} value={s}>
                        {translateSlot(s)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-ink block text-xs">
                    Lời nhắn giới thiệu tới phụ huynh:
                  </label>
                  <textarea
                    rows={3}
                    value={tutorBio}
                    onChange={(e) => setTutorBio(e.target.value)}
                    placeholder="Giới thiệu nhanh về trường, điểm thi và kinh nghiệm kèm môn này của bạn..."
                    className="w-full p-2.5 rounded-lg border border-gold-line bg-[#fcfbf9] text-ink text-xs focus:outline-hidden resize-none"
                    required
                  />
                </div>

                <div className="p-3 rounded-xl bg-amber-50 text-[11px] text-ink border border-amber-200">
                  ℹ️ <strong>Quy tắc bảo lưu:</strong> Nếu phụ huynh chọn 1 gia sư khác để dạy thử trước, hồ sơ của bạn sẽ được giữ ở trạng thái <code>Pending (Hàng chờ dự phòng)</code>. Nếu buổi dạy thử đó không thành công, phụ huynh sẽ được kết nối tiếp với bạn!
                </div>

                <div className="pt-3 border-t border-gold-line/40 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setApplyingClass(null)}
                    className="py-2 px-4 rounded-xl border border-gold-line font-bold text-xs text-ink hover:bg-gray-50"
                  >
                    Hủy
                  </button>
                  <button
                    type="submit"
                    disabled={isApplying}
                    className="py-2 px-5 rounded-xl bg-accent text-white font-bold text-xs hover:bg-accent-hover shadow-xs flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Xác nhận ứng tuyển</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
