"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { TutorModeGuard } from "@/components/auth/TutorModeGuard";
import { AlertTriangle, ArrowLeft, CheckCircle2, Clock } from "lucide-react";

type PaymentPlan = "prepaid" | "postpaid";
type ScheduleMode = "flexible" | "fixed";

interface ClassContext {
  id: string;
  title: string;
  learnerName: string;
  paymentPlan: PaymentPlan;
  scheduleMode: ScheduleMode;
  sessionsPerWeek: number;
  durationMinutes: number;
  paymentVerifiedAt: string;
  deadlineText: string;
  availableWeekdays: number[];
  fixedWeekdays: number[];
}

const dayLabels: Record<number, string> = {
  2: "Thứ Hai",
  3: "Thứ Ba",
  4: "Thứ Tư",
  5: "Thứ Năm",
  6: "Thứ Sáu",
  7: "Thứ Bảy",
  8: "Chủ Nhật",
};

export default function ScheduleReportPage() {
  return (
    <Suspense fallback={null}>
      <PrivateArea action="thông báo lịch học" next="/tutor/schedule-report">
        <TutorModeGuard featureLabel="Thông báo lịch học">
          <ScheduleReportContent />
        </TutorModeGuard>
      </PrivateArea>
    </Suspense>
  );
}

