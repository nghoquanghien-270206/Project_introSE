"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { insuranceApi, vnd } from "@/lib/insuranceApi";
import { supabase } from "@/lib/supabase";

type AdminData = Record<string, Array<Record<string, string | number>>>;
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
  useEffect(() => {
    if (view !== "transactions" && view !== "disputes") return;
    let live = true;
    setLoading(true);
    insuranceApi<AdminData>(`/api/admin/${view}`).then(value => { if (live) setData(value); })
      .catch(e => { if (live) setError(e.message); }).finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
  }, [view]);
  if (view !== "transactions" && view !== "disputes") return <main className="min-h-[calc(100vh-64px)]" />;
  async function decide(ticketId: string) {
    if (!window.confirm("Xác nhận ghi quyết định? Quyết định đã ghi không thể đổi.")) return;
    try {
      setError("");
      await insuranceApi(`/api/admin/disputes/${ticketId}/decisions`, { method: "POST", body: JSON.stringify({
        outcome: outcome[ticketId], reason: reason[ticketId],
      })});
      setNotice("Đã lưu quyết định. Tải lại trang để xem danh sách mới.");
    } catch (e) { setError((e as Error).message); }
  }
  async function createPayout(decisionId: string) {
    if (!window.confirm("Tạo khoản chi từ số tiền đã được hệ thống tính?")) return;
    try {
      setError("");
      await insuranceApi("/api/admin/payouts", { method: "POST", body: JSON.stringify({ decision_id: decisionId }) });
      setNotice("Đã tạo khoản chi. Tải lại trang để xem trạng thái.");
    } catch (e) { setError((e as Error).message); }
  }
  async function settle(kind: "payouts" | "deposit-refunds", id: string) {
    const file = proofs[id];
    if (!file || !["application/pdf", "image/png", "image/jpeg"].includes(file.type) || file.size > 10 * 1024 * 1024) return setError("Chọn chứng từ PDF/JPG/PNG không quá 10 MB.");
    if (!window.confirm("Chỉ xác nhận sau khi đã chuyển tiền thực tế. Tiếp tục?")) return;
    try {
      setError("");
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Phiên đăng nhập đã hết hạn.");
      const path = `${user.id}/${crypto.randomUUID()}_${file.name.replace(/[^a-zA-Z0-9.-]/g, "_")}`;
      const upload = await supabase.storage.from("insurance-evidence").upload(path, file, { upsert: false });
      if (upload.error) throw new Error("Không tải được chứng từ.");
      await insuranceApi(`/api/admin/${kind}/${id}`, { method: "PATCH", body: JSON.stringify({
        status: "completed", transfer_reference: references[id], proof_storage_path: path,
        completed_at: new Date().toISOString(),
      })});
      setNotice("Đã ghi nhận chuyển tiền và chứng từ. Tải lại trang để cập nhật.");
    } catch (e) { setError((e as Error).message); }
  }
  return <div className="py-10 space-y-5"><h1 className="text-3xl font-bold">{view === "transactions" ? "Giao dịch" : "Tranh chấp và hoàn phí"}</h1>
    {notice && <p role="status">{notice}</p>}
    {loading ? <p>Đang tải dữ liệu…</p> : error ? <p role="alert">{error}</p> : data && Object.entries(data).map(([table, records]) =>
      <section key={table} className="rounded-xl border border-gold-line p-5"><h2 className="text-lg font-bold">{table} ({records.length})</h2>
        {records.length === 0 ? <p>Chưa có dữ liệu.</p> : records.map((item, index) =>
          <div key={String(item.id || index)} className="border-t py-2 text-sm">
            <p>Mã: {String(item.id || "")} · Trạng thái: {String(item.status || item.outcome || "")}</p>
            {typeof item.amount_vnd === "number" && <p>Số tiền: {vnd(item.amount_vnd)}</p>}
            {typeof item.description === "string" && <p>{item.description}</p>}
            {table === "support_tickets" && typeof item.id === "string" && <div className="mt-2 flex flex-wrap gap-2">
              <select className="rounded border p-2" aria-label="Quyết định" value={outcome[item.id] || ""} onChange={e => setOutcome({...outcome, [String(item.id)]: e.target.value})}>
                <option value="">Chọn quyết định</option><option value="approve_insurance_refund">Duyệt bảo hiểm</option>
                <option value="approve_deposit_refund">Duyệt hoàn cọc</option><option value="reject">Từ chối</option><option value="no_payout">Không chi hoàn</option>
              </select>
              <input className="rounded border p-2" placeholder="Lý do quyết định" value={reason[item.id] || ""} onChange={e => setReason({...reason, [String(item.id)]: e.target.value})} />
              <button className="rounded bg-accent px-3 text-white disabled:opacity-50" disabled={!outcome[item.id] || (reason[item.id] || "").length < 5} onClick={() => decide(String(item.id))}>Ghi quyết định</button>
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
