"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, MessageSquare, MessageSquareWarning, RefreshCw, Star } from "lucide-react";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { apiFetch } from "@/lib/apiClient";
import { openFloatingChatDock } from "@/lib/chat/dockBus";
import { formatVnDateTimeIct, formatWeekdayVi } from "@/lib/formatters";
import { ENGAGEMENT_STATUS_UI, TICKET_STATUS_UI, getStatusUi } from "@/lib/insuranceStatus";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ReopenRecruitmentCard, type PausedReopenItem } from "@/components/bookings/ReopenRecruitmentCard";

interface BookingsOverviewResponse {
  role: "tutor" | "learner";
  items: Record<string, any>[];
  paused_reopen_items: PausedReopenItem[];
  tickets: Record<string, any>[];
}

function BookingsContent() {
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState("");
  const [data, setData] = useState<BookingsOverviewResponse | null>(null);

  const load = useCallback(async () => {
    setState("loading");
    try {
      const res = await apiFetch<BookingsOverviewResponse>("/api/bookings/overview");
      setData(res);
      setState("ready");
    } catch (err) {
      setState("error");
      setErrorMessage(err instanceof Error ? err.message : "Không thể tải danh sách lịch học.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (state === "loading") {
    return (
      <div className="py-4 sm:py-5 space-y-4">
        <div className="h-9 w-48 rounded-[var(--radius-control)] tb-skeleton" />
        <div className="h-40 rounded-[var(--radius-card)] border border-[var(--line)] tb-skeleton" />
      </div>
    );
  }

  if (state === "error" || !data) {
    return (
      <div className="py-4 sm:py-5 form-shell">
        <Card className="border-[var(--error-line)] bg-[var(--error-bg)] space-y-3">
          <p className="text-[15px] font-bold text-[var(--error)]">{errorMessage}</p>
          <Button onClick={() => void load()}>Thử lại</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="py-4 sm:py-5 space-y-4 tb-page-enter">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-[var(--ink)]">Lịch học</h1>
          <p className="text-sm text-[var(--muted)] mt-0.5">
            {data.role === "tutor"
              ? "Tổng hợp lịch giảng dạy và báo lịch hàng tuần cho các lớp đã mở khóa liên hệ."
              : "Theo dõi lịch học các lớp đã chọn gia sư, xác nhận mở lại tuyển hoặc gửi yêu cầu hỗ trợ."}
          </p>
        </div>
        <Button variant="secondary" onClick={() => void load()}>
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Làm mới
        </Button>
      </div>

      {/* Paused recruitment confirmations (Learner FR-013) */}
      {data.paused_reopen_items.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-[var(--ink)]">Lớp cần xác nhận mở lại tuyển</h2>
          {data.paused_reopen_items.map((item) => (
            <ReopenRecruitmentCard key={item.engagement_id} item={item} onReopened={() => void load()} />
          ))}
        </section>
      ) : null}

      {/* Classes & Schedule Overview */}
      {data.items.length === 0 ? (
        <Card className="text-center py-6 space-y-2">
          <Calendar className="h-8 w-8 text-[var(--muted)] mx-auto" aria-hidden="true" />
          <h2 className="text-lg font-bold text-[var(--ink)]">Chưa có lớp học nào</h2>
          <p className="text-[15px] text-[var(--muted)]">
            {data.role === "tutor"
              ? "Khi bạn hoàn tất phí hoặc tiền cọc cho lớp đã nhận, lịch học sẽ xuất hiện tại đây."
              : "Các lớp đã chọn gia sư và lịch học gia sư báo sẽ hiển thị tại đây."}
          </p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 tb-stagger-grid">
          {data.items.map((item) => {
            const st = getStatusUi(ENGAGEMENT_STATUS_UI, item.engagement_status || item.status);
            const weekdays: string[] | null = item.weekly_weekdays || item.schedule_report?.weekly_weekdays || null;
            const trialStart = item.first_trial_start_at || item.schedule_report?.first_trial_start_at;
            return (
              <Card key={item.engagement_id} className="tb-card-hover flex flex-col justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-bold text-[var(--ink)]">{item.class_title}</h2>
                    <Badge variant={st.variant}>{st.label}</Badge>
                  </div>
                  <p className="text-[14px] text-[var(--muted)]">
                    {item.subject} · {item.schedule_type === "fixed" ? "Lịch cố định" : "Lịch linh hoạt"} ·{" "}
                    {item.payment_plan === "prepaid" ? "Trả trước" : "Trả sau"}
                  </p>
                  {weekdays && weekdays.length > 0 ? (
                    <p className="text-[14px] text-[var(--ink)]">
                      Lịch hàng tuần đã báo: <strong>{weekdays.map(formatWeekdayVi).join(", ")}</strong>
                    </p>
                  ) : null}
                  {trialStart ? (
                    <p className="text-[14px] text-[var(--ink)] tb-tabular">
                      Buổi đầu tiên: <strong>{formatVnDateTimeIct(trialStart)}</strong>
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  {(item.engagement_status || item.status) === "assigned" ||
                  (item.engagement_status || item.status) === "disputed" ? (
                    <button
                      type="button"
                      className="shared-button secondary cursor-pointer"
                      onClick={() =>
                        openFloatingChatDock({
                          selection: { kind: "thread", threadId: String(item.engagement_id) },
                        })
                      }
                    >
                      <MessageSquare className="h-4 w-4" aria-hidden="true" />
                      Nhắn tin
                    </button>
                  ) : null}
                  {data.role === "learner" &&
                  (item.engagement_status || item.status) === "assigned" ? (
                    <Link
                      className="shared-button"
                      href={`/bookings/${item.engagement_id}/review`}
                    >
                      <Star className="h-4 w-4" aria-hidden="true" />
                      {item.review_status === "submitted_editable"
                        ? "Chỉnh sửa đánh giá"
                        : item.has_review
                        ? "Xem đánh giá"
                        : "Đánh giá gia sư"}
                    </Link>
                  ) : null}
                  {data.role === "tutor" && item.contact_released_at ? (
                    <Link className="shared-button" href={`/bookings/${item.engagement_id}/schedule-report`}>
                      {item.schedule_report_id ? "Xem lịch đã báo" : "Thông báo lịch học"}
                    </Link>
                  ) : null}
                  {data.role === "tutor" ? (
                    <Link className="shared-button secondary" href={`/transactions/${item.engagement_id}`}>
                      Chi tiết giao dịch
                    </Link>
                  ) : (
                    <Link className="shared-button secondary" href={`/support/new?engagementId=${item.engagement_id}`}>
                      <MessageSquareWarning className="h-4 w-4" aria-hidden="true" />
                      Gửi yêu cầu hỗ trợ
                    </Link>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Participant Support Tickets */}
      {data.tickets.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-base sm:text-lg font-bold text-[var(--ink)]">Yêu cầu hỗ trợ của bạn</h2>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 tb-stagger-grid">
            {data.tickets.map((t) => {
              const st = getStatusUi(TICKET_STATUS_UI, t.status);
              return (
                <Card key={t.id} className="tb-card-hover flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-[15px] font-bold text-[var(--ink)]">{t.description}</p>
                    <p className="text-[14px] text-[var(--muted)] tb-tabular">Gửi lúc {formatVnDateTimeIct(t.created_at)}</p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <Badge variant={st.variant}>{st.label}</Badge>
                    <Link className="shared-button secondary" href={`/support/tickets/${t.id}`}>
                      Chi tiết yêu cầu
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      ) : null}
    </div>
  );
}

export default function BookingsPage() {
  return (
    <PrivateArea action="xem lịch học và lớp đã nhận" next="/bookings">
      <BookingsContent />
    </PrivateArea>
  );
}
