"use client";

import { requestBadgeClasses } from "@/components/ui/Badge";

import { moveTabFocus } from "@/components/ui/tabNavigation";
import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { RefreshCw, RotateCcw, Sparkles, Users } from "lucide-react";
import { CandidateQueueView } from "@/components/requests/CandidateQueueView";
import { fetchAdminTuitionQueue, TuitionApiError } from "@/lib/tuition/api";
import {
  GRADE_LABEL_BY_VALUE,
  TUITION_STATUS_META,
  type AdminTuitionQueueItem,
  type TuitionStatus,
} from "@/lib/tuition/constants";
import {
  formatDurationMinutes,
  formatTuitionRate,
  formatVnd,
  FOUR_WEEK_ESTIMATE_DISCLAIMER,
} from "@/lib/tuition/formatters";

const STATUS_TABS: ReadonlyArray<{ value: "all" | TuitionStatus; label: string }> = [
  { value: "available", label: "Đang tuyển" },
  { value: "all", label: "Tất cả" },
  { value: "in_trial", label: "Đang học thử" },
  { value: "assigned", label: "Đã giao lớp" },
  { value: "cancelled", label: "Đã đóng" },
];

const POLL_INTERVAL_MS = 10_000;

function buildSelectionPortalFingerprint(list: AdminTuitionQueueItem[]): string {
  return list
    .map(
      (item) =>
        `${item.id}:${item.status}:${item.application_count}:${item.pending_count}:${item.has_active_selection ? 1 : 0}:${item.recruitment_paused_at ?? ""}`,
    )
    .join("|");
}

