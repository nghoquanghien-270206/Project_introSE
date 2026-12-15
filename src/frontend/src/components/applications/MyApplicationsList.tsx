"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, ClipboardList, RotateCcw } from "lucide-react";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { Dialog } from "@/components/ui/Dialog";
import { useAuth } from "@/context/AuthContext";
import { apiFetch, getApiSessionGeneration } from "@/lib/apiClient";
import {
  fetchMyApplications,
  TuitionApiError,
  withdrawApplication,
} from "@/lib/tuition/api";
import {
  buildPrivateListScopeKey,
  getPrivateListCache,
  invalidatePrivateListCache,
  setPrivateListCache,
  type PrivateListScope,
} from "@/lib/tuition/privateListCache";
import {
  APPLICATION_STATUS_META,
  GRADE_LABEL_BY_VALUE,
  type ApplicationStatus,
  type TutorApplicationItem,
} from "@/lib/tuition/constants";
import {
  formatDurationMinutes,
  formatPublicClassLocation,
  formatTuitionRate,
  formatVnd,
  FOUR_WEEK_ESTIMATE_DISCLAIMER,
} from "@/lib/tuition/formatters";

const BADGE_CLASSES: Record<"success" | "warning" | "neutral" | "danger", string> = {
  success: "bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-line)]",
  warning: "bg-[var(--warning-bg)] text-[var(--warning)] border-[var(--warning-line)]",
  neutral: "bg-soft text-muted border-line",
  danger: "bg-[var(--error-bg)] text-[var(--error)] border-[var(--error-line)]",
};

const FILTER_TABS: ReadonlyArray<{ value: "all" | ApplicationStatus; label: string }> = [
  { value: "all", label: "Tất cả" },
  { value: "pending", label: "Đang chờ" },
  { value: "selected", label: "Đã được chọn" },
  { value: "trial_scheduled", label: "Đang học thử" },
  { value: "assigned", label: "Đã nhận lớp" },
  { value: "closed_unselected", label: "Đã đóng" },
  { value: "withdrawn", label: "Đã rút đơn" },
];

function getApplicationBadge(item: TutorApplicationItem): {
  label: string;
  tone: "success" | "warning" | "neutral" | "danger";
} {
  if (item.status === "closed_unselected" && item.class_summary.status === "assigned") {
    return { label: "Đã có gia sư nhận", tone: "danger" };
  }
  return APPLICATION_STATUS_META[item.status];
}

// Navigation affordance only. The destination rechecks ownership and action eligibility.
const KNOWN_ACTIVE_ENGAGEMENT_STATUSES = new Set([
  "selected", "awaiting_payment", "trial_pending", "awaiting_postpaid_fee", "assigned", "disputed",
]);
function engagementHref(item: TutorApplicationItem): string | null {
  if (!["selected", "trial_scheduled", "assigned"].includes(item.status)
    || !item.engagement_id?.trim()
    || !item.engagement_status
    || !KNOWN_ACTIVE_ENGAGEMENT_STATUSES.has(item.engagement_status)) return null;
  return `/transactions/${encodeURIComponent(item.engagement_id)}`;
}

interface ApplicationsViewState {
  scopeKey: string;
  items: TutorApplicationItem[];
  hasFreshData: boolean;
  fromCache: boolean;
}

const EMPTY_APPLICATIONS_STATE: ApplicationsViewState = {
  scopeKey: "",
  items: [],
  hasFreshData: false,
  fromCache: false,
};

