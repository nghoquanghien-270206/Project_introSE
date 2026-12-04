"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { SignInRequired } from "@/components/auth/SignInRequired";
import { useAuth } from "@/context/AuthContext";
import {
  GraduationCap,
  CheckCircle2,
  ShieldCheck,
  Search,
  Star,
  RotateCcw,
  Clock,
  MapPin,
  X,
  Send,
} from "lucide-react";

type TutorGroup = "Sinh viên" | "Giáo viên" | "Người đi làm";

interface TutorItem {
  id: string;
  name: string;
  initials: string;
  tutorGroup: TutorGroup;
  school: string;
  subject: string;
  grade: string;
  district: string;
  score: string;
  reviews: number;
  highlight: string;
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
    tutorGroup: "Sinh viên",
    school: "ĐH Sư phạm TP.HCM",
    subject: "Toán",
    grade: "Lớp 9",
    district: "Quận 5",
    score: "4.9",
    reviews: 24,
    highlight: "GPA 3.8",
    bio: "Củng cố kiến thức nền và luyện từng dạng bài cho kỳ thi vào lớp 10.",
  },
  {
    id: "tutor-2",
    name: "Trần Bảo Ngọc",
    initials: "BN",
    tutorGroup: "Giáo viên",
    school: "Giáo viên THPT · ĐH KHXH&NV",
    subject: "Tiếng Anh",
    grade: "Lớp 12",
    district: "Bình Thạnh",
    score: "5.0",
    reviews: 18,
    highlight: "IELTS 8.0",
    bio: "Luyện đọc hiểu, ngữ pháp và chiến thuật làm bài theo năng lực.",
  },
  {
    id: "tutor-3",
    name: "Lê Đức Huy",
    initials: "ĐH",
    tutorGroup: "Sinh viên",
    school: "ĐH Bách khoa TP.HCM",
    subject: "Vật lý",
    grade: "Lớp 12",
    district: "Thủ Đức",
    score: "4.9",
    reviews: 21,
    highlight: "GPA 3.8",
    bio: "Giải thích hiện tượng bằng ví dụ trực quan trước khi luyện đề.",
  },
  {
    id: "tutor-4",
    name: "Phạm Thu Hà",
    initials: "TH",
    tutorGroup: "Giáo viên",
    school: "Cử nhân Sư phạm Ngữ văn",
    subject: "Ngữ văn",
    grade: "Lớp 9",
    district: "Quận 1",
    score: "4.8",
    reviews: 14,
    highlight: "5 năm KN",
    bio: "Luyện lập dàn ý, viết đoạn nghị luận và đọc hiểu văn bản.",
  },
  {
    id: "tutor-5",
    name: "Võ Nhật Nam",
    initials: "NN",
    tutorGroup: "Người đi làm",
    school: "Kỹ sư Hóa · ĐH KHTN TP.HCM",
    subject: "Hóa học",
    grade: "Lớp 10",
    district: "Quận 5",
    score: "4.8",
    reviews: 12,
    highlight: "Cử nhân Hóa",
    bio: "Nắm bản chất phản ứng hóa học qua sơ đồ và bài tập ứng dụng.",
  },
  {
    id: "tutor-6",
    name: "Đỗ Khánh Linh",
    initials: "KL",
    tutorGroup: "Sinh viên",
    school: "ĐH Bách khoa TP.HCM",
    subject: "Toán",
    grade: "Lớp 12",
    district: "Thủ Đức",
    score: "4.9",
    reviews: 17,
    highlight: "GPA 3.9",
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
    bio: "Ưu tiên gia sư sinh viên hoặc giáo viên có chứng chỉ IELTS và kinh nghiệm ôn thi THPT.",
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

function HomeContent() {
  const router = useRouter();
  const query = useSearchParams();
  const { user, profile, mode, isLoading } = useAuth();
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
  const [tutorGroupFilter, setTutorGroupFilter] = useState<string>("");
  const [budgetFilter, setBudgetFilter] = useState<string>("");

  // Modals state
  const [showAuthModal, setShowAuthModal] = useState<boolean>(false);
  const [authModalAction, setAuthModalAction] = useState<string>("");
  const [authModalDestination, setAuthModalDestination] = useState<string>("/");

  const [showPostClassModal, setShowPostClassModal] = useState<boolean>(false);
  const [postClassSuccess, setPostClassSuccess] = useState<boolean>(false);
  const [newClassSubject, setNewClassSubject] = useState("Toán");
  const [newClassGrade, setNewClassGrade] = useState("Lớp 9");
  const [newClassDistrict, setNewClassDistrict] = useState("Quận 5");
  const [newClassRate, setNewClassRate] = useState("200000");
  const [newClassBio, setNewClassBio] = useState("");

  const [applyingClass, setApplyingClass] = useState<ClassItem | null>(null);
  const [pendingApplyClass, setPendingApplyClass] = useState<ClassItem | null>(null);
  const [applySuccess, setApplySuccess] = useState<boolean>(false);

  useEffect(() => {
    const handleOpenOnboard = () => router.push("/tutor/profile");
    window.addEventListener("open-tutor-onboard", handleOpenOnboard);
    return () => window.removeEventListener("open-tutor-onboard", handleOpenOnboard);
  }, [router]);

  const clearActionParams = useCallback(() => {
    const nextParams = new URLSearchParams(query.toString());
    nextParams.delete("action");
    nextParams.delete("tutorId");
    nextParams.delete("classId");
    const nextQuery = nextParams.toString();
    router.replace(nextQuery ? `/?${nextQuery}` : "/", { scroll: false });
  }, [query, router]);

  useEffect(() => {
    const view = query.get("view");
    if (view === "tutors" || view === "classes") setActiveTab(view);
    else setActiveTab(isTutorMode ? "classes" : "tutors");
  }, [query, isTutorMode]);

  useEffect(() => {
    if (isLoading || !signedIn || !profile) return;
    const action = query.get("action");
    if (!action) return;

    if (action === "post-class") {
      setShowPostClassModal(true);
      clearActionParams();
    } else if (action === "tutor-onboard") {
      router.push("/tutor/profile");
    } else if (action === "apply-class") {
      setActiveTab("classes");
      const classId = query.get("classId");
      const found = classes.find((c) => c.id === classId);
      if (!found) {
        setPendingApplyClass(null);
        clearActionParams();
      } else if (isTutorMode) {
        setPendingApplyClass(null);
        setApplyingClass(found);
        clearActionParams();
      } else {
        setPendingApplyClass(found);
      }
    } else {
      clearActionParams();
    }
  }, [isLoading, signedIn, profile, query, isTutorMode, classes, clearActionParams, router]);

  // Currency formatter (used exclusively for Learner Tuition Requests / Class Board)
  const formatMoney = (val: number) =>
    new Intl.NumberFormat("vi-VN").format(val) + " đ";

  // Filter logic (Tutor search intentionally omits pricing per Vision §5.1.2–§5.1.3)
  const filteredTutors = tutors.filter((t) => {
    if (subjectFilter && t.subject !== subjectFilter) return false;
    if (gradeFilter && t.grade !== gradeFilter) return false;
    if (districtFilter && t.district !== districtFilter) return false;
    if (tutorGroupFilter && t.tutorGroup !== tutorGroupFilter) return false;
    return true;
  });

  const filteredClasses = classes.filter((c) => {
    if (subjectFilter && c.subject !== subjectFilter) return false;
    if (gradeFilter && c.grade !== gradeFilter) return false;
    if (districtFilter && c.district !== districtFilter) return false;
    if (budgetFilter && c.rate > Number(budgetFilter)) return false;
    return true;
  });

  const handleActionClick = (
    actionName: string,
    destination: string = "/",
    callback?: () => void
  ) => {
    if (!signedIn) {
      setAuthModalAction(actionName);
      setAuthModalDestination(destination);
      setShowAuthModal(true);
    } else if (callback) {
      callback();
    }
  };

  const resetFilters = () => {
    setSubjectFilter("");
    setGradeFilter("");
    setDistrictFilter("");
    setTutorGroupFilter("");
    setBudgetFilter("");
  };

  const hasActiveFilters = Boolean(
    subjectFilter ||
      gradeFilter ||
      districtFilter ||
      (activeTab === "tutors" ? tutorGroupFilter : budgetFilter)
  );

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
            Đúng gia sư<br />
            <span className="text-[#214aa5]">Vững từng bước</span>
          </h1>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() =>
                handleActionClick(
                  "đăng yêu cầu học",
                  "/?action=post-class",
                  () => setShowPostClassModal(true)
                )
              }
              className="px-6 py-2.5 rounded-full bg-[#214aa5] text-white font-bold text-sm sm:text-base hover:bg-[#16387d] transition-colors shadow-sm inline-flex items-center gap-2"
            >
              <Send className="w-4 h-4" /> Đăng yêu cầu học
            </button>

            <button
              type="button"
              onClick={() =>
                handleActionClick(
                  "đăng ký làm gia sư",
                  "/tutor/profile",
                  () => router.push("/tutor/profile")
                )
              }
              className="px-6 py-2.5 rounded-full border border-[#d5bf87] bg-white text-ink font-bold text-sm sm:text-base hover:bg-[#f3eae0] transition-colors inline-flex items-center gap-2"
            >
              <GraduationCap className="w-4 h-4 text-[#214aa5]" /> Trở thành gia sư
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

              {activeTab === "tutors" ? (
                <div>
                  <label className="block text-[11px] font-bold text-muted mb-1">
                    Nhóm gia sư
                  </label>
                  <select
                    value={tutorGroupFilter}
                    onChange={(e) => setTutorGroupFilter(e.target.value)}
                    className="w-full text-xs font-semibold px-3 py-2 rounded-xl border border-[#d5bf87] bg-[#fffdf6] text-ink focus:border-[#214aa5] focus:outline-none"
                  >
                    <option value="">Tất cả nhóm</option>
                    <option value="Sinh viên">Học sinh / Sinh viên</option>
                    <option value="Giáo viên">Giáo viên</option>
                    <option value="Người đi làm">Người đi làm / Khác</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-bold text-muted mb-1">
                    Học phí / buổi
                  </label>
                  <select
                    value={budgetFilter}
                    onChange={(e) => setBudgetFilter(e.target.value)}
                    className="w-full text-xs font-semibold px-3 py-2 rounded-xl border border-[#d5bf87] bg-[#fffdf6] text-ink focus:border-[#214aa5] focus:outline-none"
                  >
                    <option value="">Mọi mức học phí</option>
                    <option value="200000">Đến 200.000 đ</option>
                    <option value="230000">Đến 230.000 đ</option>
                    <option value="250000">Đến 250.000 đ</option>
                  </select>
                </div>
              )}

              <div className="col-span-2 lg:col-span-1 flex items-center gap-2">
                <a
                  href="#market"
                  className="w-full min-h-[38px] px-4 py-2 rounded-xl bg-[#214aa5] text-white font-bold text-xs flex items-center justify-center gap-1.5 hover:bg-[#16387d] transition-colors shadow-sm"
                >
                  <Search className="w-3.5 h-3.5" /> Tìm kiếm
                </a>
                {hasActiveFilters && (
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

      {/* 2. Sàn xem trước lớp học & gia sư tiêu biểu (Marketplace Preview) */}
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
            {activeTab !== "tutors" && (
              <p className="text-xs sm:text-sm text-muted mt-1">
                Danh sách các yêu cầu tìm gia sư đang mở, hiển thị học phí theo buổi và lịch học dự kiến trước khi ứng tuyển.
              </p>
            )}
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
          </div>
        </div>

        {/* Active Filter Indicators & Result Summary */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-muted">
            <span className="font-bold text-ink">
              Đang hiển thị {activeTab === "tutors" ? filteredTutors.length : filteredClasses.length} kết quả
            </span>
            {hasActiveFilters && (
              <span className="inline-flex items-center gap-1.5 text-xs text-[#214aa5] bg-[#e5edf8] px-2.5 py-1 rounded-full font-semibold">
                Đang lọc:{" "}
                {[
                  subjectFilter,
                  gradeFilter,
                  districtFilter,
                  activeTab === "tutors" ? tutorGroupFilter : budgetFilter && `Đến ${formatMoney(Number(budgetFilter))}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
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

          {hasActiveFilters && (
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
                {filteredTutors.map((t) => {
                  return (
                    <article
                      key={t.id}
                      className="bg-white rounded-2xl border border-[#ded6ca] border-t-4 border-t-[#214aa5] p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-4"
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

                        {/* Chips / Metadata (no tutor pricing per Vision §5.1.2–§5.1.3) */}
                        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                          <span className="px-2 py-0.5 rounded-md bg-[#edf0f8] font-semibold text-ink">
                            {t.subject} · {t.grade}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#edf0f8] font-semibold text-muted inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 shrink-0" />
                            <span>{t.district}</span>
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-semibold inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 shrink-0" /> {t.tutorGroup} · {t.highlight}
                          </span>
                        </div>

                        {/* Bio */}
                        <p className="text-xs text-muted leading-relaxed line-clamp-2">
                          {t.bio}
                        </p>
                      </div>

                      {/* Footer: Verification Badge & Real Navigation Actions */}
                      <div className="pt-3 border-t border-[#ded6ca] flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                          <ShieldCheck className="w-3.5 h-3.5 shrink-0" /> Đã xác minh CCCD & hồ sơ
                        </span>

                        <Link
                          href="/tutors"
                          className="px-3.5 py-1.5 rounded-lg bg-[#214aa5] text-white font-bold text-xs hover:bg-[#16387d] transition-colors shrink-0"
                        >
                          Xem hồ sơ
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div>
            {pendingApplyClass && !isTutorMode && (
              <div
                role="status"
                className="mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-[#d5bf87] bg-[#fbf4e8] px-4 py-3 text-xs text-ink"
              >
                <p className="leading-relaxed">
                  Bạn đang chọn ứng tuyển lớp <strong>{pendingApplyClass.name}</strong>. Hãy chuyển sang chế độ Gia sư ở thanh điều hướng phía trên để mở biểu mẫu ứng tuyển.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPendingApplyClass(null);
                    clearActionParams();
                  }}
                  className="self-start sm:self-auto shrink-0 px-3 py-1.5 rounded-lg border border-[#d5bf87] bg-white text-ink font-bold text-xs hover:bg-[#f3eae0] transition-colors"
                >
                  Hủy
                </button>
              </div>
            )}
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
                          <span className="text-[11px] text-muted">Học phí: </span>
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
                              handleActionClick(
                                "ứng tuyển nhận lớp",
                                `/?view=classes&action=apply-class&classId=${encodeURIComponent(c.id)}#market`,
                                () => {
                                  setPendingApplyClass(c);
                                }
                              )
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

      {showAuthModal && (
        <SignInRequired
          action={authModalAction.toLocaleLowerCase("vi")}
          next={authModalDestination}
          onClose={() => setShowAuthModal(false)}
        />
      )}

      {/* Đăng yêu cầu tìm gia sư Modal (Learner Mode) */}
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
                      <label className="block font-bold text-ink mb-1">Học phí đề xuất / buổi</label>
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

      {/* Ứng tuyển nhận lớp Modal (Tutor Mode) */}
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
                      Học phí: <span className="text-[#214aa5] font-bold">{formatMoney(applyingClass.rate)}</span> / buổi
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
                      defaultValue="Chào phụ huynh, tôi đã có kinh nghiệm kèm học sinh theo sát chương trình và mục tiêu đề ra."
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
    </div>
  );
}

export default function HomePage() {
  return <Suspense fallback={<p role="status" className="py-12">Đang tải…</p>}><HomeContent /></Suspense>;
}