export function AdminCandidateSelectionPortal() {
  const searchParams = useSearchParams();
  const requestId = (searchParams.get("requestId") || "").trim();

  const [statusFilter, setStatusFilter] = useState<"all" | TuitionStatus>("available");
  const [items, setItems] = useState<AdminTuitionQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingItemsUpdate, setPendingItemsUpdate] = useState<AdminTuitionQueueItem[] | null>(null);
  const itemsRef = useRef<AdminTuitionQueueItem[]>([]);
  itemsRef.current = items;
  const queueVersion = useRef(0);

  const loadQueue = useCallback(async () => {
    const version = ++queueVersion.current;
    setLoading(true);
    setError("");
    setPendingItemsUpdate(null);
    try {
      const data = await fetchAdminTuitionQueue(
        statusFilter === "all" ? undefined : statusFilter,
      );
      if (version === queueVersion.current) setItems(data);
    } catch (err) {
      if (version !== queueVersion.current) return;
      setError(
        err instanceof TuitionApiError
          ? err.message
          : "Không tải được danh sách lớp cần chọn gia sư.",
      );
    } finally {
      if (version === queueVersion.current) setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    if (!requestId) {
      loadQueue();
    }
    return () => { queueVersion.current += 1; };
  }, [loadQueue, requestId]);

  useEffect(() => {
    if (requestId || loading || Boolean(error)) return;
    let polling = false;
    let active = true;
    const timer = window.setInterval(async () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      if (polling) return;
      polling = true;
      try {
        const latest = await fetchAdminTuitionQueue(
          statusFilter === "all" ? undefined : statusFilter,
        );
        if (!active) return;
        if (buildSelectionPortalFingerprint(latest) !== buildSelectionPortalFingerprint(itemsRef.current)) {
          setPendingItemsUpdate(latest);
        }
      } catch {
        // Silent background polling never disrupts active Admin review
      } finally {
        polling = false;
      }
    }, POLL_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [error, loading, requestId, statusFilter]);

  if (requestId) {
    return <CandidateQueueView requestId={requestId} isAdminMode />;
  }

  return (
    <div className="w-full py-4 sm:py-5 space-y-4 tb-page-enter">
      <div className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
          Chọn gia sư cho lớp học
        </h1>
        <p className="text-sm text-muted">
          Xem các yêu cầu học đang mở, đối chiếu hồ sơ gia sư đã xác minh và xác nhận chọn 1 ứng viên.
          Duyệt hồ sơ gia sư tại mục <strong>Xác minh gia sư</strong>.
        </p>
      </div>

      <div className="flex flex-wrap gap-2" role="tablist" onKeyDown={moveTabFocus} aria-label="Lọc trạng thái lớp học">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            id={`selection-tab-${tab.value}`}
            aria-controls="selection-panel"
            tabIndex={statusFilter === tab.value ? 0 : -1}
            aria-selected={statusFilter === tab.value}
            onClick={() => setStatusFilter(tab.value)}
            className={
              statusFilter === tab.value
                ? "shared-button tb-tab-btn"
                : "shared-button secondary tb-tab-btn"
            }
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id="selection-panel" aria-labelledby={`selection-tab-${statusFilter}`} tabIndex={0} className="space-y-3">
        {statusFilter === "available" && (
          <p className="text-sm text-muted">Nhóm Đang tuyển bao gồm cả lớp đang tạm dừng nhận ứng viên.</p>
        )}

        {pendingItemsUpdate && (
          <div
            role="status"
            aria-live="polite"
            data-testid="admin-selection-list-update-banner"
            className="tb-alert-reveal rounded-xl border border-[var(--warning-line)] bg-[var(--warning-bg)] p-4 text-sm text-[var(--warning)] flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5">
              <RefreshCw className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Có ứng viên mới hoặc thay đổi trong danh sách lớp chọn gia sư.</span>
            </div>
            <button
              type="button"
              onClick={() => {
                setItems(pendingItemsUpdate);
                setPendingItemsUpdate(null);
              }}
              className="shared-button whitespace-nowrap"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Cập nhật danh sách
            </button>
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-line bg-surface p-5 text-center text-sm text-muted">
            Đang tải danh sách lớp học...
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-xl border border-[var(--error-line)] bg-[var(--error-bg)] p-4 space-y-3 text-sm text-[var(--error)]"
          >
            <p className="font-bold">{error}</p>
            <button type="button" onClick={loadQueue} className="shared-button secondary">
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Thử lại
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-xl border border-line bg-surface p-5 text-center text-sm text-muted">
            Không có lớp học nào ở trạng thái này.
          </div>
        ) : (
          <div className="tb-selection-list grid gap-3 tb-stagger-grid">
            {items.map((item) => {
              const statusMeta = TUITION_STATUS_META[item.status];
              const statusLabel = item.recruitment_paused_at
                ? item.status === "cancelled"
                  ? "Đã hủy lượt · Tạm dừng tuyển"
                  : "Đang tạm dừng tuyển"
                : statusMeta.label;
              return (
                <article
                  key={item.id}
                  className="tb-card-hover rounded-xl border border-line bg-surface p-4 shadow-xs space-y-3 flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1 space-y-1">
                      <h2 className="text-lg font-bold text-ink break-words">{item.title}</h2>
                      <p className="text-sm text-muted break-words">
                        <code>REQ-{item.id.slice(0, 6).toUpperCase()}</code> · {item.subject} ·{" "}
                        {GRADE_LABEL_BY_VALUE[item.grade]} · {item.public_location}
                      </p>
                      {item.preferred_tutor && (
                        <p className="inline-flex flex-wrap items-center gap-1.5 pt-1 text-sm">
                          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--warning-line)] bg-[var(--warning-bg)] px-2.5 py-0.5 text-sm font-bold text-[var(--warning)]">
                            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            Người học đề xuất: {item.preferred_tutor.display_name}
                          </span>
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1.5">
                      <span
                        className={`inline-flex shrink-0 items-center px-3 py-1 rounded-full border text-sm font-bold ${
                          statusLabel.length > 14
                            ? "max-w-[175px] sm:max-w-none whitespace-normal text-center leading-snug sm:whitespace-nowrap"
                            : "whitespace-nowrap"
                        } ${
                          item.recruitment_paused_at
                            ? requestBadgeClasses.warning
                            : requestBadgeClasses[statusMeta.tone]
                        }`}
                      >
                        {statusLabel}
                      </span>
                      {item.has_active_selection && (
                        <span className="inline-flex shrink-0 items-center px-3 py-1 rounded-full border text-sm font-bold max-w-[175px] sm:max-w-none whitespace-normal text-center leading-snug sm:whitespace-nowrap bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-line)]">
                          Đã có gia sư được chọn
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink tb-tabular">
                    <span>
                      <strong>{formatTuitionRate(item.budget, item.price_unit)}</strong> ·{" "}
                      {item.sessions_per_week} buổi/tuần · {formatDurationMinutes(item.session_minutes)}
                    </span>
                    {item.four_week_estimate_vnd !== null && (
                      <span className="text-muted">
                        {FOUR_WEEK_ESTIMATE_DISCLAIMER}:{" "}
                        <strong className="text-ink">{formatVnd(item.four_week_estimate_vnd)}</strong>
                      </span>
                    )}
                  </div>

                  <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-3 text-sm">
                    <span className="inline-flex flex-wrap items-center gap-1.5 text-muted tb-tabular">
                      <Users className="w-4 h-4" aria-hidden="true" />
                      <strong>{item.application_count}</strong> ứng viên
                      <span className={item.pending_count > 0
                        ? "rounded-full bg-[var(--warning-bg)] px-2 py-1 font-bold text-[var(--warning)]"
                        : "text-muted"}>
                        {item.pending_count} đang chờ
                      </span>
                    </span>
                    <Link
                      href={`/admin?view=selections&requestId=${encodeURIComponent(item.id)}`}
                      className={item.application_count ? "shared-button" : "shared-button secondary"}
                    >
                      {item.application_count === 0 ? "Xem danh sách ứng viên" : "Xem ứng viên & chọn gia sư"}
                    </Link>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