function ScheduleReportContent() {
  const [classData] = useState<ClassContext>({
    id: "LH-0142",
    title: "Toán lớp 9 · Quận 5",
    learnerName: "Trần Hoài An",
    paymentPlan: "postpaid",
    scheduleMode: "flexible",
    sessionsPerWeek: 2,
    durationMinutes: 90,
    paymentVerifiedAt: "03/12/2026 10:00",
    deadlineText: "04/12/2026 lúc 10:00 (trong vòng 24 giờ kể từ khi hoàn tất đặt cọc)",
    availableWeekdays: [3, 5, 7],
    fixedWeekdays: [3, 5],
  });

  const [selectedWeekdays, setSelectedWeekdays] = useState<(number | null)[]>([null, null]);
  const [openDropdown, setOpenDropdown] = useState<number | null>(null);

  const [trialDate, setTrialDate] = useState("");
  const [startTime, setStartTime] = useState("18:00");
  const [endTime, setEndTime] = useState("19:30");

  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isReviewing, setIsReviewing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const isPrepaidFixed = classData.paymentPlan === "prepaid" && classData.scheduleMode === "fixed";

  const handleSelectDay = (index: number, day: number) => {
    const updated = [...selectedWeekdays];
    updated[index] = day;
    setSelectedWeekdays(updated);
    setOpenDropdown(null);
    setErrorMessage(null);
  };

  const handleValidateForm = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (classData.scheduleMode === "flexible") {
      if (selectedWeekdays.some((d) => d === null)) {
        setErrorMessage(`Vui lòng chọn thứ cho đủ ${classData.sessionsPerWeek} buổi học.`);
        return;
      }
      const unique = new Set(selectedWeekdays);
      if (unique.size !== selectedWeekdays.length) {
        setErrorMessage("Các buổi học trong tuần không được chọn trùng thứ.");
        return;
      }
    }

    if (classData.paymentPlan === "postpaid") {
      if (!trialDate || !startTime || !endTime) {
        setErrorMessage("Vui lòng điền đầy đủ ngày dạy và giờ học buổi đầu tiên.");
        return;
      }
      if (endTime <= startTime) {
        setErrorMessage("Giờ kết thúc phải sau giờ bắt đầu.");
        return;
      }

      const d = new Date(trialDate);
      const dayOfWeek = d.getDay() === 0 ? 8 : d.getDay() + 1;
      const allowedDays =
        classData.scheduleMode === "fixed" ? classData.fixedWeekdays : (selectedWeekdays as number[]);
      if (!allowedDays.includes(dayOfWeek)) {
        setErrorMessage("Ngày dạy buổi đầu tiên cần trùng với các thứ trong lịch học hàng tuần đã chọn.");
        return;
      }
    }

    setIsReviewing(true);
  };

  const handleSendReport = () => {
    setIsReviewing(false);
    setIsSuccess(true);
  };

  return (
    <div className="mx-auto max-w-3xl pb-16 pt-8 md:pt-12">
      <nav className="mb-5">
        <Link
          href="/tutor/insurance"
          className="inline-flex items-center gap-1.5 text-sm font-bold text-accent hover:underline"
        >
          <ArrowLeft size={16} /> Quay lại giao dịch & bảo hiểm
        </Link>
      </nav>

      <h1 className="text-3xl font-extrabold tracking-tight text-ink">Thông báo lịch học</h1>
      <p className="mt-2 text-muted">
        Điền lịch học bạn đã thống nhất với phụ huynh/học viên để TutorBridge ghi nhận và hỗ trợ theo dõi lớp.
      </p>

      {/* Thông tin lớp */}
      <section className="mt-6 rounded-2xl border border-gold-line bg-warm p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-ink">
            {classData.title} · {classData.id}
          </h2>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#e9f5ed] px-3 py-1 text-xs font-bold text-success">
            <CheckCircle2 size={14} /> Đã mở liên hệ
          </span>
        </div>
        <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">Học viên</dt>
            <dd className="mt-0.5 font-bold text-ink">{classData.learnerName}</dd>
          </div>
          <div>
            <dt className="text-muted">Phương án phí</dt>
            <dd className="mt-0.5 font-bold text-ink">
              {classData.paymentPlan === "prepaid" ? "Trả trước · 30%" : "Trả sau · 35%"}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Hình thức lịch học</dt>
            <dd className="mt-0.5 font-bold text-ink">
              {classData.scheduleMode === "fixed" ? "Lịch cố định" : "Lịch sắp xếp sau"}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Thanh toán đã xác minh</dt>
            <dd className="mt-0.5 font-bold text-ink">
              {classData.paymentPlan === "prepaid" ? "Đã nhận đủ phí" : "Đã nhận cọc 100.000 ₫"} ·{" "}
              {classData.paymentVerifiedAt}
            </dd>
          </div>
        </dl>
      </section>

      {/* Hạn thông báo */}
      <div className="mt-4 flex items-start gap-3 rounded-2xl border border-gold-line bg-[#fffaf0] p-4 text-ink">
        <Clock size={20} className="mt-0.5 shrink-0 text-warning" />
        <div className="text-sm">
          <p className="font-bold">
            {isPrepaidFixed ? "Hạn thông báo: Không cần thực hiện" : `Hạn thông báo: ${classData.deadlineText}`}
          </p>
          <p className="mt-0.5 text-muted">
            {isPrepaidFixed
              ? "Lớp này đã có lịch cố định từ trước, bạn không cần báo lại."
              : "Vui lòng gửi lịch học đúng thời hạn để bảo vệ quyền lợi lớp học."}
          </p>
        </div>
      </div>

      {isSuccess && (
        <div className="mt-6 rounded-2xl border border-[#bbdecb] bg-[#e9f5ed] p-6">
          <h3 className="flex items-center gap-2 text-base font-extrabold text-success">
            <CheckCircle2 size={20} /> Đã ghi nhận lịch học thành công!
          </h3>
          <p className="mt-2 text-sm text-ink">
            Hệ thống đã gửi thông báo lịch học đến người học. Bạn có thể theo dõi tình trạng lớp tại trang Giao dịch &
            Bảo hiểm.
          </p>
          <div className="mt-4">
            <Link
              href="/tutor/insurance"
              className="inline-block rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-hover"
            >
              Về trang Giao dịch & Bảo hiểm
            </Link>
          </div>
        </div>
      )}

      {!isSuccess && !isPrepaidFixed && !isReviewing && (
        <form onSubmit={handleValidateForm} className="mt-6 space-y-6">
          {classData.scheduleMode === "flexible" ? (
            <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
              <h2 className="text-base font-extrabold text-ink">1. Lịch học hàng tuần</h2>
              <p className="mt-1 text-sm text-muted">
                Lớp học {classData.sessionsPerWeek} buổi/tuần. Chọn các thứ trong tuần bạn và học viên đã thống nhất.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                {Array.from({ length: classData.sessionsPerWeek }).map((_, index) => (
                  <div key={index} className="relative">
                    <label className="block text-sm font-bold text-ink">
                      Buổi thứ {index + 1} <span className="text-red-500">*</span>
                    </label>
                    <button
                      type="button"
                      onClick={() => setOpenDropdown(openDropdown === index ? null : index)}
                      className="mt-1.5 flex w-full items-center justify-between rounded-xl border border-line bg-white px-4 py-3 text-left text-sm font-semibold text-ink hover:bg-soft"
                    >
                      <span>
                        {selectedWeekdays[index] !== null ? dayLabels[selectedWeekdays[index]!] : "Chọn thứ"}
                      </span>
                      <span className="text-xs text-muted">▼</span>
                    </button>

                    {openDropdown === index && (
                      <div className="absolute left-0 right-0 top-full z-10 mt-1 max-h-48 overflow-y-auto rounded-xl border border-line bg-white p-1.5 shadow-lg">
                        {classData.availableWeekdays.map((day) => {
                          const isAlreadySelected = selectedWeekdays.some(
                            (selected, sIdx) => sIdx !== index && selected === day
                          );
                          return (
                            <button
                              key={day}
                              type="button"
                              disabled={isAlreadySelected}
                              onClick={() => handleSelectDay(index, day)}
                              className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm ${
                                isAlreadySelected
                                  ? "cursor-not-allowed bg-soft text-muted"
                                  : "font-medium text-ink hover:bg-warm hover:text-accent"
                              }`}
                            >
                              <span>{dayLabels[day]}</span>
                              {isAlreadySelected && <span className="text-xs text-muted">Đã chọn ở buổi khác</span>}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ) : (
            <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
              <h2 className="text-base font-extrabold text-ink">Lịch học hàng tuần đã chốt</h2>
              <p className="mt-2 text-sm font-bold text-ink">
                {classData.fixedWeekdays.map((d) => dayLabels[d]).join(", ")}
              </p>
              <p className="mt-1 text-sm text-muted">
                Lịch học cố định được giữ nguyên theo thỏa thuận ban đầu. Bạn chỉ cần thông báo buổi học đầu tiên bên dưới.
              </p>
            </section>
          )}

          {classData.paymentPlan === "postpaid" && (
            <section className="rounded-2xl border border-line bg-surface p-6 shadow-sm">
              <h2 className="text-base font-extrabold text-ink">2. Buổi dạy đầu tiên</h2>
              <p className="mt-1 text-sm text-muted">
                Buổi học đầu tiên vẫn được tính học phí bình thường và là mốc để hai bên xác nhận tiếp tục lớp học.
              </p>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-sm font-bold text-ink">
                    Ngày dạy <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={trialDate}
                    onChange={(e) => setTrialDate(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-ink">
                    Giờ bắt đầu <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="time"
                    required
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink"
                  />
                </div>
                <div>
                  <label className="block text-sm font-bold text-ink">
                    Giờ kết thúc <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="time"
                    required
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-ink"
                  />
                </div>
              </div>
            </section>
          )}

          {errorMessage && (
            <div className="flex items-center gap-2 rounded-xl bg-red-50 p-4 text-sm font-semibold text-red-700">
              <AlertTriangle size={18} /> {errorMessage}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <Link
              href="/tutor/insurance"
              className="rounded-xl border border-line bg-white px-5 py-2.5 text-sm font-bold text-ink hover:bg-soft"
            >
              Quay lại
            </Link>
            <button
              type="submit"
              className="rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-hover"
            >
              Kiểm tra thông tin
            </button>
          </div>
        </form>
      )}

      {isReviewing && (
        <section className="mt-6 rounded-2xl border border-gold-line bg-warm p-6 shadow-sm">
          <h2 className="text-lg font-extrabold text-ink">Kiểm tra lại thông tin lịch học</h2>
          <p className="mt-1 text-sm text-muted">
            Lịch sẽ được gửi trực tiếp cho người học ngay sau khi bạn xác nhận.
          </p>

          <div className="mt-4 space-y-2 rounded-xl border border-line bg-white p-4 text-sm">
            <p>
              <strong className="text-ink">Lịch học hàng tuần:</strong>{" "}
              {classData.scheduleMode === "fixed"
                ? classData.fixedWeekdays.map((d) => dayLabels[d]).join(", ")
                : selectedWeekdays.map((d) => (d ? dayLabels[d] : "")).join(", ")}
            </p>
            {classData.paymentPlan === "postpaid" && (
              <p>
                <strong className="text-ink">Buổi dạy đầu tiên:</strong> Ngày{" "}
                {trialDate.split("-").reverse().join("/")} ({startTime} – {endTime})
              </p>
            )}
          </div>

          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setIsReviewing(false)}
              className="rounded-xl border border-line bg-white px-5 py-2.5 text-sm font-bold text-ink hover:bg-soft"
            >
              Chỉnh sửa
            </button>
            <button
              type="button"
              onClick={handleSendReport}
              className="rounded-xl bg-accent px-5 py-2.5 text-sm font-bold text-white hover:bg-accent-hover"
            >
              Gửi thông báo lịch học
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
