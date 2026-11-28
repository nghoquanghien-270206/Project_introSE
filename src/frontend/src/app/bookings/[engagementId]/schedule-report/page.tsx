"use client";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { useAuth } from "@/context/AuthContext";
import { Engagement, insuranceApi } from "@/lib/insuranceApi";

type Context = { engagement: Engagement; request: { title: string; schedule_type: "fixed" | "flexible" } | null;
  availability_slots: { day_of_week: string; start_time: string; end_time: string }[]; already_reported: boolean;
  overview: { learner_display_name: string; class_title: string } | null; payment_verified_at: string | null };
const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const names = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ Nhật"];

function Form() {
  const { engagementId } = useParams<{ engagementId: string }>();
  const { mode, isTutor } = useAuth();
  const [data, setData] = useState<Context | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [chosen, setChosen] = useState<string[]>([]);
  const [reviewing, setReviewing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [trialDate, setTrialDate] = useState("");
  const [start, setStart] = useState("18:00");
  const [end, setEnd] = useState("19:30");
  useEffect(() => {
    setError(""); setData(null); setLoading(true); setReviewing(false);
    if (!isTutor || mode !== "tutor") return;
    let live = true;
    insuranceApi<Context>(`/api/engagements/${engagementId}/schedule-context`)
      .then(value => { if (live) setData(value); })
      .catch(e => { if (live) setError(e.message); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [engagementId, isTutor, mode]);
  if (!isTutor || mode !== "tutor") return <p className="py-10" role="alert">Hãy chuyển sang chế độ Gia sư đã xác minh.</p>;
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!data) return;
    const flexible = data.request?.schedule_type === "flexible";
    const postpaid = data.engagement.payment_plan === "postpaid";
    if (flexible && chosen.length !== data.engagement.sessions_per_week) return setError("Chọn đủ số ngày học trong tuần.");
    let first_trial_start_at: string | null = null;
    let first_trial_end_at: string | null = null;
    if (postpaid) {
      if (!trialDate) return setError("Chọn ngày học đầu tiên.");
      const [year, month, day] = trialDate.split("-").map(Number);
      const localDate = new Date(year, month - 1, day);
      const weekday = days[(localDate.getDay() + 6) % 7];
      const allowed = flexible ? chosen : data.availability_slots.map(x => x.day_of_week);
      if (!allowed.includes(weekday)) return setError("Ngày học đầu phải khớp lịch đã thống nhất.");
      first_trial_start_at = `${trialDate}T${start}:00+07:00`;
      first_trial_end_at = `${trialDate}T${end}:00+07:00`;
      if (end <= start) return setError("Giờ kết thúc phải sau giờ bắt đầu.");
      const [sh, sm] = start.split(":").map(Number);
      const [eh, em] = end.split(":").map(Number);
      if ((eh * 60 + em) - (sh * 60 + sm) !== data.engagement.session_duration_minutes)
        return setError("Thời lượng buổi đầu không khớp lớp đã thống nhất.");
    }
    if (!reviewing) { setError(""); setReviewing(true); return; }
    try {
      setError(""); setSubmitting(true);
      await insuranceApi("/api/schedule-reports", { method: "POST", body: JSON.stringify({
        engagement_id: engagementId,
        report_kind: flexible ? (postpaid ? "weekly_and_first_trial" : "weekly_schedule") : "first_trial",
        weekly_weekdays: chosen, first_trial_start_at, first_trial_end_at,
      })});
      setDone(true);
    } catch (e) { setError((e as Error).message); }
    finally { setSubmitting(false); }
  }
  return <div className="max-w-2xl py-10 space-y-5"><Link className="text-accent underline" href="/bookings">← Lịch học</Link>
    <h1 className="text-3xl font-bold">Thông báo lịch học</h1>
    {loading ? <p>Đang tải lớp học…</p> : error && !data ? <p role="alert">{error}</p> : !data ? <p>Không tìm thấy lớp.</p> :
      <><h2 className="text-lg font-bold">{data.request?.title || "Lớp học"}</h2>
        <p>Người học: {data.overview?.learner_display_name || "Chưa có thông tin"} · Phương án phí: {data.engagement.payment_plan === "prepaid" ? "Trả trước 30%" : "Trả sau 35%"}</p>
        <p>Thanh toán xác minh: {data.payment_verified_at ? new Date(data.payment_verified_at).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) : "Chưa xác minh"}</p>
        <p className="rounded-xl border border-gold-line bg-warm p-3">Hạn thông báo: {data.payment_verified_at ? new Date(Date.parse(data.payment_verified_at) + 24 * 60 * 60 * 1000).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) : "Chờ thanh toán xác minh"} (giờ Việt Nam)</p>
        {done || data.already_reported ? <p role="status">Lịch học đã được ghi nhận. Nếu cần sửa, vui lòng liên hệ hỗ trợ.</p> :
        data.engagement.payment_plan === "prepaid" && data.request?.schedule_type === "fixed" ?
          <p>Lớp trả trước có lịch cố định đã đăng; không cần báo lại.</p> :
        <form onSubmit={submit} className="space-y-4 rounded-2xl border border-gold-line p-5">
          {data.request?.schedule_type === "flexible" ? <fieldset className="space-y-2"><legend className="font-bold">Chọn {data.engagement.sessions_per_week} buổi học mỗi tuần</legend>
            {Array.from({ length: data.engagement.sessions_per_week }, (_, index) => <label key={index} className="block">Buổi thứ {index + 1}
              <select className="ml-2 rounded border p-2" value={chosen[index] || ""} onChange={e => { const next = [...chosen]; next[index] = e.target.value; setChosen(next); }}>
                <option value="">Chọn thứ</option>
                {[...new Set(data.availability_slots.map(x => x.day_of_week))].map(day => <option key={day} value={day} disabled={chosen.some((selected, i) => i !== index && selected === day)}>{names[days.indexOf(day)]}</option>)}
              </select>
            </label>)}
          </fieldset> : <p>Lịch cố định: {data.availability_slots.map(x => names[days.indexOf(x.day_of_week)]).join(", ")}</p>}
          {data.engagement.payment_plan === "postpaid" && <div className="space-y-2"><h3 className="font-bold">Buổi học đầu tiên</h3>
            <input required type="date" value={trialDate} onChange={e => setTrialDate(e.target.value)} />
            <input required type="time" value={start} onChange={e => setStart(e.target.value)} />
            <input required type="time" value={end} onChange={e => setEnd(e.target.value)} />
          </div>}
          {error && <p role="alert" className="text-red-700">{error}</p>}
          {reviewing && <div className="rounded border p-3"><p>Kiểm tra: {chosen.map(day => names[days.indexOf(day)]).join(", ")}{trialDate && ` · Buổi đầu: ${trialDate} ${start}–${end}`}</p><button type="button" className="text-accent underline" onClick={() => setReviewing(false)}>Chỉnh sửa</button></div>}
          <button disabled={submitting} className="rounded bg-accent px-4 py-2 text-white disabled:opacity-50">{submitting ? "Đang gửi…" : reviewing ? "Xác nhận gửi lịch" : "Kiểm tra thông tin"}</button>
        </form>}</>}
  </div>;
}
export default function ScheduleReportPage() {
  return <PrivateArea action="báo lịch học" next="/bookings"><Form /></PrivateArea>;
}
