"use client";

import { moveTabFocus } from "@/components/ui/tabNavigation";
import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Search, RefreshCw, ChevronLeft, ChevronRight } from "lucide-react";
import { apiFetch, ApiClientError } from "@/lib/apiClient";
import { formatVnd, formatVnDateTimeIct } from "@/lib/formatters";
import { ENGAGEMENT_STATUS_UI, getStatusUi } from "@/lib/insuranceStatus";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

interface TransactionListItem {
  engagement_id: string;
  class_title: string;
  subject: string;
  district: string;
  payment_plan: "prepaid" | "postpaid";
  commission_rate: number;
  monthly_tuition_vnd: number;
  fee_due_vnd: number;
  status: string;
  selected_at: string;
  obligations?: Array<{ kind: string; status: string; open_due_at?: string | null }>;
}

function isInitialSelectionExpired(item: TransactionListItem): boolean {
  if (item.status === "selected") {
    const selMs = new Date(item.selected_at).getTime();
    return !Number.isNaN(selMs) && Date.now() > selMs + 24 * 3600 * 1000;
  }
  if (item.status === "awaiting_payment" && Array.isArray(item.obligations)) {
    return item.obligations.some(
      (ob) => (ob.kind === "prepaid_fee" || ob.kind === "postpaid_deposit") && ob.status === "expired",
    );
  }
  return false;
}

interface TransactionListResponse {
  summary: {
    total_paid_vnd: number;
    pending_count: number;
    held_deposit_vnd: number;
    pending_refund_vnd: number;
  };
  items: TransactionListItem[];
  page: number;
  page_size: number;
  total: number;
}

const TYPE_TABS = [
  { key: "all", label: "Tất cả" },
  { key: "fee", label: "Phí nhận lớp" },
  { key: "deposit", label: "Tiền cọc" },
  { key: "refund", label: "Hoàn cọc & Bảo hiểm" },
] as const;

