"use client";

import React, { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useAuth } from "@/context/AuthContext";
import {
  GraduationCap,
  BookOpen,
  Calendar,
  CheckCircle2,
  ShieldCheck,
  Users,
  Search,
  Star,
  ArrowRight,
  Filter,
  RotateCcw,
  Sparkles,
  Lock,
  Clock,
  MapPin,
  X,
  Send,
  BadgeCheck,
  Loader2,
} from "lucide-react";

interface TutorItem {
  id: string;
  name: string;
  initials: string;
  school: string;
  subject: string;
  grade: string;
  district: string;
  rate: number;
  score: string;
  reviews: number;
  gpa: string;
  slots: string[];
  bio: string;
}

interface ClassItem {
  id: string;
  name: string;
  subject: string;
  grade: string;
  district: string;
  rate: number;
  weekly: number;
  slots: string[];
  bio: string;
  status: "open" | "applied" | "assigned";
}

const INITIAL_TUTORS: TutorItem[] = [
  {
    id: "tutor-1",
    name: "Nguyễn Minh Anh",
    initials: "MA",
    school: "ĐH Sư phạm TP.HCM",
    subject: "Toán",
    grade: "Lớp 9",
    district: "Quận 5",
    rate: 180000,
    score: "4.9",
    reviews: 24,
    gpa: "3.8",
    slots: ["Tối thứ 3", "Tối thứ 5"],
    bio: "Củng cố kiến thức nền và luyện từng dạng bài cho kỳ thi vào lớp 10.",
  },
  {
    id: "tutor-2",
    name: "Trần Bảo Ngọc",
    initials: "BN",
    school: "ĐH KHXH&NV TP.HCM",
    subject: "Tiếng Anh",
    grade: "Lớp 12",
    district: "Bình Thạnh",
    rate: 220000,
    score: "5.0",
    reviews: 18,
    gpa: "3.7",
    slots: ["Tối thứ 5", "Sáng thứ 7"],
    bio: "Luyện đọc hiểu, ngữ pháp và chiến thuật làm bài theo năng lực.",
  },
  {
    id: "tutor-3",
    name: "Lê Đức Huy",
    initials: "ĐH",
    school: "ĐH Bách khoa TP.HCM",
    subject: "Vật lý",
    grade: "Lớp 12",
    district: "Thủ Đức",
    rate: 200000,
    score: "4.9",
    reviews: 21,
    gpa: "3.8",
    slots: ["Tối thứ 3", "Sáng thứ 7"],
    bio: "Giải thích hiện tượng bằng ví dụ trực quan trước khi luyện đề.",
  },
  {
    id: "tutor-4",
    name: "Phạm Thu Hà",
    initials: "TH",
    school: "ĐH Sư phạm TP.HCM",
    subject: "Ngữ văn",
    grade: "Lớp 9",
    district: "Quận 1",
    rate: 170000,
    score: "4.8",
    reviews: 14,
    gpa: "3.6",
    slots: ["Sáng chủ nhật"],
    bio: "Luyện lập dàn ý, viết đoạn nghị luận và đọc hiểu văn bản.",
  },
  {
    id: "tutor-5",
    name: "Võ Nhật Nam",
    initials: "NN",
    school: "ĐH Khoa học Tự nhiên",
    subject: "Hóa học",
    grade: "Lớp 10",
    district: "Quận 5",
    rate: 190000,
    score: "4.8",
    reviews: 12,
    gpa: "3.7",
    slots: ["Tối thứ 3", "Sáng chủ nhật"],
    bio: "Nắm bản chất phản ứng hóa học qua sơ đồ và bài tập ứng dụng.",
  },
  {
    id: "tutor-6",
    name: "Đỗ Khánh Linh",
    initials: "KL",
    school: "ĐH Bách khoa TP.HCM",
    subject: "Toán",
    grade: "Lớp 12",
    district: "Thủ Đức",
    rate: 240000,
    score: "4.9",
    reviews: 17,
    gpa: "3.9",
    slots: ["Tối thứ 5", "Sáng chủ nhật"],
    bio: "Ôn theo chuyên đề với lộ trình riêng và bài tập sau mỗi buổi.",
  },
];

const INITIAL_CLASSES: ClassItem[] = [
  {
    id: "class-1",
    name: "Ôn thi vào lớp 10 chuyên",
    subject: "Toán",
    grade: "Lớp 9",
    district: "Quận 5",
    rate: 200000,
    weekly: 2,
    slots: ["Tối thứ 3", "Tối thứ 5"],
    bio: "Cần gia sư giúp học sinh củng cố hình học không gian và luyện đề thi vào lớp 10.",
    status: "open",
  },
  {
    id: "class-2",
    name: "Luyện đọc hiểu & ngữ pháp tiếng Anh",
    subject: "Tiếng Anh",
    grade: "Lớp 12",
    district: "Bình Thạnh",
    rate: 230000,
    weekly: 2,
    slots: ["Sáng thứ 7"],
    bio: "Ưu tiên gia sư sinh viên ĐH Ngoại thương hoặc Sư phạm có chứng chỉ IELTS.",
    status: "open",
  },
  {
    id: "class-3",
    name: "Củng cố kiến thức Vật lý 12",
    subject: "Vật lý",
    grade: "Lớp 12",
    district: "Thủ Đức",
    rate: 210000,
    weekly: 2,
    slots: ["Tối thứ 3"],
    bio: "Ôn lại kiến thức dao động cơ và sóng cơ trước khi bước vào giai đoạn giải đề.",
    status: "open",
  },
  {
    id: "class-4",
    name: "Bồi dưỡng học sinh giỏi Hóa học",
    subject: "Hóa học",
    grade: "Lớp 10",
    district: "Quận 1",
    rate: 250000,
    weekly: 3,
    slots: ["Tối thứ 4", "Sáng thứ 7"],
    bio: "Học sinh có định hướng thi HSG cấp trường, cần gia sư hướng dẫn phương pháp giải nhanh.",
    status: "open",
  },
];

