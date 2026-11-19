"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  ShieldCheck,
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  CreditCard,
  Users,
  Search,
  Filter,
  Eye,
  RefreshCw,
  ExternalLink,
  ChevronRight,
  Check,
  X,
  Award,
  GraduationCap,
  Building,
  Phone,
  Mail,
  Calendar,
  AlertCircle,
  ArrowLeft,
  QrCode,
  ShieldAlert,
  Info,
  ArrowRight,
  UserCheck,
  DollarSign,
} from "lucide-react";

// Data Types
export interface TutorApplication {
  id: string;
  name: string;
  email: string;
  phone: string;
  school: string;
  major: string;
  gpa: string;
  rate: number;
  subject: string;
  grade: string;
  district: string;
  availability: string;
  experience: string;
  bio: string;
  studentIdNumber: string;
  studentCardUrl?: string;
  transcriptUrl?: string;
  appliedAt: string;
  status: "pending" | "approved" | "rejected";
  feedback?: string;
  isCurrentUser?: boolean;
}

export interface CommissionTransaction {
  id: string;
  className: string;
  tutorName: string;
  parentName: string;
  plan: "prepaid_30" | "postpaid_35";
  planPercent: number; // 0.30 or 0.35
  monthlyTuition: number;
  commissionFee: number;
  ratePerSession: number;
  weeklySessions: number;
  status: "completed" | "pending_audit" | "refunded";
  bankReference: string;
  qrPayload: string;
  createdAt: string;
  paidAt?: string;
}

export interface DisputeTicket {
  id: string;
  topic: string;
  className: string;
  tutorName: string;
  parentName: string;
  planPercent: number; // 0.30 or 0.35
  paidFee: number;
  ratePerSession: number;
  elapsedDays: number;
  sessionsTaught: number;
  reason: string;
  evidenceName: string;
  status: "pending" | "approved" | "rejected";
  calculatedRefund: number;
  refundedAmount?: number;
  adminReply?: string;
  createdAt: string;
}

// Initial Seed Data
const DEFAULT_APPLICATIONS: TutorApplication[] = [
  {
    id: "APP-2026-001",
    name: "Nguyễn Hồ Quang Hiển",
    email: "hien.nguyen@example.test",
    phone: "0903140019",
    school: "ĐH Khoa học Tự nhiên - ĐHQG TP.HCM",
    major: "Khoa học Máy tính & Toán ứng dụng",
    gpa: "3.82",
    rate: 220000,
    subject: "Toán",
    grade: "Lớp 10",
    district: "Quận 5, TP.HCM",
    availability: "Tối T3, T5, T7",
    experience: "2 năm kèm học sinh cấp 3, giải Nhì Toán cấp tỉnh 2022.",
    bio: "Sinh viên năm 3 chuyên ngành Khoa học Máy tính. Phong cách dạy kiên nhẫn, đi sâu vào bản chất tư duy toán học và mẹo bấm máy tính.",
    studentIdNumber: "22120091",
    appliedAt: "16/11/2026 14:20",
    status: "pending",
    isCurrentUser: true,
  },
  {
    id: "APP-2026-002",
    name: "Lê Thị Thảo Trang",
    email: "trang.le@example.test",
    phone: "0912445566",
    school: "ĐH Sư phạm TP.HCM",
    major: "Sư phạm Toán học",
    gpa: "3.91",
    rate: 180000,
    subject: "Toán",
    grade: "Lớp 9",
    district: "Quận 3, TP.HCM",
    availability: "Chiều T2, T4, T6",
    experience: "3 năm gia sư luyện thi vào lớp 10 chuyên và công lập TP.HCM.",
    bio: "Tận tâm, có phương pháp dạy dễ hiểu, chuẩn bị giáo án từng buổi và thường xuyên cập nhật kết quả với phụ huynh.",
    studentIdNumber: "21114052",
    appliedAt: "16/11/2026 10:15",
    status: "pending",
  },
  {
    id: "APP-2026-003",
    name: "Trần Minh Khang",
    email: "khang.tran@example.test",
    phone: "0938555777",
    school: "ĐH Bách Khoa TP.HCM",
    major: "Kỹ thuật Máy tính",
    gpa: "3.68",
    rate: 250000,
    subject: "Tin học",
    grade: "Lớp 11",
    district: "Quận 10, TP.HCM",
    availability: "Sáng T7 & CN",
    experience: "1 năm kèm lập trình Python và bồi dưỡng thi Tin học trẻ.",
    bio: "Hướng dẫn thực chiến, giải bài tập trực tiếp trên máy tính và xây dựng tư duy giải thuật.",
    studentIdNumber: "2013894",
    appliedAt: "15/11/2026 18:30",
    status: "approved",
  },
  {
    id: "APP-2026-004",
    name: "Phạm Quỳnh Anh",
    email: "quynhanh.pham@example.test",
    phone: "0977889900",
    school: "ĐH Ngoại thương CS2",
    major: "Kinh tế Đối ngoại",
    gpa: "3.85",
    rate: 240000,
    subject: "Tiếng Anh",
    grade: "Lớp 12",
    district: "Quận Bình Thạnh, TP.HCM",
    availability: "Tối T2, T4, CN",
    experience: "IELTS 7.5 (Reading 8.5, Listening 8.0). 2 năm dạy kèm tiếng Anh THPT.",
    bio: "Tập trung củng cố ngữ pháp trọng tâm, giải đề thi đại học các năm và rèn kỹ năng từ vựng nhanh.",
    studentIdNumber: "22115019",
    appliedAt: "14/11/2026 09:40",
    status: "approved",
  },
];

