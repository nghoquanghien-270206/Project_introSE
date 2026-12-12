"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, ChevronLeft, ChevronRight, Landmark, Search, XCircle } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/apiClient";
import { formatVnDateTimeIct, formatVnd } from "@/lib/formatters";
import {
  DEPOSIT_STATUS_UI,
  ENGAGEMENT_STATUS_UI,
  formatPaymentExceptionReason,
  getStatusUi,
  PAYMENT_EXCEPTION_STATUS_UI,
  PAYMENT_STATUS_UI,
  TICKET_STATUS_UI,
} from "@/lib/insuranceStatus";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

type AdminTab = "disputes" | "transactions";
type TransactionsSubTab = "ledger" | "payout_accounts";

interface DisputeQueueRow {
  item_kind: "ticket" | "payment_exception" | "deposit_refund";
  case_id: string;
  engagement_id?: string | null;
  category: string;
  status: string;
  exception_reason?: string | null;
  amount_vnd?: number | null;
  created_at: string;
  summary: string;
}

interface TransactionMonitorRow {
  record_kind: "obligation" | "deposit_refund";
  id: string;
  engagement_id: string;
  kind: string;
  amount_vnd: number;
  status: string;
  open_due_at?: string | null;
  destination_ref?: string | null;
  latest_ledger?: {
    id: string;
    status: string;
    exception_reason?: string | null;
    amount_received_vnd: number;
  } | null;
  exception_disposition?: {
    id: string;
    disposition: string;
    status: string;
    approved_refund_vnd?: number;
    completed_at?: string | null;
  } | null;
}

interface AdminPayoutAccountItem {
  id: string;
  account_id: string;
  tutor_display_name: string;
  bank_code: string;
  bank_name: string;
  account_number_last4: string;
  account_number_ref: string;
  account_holder_name: string;
  verification_status: "pending" | "verified" | "rejected";
  rejection_reason?: string | null;
  reviewed_at?: string | null;
  created_at: string;
}

const ITEM_KIND_LABEL: Record<string, string> = {
  ticket: "Khiếu nại / Bảo hiểm",
  payment_exception: "Ngoại lệ chuyển khoản",
  deposit_refund: "Hoàn cọc dạy thử",
};

const CATEGORY_LABEL: Record<string, string> = {
  insurance: "Bảo hiểm học phí",
  trial_dispute: "Tranh chấp học thử",
  deposit: "Hoàn cọc",
  payment: "Thanh toán",
  general: "Hỗ trợ chung",
};

const TRANSACTION_KIND_LABEL: Record<string, string> = {
  prepaid_fee: "Phí nhận lớp trả trước (30%)",
  postpaid_deposit: "Tiền cọc dạy thử (100.000 ₫)",
  postpaid_fee: "Phí môi giới trả sau (35%)",
  deposit_refund: "Hoàn trả tiền cọc",
  exception: "Giao dịch ngoại lệ",
};

const DISPUTE_FILTER_STATUS_LABELS: Record<string, string> = {
  open: "Chờ thẩm định",
  under_review: "Đang thẩm định",
  awaiting_evidence: "Cần bổ sung",
  pending_review: "Chờ xử lý / hoàn cọc",
  approved: "Đã duyệt · Chờ chuyển hoàn",
  completed: "Đã hoàn tiền",
  closed_no_payout: "Đã xử lý · Không hoàn tiền",
  resolved: "Đã xử lý",
};

const TX_FILTER_STATUS_LABELS: Record<string, string> = {
  pending: "Chờ thanh toán",
  open: "Chờ xác nhận thanh toán",
  paid: "Đã thanh toán",
  expired: "Đã hết hạn",
  exception: "Chờ quản trị viên xử lý",
  cancelled: "Đã hủy",
  pending_review: "Chờ hoàn cọc",
  approved: "Đã duyệt hoàn",
  completed: "Đã hoàn tất",
  closed_no_payout: "Đã xử lý · Không hoàn tiền",
  rejected: "Mất cọc / Bị từ chối",
};

