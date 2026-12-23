"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Copy, ExternalLink, RefreshCw, ShieldCheck } from "lucide-react";
import { apiFetch, ApiClientError, createOperationId } from "@/lib/apiClient";
import { formatVnDate, formatVnDateTimeIct, formatVnd, previewRoundedThousandVnd } from "@/lib/formatters";
import {
  DEPOSIT_STATUS_UI,
  ENGAGEMENT_STATUS_UI,
  EXCEPTION_DISPOSITION_UI,
  formatPaymentExceptionReason,
  formatRecruitmentPauseReason,
  getStatusUi,
  PAYMENT_EXCEPTION_STATUS_UI,
  PAYOUT_STATUS_UI,
  REFERRAL_STATUS_UI,
  TICKET_STATUS_UI,
} from "@/lib/insuranceStatus";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField } from "@/components/ui/FormField";
import { useToast } from "@/components/ui/ToastHost";
import { AdminPayoutAccountSummary, ManualPayoutModal } from "@/components/admin/disputes/ManualPayoutModal";

const TICKET_ACTIONABLE_STATUSES = new Set(["open", "under_review", "awaiting_evidence"]);
const DEPOSIT_REFUND_ACTIONABLE_STATUSES = new Set(["pending_review"]);

function formatAdminPayoutDestination(
  account: AdminPayoutAccountSummary | null | undefined,
  fallbackRef?: string | null,
): string | undefined {
  if (account) {
    const bankName = String(account.bank_name || "").trim();
    const bankCode = String(account.bank_code || "").trim();
    const fullNumber = String(account.account_number_ref || "").trim();
    const last4 = String(account.account_number_last4 || "").trim();
    const holder = String(account.account_holder_name || "").trim();
    const bankLabel = bankName && bankCode ? `${bankName} (${bankCode})` : bankName;
    if (fullNumber) {
      const holderPart = holder ? ` · Chủ TK: ${holder}` : "";
      return `${bankLabel} · STK: ${fullNumber}${holderPart}`.replace(/^ · /, "");
    }
    if (bankName && last4) {
      return `${bankName} · ****${last4}`;
    }
  }
  const cleanFallback = typeof fallbackRef === "string" ? fallbackRef.trim() : "";
  return cleanFallback || undefined;
}

export type AdminCaseKind = "ticket" | "payment_exception" | "deposit_refund";

export interface SuspensionReferralSummary {
  id: string;
  tutor_profile_id: string;
  account_id: string;
  source_ticket_id: string;
  reason_summary: string;
  status: "pending" | "suspended" | "dismissed";
  referred_at: string;
  decided_at?: string | null;
  decision_note?: string | null;
  review_version?: number;
}

interface CreateSuspensionReferralResponse extends SuspensionReferralSummary {
  deduplicated?: boolean;
}

const TICKET_CATEGORY_TITLES: Record<string, string> = {
  insurance: "Hồ sơ yêu cầu hoàn phí bảo hiểm 30 ngày",
  deposit: "Hồ sơ khiếu nại tiền đặt cọc",
  trial_dispute: "Hồ sơ tranh chấp giai đoạn học thử",
  payment: "Hồ sơ hỗ trợ giao dịch chuyển khoản",
  general: "Hồ sơ yêu cầu hỗ trợ chung",
};

const DECISION_OUTCOME_LABELS: Record<string, string> = {
  refund_full: "Hoàn trả 100%",
  refund_partial: "Hoàn trả theo tỷ lệ số buổi",
  rejected: "Bác yêu cầu (đóng hồ sơ)",
  no_payout: "Không chi hoàn tiền",
  reinstated: "Khôi phục phân công lớp",
  clarification_requested: "Yêu cầu bổ sung thông tin / minh chứng",
  approve_insurance_refund: "Chấp thuận hoàn phí bảo hiểm",
  approve_deposit_refund: "Chấp thuận hoàn tiền đặt cọc",
  reverse_deposit_forfeiture: "Đảo ngược thu cọc để chi hoàn",
  accept_late_reinstatement: "Khôi phục phân công lớp (chuyển khoản trễ)",
  approve_unapplied_payment_refund: "Hoàn tiền chuyển khoản ngoại lệ",
  request_clarification: "Yêu cầu bổ sung thông tin / minh chứng",
  reject: "Bác yêu cầu (đóng hồ sơ)",
};

const TICKET_REFUND_ACTIONS = new Set([
  "approve_insurance_refund",
  "approve_deposit_refund",
  "approve_unapplied_payment_refund",
]);

const TICKET_REOPEN_ACTIONS = new Set([
  "approve_insurance_refund",
  "approve_deposit_refund",
  "reverse_deposit_forfeiture",
  "no_payout",
  "reject",
]);