const DEFAULT_TRANSACTIONS: CommissionTransaction[] = [
  {
    id: "VQR-202611-0091",
    className: "Lớp Toán 10 Nâng cao (Quận 5)",
    tutorName: "Nguyễn Hồ Quang Hiển",
    parentName: "Cô Hoàng Lan",
    plan: "prepaid_30",
    planPercent: 0.30,
    monthlyTuition: 220000 * 8, // 1.760.000đ
    commissionFee: Math.round(220000 * 8 * 0.30), // 528.000đ
    ratePerSession: 220000,
    weeklySessions: 2,
    status: "completed",
    bankReference: "TB987410VQR",
    qrPayload: "00020101021238540010A00000072701260006970422011210283746500208QRIBFTTA530370454065280005802VN62160812TB987410VQR6304C92E",
    createdAt: "16/11/2026 15:10",
    paidAt: "16/11/2026 15:12",
  },
  {
    id: "VQR-202611-0092",
    className: "Lớp Toán 9 Luyện thi Chuyên (Quận 3)",
    tutorName: "Lê Thị Thảo Trang",
    parentName: "Bác Vũ Thanh",
    plan: "postpaid_35",
    planPercent: 0.35,
    monthlyTuition: 180000 * 12, // 2.160.000đ
    commissionFee: Math.round(180000 * 12 * 0.35), // 756.000đ
    ratePerSession: 180000,
    weeklySessions: 3,
    status: "pending_audit",
    bankReference: "TB987411VQR",
    qrPayload: "00020101021238540010A00000072701260006970422011210283746500208QRIBFTTA530370454067560005802VN62160812TB987411VQR63045E1A",
    createdAt: "16/11/2026 11:00",
  },
  {
    id: "VQR-202611-0089",
    className: "Lớp Tin học Lập trình Python (Quận 10)",
    tutorName: "Trần Minh Khang",
    parentName: "Anh Nguyễn Tuấn",
    plan: "prepaid_30",
    planPercent: 0.30,
    monthlyTuition: 250000 * 8, // 2.000.000đ
    commissionFee: Math.round(250000 * 8 * 0.30), // 600.000đ
    ratePerSession: 250000,
    weeklySessions: 2,
    status: "completed",
    bankReference: "TB987408VQR",
    qrPayload: "00020101021238540010A00000072701260006970422011210283746500208QRIBFTTA530370454066000005802VN62160812TB987408VQR630444B8",
    createdAt: "15/11/2026 19:00",
    paidAt: "15/11/2026 19:05",
  },
  {
    id: "VQR-202611-0088",
    className: "Lớp Tiếng Anh 12 Luyện đề (Bình Thạnh)",
    tutorName: "Phạm Quỳnh Anh",
    parentName: "Chị Minh Thư",
    plan: "prepaid_30",
    planPercent: 0.30,
    monthlyTuition: 240000 * 12, // 2.880.000đ
    commissionFee: Math.round(240000 * 12 * 0.30), // 864.000đ
    ratePerSession: 240000,
    weeklySessions: 3,
    status: "completed",
    bankReference: "TB987407VQR",
    qrPayload: "00020101021238540010A00000072701260006970422011210283746500208QRIBFTTA530370454068640005802VN62160812TB987407VQR630438F2",
    createdAt: "14/11/2026 10:20",
    paidAt: "14/11/2026 10:25",
  },
];

const DEFAULT_TICKETS: DisputeTicket[] = [
  {
    id: "BH30-0104",
    topic: "Phụ huynh dời công tác đột xuất, dừng lớp sớm",
    className: "Lớp Toán 10 Nâng cao (Quận 5)",
    tutorName: "Nguyễn Hồ Quang Hiển",
    parentName: "Cô Hoàng Lan",
    planPercent: 0.30,
    paidFee: 528000,
    ratePerSession: 220000,
    elapsedDays: 10,
    sessionsTaught: 2,
    reason: "Gia đình phụ huynh chuyển về Cần Thơ đột xuất sau 2 buổi học. Hai bên thống nhất dừng lớp sớm và yêu cầu bảo hiểm theo quy chế.",
    evidenceName: "tin_nhan_xac_nhan_dung_lop.pdf",
    status: "pending",
    // 528.000 - (30% * 2 * 220.000) = 528.000 - 132.000 = 396.000đ
    calculatedRefund: Math.max(0, 528000 - Math.round(0.30 * 2 * 220000)),
    createdAt: "16/11/2026 16:00",
  },
  {
    id: "BH30-0103",
    topic: "Học sinh đổi ca học chính khóa ở trường",
    className: "Lớp Tiếng Anh 7 Giao tiếp (Quận 7)",
    tutorName: "Nguyễn Văn Tuấn",
    parentName: "Anh Lê Đình Bảo",
    planPercent: 0.30,
    paidFee: 480000,
    ratePerSession: 200000,
    elapsedDays: 14,
    sessionsTaught: 3,
    reason: "Lịch học thêm chiều thứ 3, 5 tại trường của bé bị dời lại nên không khớp được giờ dạy của gia sư. Gia sư xin kích hoạt bảo hiểm 30 ngày.",
    evidenceName: "thoi_khoa_bieu_moi.png",
    status: "pending",
    // 480.000 - (30% * 3 * 200.000) = 480.000 - 180.000 = 300.000đ
    calculatedRefund: Math.max(0, 480000 - Math.round(0.30 * 3 * 200000)),
    createdAt: "15/11/2026 14:15",
  },
  {
    id: "BH30-0098",
    topic: "Học sinh kết thúc kỳ thi học kỳ sau 45 ngày",
    className: "Lớp Hóa 11 Cơ bản (Quận 1)",
    tutorName: "Trần Bảo Nam",
    parentName: "Chị Thúy Kiều",
    planPercent: 0.35,
    paidFee: 700000,
    ratePerSession: 250000,
    elapsedDays: 45,
    sessionsTaught: 8,
    reason: "Lớp học đã hoàn thành kỳ thi và kéo dài qua tháng thứ hai (45 ngày). Phụ huynh muốn hoàn bớt phí vì không học tiếp tháng sau.",
    evidenceName: "don_yeu_cau.pdf",
    status: "rejected",
    calculatedRefund: 0,
    adminReply: "Từ chối: Yêu cầu gửi sau 45 ngày, ngoài thời hạn cam kết bảo hiểm 30 ngày của TutorBridge.",
    createdAt: "12/11/2026 09:00",
  },
];

