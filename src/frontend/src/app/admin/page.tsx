"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { insuranceApi, statusLabel, vnd } from "@/lib/insuranceApi";
import { supabase } from "@/lib/supabase";
import { Dialog } from "@/components/ui/Dialog";

type AdminData = Record<string, Array<Record<string, string | number>>>;
const tableNames: Record<string, string> = { support_tickets: "Yêu cầu hỗ trợ", insurance_claims: "Hồ sơ bảo hiểm",
  ticket_evidence: "Bằng chứng", arbitration_decisions: "Quyết định", payouts: "Khoản chi hoàn",
  payment_obligations: "Khoản phải thu", payment_ledger: "Thanh toán đã đối soát", deposit_refunds: "Hoàn tiền cọc" };
function AdminContent() {
  const view = useSearchParams().get("view");
  const [data, setData] = useState<AdminData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reason, setReason] = useState<Record<string, string>>({});
  const [outcome, setOutcome] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [references, setReferences] = useState<Record<string, string>>({});
  const [proofs, setProofs] = useState<Record<string, File>>({});
  const [confirmAction, setConfirmAction] = useState<null | (() => Promise<void>)>(null);
  const [submitting, setSubmitting] = useState(false);
  async function reload() {
    if (view === "transactions" || view === "disputes") setData(await insuranceApi<AdminData>(`/api/admin/${view}`));
  }
  useEffect(() => {
    if (view !== "transactions" && view !== "disputes") return;
    let live = true;
    setError(""); setNotice(""); setData(null);
    setLoading(true);
    insuranceApi<AdminData>(`/api/admin/${view}`).then(value => { if (live) setData(value); })
      .catch(e => { if (live) setError(e.message); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [view]);
  if (view !== "transactions" && view !== "disputes") return <main className="min-h-[calc(100vh-64px)]" />;
  async function decide(ticketId: string) {
    setConfirmAction(() => async () => {
    try {
      setError(""); setSubmitting(true);
      await insuranceApi(`/api/admin/disputes/${ticketId}/decisions`, { method: "POST", body: JSON.stringify({
        outcome: outcome[ticketId], reason: reason[ticketId],
      })});
      await reload(); setNotice("Đã lưu quyết định.");
    } catch (e) { setError((e as Error).message); } finally { setSubmitting(false); setConfirmAction(null); }
    });
  }
  async function createPayout(decisionId: string) {
    setConfirmAction(() => async () => {
    try {
      setError(""); setSubmitting(true);
      await insuranceApi("/api/admin/payouts", { method: "POST", body: JSON.stringify({ decision_id: decisionId }) });
      await reload(); setNotice("Đã tạo khoản chi.");
    } catch (e) { setError((e as Error).message); } finally { setSubmitting(false); setConfirmAction(null); }
    });
  }
  async function settle(kind: "payouts" | "deposit-refunds", id: string) {
    const file = proofs[id];
    if (!file || !["application/pdf", "image/png", "image/jpeg"].includes(file.type) || file.size > 10 * 1024 * 1024) return setError("Chọn chứng từ PDF/JPG/PNG không quá 10 MB.");
    setConfirmAction(() => async () => {
    try {
      setError(""); setSubmitting(true);
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Phiên đăng nhập đã hết hạn.");
      const path = `${user.id}/${crypto.randomUUID()}_${file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
      const upload = await supabase.storage.from("insurance-evidence").upload(path, file, { upsert: false });
      if (upload.error) throw new Error("Không tải được chứng từ.");
      await insuranceApi(`/api/admin/${kind}/${id}`, { method: "PATCH", body: JSON.stringify({
        status: "completed", transfer_reference: references[id], proof_storage_path: path,
        completed_at: new Date().toISOString(),
      })});
      await reload(); setNotice("Đã ghi nhận chuyển tiền và chứng từ.");
    } catch (e) { setError((e as Error).message); } finally { setSubmitting(false); setConfirmAction(null); }
    });
  }
  async function viewEvidence(path: string) {
    const { data: signed, error: storageError } = await supabase.storage.from("insurance-evidence").createSignedUrl(path, 60);
    if (storageError || !signed?.signedUrl) return setError("Không mở được bằng chứng riêng tư.");
    window.open(signed.signedUrl, "_blank", "noopener,noreferrer");
  }
  return <div className="py-10 space-y-5"><h1 className="text-3xl font-bold">{view === "transactions" ? "Giao dịch" : "Tranh chấp và hoàn phí"}</h1>
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert" className="text-red-700">{error}</p>}
    {loading ? <p>Đang tải dữ liệu…</p> : data && Object.entries(data).map(([table, records]) =>
      <section key={table} className="rounded-xl border border-gold-line p-5"><h2 className="text-lg font-bold">{tableNames[table] || table} ({records.length})</h2>
        {records.length === 0 ? <p>Chưa có dữ liệu.</p> : records.map((item, index) =>
          <div key={String(item.id || index)} className="border-t py-2 text-sm">
            <p>Hồ sơ {index + 1} · {statusLabel(String(item.status || item.outcome || ""))}</p>
            {(["amount_vnd", "amount_due_vnd", "amount_received_vnd", "approved_amount_vnd", "calculated_refund_vnd"] as const).map(key => typeof item[key] === "number" && <p key={key}>Số tiền: {vnd(Number(item[key]))}</p>)}
            {typeof item.description === "string" && <p>{item.description}</p>}
            {table === "ticket_evidence" && typeof item.storage_path === "string" && <button className="text-accent underline" onClick={() => void viewEvidence(String(item.storage_path))}>Xem bằng chứng riêng tư</button>}
            {table === "support_tickets" && typeof item.id === "string" && <div className="mt-2 flex flex-wrap gap-2">
              <select className="rounded border p-2" aria-label="Quyết định" value={outcome[item.id] || ""} onChange={e => setOutcome({...outcome, [String(item.id)]: e.target.value})}>
                <option value="">Chọn quyết định</option><option value="approve_insurance_refund">Duyệt bảo hiểm</option>
                <option value="approve_deposit_refund">Duyệt hoàn cọc</option><option value="reject">Từ chối</option><option value="no_payout">Không chi hoàn</option>
              </select>
              <input className="rounded border p-2" placeholder="Lý do gửi các bên" value={reason[item.id] || ""} onChange={e => setReason({...reason, [String(item.id)]: e.target.value})} />
              <button className="rounded bg-accent px-3 text-white disabled:opacity-50" disabled={submitting || !outcome[item.id] || (reason[item.id] || "").length < 5} onClick={() => decide(String(item.id))}>Ghi quyết định</button>
            </div>}
            {table === "arbitration_decisions" && typeof item.id === "string" && String(item.outcome).startsWith("approve_") &&
              <button className="mt-2 rounded bg-accent px-3 py-2 text-white" onClick={() => createPayout(String(item.id))}>Tạo khoản chi</button>}
            {(table === "payouts" || table === "deposit_refunds") && typeof item.id === "string" && item.status !== "completed" &&
              <div className="mt-2 flex flex-wrap gap-2">
                <input className="rounded border p-2" placeholder="Mã giao dịch ngân hàng" value={references[item.id] || ""} onChange={e => setReferences({...references, [String(item.id)]: e.target.value})} />
                <input type="file" accept="image/png,image/jpeg,application/pdf" onChange={e => { const file=e.target.files?.[0]; if (file) setProofs({...proofs, [String(item.id)]: file}); }} />
                <button className="rounded bg-accent px-3 py-2 text-white disabled:opacity-50" disabled={!references[item.id] || !proofs[item.id]} onClick={() => settle(table === "payouts" ? "payouts" : "deposit-refunds", String(item.id))}>Xác nhận đã chuyển tiền</button>
              </div>}
          </div>)}
      </section>)}
    {confirmAction && <Dialog title="Xác nhận thao tác quản trị" onClose={() => setConfirmAction(null)}><p>Kiểm tra kỹ thông tin trước khi xác nhận. Quyết định và giao dịch đã hoàn tất không thể tự sửa lại.</p><div className="mt-4 flex gap-3"><button onClick={() => setConfirmAction(null)}>Quay lại</button><button className="rounded bg-accent px-4 py-2 text-white" disabled={submitting} onClick={() => void confirmAction()}>{submitting ? "Đang xử lý…" : "Xác nhận"}</button></div></Dialog>}
    </div>;
}

export default function AdminPage() {
  return (
    <Suspense fallback={null}>
      <PrivateArea action="vào trang quản trị" next="/admin" admin>
        <AdminContent />
      </PrivateArea>
    </Suspense>
  );
}