export function AdminDisputeDetail({
  caseId,
  caseKind,
}: {
  caseId: string;
  caseKind: AdminCaseKind;
}) {
  const { pushToast } = useToast();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const actionTouchedRef = useRef(false);

  // Decision / resolution form state (preserved cleanly on 409 conflict!)
  const [operationId, setOperationId] = useState<string>(() => createOperationId());
  const [action, setAction] = useState<string>(
    caseKind === "deposit_refund"
      ? "approve"
      : caseKind === "payment_exception"
        ? "refund_unapplied_transfer"
        : "approve_insurance_refund",
  );
  const [participantReason, setParticipantReason] = useState("");
  const [internalNote, setInternalNote] = useState("");
  const [adminContactRecord, setAdminContactRecord] = useState("");
  const [verifiedStartDate, setVerifiedStartDate] = useState("");
  const [verifiedSessionsTaught, setVerifiedSessionsTaught] = useState("0");
  const [approvedRefundVnd, setApprovedRefundVnd] = useState("");
  const [selectedExceptionLedgerId, setSelectedExceptionLedgerId] = useState("");
  const [learnerReopenConsent, setLearnerReopenConsent] = useState(false);
  const [learnerReinstatementConsent, setLearnerReinstatementConsent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [conflictAlert, setConflictAlert] = useState("");
  const [referralReason, setReferralReason] = useState("");
  const [referralSubmitting, setReferralSubmitting] = useState(false);
  const [referralError, setReferralError] = useState("");
  const [payoutModal, setPayoutModal] = useState<{
    payoutKind: "payout" | "deposit_refund" | "payment_exception";
    payoutId: string;
    amountVnd: number;
    destinationLabel?: string;
    destinationAccount?: AdminPayoutAccountSummary | null;
  } | null>(null);
  const [showDepositReversalForm, setShowDepositReversalForm] = useState(false);
  const [copiedAccount, setCopiedAccount] = useState(false);
  const [reopenConsentAfterDecision, setReopenConsentAfterDecision] = useState(false);
  const [reopenBusy, setReopenBusy] = useState(false);
  const [reopenError, setReopenError] = useState("");
  const [includeSuspensionReferral, setIncludeSuspensionReferral] = useState(false);
  const [pendingReferralRetry, setPendingReferralRetry] = useState(false);

  const handleCopyAccount = async (accNumber: string) => {
    try {
      await navigator.clipboard?.writeText(accNumber);
    } catch {
      // Non-blocking fallback
    } finally {
      setCopiedAccount(true);
      window.setTimeout(() => setCopiedAccount(false), 2000);
    }
  };

  const loadDetail = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const path =
        caseKind === "deposit_refund"
          ? `/api/admin/deposit-refunds/${caseId}`
          : caseKind === "payment_exception"
            ? `/api/admin/payment-exceptions/${caseId}`
            : `/api/admin/disputes/${caseId}`;
      const res = await apiFetch<any>(path);
      setData(res);

      const completedLedgerIds = new Set(
        (Array.isArray(res.payment_exception_dispositions) ? res.payment_exception_dispositions : [])
          .filter((d: any) => d?.status === "completed")
          .map((d: any) => String(d?.ledger_id || ""))
          .filter(Boolean),
      );
      const eligibleExceptionLedgers = Array.isArray(res.ledger)
        ? res.ledger.filter(
            (l: any) => l?.status === "exception" && Boolean(l?.id) && !completedLedgerIds.has(String(l.id)),
          )
        : [];

      // Seed default action & numeric fields gently only when untouched/blank
      if (caseKind === "ticket" && res.ticket && !actionTouchedRef.current) {
        if (res.ticket.category === "insurance") {
          setAction("approve_insurance_refund");
        } else if (res.ticket.category === "deposit") {
          setAction("approve_deposit_refund");
        } else if (res.ticket.category === "payment") {
          setAction(eligibleExceptionLedgers.length > 0 ? "approve_unapplied_payment_refund" : "no_payout");
        } else {
          setAction("no_payout");
        }
      } else if (caseKind === "deposit_refund" && res.deposit_refund && !actionTouchedRef.current) {
        setAction(res.deposit_refund.status === "rejected" ? "reverse_forfeiture" : "approve");
      }
      if (caseKind === "ticket" && res.insurance_claim) {
        const canonicalStartDate =
          res.insurance_claim.official_start_date ?? res.insurance_claim.claimed_start_date ?? "";
        const canonicalSessions =
          res.insurance_claim.sessions_taught ?? res.insurance_claim.claimed_sessions_taught;
        setVerifiedStartDate((prev) => prev || canonicalStartDate);
        setVerifiedSessionsTaught((prev) =>
          prev === "0" && canonicalSessions != null ? String(canonicalSessions) : prev,
        );
        setApprovedRefundVnd((prev) =>
          prev || (res.insurance_claim.calculated_refund_vnd != null ? String(res.insurance_claim.calculated_refund_vnd) : ""),
        );
      } else if (caseKind === "payment_exception" && res.ledger) {
        setApprovedRefundVnd((prev) => prev || String(res.ledger.amount_received_vnd ?? 0));
      } else if (caseKind === "ticket" && Array.isArray(res.ledger)) {
        const preferredLedger = eligibleExceptionLedgers[0] ?? null;
        setSelectedExceptionLedgerId((prev) => {
          if (prev && eligibleExceptionLedgers.some((l: any) => String(l.id) === prev)) return prev;
          return preferredLedger?.id ? String(preferredLedger.id) : "";
        });
        if (preferredLedger?.amount_received_vnd != null) {
          setApprovedRefundVnd((prev) => prev || String(preferredLedger.amount_received_vnd));
        }
      }
    } catch (err) {
      setLoadError(err instanceof ApiClientError ? err.message : "Không thể tải chi tiết hồ sơ thẩm định.");
    } finally {
      setLoading(false);
    }
  }, [caseId, caseKind]);

  useEffect(() => {
    setShowDepositReversalForm(false);
    void loadDetail();
  }, [loadDetail]);

  useEffect(() => {
    setSelectedExceptionLedgerId("");
    setIncludeSuspensionReferral(false);
    setPendingReferralRetry(false);
    setReferralReason("");
    setReferralError("");
  }, [caseId, caseKind]);

  const handleDecisionSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitError("");
    setConflictAlert("");

    if (participantReason.trim().length < 10) {
      setSubmitError("Lý do gửi các bên liên quan cần dài ít nhất 10 ký tự để đảm bảo minh bạch.");
      return;
    }

    if (
      (caseKind === "ticket" && action === "accept_late_reinstatement" && !learnerReinstatementConsent) ||
      (caseKind === "payment_exception" && action === "reinstate_with_learner_consent" && !learnerReinstatementConsent)
    ) {
      setSubmitError("Thao tác phục hồi giao lớp bắt buộc xác nhận người học đã đồng ý rõ ràng.");
      return;
    }

    if (caseKind === "ticket" && action === "approve_unapplied_payment_refund") {
      const doneIds = new Set<string>(
        Array.isArray(data?.payment_exception_dispositions)
          ? data.payment_exception_dispositions
              .filter((d: any) => d?.status === "completed" && d?.ledger_id)
              .map((d: any) => String(d.ledger_id))
          : [],
      );
      const hasEligible =
        Array.isArray(data?.ledger) &&
        data.ledger.some((l: any) => l?.status === "exception" && l?.id && !doneIds.has(String(l.id)));
      if (!hasEligible) {
        setSubmitError("Không còn khoản chuyển khoản ngoại lệ nào đủ điều kiện hoàn tiền.");
        return;
      }
    }

    const wantsInlineReferral =
      caseKind === "ticket" &&
      Boolean(data?.engagement?.tutor_id) &&
      !data?.suspension_referral &&
      action !== "request_clarification" &&
      includeSuspensionReferral;
    if (wantsInlineReferral) {
      const trimmedRef = referralReason.trim();
      if (trimmedRef.length < 10 || trimmedRef.length > 1000) {
        setSubmitError("Tóm tắt căn cứ vi phạm cần dài từ 10 đến 1.000 ký tự.");
        return;
      }
    }

    setSubmitting(true);
    try {
      if (caseKind === "ticket") {
        const parsedSessions = Number.parseInt(verifiedSessionsTaught, 10);
        const parsedRefund = approvedRefundVnd.trim() ? Number.parseInt(approvedRefundVnd, 10) : null;
        await apiFetch(`/api/admin/disputes/${caseId}/decisions`, {
          method: "POST",
          body: {
            operation_id: operationId,
            action,
            participant_reason: participantReason.trim(),
            internal_note: internalNote.trim() || undefined,
            admin_contact_record: adminContactRecord.trim() || undefined,
            verified_start_date:
              parsedSessions === 0 && !verifiedStartDate.trim() ? null : verifiedStartDate.trim() || null,
            verified_sessions_taught: Number.isNaN(parsedSessions) ? 0 : Math.max(0, parsedSessions),
            approved_refund_vnd:
              TICKET_REFUND_ACTIONS.has(action) && parsedRefund !== null && !Number.isNaN(parsedRefund)
                ? parsedRefund
                : 0,
            learner_reopen_consent: TICKET_REOPEN_ACTIONS.has(action) ? learnerReopenConsent : false,
            learner_reinstatement_consent:
              action === "accept_late_reinstatement" ? learnerReinstatementConsent : false,
            ledger_id:
              action === "approve_unapplied_payment_refund" && selectedExceptionLedgerId
                ? selectedExceptionLedgerId
                : undefined,
          },
        });

        if (wantsInlineReferral && data?.ticket?.id && data?.engagement?.tutor_id) {
          try {
            const refRes = await apiFetch<CreateSuspensionReferralResponse>(
              "/api/tutors/admin/suspension-referrals",
              {
                method: "POST",
                body: {
                  source_ticket_id: data.ticket.id,
                  tutor_account_id: data.engagement.tutor_id,
                  reason_summary: referralReason.trim(),
                },
              },
            );
            setIncludeSuspensionReferral(false);
            setPendingReferralRetry(false);
            setReferralReason("");
            setReferralError("");
            pushToast(
              refRes?.deduplicated
                ? "Đã ghi nhận quyết định thẩm định; hồ sơ đề xuất tạm ngưng đã tồn tại trước đó."
                : "Đã ghi nhận quyết định thẩm định và chuyển hồ sơ đề xuất tạm ngưng gia sư.",
              "success",
            );
          } catch (refErr) {
            setPendingReferralRetry(true);
            setReferralError(
              refErr instanceof ApiClientError
                ? refErr.message
                : "Quyết định thẩm định đã lưu nhưng chưa chuyển được đề xuất tạm ngưng. Bạn có thể bấm thử gửi lại bên dưới.",
            );
            pushToast("Đã lưu quyết định thẩm định, nhưng chưa gửi được đề xuất tạm ngưng gia sư.", "error");
          }
        } else {
          pushToast("Đã ghi nhận quyết định thẩm định.", "success");
        }
      } else if (caseKind === "deposit_refund") {
        await apiFetch(`/api/admin/deposit-refunds/${caseId}/review`, {
          method: "POST",
          body: {
            operation_id: operationId,
            action,
            participant_reason: participantReason.trim(),
            internal_note: internalNote.trim() || undefined,
          },
        });
        pushToast("Đã ghi nhận quyết định thẩm định.", "success");
      } else {
        const parsedRefund = approvedRefundVnd.trim() ? Number.parseInt(approvedRefundVnd, 10) : null;
        await apiFetch(`/api/admin/payment-exceptions/${caseId}/resolve`, {
          method: "POST",
          body: {
            operation_id: operationId,
            disposition: action,
            participant_reason: participantReason.trim(),
            internal_note: internalNote.trim() || undefined,
            approved_refund_vnd:
              action === "refund_unapplied_transfer" && parsedRefund !== null && !Number.isNaN(parsedRefund)
                ? parsedRefund
                : 0,
            learner_consent: action === "reinstate_with_learner_consent" ? learnerReinstatementConsent : false,
            learner_reopen_consent: action !== "reinstate_with_learner_consent" ? learnerReopenConsent : false,
          },
        });
        pushToast("Đã ghi nhận quyết định thẩm định.", "success");
      }

      setOperationId(createOperationId());
      setShowDepositReversalForm(false);
      await loadDetail();
    } catch (err) {
      if (err instanceof ApiClientError && err.kind === "conflict") {
        setConflictAlert(
          err.message ||
            "Hồ sơ vừa được quản trị viên khác cập nhật hoặc đã hoàn tất xử lý. Ghi chú của bạn vẫn được giữ nguyên; hãy tải lại hồ sơ mới nhất trước khi quyết định.",
        );
      } else if (err instanceof ApiClientError && err.kind === "outcome_unknown") {
        setSubmitError(
          "Không nhận được phản hồi cuối cùng từ máy chủ. Bạn có thể bấm gửi lại với cùng thao tác để kiểm tra an toàn mà không ghi trùng.",
        );
      } else {
        setOperationId(createOperationId());
        setSubmitError(err instanceof ApiClientError ? err.message : "Không thể lưu quyết định thẩm định.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleReferralSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (referralSubmitting) return;
    if (caseKind !== "ticket" || !data?.ticket?.id || !data?.engagement?.tutor_id) return;

    const trimmed = referralReason.trim();
    if (trimmed.length < 10 || trimmed.length > 1000) {
      setReferralError("Tóm tắt căn cứ vi phạm cần dài từ 10 đến 1.000 ký tự.");
      return;
    }

    setReferralError("");
    setReferralSubmitting(true);
    try {
      const res = await apiFetch<CreateSuspensionReferralResponse>("/api/tutors/admin/suspension-referrals", {
        method: "POST",
        body: {
          source_ticket_id: data.ticket.id,
          tutor_account_id: data.engagement.tutor_id,
          reason_summary: trimmed,
        },
      });
      if (res?.deduplicated) {
        pushToast("Hồ sơ đề xuất tạm ngưng cho khiếu nại này đã tồn tại và đang chờ xem xét.", "info");
      } else {
        pushToast("Đã chuyển hồ sơ sang mục Xác minh gia sư để xem xét tạm ngưng.", "success");
      }
      setPendingReferralRetry(false);
      setIncludeSuspensionReferral(false);
      setReferralReason("");
      setReferralError("");
      await loadDetail();
    } catch (err) {
      setReferralError(err instanceof ApiClientError ? err.message : "Không thể chuyển hồ sơ đề xuất tạm ngưng lúc này.");
      if (err instanceof ApiClientError && err.status === 409 && err.code === "REFERRAL_ALREADY_DECIDED") {
        setPendingReferralRetry(false);
        void loadDetail();
      }
    } finally {
      setReferralSubmitting(false);
    }
  };

  const handleAdminReopenRecruitment = async () => {
    if (!eng?.id || reopenBusy) return;
    if (!reopenConsentAfterDecision) {
      setReopenError("Vui lòng xác nhận người học đã đồng ý mở lại tuyển gia sư cho yêu cầu học này.");
      return;
    }
    setReopenError("");
    setReopenBusy(true);
    try {
      await apiFetch(`/api/bookings/engagements/${eng.id}/reopen`, {
        method: "POST",
        body: { operation_id: createOperationId(), learner_consent: true },
      });
      pushToast("Đã mở lại tuyển gia sư theo xác nhận của người học.", "success");
      setReopenConsentAfterDecision(false);
      await loadDetail();
    } catch (err) {
      setReopenError(err instanceof ApiClientError ? err.message : "Không thể mở lại tuyển gia sư lúc này.");
    } finally {
      setReopenBusy(false);
    }
  };

  if (loading) {
    return (
      <section className="w-full py-4 sm:py-5" aria-busy="true">
        <div className="tb-skeleton mb-4 h-10 w-64 rounded-[var(--radius-control)]" />
        <div className="tb-skeleton h-64 rounded-[var(--radius-card)]" />
      </section>
    );
  }

  if (loadError || !data) {
    return (
      <section className="w-full py-4 sm:py-5">
        <Alert type="error">{loadError || "Không tìm thấy hồ sơ thẩm định."}</Alert>
        <div className="mt-4">
          <Link href="/admin?view=disputes" className="inline-flex min-h-[44px] items-center gap-2 font-bold text-[var(--accent)]">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Quay lại hàng đợi quản trị
          </Link>
        </div>
      </section>
    );
  }

  const eng = data.engagement;
  const engStatus = getStatusUi(ENGAGEMENT_STATUS_UI, eng?.status);
  const ticket = data.ticket;
  const dr = data.deposit_refund;
  const excLedger = data.ledger && !Array.isArray(data.ledger) ? data.ledger : null;
  const disp = data.disposition;
  const ticketExceptionDisp = Array.isArray(data.payment_exception_dispositions)
    ? data.payment_exception_dispositions[0] ?? null
    : null;
  const activeExceptionDisp =
    caseKind === "payment_exception" ? disp : caseKind === "ticket" ? ticketExceptionDisp : null;
  const ticketExceptionLedgers: any[] =
    caseKind === "ticket" && Array.isArray(data.ledger)
      ? data.ledger.filter((l: any) => l?.status === "exception" && Boolean(l?.id))
      : [];
  const completedExceptionLedgerIds = new Set<string>(
    Array.isArray(data.payment_exception_dispositions)
      ? data.payment_exception_dispositions
          .filter((d: any) => d?.status === "completed" && d?.ledger_id)
          .map((d: any) => String(d.ledger_id))
      : [],
  );
  const eligibleExceptionLedgers = ticketExceptionLedgers.filter(
    (l: any) => !completedExceptionLedgerIds.has(String(l.id)),
  );
  const hasEligibleExceptionLedger = eligibleExceptionLedgers.length > 0;
  const payout = data.payout;
  const suspensionReferral: SuspensionReferralSummary | null = data.suspension_referral ?? null;
  const firstVerifiedAccount: AdminPayoutAccountSummary | null = Array.isArray(data.verified_payout_accounts)
    ? data.verified_payout_accounts.find(
        (acc: any) => acc?.bank_name && (acc?.account_number_ref || acc?.account_number_last4),
      ) ?? null
    : null;
  const targetPayoutAccount: AdminPayoutAccountSummary | null = data.target_payout_account ?? firstVerifiedAccount;
  const payoutDestinationLabel =
    formatAdminPayoutDestination(targetPayoutAccount) ||
    formatAdminPayoutDestination(null, dr?.payout_destination_ref) ||
    formatAdminPayoutDestination(null, activeExceptionDisp?.payout_destination_ref) ||
    formatAdminPayoutDestination(null, payout?.payout_destination_ref);

  const isTicketProcessed =
    caseKind === "ticket" && Boolean(ticket) && !TICKET_ACTIONABLE_STATUSES.has(String(ticket.status || ""));
  const isTicketActionable =
    caseKind === "ticket" && Boolean(ticket) && TICKET_ACTIONABLE_STATUSES.has(String(ticket.status || ""));
  const isDepositRefundActionable =
    caseKind === "deposit_refund" &&
    Boolean(dr) &&
    (DEPOSIT_REFUND_ACTIONABLE_STATUSES.has(String(dr.status || "")) ||
      (dr.status === "rejected" && showDepositReversalForm));
  const isExceptionActionable = caseKind === "payment_exception" && !disp;
  const canShowDecisionForm = isTicketActionable || isDepositRefundActionable || isExceptionActionable;
  const canOfferInlineReferral =
    caseKind === "ticket" && Boolean(eng?.tutor_id) && !suspensionReferral && action !== "request_clarification";

  const roundedPreview =
    approvedRefundVnd.trim() && !Number.isNaN(Number.parseInt(approvedRefundVnd, 10))
      ? previewRoundedThousandVnd(Number.parseInt(approvedRefundVnd, 10))
      : null;

  return (
    <section className="w-full py-4 sm:py-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/admin?view=disputes"
          className="inline-flex min-h-[44px] items-center gap-2 text-[14px] font-bold text-[var(--ink)] hover:text-[var(--accent)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Quay lại hàng đợi thẩm định
        </Link>
        <Button type="button" variant="secondary" onClick={() => void loadDetail()}>
          <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden="true" />
          Tải lại hồ sơ
        </Button>
      </div>

      {conflictAlert ? (
        <Alert type="error" className="mb-6">
          <div className="space-y-2">
            <p className="font-bold">{conflictAlert}</p>
            <Button type="button" variant="secondary" onClick={() => void loadDetail()}>
              Tải lại trạng thái mới nhất (giữ nguyên ghi chú đang soạn)
            </Button>
          </div>
        </Alert>
      ) : null}

      <div className={canShowDecisionForm ? "grid gap-4 lg:grid-cols-[1.25fr_1fr]" : "space-y-4"}>
        {/* Left column: Case summary, evidence, ledger & history */}
        <div className="space-y-4">
          <Card>
            <div className="flex flex-wrap items-center gap-2">
              {caseKind === "ticket" && ticket ? (
                <Badge variant={getStatusUi(TICKET_STATUS_UI, ticket.status).variant}>
                  {getStatusUi(TICKET_STATUS_UI, ticket.status).label}
                </Badge>
              ) : null}
              {caseKind === "deposit_refund" && dr ? (
                <Badge variant={getStatusUi(DEPOSIT_STATUS_UI, dr.status).variant}>
                  {getStatusUi(DEPOSIT_STATUS_UI, dr.status).label}
                </Badge>
              ) : null}
              {caseKind === "payment_exception" && disp ? (
                <Badge variant={getStatusUi(EXCEPTION_DISPOSITION_UI, disp.disposition).variant}>
                  {getStatusUi(EXCEPTION_DISPOSITION_UI, disp.disposition).label}
                </Badge>
              ) : null}
              {eng ? <Badge variant={engStatus.variant}>Lớp: {engStatus.label}</Badge> : null}
            </div>

            <h1 className="mt-3 text-[24px] font-extrabold text-[var(--ink)]">
              {caseKind === "ticket"
                ? (ticket?.category && TICKET_CATEGORY_TITLES[ticket.category]) || "Hồ sơ yêu cầu hỗ trợ & bảo hiểm"
                : caseKind === "deposit_refund"
                  ? "Hồ sơ xét duyệt hoàn cọc 100.000 ₫"
                  : "Xử lý ngoại lệ giao dịch chuyển khoản"}
            </h1>

            <dl className="mt-4 grid gap-3 border-t border-[var(--line)] pt-4 text-[14px] sm:grid-cols-2">
              {data.tuition_request?.id || data.tuition_request?.title ? (
                <div>
                  <dt className="text-[var(--muted)]">Lớp học liên quan</dt>
                  <dd className="font-bold text-[var(--ink)] break-words">
                    {[
                      data.tuition_request?.id ? `REQ-${String(data.tuition_request.id).slice(0, 6).toUpperCase()}` : null,
                      data.tuition_request?.title,
                    ]
                      .filter(Boolean)
                      .join(" — ")}
                  </dd>
                </div>
              ) : null}
              {data.tutor_name ? (
                <div>
                  <dt className="text-[var(--muted)]">Gia sư</dt>
                  <dd className="font-bold text-[var(--ink)]">{data.tutor_name}</dd>
                </div>
              ) : null}
              {excLedger?.provider_transaction_id ? (
                <div>
                  <dt className="text-[var(--muted)]">Mã giao dịch ngân hàng</dt>
                  <dd className="font-mono font-bold break-all text-[var(--ink)]">{excLedger.provider_transaction_id}</dd>
                </div>
              ) : null}
              {!data.tuition_request?.id && !data.tuition_request?.title && !excLedger?.provider_transaction_id ? (
                <div>
                  <dt className="text-[var(--muted)]">Mã tham chiếu nội bộ</dt>
                  <dd className="font-mono font-bold text-[var(--ink)]">#{caseId.slice(0, 8).toUpperCase()}</dd>
                </div>
              ) : null}
              {eng ? (
                <div>
                  <dt className="text-[var(--muted)]">Học phí / Phí môi giới áp dụng</dt>
                  <dd className="font-bold text-[var(--ink)]">
                    {formatVnd(eng.monthly_tuition_vnd)} · Phí {formatVnd(eng.fee_due_vnd)}
                  </dd>
                </div>
              ) : null}
              {eng?.official_start_date ? (
                <div>
                  <dt className="text-[var(--muted)]">Ngày bắt đầu thực tế đã xác nhận</dt>
                  <dd className="font-bold text-[var(--ink)]">{formatVnDate(eng.official_start_date)}</dd>
                </div>
              ) : (
                <div>
                  <dt className="text-[var(--muted)]">Ngày bắt đầu dạy thực tế</dt>
                  <dd className="text-[var(--muted)]">Chưa ghi nhận ngày bắt đầu chính thức</dd>
                </div>
              )}
              {dr?.return_due_at ? (
                <div>
                  <dt className="text-[var(--muted)]">Mốc hoàn cọc gốc (bất biến)</dt>
                  <dd className="font-bold text-[var(--ink)]">{formatVnDateTimeIct(dr.return_due_at)}</dd>
                </div>
              ) : null}
              <div>
                <dt className="text-[var(--muted)]">Tài khoản nhận hoàn của gia sư</dt>
                {targetPayoutAccount?.account_number_ref ? (
                  <dd className="mt-0.5 space-y-1 font-bold text-[var(--ink)]">
                    <p>
                      {targetPayoutAccount.bank_name}
                      {targetPayoutAccount.bank_code ? ` (${targetPayoutAccount.bank_code})` : ""}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <span>
                        STK:{" "}
                        <span className="font-mono select-all">{targetPayoutAccount.account_number_ref}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyAccount(targetPayoutAccount.account_number_ref || "")}
                        className="inline-flex min-h-[44px] sm:min-h-[36px] items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 text-sm font-bold text-[var(--accent)] hover:bg-[var(--soft)]"
                      >
                        {copiedAccount ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                        {copiedAccount ? "Đã sao chép" : "Sao chép số TK"}
                      </button>
                      {copiedAccount ? <span role="status" className="sr-only">Đã sao chép số tài khoản</span> : null}
                    </div>
                    {targetPayoutAccount.account_holder_name ? (
                      <p className="text-sm text-[var(--muted)]">
                        Chủ TK: <strong className="text-[var(--ink)]">{targetPayoutAccount.account_holder_name}</strong>
                      </p>
                    ) : null}
                    {targetPayoutAccount.verification_status === "pending" ? (
                      <div className="flex flex-wrap items-center gap-2 pt-1 font-normal">
                        <Badge variant="warning">Chờ xác minh tài khoản</Badge>
                        <Link
                          href="/admin?view=transactions"
                          className="inline-flex min-h-[44px] items-center text-sm font-bold text-[var(--accent)] hover:underline"
                        >
                          Mở Quản trị giao dịch để duyệt tài khoản
                        </Link>
                      </div>
                    ) : null}
                  </dd>
                ) : (
                  <dd className="font-bold text-[var(--ink)]">
                    {payoutDestinationLabel || "Chưa có tài khoản nhận hoàn đã xác minh"}
                  </dd>
                )}
              </div>
            </dl>

            {caseKind === "deposit_refund" && (dr?.review_reason || dr?.internal_note || dr?.status === "rejected") ? (
              <div className="mt-4 space-y-2.5 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface-muted)] p-4 text-[14px]">
                {dr.review_reason ? (
                  <p className="whitespace-pre-line text-[var(--ink)]">
                    <strong>Lý do xét duyệt hoàn cọc:</strong> {dr.review_reason}
                  </p>
                ) : null}
                {dr.internal_note ? (
                  <p className="whitespace-pre-line text-sm text-[var(--muted)]">
                    Ghi chú nội bộ: {dr.internal_note}
                  </p>
                ) : null}
                {dr.status === "rejected" && !showDepositReversalForm ? (
                  <div className="pt-1">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => {
                        actionTouchedRef.current = true;
                        setAction("reverse_forfeiture");
                        setShowDepositReversalForm(true);
                      }}
                    >
                      Khôi phục quyền hoàn cọc (lỗi do người học)
                    </Button>
                  </div>
                ) : null}
              </div>
            ) : null}

            {caseKind === "payment_exception" && disp ? (
              <div className="mt-4 space-y-1.5 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface-muted)] p-4 text-[14px]">
                <p className="text-sm font-bold text-[var(--muted)]">Quyết định xử lý ngoại lệ đã lưu</p>
                <p className="font-bold text-[var(--ink)]">
                  {getStatusUi(EXCEPTION_DISPOSITION_UI, disp.disposition).label}
                </p>
                {disp.approved_refund_vnd > 0 ? (
                  <p className="text-[var(--ink)]">
                    Số tiền duyệt hoàn: <strong>{formatVnd(disp.approved_refund_vnd)}</strong>
                  </p>
                ) : null}
                {disp.participant_reason ? (
                  <p className="whitespace-pre-line text-[var(--ink)]">
                    <strong>Lý do gửi các bên:</strong> {disp.participant_reason}
                  </p>
                ) : null}
                {disp.internal_note ? (
                  <p className="whitespace-pre-line text-sm text-[var(--muted)]">Ghi chú nội bộ: {disp.internal_note}</p>
                ) : null}
                {disp.transfer_reference ? (
                  <p className="text-sm text-[var(--muted)]">
                    Mã tham chiếu chuyển khoản: <strong className="font-mono text-[var(--ink)]">{disp.transfer_reference}</strong>
                  </p>
                ) : null}
                {disp.proof_signed_url ? (
                  <a
                    href={disp.proof_signed_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-bold text-[var(--accent)] hover:underline"
                  >
                    Xem chứng từ chuyển hoàn
                    <ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                ) : null}
              </div>
            ) : null}

            {ticket ? (
              <div className="mt-4 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface-muted)] p-4">
                <p className="text-sm font-bold text-[var(--muted)]">Nội dung người gửi trình bày</p>
                <p className="mt-1 whitespace-pre-line text-[14px] text-[var(--ink)]">{ticket.description}</p>
                {ticket.created_at ? (
                  <p className="mt-2 text-sm text-[var(--muted)]">Gửi lúc {formatVnDateTimeIct(ticket.created_at)}</p>
                ) : null}
              </div>
            ) : null}

            {caseKind === "ticket" && data.insurance_claim ? (
              <div className="mt-4 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] p-4 text-[14px]">
                <p className="text-sm font-bold text-[var(--muted)]">Kê khai hoàn phí bảo hiểm của gia sư</p>
                <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                  <div>
                    <dt className="text-sm text-[var(--muted)]">Số buổi đã dạy kê khai</dt>
                    <dd className="font-bold text-[var(--ink)]">{data.insurance_claim.sessions_taught ?? 0} buổi</dd>
                  </div>
                  <div>
                    <dt className="text-sm text-[var(--muted)]">Ngày bắt đầu kê khai</dt>
                    <dd className="font-bold text-[var(--ink)]">
                      {data.insurance_claim.official_start_date
                        ? formatVnDate(data.insurance_claim.official_start_date)
                        : "Hủy trước buổi đầu"}
                    </dd>
                  </div>
                  {data.insurance_claim.stop_date ? (
                    <div>
                      <dt className="text-sm text-[var(--muted)]">Ngày dừng lớp kê khai</dt>
                      <dd className="font-bold text-[var(--ink)]">{formatVnDate(data.insurance_claim.stop_date)}</dd>
                    </div>
                  ) : null}
                  {data.insurance_claim.calculated_refund_vnd != null ? (
                    <div>
                      <dt className="text-sm text-[var(--muted)]">Mức hoàn tạm tính theo tỷ lệ</dt>
                      <dd className="font-bold text-[var(--accent)]">
                        {formatVnd(data.insurance_claim.calculated_refund_vnd)}
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </div>
            ) : null}

            {excLedger ? (
              <div className="mt-4 rounded-[var(--radius-control)] border border-[var(--error-line)] bg-[var(--error-bg)] p-4 text-[14px] text-[var(--ink)]">
                <p className="font-bold text-[var(--error)]">
                  Lý do ngoại lệ: {formatPaymentExceptionReason(excLedger.exception_reason)}
                </p>
                <p className="mt-1">Số tiền ngân hàng ghi nhận: <strong>{formatVnd(excLedger.amount_received_vnd)}</strong></p>
                <p className="mt-1">Thời điểm ngân hàng hoàn tất: {formatVnDateTimeIct(excLedger.bank_completed_at)}</p>
              </div>
            ) : null}
          </Card>

          {/* Evidence list for tickets */}
          {caseKind === "ticket" && Array.isArray(data.evidence) ? (
            <Card>
              <h2 className="text-[17px] font-bold text-[var(--ink)]">Tệp minh chứng đính kèm ({data.evidence.length})</h2>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Liên kết xem riêng tư có hiệu lực tạm thời trong 120 giây để bảo vệ dữ liệu học viên và gia sư.
              </p>
              {data.evidence.length === 0 ? (
                <p className="mt-3 text-[14px] text-[var(--muted)]">Chưa có tệp minh chứng nào.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {data.evidence.map((ev: any) => (
                    <li
                      key={ev.id}
                      className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--line)] px-3 py-2.5 text-[14px]"
                    >
                      <span className="truncate text-[var(--ink)]">
                        {ev.file_name || String(ev.storage_path || "").split("/").pop() || "tep-minh-chung"}
                      </span>
                      {ev.signed_url ? (
                        <a
                          href={ev.signed_url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-[44px] shrink-0 items-center gap-1 font-bold text-[var(--accent)] hover:underline"
                        >
                          Xem minh chứng
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      ) : (
                        <span className="text-sm text-[var(--muted)]">Chưa tạo được liên kết xem</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ) : null}

          {/* Chronological participant supplements */}
          {caseKind === "ticket" && Array.isArray(data.supplements) && data.supplements.length > 0 ? (
            <Card>
              <h2 className="text-[17px] font-bold text-[var(--ink)]">
                Lịch sử bổ sung giải trình ({data.supplements.length})
              </h2>
              <ul className="mt-3 space-y-3">
                {data.supplements.map((supp: any) => {
                  const roleLabel =
                    supp.author_role === "admin"
                      ? "Quản trị viên"
                      : supp.author_role === "tutor"
                        ? "Gia sư"
                        : "Người học";
                  return (
                    <li
                      key={supp.id}
                      className="rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-[14px]"
                    >
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                        <Badge variant={supp.author_role === "admin" ? "accent" : "neutral"}>
                          {roleLabel}
                        </Badge>
                        {supp.created_at ? (
                          <span className="text-sm text-[var(--muted)]">
                            Gửi lúc {formatVnDateTimeIct(supp.created_at)}
                          </span>
                        ) : null}
                      </div>
                      <p className="whitespace-pre-line text-[var(--ink)]">{supp.note}</p>
                    </li>
                  );
                })}
              </ul>
            </Card>
          ) : null}

          {/* Previous Admin arbitration decisions & internal notes */}
          {caseKind === "ticket" && Array.isArray(data.decisions) && data.decisions.length > 0 ? (
            <Card>
              <h2 className="text-[17px] font-bold text-[var(--ink)]">
                Lịch sử thẩm định ({data.decisions.length})
              </h2>
              <ul className="mt-3 space-y-3">
                {data.decisions.map((dec: any) => {
                  const rawOutcome = dec.outcome || dec.action || "";
                  const outcomeLabel = DECISION_OUTCOME_LABELS[rawOutcome] || rawOutcome || "Đã ghi nhận quyết định";
                  const decReason = dec.reason || dec.participant_reason;
                  return (
                    <li
                      key={dec.id}
                      className="rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] p-3 text-[14px]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-[var(--ink)]">{outcomeLabel}</span>
                        {dec.decided_at ? (
                          <span className="text-sm text-[var(--muted)]">{formatVnDateTimeIct(dec.decided_at)}</span>
                        ) : null}
                      </div>
                      {decReason ? (
                        <p className="mt-1.5 whitespace-pre-line text-[var(--ink)]">{decReason}</p>
                      ) : null}
                      {dec.internal_note ? (
                        <p className="mt-1.5 rounded bg-[var(--surface-muted)] px-2.5 py-1.5 text-sm text-[var(--muted)]">
                          Ghi chú nội bộ: {dec.internal_note}
                        </p>
                      ) : null}
                      {dec.admin_contact_record ? (
                        <p className="mt-1.5 rounded bg-[var(--surface-muted)] px-2.5 py-1.5 text-sm text-[var(--muted)]">
                          Biên bản liên hệ: {dec.admin_contact_record}
                        </p>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </Card>
          ) : null}

          {/* Payout / Manual Disbursement Box */}
          {payout ? (
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[17px] font-bold text-[var(--ink)]">Lệnh chi hoàn tiền bảo hiểm</h2>
                <Badge variant={getStatusUi(PAYOUT_STATUS_UI, payout.status).variant}>
                  {getStatusUi(PAYOUT_STATUS_UI, payout.status).label}
                </Badge>
              </div>
              <p className="mt-2 text-[14px] text-[var(--ink)]">
                Số tiền chi hoàn: <strong>{formatVnd(payout.amount_vnd)}</strong>
              </p>
              {payoutDestinationLabel ? (
                <p className="mt-1 text-[14px] text-[var(--muted)]">
                  Tài khoản nhận: <strong className="text-[var(--ink)]">{payoutDestinationLabel}</strong>
                </p>
              ) : null}
              {payout.transfer_reference ? (
                <p className="mt-1 text-[14px] text-[var(--muted)]">
                  Mã tham chiếu chuyển khoản: <strong className="text-[var(--ink)]">{payout.transfer_reference}</strong>
                </p>
              ) : null}
              {payout.proof_signed_url ? (
                <a
                  href={payout.proof_signed_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-bold text-[var(--accent)] hover:underline"
                >
                  Xem chứng từ chuyển hoàn
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              ) : null}
              {["approved", "processing", "failed"].includes(payout.status) ? (
                <div className="mt-3">
                  <Button
                    type="button"
                    variant="primary"
                    onClick={() =>
                      setPayoutModal({
                        payoutKind: "payout",
                        payoutId: payout.id,
                        amountVnd: payout.amount_vnd,
                        destinationLabel: payoutDestinationLabel,
                        destinationAccount: targetPayoutAccount,
                      })
                    }
                  >
                    Xác nhận đã chuyển hoàn &amp; tải chứng từ
                  </Button>
                </div>
              ) : null}
            </Card>
          ) : null}

          {caseKind === "deposit_refund" && dr && (["approved", "processing", "failed"].includes(dr.status) || dr.status === "completed") ? (
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[17px] font-bold text-[var(--ink)]">Chuyển khoản hoàn cọc thủ công</h2>
                <Badge variant={getStatusUi(DEPOSIT_STATUS_UI, dr.status).variant}>
                  {getStatusUi(DEPOSIT_STATUS_UI, dr.status).label}
                </Badge>
              </div>
              <p className="mt-1 text-[14px] text-[var(--muted)]">
                Số tiền {dr.status === "completed" ? "đã hoàn" : "cần hoàn"}:{" "}
                <strong className="text-[var(--ink)]">{formatVnd(dr.approved_amount_vnd)}</strong> · Tài khoản nhận:{" "}
                <strong className="text-[var(--ink)]">{payoutDestinationLabel || "Tài khoản đã xác minh"}</strong>
              </p>
              {dr.transfer_reference ? (
                <p className="mt-1 text-[14px] text-[var(--muted)]">
                  Mã tham chiếu chuyển khoản: <strong className="font-mono text-[var(--ink)]">{dr.transfer_reference}</strong>
                </p>
              ) : null}
              {dr.proof_signed_url ? (
                <a
                  href={dr.proof_signed_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-bold text-[var(--accent)] hover:underline"
                >
                  Xem biên lai hoàn cọc
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              ) : null}
              {["approved", "processing", "failed"].includes(dr.status) ? (
                <div className="mt-3">
                  <Button
                    type="button"
                    variant="primary"
                    onClick={() =>
                      setPayoutModal({
                        payoutKind: "deposit_refund",
                        payoutId: dr.id,
                        amountVnd: dr.approved_amount_vnd,
                        destinationLabel: payoutDestinationLabel,
                        destinationAccount: targetPayoutAccount,
                      })
                    }
                  >
                    Xác nhận đã chuyển hoàn cọc &amp; đính kèm biên lai
                  </Button>
                </div>
              ) : null}
            </Card>
          ) : null}

          {activeExceptionDisp && activeExceptionDisp.disposition === "refund_unapplied_transfer" ? (
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[17px] font-bold text-[var(--ink)]">Hoàn trả khoản chuyển khoản chưa áp dụng</h2>
                <Badge variant={getStatusUi(PAYMENT_EXCEPTION_STATUS_UI, activeExceptionDisp.status).variant}>
                  {getStatusUi(PAYMENT_EXCEPTION_STATUS_UI, activeExceptionDisp.status).label}
                </Badge>
              </div>
              <p className="mt-1 text-[14px] text-[var(--muted)]">
                Số tiền hoàn đã duyệt: <strong className="text-[var(--ink)]">{formatVnd(activeExceptionDisp.approved_refund_vnd)}</strong>
                {payoutDestinationLabel ? (
                  <>
                    {" "}
                    · Tài khoản nhận: <strong className="text-[var(--ink)]">{payoutDestinationLabel}</strong>
                  </>
                ) : null}
              </p>
              {activeExceptionDisp.transfer_reference ? (
                <p className="mt-1 text-[14px] text-[var(--muted)]">
                  Mã tham chiếu chuyển khoản:{" "}
                  <strong className="font-mono text-[var(--ink)]">{activeExceptionDisp.transfer_reference}</strong>
                </p>
              ) : null}
              {activeExceptionDisp.proof_signed_url ? (
                <a
                  href={activeExceptionDisp.proof_signed_url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex min-h-[44px] items-center gap-1.5 text-[14px] font-bold text-[var(--accent)] hover:underline"
                >
                  Xem biên lai hoàn tiền
                  <ExternalLink className="h-4 w-4" aria-hidden="true" />
                </a>
              ) : null}
              {["approved", "processing", "failed"].includes(activeExceptionDisp.status) ? (
                <div className="mt-3">
                  <Button
                    type="button"
                    variant="primary"
                    onClick={() =>
                      setPayoutModal({
                        payoutKind: "payment_exception",
                        payoutId: activeExceptionDisp.id,
                        amountVnd: activeExceptionDisp.approved_refund_vnd,
                        destinationLabel: payoutDestinationLabel,
                        destinationAccount: targetPayoutAccount,
                      })
                    }
                  >
                    Xác nhận đã chuyển hoàn &amp; tải biên lai
                  </Button>
                </div>
              ) : null}
            </Card>
          ) : null}

          {caseKind === "ticket" && Boolean(eng?.tutor_id) && (Boolean(suspensionReferral) || pendingReferralRetry) ? (
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[17px] font-bold text-[var(--ink)]">Đề xuất xem xét tạm ngưng gia sư</h2>
                <Badge
                  variant={
                    suspensionReferral
                      ? getStatusUi(REFERRAL_STATUS_UI, suspensionReferral.status).variant
                      : "warning"
                  }
                >
                  {suspensionReferral
                    ? getStatusUi(REFERRAL_STATUS_UI, suspensionReferral.status).label
                    : "Chưa chuyển được · Cần thử lại"}
                </Badge>
              </div>

              {!suspensionReferral ? (
                <div className="mt-3 space-y-4">
                  <Alert type="info" className="mb-0">
                    Quyết định thẩm định đã được lưu. Hãy thử gửi lại hồ sơ đề xuất tạm ngưng gia sư bên dưới để không
                    mất nội dung đã soạn.
                  </Alert>

                  {referralError ? (
                    <Alert type="error" className="mb-0">
                      <span>{referralError}</span>
                    </Alert>
                  ) : null}

                  <form onSubmit={handleReferralSubmit} className="space-y-3">
                    <FormField
                      id="referral-retry-reason-summary"
                      label="Tóm tắt căn cứ vi phạm (10–1.000 ký tự)"
                      required
                      hint="Nội dung chỉ hiển thị cho quản trị viên; gia sư và người học không thấy đề xuất này trước khi có quyết định tạm ngưng chính thức."
                    >
                      <textarea
                        id="referral-retry-reason-summary"
                        rows={3}
                        maxLength={1000}
                        value={referralReason}
                        onChange={(e) => setReferralReason(e.target.value)}
                        placeholder="Tóm tắt hành vi vi phạm nghiêm trọng, chứng cứ đối chiếu và đề xuất mức độ xem xét..."
                        className="w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] p-3 text-base sm:text-sm text-[var(--ink)]"
                      />
                    </FormField>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="text-sm text-[var(--muted)]">
                        {referralReason.trim().length}/1.000 ký tự
                      </span>
                      <Button
                        type="submit"
                        variant="primary"
                        disabled={referralSubmitting}
                        className="min-h-[44px] w-full sm:w-auto"
                      >
                        {referralSubmitting ? "Đang chuyển hồ sơ..." : "Thử gửi lại đề xuất tạm ngưng"}
                      </Button>
                    </div>
                  </form>
                </div>
              ) : (
                <div className="mt-3 space-y-4">
                  <Alert type="info" className="mb-0">
                    Đề xuất nội bộ của quản trị viên; gia sư không thấy trạng thái xem xét này cho đến khi có quyết định
                    tạm ngưng chính thức tại mục Xác minh gia sư.
                  </Alert>

                  <dl className="space-y-2 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface-muted)] p-4 text-[14px]">
                    <div>
                      <dt className="text-sm font-bold text-[var(--muted)]">Tóm tắt căn cứ vi phạm</dt>
                      <dd className="mt-1 whitespace-pre-line break-words text-[var(--ink)]">
                        {suspensionReferral.reason_summary}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-sm font-bold text-[var(--muted)]">Thời điểm chuyển hồ sơ</dt>
                      <dd className="mt-0.5 text-[var(--ink)]">
                        {formatVnDateTimeIct(suspensionReferral.referred_at)}
                      </dd>
                    </div>
                    {suspensionReferral.decided_at ? (
                      <div>
                        <dt className="text-sm font-bold text-[var(--muted)]">Thời điểm kết luận</dt>
                        <dd className="mt-0.5 text-[var(--ink)]">
                          {formatVnDateTimeIct(suspensionReferral.decided_at)}
                        </dd>
                      </div>
                    ) : null}
                    {suspensionReferral.decision_note ? (
                      <div>
                        <dt className="text-sm font-bold text-[var(--muted)]">Ghi chú quyết định</dt>
                        <dd className="mt-0.5 whitespace-pre-line break-words text-[var(--ink)]">
                          {suspensionReferral.decision_note}
                        </dd>
                      </div>
                    ) : null}
                  </dl>

                  <Link
                    href={`/admin?view=verification&referralId=${encodeURIComponent(suspensionReferral.id)}`}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-[var(--radius-control)] border border-[var(--accent)] bg-[var(--surface)] px-4 py-2 text-[14px] font-bold text-[var(--accent)] transition hover:bg-[var(--sage)] sm:w-auto"
                  >
                    Mở hồ sơ bên Xác minh gia sư
                    <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </Link>
                </div>
              )}
            </Card>
          ) : null}

          {!canShowDecisionForm &&
          eng?.status === "cancelled" &&
          data.tuition_request?.recruitment_paused_at &&
          !data.tuition_request?.closure_reason ? (
            <Card>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[17px] font-bold text-[var(--ink)]">
                  Mở lại tuyển gia sư cho yêu cầu học này
                </h2>
                <Badge variant="warning">Đang tạm dừng tuyển</Badge>
              </div>
              <p className="mt-2 text-[14px] text-[var(--ink)]">
                {formatRecruitmentPauseReason(data.tuition_request.recruitment_pause_reason)}
              </p>
              <label className="mt-3 flex min-h-[44px] items-start gap-2.5 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-[14px] text-[var(--ink)]">
                <input
                  type="checkbox"
                  checked={reopenConsentAfterDecision}
                  onChange={(e) => {
                    setReopenConsentAfterDecision(e.target.checked);
                    setReopenError("");
                  }}
                  className="mt-1 h-4 w-4 accent-[var(--accent)]"
                />
                <span>Tôi xác nhận người học đã đồng ý mở lại tuyển gia sư cho yêu cầu học này.</span>
              </label>
              {reopenError ? (
                <p role="alert" className="mt-2 text-[14px] font-bold text-[var(--error)]">
                  {reopenError}
                </p>
              ) : null}
              <div className="mt-3">
                <Button
                  type="button"
                  variant="primary"
                  loading={reopenBusy}
                  loadingText="Đang mở lại tuyển..."
                  onClick={() => void handleAdminReopenRecruitment()}
                >
                  Mở lại tuyển gia sư
                </Button>
              </div>
            </Card>
          ) : null}
        </div>

        {/* Right column: Arbitration Decision Form (only while case awaits decision) */}
        {canShowDecisionForm ? (
          <div>
            <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
                <h2 className="text-[18px] font-bold text-[var(--ink)]">Biên bản quyết định của quản trị viên</h2>
              </div>
              {caseKind === "deposit_refund" && dr?.status === "rejected" && showDepositReversalForm ? (
                <Button type="button" variant="secondary" onClick={() => setShowDepositReversalForm(false)}>
                  Đóng biểu mẫu
                </Button>
              ) : null}
            </div>

            {submitError ? (
              <Alert type="error" className="mt-4">
                <span>{submitError}</span>
              </Alert>
            ) : null}

            <form onSubmit={handleDecisionSubmit} className="mt-4 space-y-4">
              {caseKind === "ticket" ? (
                <FormField id="decision-action" label="Phương án xử lý" required>
                  <select
                    id="decision-action"
                    value={action}
                    onChange={(e) => {
                      actionTouchedRef.current = true;
                      setAction(e.target.value);
                    }}
                    className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] text-[var(--ink)]"
                  >
                    <option value="approve_insurance_refund">Chấp thuận hoàn phí bảo hiểm 30 ngày</option>
                    <option value="approve_deposit_refund">Chấp thuận hoàn cọc 100.000 ₫</option>
                    <option value="reverse_deposit_forfeiture">Khôi phục quyền hoàn cọc đã thu</option>
                    <option value="accept_late_reinstatement">
                      Phục hồi giao lớp đối với chuyển khoản trễ (cần người học đồng ý)
                    </option>
                    <option value="approve_unapplied_payment_refund" disabled={!hasEligibleExceptionLedger}>
                      Chấp thuận hoàn khoản chuyển chưa áp dụng
                      {!hasEligibleExceptionLedger ? " (Không còn khoản ngoại lệ chờ hoàn)" : ""}
                    </option>
                    <option value="request_clarification">Yêu cầu người tham gia bổ sung thông tin / minh chứng</option>
                    <option value="no_payout">Giải quyết đóng hồ sơ · Không phát sinh chi hoàn</option>
                    <option value="reject">Từ chối yêu cầu</option>
                  </select>
                </FormField>
              ) : null}

              {caseKind === "deposit_refund" && dr ? (
                <FormField id="deposit-action" label="Quyết định hồ sơ hoàn cọc" required>
                  <select
                    id="deposit-action"
                    value={action}
                    onChange={(e) => {
                      actionTouchedRef.current = true;
                      setAction(e.target.value);
                    }}
                    className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] text-[var(--ink)]"
                  >
                    {dr.status === "rejected" ? (
                      <option value="reverse_forfeiture">Khôi phục quyền hoàn cọc (giữ nguyên hạn gốc)</option>
                    ) : (
                      <>
                        <option value="approve">Duyệt hoàn cọc 100.000 ₫</option>
                        <option value="reject">Từ chối hoàn cọc (mất cọc)</option>
                      </>
                    )}
                  </select>
                </FormField>
              ) : null}

              {caseKind === "payment_exception" ? (
                <FormField id="exception-disposition" label="Hướng xử lý ngoại lệ" required>
                  <select
                    id="exception-disposition"
                    value={action}
                    onChange={(e) => setAction(e.target.value)}
                    className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] text-[var(--ink)]"
                  >
                    <option value="refund_unapplied_transfer">Hoàn trả khoản chuyển chưa áp dụng</option>
                    <option value="reinstate_with_learner_consent">Phục hồi lớp (cần người học đồng ý)</option>
                    <option value="apply_or_close_no_refund">Đóng ngoại lệ · Không hoàn tiền</option>
                  </select>
                </FormField>
              ) : null}

              {caseKind === "ticket" && action === "approve_insurance_refund" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <FormField
                    id="verified-sessions"
                    label="Số buổi đã dạy thực tế"
                    hint="Nhập 0 nếu lớp hủy trước buổi đầu."
                  >
                    <input
                      id="verified-sessions"
                      type="number"
                      min={0}
                      max={60}
                      value={verifiedSessionsTaught}
                      onChange={(e) => setVerifiedSessionsTaught(e.target.value)}
                      className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-base sm:text-sm text-[var(--ink)]"
                    />
                  </FormField>

                  <FormField
                    id="verified-start-date"
                    label="Ngày bắt đầu thực tế"
                    hint="Để trống nếu chưa dạy buổi đầu (0 buổi)."
                  >
                    <input
                      id="verified-start-date"
                      type="date"
                      value={verifiedStartDate}
                      onChange={(e) => setVerifiedStartDate(e.target.value)}
                      className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-base sm:text-sm text-[var(--ink)]"
                    />
                  </FormField>
                </div>
              ) : null}

              {caseKind === "ticket" && action === "approve_unapplied_payment_refund" && eligibleExceptionLedgers.length > 0 ? (
                <FormField
                  id="exception-ledger-select"
                  label="Khoản chuyển khoản ngoại lệ cần hoàn"
                  hint="Chọn đúng giao dịch ngoại lệ trong sổ cái ngân hàng để liên kết quyết định hoàn tiền."
                >
                  <select
                    id="exception-ledger-select"
                    value={selectedExceptionLedgerId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedExceptionLedgerId(nextId);
                      const chosen = eligibleExceptionLedgers.find((l: any) => String(l.id) === nextId);
                      if (chosen?.amount_received_vnd != null) {
                        setApprovedRefundVnd(String(chosen.amount_received_vnd));
                      }
                    }}
                    className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-[14px] text-[var(--ink)]"
                  >
                    {eligibleExceptionLedgers.map((l: any) => (
                      <option key={l.id} value={l.id}>
                        {formatVnd(l.amount_received_vnd)} · {l.exception_reason || "exception"} ·{" "}
                        {l.provider_transaction_id || String(l.id).slice(0, 8)}
                      </option>
                    ))}
                  </select>
                </FormField>
              ) : null}

              {((caseKind === "ticket" && TICKET_REFUND_ACTIONS.has(action)) ||
                (caseKind === "payment_exception" && action === "refund_unapplied_transfer")) ? (
                <FormField
                  id="approved-refund-vnd"
                  label="Số tiền duyệt hoàn (VNĐ)"
                  hint={roundedPreview != null ? `Làm tròn bội 1.000 ₫: ${formatVnd(roundedPreview)}` : undefined}
                >
                  <input
                    id="approved-refund-vnd"
                    type="number"
                    min={0}
                    step={1000}
                    value={approvedRefundVnd}
                    onChange={(e) => setApprovedRefundVnd(e.target.value)}
                    className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] px-3 text-base sm:text-sm text-[var(--ink)]"
                  />
                </FormField>
              ) : null}

              {((caseKind === "ticket" && TICKET_REOPEN_ACTIONS.has(action)) ||
                (caseKind === "payment_exception" &&
                  (action === "refund_unapplied_transfer" || action === "apply_or_close_no_refund"))) ? (
                <label className="flex min-h-[44px] items-start gap-2.5 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-[14px] text-[var(--ink)]">
                  <input
                    type="checkbox"
                    checked={learnerReopenConsent}
                    onChange={(e) => setLearnerReopenConsent(e.target.checked)}
                    className="mt-1 h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>
                    Người học đã xác nhận đồng ý mở lại tuyển gia sư cho yêu cầu lớp học này ngay sau khi kết thúc giao
                    dịch hiện tại.
                  </span>
                </label>
              ) : null}

              {((caseKind === "ticket" && action === "accept_late_reinstatement") ||
                (caseKind === "payment_exception" && action === "reinstate_with_learner_consent")) ? (
                <label className="flex min-h-[44px] items-start gap-2.5 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-[14px] text-[var(--ink)]">
                  <input
                    type="checkbox"
                    checked={learnerReinstatementConsent}
                    onChange={(e) => setLearnerReinstatementConsent(e.target.checked)}
                    className="mt-1 h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>
                    Tôi xác nhận đã liên hệ và nhận được sự đồng ý rõ ràng từ người học để phục hồi giao lớp (ứng viên
                    dự phòng được giữ nguyên an toàn).
                  </span>
                </label>
              ) : null}

              <FormField
                id="participant-reason"
                label="Lý do hiển thị cho gia sư và người học"
                required
                hint="Tối thiểu 10 ký tự. Không ghi thông tin nhạy cảm nội bộ tại đây."
              >
                <textarea
                  id="participant-reason"
                  rows={4}
                  value={participantReason}
                  onChange={(e) => setParticipantReason(e.target.value)}
                  placeholder="Nêu rõ căn cứ xác minh, kết quả đối chiếu và bước tiếp theo cho hai bên..."
                  className="w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] p-3 text-base sm:text-sm text-[var(--ink)]"
                />
              </FormField>

              <FormField id="internal-note" label="Ghi chú nội bộ (chỉ quản trị viên xem)">
                <textarea
                  id="internal-note"
                  rows={2}
                  value={internalNote}
                  onChange={(e) => setInternalNote(e.target.value)}
                  placeholder="Ghi nhận cuộc gọi hoặc chi tiết kiểm tra chéo (tùy chọn)..."
                  className="w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] p-3 text-base sm:text-sm text-[var(--ink)]"
                />
              </FormField>

              {caseKind === "ticket" ? (
                <FormField id="admin-contact-record" label="Biên bản xác minh liên hệ (chỉ quản trị viên xem)">
                  <textarea
                    id="admin-contact-record"
                    rows={2}
                    value={adminContactRecord}
                    onChange={(e) => setAdminContactRecord(e.target.value)}
                    placeholder="Thời điểm liên hệ học viên/gia sư và kết quả xác nhận (tùy chọn)..."
                    className="w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] p-3 text-[14px] text-[var(--ink)]"
                  />
                </FormField>
              ) : null}

              {canOfferInlineReferral ? (
                <div className="space-y-3 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface-muted)] p-3">
                  <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 text-[14px] font-bold text-[var(--ink)]">
                    <input
                      type="checkbox"
                      checked={includeSuspensionReferral}
                      onChange={(e) => setIncludeSuspensionReferral(e.target.checked)}
                      className="mt-1 h-4 w-4 accent-[var(--accent)]"
                    />
                    <span>Đồng thời chuyển hồ sơ đề xuất xem xét tạm ngưng gia sư sang mục Xác minh gia sư</span>
                  </label>
                  {includeSuspensionReferral ? (
                    <div className="space-y-3 border-t border-[var(--line)] pt-3">
                      <Alert type="info" className="mb-0">
                        Việc chuyển hồ sơ này không tự động tạm ngưng tài khoản gia sư. Quyết định tạm ngưng chính thức
                        chỉ được thực hiện sau khi thẩm định riêng tại mục Xác minh gia sư.
                      </Alert>
                      <FormField
                        id="referral-reason-summary"
                        label="Tóm tắt căn cứ vi phạm (10–1.000 ký tự)"
                        required
                        hint="Nội dung chỉ hiển thị cho quản trị viên; gia sư và người học không thấy đề xuất này trước khi có quyết định tạm ngưng chính thức."
                      >
                        <textarea
                          id="referral-reason-summary"
                          rows={3}
                          maxLength={1000}
                          value={referralReason}
                          onChange={(e) => setReferralReason(e.target.value)}
                          placeholder="Tóm tắt hành vi vi phạm nghiêm trọng, chứng cứ đối chiếu và đề xuất mức độ xem xét..."
                          className="w-full rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] p-3 text-base sm:text-sm text-[var(--ink)]"
                        />
                      </FormField>
                      <span className="block text-sm text-[var(--muted)]">
                        {referralReason.trim().length}/1.000 ký tự
                      </span>
                    </div>
                  ) : null}
                </div>
              ) : null}

              <Button type="submit" variant="primary" disabled={submitting} className="w-full">
                {submitting
                  ? "Đang lưu quyết định..."
                  : canOfferInlineReferral && includeSuspensionReferral
                    ? "Ban hành quyết định & chuyển đề xuất tạm ngưng"
                    : "Ban hành quyết định thẩm định"}
              </Button>
            </form>
            </Card>
          </div>
        ) : null}
      </div>

      {payoutModal ? (
        <ManualPayoutModal
          payoutKind={payoutModal.payoutKind}
          payoutId={payoutModal.payoutId}
          amountVnd={payoutModal.amountVnd}
          destinationLabel={payoutModal.destinationLabel}
          destinationAccount={payoutModal.destinationAccount}
          onClose={() => setPayoutModal(null)}
          onCompleted={() => {
            setPayoutModal(null);
            void loadDetail();
          }}
        />
      ) : null}
    </section>
  );
}