function ApplicationsListBody() {
  const router = useRouter();
  const { user, profile, mode, isTutor, isLoading: authLoading, switchMode } = useAuth();
  const userId = typeof user?.id === "string" ? user.id.trim() : "";
  const profileId = typeof profile?.id === "string" ? profile.id.trim() : "";
  const hasScopeMismatch = Boolean(userId && profileId && userId !== profileId);
  const accountId = hasScopeMismatch ? "" : userId || profileId;
  const sessionGeneration = getApiSessionGeneration();
  const canAccessTutorList = mode === "tutor" && isTutor;
  const activeScope = useMemo<PrivateListScope | null>(() => {
    if (authLoading || hasScopeMismatch || !accountId || !canAccessTutorList) return null;
    return { accountId, role: "tutor", sessionGeneration };
  }, [authLoading, hasScopeMismatch, accountId, canAccessTutorList, sessionGeneration]);
  const activeScopeKey = useMemo(
    () => buildPrivateListScopeKey("applications", activeScope),
    [activeScope],
  );

  const [viewState, setViewState] = useState<ApplicationsViewState>(() => {
    if (activeScope && activeScopeKey) {
      const cached = getPrivateListCache<TutorApplicationItem>("applications", activeScope);
      if (cached !== null) {
        return {
          scopeKey: activeScopeKey,
          items: cached,
          hasFreshData: false,
          fromCache: true,
        };
      }
    }
    return EMPTY_APPLICATIONS_STATE;
  });
  const [statusFilter, setStatusFilter] = useState<"all" | ApplicationStatus>("all");
  const [loading, setLoading] = useState(() => {
    if (!activeScope || !activeScopeKey) return false;
    return getPrivateListCache("applications", activeScope) === null;
  });
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [switchingRole, setSwitchingRole] = useState(false);

  const [withdrawingItem, setWithdrawingItem] = useState<TutorApplicationItem | null>(null);
  const [withdrawingBusy, setWithdrawingBusy] = useState(false);
  const [withdrawError, setWithdrawError] = useState("");
  const [withdrawUncertain, setWithdrawUncertain] = useState(false);
  const [statusNotice, setStatusNotice] = useState("");
  const [provisioningId, setProvisioningId] = useState<string | null>(null);
  const [provisionError, setProvisionError] = useState<{ applicationId: string; message: string } | null>(null);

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

  const fetchApplicationsForScope = useCallback(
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
        const data = await fetchMyApplications();
        if (!stillCurrent()) return;
        setPrivateListCache("applications", scope, data);
        setViewState({
          scopeKey,
          items: data,
          hasFreshData: true,
          fromCache: false,
        });
      } catch (err) {
        if (!stillCurrent()) return;
        if (err instanceof TuitionApiError && (err.status === 401 || err.status === 403)) {
          invalidatePrivateListCache("applications", scope);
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
            : "Không tải được danh sách đơn ứng tuyển. Vui lòng thử lại.",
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
    setError("");
    setWithdrawingItem(null);
    setWithdrawingBusy(false);
    setWithdrawError("");
    setWithdrawUncertain(false);
    setStatusNotice("");
    setProvisioningId(null);
    setProvisionError(null);

    if (!activeScope || !activeScopeKey) {
      setViewState(EMPTY_APPLICATIONS_STATE);
      setLoading(false);
      setRefreshing(false);
      return;
    }

    const cached = getPrivateListCache<TutorApplicationItem>("applications", activeScope);
    if (cached !== null) {
      setViewState({
        scopeKey: activeScopeKey,
        items: cached,
        hasFreshData: false,
        fromCache: true,
      });
      setLoading(false);
      void fetchApplicationsForScope(activeScope, activeScopeKey, true);
    } else {
      setViewState({
        scopeKey: activeScopeKey,
        items: [],
        hasFreshData: false,
        fromCache: false,
      });
      void fetchApplicationsForScope(activeScope, activeScopeKey, false);
    }
  }, [activeScope, activeScopeKey, fetchApplicationsForScope]);

  const handleRetry = useCallback(() => {
    if (!activeScope || !activeScopeKey) return;
    const hasCachedPreview =
      viewState.scopeKey === activeScopeKey &&
      viewState.fromCache &&
      !viewState.hasFreshData &&
      viewState.items.length > 0;
    void fetchApplicationsForScope(activeScope, activeScopeKey, hasCachedPreview);
  }, [activeScope, activeScopeKey, fetchApplicationsForScope, viewState]);

  const scopeMatches = Boolean(activeScopeKey) && viewState.scopeKey === activeScopeKey;
  const items = scopeMatches ? viewState.items : EMPTY_APPLICATIONS_STATE.items;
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
      <div className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-muted">
        Đang tải danh sách đơn ứng tuyển của bạn...
      </div>
    );
  }

  if (mode !== "tutor" || !isTutor) {
    return (
      <section className="w-full py-8">
        <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8 shadow-sm space-y-4">
          <h1 className="text-2xl font-bold text-ink">Cần chế độ Gia sư để xem đơn ứng tuyển</h1>
          <p className="text-sm text-muted">
            {isTutor ? (
              <>
                Bạn đang ở chế độ <strong>Người học</strong>. Vui lòng chuyển sang chế độ{" "}
                <strong>Gia sư</strong> để theo dõi và quản lý các đơn ứng tuyển của bạn.
              </>
            ) : (
              "Tài khoản của bạn hiện chưa được xác minh làm Gia sư để quản lý đơn ứng tuyển."
            )}
          </p>
          <div className="flex flex-wrap gap-3">
            {isTutor ? (
              <button
                type="button"
                disabled={switchingRole}
                onClick={async () => {
                  setSwitchingRole(true);
                  try {
                    await switchMode("tutor");
                  } finally {
                    if (mountedRef.current) setSwitchingRole(false);
                  }
                }}
                className="shared-button"
              >
                {switchingRole ? "Đang chuyển..." : "Chuyển sang Gia sư"}
              </button>
            ) : (
              <Link href="/verification-status" className="shared-button">
                Trạng thái xác minh
              </Link>
            )}
            <Link href="/classes" className="shared-button secondary">
              Về bảng tin lớp
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const handleProvisionEngagement = async (applicationId: string) => {
    if (provisioningId || !hasFreshData || !activeScope || !activeScopeKey) return;
    const expectedScope = activeScope;
    const expectedScopeKey = activeScopeKey;
    const expectedGen = expectedScope.sessionGeneration;
    const stillCurrent = () =>
      mountedRef.current &&
      activeScopeKeyRef.current === expectedScopeKey &&
      getApiSessionGeneration() === expectedGen;

    setProvisioningId(applicationId);
    setProvisionError(null);
    invalidatePrivateListCache("applications", expectedScope);
    try {
      const res = await apiFetch<{ engagement_id: string }>(
        `/api/transactions/from-application/${encodeURIComponent(applicationId)}`,
        { method: "POST", expectedGeneration: expectedGen },
      );
      if (!stillCurrent()) return;
      if (res?.engagement_id) {
        router.push(`/transactions/${encodeURIComponent(res.engagement_id)}`);
        return;
      }
      await fetchApplicationsForScope(expectedScope, expectedScopeKey, true);
    } catch (err) {
      if (!stillCurrent()) return;
      setProvisionError({
        applicationId,
        message: err instanceof Error ? err.message : "Chưa thể khởi tạo kết nối lớp học. Vui lòng thử lại.",
      });
    } finally {
      if (stillCurrent()) setProvisioningId(null);
    }
  };

  const handleConfirmWithdraw = async () => {
    if (!withdrawingItem || withdrawingBusy || !hasFreshData || !activeScope || !activeScopeKey) return;
    const expectedScope = activeScope;
    const expectedScopeKey = activeScopeKey;
    const expectedGen = expectedScope.sessionGeneration;
    const targetItem = withdrawingItem;
    const stillCurrent = () =>
      mountedRef.current &&
      activeScopeKeyRef.current === expectedScopeKey &&
      getApiSessionGeneration() === expectedGen;

    setWithdrawingBusy(true);
    setWithdrawError("");
    setWithdrawUncertain(false);
    invalidatePrivateListCache("applications", expectedScope);
    try {
      await withdrawApplication(targetItem.id);
      if (!stillCurrent()) return;
      setWithdrawingItem(null);
      setStatusNotice(`Đã rút đơn ứng tuyển cho lớp “${targetItem.class_summary.title}”.`);
      await fetchApplicationsForScope(expectedScope, expectedScopeKey, true);
    } catch (err) {
      if (!stillCurrent()) return;
      const apiErr = err instanceof TuitionApiError ? err : null;
      if (apiErr && apiErr.status >= 500) {
        setWithdrawUncertain(true);
      }
      setWithdrawError(
        apiErr?.message ||
          "Chưa xác định được kết quả rút đơn. Vui lòng kiểm tra lại danh sách đơn trước khi thử lại.",
      );
    } finally {
      if (stillCurrent()) setWithdrawingBusy(false);
    }
  };

  return (
    <div className="w-full py-4 sm:py-5 space-y-4 tb-page-enter">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-ink">Ứng tuyển của tôi</h1>
          <p className="text-sm text-muted mt-0.5">
            Theo dõi học phí và các đơn đã gửi. Bạn có thể rút đơn khi đơn còn ở trạng thái Đang chờ.
          </p>
        </div>
        <Link href="/classes" className="shared-button whitespace-nowrap">
          Xem bảng tin lớp
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </div>

      {statusNotice && (
        <div
          role="status"
          className="tb-alert-reveal rounded-xl border border-[var(--success-line)] bg-[var(--success-bg)] p-4 text-sm text-[var(--success)] flex items-center gap-2.5"
        >
          <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
          <span>{statusNotice}</span>
        </div>
      )}

      {items.length > 0 && (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Lọc đơn theo trạng thái">
          {FILTER_TABS.map((tab, index) => {
            const active = statusFilter === tab.value;
            const count =
              tab.value === "all"
                ? items.length
                : items.filter((item) => item.status === tab.value).length;
            return (
              <button
                key={tab.value}
                type="button"
                role="tab"
                id={`applications-tab-${tab.value}`}
                aria-controls="applications-panel"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onKeyDown={(event) => {
                  const last = FILTER_TABS.length - 1;
                  const next = {
                    ArrowLeft: index === 0 ? last : index - 1,
                    ArrowRight: index === last ? 0 : index + 1,
                    Home: 0,
                    End: last,
                  }[event.key];
                  if (next === undefined) return;
                  event.preventDefault();
                  setStatusFilter(FILTER_TABS[next].value);
                  document.getElementById(`applications-tab-${FILTER_TABS[next].value}`)?.focus();
                }}
                onClick={() => setStatusFilter(tab.value)}
                className={`tb-tab-btn tb-tabular min-h-[44px] md:min-h-[36px] px-3.5 rounded-full text-sm font-bold border ${
                  active
                    ? "bg-accent text-white border-accent"
                    : "bg-surface text-ink border-line hover:bg-soft"
                }`}
              >
                {tab.label} ({count})
              </button>
            );
          })}
        </div>
      )}

      <div
        id="applications-panel"
        role={items.length ? "tabpanel" : undefined}
        aria-labelledby={items.length ? `applications-tab-${statusFilter}` : undefined}
        tabIndex={items.length ? 0 : undefined}
      >
        {effectiveLoading && (
          <div className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-muted">
            Đang tải danh sách đơn ứng tuyển của bạn...
          </div>
        )}

        {!effectiveLoading && error && items.length === 0 && (
          <div
            role="alert"
            className="rounded-2xl border border-[var(--error-line)] bg-[var(--error-bg)] p-6 space-y-3 text-sm text-[var(--error)]"
          >
            <p className="font-bold">{error}</p>
            <button type="button" onClick={handleRetry} className="shared-button secondary">
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Thử lại
            </button>
          </div>
        )}

        {!effectiveLoading && fromCache && refreshing && !error && (
          <p aria-live="polite" className="text-xs text-muted mb-3">
            Đang cập nhật dữ liệu mới nhất…
          </p>
        )}

        {!effectiveLoading && error && items.length > 0 && (
          <div
            role="alert"
            className="rounded-2xl border border-[var(--error-line)] bg-[var(--error-bg)] p-4 space-y-2 text-sm text-[var(--error)] mb-4"
          >
            <p className="font-bold">{error}</p>
            <button type="button" onClick={handleRetry} className="shared-button secondary">
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Thử lại
            </button>
          </div>
        )}

        {!effectiveLoading && !(error && items.length === 0) && filteredItems.length === 0 && (
          <div className="rounded-2xl border border-line bg-surface p-8 text-center space-y-4">
            <ClipboardList className="w-10 h-10 mx-auto text-muted" aria-hidden="true" />
            <div className="space-y-1">
              <h2 className="text-lg font-bold text-ink">
                {items.length === 0
                  ? "Bạn chưa gửi đơn ứng tuyển"
                  : "Không có đơn nào ở trạng thái này"}
              </h2>
              <p className="text-sm text-muted">
                {items.length === 0
                  ? "Khám phá bảng tin lớp công khai và gửi đơn khi tìm thấy lớp phù hợp."
                  : "Chọn bộ lọc Tất cả để xem lại toàn bộ các đơn ứng tuyển đã gửi."}
              </p>
            </div>
          </div>
        )}

        {!effectiveLoading && !(error && items.length === 0) && filteredItems.length > 0 && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {filteredItems.map((item) => {
              const cls = item.class_summary;
              const badge = getApplicationBadge(item);
              const allSubjects = [cls.subject, ...cls.additional_subjects].join(", ");
              const shortCode = `REQ-${item.request_id.slice(0, 6).toUpperCase()}`;
              const classCanOpen = cls.status === "available" || cls.status === "in_trial";
              const handoffDescId = `application-handoff-${item.id}`;
              const handoffHref = engagementHref(item);

              return (
                <article
                  key={item.id}
                  className="tb-card-hover rounded-xl border border-line bg-surface p-4 shadow-xs space-y-3 flex flex-col justify-between"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <h2 className="text-lg font-bold text-ink break-words">{cls.title}</h2>
                      <p className="text-sm text-muted mt-0.5">
                        {shortCode} · {allSubjects} · {GRADE_LABEL_BY_VALUE[cls.grade]} ·{" "}
                        {formatPublicClassLocation(cls)}
                      </p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 self-start items-center px-3 py-1.5 rounded-full border text-sm font-bold ${
                        badge.label.length > 14
                          ? "whitespace-normal text-center leading-snug sm:whitespace-nowrap"
                          : "whitespace-nowrap"
                      } ${BADGE_CLASSES[badge.tone]}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-xl bg-soft p-3.5 text-sm">
                    <div>
                      <span className="text-sm font-bold text-muted block">
                        {cls.price_unit === "session"
                          ? "Học phí lớp (theo buổi)"
                          : "Học phí lớp (lớp cũ theo giờ)"}
                      </span>
                      <strong className="text-accent">
                        {formatTuitionRate(cls.budget, cls.price_unit)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-sm font-bold text-muted block">Thời lượng &amp; số buổi</span>
                      <strong className="text-ink">
                        {cls.sessions_per_week} buổi/tuần · {formatDurationMinutes(cls.session_minutes)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-sm font-bold text-muted block">Giá bạn đề xuất</span>
                      <strong className="text-ink">
                        {item.proposed_rate !== null && item.proposed_rate_unit
                          ? formatTuitionRate(item.proposed_rate, item.proposed_rate_unit)
                          : `Theo mức lớp (${formatTuitionRate(cls.budget, cls.price_unit)})`}
                      </strong>
                    </div>
                  </div>

                  {cls.recruitment_paused && (
                    <p className="text-sm font-bold text-[var(--warning)]">
                      Lớp học này hiện đang tạm dừng tuyển gia sư.
                    </p>
                  )}

                  {cls.four_week_estimate_vnd !== null && (
                    <p className="text-sm text-muted">
                      {FOUR_WEEK_ESTIMATE_DISCLAIMER}:{" "}
                      <strong className="text-ink">{formatVnd(cls.four_week_estimate_vnd)}</strong>
                    </p>
                  )}

                  {item.note && (
                    <p className="text-sm text-ink rounded-lg border border-line bg-paper px-3.5 py-2.5">
                      <strong>Lời nhắn đã gửi:</strong> {item.note}
                    </p>
                  )}

                  {item.status === "closed_unselected" && (
                    <p className="text-sm text-muted">
                      {cls.status === "assigned"
                        ? "Lớp đã có gia sư khác nhận, đơn của bạn không còn được xét."
                        : "Yêu cầu học đã đóng trước khi chọn đơn của bạn."}
                    </p>
                  )}

                  {item.status === "withdrawn" && (
                    <p className="text-sm text-muted">
                      {classCanOpen && !cls.recruitment_paused
                        ? "Lớp đang mở nhận đơn — bạn có thể ứng tuyển lại trực tiếp trên trang chi tiết lớp."
                        : "Bạn đã rút đơn ứng tuyển này."}
                    </p>
                  )}

                  {["selected", "trial_scheduled", "assigned"].includes(item.status) && (
                    <div className="rounded-xl border border-[var(--success-line)] bg-[var(--success-bg)] p-4 text-sm space-y-3">
                      {item.status === "selected" && <p>Quản trị viên đã chọn bạn cho lớp này. Việc chọn chưa xác nhận giao lớp hoặc thanh toán.</p>}
                      {handoffHref ? <>
                        <Link href={handoffHref} aria-describedby={handoffDescId} className="shared-button secondary">Xem kết nối lớp học</Link>
                        <p id={handoffDescId}>Mở trang để xem trạng thái và các bước khả dụng. Việc mở trang không thực hiện thanh toán hoặc thay đổi lịch học.</p>
                      </> : (
                        <div className="space-y-2.5">
                          <p>Chưa có kết nối lớp học khả dụng. Vui lòng tải lại danh sách để kiểm tra.</p>
                          {item.status === "selected" && !item.engagement_id?.trim() ? (
                            <button
                              type="button"
                              disabled={!hasFreshData || provisioningId === item.id}
                              onClick={() => void handleProvisionEngagement(item.id)}
                              className="shared-button disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {provisioningId === item.id ? "Đang khởi tạo…" : "Khởi tạo kết nối lớp học"}
                            </button>
                          ) : null}
                          {provisionError?.applicationId === item.id && provisioningId === null ? (
                            <p role="alert" className="text-sm font-bold text-[var(--error)]">{provisionError.message}</p>
                          ) : null}
                        </div>
                      )}
                    </div>
                  )}

                  <div className="pt-3 border-t border-line flex flex-wrap items-center justify-between gap-3 text-sm">
                    <span className="text-sm text-muted">
                      Mã đơn: <code>{item.id.slice(0, 8)}</code>
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {classCanOpen && (
                        <Link href={`/classes/${item.request_id}`} className="shared-button secondary">
                          {item.status === "withdrawn" && !cls.recruitment_paused
                            ? "Xem lớp / Ứng tuyển lại"
                            : "Xem lớp học"}
                        </Link>
                      )}
                      {item.can_withdraw && item.status === "pending" && (
                        <button
                          type="button"
                          disabled={!hasFreshData}
                          onClick={() => {
                            if (!hasFreshData) return;
                            setWithdrawingItem(item);
                            setWithdrawError("");
                            setWithdrawUncertain(false);
                          }}
                          className="shared-button secondary disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Rút đơn ứng tuyển
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {withdrawingItem && (
        <Dialog
          title="Rút đơn ứng tuyển?"
          onClose={() => {
            if (!withdrawingBusy) setWithdrawingItem(null);
          }}
        >
          <div className="space-y-4">
            <p className="text-sm text-muted">
              Bạn chắc chắn muốn rút đơn ứng tuyển cho lớp{" "}
              <strong className="text-ink">{withdrawingItem.class_summary.title}</strong>? Chỉ các đơn ở trạng thái{" "}
              <strong>Đang chờ</strong> mới có thể rút.
            </p>
            {withdrawError && (
              <div
                role="alert"
                className={`rounded-xl border p-3 text-sm space-y-2 ${
                  withdrawUncertain
                    ? "border-[var(--warning-line)] bg-[var(--warning-bg)] text-[var(--warning)]"
                    : "border-[var(--error-line)] bg-[var(--error-bg)] text-[var(--error)]"
                }`}
              >
                <p>{withdrawError}</p>
                {withdrawUncertain && (
                  <button
                    type="button"
                    onClick={async () => {
                      setWithdrawingItem(null);
                      if (activeScope && activeScopeKey) {
                        invalidatePrivateListCache("applications", activeScope);
                        await fetchApplicationsForScope(activeScope, activeScopeKey, true);
                      }
                    }}
                    className="shared-button secondary"
                  >
                    Tải lại danh sách để kiểm tra
                  </button>
                )}
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-3 pt-1">
              <button
                type="button"
                disabled={withdrawingBusy}
                onClick={() => setWithdrawingItem(null)}
                className="shared-button secondary flex-1"
              >
                Quay lại
              </button>
              <button
                type="button"
                disabled={withdrawingBusy || withdrawUncertain || !hasFreshData}
                aria-busy={withdrawingBusy}
                onClick={handleConfirmWithdraw}
                className="shared-button flex-1"
              >
                {withdrawingBusy ? "Đang rút đơn..." : "Xác nhận rút đơn"}
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}

export function MyApplicationsList() {
  return (
    <PrivateArea action="xem đơn ứng tuyển của bạn" next="/applications">
      <ApplicationsListBody />
    </PrivateArea>
  );
}
