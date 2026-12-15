"use client";

import { requestBadgeClasses } from "@/components/ui/Badge";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Plus, RotateCcw, Sparkles } from "lucide-react";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { Dialog } from "@/components/ui/Dialog";
import { useAuth } from "@/context/AuthContext";
import { getApiSessionGeneration } from "@/lib/apiClient";
import { formatRecruitmentPauseReason } from "@/lib/insuranceStatus";
import {
  closeTuitionRequest,
  fetchMyTuitionRequests,
  TuitionApiError,
} from "@/lib/tuition/api";
import {
  buildPrivateListScopeKey,
  getPrivateListCache,
  invalidatePrivateListCache,
  setPrivateListCache,
  type PrivateListScope,
} from "@/lib/tuition/privateListCache";
import {
  DAY_LABEL_BY_VALUE,
  GRADE_LABEL_BY_VALUE,
  TUITION_STATUS_META,
  type OwnedTuitionRequest,
  type TuitionStatus,
} from "@/lib/tuition/constants";
import {
  formatDetailedAddress,
  formatDurationMinutes,
  formatPublicClassLocation,
  formatTuitionRate,
  formatVnd,
  FOUR_WEEK_ESTIMATE_DISCLAIMER,
} from "@/lib/tuition/formatters";

type RequestFilterTab = "all" | "available" | "assigned" | "cancelled";

const FILTER_TABS: ReadonlyArray<{ value: RequestFilterTab; label: string }> = [
  { value: "all", label: "Tất cả" },
  { value: "available", label: "Đang tuyển" },
  { value: "assigned", label: "Đã giao lớp" },
  { value: "cancelled", label: "Đã đóng" },
];

function getRequestStatusDisplay(status: TuitionStatus): {
  label: string;
  tone: "info" | "success" | "warning" | "neutral";
} {
  if (status === "in_trial") {
    return { label: "Chờ cập nhật trạng thái", tone: "warning" };
  }
  return TUITION_STATUS_META[status];
}

interface RequestsViewState {
  scopeKey: string;
  items: OwnedTuitionRequest[];
  hasFreshData: boolean;
  fromCache: boolean;
}

const EMPTY_REQUESTS_STATE: RequestsViewState = {
  scopeKey: "",
  items: [],
  hasFreshData: false,
  fromCache: false,
};

