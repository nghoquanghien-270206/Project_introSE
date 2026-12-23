"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import { apiFetch, ApiClientError, createOperationId, getApiSessionGeneration } from "@/lib/apiClient";
import { formatVnd, formatVnDateTimeIct, formatDurationMinutesVi } from "@/lib/formatters";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/ToastHost";

interface PlanOffer {
  payment_plan: "prepaid" | "postpaid";
  label: string;
  commission_rate: number;
  fee_due_vnd: number;
  deposit_vnd: number;
  selectable: boolean;
  disabled_reason: string | null;
}

interface PlansResponse {
  engagement: Record<string, any>;
  quote: {
    tuition_amount_vnd: number;
    tuition_unit: "hour" | "session";
    sessions_per_week: number;
    session_duration_minutes: number;
    slot_durations_minutes: number[];
    monthly_tuition_vnd: number;
    quote_changed: boolean;
  };
  is_pilot_window: boolean;
  pilot_ends_at: string;
  initial_payment_open_due_at: string;
  is_open_window_expired?: boolean;
  has_verified_payout_account: boolean;
  verified_payout_account: {
    id: string;
    bank_name: string;
    account_number_last4: string;
    account_holder_name: string;
    verification_status: string;
  } | null;
  offers: PlanOffer[];
}

// Keep unresolved submissions across client navigation in the same authenticated session.
let generation = getApiSessionGeneration();
const pendingPlans = new Map<string, { operationId: string; plan: PlanOffer["payment_plan"] }>();
const uncertain = "Chưa xác định được kết quả gửi. Vui lòng kiểm tra trạng thái trước khi tiếp tục.";

export function FeePlanSelector({ engagementId }: { engagementId: string }) {
  return <PlanForm key={engagementId} engagementId={engagementId} />;
}

