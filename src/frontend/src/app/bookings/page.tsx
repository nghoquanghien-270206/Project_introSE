"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { useAuth } from "@/context/AuthContext";
import { Engagement, insuranceApi, statusLabel } from "@/lib/insuranceApi";

function BookingsContent() {
  const { mode, isTutor } = useAuth();
  const [items, setItems] = useState<Engagement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reports, setReports] = useState<Record<string, { weekly_weekdays: string[]; first_trial_start_at: string | null }>>({});
  useEffect(() => {
    setError(""); setItems([]); setReports({});
    let live = true;
    setLoading(true);
    insuranceApi<Engagement[]>("/api/engagements").then(async data => {
      if (!live) return;
      setItems(data);
      const found = await Promise.all(data.map(async item => {
        try { return [item.id, await insuranceApi<{ weekly_weekdays: string[]; first_trial_start_at: string | null }>(`/api/schedule-reports/${item.id}`)] as const; }
        catch { return null; }
      }));
      if (live) setReports(Object.fromEntries(found.filter(x => x !== null) as Array<readonly [string, { weekly_weekdays: string[]; first_trial_start_at: string | null }]>));
    })
      .catch(e => { if (live) setError(e.message); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [mode]);
  return <div className="py-10 space-y-6"><h1 className="text-3xl font-bold">Lịch học và lớp đã nhận</h1>
    {loading ? <p role="status">Đang tải lớp học…</p> : error ? <p role="alert">{error}</p> :
      items.length === 0 ? <p>Bạn chưa có lớp học nào.</p> : items.map(item =>
      <article key={item.id} className="rounded-2xl border border-gold-line bg-surface p-5 space-y-2">
        <h2 className="text-lg font-bold">{item.request?.title || "Lớp học"}</h2>
        <p>Trạng thái: {statusLabel(item.status)}</p>
        {reports[item.id] && <p>Lịch đã báo: {(reports[item.id].weekly_weekdays || []).join(", ") || "Lịch cố định"}{reports[item.id].first_trial_start_at && ` · Buổi đầu: ${new Date(reports[item.id].first_trial_start_at!).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}`}</p>}
        {mode === "tutor" && isTutor && <div className="flex gap-4">
          <Link className="text-accent underline" href={`/bookings/${item.id}/schedule-report`}>Thông báo lịch học</Link>
          <Link className="text-accent underline" href="/transactions">Giao dịch và bảo hiểm</Link>
        </div>}
      </article>)}
  </div>;
}

export default function BookingsPage() {
  return <PrivateArea action="xem lịch học" next="/bookings"><BookingsContent /></PrivateArea>;
}