export function TransactionListView() {
  const [tab, setTab] = useState<(typeof TYPE_TABS)[number]["key"]>("all");
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [page, setPage] = useState(1);

  const [state, setState] = useState<"loading" | "ready" | "error" | "forbidden">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [data, setData] = useState<TransactionListResponse | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setState("loading");
    setErrorMessage("");
    try {
      const params = new URLSearchParams({
        type: tab,
        page: String(page),
        page_size: "10",
      });
      if (statusFilter) params.set("status", statusFilter);
      if (appliedSearch) params.set("search", appliedSearch);
      const res = await apiFetch<TransactionListResponse>(`/api/transactions?${params.toString()}`, {
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      setData(res);
      setState("ready");
    } catch (err) {
      if (controller.signal.aborted || (err instanceof ApiClientError && err.code === "aborted")) {
        return;
      }
      if (err instanceof ApiClientError && err.kind === "forbidden") {
        setState("forbidden");
        setErrorMessage(err.message);
      } else {
        setState("error");
        setErrorMessage(err instanceof Error ? err.message : "Không thể tải danh sách giao dịch.");
      }
    }
  }, [tab, statusFilter, appliedSearch, page]);

  useEffect(() => {
    void load();
    return () => {
      abortRef.current?.abort();
    };
  }, [load]);

  if (state === "forbidden") {
    return (
      <div className="py-4 sm:py-5 form-shell">
        <Card className="space-y-3">
          <h1 className="text-xl font-bold">Bạn không có quyền truy cập trang này</h1>
          <p className="text-[15px] text-[var(--muted)]">{errorMessage}</p>
          <Link className="shared-button secondary" href="/bookings">
            Về Lịch học
          </Link>
        </Card>
      </div>
    );
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  const hasFilters = tab !== "all" || Boolean(statusFilter) || Boolean(appliedSearch);

  return (
    <div className="py-4 sm:py-5 space-y-4 tb-page-enter">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h1 className="text-xl sm:text-2xl font-bold text-[var(--ink)]">Giao dịch</h1>
        <Button variant="secondary" onClick={() => void load()} disabled={state === "loading"}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Làm mới
        </Button>
      </div>

      {/* Filter Bar */}
      <Card className="space-y-3">
        <div role="tablist" onKeyDown={moveTabFocus} aria-label="Phân loại giao dịch" className="flex flex-wrap gap-2">
          {TYPE_TABS.map((t) => {
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                id={`transaction-tab-${t.key}`}
                aria-controls="transaction-panel"
                tabIndex={tab === t.key ? 0 : -1}
                aria-selected={active}
                onClick={() => {
                  setTab(t.key);
                  setPage(1);
                }}
                className={`pill-tab tb-tab-btn min-h-[44px] md:min-h-[36px] rounded-[var(--radius-pill)] border px-3.5 py-1.5 text-[14px] font-bold ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : "border-[var(--line)] bg-[var(--surface)] text-[var(--ink)] hover:bg-[var(--soft)]"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setAppliedSearch(search.trim());
            setPage(1);
          }}
          className="flex flex-col md:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-[var(--muted)] absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              aria-label="Tìm theo tên lớp hoặc mã lớp"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm theo tên lớp, môn học hoặc mã giao dịch…"
              className="w-full min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] pl-10 pr-3 text-[15px]"
            />
          </div>
          <select
            aria-label="Lọc theo trạng thái"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="min-h-[44px] rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] font-bold"
          >
            <option value="">Tất cả trạng thái</option>
            <option value="selected">Chờ chọn phương án</option>
            <option value="awaiting_payment">Chờ thanh toán</option>
            <option value="trial_pending">Đang học thử</option>
            <option value="awaiting_postpaid_fee">Chờ đóng phí 35%</option>
            <option value="assigned">Đã giao lớp</option>
            <option value="disputed">Đang thẩm định</option>
            <option value="cancelled">Đã hủy</option>
          </select>
          <Button type="submit">Lọc kết quả</Button>
          {hasFilters ? (
            <Button
              variant="secondary"
              onClick={() => {
                setTab("all");
                setStatusFilter("");
                setSearch("");
                setAppliedSearch("");
                setPage(1);
              }}
            >
              Xóa bộ lọc
            </Button>
          ) : null}
        </form>
      </Card>

      <div role="tabpanel" id="transaction-panel" aria-labelledby={`transaction-tab-${tab}`} tabIndex={0} className="space-y-3">
        {/* States */}
        {state === "error" ? (
          <Card className="border-[var(--error-line)] bg-[var(--error-bg)] space-y-3">
            <p className="text-[15px] font-bold text-[var(--error)]">{errorMessage}</p>
            <Button variant="secondary" onClick={() => void load()}>
              Thử lại
            </Button>
          </Card>
        ) : null}

        {state === "loading" ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div key={idx} className="h-[116px] rounded-[var(--radius-card)] border border-[var(--line)] tb-skeleton" />
            ))}
          </div>
        ) : null}

        {state === "ready" && data && data.items.length === 0 ? (
          <Card className="text-center py-6 space-y-3">
            <h2 className="text-lg font-bold text-[var(--ink)]">
              {hasFilters ? "Không tìm thấy giao dịch phù hợp" : "Chưa có giao dịch nhận lớp nào"}
            </h2>
            <p className="text-[15px] text-[var(--muted)]">
              {hasFilters
                ? "Bộ lọc hiện tại vẫn được giữ nguyên. Bạn có thể điều chỉnh từ khóa hoặc xóa bộ lọc."
                : "Khi quản trị viên chọn bạn cho một lớp dạy, thông tin phương án phí và thanh toán sẽ hiển thị tại đây."}
            </p>
            {hasFilters ? (
              <Button
                variant="secondary"
                onClick={() => {
                  setTab("all");
                  setStatusFilter("");
                  setSearch("");
                  setAppliedSearch("");
                  setPage(1);
                }}
              >
                Đặt lại bộ lọc
              </Button>
            ) : null}
          </Card>
        ) : null}

        {state === "ready" && data && data.items.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 tb-stagger-grid">
            {data.items.map((item) => {
              const expired = isInitialSelectionExpired(item);
              const isBlockedCancelled = item.status === "cancelled" || expired;
              const st = expired
                ? { label: "Đã quá hạn 24 giờ · Đã hủy", variant: "error" as const }
                : getStatusUi(ENGAGEMENT_STATUS_UI, item.status);
              return (
                <Card key={item.engagement_id} className="tb-card-hover flex flex-col justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-[var(--ink)]">{item.class_title}</h2>
                      <Badge variant={st.variant}>{st.label}</Badge>
                    </div>
                    <p className="text-[14px] text-[var(--muted)] tb-tabular">
                      Môn {item.subject} {item.district ? `· ${item.district}` : ""} · Chọn lúc {formatVnDateTimeIct(item.selected_at)}
                    </p>
                    <p className="text-[14px] font-bold text-[var(--ink)] tb-tabular">
                      Học phí 4 tuần: {formatVnd(item.monthly_tuition_vnd)} · Phí môi giới ({Math.round(item.commission_rate * 100)}%):{" "}
                      {formatVnd(item.fee_due_vnd)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    {!isBlockedCancelled && item.status === "selected" ? (
                      <Link className="shared-button" href={`/transactions/${item.engagement_id}/plans`}>
                        Chọn phương án phí
                      </Link>
                    ) : null}
                    {!isBlockedCancelled && (item.status === "awaiting_payment" || item.status === "awaiting_postpaid_fee") ? (
                      <Link className="shared-button" href={`/transactions/${item.engagement_id}/pay`}>
                        Mở QR thanh toán
                      </Link>
                    ) : null}
                    {item.status === "trial_pending" ? (
                      <Link className="shared-button" href={`/transactions/${item.engagement_id}/continue`}>
                        Xác nhận sau buổi đầu
                      </Link>
                    ) : null}
                    <Link className="shared-button secondary" href={`/transactions/${item.engagement_id}`}>
                      Xem chi tiết
                    </Link>
                  </div>
                </Card>
              );
            })}

            {totalPages > 1 ? (
              <div className="flex items-center justify-between pt-2">
                <p className="text-[14px] text-[var(--muted)] tb-tabular">
                  Trang {data.page} / {totalPages} ({data.total} giao dịch)
                </p>
                <div className="flex gap-2">
                  <Button variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    Trước
                  </Button>
                  <Button variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                    Sau
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