function PlanForm({ engagementId }: { engagementId: string }) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [state, setState] = useState<"loading" | "ready" | "error" | "outcome_unknown" | "confirmed">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [data, setData] = useState<PlansResponse | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<PlanOffer["payment_plan"]>("prepaid");
  const [submitting, setSubmitting] = useState(false);
  const [checking, setChecking] = useState(false);
  const active = useRef(false);
  const latestLoad = useRef(0);
  const session = getApiSessionGeneration();

  const load = useCallback(async (notice = "") => {
    const request = ++latestLoad.current;
    const isCurrent = () => active.current && session === getApiSessionGeneration() && request === latestLoad.current;
    if (pendingPlans.has(engagementId)) setChecking(true);
    else setState("loading");
    try {
      const res = await apiFetch<PlansResponse>(`/api/transactions/${engagementId}/plans`);
      if (!isCurrent()) return;
      const { engagement } = res;
      if (engagement.id !== engagementId) throw new Error("Không thể xác minh giao dịch. Vui lòng kiểm tra lại.");
      const pending = pendingPlans.get(engagementId);
      const closed = engagement.status === "cancelled" || engagement.status === "expired" || res.is_open_window_expired;
      if (pending && !closed) {
        setSelectedPlan(pending.plan);
        const matched = engagement.commit_operation_id === pending.operationId
          && engagement.payment_plan === pending.plan && engagement.status === "awaiting_payment";
        if (!matched) {
          setData((previous) => previous ?? res);
          setState("outcome_unknown");
          setErrorMessage(uncertain);
          return;
        }
        setState("confirmed");
        setErrorMessage("");
      } else {
        const allowPostpaid = res.offers.some((o) => o.payment_plan === "postpaid" && o.selectable);
        setSelectedPlan(pending?.plan ?? (engagement.payment_plan === "postpaid" && allowPostpaid ? "postpaid" : "prepaid"));
        setState("ready");
        setErrorMessage(closed ? "" : notice);
      }
      pendingPlans.delete(engagementId);
      setData(res);
    } catch (err) {
      if (!isCurrent()) return;
      const pending = pendingPlans.has(engagementId);
      setState(pending ? "outcome_unknown" : "error");
      const message = err instanceof Error ? err.message : "Không thể tải báo giá phương án phí.";
      setErrorMessage(pending ? `Chưa xác định được kết quả gửi. ${message}` : message);
    } finally {
      if (isCurrent()) setChecking(false);
    }
  }, [engagementId, session]);

  useEffect(() => {
    active.current = true;
    if (generation !== session) {
      pendingPlans.clear();
      generation = session;
    }
    void load();
    return () => { active.current = false; };
  }, [load, session]);

  const locked = submitting || state !== "ready";
  const selectedOffer = data?.offers.find((o) => o.payment_plan === selectedPlan && o.selectable);
  const isOpenWindowExpired = Boolean(data?.is_open_window_expired || data?.engagement.status === "expired");
  const isCancelledOrExpired = data?.engagement.status === "cancelled" || isOpenWindowExpired;
  const unavailable = isCancelledOrExpired || !data?.offers.some((o) => o.selectable);

  const handleCommit = async () => {
    if (!data || !selectedOffer || locked || unavailable || pendingPlans.has(engagementId)) return;
    const operationId = createOperationId();
    pendingPlans.set(engagementId, { operationId, plan: selectedPlan });
    setSubmitting(true);
    setErrorMessage("");
    try {
      const result = await apiFetch<{
        engagement_id: string; status: string; obligation_id: string; obligation_kind: string;
      }>(`/api/transactions/${engagementId}/plans`, {
        method: "POST",
        body: {
          operation_id: operationId,
          payment_plan: selectedPlan,
          expected_monthly_vnd: data.quote.monthly_tuition_vnd,
          expected_fee_vnd: selectedOffer.fee_due_vnd,
        },
      });
      if (!active.current || session !== getApiSessionGeneration()) return;
      if (result?.engagement_id !== engagementId || result.status !== "awaiting_payment" || !result.obligation_id
        || result.obligation_kind !== (selectedPlan === "postpaid" ? "postpaid_deposit" : "prepaid_fee")) {
        throw new ApiClientError("outcome_unknown", 200, uncertain);
      }
      pendingPlans.delete(engagementId);
      setState("confirmed");
      pushToast("Đã ghi nhận phương án phí nhận lớp.", "success");
      router.push(`/transactions/${engagementId}/pay`);
    } catch (err) {
      if (session !== getApiSessionGeneration() || pendingPlans.get(engagementId)?.operationId !== operationId) return;
      if (!(err instanceof ApiClientError) || err.kind === "outcome_unknown" || err.status === 408) {
        setState("outcome_unknown");
        setErrorMessage(uncertain);
      } else {
        pendingPlans.delete(engagementId);
        if (!active.current) return;
        if (err.kind === "conflict") await load(err.message);
        else setErrorMessage(err.message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (state === "loading") {
    return (
      <div className="py-4 sm:py-5 form-shell space-y-4">
        <div className="h-8 w-56 rounded-[var(--radius-control)] tb-skeleton" />
        <div className="h-64 rounded-[var(--radius-card)] border border-[var(--line)] tb-skeleton" />
      </div>
    );
  }

  if (state === "error" || (!data && state === "outcome_unknown")) {
    return (
      <div className="py-4 sm:py-5 form-shell">
        <Card className="border-[var(--error-line)] bg-[var(--error-bg)] space-y-3">
          <p className="text-[15px] font-bold text-[var(--error)]">{errorMessage}</p>
          <Button loading={checking} onClick={() => void load()}>{state === "outcome_unknown" ? "Kiểm tra trạng thái" : "Thử lại"}</Button>
        </Card>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="py-4 sm:py-5 form-shell space-y-4">
      <div className="space-y-1">
        <Link href={`/transactions/${engagementId}`} className="inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-bold text-[var(--accent)]">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Quay lại chi tiết giao dịch
        </Link>
        <h1 className="text-2xl font-bold text-[var(--ink)]">Phương án phí nhận lớp</h1>
        <p className="text-[14px] text-[var(--muted)]">
          Hạn mở QR thanh toán đầu tiên: <strong>{formatVnDateTimeIct(data.initial_payment_open_due_at)}</strong> (mỗi phiên QR có đủ 15 phút từ lúc tạo).
        </p>
      </div>

      {data.quote.quote_changed ? (
        <Card className="border-[var(--warning-line)] bg-[var(--warning-bg)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-[14px] font-bold text-[var(--ink)]">
            Thông tin học phí nguồn vừa thay đổi. Hệ thống đã cập nhật báo giá mới nhất trước khi bạn chọn phương án.
          </p>
          <Button disabled={locked} variant="secondary" onClick={() => void load()}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Làm mới báo giá
          </Button>
        </Card>
      ) : null}

      <Card className="space-y-3">
        <h2 className="text-lg font-bold text-[var(--ink)]">Cơ sở tính học phí 4 tuần</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[14px]">
          <div>
            <span className="text-[var(--muted)]">Mức học phí: </span>
            <strong>
              {formatVnd(data.quote.tuition_amount_vnd)} / {data.quote.tuition_unit === "hour" ? "giờ" : "buổi"}
            </strong>
          </div>
          <div>
            <span className="text-[var(--muted)]">Tần suất: </span>
            <strong>{data.quote.sessions_per_week} buổi/tuần</strong>
          </div>
          <div>
            <span className="text-[var(--muted)]">Thời lượng buổi học: </span>
            <strong>{formatDurationMinutesVi(data.quote.session_duration_minutes)}</strong>
          </div>
          <div>
            <span className="text-[var(--muted)]">Học phí 4 tuần tạm tính: </span>
            <strong className="text-[var(--accent)]">{formatVnd(data.quote.monthly_tuition_vnd)}</strong>
          </div>
        </div>
      </Card>

      {data.is_pilot_window && !data.has_verified_payout_account ? (
        <Card className="border-[var(--warning-line)] bg-[var(--warning-bg)] space-y-2">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-5 w-5 text-[var(--warning)] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1.5">
              <p className="text-[15px] font-bold text-[var(--ink)]">
                Chưa thể chọn Trả sau 35% · Cọc 100.000 ₫ vì thiếu tài khoản nhận hoàn đã xác minh
              </p>
              <p className="text-[14px] text-[var(--ink)]">
                Bạn cần đăng ký và được xác minh ít nhất một tài khoản ngân hàng nhận hoàn cọc trong mục Tài khoản trước khi chọn Trả sau. Bạn vẫn có thể chọn phương án Trả trước ngay bây giờ.
              </p>
              <Link className="shared-button secondary" href="/account/settings">
                Đi tới cài đặt tài khoản
              </Link>
            </div>
          </div>
        </Card>
      ) : null}

      {data.has_verified_payout_account && data.verified_payout_account ? (
        <Card className="bg-[var(--soft)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="h-5 w-5 text-[var(--success)] shrink-0" aria-hidden="true" />
            <p className="text-[14px]">
              Tài khoản nhận hoàn đã xác minh: <strong>{data.verified_payout_account.bank_name} · ****{data.verified_payout_account.account_number_last4}</strong>
            </p>
          </div>
          <Badge variant="success">Đã xác minh</Badge>
        </Card>
      ) : null}

      <div role="radiogroup" aria-label="Chọn phương án phí nhận lớp" className="space-y-3">
        {data.offers.map((offer) => {
          const isSelected = selectedPlan === offer.payment_plan;
          return (
            <label
              key={offer.payment_plan}
              className={`plan-card block rounded-[var(--radius-card)] border p-5 ${locked ? "cursor-not-allowed" : "cursor-pointer"} ${
                !offer.selectable ? "opacity-60 cursor-not-allowed bg-[var(--soft)] border-[var(--line)]" : ""
              } ${
                isSelected && offer.selectable
                  ? "border-[var(--accent)] bg-[var(--sage)] ring-2 ring-[var(--accent)]"
                  : "border-[var(--line)] bg-[var(--surface)]"
              }`}
            >
              <span className="flex items-start gap-3">
                <input
                  type="radio"
                  name="payment_plan"
                  value={offer.payment_plan}
                  checked={isSelected}
                  disabled={locked || unavailable || !offer.selectable}
                  onChange={() => setSelectedPlan(offer.payment_plan)}
                  className="mt-1 h-4 w-4 accent-[var(--accent)]"
                />
                <span className="block flex-1 space-y-1.5">
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-lg font-bold text-[var(--ink)]">{offer.label}</span>
                    <strong className="text-lg text-[var(--accent)]">
                      {offer.payment_plan === "postpaid"
                        ? `Cọc ngay ${formatVnd(offer.deposit_vnd)} · Phí sau buổi đầu ${formatVnd(offer.fee_due_vnd)}`
                        : formatVnd(offer.fee_due_vnd)}
                    </strong>
                  </span>
                  {offer.disabled_reason ? (
                    <span className="block text-[14px] font-bold text-[var(--error)]">{offer.disabled_reason}</span>
                  ) : null}
                </span>
              </span>
            </label>
          );
        })}
      </div>

      {errorMessage ? (
        <Card className="border-[var(--error-line)] bg-[var(--error-bg)] space-y-3 tb-alert-reveal">
          <p role="alert" className="text-[14px] font-bold text-[var(--error)]">
            {errorMessage}
          </p>
          {state === "outcome_unknown" ? (
            <Button loading={checking} loadingText="Đang kiểm tra…" onClick={() => void load()}>
              Kiểm tra trạng thái
            </Button>
          ) : null}
        </Card>
      ) : null}

      {state === "confirmed" ? (
        <p role="status" className="text-[14px] font-bold text-[var(--ink)]">Đã ghi nhận phương án phí nhận lớp.</p>
      ) : null}

      {isCancelledOrExpired ? (
        <Card className="border-[var(--error-line)] bg-[var(--error-bg)] tb-alert-reveal">
          <div role="alert" className="space-y-3">
            <p className="text-[15px] font-bold text-[var(--error)]">
              {isOpenWindowExpired
                ? "Đã quá thời hạn 24 giờ mở thanh toán kể từ khi được chọn. Lượt nhận lớp này đã bị hủy và không thể tiếp tục thanh toán."
                : "Lượt nhận lớp này đã kết thúc hoặc bị hủy nên không thể chọn lại phương án phí."}
            </p>
            <div className="flex flex-wrap gap-3">
              <Link className="shared-button secondary" href={`/transactions/${engagementId}`}>
                Quay lại chi tiết giao dịch
              </Link>
              <Link className="shared-button secondary" href="/applications">
                Xem đơn ứng tuyển
              </Link>
            </div>
          </div>
        </Card>
      ) : null}

      <div className="flex flex-wrap justify-end gap-3">
        <Link className="shared-button secondary" href={`/transactions/${engagementId}`}>
          {unavailable ? "Quay lại chi tiết" : "Để sau"}
        </Link>
        {state === "confirmed" && !unavailable && selectedOffer ? (
          <Link className="shared-button primary" href={`/transactions/${engagementId}/pay`}>
            Tiếp tục mở mã thanh toán QR
          </Link>
        ) : !unavailable ? (
          <Button disabled={locked || !selectedOffer} loading={submitting} loadingText="Đang xác nhận…" onClick={() => void handleCommit()}>
            Tiếp tục mở mã thanh toán QR
          </Button>
        ) : null}
      </div>
    </div>
  );
}
