"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { useAuth } from "@/context/AuthContext";
import { Engagement, insuranceApi, vnd } from "@/lib/insuranceApi";
import { supabase } from "@/lib/supabase";

function TransactionsContent() {
  const { mode, isTutor } = useAuth();
  const [items, setItems] = useState<Engagement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reason, setReason] = useState<Record<string, string>>({});
  const [sessions, setSessions] = useState<Record<string, number>>({});
  const [stopped, setStopped] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Record<string, File>>({});
  const [notice, setNotice] = useState("");
  useEffect(() => {
    if (!isTutor || mode !== "tutor") return;
    let live = true;
    insuranceApi<Engagement[]>("/api/engagements").then(data => { if (live) setItems(data); })
      .catch(e => { if (live) setError(e.message); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [isTutor, mode]);
  if (!isTutor || mode !== "tutor") return <div className="py-10 space-y-3"><h1 className="text-2xl font-bold">Giao dịch dành cho gia sư</h1><p>Hãy chuyển sang chế độ Gia sư đã xác minh để xem giao dịch.</p></div>;
  async function claim(item: Engagement) {
    setError(""); setNotice("");
    try {
      const file = files[item.id];
      if (!file || !["application/pdf", "image/png", "image/jpeg"].includes(file.type) || file.size > 10 * 1024 * 1024) {
        throw new Error("Chọn ảnh JPG/PNG hoặc PDF không quá 10 MB làm bằng chứng.");
      }
      const result = await insuranceApi<{ ticket_id: string }>("/api/insurance/claims", { method: "POST", body: JSON.stringify({
        engagement_id: item.id, reason: reason[item.id], sessions_taught: Number(sessions[item.id] || 0),
        stopped_at: `${stopped[item.id]}T12:00:00+07:00`,
      })});
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Phiên đăng nhập đã hết hạn.");
      const path = `${user.id}/${crypto.randomUUID()}_${file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
      const uploaded = await supabase.storage.from("insurance-evidence").upload(path, file, { upsert: false });
      if (uploaded.error) throw new Error(`Đã tạo yêu cầu ${result.ticket_id}, nhưng chưa tải được bằng chứng. Vui lòng liên hệ hỗ trợ.`);
      await insuranceApi(`/api/support-tickets/${result.ticket_id}/evidence`, {
        method: "POST", body: JSON.stringify({ storage_path: path }),
      });
      setNotice("Đã gửi yêu cầu và bằng chứng để quản trị viên xem xét.");
    } catch (e) { setError((e as Error).message); }
  }
  return <div className="py-10 space-y-6"><h1 className="text-3xl font-bold">Giao dịch và bảo hiểm</h1>
    {notice && <p role="status" className="text-success">{notice}</p>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {loading ? <p>Đang tải giao dịch…</p> : items.length === 0 ? <p>Bạn chưa có lớp được nhận.</p> : items.map(item =>
      <article key={item.id} className="rounded-2xl border border-gold-line bg-surface p-5 space-y-3">
        <h2 className="text-lg font-bold">{item.request?.title || "Lớp học"}</h2>
        <p>Phương án: {item.payment_plan === "prepaid" ? "Trả trước" : "Trả sau"} · Trạng thái: {item.status}</p>
        {(item.payment_obligations || []).map(ob => <p key={ob.id}>{ob.kind}: {vnd(ob.amount_due_vnd)} · {ob.status}</p>)}
        <p>Phí đã đối soát: {vnd((item.payment_ledger || []).filter(x => x.status === "matched").reduce((sum,x) => sum + x.amount_received_vnd, 0))}</p>
        <Link className="text-accent underline" href={`/bookings/${item.id}/schedule-report`}>Thông báo lịch học</Link>
        {item.official_start_date && <div className="space-y-2 border-t pt-3">
          <h3 className="font-bold">Yêu cầu xem xét bảo hiểm 30 ngày</h3>
          <textarea className="w-full rounded border p-2" placeholder="Lý do ngừng lớp (ít nhất 10 ký tự)" value={reason[item.id] || ""} onChange={e => setReason({...reason, [item.id]: e.target.value})} />
          <label className="block">Số buổi đã dạy <input type="number" min="0" className="ml-2 w-20 rounded border p-1" value={sessions[item.id] || 0} onChange={e => setSessions({...sessions, [item.id]: Number(e.target.value)})} /></label>
          <label className="block">Ngày lớp ngừng <input type="date" className="ml-2 rounded border p-1" value={stopped[item.id] || ""} onChange={e => setStopped({...stopped, [item.id]: e.target.value})} /></label>
          <label className="block">Bằng chứng <input type="file" accept="image/png,image/jpeg,application/pdf" className="ml-2" onChange={e => { const file = e.target.files?.[0]; if (file) setFiles({...files, [item.id]: file}); }} /></label>
          <button className="rounded bg-accent px-4 py-2 text-white disabled:opacity-50" disabled={(reason[item.id] || "").trim().length < 10 || !stopped[item.id] || !files[item.id]} onClick={() => claim(item)}>Gửi yêu cầu</button>
        </div>}
      </article>)}
  </div>;
}

export default function TransactionsPage() {
  return <PrivateArea action="xem giao dịch" next="/transactions"><TransactionsContent /></PrivateArea>;
}
