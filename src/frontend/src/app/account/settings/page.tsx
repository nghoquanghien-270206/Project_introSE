"use client";

import React, { useState, useRef, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { accountSettingsSchema, AccountSettingsInput } from "@/lib/validations/auth";
import { useAuth } from "@/context/AuthContext";
import { Alert } from "@/components/ui/Alert";
import { AvatarCropModal } from "@/components/ui/AvatarCropModal";
import { Dialog } from "@/components/ui/Dialog";
import { AvatarImage } from "@/components/ui/AvatarImage";
import { PrivateArea } from "@/components/auth/PrivateArea";
import { Badge } from "@/components/ui/Badge";
import { apiFetch, ApiClientError } from "@/lib/apiClient";
import { getVerificationStatus } from "@/lib/tutors/api";
import { isSupabaseConfigured } from "@/lib/supabase";
import { Loader2, Edit3, User, Upload, Check, Crop, Camera, Landmark, Trash2 } from "lucide-react";

interface ActivePayoutAccount {
  id: string;
  bank_code: string;
  bank_name: string;
  account_number_last4: string;
  account_holder_name: string;
  verification_status: "pending" | "verified" | "rejected";
  rejection_reason?: string | null;
  reviewed_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

const VIETNAM_BANKS: ReadonlyArray<{ bin: string; name: string }> = [
  { bin: "970436", name: "Vietcombank" },
  { bin: "970422", name: "MB Bank" },
  { bin: "970415", name: "VietinBank" },
  { bin: "970418", name: "BIDV" },
  { bin: "970407", name: "Techcombank" },
  { bin: "970416", name: "ACB" },
  { bin: "970432", name: "VPBank" },
  { bin: "970423", name: "TPBank" },
  { bin: "970403", name: "Sacombank" },
  { bin: "970405", name: "Agribank" },
  { bin: "970448", name: "OCB" },
  { bin: "970437", name: "HDBank" },
  { bin: "970441", name: "VIB" },
  { bin: "970443", name: "SHB" },
  { bin: "970426", name: "MSB" },
];

function TutorPayoutAccountSection({
  isSuspendedTutor = false,
  suspendedReason = null,
}: {
  isSuspendedTutor?: boolean;
  suspendedReason?: string | null;
}) {
  const [activeAccount, setActiveAccount] = useState<ActivePayoutAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [bankBin, setBankBin] = useState("970436");
  const [accountNumber, setAccountNumber] = useState("");
  const [holderName, setHolderName] = useState("");
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [showRemoveDialog, setShowRemoveDialog] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadPayoutAccount = React.useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<{ active_account: ActivePayoutAccount | null }>("/api/tutors/me/payout-accounts");
      setActiveAccount(res.active_account ?? null);
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : "Không thể tải tài khoản nhận hoàn.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayoutAccount();
  }, [loadPayoutAccount]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setNotice("");
    const cleanAcc = accountNumber.replace(/\s+/g, "");
    const cleanHolder = holderName.trim().toUpperCase();
    const selectedBank = VIETNAM_BANKS.find((b) => b.bin === bankBin);
    if (!selectedBank || cleanAcc.length < 6 || !cleanHolder) {
      setError("Vui lòng chọn ngân hàng, nhập số tài khoản (từ 6 ký tự) và tên chủ tài khoản.");
      return;
    }
    setSaving(true);
    try {
      const res = await apiFetch<{ active_account: ActivePayoutAccount }>("/api/tutors/me/payout-accounts", {
        method: "POST",
        body: {
          bank_code: selectedBank.bin,
          bank_name: selectedBank.name,
          account_number: cleanAcc,
          account_holder_name: cleanHolder,
        },
      });
      setActiveAccount(res.active_account);
      setAccountNumber("");
      setHolderName("");
      setShowForm(false);
      setNotice(
        isSuspendedTutor
          ? "Đã gửi thông tin tài khoản nhận hoàn. Quản trị viên sẽ xác minh để xử lý các khoản hoàn cọc hoặc hoàn phí bảo hiểm còn chờ."
          : "Đã gửi thông tin tài khoản nhận hoàn. Quản trị viên sẽ xác minh trước khi mở khóa phương án Trả sau.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chưa lưu được tài khoản nhận hoàn.");
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    if (!activeAccount || removing) return;
    setRemoving(true);
    setError("");
    setNotice("");
    try {
      await apiFetch(`/api/tutors/me/payout-accounts/${encodeURIComponent(activeAccount.id)}`, {
        method: "DELETE",
      });
      setActiveAccount(null);
      setShowRemoveDialog(false);
      setNotice("Đã gỡ tài khoản ngân hàng nhận hoàn hiện tại.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chưa gỡ được tài khoản ngân hàng.");
    } finally {
      setRemoving(false);
    }
  };

  const statusBadge =
    activeAccount?.verification_status === "verified"
      ? { variant: "success" as const, label: "Đã xác minh" }
      : activeAccount?.verification_status === "rejected"
        ? { variant: "error" as const, label: "Bị từ chối" }
        : { variant: "warning" as const, label: "Đang chờ xác minh" };

  return (
    <section className="bg-surface p-6 sm:p-8 rounded-2xl border border-line shadow-sm space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <Landmark className="w-6 h-6 text-accent shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h2 className="text-lg font-bold text-ink">Tài khoản ngân hàng nhận hoàn phí / hoàn cọc</h2>
            <p className="text-sm text-muted mt-0.5">
              Dùng để nhận tiền hoàn cọc dạy thử 100.000 ₫ hoặc hoàn phí bảo hiểm 30 ngày, đồng thời mở khóa phương án Trả sau.
            </p>
          </div>
        </div>
        {activeAccount ? <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge> : null}
      </div>

      {isSuspendedTutor ? (
        <Alert type="info">
          Hồ sơ gia sư hiện đang tạm ngưng{suspendedReason ? ` (${suspendedReason})` : ""}: bạn vẫn có thể cập nhật tài khoản ngân hàng để nhận khoản hoàn cọc hoặc hoàn phí bảo hiểm còn chờ xử lý từ các lớp trước đó. Quyền ứng tuyển lớp mới và gói Trả sau vẫn đang tạm khóa trong thời gian tạm ngưng.
        </Alert>
      ) : null}
      {error ? <Alert type="error">{error}</Alert> : null}
      {notice ? <Alert type="success">{notice}</Alert> : null}

      {loading ? (
        <p className="text-sm text-muted">Đang kiểm tra thông tin tài khoản nhận hoàn…</p>
      ) : activeAccount && !showForm ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-line bg-soft p-4 text-sm space-y-1.5">
            <p className="font-bold text-ink">
              {activeAccount.bank_name} ({activeAccount.bank_code}) · ****{activeAccount.account_number_last4}
            </p>
            <p className="text-muted">
              Chủ tài khoản: <strong className="text-ink">{activeAccount.account_holder_name}</strong>
            </p>
            {activeAccount.verification_status === "rejected" && activeAccount.rejection_reason ? (
              <p role="alert" className="text-sm font-bold text-error pt-1">
                Lý do từ chối: {activeAccount.rejection_reason}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setBankBin(activeAccount.bank_code || "970436");
                setHolderName(activeAccount.account_holder_name || "");
                setAccountNumber("");
                setShowForm(true);
              }}
              className="shared-button secondary"
            >
              Thay đổi tài khoản nhận hoàn
            </button>
            <button
              type="button"
              disabled={removing}
              onClick={() => setShowRemoveDialog(true)}
              className="min-h-[44px] px-4 py-2 rounded-full border border-[var(--error-line)] text-sm font-bold text-error hover:bg-[var(--error-bg)] inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
              {removing ? "Đang gỡ…" : "Gỡ tài khoản"}
            </button>
          </div>
          {showRemoveDialog ? (
            <Dialog title="Xác nhận gỡ tài khoản ngân hàng" onClose={() => setShowRemoveDialog(false)}>
              <div className="space-y-4 text-sm text-ink">
                <p>
                  Bạn có chắc muốn gỡ tài khoản <strong>{activeAccount.bank_name} · ****{activeAccount.account_number_last4}</strong>? Sau khi gỡ, bạn cần thêm và xác minh lại tài khoản ngân hàng nếu muốn chọn phương án Trả sau hoặc nhận hoàn cọc.
                </p>
                <div className="flex flex-wrap justify-end gap-3 pt-2">
                  <button
                    type="button"
                    className="shared-button secondary"
                    disabled={removing}
                    onClick={() => setShowRemoveDialog(false)}
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    disabled={removing}
                    onClick={() => void handleRemove()}
                    className="min-h-[44px] px-4 py-2 rounded-full border border-[var(--error)] bg-[var(--error)] text-sm font-bold text-white hover:opacity-90 disabled:opacity-50"
                  >
                    {removing ? "Đang gỡ…" : "Xác nhận gỡ"}
                  </button>
                </div>
              </div>
            </Dialog>
          ) : null}
        </div>
      ) : (
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label htmlFor="payout-bank" className="block text-sm font-bold text-ink">
                Ngân hàng thụ hưởng <span className="text-error">*</span>
              </label>
              <select
                id="payout-bank"
                value={bankBin}
                onChange={(e) => setBankBin(e.target.value)}
                className="w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm rounded-lg border border-line bg-surface text-ink"
              >
                {VIETNAM_BANKS.map((b) => (
                  <option key={b.bin} value={b.bin}>
                    {b.name} ({b.bin})
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="payout-account-number" className="block text-sm font-bold text-ink">
                Số tài khoản <span className="text-error">*</span>
              </label>
              <input
                id="payout-account-number"
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="Nhập số tài khoản ngân hàng"
                className="w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm rounded-lg border border-line bg-surface text-ink"
              />
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="payout-holder-name" className="block text-sm font-bold text-ink">
              Tên chủ tài khoản (in hoa không dấu) <span className="text-error">*</span>
            </label>
            <input
              id="payout-holder-name"
              type="text"
              value={holderName}
              onChange={(e) => setHolderName(e.target.value)}
              placeholder="Ví dụ: NGUYEN THUY HIEN"
              className="w-full min-h-[44px] px-3.5 py-2 text-base sm:text-sm rounded-lg border border-line bg-surface text-ink uppercase"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={saving} className="shared-button">
              {saving ? "Đang gửi xác minh…" : "Lưu & gửi xác minh"}
            </button>
            {activeAccount ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => setShowForm(false)}
                className="shared-button secondary"
              >
                Hủy
              </button>
            ) : null}
          </div>
        </form>
      )}
    </section>
  );
}

function AccountSettingsContent() {
  const { user, profile, updateProfile } = useAuth();

  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [showDiscardDialog, setShowDiscardDialog] = useState<boolean>(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(profile?.avatar_url || null);
  const [rawImageForCrop, setRawImageForCrop] = useState<string | null>(null);
  const [isSuspendedTutor, setIsSuspendedTutor] = useState<boolean>(false);
  const [suspendedTutorReason, setSuspendedTutorReason] = useState<string | null>(null);
  const readerRef = useRef<FileReader | null>(null);
  useEffect(() => () => { readerRef.current?.abort(); }, []);

  useEffect(() => {
    let cancelled = false;
    if (profile?.is_tutor || !isSupabaseConfigured || !user) {
      setIsSuspendedTutor(false);
      setSuspendedTutorReason(null);
      return;
    }
    void getVerificationStatus()
      .then((verification) => {
        if (cancelled) return;
        const suspended =
          verification.tutor_profile?.verification_status === "suspended" ||
          verification.suspension?.verification_status === "suspended";
        setIsSuspendedTutor(suspended);
        setSuspendedTutorReason(
          suspended
            ? verification.suspension?.suspended_reason || verification.tutor_profile?.suspended_reason || null
            : null,
        );
      })
      .catch(() => {
        if (!cancelled) {
          setIsSuspendedTutor(false);
          setSuspendedTutorReason(null);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [profile?.is_tutor, user]);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<AccountSettingsInput>({
    mode: "onBlur",
    resolver: zodResolver(accountSettingsSchema),
    values: {
      display_name: profile?.display_name || "",
      contact_phone: profile?.contact_phone || "",
      avatar_url: profile?.avatar_url || "",
    },
  });

  const getInitials = (nameStr: string) => {
    const parts = nameStr.trim().split(/\s+/);
    if (!parts.length || !parts[0]) return "TB";
    return parts.slice(-2).map((p) => p[0]).join("").toUpperCase();
  };

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!["image/png", "image/jpeg"].includes(file.type)) {
      setServerError("Vui lòng chọn tệp ảnh hợp lệ (PNG hoặc JPEG).");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setServerError("Kích thước tệp quá lớn (tối đa 10 MB).");
      return;
    }

    setServerError(null);
    const reader = new FileReader();
    readerRef.current?.abort();
    readerRef.current = reader;
    reader.onload = () => {
      setRawImageForCrop(reader.result as string);
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const onSubmit = async (data: AccountSettingsInput) => {
    setServerError(null);
    setSuccessNotice(null);

    try {
      const res = await updateProfile({
        display_name: data.display_name,
        contact_phone: data.contact_phone || "",
        avatar_url: avatarPreview || "",
      });

      if (!res.success) {
        setServerError(res.error || "Chưa lưu được thông tin. Bạn có thể thử lại.");
        return;
      }

      setSuccessNotice("Đã lưu thông tin tài khoản thành công.");
      setIsEditing(false);
    } catch {
      setServerError("Lỗi kết nối khi cập nhật hồ sơ. Vui lòng thử lại.");
    }
  };

  const handleCancel = () => {
    if (isDirty || avatarPreview !== (profile?.avatar_url || null)) {
      setShowDiscardDialog(true);
    } else {
      setIsEditing(false);
    }
  };

  const confirmDiscard = () => {
    reset();
    setAvatarPreview(profile?.avatar_url || null);
    setShowDiscardDialog(false);
    setIsEditing(false);
  };

  return (
    <div className="account-settings py-4 sm:py-5 w-full space-y-4">
      {/* Title */}
      <div>
        <h1 className="text-xl sm:text-2xl font-bold text-ink tracking-tight">
          {isEditing ? "Chỉnh sửa tài khoản" : "Tài khoản"}
        </h1>
        <p className="text-sm text-muted mt-0.5">
          {isEditing
            ? "Thông tin liên hệ ở đây độc lập với email dùng để đăng nhập."
            : "Quản lý thông tin cá nhân và chi tiết liên hệ."}
        </p>
      </div>

      {serverError && <Alert type="error">{serverError}</Alert>}
      {successNotice && <Alert type="success">{successNotice}</Alert>}

      {!isEditing ? (
        /* View Mode */
        <div className="bg-surface p-4 sm:p-5 rounded-xl border border-line shadow-xs space-y-4 [overflow-wrap:anywhere]">
          <div className="flex flex-wrap items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-sage text-accent border border-gold-line font-bold text-xl grid place-items-center shrink-0 overflow-hidden">
              <AvatarImage src={profile?.avatar_url} alt={profile?.display_name || "Ảnh đại diện"} fallback={getInitials(profile?.display_name || "Người học")} />
            </div>
            <div className="min-w-0 flex-[1_1_8rem]">
              <h2 className="text-xl font-bold text-ink">
                {profile?.display_name || "Chưa đặt tên"}
              </h2>
              <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-sm font-bold bg-sage text-accent">
                {profile?.is_admin ? "Quản trị viên" : profile?.active_role === "tutor" ? "Gia sư" : "Người học"}
              </span>
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-line text-sm">
            <dt className="text-muted font-bold">Email đăng nhập</dt>
            <dd className="sm:col-span-2 text-ink font-bold break-all">
              {(profile?.email || user?.email) &&
              (!isSupabaseConfigured || (profile?.email || user?.email) !== "learner@example.test")
                ? profile?.email || user?.email
                : "Chưa cập nhật"}
            </dd>

            <dt className="text-muted font-bold">Số điện thoại liên hệ</dt>
            <dd className="sm:col-span-2 text-ink font-bold">
              {profile?.contact_phone || "Chưa thêm"}
            </dd>

            <dt className="text-muted font-bold">Quyền hạn hệ thống</dt>
            <dd className="sm:col-span-2 text-ink">
              <span className="text-sm font-bold px-2 py-0.5 rounded bg-gray-100 text-gray-700 mr-2">
                Người học
              </span>
              {profile?.is_tutor && (
                <span className="text-sm font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 mr-2">
                  Gia sư đã duyệt
                </span>
              )}
              {profile?.is_admin && (
                <span className="text-sm font-bold px-2 py-0.5 rounded bg-purple-100 text-purple-800">
                  Quản trị viên
                </span>
              )}
            </dd>
          </dl>

          <div className="pt-4 border-t border-line flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="px-4 py-2.5 rounded-full bg-accent text-white font-bold text-sm hover:bg-accent-hover transition-colors flex items-center gap-2 shadow-sm"
            >
              <Edit3 className="w-4 h-4" />
              Chỉnh sửa thông tin
            </button>
          </div>
        </div>
      ) : (
        /* Edit Mode Form */
        <div className="bg-surface p-4 sm:p-5 rounded-xl border border-line shadow-xs space-y-4">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1">
              <label htmlFor="display_name" className="block text-sm font-bold text-ink">
                Tên hiển thị <span className="text-error">*</span>
              </label>
              <input
                id="display_name"
                type="text"
                autoComplete="name"
                maxLength={100}
                placeholder="Nhập tên hiển thị"
                aria-invalid={Boolean(errors.display_name)}
                aria-describedby={errors.display_name ? "display_name-error" : undefined}
                {...register("display_name")}
                className={`w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm rounded-lg border bg-surface text-ink transition-colors ${
                  errors.display_name ? "border-error focus:ring-error" : "border-line"
                }`}
              />
              {errors.display_name && (
                <p id="display_name-error" role="alert" className="text-sm text-error font-bold">
                  {errors.display_name.message}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label htmlFor="contact_phone" className="block text-sm font-bold text-ink">
                Số điện thoại liên hệ
              </label>
              <input
                id="contact_phone"
                type="tel"
                autoComplete="tel"
                placeholder="Ví dụ: 0901234567 hoặc +84901234567"
                aria-invalid={Boolean(errors.contact_phone)}
                aria-describedby={errors.contact_phone ? "contact_phone-error" : undefined}
                {...register("contact_phone")}
                className={`w-full min-h-[46px] px-3.5 py-2 text-base sm:text-sm rounded-lg border bg-surface text-ink transition-colors ${
                  errors.contact_phone ? "border-error focus:ring-error" : "border-line"
                }`}
              />
              {errors.contact_phone && (
                <p id="contact_phone-error" role="alert" className="text-sm text-error font-bold">
                  {errors.contact_phone.message}
                </p>
              )}
              <p className="text-sm text-muted">
                Dùng 8–15 chữ số, có thể bắt đầu bằng dấu +.
              </p>
            </div>

            <div className="space-y-3 bg-paper p-4 sm:p-5 rounded-2xl border border-gold-line">
              <div className="flex items-center justify-between">
                <label className="block text-sm font-bold text-ink">Ảnh đại diện</label>
                <span className="text-sm text-accent font-bold flex items-center gap-1">
                  <Crop className="w-3.5 h-3.5" /> Cho phép kéo & phóng to vùng chụp
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
                <div className="relative group w-20 h-20 rounded-full bg-sage border-2 border-gold-line grid place-items-center overflow-hidden shrink-0 shadow-sm">
                  {avatarPreview ? (
                    <img
                      src={avatarPreview}
                      alt="Xem trước ảnh"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-8 h-8 text-accent" />
                  )}
                  <label className="absolute inset-0 bg-black/40 text-white opacity-0 group-hover:opacity-100 transition-opacity grid place-items-center cursor-pointer">
                    <Camera className="w-5 h-5" />
                    <input
                      type="file"
                      accept="image/png,image/jpeg"
                      onChange={handleAvatarChange}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="space-y-2 flex-1 text-center sm:text-left">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <label role="button" tabIndex={0} onKeyDown={event => {
                      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); event.currentTarget.querySelector("input")?.click(); }
                    }} className="cursor-pointer inline-flex min-h-11 items-center gap-2 px-3.5 py-2 rounded-full text-sm font-bold bg-accent text-white hover:bg-accent-hover transition-colors shadow-sm">
                      <Upload className="w-4 h-4" />
                      Tải ảnh lên & Chọn vùng
                      <input
                        type="file"
                        accept="image/png,image/jpeg"
                        onChange={handleAvatarChange}
                        className="hidden"
                      />
                    </label>

                    {avatarPreview && (
                      <button
                        type="button"
                        onClick={() => { setAvatarPreview(null); setValue("avatar_url", "", { shouldDirty:true }); }}
                        className="px-3 py-2 rounded-full text-sm font-bold text-muted hover:text-error border border-line bg-surface hover:bg-red-50 transition-colors"
                      >
                        Gỡ ảnh
                      </button>
                    )}
                  </div>
                  <p className="text-sm text-muted leading-relaxed">
                    Hỗ trợ ảnh PNG hoặc JPEG tối đa 10 MB. Kéo ảnh hoặc dùng thanh trượt để điều chỉnh vùng cắt trước khi lưu.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-line flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={isSubmitting}
                className="shared-button min-w-[132px] disabled:opacity-70 disabled:cursor-wait"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Đang lưu…
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    Lưu
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleCancel}
                disabled={isSubmitting}
                className="px-4 py-2.5 rounded-full border border-line text-ink font-bold text-sm hover:bg-soft transition-colors"
              >
                Hủy
              </button>
            </div>
          </form>
        </div>
      )}

      {profile?.is_tutor || isSuspendedTutor ? (
        <TutorPayoutAccountSection
          isSuspendedTutor={Boolean(!profile?.is_tutor && isSuspendedTutor)}
          suspendedReason={suspendedTutorReason}
        />
      ) : null}

      {/* Discard Changes Modal Dialog */}
      {showDiscardDialog && (
        <Dialog title="Bỏ thay đổi chưa lưu?" onClose={() => setShowDiscardDialog(false)}>
            <p className="text-sm text-muted leading-relaxed">
              Các thông tin bạn vừa nhập sẽ bị hủy. Thông tin tài khoản đã lưu trước đó sẽ được giữ lại.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDiscardDialog(false)}
                className="w-full sm:w-auto flex-1 px-4 py-2.5 rounded-lg text-sm font-bold border border-line text-ink hover:bg-soft"
              >
                Tiếp tục chỉnh sửa
              </button>
              <button
                type="button"
                onClick={confirmDiscard}
                className="w-full sm:w-auto px-4 py-2.5 rounded-lg text-sm font-bold bg-error text-white hover:bg-red-800"
              >
                Bỏ thay đổi
              </button>
            </div>
        </Dialog>
      )}

      {/* Avatar Cropper Modal */}
      {rawImageForCrop && (
        <AvatarCropModal
          imageSrc={rawImageForCrop}
          onClose={() => setRawImageForCrop(null)}
          onApply={(croppedUrl) => {
            setAvatarPreview(croppedUrl);
            setValue("avatar_url", croppedUrl, { shouldDirty: true });
            setRawImageForCrop(null);
          }}
        />
      )}
    </div>
  );
}

export default function AccountSettingsPage() {
  return <PrivateArea action="xem thông tin tài khoản" next="/account/settings"><AccountSettingsContent /></PrivateArea>;
}
