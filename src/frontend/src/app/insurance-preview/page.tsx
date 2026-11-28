"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, CalendarDays, CheckCircle2, CircleHelp, FileText, ShieldCheck, Wallet } from "lucide-react";

type View = "overview" | "coverage" | "claim";

const example = {
  className: "Toán lớp 9 · Quận 5",
  tutor: "Nguyễn Minh Anh",
  classId: "LOP-0142",
  start: "05/12/2026",
  end: "04/01/2027, 23:59",
  brokerageFee: 700_000,
  deposit: 100_000,
};

const money = (value: number) => new Intl.NumberFormat("vi-VN").format(value) + " ₫";

export default function InsurancePreviewPage() {
  const [view, setView] = useState<View>("overview");
  const [reason, setReason] = useState("");
  const [stopDate, setStopDate] = useState("");
  const [sessions, setSessions] = useState("");
  const [showReview, setShowReview] = useState(false);

  return (
    <div className="pb-16 pt-8 md:pt-12">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link href="/" className="text-sm font-bold text-accent hover:underline">← Về trang chủ</Link>
        <span className="rounded-full border border-gold-line bg-warm px-3 py-1 text-xs font-bold text-ink">Giao diện mẫu · Dữ liệu minh họa</span>
      </div>

      <section className="relative overflow-hidden rounded-3xl border border-gold-line bg-warm p-6 shadow-sm md:p-9">
        <div className="absolute -right-12 -top-16 h-52 w-52 rounded-full border border-gold-line opacity-60" aria-hidden="true" />
        <div className="relative max-w-2xl">
          <span className="inline-flex items-center gap-2 text-sm font-extrabold uppercase tracking-widest text-accent"><ShieldCheck size={18} /> Quản lý lớp học</span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink md:text-4xl">Giao dịch & bảo hiểm lớp học</h1>
          <p className="mt-3 leading-7 text-muted">Theo dõi phí nhận lớp, khoản cọc và yêu cầu hỗ trợ khi lớp dừng sớm. Mọi khoản hoàn đều cần được kiểm tra trước khi quyết định.</p>
        </div>
      </section>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <Summary icon={<Wallet size={20} />} label="Phí môi giới đã xác minh" value={money(example.brokerageFee)} detail="Khoản dùng để xét bảo hiểm" />
        <Summary icon={<CalendarDays size={20} />} label="Tiền cọc" value={money(example.deposit)} detail="Theo dõi và hoàn riêng" />
        <Summary icon={<ShieldCheck size={20} />} label="Hạn bảo hiểm minh họa" value="04/01/2027" detail="23:59 · Giờ Việt Nam" />
      </div>

      <div className="mt-8 border-b border-line" role="tablist" aria-label="Nội dung giao dịch và bảo hiểm">
        <div className="flex gap-1 overflow-x-auto">
          <Tab active={view === "overview"} onClick={() => setView("overview")}>Tổng quan</Tab>
          <Tab active={view === "coverage"} onClick={() => setView("coverage")}>Bảo hiểm lớp học</Tab>
          <Tab active={view === "claim"} onClick={() => setView("claim")}>Yêu cầu hỗ trợ</Tab>
        </div>
      </div>

      {view === "overview" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><p className="text-xs font-bold uppercase tracking-widest text-muted">{example.classId}</p><h2 className="mt-1 text-xl font-extrabold">{example.className}</h2><p className="mt-1 text-sm text-muted">Gia sư: {example.tutor}</p></div>
              <span className="rounded-full bg-[#e9f5ed] px-3 py-1 text-sm font-bold text-success">Đang học</span>
            </div>
            <div className="mt-6 grid gap-4 border-t border-line pt-5 sm:grid-cols-2">
              <Info label="Bắt đầu chính thức" value={example.start} />
              <Info label="Bảo hiểm đến" value={example.end} />
              <Info label="Phí đã xác minh" value={money(example.brokerageFee)} />
              <Info label="Tiền cọc riêng" value={money(example.deposit)} />
            </div>
            <button type="button" onClick={() => setView("coverage")} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 font-bold text-white hover:bg-accent-hover">Xem quyền lợi bảo hiểm <ArrowRight size={17} /></button>
          </section>
          <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
            <h2 className="text-lg font-extrabold">Các mốc xử lý</h2>
            <ol className="mt-5 space-y-5">
              <Milestone title="Lớp bắt đầu" detail="Ghi nhận ngày bắt đầu chính thức" complete />
              <Milestone title="Phí môi giới" detail="Đã xác minh thanh toán" complete />
              <Milestone title="Nếu lớp ngừng sớm" detail="Gửi yêu cầu cùng minh chứng để Admin xem xét" />
            </ol>
          </section>
        </div>
      )}

      {view === "coverage" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
            <div className="flex items-center gap-3"><ShieldCheck className="text-accent" /><h2 className="text-xl font-extrabold">Bảo hiểm 30 ngày</h2></div>
            <p className="mt-4 leading-7 text-muted">Khi lớp dừng trong thời hạn bảo hiểm và phí môi giới đã được xác minh, gia sư có thể gửi yêu cầu để Admin xem xét phần phí hoàn lại. Số tiền cuối cùng phụ thuộc vào số buổi đã dạy và kết quả thẩm định.</p>
            <div className="mt-5 rounded-xl bg-soft p-4 text-sm leading-6"><strong>Khoảng thời gian minh họa:</strong> từ {example.start} đến {example.end}. Tiền cọc được xử lý theo luồng riêng, không cộng vào phí bảo hiểm.</div>
            <button type="button" onClick={() => setView("claim")} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-accent px-5 py-3 font-bold text-white hover:bg-accent-hover">Xem mẫu yêu cầu <ArrowRight size={17} /></button>
          </section>
          <aside className="rounded-2xl border border-gold-line bg-[#fffaf0] p-6">
            <div className="flex items-center gap-2 font-extrabold"><CircleHelp size={20} className="text-warning" /> Trước khi gửi yêu cầu</div>
            <ul className="mt-4 list-disc space-y-3 pl-5 text-sm leading-6 text-muted">
              <li>Kiểm tra ngày lớp ngừng và số buổi đã dạy thực tế.</li>
              <li>Chuẩn bị lý do và bằng chứng liên quan.</li>
              <li>Admin xác minh thông tin rồi mới quyết định khoản hoàn.</li>
              <li>Yêu cầu bảo hiểm và hoàn cọc là hai khoản riêng.</li>
            </ul>
          </aside>
        </div>
      )}

      {view === "claim" && (
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
          <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
            <div className="flex items-center gap-3"><FileText className="text-accent" /><h2 className="text-xl font-extrabold">Mẫu yêu cầu bảo hiểm</h2></div>
            <p className="mt-3 text-sm leading-6 text-muted">Bạn có thể thử nhập thông tin để xem bước rà soát. Trang này không lưu hoặc gửi dữ liệu.</p>
            <form onSubmit={(event) => { event.preventDefault(); setShowReview(true); }} className="mt-6 space-y-5">
              <label className="block text-sm font-bold">Ngày lớp ngừng
                <input type="date" required value={stopDate} onChange={(event) => { setStopDate(event.target.value); setShowReview(false); }} className="mt-2 block w-full rounded-xl border border-line bg-white px-4 py-3 text-ink" />
              </label>
              <label className="block text-sm font-bold">Số buổi đã dạy
                <input type="number" min="0" step="1" required value={sessions} onChange={(event) => { setSessions(event.target.value); setShowReview(false); }} placeholder="Ví dụ: 2" className="mt-2 block w-full rounded-xl border border-line bg-white px-4 py-3 text-ink" />
              </label>
              <label className="block text-sm font-bold">Lý do lớp ngừng
                <textarea required minLength={10} value={reason} onChange={(event) => { setReason(event.target.value); setShowReview(false); }} rows={4} placeholder="Mô tả ngắn gọn sự việc..." className="mt-2 block w-full resize-y rounded-xl border border-line bg-white px-4 py-3 text-ink" />
              </label>
              <div className="rounded-xl border border-dashed border-line bg-soft p-4 text-sm text-muted">Minh chứng: vị trí tải tệp sẽ được nối khi backend và quyền truy cập hoàn tất.</div>
              <button type="submit" className="rounded-xl bg-accent px-5 py-3 font-bold text-white hover:bg-accent-hover">Kiểm tra thông tin mẫu</button>
            </form>
            {showReview && <div role="status" className="mt-6 rounded-xl border border-[#bbdecb] bg-[#e9f5ed] p-4 text-sm leading-7"><strong>Bản xem trước</strong><br />Ngày lớp ngừng: {stopDate} · Số buổi đã dạy: {sessions}<br />Lý do: {reason}<br /><span className="font-bold">Chưa gửi yêu cầu; điều kiện và số tiền hoàn cần backend/Admin xác minh.</span></div>}
          </section>
          <aside className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
            <h2 className="text-lg font-extrabold">Sau khi gửi yêu cầu thật</h2>
            <ol className="mt-5 space-y-5">
              <Milestone title="Tạo ticket hỗ trợ" detail="Lưu yêu cầu và bằng chứng của đúng lớp" />
              <Milestone title="Admin thẩm định" detail="Xác nhận số buổi, lý do và khoản phí" />
              <Milestone title="Quyết định và chi hoàn" detail="Theo dõi trạng thái riêng của quyết định và khoản chi" />
            </ol>
          </aside>
        </div>
      )}
    </div>
  );
}

