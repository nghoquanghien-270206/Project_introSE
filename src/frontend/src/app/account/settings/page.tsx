"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { accountSettingsSchema, AccountSettingsInput } from "@/lib/validations/auth";
import { useAuth } from "@/context/AuthContext";
import { Alert } from "@/components/ui/Alert";
import { AvatarCropModal } from "@/components/ui/AvatarCropModal";
import { Loader2, LogOut, Edit3, User, Upload, Check, Crop, Camera } from "lucide-react";

export default function AccountSettingsPage() {
  const router = useRouter();
  const { user, profile, updateProfile, signOut } = useAuth();

  const [isEditing, setIsEditing] = useState<boolean>(false);
  const [showDiscardDialog, setShowDiscardDialog] = useState<boolean>(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(profile?.avatar_url || null);
  const [rawImageForCrop, setRawImageForCrop] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<AccountSettingsInput>({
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

    if (!file.type.startsWith("image/")) {
      setServerError("Vui lòng chọn tệp ảnh hợp lệ (PNG, JPEG, WebP).");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      setServerError("Kích thước tệp quá lớn (tối đa 20 MB).");
      return;
    }

    setServerError(null);
    const reader = new FileReader();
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
        avatar_url: avatarPreview || data.avatar_url || "",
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
    if (isDirty) {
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

  const handleSignOut = async () => {
    await signOut();
    router.push("/");
  };

  return (
    <div className="py-8 sm:py-12 max-w-2xl mx-auto space-y-6">
      {/* Title */}
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-ink tracking-tight">
          {isEditing ? "Chỉnh sửa tài khoản" : "Tài khoản"}
        </h1>
        <p className="text-sm text-muted mt-1">
          {isEditing
            ? "Thông tin liên hệ ở đây độc lập với email dùng để đăng nhập."
            : "Quản lý thông tin cá nhân và chi tiết liên hệ."}
        </p>
      </div>

      {serverError && <Alert type="error">{serverError}</Alert>}
      {successNotice && <Alert type="success">{successNotice}</Alert>}

      {!isEditing ? (
        /* View Mode */
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-line shadow-sm space-y-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-sage text-accent border border-gold-line font-bold text-xl grid place-items-center shrink-0 overflow-hidden">
              {profile?.avatar_url ? (
                <img
                  src={profile.avatar_url}
                  alt={profile.display_name}
                  className="w-full h-full object-cover"
                />
              ) : (
                getInitials(profile?.display_name || "Học viên")
              )}
            </div>
            <div>
              <h2 className="text-xl font-bold text-ink">
                {profile?.display_name || "Chưa đặt tên"}
              </h2>
              <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-sage text-accent">
                {profile?.active_role === "tutor" ? "Gia sư (Tutor Mode)" : "Học viên (Learner Mode)"}
              </span>
            </div>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-line text-sm">
            <dt className="text-muted font-medium">Email đăng nhập</dt>
            <dd className="sm:col-span-2 text-ink font-semibold break-all">
              {profile?.email || user?.email || "learner@example.test"}
            </dd>

            <dt className="text-muted font-medium">Số điện thoại liên hệ</dt>
            <dd className="sm:col-span-2 text-ink font-semibold">
              {profile?.contact_phone || "Chưa thêm"}
            </dd>

            <dt className="text-muted font-medium">Quyền hạn hệ thống</dt>
            <dd className="sm:col-span-2 text-ink">
              <span className="text-xs font-semibold px-2 py-0.5 rounded bg-gray-100 text-gray-700 mr-2">
                Learner (Mặc định)
              </span>
              {profile?.is_tutor && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-800 mr-2">
                  Gia sư đã duyệt
                </span>
              )}
              {profile?.is_admin && (
                <span className="text-xs font-semibold px-2 py-0.5 rounded bg-purple-100 text-purple-800">
                  Quản trị viên
                </span>
              )}
            </dd>
          </dl>

          <div className="pt-4 border-t border-line flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              className="px-4 py-2.5 rounded-xl bg-accent text-white font-bold text-sm hover:bg-accent-hover transition-colors flex items-center gap-2 shadow-sm"
            >
              <Edit3 className="w-4 h-4" />
              Chỉnh sửa thông tin
            </button>
            <button
              type="button"
              onClick={handleSignOut}
              className="px-4 py-2.5 rounded-xl border border-line text-ink font-semibold text-sm hover:bg-soft transition-colors flex items-center gap-2"
            >
              <LogOut className="w-4 h-4 text-muted" />
              Đăng xuất
            </button>
          </div>
        </div>
      ) : (
        /* Edit Mode Form */
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-line shadow-sm space-y-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1">
              <label htmlFor="display_name" className="block text-xs font-bold text-ink">
                Tên hiển thị <span className="text-error">*</span>
              </label>
              <input
                id="display_name"
                type="text"
                autoComplete="name"
                maxLength={100}
                placeholder="Nhập tên hiển thị"
                aria-invalid={Boolean(errors.display_name)}
                {...register("display_name")}
                className={`w-full min-h-[46px] px-3.5 py-2 text-sm rounded-lg border bg-white text-ink transition-colors ${
                  errors.display_name ? "border-error focus:ring-error" : "border-[#8e9bb0]"
                }`}
              />
              {errors.display_name && (
                <p className="text-xs text-error font-medium">
                  {errors.display_name.message}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <label htmlFor="contact_phone" className="block text-xs font-bold text-ink">
                Số điện thoại liên hệ
              </label>
              <input
                id="contact_phone"
                type="tel"
                autoComplete="tel"
                placeholder="Ví dụ: 0901234567 hoặc +84901234567"
                aria-invalid={Boolean(errors.contact_phone)}
                {...register("contact_phone")}
                className={`w-full min-h-[46px] px-3.5 py-2 text-sm rounded-lg border bg-white text-ink transition-colors ${
                  errors.contact_phone ? "border-error focus:ring-error" : "border-[#8e9bb0]"
                }`}
              />
              {errors.contact_phone && (
                <p className="text-xs text-error font-medium">
                  {errors.contact_phone.message}
                </p>
              )}
              <p className="text-xs text-muted">
                Dùng 8–15 chữ số, có thể bắt đầu bằng dấu +.
              </p>
            </div>

            <div className="space-y-3 bg-[#fbf4e8] p-4 sm:p-5 rounded-2xl border border-[#d5bf87]">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-bold text-ink">Ảnh đại diện</label>
                <span className="text-[11px] text-accent font-semibold flex items-center gap-1">
                  <Crop className="w-3.5 h-3.5" /> Cho phép kéo & phóng to vùng chụp
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4">
                <div className="relative group w-20 h-20 rounded-full bg-sage border-2 border-[#d5bf87] grid place-items-center overflow-hidden shrink-0 shadow-sm">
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
                      accept="image/*"
                      onChange={handleAvatarChange}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="space-y-2 flex-1 text-center sm:text-left">
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <label className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-[#214aa5] text-white hover:bg-[#16387d] transition-colors shadow-sm">
                      <Upload className="w-4 h-4" />
                      Tải ảnh lên & Chọn vùng
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleAvatarChange}
                        className="hidden"
                      />
                    </label>

                    {avatarPreview && (
                      <button
                        type="button"
                        onClick={() => setAvatarPreview(null)}
                        className="px-3 py-2 rounded-xl text-xs font-semibold text-muted hover:text-error border border-line bg-white hover:bg-red-50 transition-colors"
                      >
                        Gỡ ảnh
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-muted leading-relaxed">
                    Hỗ trợ mọi ảnh PNG, JPEG, WebP dung lượng tới 20 MB. Bạn có thể kéo ảnh để chọn góc mặt đẹp nhất và dùng thanh trượt để phóng to/thu nhỏ trước khi lưu.
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-line flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2.5 rounded-xl bg-accent text-white font-bold text-sm hover:bg-accent-hover transition-colors flex items-center gap-2 shadow-sm disabled:opacity-70 disabled:cursor-wait"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Đang lưu…
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    Lưu thay đổi
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleCancel}
                disabled={isSubmitting}
                className="px-4 py-2.5 rounded-xl border border-line text-ink font-semibold text-sm hover:bg-soft transition-colors"
              >
                Hủy
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Discard Changes Modal Dialog */}
      {showDiscardDialog && (
        <div className="fixed inset-0 z-[100] bg-[#1d2943]/60 backdrop-blur-sm grid place-items-center p-4">
          <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-sm w-full shadow-2xl border border-line space-y-4">
            <h2 className="text-xl font-bold text-ink">Bỏ thay đổi chưa lưu?</h2>
            <p className="text-sm text-muted leading-relaxed">
              Các thông tin bạn vừa nhập sẽ bị hủy. Thông tin tài khoản đã lưu trước đó sẽ được giữ lại.
            </p>
            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowDiscardDialog(false)}
                className="w-full sm:w-auto flex-1 px-4 py-2.5 rounded-lg text-sm font-semibold border border-[#8e9bb0] text-ink hover:bg-soft"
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
          </div>
        </div>
      )}

      {/* Avatar Cropper Modal */}
      {rawImageForCrop && (
        <AvatarCropModal
          imageSrc={rawImageForCrop}
          onClose={() => setRawImageForCrop(null)}
          onApply={(croppedUrl) => {
            setAvatarPreview(croppedUrl);
            setRawImageForCrop(null);
          }}
        />
      )}
    </div>
  );
}