const formatVND = (amount: number) => {
  return new Intl.NumberFormat("vi-VN").format(amount) + " đ";
};

export default function AdminPage() {
  const router = useRouter();
  const { profile, isAdmin, setAdminForDemo, approveTutorForDemo } = useAuth();

  // 4 Dedicated Task Tabs (European Minimalist approach: 1 tab per task)
  type AdminTab = "overview" | "profiles" | "payments" | "tickets";
  const [activeTab, setActiveTab] = useState<AdminTab>("profiles");

  // State
  const [applications, setApplications] = useState<TutorApplication[]>(DEFAULT_APPLICATIONS);
  const [transactions, setTransactions] = useState<CommissionTransaction[]>(DEFAULT_TRANSACTIONS);
  const [tickets, setTickets] = useState<DisputeTicket[]>(DEFAULT_TICKETS);

  // Selected items for Master-Detail (Split View without endless scrolling)
  const [selectedAppId, setSelectedAppId] = useState<string>("APP-2026-001");
  const [selectedTicketId, setSelectedTicketId] = useState<string>("BH30-0104");

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Feedback input
  const [feedbackText, setFeedbackText] = useState("");
  const [ticketReplyText, setTicketReplyText] = useState("");
  const [selectedTx, setSelectedTx] = useState<CommissionTransaction | null>(null);
  const [showQrModal, setShowQrModal] = useState<boolean>(false);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isActivatingAdmin, setIsActivatingAdmin] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  // Sync with LocalStorage
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const storedApps = localStorage.getItem("tb_pending_tutor_applications");
      if (storedApps) {
        const parsed = JSON.parse(storedApps);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const ids = new Set(parsed.map((p: any) => p.id));
          const merged = [...parsed, ...DEFAULT_APPLICATIONS.filter((d) => !ids.has(d.id))];
          setApplications(merged);
        }
      } else {
        localStorage.setItem("tb_pending_tutor_applications", JSON.stringify(DEFAULT_APPLICATIONS));
      }

      const storedTx = localStorage.getItem("tb_commission_transactions");
      if (storedTx) setTransactions(JSON.parse(storedTx));
      else localStorage.setItem("tb_commission_transactions", JSON.stringify(DEFAULT_TRANSACTIONS));

      const storedTickets = localStorage.getItem("tb_dispute_tickets");
      if (storedTickets) setTickets(JSON.parse(storedTickets));
      else localStorage.setItem("tb_dispute_tickets", JSON.stringify(DEFAULT_TICKETS));
    } catch {}
  }, []);

  const saveApps = (newApps: TutorApplication[]) => {
    setApplications(newApps);
    if (typeof window !== "undefined") {
      localStorage.setItem("tb_pending_tutor_applications", JSON.stringify(newApps));
    }
  };

  const saveTransactions = (newTx: CommissionTransaction[]) => {
    setTransactions(newTx);
    if (typeof window !== "undefined") {
      localStorage.setItem("tb_commission_transactions", JSON.stringify(newTx));
    }
  };

  const saveTickets = (newTickets: DisputeTicket[]) => {
    setTickets(newTickets);
    if (typeof window !== "undefined") {
      localStorage.setItem("tb_dispute_tickets", JSON.stringify(newTickets));
    }
  };

  // Actions
  const handleApproveApp = async (app: TutorApplication) => {
    const updated = applications.map((item) =>
      item.id === app.id
        ? { ...item, status: "approved" as const, feedback: "Hồ sơ và thẻ sinh viên đã được phê duyệt." }
        : item
    );
    saveApps(updated);

    if (app.isCurrentUser || app.email === profile?.email || app.name === profile?.display_name) {
      await approveTutorForDemo();
      showToast(`Đã duyệt hồ sơ ${app.name}! Đã kích hoạt Tutor Mode.`);
    } else {
      showToast(`Đã duyệt hồ sơ gia sư: ${app.name}`);
    }
  };

  const handleRejectApp = (app: TutorApplication) => {
    if (!feedbackText.trim()) {
      alert("Vui lòng nhập lý do cần bổ sung giấy tờ.");
      return;
    }
    const updated = applications.map((item) =>
      item.id === app.id
        ? { ...item, status: "rejected" as const, feedback: feedbackText.trim() }
        : item
    );
    saveApps(updated);
    setFeedbackText("");
    showToast(`Đã gửi yêu cầu bổ sung tới gia sư ${app.name}`);
  };

  const handleConfirmReconciliation = (tx: CommissionTransaction) => {
    const updated = transactions.map((item) =>
      item.id === tx.id
        ? { ...item, status: "completed" as const, paidAt: new Date().toLocaleDateString("vi-VN") }
        : item
    );
    saveTransactions(updated);
    showToast(`Đã xác nhận đối soát khớp lệnh mã ${tx.id}`);
    setShowQrModal(false);
  };

  const handleSettleTicket = (ticket: DisputeTicket, decision: "approved" | "rejected") => {
    const reply = ticketReplyText.trim() || (decision === "approved"
      ? `Đã thẩm định minh chứng hợp lệ. Xác nhận lệnh hoàn ${formatVND(ticket.calculatedRefund)} qua VietQR.`
      : "Từ chối yêu cầu hoàn phí theo quy chế bảo hiểm 30 ngày.");

    const updated = tickets.map((item) =>
      item.id === ticket.id
        ? {
            ...item,
            status: decision,
            refundedAmount: decision === "approved" ? ticket.calculatedRefund : 0,
            adminReply: reply,
          }
        : item
    );
    saveTickets(updated);
    setTicketReplyText("");
    showToast(decision === "approved"
      ? `Đã duyệt hoàn ${formatVND(ticket.calculatedRefund)} cho khiếu nại #${ticket.id}`
      : `Đã từ chối khiếu nại #${ticket.id}`);
  };

  // Metrics
  const pendingAppsCount = useMemo(() => applications.filter((a) => a.status === "pending").length, [applications]);
  const approvedAppsCount = useMemo(() => applications.filter((a) => a.status === "approved").length, [applications]);
  const pendingAuditCount = useMemo(() => transactions.filter((t) => t.status === "pending_audit").length, [transactions]);
  const totalAuditedRevenue = useMemo(
    () => transactions.filter((t) => t.status === "completed").reduce((sum, t) => sum + t.commissionFee, 0),
    [transactions]
  );
  const pendingTicketsCount = useMemo(() => tickets.filter((t) => t.status === "pending").length, [tickets]);

  // Tab 1 Filtered List
  const filteredApplications = useMemo(() => {
    return applications.filter((app) => {
      const matchSearch =
        searchQuery === "" ||
        app.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        app.school.toLowerCase().includes(searchQuery.toLowerCase()) ||
        app.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
        app.studentIdNumber.toLowerCase().includes(searchQuery.toLowerCase());
      const matchStatus = statusFilter === "all" || app.status === statusFilter;
      return matchSearch && matchStatus;
    });
  }, [applications, searchQuery, statusFilter]);

  // Selected Application for Detail view
  const currentSelectedApp = useMemo(() => {
    return applications.find((a) => a.id === selectedAppId) || filteredApplications[0] || applications[0];
  }, [applications, selectedAppId, filteredApplications]);

  // Selected Dispute Ticket for Detail view
  const currentSelectedTicket = useMemo(() => {
    return tickets.find((t) => t.id === selectedTicketId) || tickets[0];
  }, [tickets, selectedTicketId]);

  // Non-Admin Gate: Calm, Minimalist Security Barrier
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#fcfbf9] py-16 px-4 flex items-center justify-center font-sans">
        <div className="max-w-md w-full bg-white border border-[#e5e7eb] rounded-2xl p-8 shadow-xs text-center space-y-6">
          <div className="w-12 h-12 rounded-xl bg-slate-100 text-slate-700 grid place-items-center mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>

          <div className="space-y-1.5">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Quản trị Sàn TutorBridge
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              Trang nội bộ phục vụ xét duyệt hồ sơ, đối soát thù lao và giải quyết khiếu nại.
            </p>
          </div>

          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 text-left text-xs text-slate-600 leading-relaxed">
            Dành cho Giảng viên / Đánh giá dự án IntroSE: Bạn có thể kích hoạt nhanh quyền Admin thử nghiệm để xem toàn bộ giao diện quản trị.
          </div>

          <div className="space-y-3">
            <button
              type="button"
              disabled={isActivatingAdmin}
              onClick={async () => {
                setIsActivatingAdmin(true);
                await setAdminForDemo(true);
                setIsActivatingAdmin(false);
                showToast("Đã kích hoạt quyền Admin!");
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#214aa5] text-white font-medium text-xs hover:bg-[#16387d] transition-colors cursor-pointer"
            >
              {isActivatingAdmin ? "Đang mở quyền…" : "Kích hoạt quyền Admin thử nghiệm"}
            </button>

            <Link
              href="/"
              className="inline-flex items-center text-xs text-slate-500 hover:text-slate-900 gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Về Trang chủ
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#faf9f6] text-slate-800 font-sans pb-16 selection:bg-[#214aa5]/10">
      {/* Toast Notification (Quiet & Understated) */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-white border border-slate-300 text-slate-900 px-4 py-2.5 rounded-xl shadow-md text-xs font-medium flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" />
          <span>{toastMessage}</span>
          <button onClick={() => setToastMessage(null)} className="text-slate-400 hover:text-slate-600 ml-2">
            ✕
          </button>
        </div>
      )}

      {/* Top Header: Clean European Minimalist Bar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="text-slate-900 font-bold text-base tracking-tight hover:opacity-80 transition-opacity"
            >
              TutorBridge <span className="font-normal text-slate-400">/ Quản trị</span>
            </Link>
          </div>

          {/* Admin User Profile */}
          <div className="flex items-center gap-2.5">
            <span className="w-7 h-7 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold grid place-items-center shrink-0">
              {profile?.display_name ? profile.display_name.charAt(0).toUpperCase() : "A"}
            </span>
            <span className="text-slate-800 font-semibold text-xs sm:text-sm whitespace-nowrap">
              {profile?.display_name || "Quản trị viên Hệ thống"}
            </span>
          </div>
        </div>
      </header>

      {/* Navigation Tabs Bar: Dedicated View for Each Workflow */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
          <nav className="flex space-x-1 sm:space-x-2 overflow-x-auto py-2" aria-label="Mục công việc">
            {/* Tab 1: Xét duyệt thẻ SV */}
            <button
              type="button"
              onClick={() => setActiveTab("profiles")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                activeTab === "profiles"
                  ? "bg-[#214aa5] text-white"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Xét duyệt thẻ sinh viên</span>
              {pendingAppsCount > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    activeTab === "profiles" ? "bg-white/20 text-white" : "bg-amber-100 text-amber-900"
                  }`}
                >
                  {pendingAppsCount}
                </span>
              )}
            </button>

            {/* Tab 2: Đối soát VietQR */}
            <button
              type="button"
              onClick={() => setActiveTab("payments")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                activeTab === "payments"
                  ? "bg-[#214aa5] text-white"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Đối soát phí VietQR</span>
              {pendingAuditCount > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    activeTab === "payments" ? "bg-white/20 text-white" : "bg-blue-100 text-blue-900"
                  }`}
                >
                  {pendingAuditCount}
                </span>
              )}
            </button>

            {/* Tab 3: Bảo hiểm 30 ngày */}
            <button
              type="button"
              onClick={() => setActiveTab("tickets")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                activeTab === "tickets"
                  ? "bg-[#214aa5] text-white"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Bảo hiểm & Khiếu nại 30 ngày</span>
              {pendingTicketsCount > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    activeTab === "tickets" ? "bg-white/20 text-white" : "bg-rose-100 text-rose-900"
                  }`}
                >
                  {pendingTicketsCount}
                </span>
              )}
            </button>

            {/* Tab 4: Tổng quan */}
            <button
              type="button"
              onClick={() => setActiveTab("overview")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-2 cursor-pointer whitespace-nowrap ${
                activeTab === "overview"
                  ? "bg-[#214aa5] text-white"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Tổng quan sàn</span>
            </button>
          </nav>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="max-w-[1280px] mx-auto px-4 sm:px-6 pt-6">
        {/* ========================================================================= */}
        {/* TAB 1: XÉT DUYỆT THẺ SINH VIÊN (Master - Detail Workspace)               */}
        {/* ========================================================================= */}
        {activeTab === "profiles" && (
          <div className="space-y-4">
            {/* Header Description & Search Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Hồ sơ gia sư & Thẩm định thẻ sinh viên
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Chọn ứng viên ở danh sách bên trái để kiểm tra thẻ SV và bảng điểm GPA ở khung bên phải.
                </p>
              </div>

              {/* Filters */}
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Tìm tên, trường, MSSV…"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-800 focus:bg-white transition-colors w-48 sm:w-60"
                  />
                </div>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="text-xs py-1.5 px-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium"
                >
                  <option value="all">Tất cả ({applications.length})</option>
                  <option value="pending">Chờ duyệt ({pendingAppsCount})</option>
                  <option value="approved">Đã duyệt ({approvedAppsCount})</option>
                  <option value="rejected">Cần bổ sung</option>
                </select>
              </div>
            </div>

            {/* Clean Master-Detail Split View (No endless scrolling) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left Column: Applicant List (5 cols) */}
              <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-100">
                <div className="px-4 py-2.5 bg-slate-50/60 border-b border-slate-100 flex items-center justify-between text-xs text-slate-500 font-medium">
                  <span>Ứng viên ({filteredApplications.length})</span>
                  <span>Trạng thái</span>
                </div>

                <div className="max-h-[640px] overflow-y-auto divide-y divide-slate-100">
                  {filteredApplications.map((app) => {
                    const isSelected = app.id === currentSelectedApp?.id;
                    return (
                      <button
                        key={app.id}
                        type="button"
                        onClick={() => setSelectedAppId(app.id)}
                        className={`w-full text-left p-3.5 transition-colors flex items-center justify-between gap-3 cursor-pointer ${
                          isSelected
                            ? "bg-slate-50 border-l-4 border-[#214aa5]"
                            : "hover:bg-slate-50/50"
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900 text-xs truncate">
                              {app.name}
                            </span>
                            {app.isCurrentUser && (
                              <span className="text-[10px] bg-amber-50 text-amber-800 px-1.5 py-0.2 rounded font-medium">
                                Bạn
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {app.school} · GPA {app.gpa}
                          </p>
                          <span className="text-[10px] text-slate-400 block mt-1">
                            {app.subject} ({app.grade}) · {formatVND(app.rate)}/buổi
                          </span>
                        </div>

                        <div className="text-right shrink-0">
                          {app.status === "pending" && (
                            <span className="inline-block text-[11px] text-amber-700 font-medium">
                              ● Chờ duyệt
                            </span>
                          )}
                          {app.status === "approved" && (
                            <span className="inline-block text-[11px] text-emerald-700 font-medium">
                              ● Đã duyệt
                            </span>
                          )}
                          {app.status === "rejected" && (
                            <span className="inline-block text-[11px] text-slate-500 font-medium">
                              ● Cần bổ sung
                            </span>
                          )}
                          <span className="text-[10px] text-slate-400 block mt-1 font-mono">
                            {app.studentIdNumber}
                          </span>
                        </div>
                      </button>
                    );
                  })}

                  {filteredApplications.length === 0 && (
                    <div className="p-8 text-center text-xs text-slate-400">
                      Không tìm thấy hồ sơ nào khớp với bộ lọc.
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Detailed Document Inspector (7 cols) */}
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
                {currentSelectedApp ? (
                  <>
                    {/* Header Details */}
                    <div className="flex items-start justify-between border-b border-slate-100 pb-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900">
                            {currentSelectedApp.name}
                          </h3>
                          <span className="text-xs text-slate-400 font-mono">
                            #{currentSelectedApp.id}
                          </span>
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {currentSelectedApp.school} · Chuyên ngành: {currentSelectedApp.major}
                        </p>
                      </div>

                      <div className="text-right">
                        <span
                          className={`inline-block px-2.5 py-1 rounded-full text-xs font-medium ${
                            currentSelectedApp.status === "pending"
                              ? "bg-amber-50 text-amber-800"
                              : currentSelectedApp.status === "approved"
                              ? "bg-emerald-50 text-emerald-800"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {currentSelectedApp.status === "pending" && "Đang chờ thẩm định"}
                          {currentSelectedApp.status === "approved" && "Đã cấp chứng nhận gia sư"}
                          {currentSelectedApp.status === "rejected" && "Đã yêu cầu bổ sung giấy tờ"}
                        </span>
                        <span className="block text-[10px] text-slate-400 mt-1">
                          Nộp lúc {currentSelectedApp.appliedAt}
                        </span>
                      </div>
                    </div>

                    {/* Quick Specs Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 bg-slate-50/70 rounded-lg text-xs">
                      <div>
                        <span className="text-[11px] text-slate-400 block">Mã số SV</span>
                        <strong className="text-slate-900 font-mono">{currentSelectedApp.studentIdNumber}</strong>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 block">GPA (Thang 4)</span>
                        <strong className="text-emerald-700 font-bold">{currentSelectedApp.gpa} / 4.0</strong>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 block">Môn & Cấp</span>
                        <strong className="text-slate-900">{currentSelectedApp.subject} ({currentSelectedApp.grade})</strong>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 block">Mức thù lao</span>
                        <strong className="text-[#214aa5] font-semibold">{formatVND(currentSelectedApp.rate)}/b</strong>
                      </div>
                    </div>

                    {/* Document Preview: Student ID Card */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-slate-800">Thẻ sinh viên số hóa</span>
                        <span className="text-[11px] text-emerald-700 font-medium">✓ Dữ liệu eKYC hợp lệ</span>
                      </div>

                      {/* Clean Minimalist Student Card Preview */}
                      <div className="border border-slate-200 rounded-xl p-4 bg-gradient-to-r from-slate-900 to-slate-800 text-white shadow-xs">
                        <div className="flex items-center justify-between border-b border-white/10 pb-2.5 mb-3 text-xs">
                          <span className="font-bold tracking-tight text-white/90">
                            {currentSelectedApp.school}
                          </span>
                          <span className="text-[10px] uppercase tracking-wider text-amber-300 font-mono">
                            Thẻ Sinh Viên
                          </span>
                        </div>

                        <div className="flex items-center gap-3.5">
                          <div className="w-14 h-18 bg-slate-700 rounded-lg grid place-items-center font-bold text-lg text-white/80 shrink-0 border border-white/20">
                            {currentSelectedApp.name.split(" ").slice(-1)[0]?.charAt(0) || "SV"}
                          </div>
                          <div className="space-y-1 text-xs">
                            <div className="font-bold uppercase tracking-wide text-white">
                              {currentSelectedApp.name}
                            </div>
                            <div className="font-mono text-xs text-amber-300">
                              MSSV: {currentSelectedApp.studentIdNumber}
                            </div>
                            <div className="text-[11px] text-slate-300">
                              {currentSelectedApp.major}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Bio & Experience */}
                    <div className="space-y-1 text-xs">
                      <span className="font-semibold text-slate-800">Kinh nghiệm giảng dạy:</span>
                      <p className="text-slate-600 leading-relaxed bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                        {currentSelectedApp.experience || currentSelectedApp.bio}
                      </p>
                    </div>

                    {/* Admin Feedback Box if any */}
                    {currentSelectedApp.feedback && (
                      <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-lg text-xs text-amber-900">
                        <span className="font-semibold block">Ghi chú phản hồi đã gửi:</span>
                        <span>{currentSelectedApp.feedback}</span>
                      </div>
                    )}

                    {/* Action Decision Form */}
                    <div className="pt-3 border-t border-slate-100 space-y-3">
                      {currentSelectedApp.status === "pending" ? (
                        <div className="space-y-3">
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              placeholder="Nhập lý do nếu cần bổ sung giấy tờ…"
                              value={feedbackText}
                              onChange={(e) => setFeedbackText(e.target.value)}
                              className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white text-slate-800"
                            />
                            <button
                              type="button"
                              onClick={() => handleRejectApp(currentSelectedApp)}
                              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs text-slate-700 font-medium transition-colors cursor-pointer"
                            >
                              Yêu cầu bổ sung
                            </button>
                            <button
                              type="button"
                              onClick={() => handleApproveApp(currentSelectedApp)}
                              className="px-4 py-1.5 rounded-lg bg-[#214aa5] hover:bg-[#16387d] text-white text-xs font-medium transition-colors cursor-pointer shadow-xs flex items-center gap-1.5"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>Phê duyệt ngay</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span>Hồ sơ đã được xử lý.</span>
                          {currentSelectedApp.status === "rejected" && (
                            <button
                              type="button"
                              onClick={() => handleApproveApp(currentSelectedApp)}
                              className="text-[#214aa5] font-medium hover:underline"
                            >
                              Xem xét lại & Phê duyệt
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="p-12 text-center text-xs text-slate-400">
                    Chọn một ứng viên từ danh sách bên trái để kiểm tra chi tiết.
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 2: ĐỐI SOÁT PHÍ KẾT NỐI VIETQR                                        */}
        {/* ========================================================================= */}
        {activeTab === "payments" && (
          <div className="space-y-4">
            {/* Header & Metric Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Đối soát phí kết nối VietQR (NAPAS 247)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Theo dõi các khoản phí kết nối theo 2 phương án: 30% trả trước và 35% sau buổi học thử đầu tiên.
                </p>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <div className="text-right">
                  <span className="text-slate-400 block text-[11px]">Đã đối soát thành công</span>
                  <strong className="text-emerald-700 font-bold text-sm">
                    {formatVND(totalAuditedRevenue)}
                  </strong>
                </div>
                <div className="w-px h-6 bg-slate-200" />
                <div className="text-right">
                  <span className="text-slate-400 block text-[11px]">Chờ khớp lệnh</span>
                  <strong className="text-amber-700 font-bold text-sm">
                    {pendingAuditCount} giao dịch
                  </strong>
                </div>
              </div>
            </div>

            {/* Clean Financial Ledger Table */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50/70 border-b border-slate-200 text-slate-500 font-medium">
                      <th className="py-3 px-4">Mã giao dịch</th>
                      <th className="py-3 px-4">Lớp học & Đối tác</th>
                      <th className="py-3 px-4">Phương án phí</th>
                      <th className="py-3 px-4">Học phí tháng</th>
                      <th className="py-3 px-4">Phí kết nối sàn</th>
                      <th className="py-3 px-4">Trạng thái</th>
                      <th className="py-3 px-4 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transactions.map((tx) => (
                      <tr key={tx.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="py-3 px-4 font-mono text-slate-900 font-medium">
                          {tx.id}
                          <span className="block text-[10px] text-slate-400">{tx.createdAt}</span>
                        </td>
                        <td className="py-3 px-4">
                          <strong className="text-slate-900 block font-semibold">{tx.className}</strong>
                          <span className="text-slate-500 text-[11px]">
                            Gia sư: {tx.tutorName} · PH: {tx.parentName}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-block text-[11px] font-medium text-slate-700">
                            {tx.plan === "prepaid_30" ? "30% Trả trước" : "35% Trả sau"}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-700">
                          {formatVND(tx.monthlyTuition)}
                        </td>
                        <td className="py-3 px-4 font-bold text-[#214aa5]">
                          {formatVND(tx.commissionFee)}
                        </td>
                        <td className="py-3 px-4">
                          {tx.status === "completed" ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 text-xs font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Đã khớp lệnh
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-700 text-xs font-medium">
                              <Clock className="w-3.5 h-3.5" /> Chờ đối soát
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedTx(tx);
                                setShowQrModal(true);
                              }}
                              className="px-2 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-[11px] text-slate-700 font-medium cursor-pointer"
                            >
                              Xem QR
                            </button>
                            {tx.status === "pending_audit" && (
                              <button
                                type="button"
                                onClick={() => handleConfirmReconciliation(tx)}
                                className="px-2.5 py-1 rounded bg-[#214aa5] hover:bg-[#16387d] text-white text-[11px] font-medium cursor-pointer"
                              >
                                Khớp lệnh
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 3: BẢO HIỂM 30 NGÀY & TRANH CHẤP                                     */}
        {/* ========================================================================= */}
        {activeTab === "tickets" && (
          <div className="space-y-4">
            {/* Header & Formula Explanation */}
            <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  Chính sách bảo hiểm kết nối 30 ngày & Giải quyết tranh chấp
                </h2>
                <span className="text-[11px] text-slate-400 font-mono">
                  Công thức hoàn phí tự động
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed font-mono bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                Số tiền hoàn lại = Phí sàn đã đóng − (Tỷ lệ gói % × Số buổi thực tế đã dạy × Đơn giá/buổi)
              </p>
            </div>

            {/* Dispute Tickets List */}
            <div className="space-y-3">
              {tickets.map((ticket) => (
                <div
                  key={ticket.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 space-y-3"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#214aa5]">
                        #{ticket.id}
                      </span>
                      <h3 className="font-bold text-slate-900 text-xs sm:text-sm">
                        {ticket.topic}
                      </h3>
                    </div>

                    <span
                      className={`text-xs font-medium w-fit ${
                        ticket.status === "pending"
                          ? "text-amber-700"
                          : ticket.status === "approved"
                          ? "text-emerald-700"
                          : "text-slate-500"
                      }`}
                    >
                      {ticket.status === "pending" && "● Đang chờ thẩm định"}
                      {ticket.status === "approved" && "● Đã duyệt hoàn phí"}
                      {ticket.status === "rejected" && "● Đã từ chối"}
                    </span>
                  </div>

                  {/* Details Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs bg-slate-50/60 p-3 rounded-lg">
                    <div>
                      <span className="text-slate-400 text-[11px] block">Lớp học</span>
                      <strong className="text-slate-900 font-medium">{ticket.className}</strong>
                      <span className="text-slate-500 text-[11px] block">Gia sư: {ticket.tutorName}</span>
                    </div>

                    <div>
                      <span className="text-slate-400 text-[11px] block">Thời gian học</span>
                      <span className="text-slate-900 font-medium">Dừng sau {ticket.elapsedDays} ngày</span>
                      <span className={`block text-[11px] ${ticket.elapsedDays <= 30 ? "text-emerald-700" : "text-rose-700"}`}>
                        {ticket.elapsedDays <= 30 ? "Trong hạn 30 ngày" : "Quá hạn 30 ngày"}
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-400 text-[11px] block">Đã dạy thực tế</span>
                      <span className="text-slate-900 font-medium">{ticket.sessionsTaught} buổi</span>
                      <span className="text-slate-500 text-[11px] block">
                        Đã đóng: {formatVND(ticket.paidFee)}
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-400 text-[11px] block">Dự kiến hoàn</span>
                      <strong className="text-sm font-bold text-[#214aa5]">
                        {ticket.elapsedDays <= 30 ? formatVND(ticket.calculatedRefund) : "0 đ"}
                      </strong>
                    </div>
                  </div>

                  {/* Reason & Evidence */}
                  <div className="text-xs text-slate-600 leading-relaxed">
                    <span className="font-semibold text-slate-800">Lý do: </span>
                    {ticket.reason}
                  </div>

                  {ticket.adminReply && (
                    <div className="p-2.5 bg-slate-50 rounded-lg text-xs text-slate-700 border border-slate-100">
                      <span className="font-semibold">Phản hồi của Admin: </span>
                      {ticket.adminReply}
                    </div>
                  )}

                  {/* Decision Actions */}
                  {ticket.status === "pending" && (
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => handleSettleTicket(ticket, "rejected")}
                        className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        Từ chối
                      </button>
                      {ticket.elapsedDays <= 30 && (
                        <button
                          type="button"
                          onClick={() => handleSettleTicket(ticket, "approved")}
                          className="px-3.5 py-1.5 rounded-lg bg-[#214aa5] hover:bg-[#16387d] text-white text-xs font-medium cursor-pointer shadow-xs"
                        >
                          Duyệt hoàn {formatVND(ticket.calculatedRefund)} qua VietQR
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* TAB 4: TỔNG QUAN SÀN (Overview Dashboard)                                 */}
        {/* ========================================================================= */}
        {activeTab === "overview" && (
          <div className="space-y-6">
            {/* Header */}
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Tổng quan vận hành sàn TutorBridge
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Báo cáo tổng hợp số liệu thời gian thực của nhóm phụ trách PA3.
              </p>
            </div>

            {/* 4 Quiet Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <span className="text-xs text-slate-400 block">Hồ sơ chờ duyệt</span>
                <span className="text-2xl font-bold text-slate-900 mt-1 block">
                  {pendingAppsCount}
                </span>
                <span className="text-[11px] text-amber-700 mt-1 block">
                  {pendingAppsCount > 0 ? "Cần xét duyệt thẻ SV" : "Không có tồn đọng"}
                </span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <span className="text-xs text-slate-400 block">Doanh thu đối soát VietQR</span>
                <span className="text-2xl font-bold text-[#214aa5] mt-1 block">
                  {formatVND(totalAuditedRevenue)}
                </span>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  {transactions.length} giao dịch ghi nhận
                </span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <span className="text-xs text-slate-400 block">Khiếu nại bảo hiểm</span>
                <span className="text-2xl font-bold text-slate-900 mt-1 block">
                  {pendingTicketsCount}
                </span>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  Cam kết xử lý trong 30 ngày
                </span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <span className="text-xs text-slate-400 block">Gia sư đã xác minh</span>
                <span className="text-2xl font-bold text-emerald-700 mt-1 block">
                  {approvedAppsCount}
                </span>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  Đã công khai trên sàn
                </span>
              </div>
            </div>

            {/* Quick Links to Work Queues */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Lối tắt đến các tác vụ vận hành
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveTab("profiles")}
                  className="p-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-left transition-colors flex items-center justify-between group cursor-pointer"
                >
                  <div>
                    <strong className="text-slate-900 block font-semibold">Duyệt thẻ sinh viên</strong>
                    <span className="text-slate-500 text-[11px]">{pendingAppsCount} hồ sơ chờ</span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 transition-colors" />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("payments")}
                  className="p-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-left transition-colors flex items-center justify-between group cursor-pointer"
                >
                  <div>
                    <strong className="text-slate-900 block font-semibold">Đối soát VietQR</strong>
                    <span className="text-slate-500 text-[11px]">{pendingAuditCount} giao dịch chờ</span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 transition-colors" />
                </button>

                <button
                  type="button"
                  onClick={() => setActiveTab("tickets")}
                  className="p-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-left transition-colors flex items-center justify-between group cursor-pointer"
                >
                  <div>
                    <strong className="text-slate-900 block font-semibold">Bảo hiểm 30 ngày</strong>
                    <span className="text-slate-500 text-[11px]">{pendingTicketsCount} khiếu nại chờ</span>
                  </div>
                  <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-slate-700 transition-colors" />
                </button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* QR Modal (Quiet Minimalist Box) */}
      {showQrModal && selectedTx && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-1.5">
                <QrCode className="w-4 h-4 text-[#214aa5]" />
                <h3 className="font-bold text-slate-900 text-sm">Mã VietQR NAPAS 247</h3>
              </div>
              <button onClick={() => setShowQrModal(false)} className="text-slate-400 hover:text-slate-600 text-xs">
                ✕
              </button>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl text-center space-y-2">
              <div className="w-36 h-36 bg-white border border-slate-200 rounded-lg mx-auto grid place-items-center">
                <QrCode className="w-20 h-20 text-[#214aa5]" />
              </div>
              <span className="text-xs text-slate-500 block">Số tiền thanh toán</span>
              <strong className="text-xl font-bold text-[#214aa5] block">
                {formatVND(selectedTx.commissionFee)}
              </strong>
              <span className="text-[10px] text-slate-400 font-mono block">
                Mã tham chiếu: {selectedTx.bankReference}
              </span>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs text-slate-600 hover:bg-slate-50"
              >
                Đóng
              </button>
              {selectedTx.status === "pending_audit" && (
                <button
                  type="button"
                  onClick={() => handleConfirmReconciliation(selectedTx)}
                  className="px-3.5 py-1.5 rounded-lg bg-[#214aa5] text-white text-xs font-medium hover:bg-[#16387d]"
                >
                  Xác nhận khớp đối soát
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