function Summary({ icon, label, value, detail }: { icon: React.ReactNode; label: string; value: string; detail: string }) {
  return <div className="rounded-2xl border border-line bg-surface p-5 shadow-sm"><div className="flex items-center gap-2 text-accent">{icon}<span className="text-sm font-bold text-muted">{label}</span></div><p className="mt-4 text-2xl font-extrabold">{value}</p><p className="mt-1 text-sm text-muted">{detail}</p></div>;
}

function Tab({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" role="tab" aria-selected={active} onClick={onClick} className={`whitespace-nowrap border-b-2 px-4 py-3 text-sm font-bold ${active ? "border-accent text-accent" : "border-transparent text-muted hover:text-ink"}`}>{children}</button>;
}

function Info({ label, value }: { label: string; value: string }) {
  return <div><p className="text-sm text-muted">{label}</p><p className="mt-1 font-bold">{value}</p></div>;
}

function Milestone({ title, detail, complete = false }: { title: string; detail: string; complete?: boolean }) {
  return <li className="flex gap-3">{complete ? <CheckCircle2 size={22} className="shrink-0 text-success" /> : <span className="mt-1 h-4 w-4 shrink-0 rounded-full border-2 border-line" />}<div><p className="font-bold">{title}</p><p className="mt-1 text-sm leading-5 text-muted">{detail}</p></div></li>;
}