function RequestsListBody() {
  const searchParams = useSearchParams();
  const publishedId = searchParams?.get("published")?.trim() || "";
  const { user, profile, mode, isLoading: authLoading, switchMode } = useAuth();
  const userId = typeof user?.id === "string" ? user.id.trim() : "";
  const profileId = typeof profile?.id === "string" ? profile.id.trim() : "";
  const hasScopeMismatch = Boolean(userId && profileId && userId !== profileId);
  const accountId = hasScopeMismatch ? "" : userId || profileId;
  const sessionGeneration = getApiSessionGeneration();
  const activeScope = useMemo<PrivateListScope | null>(() => {
    if (authLoading || hasScopeMismatch || !accountId || mode !== "learner") return null;
    return { accountId, role: "learner", sessionGeneration };
  }, [authLoading, hasScopeMismatch, accountId, mode, sessionGeneration]);
  const activeScopeKey = useMemo(
    () => buildPrivateListScopeKey("requests", activeScope),
    [activeScope],
  );

  const [viewState, setViewState] = useState<RequestsViewState>(() => {
    if (!publishedId && activeScope && activeScopeKey) {
      const cached = getPrivateListCache<OwnedTuitionRequest>("requests", activeScope);
      if (cached !== null) {
        return {
          scopeKey: activeScopeKey,
          items: cached,
          hasFreshData: false,
          fromCache: true,
        };
      }
    }
    return EMPTY_REQUESTS_STATE;
  });
  const [statusFilter, setStatusFilter] = useState<RequestFilterTab>("all");
  const [loading, setLoading] = useState(() => {
    if (!activeScope || !activeScopeKey) return false;
    if (publishedId) return true;
    return getPrivateListCache("requests", activeScope) === null;
  });
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [closingItem, setClosingItem] = useState<OwnedTuitionRequest | null>(null);
  const [closeReason, setCloseReason] = useState("");
  const [closeError, setCloseError] = useState("");
  const [closingBusy, setClosingBusy] = useState(false);
  const [switchingRole, setSwitchingRole] = useState(false);

  const mountedRef = useRef(true);
  const requestSeqRef = useRef(0);
  const activeScopeKeyRef = useRef(activeScopeKey ?? "");
  activeScopeKeyRef.current = activeScopeKey ?? "";

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestSeqRef.current += 1;
    };
  }, []);

  const fetchRequestsForScope = useCallback(
    async (scope: PrivateListScope, scopeKey: string, background: boolean) => {
      const seq = ++requestSeqRef.current;
      const expectedGen = scope.sessionGeneration;
      const stillCurrent = () =>
        mountedRef.current &&
        requestSeqRef.current === seq &&
        activeScopeKeyRef.current === scopeKey &&
        getApiSessionGeneration() === expectedGen;

      if (background) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError("");

      try {
        const data = await fetchMyTuitionRequests();
        if (!stillCurrent()) return;
        setPrivateListCache("requests", scope, data);
        setViewState({
          scopeKey,
          items: data,
          hasFreshData: true,
          fromCache: false,
        });
      } catch (err) {
        if (!stillCurrent()) return;
        if (err instanceof TuitionApiError && (err.status === 401 || err.status === 403)) {
          invalidatePrivateListCache("requests", scope);
          setViewState({
            scopeKey,
            items: [],
            hasFreshData: false,
            fromCache: false,
          });
        }
        setError(
          err instanceof TuitionApiError
            ? err.message
            : "Không tải được danh sách yêu cầu học. Vui lòng thử lại.",
        );
      } finally {
        if (stillCurrent()) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [],
  );

  useEffect(() => {
    requestSeqRef.current += 1;
    activeScopeKeyRef.current = activeScopeKey ?? "";
    setStatusFilter("all");
    setClosingItem(null);
    setCloseReason("");
    setCloseError("");
    setClosingBusy(false);
    setError("");

    if (!activeScope || !activeScopeKey) {
      setViewState(EMPTY_REQUESTS_STATE);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (publishedId) {
      invalidatePrivateListCache("requests", activeScope);
    }
    const cached = publishedId
      ? null
      : getPrivateListCache<OwnedTuitionRequest>("requests", activeScope);

    if (cached !== null) {
      setViewState({
        scopeKey: activeScopeKey,
        items: cached,
        hasFreshData: false,
        fromCache: true,
      });
      setLoading(false);
      void fetchRequestsForScope(activeScope, activeScopeKey, true);
    } else {
      setViewState({
        scopeKey: activeScopeKey,
        items: [],
        hasFreshData: false,
        fromCache: false,
      });
      void fetchRequestsForScope(activeScope, activeScopeKey, false);
    }
  }, [activeScope, activeScopeKey, publishedId, fetchRequestsForScope]);

  const handleRetry = useCallback(() => {
    if (!activeScope || !activeScopeKey) return;
    const hasCachedPreview =
      viewState.scopeKey === activeScopeKey &&
      viewState.fromCache &&
      !viewState.hasFreshData &&
      viewState.items.length > 0;
    void fetchRequestsForScope(activeScope, activeScopeKey, hasCachedPreview);
  }, [activeScope, activeScopeKey, fetchRequestsForScope, viewState]);

  const scopeMatches = Boolean(activeScopeKey) && viewState.scopeKey === activeScopeKey;
  const items = scopeMatches ? viewState.items : EMPTY_REQUESTS_STATE.items;
  const hasFreshData = scopeMatches && viewState.hasFreshData;
  const fromCache = scopeMatches && viewState.fromCache;
  const effectiveLoading = authLoading || (!scopeMatches ? Boolean(activeScopeKey) : loading);

  const filteredItems = useMemo(() => {
    if (statusFilter === "all") return items;
    return items.filter((item) => item.status === statusFilter);
  }, [items, statusFilter]);

  if (hasScopeMismatch) {
    return null;
  }

  if (authLoading) {
    return (
      <p role="status" className="py-12 text-sm text-muted">
        Đang tải danh sách yêu cầu học…
      </p>
    );
  }

  if (mode !== "learner") {
    return (
      <section className="w-full py-8">
        <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8 shadow-sm space-y-4">
          <h1 className="text-2xl font-bold text-ink">Chuyển sang chế độ Người học</h1>
          <p className="text-sm text-muted">
            Bạn đang ở chế độ <strong>Gia sư</strong>. Vui lòng chuyển sang chế độ <strong>Người học</strong> để xem và quản lý các yêu cầu học của bạn.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={switchingRole}
              onClick={async () => {
                setSwitchingRole(true);
                try {
                  await switchMode("learner");
                } finally {
                  if (mountedRef.current) setSwitchingRole(false);
                }
              }}
              className="shared-button"
            >
              {switchingRole ? "Đang chuyển..." : "Chuyển sang Người học"}
            </button>
            <Link href="/" className="shared-button secondary">
              Về trang chủ
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const handleConfirmClose = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!closingItem || closingBusy || !hasFreshData || !activeScope || !activeScopeKey) return;
    const trimmed = closeReason.trim();
    if (!trimmed) {
      setCloseError("Vui lòng nhập lý do đóng yêu cầu học.");
      return;
    }

    const expectedScope = activeScope;
    const expectedScopeKey = activeScopeKey;
    const expectedGen = expectedScope.sessionGeneration;
    const targetId = closingItem.id;
    const stillCurrent = () =>
      mountedRef.current &&
      activeScopeKeyRef.current === expectedScopeKey &&
      getApiSessionGeneration() === expectedGen;

    setClosingBusy(true);
    setCloseError("");
    invalidatePrivateListCache("requests", expectedScope);
    try {
      const updated = await closeTuitionRequest(targetId, trimmed);
      if (!stillCurrent()) return;
      setViewState((prev) => {
        if (prev.scopeKey !== expectedScopeKey) return prev;
        return {
          ...prev,
          items: prev.items.map((it) => (it.id === updated.id ? updated : it)),
        };
      });
      setClosingItem(null);
      setCloseReason("");
    } catch (err) {
      if (!stillCurrent()) return;
      setCloseError(err instanceof Error ? err.message : "Chưa đóng được yêu cầu học.");
    } finally {
      if (stillCurrent()) setClosingBusy(false);
    }
  };

  return (
    <div className="w-full py-4 sm:py-5 space-y-4 tb-page-enter">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
            Yêu cầu học của tôi
          </h1>
          <p className="text-sm text-muted mt-0.5">
            Theo dõi lịch học chính thức, học phí/buổi, thời lượng/buổi và trạng thái từng lớp đã đăng.
          </p>
        </div>
        <Link href="/requests/new" className="shared-button">
          <Plus className="w-4 h-4" aria-hidden="true" />
          Đăng yêu cầu học
        </Link>
      </div>

      {publishedId && (
        <div
          role="status"
          className="tb-alert-reveal rounded-xl border border-[#bbdecb] bg-[#e9f5ed] p-4 text-sm text-[#21573f] flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
          <strong>Yêu cầu học của bạn đã được ghi nhận.</strong>
        </div>
      )}

      <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc theo trạng thái">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            aria-pressed={statusFilter === tab.value}
            onClick={() => setStatusFilter(tab.value)}
            className={`tb-tab-btn min-h-[44px] md:min-h-[36px] px-3.5 rounded-full text-sm font-bold border ${
              statusFilter === tab.value
                ? "bg-accent text-white border-accent"
                : "bg-surface text-muted border-line hover:bg-soft"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {effectiveLoading ? (
        <p role="status" className="py-12 text-sm text-muted">
          Đang tải danh sách yêu cầu học…
        </p>
      ) : error && items.length === 0 ? (
        <div role="alert" className="rounded-2xl border border-[#edc6c2] bg-[#fff0ef] p-6 space-y-3 text-sm text-[#8a242b]">
          <strong className="block font-bold">Chưa tải được danh sách yêu cầu học</strong>
          <p>{error}</p>
          <button type="button" onClick={handleRetry} className="shared-button secondary">
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Thử lại
          </button>
        </div>
      ) : (
        <>
          {fromCache && refreshing && !error && (
            <p aria-live="polite" className="text-xs text-muted">
              Đang cập nhật dữ liệu mới nhất…
            </p>
          )}
          {error && items.length > 0 && (
            <div role="alert" className="rounded-2xl border border-[#edc6c2] bg-[#fff0ef] p-4 space-y-2 text-sm text-[#8a242b]">
              <strong className="block font-bold">Chưa làm mới được danh sách yêu cầu học</strong>
              <p>{error}</p>
              <button type="button" onClick={handleRetry} className="shared-button secondary">
                <RotateCcw className="w-4 h-4" aria-hidden="true" />
                Thử lại
              </button>
            </div>
          )}
          {filteredItems.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-6 text-center space-y-3">
          <h2 className="text-lg font-bold text-ink">
            {items.length === 0 ? "Bạn chưa có yêu cầu học nào" : "Không có yêu cầu ở trạng thái này"}
          </h2>
          <p className="text-sm text-muted">
            {items.length === 0
              ? "Tạo yêu cầu học với mức học phí/buổi, thời lượng/buổi đồng nhất và lịch học chính thức để gia sư phù hợp ứng tuyển."
              : "Chọn trạng thái khác hoặc tạo yêu cầu học mới."}
          </p>
          <div className="flex justify-center gap-3">
            {statusFilter !== "all" && (
              <button
                type="button"
                onClick={() => setStatusFilter("all")}
                className="shared-button secondary"
              >
                Xem tất cả
              </button>
            )}
            <Link href="/requests/new" className="shared-button">
              Đăng yêu cầu học
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filteredItems.map((item) => {
            const statusMeta = getRequestStatusDisplay(item.status);
            const isOwnerLegacyHour = item.price_unit === "hour";
            return (
              <article
                key={item.id}
                className="tb-card-hover rounded-xl border border-line bg-surface p-4 shadow-xs space-y-3 flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <h2 className="text-lg sm:text-xl font-bold text-ink break-words">{item.title}</h2>
                    <p className="text-sm text-muted">
                      {[item.subject, ...item.additional_subjects].join(", ")} ·{" "}
                      {GRADE_LABEL_BY_VALUE[item.grade] || item.grade} ·{" "}
                      {item.learning_mode === "online"
                        ? "Online"
                        : formatPublicClassLocation(item)}
                    </p>
                    {item.preferred_tutor && (
                      <div className="pt-1 space-y-1">
                        <p className="inline-flex flex-wrap items-center gap-1.5 text-sm text-ink">
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#e8c76e] bg-[#fff7dc] px-2.5 py-0.5 text-sm font-bold text-[#805400]">
                            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            {item.is_direct_booking ? "Đăng ký trực tiếp:" : "Gia sư đề xuất:"}
                          </span>
                          <Link
                            href={`/tutors/${encodeURIComponent(item.preferred_tutor.profile_id)}?returnTo=%2Frequests`}
                            className="font-bold text-accent hover:underline"
                          >
                            {item.preferred_tutor.display_name}
                          </Link>
                        </p>
                        {item.is_direct_booking && item.status === "available" && item.direct_booking_expires_at ? (
                          <p className="text-sm text-muted">
                            Chỉ hiển thị riêng cho gia sư đã chọn · Hạn gia sư phản hồi:{" "}
                            {new Date(item.direct_booking_expires_at).toLocaleDateString("vi-VN")}
                          </p>
                        ) : null}
                      </div>
                    )}
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center px-3 py-1 rounded-full text-sm font-bold border ${
                      item.recruitment_paused_at
                        ? `${requestBadgeClasses.warning} max-w-[175px] sm:max-w-none text-center leading-snug sm:whitespace-nowrap`
                        : `${requestBadgeClasses[statusMeta.tone]} whitespace-nowrap`
                    }`}
                  >
                    {item.recruitment_paused_at ? "Đang tạm dừng tuyển" : statusMeta.label}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl bg-soft p-3.5 text-sm tb-tabular">
                  <div>
                    <span className="block text-sm font-bold text-muted">
                      {isOwnerLegacyHour ? "Học phí cũ (theo giờ)" : "Học phí/buổi"}
                    </span>
                    <strong className="text-accent font-bold">
                      {formatTuitionRate(item.budget, item.price_unit)}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-sm font-bold text-muted">Thời lượng/buổi</span>
                    <strong className="text-ink font-bold">
                      {formatDurationMinutes(item.session_minutes)}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-sm font-bold text-muted">{FOUR_WEEK_ESTIMATE_DISCLAIMER}</span>
                    <strong className="text-ink font-bold">
                      {item.four_week_estimate_vnd !== null
                        ? formatVnd(item.four_week_estimate_vnd)
                        : "Chưa tính"}
                    </strong>
                  </div>
                </div>

                <div className="text-sm text-ink space-y-1">
                  <p>
                    <strong>
                      {item.schedule_type === "fixed" ? "Lịch cố định" : "Giờ rảnh linh hoạt"} (
                      {item.sessions_per_week} buổi/tuần):
                    </strong>{" "}
                    {item.schedule_slots
                      .map((s) => `${DAY_LABEL_BY_VALUE[s.day_of_week]} ${s.start_time}–${s.end_time}`)
                      .join(" · ")}
                  </p>
                  {item.learning_mode === "in_person" && item.full_address && (
                    <p className="text-muted">
                      <strong>Địa chỉ riêng tư:</strong>{" "}
                      {formatDetailedAddress(item)}
                      <span className="block">Gia sư chỉ xem được địa chỉ khi đã mở khóa liên hệ và giao dịch chưa bị hủy.</span>
                    </p>
                  )}
                  {item.recruitment_paused_at && (
                    <p className="text-[#805400]">
                      <strong>Tạm dừng tuyển:</strong>{" "}
                      {formatRecruitmentPauseReason(item.recruitment_pause_reason)}{" "}
                      <Link href="/bookings" className="underline font-bold">
                        Mở lại tuyển ở Lịch học
                      </Link>
                    </p>
                  )}
                  {item.status === "cancelled" && item.closure_reason && (
                    <p className="text-[#8a242b]">
                      <strong>Lý do đóng:</strong> {item.closure_reason}
                    </p>
                  )}
                </div>

                <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-3 text-sm">
                  <span className="text-muted">
                    <strong>{item.application_count}</strong> ứng viên
                  </span>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/requests/${item.id}/applications`}
                      className="shared-button"
                    >
                      Theo dõi {item.application_count} ứng viên
                    </Link>
                    {(item.status === "available" || item.status === "in_trial") && (
                      <Link
                        href={`/classes/${item.id}`}
                        className="shared-button secondary"
                      >
                        {item.is_direct_booking ? "Xem chi tiết đăng ký" : "Xem tin công khai"}
                      </Link>
                    )}
                    {item.status === "available" && (
                      <button
                        type="button"
                        disabled={!hasFreshData}
                        onClick={() => {
                          if (!hasFreshData) return;
                          setClosingItem(item);
                          setCloseReason("");
                          setCloseError("");
                        }}
                        className="shared-button secondary disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        Đóng yêu cầu
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
        </>
      )}

      {closingItem && (
        <Dialog
          title="Đóng yêu cầu học"
          onClose={() => {
            if (!closingBusy) setClosingItem(null);
          }}
        >
          <form onSubmit={handleConfirmClose} className="space-y-4">
            <p className="text-sm text-muted">
              Bạn sắp đóng yêu cầu <strong>{closingItem.title}</strong>. Các đơn đang chờ sẽ được đóng lại và không phát sinh thanh toán hay hoàn phí.
            </p>
            <div className="space-y-2">
              <label htmlFor="close-reason-input" className="block text-sm font-bold text-ink">
                Lý do đóng yêu cầu <span className="text-[#8a242b]" aria-hidden="true">*</span>
              </label>
              <textarea
                id="close-reason-input"
                rows={3}
                maxLength={1000}
                value={closeReason}
                onChange={(e) => {
                  setCloseReason(e.target.value);
                  setCloseError("");
                }}
                placeholder="Ví dụ: Đã sắp xếp được lịch học khác."
                className="w-full px-3 py-2.5 rounded-xl border border-line bg-surface text-base md:text-sm"
              />
              {closeError && <p className="text-sm text-[#8a242b]">{closeError}</p>}
            </div>
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                disabled={closingBusy}
                onClick={() => setClosingItem(null)}
                className="shared-button secondary flex-1"
              >
                Quay lại
              </button>
              <button type="submit" disabled={closingBusy || !hasFreshData} className="shared-button flex-1">
                {closingBusy ? "Đang đóng..." : "Xác nhận đóng"}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </div>
  );
}

export function MyRequestsList() {
  return (
    <PrivateArea action="xem yêu cầu học của bạn" next="/requests">
      <RequestsListBody />
    </PrivateArea>
  );
}
