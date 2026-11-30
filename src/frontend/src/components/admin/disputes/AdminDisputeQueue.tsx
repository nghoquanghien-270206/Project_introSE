"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeftRight, ChevronLeft, ChevronRight, FileCheck2, Search, ShieldAlert } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/apiClient";
import { formatVnDateTimeIct, formatVnd } from "@/lib/formatters";
import {
  DEPOSIT_STATUS_UI,
  ENGAGEMENT_STATUS_UI,
  getStatusUi,
  PAYMENT_STATUS_UI,
  TICKET_STATUS_UI,
} from "@/lib/insuranceStatus";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

type AdminTab = "disputes" | "transactions" | "verification";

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
  schedule_change: "Thay đổi lịch dạy",
  payment: "Thanh toán",
  general: "Hỗ trợ chung",
};

const TRANSACTION_KIND_LABEL: Record<string, string> = {
  prepaid_fee: "Phí nhận lớp trả trước (30%)",
  postpaid_deposit: "Tiền cọc dạy thử (100.000 ₫)",
  postpaid_fee: "Phí môi giới trả sau (35%)",
  deposit_refund: "Hoàn trả tiền cọc",
};

export function AdminDisputeQueue() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const initialView = (searchParams.get("view") as AdminTab) || "disputes";
  const [activeTab, setActiveTab] = useState<AdminTab>(
    initialView === "transactions" || initialView === "verification" ? initialView : "disputes",
  );

  const [category, setCategory] = useState("all");
  const [disputeStatus, setDisputeStatus] = useState("all");
  const [txKind, setTxKind] = useState("all");
  const [txStatus, setTxStatus] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [disputes, setDisputes] = useState<DisputeQueueRow[]>([]);
  const [transactions, setTransactions] = useState<TransactionMonitorRow[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    const viewParam = searchParams.get("view");
    if (viewParam === "transactions" || viewParam === "verification" || viewParam === "disputes") {
      setActiveTab(viewParam);
      setPage(1);
    }
  }, [searchParams]);

  const switchTab = (tab: AdminTab) => {
    setActiveTab(tab);
    setPage(1);
    setErrorMsg("");
    router.replace(`/admin?view=${tab}`);
  };

  const loadData = useCallback(async () => {
    if (activeTab === "verification") {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg("");
    try {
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
  }, [activeTab, category, disputeStatus, page, search, txKind, txStatus]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const totalPages = Math.max(1, Math.ceil(total / 10));

  return (
    <section className="mx-auto w-full max-w-[1200px] px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[12px] font-bold uppercase tracking-[0.06em] text-[var(--accent)]">
            Trung tâm điều phối &amp; thẩm định
          </p>
          <h1 className="mt-1 text-[28px] font-extrabold leading-tight tracking-[-0.02em] text-[var(--ink)]">
            Quản trị giao dịch, bảo hiểm &amp; tranh chấp
          </h1>
          <p className="mt-1 text-[15px] text-[var(--muted)]">
            Theo dõi dòng tiền, thẩm định khiếu nại, xử lý ngoại lệ chuyển khoản và xác nhận chi hoàn thủ công.
          </p>
        </div>
        <Button type="button" variant="secondary" onClick={() => void loadData()} disabled={loading}>
          Làm mới dữ liệu
        </Button>
      </div>

      {/* Tab Navigation */}
      <div role="tablist" aria-label="Phân khu quản trị" className="mb-6 flex flex-wrap gap-2 border-b border-[var(--line)] pb-3">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "disputes"}
          onClick={() => switchTab("disputes")}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-control)] px-4 py-2 text-[14px] font-bold transition-colors duration-[var(--motion-micro)] ${
            activeTab === "disputes"
              ? "bg-[var(--accent)] text-white"
              : "border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink)]"
          }`}
        >
          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          Hàng đợi thẩm định &amp; hoàn tiền
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "transactions"}
          onClick={() => switchTab("transactions")}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-control)] px-4 py-2 text-[14px] font-bold transition-colors duration-[var(--motion-micro)] ${
            activeTab === "transactions"
              ? "bg-[var(--accent)] text-white"
              : "border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink)]"
          }`}
        >
          <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
          Giám sát giao dịch &amp; hoàn cọc
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "verification"}
          onClick={() => switchTab("verification")}
          className={`inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-control)] px-4 py-2 text-[14px] font-bold transition-colors duration-[var(--motion-micro)] ${
            activeTab === "verification"
              ? "bg-[var(--accent)] text-white"
              : "border border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--ink)]"
          }`}
        >
          <FileCheck2 className="h-4 w-4" aria-hidden="true" />
          Duyệt hồ sơ gia sư
        </button>
      </div>

      {errorMsg ? (
        <Alert type="error" className="mb-6">
          <span>{errorMsg}</span>
        </Alert>
      ) : null}

      {activeTab === "verification" ? (
        <Card>
          <h2 className="text-[18px] font-bold text-[var(--ink)]">Phân hệ xác minh hồ sơ gia sư</h2>
          <p className="mt-2 text-[15px] leading-relaxed text-[var(--muted)]">
            Quy trình duyệt bằng cấp và tài khoản nhận hoàn của gia sư thuộc phân hệ quản trị xác minh độc lập và chưa
            gắn kết trực tiếp vào màn hình tranh chấp. Các yêu cầu hoàn cọc và phương án trả sau sẽ tự động kiểm tra trạng
            thái tài khoản nhận hoàn đã xác minh trước khi phát sinh mã thanh toán.
          </p>
        </Card>
      ) : null}

      {activeTab === "disputes" ? (
        <div className="space-y-4">
          <Card className="p-4">
            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <label htmlFor="admin-dispute-search" className="mb-1 block text-[13px] font-bold text-[var(--ink)]">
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
                    className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] pl-9 pr-3 text-[14px] text-[var(--ink)]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="admin-dispute-category" className="mb-1 block text-[13px] font-bold text-[var(--ink)]">
                  Phân loại hồ sơ
                </label>
                <select
                  id="admin-dispute-category"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    setPage(1);
                  }}
                  className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] text-[var(--ink)]"
                >
                  <option value="all">Tất cả phân loại</option>
                  <option value="insurance">Bảo hiểm học phí</option>
                  <option value="trial_dispute">Tranh chấp học thử</option>
                  <option value="deposit">Hoàn cọc</option>
                  <option value="payment">Ngoại lệ thanh toán</option>
                  <option value="schedule_change">Thay đổi lịch dạy</option>
                  <option value="general">Hỗ trợ chung</option>
                </select>
              </div>

              <div>
                <label htmlFor="admin-dispute-status" className="mb-1 block text-[13px] font-bold text-[var(--ink)]">
                  Trạng thái xử lý
                </label>
                <select
                  id="admin-dispute-status"
                  value={disputeStatus}
                  onChange={(e) => {
                    setDisputeStatus(e.target.value);
                    setPage(1);
                  }}
                  className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] text-[var(--ink)]"
                >
                  <option value="all">Tất cả trạng thái</option>
                  <option value="open">Chờ thẩm định</option>
                  <option value="under_review">Đang thẩm định</option>
                  <option value="awaiting_evidence">Cần bổ sung</option>
                  <option value="pending_review">Chờ xử lý / hoàn cọc</option>
                  <option value="approved">Đã duyệt · Chờ chuyển hoàn</option>
                  <option value="resolved">Đã xử lý</option>
                </select>
              </div>
            </div>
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
            <div className="space-y-3">
              {disputes.map((row) => {
                const statusMeta =
                  row.item_kind === "deposit_refund"
                    ? getStatusUi(DEPOSIT_STATUS_UI, row.status)
                    : row.item_kind === "payment_exception"
                      ? getStatusUi(PAYMENT_STATUS_UI, row.status === "pending_review" ? "exception" : row.status)
                      : getStatusUi(TICKET_STATUS_UI, row.status);
                return (
                  <Card key={`${row.item_kind}-${row.case_id}`} className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                        <span className="text-[13px] font-bold text-[var(--accent)]">
                          {ITEM_KIND_LABEL[row.item_kind] ?? row.item_kind}
                        </span>
                        <span className="text-[13px] text-[var(--muted)]">
                          · {CATEGORY_LABEL[row.category] ?? row.category}
                        </span>
                      </div>
                      <p className="text-[15px] font-bold text-[var(--ink)]">{row.summary || "Hồ sơ chờ kiểm tra"}</p>
                      <p className="text-[13px] text-[var(--muted)]">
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
          <Card className="p-4">
            <div className="grid gap-3 md:grid-cols-3">
              <div>
                <label htmlFor="admin-tx-search" className="mb-1 block text-[13px] font-bold text-[var(--ink)]">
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
                  className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] text-[var(--ink)]"
                />
              </div>

              <div>
                <label htmlFor="admin-tx-kind" className="mb-1 block text-[13px] font-bold text-[var(--ink)]">
                  Loại giao dịch
                </label>
                <select
                  id="admin-tx-kind"
                  value={txKind}
                  onChange={(e) => {
                    setTxKind(e.target.value);
                    setPage(1);
                  }}
                  className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] text-[var(--ink)]"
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
                <label htmlFor="admin-tx-status" className="mb-1 block text-[13px] font-bold text-[var(--ink)]">
                  Trạng thái
                </label>
                <select
                  id="admin-tx-status"
                  value={txStatus}
                  onChange={(e) => {
                    setTxStatus(e.target.value);
                    setPage(1);
                  }}
                  className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] text-[var(--ink)]"
                >
                  <option value="">Tất cả trạng thái</option>
                  <option value="pending">Chờ thanh toán</option>
                  <option value="open">Chờ xác nhận thanh toán</option>
                  <option value="paid">Đã thanh toán</option>
                  <option value="expired">Đã hết hạn</option>
                  <option value="pending_review">Chờ hoàn cọc</option>
                  <option value="approved">Đã duyệt hoàn</option>
                  <option value="completed">Đã hoàn tất</option>
                  <option value="rejected">Mất cọc / Từ chối</option>
                </select>
              </div>
            </div>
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
            <div className="space-y-3">
              {transactions.map((item) => {
                const statusMeta =
                  item.record_kind === "deposit_refund"
                    ? getStatusUi(DEPOSIT_STATUS_UI, item.status)
                    : getStatusUi(PAYMENT_STATUS_UI, item.status) || getStatusUi(ENGAGEMENT_STATUS_UI, item.status);
                const ledgerExcId =
                  item.latest_ledger && item.latest_ledger.status === "exception" ? item.latest_ledger.id : null;
                return (
                  <Card key={`${item.record_kind}-${item.id}`} className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                        <span className="text-[14px] font-bold text-[var(--ink)]">
                          {TRANSACTION_KIND_LABEL[item.kind] ?? item.kind}
                        </span>
                      </div>
                      <p className="text-[14px] text-[var(--ink)]">
                        Số tiền: <strong>{formatVnd(item.amount_vnd)}</strong>
                        {item.open_due_at ? ` · Hạn: ${formatVnDateTimeIct(item.open_due_at)}` : ""}
                        {item.destination_ref ? ` · Tài khoản đích: ${item.destination_ref}` : ""}
                      </p>
                      <p className="text-[13px] text-[var(--muted)]">
                        Mã lớp: <span className="font-mono">{item.engagement_id.slice(0, 8)}</span>
                      </p>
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
                        <Link
                          href={`/admin/disputes/${ledgerExcId}?kind=payment_exception`}
                          className="inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-control)] bg-[var(--error)] px-3.5 py-2 text-[14px] font-bold text-white"
                        >
                          Xử lý ngoại lệ
                        </Link>
                      ) : null}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : null}

      {activeTab !== "verification" && total > 10 ? (
        <div className="mt-6 flex items-center justify-between border-t border-[var(--line)] pt-4">
          <p className="text-[14px] text-[var(--muted)]">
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
