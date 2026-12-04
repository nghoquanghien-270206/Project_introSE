"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, AlertTriangle, CheckCircle2, RefreshCw } from "lucide-react";
import { apiFetch, ApiClientError, createOperationId } from "@/lib/apiClient";
import { formatVnd, formatVnDateTimeIct } from "@/lib/formatters";
import { formatLessonDurations } from "@/lib/tuition/formatters";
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
    session_duration_minutes: number | null;
    lesson_terms?: {
      version: number;
      schedule_type: "fixed" | "flexible";
      sessions_per_week: number;
      lesson_durations_minutes: number[];
      schedule_slots: Array<{ day_of_week: string; start_time: string; end_time: string }>;
    } | null;
    slot_durations_minutes: number[];
    monthly_tuition_vnd: number;
    quote_changed: boolean;
  };
  is_pilot_window: boolean;
  pilot_ends_at: string;
  initial_payment_open_due_at: string;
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

export function FeePlanSelector({ engagementId }: { engagementId: string }) {
  const router = useRouter();
  const { pushToast } = useToast();
  const [state, setState] = useState<"loading" | "ready" | "error" | "outcome_unknown">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [data, setData] = useState<PlansResponse | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<"prepaid" | "postpaid">("prepaid");
  const [submitting, setSubmitting] = useState(false);
  const [opId, setOpId] = useState(() => createOperationId());

  const load = useCallback(async () => {
    setState("loading");
    setErrorMessage("");
    try {
      const res = await apiFetch<PlansResponse>(`/api/transactions/${engagementId}/plans`);
      setData(res);
      setSelectedPlan(res.engagement.payment_plan === "postpaid" && res.has_verified_payout_account ? "postpaid" : "prepaid");
      setState("ready");
    } catch (err) {
      setState("error");
      setErrorMessage(err instanceof Error ? err.message : "Không thể tải báo giá phương án phí.");
    }
  }, [engagementId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCommit = async () => {
    if (!data) return;
    setSubmitting(true);
    setErrorMessage("");
    try {
      await apiFetch(`/api/transactions/${engagementId}/plans`, {
        method: "POST",
        body: {
          operation_id: opId,
          payment_plan: selectedPlan,
          expected_monthly_vnd: data.quote.monthly_tuition_vnd,
          expected_fee_vnd:
            data.offers.find((o) => o.payment_plan === selectedPlan)?.fee_due_vnd ?? data.engagement.fee_due_vnd,
          expected_lesson_terms: data.quote.lesson_terms ?? undefined,
        },
      });
      pushToast("Đã ghi nhận phương án phí nhận lớp.", "success");
      router.push(`/transactions/${engagementId}/pay`);
    } catch (err) {
      if (err instanceof ApiClientError && err.kind === "outcome_unknown") {
        setState("outcome_unknown");
        setErrorMessage(err.message);
      } else if (err instanceof ApiClientError && err.kind === "conflict") {
        setErrorMessage(err.message);
        await load();
        setOpId(createOperationId());
      } else {
        setErrorMessage(err instanceof Error ? err.message : "Không thể xác nhận phương án phí.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (state === "loading") {
    return (
      <div className="py-8 form-shell space-y-4">
        <div className="h-8 w-56 rounded-[var(--radius-control)] tb-skeleton" />
        <div className="h-64 rounded-[var(--radius-card)] border border-[var(--line)] tb-skeleton" />
      </div>
    );
  }

  if (state === "error" && !data) {
    return (
      <div className="py-8 form-shell">
        <Card className="border-[var(--error-line)] bg-[var(--error-bg)] space-y-3">
          <p className="text-[15px] font-bold text-[var(--error)]">{errorMessage}</p>
          <Button onClick={() => void load()}>Thử lại</Button>
        </Card>
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="py-8 form-shell space-y-6">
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
          <Button variant="secondary" onClick={() => void load()}>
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
            <strong>
              {formatLessonDurations(
                data.quote.lesson_terms?.lesson_durations_minutes,
                data.quote.session_duration_minutes,
              )}
            </strong>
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
              className={`plan-card block rounded-[var(--radius-card)] border p-5 cursor-pointer ${
                !offer.selectable ? "opacity-60 cursor-not-allowed bg-[var(--soft)] border-[var(--line)]" : ""
              } ${
                isSelected && offer.selectable
                  ? "border-[var(--accent)] bg-[var(--sage)] ring-2 ring-[var(--accent)]"
                  : "border-[var(--line)] bg-[var(--surface)]"
              }`}
            >
              <div className="flex items-start gap-3">
                <input
                  type="radio"
                  name="payment_plan"
                  value={offer.payment_plan}
                  checked={isSelected}
                  disabled={!offer.selectable}
                  onChange={() => setSelectedPlan(offer.payment_plan)}
                  className="mt-1 h-4 w-4 accent-[var(--accent)]"
                />
                <div className="flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-lg font-bold text-[var(--ink)]">{offer.label}</span>
                    <strong className="text-lg text-[var(--accent)]">
                      {offer.payment_plan === "postpaid"
                        ? `Cọc ngay ${formatVnd(offer.deposit_vnd)} · Phí sau buổi đầu ${formatVnd(offer.fee_due_vnd)}`
                        : formatVnd(offer.fee_due_vnd)}
                    </strong>
                  </div>
                  <p className="text-[14px] text-[var(--muted)]">
                    {offer.payment_plan === "postpaid"
                      ? "Khoản cọc 100.000 ₫ là khoản tách biệt để giữ chỗ và mở liên hệ người học, KHÔNG trừ vào phí 35% sau buổi đầu tiên."
                      : "Không có giai đoạn học thử; hệ thống mở khóa thông tin liên hệ ngay sau khi đối soát đủ phí môi giới."}
                  </p>
                  {offer.disabled_reason ? (
                    <p className="text-[14px] font-bold text-[var(--error)]">{offer.disabled_reason}</p>
                  ) : null}
                </div>
              </div>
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
            <Button variant="secondary" onClick={() => void load()}>
              Kiểm tra trạng thái
            </Button>
          ) : null}
        </Card>
      ) : null}

      <div className="flex flex-wrap justify-end gap-3">
        <Link className="shared-button secondary" href={`/transactions/${engagementId}`}>
          Để sau
        </Link>
        <Button loading={submitting} loadingText="Đang xác nhận…" onClick={() => void handleCommit()}>
          Tiếp tục mở mã thanh toán QR
        </Button>
      </div>
    </div>
  );
}
