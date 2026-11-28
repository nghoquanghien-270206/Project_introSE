"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { TutorModeGuard } from "@/components/auth/TutorModeGuard";
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CircleHelp,
  Clock,
  FileText,
  MapPin,
  Phone,
  ShieldCheck,
  User,
  Wallet,
} from "lucide-react";

type TabView = "overview" | "coverage" | "claim";

const classSummary = {
  id: "LH-0142",
  className: "Toán lớp 9 · Quận 5",
  learnerName: "Trần Thị Mai (Phụ huynh)",
  phone: "0912 345 678",
  address: "123 Nguyễn Văn Cừ, Phường 4, Quận 5, TP.HCM",
  startDate: "16/11/2026",
  coverageEnd: "16/12/2026, 23:59",
  brokerageFee: 700_000,
  deposit: 100_000,
  tuitionPerSession: 250_000,
  commissionRate: 0.35,
};

const formatVND = (val: number) => new Intl.NumberFormat("vi-VN").format(val) + " ₫";

export default function TutorInsurancePage() {
  return (
    <Suspense fallback={null}>
      <PrivateArea action="quản lý giao dịch và bảo hiểm lớp học" next="/tutor/insurance">
        <TutorModeGuard featureLabel="Quản lý giao dịch & bảo hiểm">
          <TutorInsuranceContent />
        </TutorModeGuard>
      </PrivateArea>
    </Suspense>
  );
}