export function AdminDisputeQueue() {
  const searchParams = useSearchParams();
  const initialView = searchParams.get("view") === "transactions" ? "transactions" : "disputes";
  const [activeTab, setActiveTab] = useState<AdminTab>(initialView);
  const [txSubTab, setTxSubTab] = useState<TransactionsSubTab>("ledger");

  const [category, setCategory] = useState("all");
  const [disputeStatus, setDisputeStatus] = useState("all");
  const [txKind, setTxKind] = useState("all");
  const [txStatus, setTxStatus] = useState("");
  const [payoutFilter, setPayoutFilter] = useState<"all" | "pending" | "verified" | "rejected">("pending");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [disputes, setDisputes] = useState<DisputeQueueRow[]>([]);
  const [transactions, setTransactions] = useState<TransactionMonitorRow[]>([]);
  const [payoutAccounts, setPayoutAccounts] = useState<AdminPayoutAccountItem[]>([]);
  const [rejectingAccountId, setRejectingAccountId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    const viewParam = searchParams.get("view");
    if (viewParam === "transactions" || viewParam === "disputes") {
      setActiveTab(viewParam);
      setPage(1);
    }
  }, [searchParams]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      if (activeTab === "transactions" && txSubTab === "payout_accounts") {
        const res = await apiFetch<{ items: AdminPayoutAccountItem[] }>(
          `/api/admin/payout-accounts?status=${encodeURIComponent(payoutFilter)}`,
        );
        setPayoutAccounts(res.items || []);
        setTotal((res.items || []).length);
        return;
      }

      const qs = new URLSearchParams({ page: String(page), page_size: "10" });
      if (search.trim()) qs.set("search", search.trim());

      if (activeTab === "disputes") {
        if (category !== "all") qs.set("category", category);
        if (disputeStatus !== "all") qs.set("status", disputeStatus);
        const res = await apiFetch<{ items: DisputeQueueRow[]; total: number }>(`/api/admin/disputes?${qs.toString()}`);
        setDisputes(res.items || []);
        setTotal(res.total || 0);
      } else {
        qs.set("kind", txKind);
        if (txStatus) qs.set("status", txStatus);
        const res = await apiFetch<{ items: TransactionMonitorRow[]; total: number }>(`/api/admin/transactions?${qs.toString()}`);
        setTransactions(res.items || []);
        setTotal(res.total || 0);
      }
    } catch (err) {
      const message =
        err instanceof ApiClientError ? err.message : "Không thể tải danh sách hồ sơ quản trị. Vui lòng thử lại.";
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  }, [activeTab, category, disputeStatus, page, payoutFilter, search, txKind, txStatus, txSubTab]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleReviewPayoutAccount = async (accountId: string, status: "verified" | "rejected") => {
    if (status === "rejected" && rejectionReason.trim().length < 5) {
      setErrorMsg("Vui lòng nhập lý do từ chối tài khoản tối thiểu 5 ký tự.");
      return;
    }
    setReviewingId(accountId);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      await apiFetch(`/api/admin/payout-accounts/${encodeURIComponent(accountId)}/review`, {
        method: "POST",
        body: {
          status,
          rejection_reason: status === "rejected" ? rejectionReason.trim() : undefined,
        },
      });
      setRejectingAccountId(null);
      setRejectionReason("");
      setSuccessMsg(
        status === "verified"
          ? "Đã xác minh tài khoản nhận hoàn của gia sư."
          : "Đã từ chối tài khoản nhận hoàn kèm lý do phản hồi.",
      );
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Không thể cập nhật trạng thái tài khoản nhận hoàn.");
    } finally {
      setReviewingId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / 10));

  return (
    <section className="w-full py-4 sm:py-5 tb-page-enter">
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h1 className="text-xl sm:text-2xl font-extrabold leading-tight tracking-[-0.02em] text-[var(--ink)]">
          {activeTab === "transactions" ? "Quản trị giao dịch" : "Bảo hiểm & tranh chấp"}
        </h1>
        <Button type="button" variant="secondary" onClick={() => void loadData()} disabled={loading}>
          Làm mới dữ liệu
        </Button>
      </div>

      {errorMsg ? (
        <Alert type="error" className="mb-6">
          <span>{errorMsg}</span>
        </Alert>
      ) : null}

      {successMsg ? (
        <Alert type="success" className="mb-6">
          <span>{successMsg}</span>
        </Alert>
      ) : null}

      {activeTab === "disputes" ? (
        <div className="space-y-4">
          <Card className="p-4 space-y-3">
            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <label htmlFor="admin-dispute-search" className="mb-1 block text-sm font-bold text-[var(--ink)]">
                  Tìm mã hồ sơ hoặc nội dung
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[var(--muted)]" aria-hidden="true" />
                  <input
                    id="admin-dispute-search"
                    type="search"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Nhập mã hồ sơ, mã lớp hoặc tóm tắt..."
                    className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] pl-9 pr-3 text-base sm:text-sm text-[var(--ink)]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="admin-dispute-category" className="mb-1 block text-sm font-bold text-[var(--ink)]">
                  Phân loại hồ sơ
                </label>
                <select
                  id="admin-dispute-category"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setPage(1);
                  }}
                  className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-base sm:text-sm text-[var(--ink)]"
                >
                  <option value="all">Tất cả phân loại</option>
                  <option value="insurance">Bảo hiểm học phí</option>
                  <option value="trial_dispute">Tranh chấp học thử</option>
                  <option value="deposit">Hoàn cọc</option>
                  <option value="payment">Ngoại lệ thanh toán</option>
                  <option value="general">Hỗ trợ chung</option>
                </select>
              </div>

              <div>
                <label htmlFor="admin-dispute-status" className="mb-1 block text-sm font-bold text-[var(--ink)]">
                  Trạng thái xử lý
                </label>
                <select
                  id="admin-dispute-status"
                  value={disputeStatus}
                  onChange={(e) => {
                    setDisputeStatus(e.target.value);
                    setPage(1);
                  }}
                  className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-base sm:text-sm text-[var(--ink)]"
                >
                  <option value="all">Tất cả trạng thái</option>
                  <option value="open">Chờ thẩm định</option>
                  <option value="under_review">Đang thẩm định</option>
                  <option value="awaiting_evidence">Cần bổ sung</option>
                  <option value="pending_review">Chờ xử lý / hoàn cọc</option>
                  <option value="approved">Đã duyệt · Chờ chuyển hoàn</option>
                  <option value="completed">Đã hoàn tiền</option>
                  <option value="closed_no_payout">Đã xử lý · Không hoàn tiền</option>
                  <option value="resolved">Đã xử lý</option>
                </select>
              </div>
            </div>
            {(search || category !== "all" || disputeStatus !== "all") && (
              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-3 text-sm">
                <span className="font-bold text-[var(--muted)]">Bộ lọc đang áp dụng:</span>
                {search ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setPage(1);
                    }}
                    className="tb-tab-btn inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--soft)] px-3 py-1 text-sm text-[var(--ink)]"
                  >
                    Từ khóa: {search} ×
                  </button>
                ) : null}
                {category !== "all" ? (
                  <button
                    type="button"
                    onClick={() => {
                      setCategory("all");
                      setPage(1);
                    }}
                    className="tb-tab-btn inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--soft)] px-3 py-1 text-sm text-[var(--ink)]"
                  >
                    Phân loại: {CATEGORY_LABEL[category] ?? category} ×
                  </button>
                ) : null}
                {disputeStatus !== "all" ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDisputeStatus("all");
                      setPage(1);
                    }}
                    className="tb-tab-btn inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--soft)] px-3 py-1 text-sm text-[var(--ink)]"
                  >
                    Trạng thái: {DISPUTE_FILTER_STATUS_LABELS[disputeStatus] ?? disputeStatus} ×
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setCategory("all");
                    setDisputeStatus("all");
                    setPage(1);
                  }}
                  className="tb-tab-btn inline-flex min-h-[44px] items-center rounded-lg border border-[var(--line)] px-3 py-1.5 text-sm font-bold text-[var(--accent)] hover:bg-[var(--soft)]"
                >
                  Xóa bộ lọc
                </button>
              </div>
            )}
          </Card>

          {loading ? (
            <div className="space-y-3" aria-busy="true">
              <div className="tb-skeleton h-24 rounded-[var(--radius-card)]" />
              <div className="tb-skeleton h-24 rounded-[var(--radius-card)]" />
            </div>
          ) : disputes.length === 0 ? (
            <Card>
              <p className="text-[15px] text-[var(--muted)]">Chưa có hồ sơ tranh chấp hoặc hoàn tiền nào khớp bộ lọc.</p>
            </Card>
          ) : (
            <div className="space-y-3 tb-stagger-grid">
              {disputes.map((row) => {
                const statusMeta =
                  row.item_kind === "deposit_refund"
                    ? getStatusUi(DEPOSIT_STATUS_UI, row.status)
                    : row.item_kind === "payment_exception"
                      ? getStatusUi(PAYMENT_EXCEPTION_STATUS_UI, row.status)
                      : getStatusUi(TICKET_STATUS_UI, row.status);
                return (
                  <Card key={`${row.item_kind}-${row.case_id}`} className="tb-card-hover flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                        <span className="text-sm font-bold text-[var(--accent)]">
                          {ITEM_KIND_LABEL[row.item_kind] ?? row.item_kind}
                        </span>
                        <span className="text-sm text-[var(--muted)]">
                          · {CATEGORY_LABEL[row.category] ?? row.category}
                        </span>
                      </div>
                      <p className="text-[15px] font-bold text-[var(--ink)]">{row.summary || "Hồ sơ chờ kiểm tra"}</p>
                      {(row.item_kind === "payment_exception" || row.exception_reason) ? (
                        <p className="text-sm font-bold text-[var(--error)]">
                          Lý do ngoại lệ: {formatPaymentExceptionReason(row.exception_reason)}
                        </p>
                      ) : null}
                      <p className="text-sm text-[var(--muted)] tb-tabular">
                        Mã hồ sơ: <span className="font-mono">{row.case_id.slice(0, 8)}</span>
                        {row.amount_vnd != null ? ` · Giá trị liên quan: ${formatVnd(row.amount_vnd)}` : ""}
                        {` · Tạo lúc ${formatVnDateTimeIct(row.created_at)}`}
                      </p>
                    </div>
                    <Link
                      href={`/admin/disputes/${row.case_id}?kind=${row.item_kind}`}
                      className="inline-flex min-h-[44px] shrink-0 items-center justify-center rounded-[var(--radius-control)] bg-[var(--ink)] px-4 py-2 text-[14px] font-bold text-white hover:opacity-90"
                    >
                      Mở hồ sơ thẩm định
                    </Link>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {activeTab === "transactions" ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setTxSubTab("ledger");
                setErrorMsg("");
                setSuccessMsg("");
              }}
              className={`tb-tab-btn min-h-[44px] rounded-full px-4 py-1.5 text-sm font-bold border ${
                txSubTab === "ledger"
                  ? "bg-[var(--ink)] text-white border-[var(--ink)]"
                  : "bg-[var(--surface)] text-[var(--ink)] border-[var(--line)] hover:bg-[var(--soft)]"
              }`}
            >
              Danh sách dòng tiền &amp; nghĩa vụ
            </button>
            <button
              type="button"
              onClick={() => {
                setTxSubTab("payout_accounts");
                setErrorMsg("");
                setSuccessMsg("");
              }}
              className={`tb-tab-btn inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-4 py-1.5 text-sm font-bold border ${
                txSubTab === "payout_accounts"
                  ? "bg-[var(--ink)] text-white border-[var(--ink)]"
                  : "bg-[var(--surface)] text-[var(--ink)] border-[var(--line)] hover:bg-[var(--soft)]"
              }`}
            >
              <Landmark className="h-3.5 w-3.5" aria-hidden="true" />
              Tài khoản nhận hoàn của gia sư
            </button>
          </div>

          {txSubTab === "payout_accounts" ? (
            <div className="space-y-4">
              <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[16px] font-bold text-[var(--ink)]">Xác minh tài khoản ngân hàng nhận hoàn của gia sư</h2>
                  <p className="text-sm text-[var(--muted)]">
                    Đối chiếu tên chủ tài khoản khớp với hồ sơ gia sư trước khi phê duyệt để mở khóa phương án Trả sau và hoàn cọc.
                  </p>
                </div>
                <div>
                  <label htmlFor="payout-account-filter" className="sr-only">
                    Lọc trạng thái tài khoản nhận hoàn
                  </label>
                  <select
                    id="payout-account-filter"
                    value={payoutFilter}
                    onChange={(e) => setPayoutFilter(e.target.value as "all" | "pending" | "verified" | "rejected")}
                    className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] font-bold text-[var(--ink)]"
                  >
                    <option value="pending">Chờ duyệt</option>
                    <option value="verified">Đã xác minh</option>
                    <option value="rejected">Bị từ chối</option>
                    <option value="all">Tất cả</option>
                  </select>
                </div>
              </Card>

              {loading ? (
                <div className="space-y-3" aria-busy="true">
                  <div className="tb-skeleton h-20 rounded-[var(--radius-card)]" />
                </div>
              ) : payoutAccounts.length === 0 ? (
                <Card>
                  <p className="text-[15px] text-[var(--muted)]">Không có tài khoản nhận hoàn nào trong bộ lọc này.</p>
                </Card>
              ) : (
                <div className="space-y-3 tb-stagger-grid">
                  {payoutAccounts.map((acc) => {
                    const badge =
                      acc.verification_status === "verified"
                        ? { variant: "success" as const, label: "Đã xác minh" }
                        : acc.verification_status === "rejected"
                          ? { variant: "error" as const, label: "Bị từ chối" }
                          : { variant: "warning" as const, label: "Chờ duyệt" };
                    return (
                      <Card key={acc.id} className="tb-card-hover space-y-3">
                        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant={badge.variant}>{badge.label}</Badge>
                              <strong className="text-[15px] text-[var(--ink)]">
                                {acc.tutor_display_name || "Gia sư TutorBridge"}
                              </strong>
                            </div>
                            <p className="text-[14px] text-[var(--ink)] tb-tabular">
                              Ngân hàng: <strong>{acc.bank_name} ({acc.bank_code})</strong> · Số TK:{" "}
                              <strong className="font-mono">{acc.account_number_ref || `****${acc.account_number_last4}`}</strong> · Chủ TK:{" "}
                              <strong>{acc.account_holder_name}</strong>
                            </p>
                            {acc.rejection_reason ? (
                              <p className="text-sm font-bold text-[var(--error)]">Lý do từ chối: {acc.rejection_reason}</p>
                            ) : null}
                            <p className="text-sm text-[var(--muted)] tb-tabular">
                              Gửi lúc {formatVnDateTimeIct(acc.created_at)}
                            </p>
                          </div>

                          {acc.verification_status === "pending" ? (
                            <div className="flex flex-wrap gap-2">
                              <Button
                                type="button"
                                loading={reviewingId === acc.id}
                                onClick={() => void handleReviewPayoutAccount(acc.id, "verified")}
                              >
                                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                                Xác minh tài khoản
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                disabled={reviewingId === acc.id}
                                onClick={() => {
                                  setRejectingAccountId(rejectingAccountId === acc.id ? null : acc.id);
                                  setRejectionReason("");
                                }}
                              >
                                <XCircle className="h-4 w-4" aria-hidden="true" />
                                Từ chối
                              </Button>
                            </div>
                          ) : null}
                        </div>

                        {rejectingAccountId === acc.id ? (
                          <div className="rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--soft)] p-3 space-y-2">
                            <label htmlFor={`reject-reason-${acc.id}`} className="block text-sm font-bold text-[var(--ink)]">
                              Lý do từ chối gửi gia sư <span className="text-[var(--error)]">*</span>
                            </label>
                            <input
                              id={`reject-reason-${acc.id}`}
                              type="text"
                              value={rejectionReason}
                              onChange={(e) => setRejectionReason(e.target.value)}
                              placeholder="Ví dụ: Tên chủ tài khoản không khớp với họ tên trên CCCD..."
                              className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-base sm:text-sm"
                            />
                            <div className="flex flex-wrap gap-2">
                              <Button
                                type="button"
                                loading={reviewingId === acc.id}
                                onClick={() => void handleReviewPayoutAccount(acc.id, "rejected")}
                              >
                                Xác nhận từ chối
                              </Button>
                              <Button
                                type="button"
                                variant="secondary"
                                onClick={() => {
                                  setRejectingAccountId(null);
                                  setRejectionReason("");
                                }}
                              >
                                Hủy
                              </Button>
                            </div>
                          </div>
                        ) : null}
                      </Card>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <>
              <Card className="p-4">
                <div className="grid gap-3 md:grid-cols-3">
                  <div>
                    <label htmlFor="admin-tx-search" className="mb-1 block text-sm font-bold text-[var(--ink)]">
                      Tìm mã giao dịch hoặc mã lớp
                    </label>
                    <input
                      id="admin-tx-search"
                      type="search"
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value);
                        setPage(1);
                      }}
                      placeholder="Nhập mã giao dịch hoặc mã lớp..."
                      className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-base sm:text-sm text-[var(--ink)]"
                    />
                  </div>

                  <div>
                    <label htmlFor="admin-tx-kind" className="mb-1 block text-sm font-bold text-[var(--ink)]">
                      Loại giao dịch
                    </label>
                    <select
                      id="admin-tx-kind"
                      value={txKind}
                      onChange={(e) => {
                        setTxKind(e.target.value);
                        setPage(1);
                      }}
                      className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-base sm:text-sm text-[var(--ink)]"
                    >
                      <option value="all">Tất cả giao dịch</option>
                      <option value="prepaid_fee">Phí nhận lớp trả trước</option>
                      <option value="postpaid_deposit">Tiền cọc dạy thử</option>
                      <option value="postpaid_fee">Phí môi giới trả sau</option>
                      <option value="deposit_refund">Hoàn cọc thủ công</option>
                      <option value="exception">Giao dịch ngoại lệ</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="admin-tx-status" className="mb-1 block text-sm font-bold text-[var(--ink)]">
                      Trạng thái
                    </label>
                    <select
                      id="admin-tx-status"
                      value={txStatus}
                      onChange={(e) => {
                        setTxStatus(e.target.value);
                        setPage(1);
                      }}
                      className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-base sm:text-sm text-[var(--ink)]"
                    >
                      <option value="">Tất cả trạng thái</option>
                      <option value="pending">Chờ thanh toán</option>
                      <option value="open">Chờ xác nhận thanh toán</option>
                      <option value="paid">Đã thanh toán</option>
                      <option value="expired">Đã hết hạn</option>
                      <option value="exception">Chờ quản trị viên xử lý</option>
                      <option value="cancelled">Đã hủy</option>
                      <option value="pending_review">Chờ hoàn cọc</option>
                      <option value="approved">Đã duyệt hoàn</option>
                      <option value="completed">Đã hoàn tất</option>
                      <option value="rejected">Mất cọc / Bị từ chối</option>
                    </select>
                  </div>
                </div>
                {(search || txKind !== "all" || txStatus !== "") && (
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[var(--line)] pt-3 text-sm">
                    <span className="font-bold text-[var(--muted)]">Bộ lọc đang áp dụng:</span>
                    {search ? (
                      <button
                        type="button"
                        onClick={() => {
                          setSearch("");
                          setPage(1);
                        }}
                        className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--soft)] px-3 py-1 text-sm text-[var(--ink)]"
                      >
                        Từ khóa: {search} ×
                      </button>
                    ) : null}
                    {txKind !== "all" ? (
                      <button
                        type="button"
                        onClick={() => {
                          setTxKind("all");
                          setPage(1);
                        }}
                        className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--soft)] px-3 py-1 text-sm text-[var(--ink)]"
                      >
                        Loại: {TRANSACTION_KIND_LABEL[txKind] ?? txKind} ×
                      </button>
                    ) : null}
                    {txStatus !== "" ? (
                      <button
                        type="button"
                        onClick={() => {
                          setTxStatus("");
                          setPage(1);
                        }}
                        className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1 rounded-full border border-[var(--line)] bg-[var(--soft)] px-3 py-1 text-sm text-[var(--ink)]"
                      >
                        Trạng thái: {TX_FILTER_STATUS_LABELS[txStatus] ?? txStatus} ×
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => {
                        setSearch("");
                        setTxKind("all");
                        setTxStatus("");
                        setPage(1);
                      }}
                      className="inline-flex min-h-[44px] items-center rounded-lg border border-[var(--line)] px-3 py-1.5 text-sm font-bold text-[var(--accent)] hover:bg-[var(--soft)]"
                    >
                      Xóa bộ lọc
                    </button>
                  </div>
                )}
              </Card>

              {loading ? (
                <div className="space-y-3" aria-busy="true">
                  <div className="tb-skeleton h-20 rounded-[var(--radius-card)]" />
                  <div className="tb-skeleton h-20 rounded-[var(--radius-card)]" />
                </div>
              ) : transactions.length === 0 ? (
                <Card>
                  <p className="text-[15px] text-[var(--muted)]">Chưa có bản ghi giao dịch phù hợp bộ lọc hiện tại.</p>
                </Card>
              ) : (
                <div className="space-y-3 tb-stagger-grid">
                  {transactions.map((item) => {
                    const excDisp = item.exception_disposition ?? null;
                    const statusMeta =
                      item.record_kind === "deposit_refund"
                        ? getStatusUi(DEPOSIT_STATUS_UI, item.status)
                        : excDisp
                          ? getStatusUi(PAYMENT_EXCEPTION_STATUS_UI, excDisp.status)
                          : getStatusUi(PAYMENT_STATUS_UI, item.status) || getStatusUi(ENGAGEMENT_STATUS_UI, item.status);
                    const ledgerExcId =
                      item.latest_ledger && item.latest_ledger.status === "exception" ? item.latest_ledger.id : null;
                    return (
                      <Card key={`${item.record_kind}-${item.id}`} className="tb-card-hover flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                            <span className="text-[14px] font-bold text-[var(--ink)]">
                              {TRANSACTION_KIND_LABEL[item.kind] ?? item.kind}
                            </span>
                          </div>
                          <p className="text-[14px] text-[var(--ink)] tb-tabular">
                            Số tiền: <strong>{formatVnd(item.amount_vnd)}</strong>
                            {item.open_due_at ? ` · Hạn: ${formatVnDateTimeIct(item.open_due_at)}` : ""}
                            {item.destination_ref ? ` · Tài khoản đích: ${item.destination_ref}` : ""}
                          </p>
                          <p className="text-sm text-[var(--muted)] tb-tabular">
                            Mã lớp: <span className="font-mono">{item.engagement_id.slice(0, 8)}</span>
                          </p>
                          {item.latest_ledger?.status === "exception" ? (
                            <p className={`text-sm font-bold ${excDisp ? "text-[var(--muted)]" : "text-[var(--error)]"}`}>
                              Lý do ngoại lệ: {formatPaymentExceptionReason(item.latest_ledger.exception_reason)}
                            </p>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {item.record_kind === "deposit_refund" ? (
                            <Link
                              href={`/admin/disputes/${item.id}?kind=deposit_refund`}
                              className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--ink)] px-3.5 py-2 text-[14px] font-bold text-[var(--ink)] hover:bg-[var(--surface-muted)]"
                            >
                              Xem hồ sơ hoàn cọc
                            </Link>
                          ) : ledgerExcId ? (
                            excDisp ? (
                              <Link
                                href={`/admin/disputes/${ledgerExcId}?kind=payment_exception`}
                                className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] border border-[var(--ink)] px-3.5 py-2 text-[14px] font-bold text-[var(--ink)] hover:bg-[var(--surface-muted)]"
                              >
                                Xem hồ sơ ngoại lệ
                              </Link>
                            ) : (
                              <Link
                                href={`/admin/disputes/${ledgerExcId}?kind=payment_exception`}
                                className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] bg-[var(--error)] px-3.5 py-2 text-[14px] font-bold text-white"
                              >
                                Xử lý ngoại lệ
                              </Link>
                            )
                          ) : null}
                        </div>
                      </Card>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      ) : null}

      {!(activeTab === "transactions" && txSubTab === "payout_accounts") && total > 10 ? (
        <div className="mt-6 flex items-center justify-between border-t border-[var(--line)] pt-4">
          <p className="text-[14px] text-[var(--muted)] tb-tabular">
            Trang {page} / {totalPages} ({total} hồ sơ)
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              <ChevronLeft className="mr-1 h-4 w-4" aria-hidden="true" />
              Trước
            </Button>
            <Button type="button" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Sau
              <ChevronRight className="ml-1 h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
