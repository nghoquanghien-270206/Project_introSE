"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import {
  GraduationCap,
  Sparkles,
  SearchX,
  AlertTriangle,
  RotateCcw,
  CheckCircle2,
  PlusCircle,
  ShieldCheck,
  BookOpen,
} from "lucide-react";
import {
  SearchFilterBar,
  FilterState,
} from "@/components/tuition-request/SearchFilterBar";
import {
  TutorCardGrid,
  TutorProfileItem,
} from "@/components/tuition-request/TutorCardGrid";
import { TutorDetailModal } from "@/components/tuition-request/TutorDetailModal";
import { TrialBookingModal } from "@/components/tuition-request/TrialBookingModal";

// Mock 6 realistic tutors for HCMUS / TutorBridge demo
const INITIAL_TUTORS: TutorProfileItem[] = [
  {
    id: "tut-1",
    name: "Trần Minh Quân",
    initials: "MQ",
    university: "ĐH Khoa học Tự nhiên - ĐHQG-HCM",
    major: "Khoa học Dữ liệu & Toán ứng dụng",
    gpa: "3.85 / 4.0",
    verified: true,
    subjects: ["Toán học", "Vật lý"],
    grades: ["Lớp 10", "Lớp 11", "Lớp 12", "Ôn thi ĐH"],
    districts: ["Quận 5", "Quận 10", "Quận 1", "Học Online"],
    rate: 220000,
    rating: 4.9,
    reviewCount: 26,
    experience: "3 năm kinh nghiệm kèm học sinh 12",
    bio: "Cựu học sinh chuyên Toán PTNK, đạt 9.6 điểm Toán thi THPT QG. Phong cách giảng dạy kiên nhẫn, đi sâu vào bản chất công thức và mẹo giải nhanh trắc nghiệm.",
    availableSlots: ["1-evening", "3-evening", "5-evening", "6-morning"],
  },
  {
    id: "tut-2",
    name: "Lê Hoàng Mai Chi",
    initials: "MC",
    university: "ĐH Sư Phạm TP.HCM",
    major: "Sư phạm Tiếng Anh",
    gpa: "3.90 / 4.0",
    verified: true,
    subjects: ["Tiếng Anh", "Luyện thi IELTS"],
    grades: ["Lớp 6 đến Lớp 12", "IELTS 6.5+"],
    districts: ["Quận 1", "Quận 3", "Quận Bình Thạnh", "Học Online"],
    rate: 250000,
    rating: 5.0,
    reviewCount: 34,
    experience: "IELTS 8.0 overall, 2 năm trợ giảng trung tâm",
    bio: "Chuyên ngữ pháp căn bản và luyện kỹ năng Speaking/Writing tự nhiên. Đã giúp hơn 20 học viên bứt phá điểm tiếng Anh từ trung bình lên giỏi.",
    availableSlots: ["2-evening", "4-evening", "0-morning", "0-afternoon"],
  },
  {
    id: "tut-3",
    name: "Nguyễn Vũ Đức Trọng",
    initials: "ĐT",
    university: "ĐH Bách Khoa - ĐHQG-HCM",
    major: "Kỹ thuật Hóa học",
    gpa: "3.72 / 4.0",
    verified: true,
    subjects: ["Hóa học", "Vật lý"],
    grades: ["Lớp 8", "Lớp 9", "Lớp 10", "Lớp 11"],
    districts: ["Quận 10", "Quận Tân Bình", "Quận 3"],
    rate: 180000,
    rating: 4.8,
    reviewCount: 15,
    experience: "2 năm dạy kèm Hóa THCS và THPT",
    bio: "Giải Nhì HSG Hóa cấp Tỉnh. Giúp học sinh nắm vững phương trình phản ứng hóa học, làm bài tập chuỗi và sơ đồ tư duy không bị máy móc.",
    availableSlots: ["1-evening", "2-evening", "4-evening"],
  },
  {
    id: "tut-4",
    name: "Phạm Thảo Vy",
    initials: "TV",
    university: "ĐH Khoa học Xã hội & Nhân văn",
    major: "Văn học & Báo chí",
    gpa: "3.80 / 4.0",
    verified: true,
    subjects: ["Ngữ văn"],
    grades: ["Lớp 9 (Vào 10)", "Lớp 12 (Ôn ĐH)"],
    districts: ["Quận 1", "TP. Thủ Đức", "Quận Bình Thạnh", "Học Online"],
    rate: 190000,
    rating: 4.9,
    reviewCount: 19,
    experience: "3 năm luyện thi môn Văn vào lớp 10",
    bio: "Học sinh giỏi Quốc gia môn Ngữ văn. Hướng dẫn lập dàn ý logic, liên hệ thực tế xã hội và trau chuốt hành văn mạch lạc, cảm xúc.",
    availableSlots: ["3-evening", "5-evening", "6-afternoon", "0-evening"],
  },
  {
    id: "tut-5",
    name: "Đỗ Anh Tuấn",
    initials: "AT",
    university: "ĐH Y Dược TP.HCM",
    major: "Bác sĩ Đa khoa",
    gpa: "3.68 / 4.0",
    verified: true,
    subjects: ["Sinh học", "Hóa học"],
    grades: ["Lớp 10", "Lớp 11", "Lớp 12", "Luyện thi Khối B"],
    districts: ["Quận 5", "Quận 11", "Quận 6", "Học Online"],
    rate: 260000,
    rating: 5.0,
    reviewCount: 22,
    experience: "3 năm kèm khối B đạt điểm 27+",
    bio: "Đỗ ĐH Y Dược với 28.5 điểm Khối B. Nắm rất chắc ma trận đề thi tốt nghiệp, hướng dẫn mẹo làm bài Sinh học di truyền và phả hệ hiệu quả.",
    availableSlots: ["2-evening", "6-evening", "0-morning"],
  },
  {
    id: "tut-6",
    name: "Hoàng Gia Bảo",
    initials: "GB",
    university: "ĐH Khoa học Tự nhiên - ĐHQG-HCM",
    major: "Công nghệ Thông tin",
    gpa: "3.75 / 4.0",
    verified: true,
    subjects: ["Tin học / Lập trình", "Toán học"],
    grades: ["Lớp 6 đến Lớp 12", "Đại học / Người đi làm"],
    districts: ["Quận 5", "Quận Tân Bình", "Học Online"],
    rate: 200000,
    rating: 4.8,
    reviewCount: 12,
    experience: "Kèm Tin học ứng dụng và lập trình Python/C++",
    bio: "Giải Ba kỳ thi Tin học trẻ. Hướng dẫn tận tình từ cơ bản tư duy thuật toán đến giải bài tập Tin học văn phòng và lập trình thực chiến.",
    availableSlots: ["1-morning", "3-morning", "5-afternoon", "6-morning"],
  },
];

