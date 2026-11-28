"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { useAuth } from "@/context/AuthContext";
import { Engagement, insuranceApi, statusLabel, vnd } from "@/lib/insuranceApi";
import { supabase } from "@/lib/supabase";

function TransactionsContent() {
  const { mode, isTutor, switchMode } = useAuth();
  const [items, setItems] = useState<Engagement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reason, setReason] = useState<Record<string, string>>({});
  const [sessions, setSessions] = useState<Record<string, number>>({});
  const [stopped, setStopped] = useState<Record<string, string>>({});
  const [stopTime, setStopTime] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Record<string, File>>({});
  const [notice, setNotice] = useState("");
  const [pendingTicket, setPendingTicket] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [claims, setClaims] = useState<Record<string, { status: string; ticket_id: string }>>({});
  const [contacts, setContacts] = useState<Record<string, { learner_display_name: string; learner_contact_phone: string; full_address: string }>>({});
  const [estimates, setEstimates] = useState<Record<string, number>>({});
  const [supportReason, setSupportReason] = useState<Record<string, string>>({});
  useEffect(() => {
    setError(""); setNotice(""); setItems([]); setClaims({}); setLoading(true);
    if (!isTutor || mode !== "tutor") return;
    let live = true;
    insuranceApi<Engagement[]>("/api/engagements").then(async data => {
      if (!live) return;
      setItems(data);
      const found = await Promise.all(data.map(async item => {
        try { return [item.id, await insuranceApi<{ status: string; ticket_id: string }>(`/api/insurance/claims/${item.id}`)] as const; }
        catch { return null; }
      }));
      if (live) {
        const existing = Object.fromEntries(found.filter(x => x !== null) as Array<readonly [string, { status: string; ticket_id: string }]>);
        setClaims(existing);
        setPendingTicket(Object.fromEntries(Object.entries(existing).filter(([, claim]) => claim.status === "submitted" || claim.status === "under_review").map(([id, claim]) => [id, claim.ticket_id])));
      }
    })
      .catch(e => { if (live) setError(e.message); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [isTutor, mode]);
  if (!isTutor) return <div className="py-10 space-y-3"><h1 className="text-2xl font-bold">Giao dịch dành cho gia sư</h1><p>Tài khoản chưa được xác minh làm gia sư.</p><Link className="text-accent underline" href="/verification-status">Xem trạng thái xác minh</Link></div>;
  if (mode !== "tutor") return <div className="py-10 space-y-3"><h1 className="text-2xl font-bold">Chuyển sang chế độ Gia sư</h1><p>Chuyển chế độ để xem giao dịch và bảo hiểm của lớp bạn nhận.</p><button className="rounded bg-accent px-4 py-2 text-white" onClick={() => void switchMode("tutor")}>Chuyển chế độ</button></div>;
  async function attachEvidence(itemId: string, ticketId: string, file: File) {
      if (!["application/pdf", "image/png", "image/jpeg"].includes(file.type) || file.size > 10 * 1024 * 1024) {
        throw new Error("Chọn ảnh JPG/PNG hoặc PDF không quá 10 MB làm bằng chứng.");
      }
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Phiên đăng nhập đã hết hạn.");
      const path = `${user.id}/${crypto.randomUUID()}_${file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
      const uploaded = await supabase.storage.from("insurance-evidence").upload(path, file, { upsert: false });
      if (uploaded.error) throw new Error(`Yêu cầu ${ticketId} đã được tạo, nhưng tải bằng chứng thất bại. Hãy thử đính kèm lại.`);
      await insuranceApi(`/api/support-tickets/${ticketId}/evidence`, {
        method: "POST", body: JSON.stringify({ storage_path: path }),
      });
      setPendingTicket(previous => { const next = { ...previous }; delete next[itemId]; return next; });
  }
  async function claim(item: Engagement) {
    setError(""); setNotice(""); setSubmitting(true);
    try {
      const result = await insuranceApi<{ ticket_id: string }>("/api/insurance/claims", { method: "POST", body: JSON.stringify({
        engagement_id: item.id, reason: reason[item.id], sessions_taught: Number(sessions[item.id] || 0),
        stopped_at: `${stopped[item.id]}T${stopTime[item.id]}:00+07:00`,
      })});
      setPendingTicket(previous => ({ ...previous, [item.id]: result.ticket_id }));
      setClaims(previous => ({ ...previous, [item.id]: { status: "submitted", ticket_id: result.ticket_id } }));
      if (files[item.id]) await attachEvidence(item.id, result.ticket_id, files[item.id]);
      setNotice("Đã gửi yêu cầu bảo hiểm để quản trị viên xem xét.");
    } catch (e) { setError((e as Error).message); }
    finally { setSubmitting(false); }
  }
  async function showContact(id: string) {
    try { setError(""); const value = await insuranceApi<{ learner_display_name: string; learner_contact_phone: string; full_address: string }>(`/api/engagements/${id}/released-contact`); setContacts(previous => ({...previous, [id]: value})); }
    catch (e) { setError((e as Error).message); }
  }
  async function estimate(item: Engagement) {
    try {
      setError("");
      const fee = Math.min(item.fee_due_vnd, (item.payment_ledger || []).filter(x => x.status === "matched").reduce((sum,x) => sum + x.amount_received_vnd, 0));
      const unit = item.tuition_unit === "hour" ? Math.round(item.tuition_amount_vnd * item.session_duration_minutes / 60) : item.tuition_amount_vnd;
      const result = await insuranceApi<{ eligible_for_review: boolean; estimated_refund_vnd: number | null }>("/api/insurance/estimate", { method: "POST", body: JSON.stringify({
        official_start_date: item.official_start_date || item.selected_at?.slice(0,10),
        stopped_at: `${stopped[item.id]}T${stopTime[item.id]}:00+07:00`, submitted_at: new Date().toISOString(),
        fee_paid_vnd: fee, commission_rate: item.commission_rate, sessions_taught: Number(sessions[item.id] || 0), tuition_per_session_vnd: unit,
      })});
      if (!result.eligible_for_review || result.estimated_refund_vnd === null) throw new Error("Chưa đủ điều kiện ước tính hoàn phí. Bạn vẫn có thể gửi hỗ trợ để được xem xét.");
      setEstimates(previous => ({...previous, [item.id]: result.estimated_refund_vnd!}));
    } catch (e) { setError((e as Error).message); }
  }
  async function support(item: Engagement) {
    try {
      setError(""); setSubmitting(true);
      await insuranceApi("/api/support-tickets", { method: "POST", body: JSON.stringify({
        engagement_id: item.id, category: "general", description: supportReason[item.id],
      })});
      setNotice("Đã gửi yêu cầu hỗ trợ.");
    } catch (e) { setError((e as Error).message); }
    finally { setSubmitting(false); }
  }
  return <div className="py-10 space-y-6"><h1 className="text-3xl font-bold">Giao dịch và bảo hiểm</h1>
    {notice && <p role="status" className="text-success">{notice}</p>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {loading ? <p>Đang tải giao dịch…</p> : items.length === 0 ? <p>Bạn chưa có lớp được nhận.</p> : items.map(item =>
      <article key={item.id} className="rounded-2xl border border-gold-line bg-surface p-5 space-y-3">
        <h2 className="text-lg font-bold">{item.request?.title || "Lớp học"}</h2>
        <p>Phương án: {item.payment_plan === "prepaid" ? "Trả trước 30%" : "Trả sau 35%"} · Trạng thái: {statusLabel(item.status)}</p>
        {(item.payment_obligations || []).map(ob => <p key={ob.id}>{statusLabel(ob.kind)}: {vnd(ob.amount_due_vnd)} · {statusLabel(ob.status)}</p>)}
        <p>Phí đã đối soát: {vnd((item.payment_ledger || []).filter(x => x.status === "matched").reduce((sum,x) => sum + x.amount_received_vnd, 0))}</p>
        {(item.deposit_refunds || []).map((refund, index) => <p key={index}>Hoàn cọc: {vnd(refund.approved_amount_vnd)} · {statusLabel(refund.status)}</p>)}
        <button className="text-accent underline" onClick={() => showContact(item.id)}>Xem liên hệ đã mở</button>
        {contacts[item.id] && <p>{contacts[item.id].learner_display_name} · {contacts[item.id].learner_contact_phone} · {contacts[item.id].full_address}</p>}
        {claims[item.id] && <p>Hồ sơ bảo hiểm: {statusLabel(claims[item.id].status)} · Mã hỗ trợ {claims[item.id].ticket_id}</p>}
        <Link className="text-accent underline" href={`/bookings/${item.id}/schedule-report`}>Thông báo lịch học</Link>
        <div><textarea className="w-full rounded border p-2" placeholder="Cần hỗ trợ về lớp này?" value={supportReason[item.id] || ""} onChange={e => setSupportReason({...supportReason, [item.id]: e.target.value})} /><button className="text-accent underline disabled:opacity-50" disabled={(supportReason[item.id] || "").trim().length < 10 || submitting} onClick={() => support(item)}>Gửi yêu cầu hỗ trợ</button></div>
        <div className="space-y-2 border-t pt-3">
          <h3 className="font-bold">Yêu cầu xem xét bảo hiểm 30 ngày</h3>
          <textarea className="w-full rounded border p-2" placeholder="Lý do ngừng lớp (ít nhất 10 ký tự)" value={reason[item.id] || ""} onChange={e => setReason({...reason, [item.id]: e.target.value})} />
          <label className="block">Số buổi đã dạy <input type="number" min="0" className="ml-2 w-20 rounded border p-1" value={sessions[item.id] || 0} onChange={e => setSessions({...sessions, [item.id]: Number(e.target.value)})} /></label>
          <label className="block">Ngày lớp ngừng <input type="date" className="ml-2 rounded border p-1" value={stopped[item.id] || ""} onChange={e => setStopped({...stopped, [item.id]: e.target.value})} /></label>
          <label className="block">Giờ lớp ngừng <input type="time" className="ml-2 rounded border p-1" value={stopTime[item.id] || ""} onChange={e => setStopTime({...stopTime, [item.id]: e.target.value})} /></label>
          <label className="block">Bằng chứng (không bắt buộc) <input type="file" accept="image/png,image/jpeg,application/pdf" className="ml-2" onChange={e => { const file = e.target.files?.[0]; if (file) setFiles({...files, [item.id]: file}); }} /></label>
          <button className="block text-accent underline" disabled={!stopped[item.id] || !stopTime[item.id]} onClick={() => estimate(item)}>Ước tính tiền hoàn</button>
          {estimates[item.id] !== undefined && <p>Ước tính: {vnd(estimates[item.id])}. Số tiền thực tế do Admin xét duyệt.</p>}
          {pendingTicket[item.id] ? <button className="rounded bg-accent px-4 py-2 text-white" disabled={!files[item.id] || submitting} onClick={async () => { try { setSubmitting(true); await attachEvidence(item.id, pendingTicket[item.id], files[item.id]); setNotice("Đã đính kèm bằng chứng."); } catch(e) { setError((e as Error).message); } finally { setSubmitting(false); } }}>Đính kèm bằng chứng</button> : !claims[item.id] &&
          <button className="rounded bg-accent px-4 py-2 text-white disabled:opacity-50" disabled={(reason[item.id] || "").trim().length < 10 || !stopped[item.id] || !stopTime[item.id] || submitting} onClick={() => claim(item)}>Gửi yêu cầu</button>}
        </div>
      </article>)}
  </div>;
}

export default function TransactionsPage() {
  return <PrivateArea action="xem giao dịch" next="/transactions"><TransactionsContent /></PrivateArea>;
}
