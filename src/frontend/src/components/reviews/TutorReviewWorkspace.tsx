"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Star } from "lucide-react";
import {
  formatVnDateShort,
  getEngagementReviewContext,
  submitTutorReview,
  updateTutorReview,
} from "@/lib/reviews/api";
import type { EngagementReviewContextResponse } from "@/lib/reviews/types";
import { GRADE_LABEL_BY_VALUE, type GradeLevel } from "@/lib/tuition/constants";

function StarDisplay({ count }: { count: number }) {
  return (
    <span
      className="inline-flex items-center gap-0.5 text-[#d6930f]"
      aria-label={`${count} trên 5 sao`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`h-4 w-4 ${n <= count ? "fill-current" : "text-line"}`}
          aria-hidden="true"
        />
      ))}
    </span>
  );
}

export function TutorReviewWorkspace({ engagementId }: { engagementId: string }) {
  const [context, setContext] = useState<EngagementReviewContextResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [isEditing, setIsEditing] = useState(false);
  const [stars, setStars] = useState<number>(0);
  const [comment, setComment] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      const res = await getEngagementReviewContext(engagementId);
      setContext(res);
      if (res.review) {
        setStars(res.review.stars);
        setComment(res.review.comment || "");
      } else {
        setStars(0);
        setComment("");
      }
      setIsEditing(false);
      setFormError("");
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : "Không tải được thông tin đánh giá lớp học.",
      );
    } finally {
      setLoading(false);
    }
  }, [engagementId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!context || submitting) return;
    if (stars < 1 || stars > 5) {
      setFormError("Vui lòng chọn số sao đánh giá.");
      return;
    }
    const trimmed = comment.trim();
    if (trimmed.length > 1000) {
      setFormError("Nhận xét không được vượt quá 1.000 ký tự.");
      return;
    }

    setSubmitting(true);
    setFormError("");
    try {
      if (isEditing && context.review) {
        const res = await updateTutorReview(context.review.id, {
          stars,
          comment: trimmed || null,
        });
        setContext((prev) =>
          prev ? { ...prev, review_state: "submitted_editable", review: res.review } : prev,
        );
        setIsEditing(false);
      } else {
        const res = await submitTutorReview(engagementId, {
          stars,
          comment: trimmed || null,
        });
        setContext((prev) =>
          prev ? { ...prev, review_state: "submitted_editable", review: res.review } : prev,
        );
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Không thể lưu đánh giá lúc này. Vui lòng thử lại.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-5 text-sm text-muted">
        Đang tải thông tin đánh giá gia sư…
      </div>
    );
  }

  if (loadError || !context) {
    return (
      <div className="py-5 space-y-3 max-w-xl">
        <Link
          href="/bookings"
          className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 text-sm font-bold text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Quay lại Lịch học
        </Link>
        <div
          role="alert"
          className="rounded-xl border border-[var(--error-line)] bg-[var(--error-bg)] p-5 space-y-3"
        >
          <p className="text-sm font-bold text-[var(--error)]">
            {loadError || "Không tìm thấy thông tin đánh giá lớp học."}
          </p>
          <button type="button" onClick={() => void load()} className="shared-button">
            Thử lại
          </button>
        </div>
      </div>
    );
  }

  const gradeLabel =
    (GRADE_LABEL_BY_VALUE as Record<string, string>)[context.grade as GradeLevel] || context.grade;
  const showForm = context.review_state === "eligible" || (context.review_state === "submitted_editable" && isEditing);

  return (
    <div className="py-4 sm:py-5 space-y-4 tb-page-enter">
      <div>
        <Link
          href="/bookings"
          className="inline-flex min-h-[44px] md:min-h-[36px] items-center gap-1.5 text-sm font-bold text-muted hover:text-ink"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Quay lại Lịch học
        </Link>
      </div>

      <div>
        <p className="text-sm font-bold uppercase tracking-[0.12em] text-accent">
          Lớp học {context.class_code}
        </p>
        <h1 className="text-xl sm:text-2xl font-bold text-ink mt-0.5">
          Đánh giá gia sư {context.tutor_name}
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px] items-start">
        <section className="rounded-xl border border-line bg-surface p-4 sm:p-5 shadow-xs space-y-4">
          {showForm ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-ink">
                    {isEditing ? "Chỉnh sửa đánh giá gia sư" : "Đánh giá gia sư"}
                  </h2>
                  <p className="text-sm text-muted mt-0.5">
                    {isEditing && context.review
                      ? `Bạn có thể chỉnh sửa đánh giá trong vòng 7 ngày kể từ lúc gửi (hạn chỉnh sửa: ${formatVnDateShort(
                          context.review.edit_deadline_at,
                        )}).`
                      : `Đánh giá được mở trong vòng 30 ngày kể từ lúc nhận lớp thành công (hạn đánh giá: ${formatVnDateShort(
                          context.review_deadline_at,
                        )}).`}
                  </p>
                </div>
                <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-sm font-semibold text-emerald-800">
                  {isEditing ? "Còn hạn sửa 7 ngày" : "Đang mở đánh giá"}
                </span>
              </div>

              {formError && (
                <div
                  role="alert"
                  className="tb-alert-reveal rounded-xl border border-[var(--error-line)] bg-[var(--error-bg)] p-3.5 text-sm text-[var(--error)]"
                >
                  <strong>Vui lòng kiểm tra lại thông tin đánh giá:</strong> {formError}
                </div>
              )}

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <fieldset className="space-y-2">
                  <legend className="text-sm font-bold text-ink">
                    Mức độ hài lòng (bắt buộc) *
                  </legend>
                  <div
                    role="group"
                    aria-label="Chọn số sao từ 1 đến 5"
                    className="flex flex-wrap items-center gap-2"
                  >
                    {[1, 2, 3, 4, 5].map((n) => {
                      const pressed = stars === n;
                      return (
                        <button
                          key={n}
                          type="button"
                          aria-pressed={pressed}
                          onClick={() => {
                            setStars(n);
                            if (formError) setFormError("");
                          }}
                          className={`tb-star-btn inline-flex min-h-[44px] min-w-[78px] items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-sm font-bold cursor-pointer ${
                            pressed
                              ? "border-[#c68a14] bg-[#fff8e1] text-[#7d5300]"
                              : "border-line bg-surface text-muted hover:bg-soft"
                          }`}
                        >
                          <Star
                            className={`h-4 w-4 ${
                              pressed ? "tb-star-pop fill-[#e0a11b] text-[#c68a14]" : ""
                            }`}
                            aria-hidden="true"
                          />
                          <span>{n} sao</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="review-comment" className="text-sm font-bold text-ink">
                      Nhận xét về gia sư (tùy chọn, tối đa 1.000 ký tự)
                    </label>
                    <span className="text-sm text-muted tb-tabular">
                      {comment.length.toLocaleString("vi-VN")} / 1.000
                    </span>
                  </div>
                  <textarea
                    id="review-comment"
                    rows={4}
                    maxLength={1000}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="Chia sẻ về sự đúng giờ, cách truyền đạt và hiệu quả học tập..."
                    className="w-full rounded-lg border border-line bg-paper px-3 py-2 text-base md:text-sm text-ink focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
                  />
                  <p className="text-sm text-muted">
                    Tên của bạn sẽ được ẩn bớt một phần (ví dụ:{" "}
                    <strong>{context.masked_preview_name}</strong>) khi hiển thị công khai trên hồ sơ gia sư.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button type="submit" disabled={submitting} className="shared-button">
                    {submitting
                      ? "Đang lưu…"
                      : isEditing
                      ? "Lưu thay đổi"
                      : "Gửi đánh giá"}
                  </button>
                  {isEditing && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsEditing(false);
                        setFormError("");
                        if (context.review) {
                          setStars(context.review.stars);
                          setComment(context.review.comment || "");
                        }
                      }}
                      className="shared-button secondary"
                    >
                      Hủy chỉnh sửa
                    </button>
                  )}
                </div>
              </form>
            </>
          ) : context.review_state === "submitted_editable" && context.review ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-ink">Đánh giá của bạn</h2>
                <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-sm font-semibold text-emerald-800">
                  Đã ghi nhận · Sửa được đến {formatVnDateShort(context.review.edit_deadline_at)}
                </span>
              </div>
              <div className="rounded-xl border border-line bg-paper p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong className="text-sm text-ink">{context.masked_preview_name}</strong>
                    <div className="text-sm text-muted">
                      Gửi ngày {formatVnDateShort(context.review.created_at)}
                      {context.review.is_edited ? " · Đã chỉnh sửa" : ""}
                    </div>
                  </div>
                  <StarDisplay count={context.review.stars} />
                </div>
                {context.review.comment && (
                  <p className="text-sm text-ink whitespace-pre-line">{context.review.comment}</p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsEditing(true)}
                  className="shared-button"
                >
                  Chỉnh sửa đánh giá (trong 7 ngày)
                </button>
                {context.tutor_profile_id && (
                  <Link
                    href={`/tutors/${context.tutor_profile_id}`}
                    className="shared-button secondary"
                  >
                    Xem trên hồ sơ công khai
                  </Link>
                )}
              </div>
            </>
          ) : context.review_state === "locked_7d" && context.review ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-ink">Đánh giá của bạn</h2>
                <span className="inline-flex items-center rounded-full border border-line bg-soft px-2.5 py-0.5 text-sm font-semibold text-ink">
                  Đã khóa chỉnh sửa
                </span>
              </div>
              <div className="rounded-xl border border-line bg-soft p-3.5 text-sm text-ink">
                <strong>Đã hết thời hạn 7 ngày chỉnh sửa.</strong> Sau 7 ngày kể từ lúc gửi đánh giá, nội dung đánh giá được cố định để đảm bảo minh bạch.
              </div>
              <div className="rounded-xl border border-line bg-paper p-4 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong className="text-sm text-ink">{context.masked_preview_name}</strong>
                    <div className="text-sm text-muted">
                      Gửi ngày {formatVnDateShort(context.review.created_at)}
                      {context.review.is_edited ? " · Đã chỉnh sửa" : ""}
                    </div>
                  </div>
                  <StarDisplay count={context.review.stars} />
                </div>
                {context.review.comment && (
                  <p className="text-sm text-ink whitespace-pre-line">{context.review.comment}</p>
                )}
              </div>
            </>
          ) : context.review_state === "revoked" ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-ink">Đánh giá gia sư</h2>
                <span className="inline-flex items-center rounded-full border border-[var(--error-line)] bg-[var(--error-bg)] px-2.5 py-0.5 text-sm font-semibold text-[var(--error)]">
                  Đã tước quyền đánh giá
                </span>
              </div>
              <div
                role="alert"
                className="rounded-xl border border-[var(--error-line)] bg-[var(--error-bg)] p-4 text-sm text-[var(--error)] space-y-1"
              >
                <strong className="block">Không thể đánh giá lớp học đã hủy</strong>
                <p>Lớp học này đã bị hủy nên quyền gửi và chỉnh sửa đánh giá của bạn đã bị thu hồi.</p>
              </div>
              <Link href="/bookings" className="shared-button secondary">
                Quay lại Lịch học
              </Link>
            </>
          ) : context.review_state === "expired_30d" ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-ink">Đánh giá gia sư</h2>
                <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-sm font-semibold text-amber-900">
                  Đã hết hạn 30 ngày
                </span>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 space-y-1">
                <strong className="block">Đã quá thời hạn mở đánh giá</strong>
                <p>Đã quá thời hạn 30 ngày kể từ ngày nhận lớp thành công nên không thể gửi đánh giá mới.</p>
              </div>
            </>
          ) : context.review_state === "locked_disputed" ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-ink">Đánh giá gia sư</h2>
                <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-sm font-semibold text-amber-900">
                  Đang xử lý tranh chấp
                </span>
              </div>
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                Lớp học đang trong quá trình xử lý tranh chấp nên tạm khóa thao tác gửi hoặc chỉnh sửa đánh giá cho tới khi có kết quả thẩm định.
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-ink">Đánh giá gia sư</h2>
                <span className="inline-flex items-center rounded-full border border-line bg-soft px-2.5 py-0.5 text-sm font-semibold text-ink">
                  Chưa mở đánh giá
                </span>
              </div>
              <div className="rounded-xl border border-line bg-soft p-4 text-sm text-muted">
                Quyền đánh giá chỉ mở ngay sau khi lớp học hoàn tất thủ tục đóng phí và nhận lớp chính thức.
              </div>
            </>
          )}
        </section>

        <aside className="rounded-xl border border-line bg-surface p-4 sm:p-5 shadow-xs space-y-3">
          <h3 className="text-base font-bold text-ink">Thông tin lớp học</h3>
          <dl className="divide-y divide-line text-sm">
            <div className="flex justify-between gap-3 py-2">
              <dt className="text-muted">Môn &amp; Khối lớp</dt>
              <dd className="font-bold text-ink text-right">
                {context.subject}
                {gradeLabel ? ` · ${gradeLabel}` : ""}
              </dd>
            </div>
            <div className="flex justify-between gap-3 py-2">
              <dt className="text-muted">Gia sư</dt>
              <dd className="font-bold text-ink text-right">{context.tutor_name}</dd>
            </div>
            <div className="flex justify-between gap-3 py-2">
              <dt className="text-muted">Ngày nhận lớp</dt>
              <dd className="font-bold text-ink text-right">
                {formatVnDateShort(context.assigned_at)}
              </dd>
            </div>
            <div className="flex justify-between gap-3 py-2">
              <dt className="text-muted">Hạn mở đánh giá</dt>
              <dd className="font-bold text-ink text-right">
                30 ngày ({formatVnDateShort(context.review_deadline_at)})
              </dd>
            </div>
            <div className="flex justify-between gap-3 py-2">
              <dt className="text-muted">Thời hạn chỉnh sửa</dt>
              <dd className="font-bold text-ink text-right">7 ngày sau khi gửi</dd>
            </div>
          </dl>
        </aside>
      </div>
    </div>
  );
}