function TutorInsuranceContent() {
  const [activeTab, setActiveTab] = useState<TabView>("overview");

  // Ước tính phí hoàn lại
  const [sessionsTaught, setSessionsTaught] = useState(2);
  const [estimatedRefund, setEstimatedRefund] = useState<number>(525_000);

  // Gửi yêu cầu hỗ trợ
  const [stopDate, setStopDate] = useState("");
  const [claimSessions, setClaimSessions] = useState("2");
  const [claimReason, setClaimReason] = useState("");
  const [claimSubmitted, setClaimSubmitted] = useState(false);

  const handleSessionChange = (sessions: number) => {
    const safeSessions = Math.max(0, Math.min(30, Number.isNaN(sessions) ? 0 : sessions));
    setSessionsTaught(safeSessions);
    const deduction = classSummary.commissionRate * safeSessions * classSummary.tuitionPerSession;
    const raw = Math.max(0, classSummary.brokerageFee - deduction);
    const rounded = Math.round(raw / 1000) * 1000;
    setEstimatedRefund(Math.min(classSummary.brokerageFee, rounded));
  };

  const handleClaimSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setClaimSubmitted(true);
  };

  return (
    <div className="pb-16 pt-8 md:pt-12">
      {/* Thanh điều hướng */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="text-sm font-bold text-accent hover:underline">
          ← Về trang chủ
        </Link>
        <Link
          href="/tutor/schedule-report"
          className="inline-flex items-center gap-2 rounded-xl border border-gold-line bg-warm px-4 py-2 text-sm font-bold text-ink hover:bg-soft"
        >
          <Clock size={16} className="text-accent" /> Thông báo lịch học
        </Link>
      </div>

      {/* Banner tiêu đề */}
      <section className="relative overflow-hidden rounded-3xl border border-gold-line bg-warm p-6 shadow-sm md:p-9">
        <div
          className="absolute -right-12 -top-16 h-52 w-52 rounded-full border border-gold-line opacity-60"
          aria-hidden="true"
        />
        <div className="relative max-w-2xl">
          <span className="inline-flex items-center gap-2 text-sm font-extrabold uppercase tracking-widest text-accent">
            <ShieldCheck size={18} /> Quản lý lớp học
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink md:text-4xl">
            Giao dịch & bảo hiểm lớp học
          </h1>
          <p className="mt-3 leading-7 text-muted">
            Theo dõi phí nhận lớp, khoản cọc giữ lớp và quyền lợi bảo hiểm 30 ngày cho lớp{" "}
            <strong className="text-ink">{classSummary.className}</strong>.
          </p>
        </div>
      </section>

      {/* Tóm tắt các khoản giao dịch */}
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <SummaryCard
          icon={<Wallet size={20} />}
          label="Phí nhận lớp đã xác minh"
          value={formatVND(classSummary.brokerageFee)}
          detail="Phương án trả sau 35% · Đã hoàn tất"
        />
        <SummaryCard
          icon={<CalendarDays size={20} />}
          label="Tiền cọc giữ lớp"
          value={formatVND(classSummary.deposit)}
          detail="Khoản cọc riêng · Hoàn lại sau khi đóng đủ phí"
        />
        <SummaryCard
          icon={<ShieldCheck size={20} />}
          label="Thời hạn bảo hiểm 30 ngày"
          value={classSummary.coverageEnd.split(",")[0]}
          detail="Hiệu lực đến 23:59 · Giờ Việt Nam"
        />
      </div>

      {/* Tabs chuyển đổi */}
      <div className="mt-8 border-b border-line" role="tablist" aria-label="Nội dung giao dịch và bảo hiểm">
        <div className="flex gap-1 overflow-x-auto">
          <TabButton active={activeTab === "overview"} onClick={() => setActiveTab("overview")}>
            Thông tin lớp & Liên hệ
          </TabButton>
          <TabButton active={activeTab === "coverage"} onClick={() => setActiveTab("coverage")}>
            Bảo hiểm lớp học
          </TabButton>
          <TabButton active={activeTab === "claim"} onClick={() => setActiveTab("claim")}>
            Yêu cầu hỗ trợ
          </TabButton>
        </div>
      </div>

      {/* Tab 1: Thông tin lớp & Liên hệ */}
      {activeTab === "overview" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-muted">{classSummary.id}</p>
                <h2 className="mt-1 text-xl font-extrabold text-ink">{classSummary.className}</h2>
              </div>
              <span className="rounded-full bg-[#e9f5ed] px-3 py-1 text-sm font-bold text-success">
                Đang giảng dạy
              </span>
            </div>

            <div className="mt-6 rounded-xl border border-[#bbdecb] bg-[#e9f5ed]/60 p-5">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-success">
                <CheckCircle2 size={18} /> Thông tin liên hệ phụ huynh
              </h3>
              <div className="mt-4 grid gap-4 sm:grid-cols-2 text-sm">
                <div className="flex items-start gap-2.5">
                  <User size={17} className="mt-0.5 shrink-0 text-muted" />
                  <div>
                    <p className="text-xs text-muted">Người liên hệ</p>
                    <p className="font-bold text-ink">{classSummary.learnerName}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5">
                  <Phone size={17} className="mt-0.5 shrink-0 text-success" />
                  <div>
                    <p className="text-xs text-muted">Số điện thoại</p>
                    <p className="font-bold text-ink">{classSummary.phone}</p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 sm:col-span-2">
                  <MapPin size={17} className="mt-0.5 shrink-0 text-accent" />
                  <div>
                    <p className="text-xs text-muted">Địa điểm học</p>
                    <p className="font-bold text-ink">{classSummary.address}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
              <div>
                <p className="text-sm text-muted">Ngày bắt đầu chính thức</p>
                <p className="mt-1 font-bold text-ink">{classSummary.startDate}</p>
              </div>
              <div>
                <p className="text-sm text-muted">Bảo hiểm đến hết</p>
                <p className="mt-1 font-bold text-ink">{classSummary.coverageEnd}</p>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/tutor/schedule-report"
                className="inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-white hover:bg-accent-hover"
              >
                Báo lịch học <ArrowRight size={16} />
              </Link>
              <button
                type="button"
                onClick={() => setActiveTab("coverage")}
                className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-5 py-3 text-sm font-bold text-ink hover:bg-soft"
              >
                Xem quyền lợi bảo hiểm
              </button>
            </div>
          </section>

          <aside className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
            <h2 className="text-lg font-extrabold text-ink">Tiến trình lớp học</h2>
            <ol className="mt-5 space-y-5">
              <Milestone
                title="Mở thông tin liên hệ"
                detail="Đã xác nhận khoản cọc và mở khóa số điện thoại phụ huynh"
                complete
              />
              <Milestone
                title="Xác minh phí nhận lớp"
                detail="Phí nhận lớp đã được đối soát hợp lệ"
                complete
              />
              <Milestone
                title="Bảo hiểm 30 ngày"
                detail="Đang được bảo vệ nếu lớp dừng sớm trong 30 ngày đầu"
              />
            </ol>
          </aside>
        </div>
      )}

      {/* Tab 2: Bảo hiểm lớp học */}
      {activeTab === "coverage" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <ShieldCheck className="text-accent" />
              <h2 className="text-xl font-extrabold text-ink">Quyền lợi bảo hiểm 30 ngày</h2>
            </div>
            <p className="mt-4 leading-7 text-muted">
              Khi lớp học buộc phải dừng sớm trong vòng 30 ngày kể từ ngày bắt đầu chính thức, bạn có thể gửi yêu cầu
              để được hoàn lại một phần phí nhận lớp tương ứng với những buổi chưa giảng dạy.
            </p>

            {/* Công cụ ước tính mức hoàn phí cho người dùng */}
            <div className="mt-6 rounded-2xl border border-gold-line bg-[#fffaf0] p-5">
              <h3 className="font-extrabold text-ink">Ước tính số tiền được hoàn</h3>
              <p className="mt-1 text-sm text-muted">
                Nhập số buổi bạn đã dạy thực tế trước khi lớp ngừng để tham khảo mức phí hoàn lại.
              </p>

              <div className="mt-4 grid gap-4 sm:grid-cols-2 items-center">
                <label className="block text-sm font-bold text-ink">
                  Số buổi đã dạy thực tế
                  <input
                    type="number"
                    min={0}
                    max={30}
                    value={sessionsTaught}
                    onChange={(e) => handleSessionChange(Number(e.target.value))}
                    className="mt-2 block w-full rounded-xl border border-line bg-white px-4 py-2.5 text-base font-bold text-ink"
                  />
                </label>

                <div className="rounded-xl border border-line bg-white p-4">
                  <p className="text-xs font-bold uppercase tracking-wide text-muted">Mức hoàn dự kiến</p>
                  <p className="mt-1 text-2xl font-extrabold text-success">{formatVND(estimatedRefund)}</p>
                  <p className="mt-1 text-xs text-muted">Số tiền chính thức sẽ được xác nhận sau khi kiểm tra</p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveTab("claim")}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 text-sm font-bold text-white hover:bg-accent-hover"
            >
              Gửi yêu cầu hỗ trợ hoàn phí <ArrowRight size={17} />
            </button>
          </section>

          <aside className="rounded-2xl border border-gold-line bg-[#fffaf0] p-6">
            <div className="flex items-center gap-2 font-extrabold text-ink">
              <CircleHelp size={20} className="text-warning" /> Lưu ý quan trọng
            </div>
            <ul className="mt-4 list-disc space-y-3 pl-5 text-sm leading-6 text-muted">
              <li>
                Thời hạn bảo hiểm tính đến <strong className="text-ink">23:59 ngày thứ 30</strong> kể từ ngày bắt đầu chính thức.
              </li>
              <li>Cần cung cấp ngày dừng lớp, số buổi thực tế đã dạy và lý do cụ thể.</li>
              <li>Tiền cọc giữ lớp được theo dõi và hoàn trả riêng, không gộp chung vào phí bảo hiểm.</li>
              <li>Đội ngũ hỗ trợ sẽ kiểm tra thông tin với hai bên trước khi tiến hành hoàn tiền.</li>
            </ul>
          </aside>
        </div>
      )}

      {/* Tab 3: Yêu cầu hỗ trợ */}
      {activeTab === "claim" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
            <div className="flex items-center gap-3">
              <FileText className="text-accent" />
              <h2 className="text-xl font-extrabold text-ink">Gửi yêu cầu hỗ trợ bảo hiểm</h2>
            </div>

            {claimSubmitted ? (
              <div className="mt-6 rounded-xl border border-[#bbdecb] bg-[#e9f5ed] p-5 text-sm leading-7">
                <h3 className="flex items-center gap-2 text-base font-extrabold text-success">
                  <CheckCircle2 size={20} /> Đã tiếp nhận yêu cầu hỗ trợ!
                </h3>
                <p className="mt-2 text-ink">
                  Yêu cầu của bạn đã được ghi nhận. Bộ phận hỗ trợ TutorBridge sẽ xem xét thông tin và phản hồi qua
                  email trong vòng 48 giờ làm việc.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setClaimSubmitted(false);
                    setClaimReason("");
                    setStopDate("");
                  }}
                  className="mt-4 rounded-xl bg-accent px-4 py-2 text-xs font-bold text-white hover:bg-accent-hover"
                >
                  Tạo yêu cầu khác
                </button>
              </div>
            ) : (
              <form onSubmit={handleClaimSubmit} className="mt-5 space-y-5">
                <p className="text-sm text-muted">
                  Vui lòng điền trung thực thông tin lớp dừng sớm để TutorBridge hỗ trợ kiểm tra và hoàn phí nhanh chóng.
                </p>

                <label className="block text-sm font-bold text-ink">
                  Ngày lớp ngừng học <span className="text-red-500">*</span>
                  <input
                    type="date"
                    required
                    value={stopDate}
                    onChange={(e) => setStopDate(e.target.value)}
                    className="mt-2 block w-full rounded-xl border border-line bg-white px-4 py-3 text-ink"
                  />
                </label>

                <label className="block text-sm font-bold text-ink">
                  Số buổi thực tế đã dạy <span className="text-red-500">*</span>
                  <input
                    type="number"
                    min={0}
                    max={30}
                    required
                    value={claimSessions}
                    onChange={(e) => setClaimSessions(e.target.value)}
                    className="mt-2 block w-full rounded-xl border border-line bg-white px-4 py-3 text-ink"
                  />
                </label>

                <label className="block text-sm font-bold text-ink">
                  Lý do lớp ngừng học <span className="text-red-500">*</span>
                  <textarea
                    required
                    minLength={10}
                    rows={4}
                    value={claimReason}
                    onChange={(e) => setClaimReason(e.target.value)}
                    placeholder="Mô tả ngắn gọn tình huống (ví dụ: phụ huynh báo chuyển chỗ ở, học viên thay đổi lịch học...)"
                    className="mt-2 block w-full resize-y rounded-xl border border-line bg-white px-4 py-3 text-ink"
                  />
                </label>

                <button
                  type="submit"
                  className="rounded-xl bg-accent px-6 py-3 text-sm font-bold text-white hover:bg-accent-hover"
                >
                  Gửi yêu cầu hỗ trợ
                </button>
              </form>
            )}
          </section>

          <aside className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
            <h2 className="text-lg font-extrabold text-ink">Quy trình xử lý</h2>
            <ol className="mt-5 space-y-5">
              <Milestone title="1. Tiếp nhận yêu cầu" detail="Hệ thống ghi nhận thông tin và lý do lớp dừng" />
              <Milestone title="2. Xác minh thông tin" detail="Đội ngũ hỗ trợ đối chiếu số buổi và lý do với hai bên" />
              <Milestone title="3. Hoàn phí" detail="Thông báo kết quả và chuyển khoản hoàn phí qua tài khoản đã đăng ký" />
            </ol>
          </aside>
        </div>
      )}
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  detail,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm">
      <div className="flex items-center gap-2 text-accent">
        {icon}
        <span className="text-sm font-bold text-muted">{label}</span>
      </div>
      <p className="mt-4 text-2xl font-extrabold text-ink">{value}</p>
      <p className="mt-1 text-sm text-muted">{detail}</p>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-bold transition-colors ${
        active ? "border-accent text-accent" : "border-transparent text-muted hover:text-ink"
      }`}
    >
      {children}
    </button>
  );
}

function Milestone({
  title,
  detail,
  complete = false,
}: {
  title: string;
  detail: string;
  complete?: boolean;
}) {
  return (
    <li className="flex gap-3">
      {complete ? (
        <CheckCircle2 size={22} className="shrink-0 text-success" />
      ) : (
        <span className="mt-1 h-4 w-4 shrink-0 rounded-full border-2 border-line" />
      )}
      <div>
        <p className="font-bold text-ink">{title}</p>
        <p className="mt-1 text-sm leading-5 text-muted">{detail}</p>
      </div>
    </li>
  );
}