export default function TutorsPage() {
  const [filters, setFilters] = useState<FilterState>({
    keyword: "",
    subject: "Tất cả môn học",
    district: "Tất cả khu vực",
    priceRange: "all",
    learningMode: "all",
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [hasError, setHasError] = useState<boolean>(false);
  const [selectedTutor, setSelectedTutor] = useState<TutorProfileItem | null>(null);
  const [bookingTutor, setBookingTutor] = useState<TutorProfileItem | null>(null);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  // Simulate initial loading
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 400);
    return () => clearTimeout(timer);
  }, []);

  // Filter logic
  const filteredTutors = useMemo(() => {
    return INITIAL_TUTORS.filter((tutor) => {
      // Keyword match
      if (filters.keyword.trim()) {
        const kw = filters.keyword.toLowerCase().trim();
        const matchName = tutor.name.toLowerCase().includes(kw);
        const matchUni = tutor.university.toLowerCase().includes(kw);
        const matchMajor = tutor.major.toLowerCase().includes(kw);
        const matchSubject = tutor.subjects.some((s) => s.toLowerCase().includes(kw));
        if (!matchName && !matchUni && !matchMajor && !matchSubject) {
          return false;
        }
      }

      // Subject match
      if (filters.subject !== "Tất cả môn học") {
        if (!tutor.subjects.includes(filters.subject)) {
          return false;
        }
      }

      // District match
      if (filters.district !== "Tất cả khu vực") {
        if (!tutor.districts.some((d) => d.includes(filters.district) || filters.district.includes(d))) {
          return false;
        }
      }

      // Price range match
      if (filters.priceRange === "under_150") {
        if (tutor.rate >= 150000) return false;
      } else if (filters.priceRange === "150_250") {
        if (tutor.rate < 150000 || tutor.rate > 250000) return false;
      } else if (filters.priceRange === "above_250") {
        if (tutor.rate <= 250000) return false;
      }

      // Mode match
      if (filters.learningMode === "online") {
        if (!tutor.districts.some((d) => d.includes("Online"))) return false;
      } else if (filters.learningMode === "offline") {
        if (!tutor.districts.some((d) => !d.includes("Online"))) return false;
      }

      return true;
    });
  }, [filters]);

  const handleResetFilters = () => {
    setFilters({
      keyword: "",
      subject: "Tất cả môn học",
      district: "Tất cả khu vực",
      priceRange: "all",
      learningMode: "all",
    });
  };

  const handleBookingSuccess = (bookingDetails: any) => {
    setSuccessToast(
      `Đã gửi yêu cầu học thử môn ${bookingDetails.subject} tới gia sư ${bookingDetails.tutorName}! Gia sư sẽ liên hệ lại với bạn sớm.`
    );
    setTimeout(() => {
      setSuccessToast(null);
    }, 6000);
  };

  return (
    <div className="min-h-screen bg-paper py-8 px-4 sm:px-6">
      <div className="max-w-[1200px] mx-auto space-y-7">
        {/* Breadcrumb & Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs text-muted mb-1 flex items-center gap-1.5">
              <Link href="/" className="hover:text-ink">Trang chủ</Link>
              <span>/</span>
              <span className="text-ink font-semibold">Tìm gia sư</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight flex items-center gap-2.5">
              <GraduationCap className="w-8 h-8 text-accent" />
              Tìm kiếm gia sư chất lượng cao
            </h1>
            <p className="text-xs sm:text-sm text-muted mt-1">
              Khám phá đội ngũ sinh viên và giáo viên giỏi từ ĐH Khoa học Tự nhiên, Bách Khoa, Sư Phạm... Đã xác minh học vấn & được bảo chứng 30 ngày.
            </p>
          </div>

          <Link
            href="/requests/new"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent text-white font-extrabold text-xs sm:text-sm hover:bg-accent-hover transition-colors shadow-xs shrink-0"
          >
            <PlusCircle className="w-4 h-4" />
            <span>Đăng yêu cầu tìm gia sư</span>
          </Link>
        </div>

        {/* Success Toast Notification */}
        {successToast && (
          <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center justify-between gap-3 shadow-xs animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span>{successToast}</span>
            </div>
            <button
              type="button"
              onClick={() => setSuccessToast(null)}
              className="text-xs text-emerald-700 hover:underline font-bold"
            >
              Đóng
            </button>
          </div>
        )}

        {/* Search & Multi-filter Bar */}
        <SearchFilterBar
          filters={filters}
          onChange={setFilters}
          onReset={handleResetFilters}
          totalResults={isLoading ? undefined : filteredTutors.length}
        />

        {/* Content Area with State Handling */}
        {isLoading ? (
          /* Loading Skeleton State */
          <div className="space-y-4">
            <div className="text-xs text-muted animate-pulse">
              Đang tải danh sách gia sư phù hợp...
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div
                  key={n}
                  className="bg-white border border-gold-line/40 rounded-2xl p-5 shadow-xs space-y-4 animate-pulse"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-14 h-14 rounded-full bg-gray-200 shrink-0" />
                    <div className="space-y-2 flex-1">
                      <div className="h-4 bg-gray-200 rounded w-3/4" />
                      <div className="h-3 bg-gray-100 rounded w-1/2" />
                    </div>
                  </div>
                  <div className="h-8 bg-gray-100 rounded-xl" />
                  <div className="h-12 bg-gray-50 rounded-xl" />
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <div className="h-8 bg-gray-200 rounded-xl" />
                    <div className="h-8 bg-gray-200 rounded-xl" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : hasError ? (
          /* Error State with Retry Button */
          <div className="bg-white border border-error/20 rounded-2xl p-10 text-center space-y-4 max-w-md mx-auto shadow-xs">
            <div className="w-12 h-12 rounded-full bg-error/10 text-error grid place-items-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-extrabold text-ink text-lg">
                Không tải được danh sách gia sư
              </h3>
              <p className="text-xs text-muted mt-1">
                Đã xảy ra sự cố kết nối với máy chủ dữ liệu. Vui lòng bấm thử lại.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setHasError(false);
                setIsLoading(true);
                setTimeout(() => setIsLoading(false), 300);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent text-white font-bold text-xs hover:bg-accent-hover transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Thử lại
            </button>
          </div>
        ) : filteredTutors.length === 0 ? (
          /* Empty State when no matching results */
          <div className="bg-white border border-gold-line rounded-3xl p-10 sm:p-14 text-center space-y-4 max-w-lg mx-auto shadow-xs animate-in fade-in">
            <div className="w-16 h-16 rounded-full bg-[#fbf8f2] border border-gold-line text-muted grid place-items-center mx-auto">
              <SearchX className="w-8 h-8 text-accent" />
            </div>
            <div>
              <h3 className="text-xl font-extrabold text-ink">
                Không tìm thấy gia sư phù hợp
              </h3>
              <p className="text-xs sm:text-sm text-muted mt-2 leading-relaxed">
                Không có gia sư nào khớp với bộ lọc hiện tại của bạn. Bạn hãy thử mở rộng khoảng giá, đổi khu vực hoặc xóa bớt tiêu chí lọc nhé.
              </p>
            </div>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl border border-gold-line font-bold text-xs text-ink hover:bg-gray-50 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Xóa bộ lọc tìm kiếm
              </button>
              <Link
                href="/requests/new"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-accent text-white font-bold text-xs hover:bg-accent-hover transition-colors shadow-xs"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                Đăng yêu cầu lớp mới
              </Link>
            </div>
          </div>
        ) : (
          /* Ready State: Tutor Card Grid */
          <TutorCardGrid
            tutors={filteredTutors}
            onSelectTutor={(tutor) => setSelectedTutor(tutor)}
            onBookTrial={(tutor) => setBookingTutor(tutor)}
          />
        )}

        {/* Tutor Detail Modal */}
        <TutorDetailModal
          tutor={selectedTutor}
          onClose={() => setSelectedTutor(null)}
          onBookTrial={(tutor) => setBookingTutor(tutor)}
        />

        {/* Trial Booking Modal */}
        <TrialBookingModal
          tutor={bookingTutor}
          onClose={() => setBookingTutor(null)}
          onSuccess={handleBookingSuccess}
        />
      </div>
    </div>
  );
}