function ModalPortal({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  if (!mounted || typeof document === "undefined") return null;
  return createPortal(children, document.body);
}

export default function HomePage() {
  const { user, profile, mode, approveTutorForDemo } = useAuth();
  const signedIn = Boolean(user || profile);
  const isTutorMode = mode === "tutor";

  // Data lists
  const [tutors] = useState<TutorItem[]>(INITIAL_TUTORS);
  const [classes, setClasses] = useState<ClassItem[]>(INITIAL_CLASSES);

  // Tab & Filters
  const [activeTab, setActiveTab] = useState<"tutors" | "classes">(
    isTutorMode ? "classes" : "tutors"
  );
  const [subjectFilter, setSubjectFilter] = useState<string>("");
  const [gradeFilter, setGradeFilter] = useState<string>("");
  const [districtFilter, setDistrictFilter] = useState<string>("");
  const [budgetFilter, setBudgetFilter] = useState<string>("");

  // Modals state
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [authModalAction, setAuthModalAction] = useState<string>("");

  // Tutor Onboarding Modal state
  const [showTutorOnboardModal, setShowTutorOnboardModal] = useState<boolean>(false);
  const [onboardSubmitted, setOnboardSubmitted] = useState<boolean>(false);
  const [onboardName, setOnboardName] = useState<string>("");
  const [onboardSchool, setOnboardSchool] = useState<string>("ĐH Sư phạm TP.HCM");
  const [onboardGpa, setOnboardGpa] = useState<string>("3.85");
  const [onboardRate, setOnboardRate] = useState<string>("180000");
  const [onboardSubject, setOnboardSubject] = useState<string>("Toán");
  const [onboardGrade, setOnboardGrade] = useState<string>("Lớp 9");
  const [onboardDistrict, setOnboardDistrict] = useState<string>("Quận 5");
  const [onboardBio, setOnboardBio] = useState<string>("Sinh viên năm 3 có kinh nghiệm ôn thi chuyển cấp.");
  const [studentCardFile, setStudentCardFile] = useState<string>("");
  const [isApprovingDemo, setIsApprovingDemo] = useState<boolean>(false);

  useEffect(() => {
    const handleOpenOnboard = () => setShowTutorOnboardModal(true);
    window.addEventListener("open-tutor-onboard", handleOpenOnboard);
    return () => window.removeEventListener("open-tutor-onboard", handleOpenOnboard);
  }, []);

  const [bookingTutor, setBookingTutor] = useState<TutorItem | null>(null);
  const [bookingSuccess, setBookingSuccess] = useState<boolean>(false);
  const [bookingSlot, setBookingSlot] = useState<string>("");

  const [showPostClassModal, setShowPostClassModal] = useState<boolean>(false);
  const [postClassSuccess, setPostClassSuccess] = useState<boolean>(false);
  const [newClassSubject, setNewClassSubject] = useState("Toán");
  const [newClassGrade, setNewClassGrade] = useState("Lớp 9");
  const [newClassDistrict, setNewClassDistrict] = useState("Quận 5");
  const [newClassRate, setNewClassRate] = useState("200000");
  const [newClassBio, setNewClassBio] = useState("");

  const [applyingClass, setApplyingClass] = useState<ClassItem | null>(null);
  const [applySuccess, setApplySuccess] = useState<boolean>(false);

  const [showScheduleModal, setShowScheduleModal] = useState<boolean>(false);

  // Currency formatter
  const formatMoney = (val: number) =>
    new Intl.NumberFormat("vi-VN").format(val) + " đ";

  // Filter logic
  const filteredTutors = tutors.filter((t) => {
    if (subjectFilter && t.subject !== subjectFilter) return false;
    if (gradeFilter && t.grade !== gradeFilter) return false;
    if (districtFilter && t.district !== districtFilter) return false;
    if (budgetFilter && t.rate > Number(budgetFilter)) return false;
    return true;
  });

  const filteredClasses = classes.filter((c) => {
    if (subjectFilter && c.subject !== subjectFilter) return false;
    if (gradeFilter && c.grade !== gradeFilter) return false;
    if (districtFilter && c.district !== districtFilter) return false;
    if (budgetFilter && c.rate > Number(budgetFilter)) return false;
    return true;
  });

  const handleActionClick = (actionName: string, callback?: () => void) => {
    if (!signedIn) {
      setAuthModalAction(actionName);
      setShowAuthModal(true);
    } else if (callback) {
      callback();
    }
  };

  const resetFilters = () => {
    setSubjectFilter("");
    setGradeFilter("");
    setDistrictFilter("");
    setBudgetFilter("");
  };

  const handleCreateClass = (e: React.FormEvent) => {
    e.preventDefault();
    const newClass: ClassItem = {
      id: `class-${Date.now()}`,
      name: `Tìm gia sư ${newClassSubject} (${newClassGrade})`,
      subject: newClassSubject,
      grade: newClassGrade,
      district: newClassDistrict,
      rate: Number(newClassRate) || 200000,
      weekly: 2,
      slots: ["Tối thứ 3", "Tối thứ 5"],
      bio: newClassBio || "Cần gia sư hỗ trợ kèm sát theo tiến độ học kỳ.",
      status: "open",
    };
    setClasses([newClass, ...classes]);
    setPostClassSuccess(true);
    setTimeout(() => {
      setPostClassSuccess(false);
      setShowPostClassModal(false);
      setActiveTab("classes");
    }, 1500);
  };

  const handleApplyClass = (classItem: ClassItem) => {
    setClasses((prev) =>
      prev.map((c) => (c.id === classItem.id ? { ...c, status: "applied" } : c))
    );
    setApplySuccess(true);
    setTimeout(() => {
      setApplySuccess(false);
      setApplyingClass(null);
    }, 1500);
  };

  return (
    <div className="space-y-10 pb-16">
      {/* Personalized Welcome Banner if Signed In */}
      {signedIn && (
        <section className="bg-white border border-[#ded6ca] rounded-2xl p-5 sm:p-6 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-[#e5edf8] text-[#214aa5]">
              {isTutorMode ? (
                <>
                  <GraduationCap className="w-3.5 h-3.5" /> Chế độ Gia sư (Tutor Mode)
                </>
              ) : (
                <>
                  <BookOpen className="w-3.5 h-3.5" /> Chế độ Người học (Learner Mode)
                </>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
              Chào mừng trở lại, {profile?.display_name || "bạn"}!
            </h2>
            <p className="text-xs sm:text-sm text-muted">
              {isTutorMode
                ? "Hồ sơ của bạn đã được xác thực thẻ SV. Bạn có thể duyệt bảng tin lớp học và ứng tuyển ngay."
                : "Tìm kiếm gia sư phù hợp hoặc đăng yêu cầu học mới cho học kỳ 2026."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isTutorMode ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowScheduleModal(true)}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-[#214aa5] text-white hover:bg-[#16387d] transition-colors shadow-sm flex items-center gap-1.5"
                >
                  <Calendar className="w-4 h-4" /> Lịch dạy & Điểm danh
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("classes")}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-[#ded6ca] text-ink hover:bg-[#f3eae0] transition-colors"
                >
                  Xem lớp đang mở
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setShowPostClassModal(true)}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-[#214aa5] text-white hover:bg-[#16387d] transition-colors shadow-sm flex items-center gap-1.5"
                >
                  <Send className="w-4 h-4" /> Đăng yêu cầu tìm gia sư
                </button>
                <button
                  type="button"
                  onClick={() => setShowTutorOnboardModal(true)}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold bg-emerald-700 text-white hover:bg-emerald-800 transition-colors shadow-sm flex items-center gap-1.5"
                >
                  <GraduationCap className="w-4 h-4" /> Đăng ký làm gia sư
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("tutors");
                    const el = document.getElementById("market");
                    if (el) el.scrollIntoView({ behavior: "smooth" });
                  }}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-[#ded6ca] text-ink hover:bg-[#f3eae0] transition-colors"
                >
                  Lướt gia sư nổi bật
                </button>
              </>
            )}
          </div>
        </section>
      )}

      {/* 1. Hero Banner Tạp chí Học đường */}
      <section
        className="relative overflow-hidden rounded-[24px] sm:rounded-[32px] bg-[#f2dea0] border border-[#d5bf87] pt-8 sm:pt-10 pb-6 sm:pb-8 px-4 sm:px-8 text-center shadow-[0_10px_30px_rgba(48,32,24,0.06)]"
        aria-labelledby="hero-title"
      >
        {/* Decorative Orbit Rings matching prototype */}
        <div
          className="orbit-ring -top-[125px] -right-[85px] hidden sm:block"
          aria-hidden="true"
        />
        <div
          className="orbit-ring top-[60px] -left-[170px] hidden sm:block"
          aria-hidden="true"
        />

        {/* Hero Intro */}
        <div className="relative z-10 max-w-2xl mx-auto space-y-3 sm:space-y-4">
          <div className="inline-flex items-center justify-center text-xs font-extrabold tracking-[0.19em] uppercase text-[#214aa5]">
            Học 1 kèm 1 · TP. Hồ Chí Minh
          </div>

          <h1
            id="hero-title"
            className="text-3xl sm:text-5xl lg:text-[56px] font-extrabold text-ink leading-[1.08] tracking-tight my-2"
          >
            Đúng gia sư.<br />
            <span className="text-[#214aa5]">Vững từng bước.</span>
          </h1>

          <p className="text-[#5c441f] text-sm sm:text-base max-w-lg mx-auto leading-relaxed">
            Tìm gia sư đã xác thực bằng thẻ sinh viên, xem học phí trước và chọn một buổi học thử hoàn toàn miễn phí.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <a
              href="#market"
              onClick={() => setActiveTab("tutors")}
              className="px-6 py-2.5 rounded-full bg-[#214aa5] text-white font-bold text-sm sm:text-base hover:bg-[#16387d] transition-colors shadow-sm inline-flex items-center gap-2"
            >
              Khám phá gia sư <ArrowRight className="w-4 h-4" />
            </a>

            <button
              type="button"
              onClick={() =>
                handleActionClick("đăng yêu cầu học", () =>
                  setShowPostClassModal(true)
                )
              }
              className="px-6 py-2.5 rounded-full border border-[#d5bf87] bg-white text-ink font-bold text-sm sm:text-base hover:bg-[#f3eae0] transition-colors"
            >
              Đăng yêu cầu học
            </button>
          </div>
        </div>

        {/* Integrated Search Stage Box (.search-stage) */}
        <div className="relative z-10 mt-6 sm:mt-8 max-w-4xl mx-auto">
          <div className="bg-white p-3 sm:p-4 rounded-2xl border border-[#d5bf87] shadow-[0_10px_26px_rgba(34,34,34,0.08)] text-left">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-bold text-muted mb-1">
                  Môn học
                </label>
                <select
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="w-full text-xs font-semibold px-3 py-2 rounded-xl border border-[#d5bf87] bg-[#fffdf6] text-ink focus:border-[#214aa5] focus:outline-none"
                >
                  <option value="">Tất cả môn</option>
                  <option value="Toán">Toán</option>
                  <option value="Ngữ văn">Ngữ văn</option>
                  <option value="Tiếng Anh">Tiếng Anh</option>
                  <option value="Vật lý">Vật lý</option>
                  <option value="Hóa học">Hóa học</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-muted mb-1">
                  Cấp học
                </label>
                <select
                  value={gradeFilter}
                  onChange={(e) => setGradeFilter(e.target.value)}
                  className="w-full text-xs font-semibold px-3 py-2 rounded-xl border border-[#d5bf87] bg-[#fffdf6] text-ink focus:border-[#214aa5] focus:outline-none"
                >
                  <option value="">Tất cả lớp</option>
                  <option value="Lớp 9">Lớp 9</option>
                  <option value="Lớp 10">Lớp 10</option>
                  <option value="Lớp 12">Lớp 12</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-muted mb-1">
                  Khu vực
                </label>
                <select
                  value={districtFilter}
                  onChange={(e) => setDistrictFilter(e.target.value)}
                  className="w-full text-xs font-semibold px-3 py-2 rounded-xl border border-[#d5bf87] bg-[#fffdf6] text-ink focus:border-[#214aa5] focus:outline-none"
                >
                  <option value="">Toàn TP.HCM</option>
                  <option value="Quận 1">Quận 1</option>
                  <option value="Quận 5">Quận 5</option>
                  <option value="Bình Thạnh">Bình Thạnh</option>
                  <option value="Thủ Đức">Thủ Đức</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-muted mb-1">
                  Ngân sách / buổi
                </label>
                <select
                  value={budgetFilter}
                  onChange={(e) => setBudgetFilter(e.target.value)}
                  className="w-full text-xs font-semibold px-3 py-2 rounded-xl border border-[#d5bf87] bg-[#fffdf6] text-ink focus:border-[#214aa5] focus:outline-none"
                >
                  <option value="">Mọi mức phí</option>
                  <option value="180000">Đến 180.000 đ</option>
                  <option value="200000">Đến 200.000 đ</option>
                  <option value="250000">Đến 250.000 đ</option>
                </select>
              </div>

              <div className="col-span-2 lg:col-span-1 flex items-center gap-2">
                <a
                  href="#market"
                  className="w-full min-h-[38px] px-4 py-2 rounded-xl bg-[#214aa5] text-white font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-[#16387d] transition-colors shadow-sm"
                >
                  <Search className="w-3.5 h-3.5" /> Tìm kiếm
                </a>
                {(subjectFilter || gradeFilter || districtFilter || budgetFilter) && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="p-2 text-muted hover:text-error rounded-xl hover:bg-[#eee6d8] transition-colors"
                    title="Xóa bộ lọc"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Thanh Cam kết 4 tiêu chí (Trust Bar) */}
      <section
        className="border-y border-[#d5bf87] py-3.5 px-2"
        aria-label="Cam kết chất lượng"
      >
        <div className="flex flex-wrap items-center justify-center gap-y-2.5 gap-x-6 sm:gap-x-10 text-xs sm:text-sm text-muted font-medium">
          <div className="inline-flex items-center gap-2 whitespace-nowrap">
            <BadgeCheck className="w-4 h-4 text-[#214aa5] shrink-0" />
            <span>Thẻ sinh viên đối chiếu trực tiếp</span>
          </div>
          <div className="inline-flex items-center gap-2 whitespace-nowrap">
            <ShieldCheck className="w-4 h-4 text-[#214aa5] shrink-0" />
            <span>Bảo hiểm lớp học 30 ngày</span>
          </div>
          <div className="inline-flex items-center gap-2 whitespace-nowrap">
            <Users className="w-4 h-4 text-[#214aa5] shrink-0" />
            <span>Phụ huynh & Gia sư chung 1 tài khoản</span>
          </div>
          <div className="inline-flex items-center gap-2 whitespace-nowrap">
            <CheckCircle2 className="w-4 h-4 text-[#214aa5] shrink-0" />
            <span>Kết nối minh bạch trực tiếp</span>
          </div>
        </div>
      </section>

      {/* 3. Sàn xem trước lớp học & gia sư mẫu (Marketplace Preview) */}
      <section id="market" className="space-y-6 pt-2" aria-labelledby="section-title">
        {/* Editorial Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#ded6ca] pb-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-widest text-[#214aa5]">
              01 / Khám phá TutorBridge
            </div>
            <h2
              id="section-title"
              className="text-2xl sm:text-3xl text-ink font-extrabold tracking-tight mt-1"
            >
              {activeTab === "tutors" ? "Gia sư nổi bật" : "Bảng tin lớp học đang mở"}
            </h2>
            <p className="text-xs sm:text-sm text-muted mt-1">
              {activeTab === "tutors"
                ? "Chọn môn học, khu vực và mức học phí để thu hẹp kết quả gia sư sinh viên giỏi."
                : "Danh sách các lớp học cần gia sư kèm cặp, xem mức thù lao và lịch học trước khi nhận lớp."}
            </p>
          </div>

          {/* Tab Selector & Quick Action */}
          <div className="flex items-center gap-2 self-start sm:self-auto">
            <div className="inline-flex p-1 rounded-xl bg-[#eee6d8] border border-[#ded6ca]">
              <button
                type="button"
                onClick={() => setActiveTab("tutors")}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  activeTab === "tutors"
                    ? "bg-[#214aa5] text-white shadow-sm"
                    : "text-muted hover:text-ink"
                }`}
              >
                Gia sư tiêu biểu ({filteredTutors.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("classes")}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  activeTab === "classes"
                    ? "bg-[#214aa5] text-white shadow-sm"
                    : "text-muted hover:text-ink"
                }`}
              >
                Lớp học đang tuyển ({filteredClasses.length})
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                handleActionClick("đăng yêu cầu học", () =>
                  setShowPostClassModal(true)
                )
              }
              className="hidden lg:inline-flex px-3.5 py-2 rounded-xl text-xs font-bold bg-[#214aa5] text-white hover:bg-[#16387d] transition-colors"
            >
              Đăng nhu cầu học
            </button>
          </div>
        </div>

        {/* Active Filter Indicators & Result Summary */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-muted">
            <span className="font-bold text-ink">
              Đang hiển thị {activeTab === "tutors" ? filteredTutors.length : filteredClasses.length} kết quả
            </span>
            {(subjectFilter || gradeFilter || districtFilter || budgetFilter) && (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#214aa5] bg-[#e5edf8] px-2.5 py-1 rounded-full font-semibold">
                Đang lọc: {[subjectFilter, gradeFilter, districtFilter, budgetFilter && `Dưới ${formatMoney(Number(budgetFilter))}`].filter(Boolean).join(" · ")}
                <button
                  type="button"
                  onClick={resetFilters}
                  className="ml-1 text-muted hover:text-error"
                  title="Xóa bộ lọc"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>

          {(subjectFilter || gradeFilter || districtFilter || budgetFilter) && (
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs text-muted hover:text-error flex items-center gap-1 font-semibold"
            >
              <RotateCcw className="w-3 h-3" /> Đặt lại tất cả bộ lọc
            </button>
          )}
        </div>

        {/* Dynamic Grid Listing */}
        {activeTab === "tutors" ? (
          <div>
            {filteredTutors.length === 0 ? (
              <div className="bg-white rounded-2xl p-10 text-center border border-[#ded6ca] space-y-3">
                <p className="text-sm font-semibold text-ink">
                  Không tìm thấy gia sư phù hợp với bộ lọc hiện tại.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 rounded-lg bg-[#214aa5] text-white font-bold text-xs"
                >
                  Xóa bộ lọc để xem tất cả
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredTutors.map((t, idx) => {
                  // Accent border-top cycle as defined in prototype
                  const topBorderColor =
                    idx % 3 === 0
                      ? "border-t-[#214aa5]"
                      : idx % 3 === 1
                      ? "border-t-[#a82e46]"
                      : "border-t-[#b18843]";

                  return (
                    <article
                      key={t.id}
                      className={`bg-white rounded-2xl border border-[#ded6ca] border-t-4 ${topBorderColor} p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-4`}
                    >
                      <div className="space-y-3">
                        {/* Header: Identity & Rating */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <span className="w-11 h-11 rounded-full bg-[#e5edf8] text-[#214aa5] font-extrabold text-sm grid place-items-center shrink-0 border border-[#214aa5]/15">
                              {t.initials}
                            </span>
                            <div>
                              <h3 className="font-bold text-ink text-sm sm:text-base">
                                {t.name}
                              </h3>
                              <p className="text-xs text-muted">{t.school}</p>
                            </div>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#214aa5] bg-[#edf0f8] px-2 py-0.5 rounded-md">
                            <Star className="w-3.5 h-3.5 fill-current" /> {t.score}
                          </span>
                        </div>

                        {/* Chips / Metadata */}
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="px-2 py-0.5 rounded-md bg-[#edf0f8] font-semibold text-ink">
                            {t.subject} · {t.grade}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#edf0f8] font-semibold text-muted flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {t.district}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-semibold text-[11px] flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" /> GPA {t.gpa}
                          </span>
                        </div>

                        {/* Bio */}
                        <p className="text-xs text-muted leading-relaxed line-clamp-2">
                          {t.bio}
                        </p>

                        {/* Slots */}
                        <div className="text-[11px] text-muted flex items-center gap-1.5">
                          <Clock className="w-3 h-3 text-[#214aa5]" />
                          <span>Lịch rảnh: {t.slots.join(", ")}</span>
                        </div>
                      </div>

                      {/* Footer: Rate & Action Button */}
                      <div className="pt-3 border-t border-[#ded6ca] flex items-center justify-between">
                        <div>
                          <strong className="text-sm font-extrabold text-ink">
                            {formatMoney(t.rate)}
                          </strong>
                          <span className="text-[11px] text-muted"> / buổi</span>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            handleActionClick("đặt lịch học thử", () => {
                              setBookingTutor(t);
                              setBookingSlot(t.slots[0]);
                            })
                          }
                          className="px-3.5 py-1.5 rounded-lg bg-[#214aa5] text-white font-bold text-xs hover:bg-[#16387d] transition-colors"
                        >
                          Đặt học thử
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div>
            {filteredClasses.length === 0 ? (
              <div className="bg-white rounded-2xl p-10 text-center border border-[#ded6ca] space-y-3">
                <p className="text-sm font-semibold text-ink">
                  Không tìm thấy lớp học phù hợp với bộ lọc hiện tại.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 rounded-lg bg-[#214aa5] text-white font-bold text-xs"
                >
                  Xóa bộ lọc để xem tất cả
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-2 gap-5">
                {filteredClasses.map((c) => {
                  return (
                    <article
                      key={c.id}
                      className="bg-white rounded-2xl border border-[#ded6ca] p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-4"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <span className="text-[11px] font-bold text-[#214aa5] uppercase tracking-wider">
                              {c.subject} · {c.grade}
                            </span>
                            <h3 className="font-bold text-ink text-base mt-0.5">
                              {c.name}
                            </h3>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                              c.status === "open"
                                ? "bg-amber-50 text-amber-800 border border-amber-200"
                                : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            }`}
                          >
                            {c.status === "open" ? "Đang tuyển gia sư" : "Đã gửi ứng tuyển"}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="px-2 py-0.5 rounded-md bg-[#edf0f8] font-semibold text-muted flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {c.district}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#edf0f8] font-semibold text-muted">
                            {c.weekly} buổi / tuần
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#edf0f8] font-semibold text-muted flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {c.slots.join(", ")}
                          </span>
                        </div>

                        <p className="text-xs text-muted leading-relaxed">
                          {c.bio}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-[#ded6ca] flex items-center justify-between">
                        <div>
                          <span className="text-[11px] text-muted">Thù lao: </span>
                          <strong className="text-sm font-extrabold text-[#214aa5]">
                            {formatMoney(c.rate)}
                          </strong>
                          <span className="text-[11px] text-muted"> / buổi</span>
                        </div>

                        {isTutorMode ? (
                          <button
                            type="button"
                            disabled={c.status === "applied"}
                            onClick={() => setApplyingClass(c)}
                            className="px-4 py-1.5 rounded-lg bg-[#214aa5] text-white font-bold text-xs hover:bg-[#16387d] transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                          >
                            {c.status === "applied" ? "Đã ứng tuyển" : "Ứng tuyển nhận lớp"}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              handleActionClick("ứng tuyển nhận lớp", () => {
                                alert("Bạn cần chuyển sang Tutor Mode để ứng tuyển lớp học.");
                              })
                            }
                            className="px-3.5 py-1.5 rounded-lg border border-[#ded6ca] text-ink font-semibold text-xs hover:bg-[#f3eae0] transition-colors"
                          >
                            Xem chi tiết
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </section>

      {/* --- MODALS & DIALOGS --- */}

      {/* 1. Auth Required Modal (cho Khách chưa đăng nhập) */}
      {showAuthModal && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] bg-[#1d2943]/60 backdrop-blur-sm grid place-items-center p-4">
            <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-[#ded6ca] space-y-5">
              <div className="w-12 h-12 rounded-full bg-[#e5edf8] text-[#214aa5] grid place-items-center">
                <Lock className="w-6 h-6" />
              </div>

              <div className="space-y-1">
                <h2 className="text-xl font-bold text-ink">Yêu cầu đăng nhập</h2>
                <p className="text-sm text-muted leading-relaxed">
                  Bạn cần đăng nhập hoặc tạo tài khoản để thực hiện thao tác{" "}
                  <strong className="text-ink">{authModalAction}</strong> trên TutorBridge.
                </p>
              </div>

              <div className="p-3 bg-[#fbf4e8] rounded-xl border border-[#d5bf87] text-xs text-muted">
                Đăng ký hoàn toàn miễn phí chỉ mất 1 phút để kết nối ngay với hàng trăm gia sư sinh viên giỏi.
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <Link
                  href="/sign-in"
                  className="w-full sm:w-auto flex-1 text-center px-4 py-2.5 rounded-lg text-sm font-bold bg-[#214aa5] text-white hover:bg-[#16387d] transition-colors"
                >
                  Đăng nhập
                </Link>
                <Link
                  href="/register"
                  className="w-full sm:w-auto flex-1 text-center px-4 py-2.5 rounded-lg text-sm font-semibold border border-[#ded6ca] text-ink hover:bg-[#f3eae0] transition-colors"
                >
                  Tạo tài khoản
                </Link>
              </div>

              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="w-full text-center text-xs text-muted hover:text-ink font-semibold py-1"
              >
                Để sau
              </button>
            </div>
          </div>
        </ModalPortal>
      )}

      {/* 2. Đặt lịch học thử Modal (Learner Mode) */}
      {bookingTutor && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] bg-[#1d2943]/60 backdrop-blur-sm grid place-items-center p-4">
          <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-[#ded6ca] space-y-4">
            <div className="flex items-center justify-between border-b border-[#ded6ca] pb-3">
              <h2 className="text-lg font-bold text-ink">Đặt lịch học thử 1 kèm 1</h2>
              <button
                type="button"
                onClick={() => {
                  setBookingTutor(null);
                  setBookingSuccess(false);
                }}
                className="text-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {bookingSuccess ? (
              <div className="text-center py-6 space-y-3">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                <h3 className="text-lg font-bold text-ink">Đã gửi yêu cầu học thử!</h3>
                <p className="text-xs text-muted max-w-sm mx-auto">
                  Gia sư <strong>{bookingTutor.name}</strong> đã nhận được thông báo và sẽ liên hệ xác nhận trong vòng 24 giờ.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setBookingTutor(null);
                    setBookingSuccess(false);
                  }}
                  className="px-5 py-2 rounded-xl bg-[#214aa5] text-white text-xs font-bold"
                >
                  Hoàn tất
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setBookingSuccess(true);
                }}
                className="space-y-4 text-xs"
              >
                <div className="p-3 bg-[#fbf4e8] rounded-xl flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#e5edf8] text-[#214aa5] font-bold grid place-items-center">
                    {bookingTutor.initials}
                  </div>
                  <div>
                    <h4 className="font-bold text-ink text-sm">{bookingTutor.name}</h4>
                    <p className="text-muted">{bookingTutor.school} · {bookingTutor.subject}</p>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-ink mb-1">
                    Chọn khung giờ học thử mong muốn
                  </label>
                  <select
                    value={bookingSlot}
                    onChange={(e) => setBookingSlot(e.target.value)}
                    className="w-full p-2.5 rounded-lg border border-[#ded6ca] bg-white font-medium"
                  >
                    {bookingTutor.slots.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-ink mb-1">
                    Ghi chú mục tiêu hoặc nội dung cần gia sư hỗ trợ
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Ví dụ: Ôn tập chương hình học, kiểm tra năng lực đầu vào..."
                    className="w-full p-2.5 rounded-lg border border-[#ded6ca] bg-white font-medium"
                    defaultValue="Em muốn củng cố bài tập và chuẩn bị bài thi định kỳ sắp tới."
                  />
                </div>

                <div className="p-3 bg-[#e5edf8] text-[#214aa5] rounded-xl text-[11px] leading-relaxed">
                  Buổi học thử 60 phút được bảo hiểm miễn phí 100%. Phụ huynh và học viên không phải thanh toán bất kỳ khoản phí nào nếu chưa hài lòng.
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-[#214aa5] text-white font-bold text-xs hover:bg-[#16387d] transition-colors"
                  >
                    Gửi yêu cầu đặt lịch
                  </button>
                  <button
                    type="button"
                    onClick={() => setBookingTutor(null)}
                    className="px-4 py-2.5 rounded-xl border border-[#ded6ca] text-muted font-bold"
                  >
                    Hủy
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
        </ModalPortal>
      )}

      {/* 3. Đăng yêu cầu tìm gia sư Modal (Learner Mode) */}
      {showPostClassModal && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] bg-[#1d2943]/60 backdrop-blur-sm grid place-items-center p-4">
            <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-[#ded6ca] space-y-4">
            <div className="flex items-center justify-between border-b border-[#ded6ca] pb-3">
              <h2 className="text-lg font-bold text-ink">Đăng yêu cầu tìm gia sư mới</h2>
              <button
                type="button"
                onClick={() => setShowPostClassModal(false)}
                className="text-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {postClassSuccess ? (
              <div className="text-center py-6 space-y-3">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                <h3 className="text-lg font-bold text-ink">Đã đăng yêu cầu thành công!</h3>
                <p className="text-xs text-muted max-w-sm mx-auto">
                  Lớp học của bạn đã được thêm vào bảng tin. Các gia sư phù hợp sẽ ứng tuyển sớm nhất.
                </p>
              </div>
            ) : (
              <form onSubmit={handleCreateClass} className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-ink mb-1">Môn học</label>
                    <select
                      value={newClassSubject}
                      onChange={(e) => setNewClassSubject(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-[#ded6ca] bg-white font-medium"
                    >
                      <option value="Toán">Toán</option>
                      <option value="Ngữ văn">Ngữ văn</option>
                      <option value="Tiếng Anh">Tiếng Anh</option>
                      <option value="Vật lý">Vật lý</option>
                      <option value="Hóa học">Hóa học</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-ink mb-1">Cấp lớp</label>
                    <select
                      value={newClassGrade}
                      onChange={(e) => setNewClassGrade(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-[#ded6ca] bg-white font-medium"
                    >
                      <option value="Lớp 9">Lớp 9</option>
                      <option value="Lớp 10">Lớp 10</option>
                      <option value="Lớp 12">Lớp 12</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-ink mb-1">Khu vực</label>
                    <select
                      value={newClassDistrict}
                      onChange={(e) => setNewClassDistrict(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-[#ded6ca] bg-white font-medium"
                    >
                      <option value="Quận 1">Quận 1</option>
                      <option value="Quận 5">Quận 5</option>
                      <option value="Bình Thạnh">Bình Thạnh</option>
                      <option value="Thủ Đức">Thủ Đức</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-ink mb-1">Thù lao đề xuất / buổi</label>
                    <input
                      type="number"
                      step={10000}
                      value={newClassRate}
                      onChange={(e) => setNewClassRate(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-[#ded6ca] bg-white font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-ink mb-1">
                    Mô tả yêu cầu và lịch học mong muốn
                  </label>
                  <textarea
                    rows={3}
                    value={newClassBio}
                    onChange={(e) => setNewClassBio(e.target.value)}
                    placeholder="Ví dụ: Cần gia sư hỗ trợ học kỳ 2, tuần 2 buổi vào tối thứ 3 và thứ 5..."
                    className="w-full p-2.5 rounded-lg border border-[#ded6ca] bg-white font-medium"
                    required
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-[#214aa5] text-white font-bold text-xs hover:bg-[#16387d] transition-colors"
                  >
                    Đăng lớp lên bảng tin
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPostClassModal(false)}
                    className="px-4 py-2.5 rounded-xl border border-[#ded6ca] text-muted font-bold"
                  >
                    Hủy
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
        </ModalPortal>
      )}

      {/* 4. Ứng tuyển nhận lớp Modal (Tutor Mode) */}
      {applyingClass && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] bg-[#1d2943]/60 backdrop-blur-sm grid place-items-center p-4">
            <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-[#ded6ca] space-y-4">
            <div className="flex items-center justify-between border-b border-[#ded6ca] pb-3">
              <h2 className="text-lg font-bold text-ink">Xác nhận ứng tuyển nhận lớp</h2>
              <button
                type="button"
                onClick={() => {
                  setApplyingClass(null);
                  setApplySuccess(false);
                }}
                className="text-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {applySuccess ? (
              <div className="text-center py-6 space-y-3">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                <h3 className="text-lg font-bold text-ink">Ứng tuyển thành công!</h3>
                <p className="text-xs text-muted max-w-sm mx-auto">
                  Hồ sơ gia sư của bạn đã được chuyển tới phụ huynh/học viên của lớp{" "}
                  <strong>{applyingClass.name}</strong>.
                </p>
              </div>
            ) : (
              <div className="space-y-4 text-xs">
                <div className="p-3 bg-[#fbf4e8] rounded-xl space-y-1.5 border border-[#d5bf87]/50">
                  <h4 className="font-bold text-ink text-sm">{applyingClass.name}</h4>
                  <p className="text-muted">{applyingClass.district} · {applyingClass.weekly} buổi/tuần</p>
                  <p className="text-xs text-ink font-semibold">
                    Thù lao: <span className="text-[#214aa5] font-bold">{formatMoney(applyingClass.rate)}</span> / buổi
                  </p>
                </div>

                <div>
                  <label className="block font-bold text-ink mb-1">
                    Lời nhắn gửi phụ huynh / học viên (tùy chọn)
                  </label>
                  <textarea
                    rows={3}
                    placeholder="Giới thiệu kinh nghiệm dạy môn này và điểm mạnh của bạn..."
                    className="w-full p-2.5 rounded-lg border border-[#ded6ca] bg-white font-medium"
                    defaultValue="Chào phụ huynh, em là sinh viên ĐHQG chuyên ngành liên quan, đã có kinh nghiệm kèm học sinh thi đậu vào lớp chọn."
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => handleApplyClass(applyingClass)}
                    className="flex-1 py-2.5 rounded-xl bg-[#214aa5] text-white font-bold text-xs hover:bg-[#16387d] transition-colors"
                  >
                    Gửi hồ sơ ứng tuyển
                  </button>
                  <button
                    type="button"
                    onClick={() => setApplyingClass(null)}
                    className="px-4 py-2.5 rounded-xl border border-[#ded6ca] text-muted font-bold"
                  >
                    Đóng
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
        </ModalPortal>
      )}

      {/* 5. Lịch dạy & Điểm danh Modal (Tutor Mode Shortcut) */}
      {showScheduleModal && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] bg-[#1d2943]/60 backdrop-blur-sm grid place-items-center p-4">
            <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-[#ded6ca] space-y-4">
            <div className="flex items-center justify-between border-b border-[#ded6ca] pb-3">
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-[#214aa5]" />
                <h2 className="text-lg font-bold text-ink">Lịch giảng dạy tuần này</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="text-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-[#fbf4e8] rounded-xl border border-[#d5bf87] flex items-center justify-between">
                <div>
                  <strong className="block text-ink text-sm">Toán 9 · Nguyễn Minh Tú</strong>
                  <span className="text-muted">Tối thứ Ba · 18:30 - 20:30 (Quận 5)</span>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800">
                  Đã hoàn thành
                </span>
              </div>

              <div className="p-3 bg-white rounded-xl border border-[#ded6ca] flex items-center justify-between">
                <div>
                  <strong className="block text-ink text-sm">Vật lý 12 · Lê Hoàng Nam</strong>
                  <span className="text-muted">Tối thứ Năm · 19:00 - 21:00 (Thủ Đức)</span>
                </div>
                <button
                  type="button"
                  onClick={() => alert("Đã điểm danh buổi dạy thành công!")}
                  className="px-3 py-1 rounded-lg bg-[#214aa5] text-white font-bold text-[11px] hover:bg-[#16387d]"
                >
                  Điểm danh ngay
                </button>
              </div>

              <div className="p-3 bg-white rounded-xl border border-[#ded6ca] flex items-center justify-between">
                <div>
                  <strong className="block text-ink text-sm">Toán 9 · Nguyễn Minh Tú</strong>
                  <span className="text-muted">Sáng Chủ Nhật · 08:30 - 10:30 (Quận 5)</span>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#edf0f8] text-muted">
                  Sắp diễn ra
                </span>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowScheduleModal(false)}
                className="w-full py-2.5 rounded-xl border border-[#ded6ca] text-ink font-semibold text-xs hover:bg-[#f3eae0]"
              >
                Đóng lịch dạy
              </button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}

      {/* 6. Modal Đăng ký xét duyệt làm Gia sư (Tutor Onboarding) */}
      {showTutorOnboardModal && (
        <ModalPortal>
          <div className="fixed inset-0 z-[100] bg-[#1d2943]/60 backdrop-blur-sm grid place-items-center p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-lg w-full shadow-2xl border border-[#ded6ca] space-y-5 my-8">
            <div className="flex items-center justify-between border-b border-[#ded6ca] pb-3">
              <div className="flex items-center gap-2">
                <GraduationCap className="w-5 h-5 text-[#214aa5]" />
                <h2 className="text-lg font-bold text-ink">Hồ sơ gia sư & Xác thực thẻ sinh viên</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowTutorOnboardModal(false);
                  setOnboardSubmitted(false);
                }}
                className="text-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {onboardSubmitted ? (
              <div className="space-y-4 py-2">
                <div className="p-4 bg-amber-50 rounded-xl border border-amber-200 text-amber-900 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-sm">
                    <Clock className="w-4 h-4 text-amber-600" />
                    Hồ sơ đang chờ Quản trị viên xét duyệt
                  </div>
                  <p className="text-xs leading-relaxed text-amber-800">
                    Cảm ơn bạn đã nộp hồ sơ gia sư! Ảnh thẻ sinh viên và bảng điểm của bạn đã được chuyển vào hàng đợi đối chiếu. Bạn có thể kiểm tra trạng thái tại đây.
                  </p>
                </div>

                <div className="p-4 bg-[#f8fafc] rounded-xl border border-slate-200 text-xs space-y-2 text-slate-700">
                  <div className="font-bold text-ink text-sm">Thông tin đăng ký:</div>
                  <div>• Trường: <strong className="text-ink">{onboardSchool}</strong></div>
                  <div>• GPA: <strong className="text-ink">{onboardGpa} / 4.0</strong></div>
                  <div>• Môn dạy: <strong className="text-ink">{onboardSubject} ({onboardGrade})</strong></div>
                  <div>• Mức phí mong muốn: <strong className="text-ink">{formatMoney(Number(onboardRate))} / buổi</strong></div>
                  <div>• Thẻ sinh viên: <span className="text-emerald-700 font-bold">✓ Đã đính kèm tệp minh chứng ({studentCardFile || "the_sinh_vien.png"})</span></div>
                </div>

                {/* Demo Shortcut Button: Phê duyệt ngay */}
                <div className="p-4 bg-blue-50 rounded-xl border border-blue-200 space-y-2">
                  <div className="text-xs font-bold text-blue-900 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4 text-[#214aa5]" /> Dành cho Giáo viên & Demo PA3:
                  </div>
                  <p className="text-[11px] text-blue-800 leading-relaxed">
                    Bạn có thể mô phỏng phê duyệt ngay lập tức để chuyển tài khoản sang chế độ Gia sư và trải nghiệm toàn bộ tính năng dạy học.
                  </p>
                  <button
                    type="button"
                    disabled={isApprovingDemo}
                    onClick={async () => {
                      setIsApprovingDemo(true);
                      await approveTutorForDemo();
                      setIsApprovingDemo(false);
                      setShowTutorOnboardModal(false);
                      setOnboardSubmitted(false);
                      setActiveTab("classes");
                    }}
                    className="w-full py-2.5 rounded-xl bg-[#214aa5] text-white font-bold text-xs hover:bg-[#16387d] transition-colors shadow-sm flex items-center justify-center gap-2"
                  >
                    {isApprovingDemo ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> Đang cập nhật quyền...
                      </>
                    ) : (
                      "⚡ Phê duyệt thẻ sinh viên ngay & Chuyển sang Tutor Mode"
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setShowTutorOnboardModal(false);
                    setOnboardSubmitted(false);
                  }}
                  className="w-full py-2 rounded-xl border border-[#ded6ca] text-muted text-xs font-bold hover:bg-slate-50"
                >
                  Đóng cửa sổ
                </button>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setOnboardSubmitted(true);
                  try {
                    if (typeof window !== "undefined") {
                      const existing = JSON.parse(localStorage.getItem("tb_pending_tutor_applications") || "[]");
                      const newApp = {
                        id: `APP-2026-${Date.now().toString().slice(-3)}`,
                        name: onboardName || profile?.display_name || "Gia sư mới",
                        email: profile?.email || "tutor.demo@example.test",
                        phone: profile?.contact_phone || "0903140019",
                        school: onboardSchool,
                        major: "Sư phạm & Khoa học Ứng dụng",
                        gpa: onboardGpa,
                        rate: Number(onboardRate) || 180000,
                        subject: onboardSubject,
                        grade: onboardGrade,
                        district: onboardDistrict,
                        availability: "Tối T2, T4, T6",
                        experience: onboardBio,
                        bio: onboardBio,
                        studentIdNumber: "22" + Math.floor(100000 + Math.random() * 900000),
                        appliedAt: new Date().toLocaleDateString("vi-VN") + " " + new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }),
                        status: "pending",
                        isCurrentUser: true,
                      };
                      localStorage.setItem("tb_pending_tutor_applications", JSON.stringify([newApp, ...existing]));
                    }
                  } catch {}
                }}
                className="space-y-4 text-xs"
              >
                <div className="p-3 bg-[#e5edf8] rounded-xl text-[#214aa5] leading-relaxed">
                  Trở thành gia sư TutorBridge để nhận lớp dạy kèm, hưởng bảo hiểm buổi học 30 ngày và đối soát thù lao minh bạch.
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-ink mb-1">
                      Họ và tên gia sư
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Nguyễn Văn A"
                      defaultValue={profile?.display_name || "Quang Hiển"}
                      onChange={(e) => setOnboardName(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-[#ded6ca] bg-white font-medium"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-ink mb-1">
                      Trường Đại học & Khoa
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="ĐH Sư phạm TP.HCM"
                      value={onboardSchool}
                      onChange={(e) => setOnboardSchool(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-[#ded6ca] bg-white font-medium"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-ink mb-1">
                      Điểm GPA (thang 4)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      max="4"
                      required
                      placeholder="3.85"
                      value={onboardGpa}
                      onChange={(e) => setOnboardGpa(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-[#ded6ca] bg-white font-medium"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-ink mb-1">
                      Học phí đề xuất / buổi (đ)
                    </label>
                    <input
                      type="number"
                      step="10000"
                      min="50000"
                      required
                      placeholder="180000"
                      value={onboardRate}
                      onChange={(e) => setOnboardRate(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-[#ded6ca] bg-white font-medium"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-ink mb-1">
                      Môn dạy chính
                    </label>
                    <select
                      value={onboardSubject}
                      onChange={(e) => setOnboardSubject(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-[#ded6ca] bg-white font-medium"
                    >
                      <option value="Toán">Toán</option>
                      <option value="Tiếng Anh">Tiếng Anh</option>
                      <option value="Ngữ văn">Ngữ văn</option>
                      <option value="Vật lý">Vật lý</option>
                      <option value="Hóa học">Hóa học</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-ink mb-1">
                      Cấp học nhận dạy
                    </label>
                    <select
                      value={onboardGrade}
                      onChange={(e) => setOnboardGrade(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-[#ded6ca] bg-white font-medium"
                    >
                      <option value="Lớp 9">Lớp 9</option>
                      <option value="Lớp 10">Lớp 10</option>
                      <option value="Lớp 12">Lớp 12</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block font-bold text-ink">
                    Ảnh thẻ sinh viên (Mặt trước có mã số SV & Tên trường) <span className="text-red-600">*</span>
                  </label>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    required
                    onChange={(e) => setStudentCardFile(e.target.files?.[0]?.name || "the_sinh_vien.png")}
                    className="w-full p-2 rounded-lg border border-dashed border-[#214aa5] bg-blue-50/50 text-xs text-ink file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-bold file:bg-[#214aa5] file:text-white hover:file:bg-[#16387d]"
                  />
                  <p className="text-[11px] text-muted">Hỗ trợ định dạng JPG, PNG, PDF tối đa 10MB.</p>
                </div>

                <div>
                  <label className="block font-bold text-ink mb-1">
                    Kinh nghiệm & Giới thiệu bản thân
                  </label>
                  <textarea
                    rows={2}
                    value={onboardBio}
                    onChange={(e) => setOnboardBio(e.target.value)}
                    placeholder="Mô tả kinh nghiệm dạy học hoặc thành tích học tập..."
                    className="w-full p-2.5 rounded-lg border border-[#ded6ca] bg-white font-medium"
                  />
                </div>

                <div className="flex gap-2 pt-2">
                  <button
                    type="submit"
                    className="flex-1 py-2.5 rounded-xl bg-[#214aa5] text-white font-bold text-xs hover:bg-[#16387d] transition-colors shadow-sm flex items-center justify-center gap-1.5"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Gửi hồ sơ xét duyệt
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowTutorOnboardModal(false)}
                    className="px-4 py-2.5 rounded-xl border border-[#ded6ca] text-muted font-bold"
                  >
                    Hủy
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
}
