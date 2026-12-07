export interface AccountSessionSnapshot {
  access_token?: string | null;
  user?: {
    id?: string | null;
  } | null;
}

export interface AccountProfileSnapshot {
  id: string;
  email: string;
  display_name: string;
  contact_phone: string;
  avatar_url: string;
  is_parent: boolean;
  is_tutor: boolean;
  is_admin: boolean;
  active_role: "learner" | "tutor";
}

export type SessionCheckResult =
  | { ok: true; accessToken: string }
  | { ok: false; reason: "session_changed" | "expired"; error: string };

export function validateAccountSession(
  session: AccountSessionSnapshot | null | undefined,
  expectedProfileId: string,
  expectedGeneration: number,
  getGeneration: () => number,
): SessionCheckResult {
  if (getGeneration() !== expectedGeneration) {
    return {
      ok: false,
      reason: "session_changed",
      error: "Phiên đăng nhập đã thay đổi.",
    };
  }

  if (!session?.access_token) {
    return {
      ok: false,
      reason: "expired",
      error: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
    };
  }

  if (!session.user?.id || session.user.id !== expectedProfileId) {
    return {
      ok: false,
      reason: "session_changed",
      error: "Phiên đăng nhập đã thay đổi.",
    };
  }

  return { ok: true, accessToken: session.access_token };
}

export interface CleanupAvatarParams {
  uploadedFilePath: string;
  expectedProfileId: string;
  expectedGeneration: number;
  getGeneration: () => number;
  getSession: () => Promise<AccountSessionSnapshot | null>;
  removeAvatar: (filePath: string) => Promise<{ error: unknown | null }>;
  onError?: (message: string, err: unknown) => void;
}

export interface CleanupAvatarResult {
  cleaned: boolean;
  skippedReason?:
    | "session_changed"
    | "expired"
    | "verification_failed"
    | "remove_error";
  error?: unknown;
}

/**
 * Deletes a newly uploaded avatar ONLY after a definitive server rejection (e.g. 400/403/422)
 * where the PATCH could not have committed. Never call this for uncertain outcomes (5xx/network).
 */
export async function cleanupUploadedAvatarSafely(
  params: CleanupAvatarParams,
): Promise<CleanupAvatarResult> {
  let session: AccountSessionSnapshot | null;
  try {
    session = await params.getSession();
  } catch (sessionErr) {
    params.onError?.("Supabase session lookup error during avatar cleanup:", sessionErr);
    return { cleaned: false, skippedReason: "verification_failed", error: sessionErr };
  }

  const sessionCheck = validateAccountSession(
    session,
    params.expectedProfileId,
    params.expectedGeneration,
    params.getGeneration,
  );
  if (!sessionCheck.ok) {
    return { cleaned: false, skippedReason: sessionCheck.reason };
  }

  try {
    const { error } = await params.removeAvatar(params.uploadedFilePath);
    if (error) {
      params.onError?.("Supabase storage cleanup error:", error);
      return { cleaned: false, skippedReason: "remove_error", error };
    }
    return { cleaned: true };
  } catch (cleanupErr) {
    params.onError?.("Supabase storage cleanup error:", cleanupErr);
    return { cleaned: false, skippedReason: "remove_error", error: cleanupErr };
  }
}

interface SyncProfileAfterUncertainOutcomeParams {
  finalAvatarUrl: string;
  expectedProfileId: string;
  expectedGeneration: number;
  getGeneration: () => number;
  getSession: () => Promise<AccountSessionSnapshot | null>;
  apiBaseUrl: string;
  fetchImpl: typeof fetch;
  onError?: (message: string, err: unknown) => void;
}

/**
 * Read-only reconciliation after an uncertain PATCH outcome (5xx or network failure).
 * Syncs client state if the server already saved the new avatar, but NEVER deletes
 * the uploaded object from storage because an in-flight PATCH may still commit later.
 */
async function trySyncProfileAfterUncertainOutcome(
  params: SyncProfileAfterUncertainOutcomeParams,
): Promise<AccountProfileSnapshot | undefined> {
  let session: AccountSessionSnapshot | null;
  try {
    session = await params.getSession();
  } catch {
    return undefined;
  }

  const sessionCheck = validateAccountSession(
    session,
    params.expectedProfileId,
    params.expectedGeneration,
    params.getGeneration,
  );
  if (!sessionCheck.ok) {
    return undefined;
  }

  try {
    const fetchFn = params.fetchImpl;
    const meResponse = await fetchFn(`${params.apiBaseUrl}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${sessionCheck.accessToken}`,
      },
    });
    if (!meResponse.ok) {
      return undefined;
    }

    const latestProfile = (await meResponse.json()) as AccountProfileSnapshot;
    if (
      params.getGeneration() !== params.expectedGeneration ||
      !latestProfile ||
      latestProfile.id !== params.expectedProfileId
    ) {
      return undefined;
    }

    if (latestProfile.avatar_url === params.finalAvatarUrl) {
      return latestProfile;
    }
    return undefined;
  } catch (syncErr) {
    params.onError?.("Profile sync after uncertain PATCH outcome failed:", syncErr);
    return undefined;
  }
}

export interface ExecuteProfileUpdateParams {
  profile: AccountProfileSnapshot;
  data: {
    display_name: string;
    contact_phone: string;
    avatar_url?: string;
  };
  expectedGeneration: number;
  getGeneration: () => number;
  getSession: () => Promise<AccountSessionSnapshot | null>;
  apiBaseUrl: string;
  fetchImpl: typeof fetch;
  uploadAvatar: (
    profileId: string,
    dataUrl: string,
  ) => Promise<
    | { filePath: string; publicUrl: string; error: null }
    | { filePath?: undefined; publicUrl?: undefined; error: unknown }
  >;
  removeAvatar: (filePath: string) => Promise<{ error: unknown | null }>;
  onError?: (message: string, err: unknown) => void;
}

export type ExecuteProfileUpdateResult =
  | { success: true; profile: AccountProfileSnapshot }
  | {
      success: false;
      error: string;
      syncedProfile?: AccountProfileSnapshot;
    };

export async function executeProfileUpdate(
  params: ExecuteProfileUpdateParams,
): Promise<ExecuteProfileUpdateResult> {
  let initialSession: AccountSessionSnapshot | null;
  try {
    initialSession = await params.getSession();
  } catch (err) {
    params.onError?.("Supabase session lookup error:", err);
    return {
      success: false,
      error: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
    };
  }
  const initialCheck = validateAccountSession(
    initialSession,
    params.profile.id,
    params.expectedGeneration,
    params.getGeneration,
  );
  if (!initialCheck.ok) {
    return { success: false, error: initialCheck.error };
  }

  let finalAvatarUrl = params.data.avatar_url ?? params.profile.avatar_url;
  let uploadedFilePath: string | null = null;
  let activeToken = initialCheck.accessToken;

  if (finalAvatarUrl?.startsWith("data:")) {
    const uploadResult = await params.uploadAvatar(params.profile.id, finalAvatarUrl);
    if (uploadResult.error || !uploadResult.filePath || !uploadResult.publicUrl) {
      params.onError?.("Supabase storage upload error:", uploadResult.error);
      return {
        success: false,
        error: "Chưa tải lên được ảnh đại diện. Vui lòng thử lại.",
      };
    }

    uploadedFilePath = uploadResult.filePath;
    finalAvatarUrl = uploadResult.publicUrl;

    // Re-validate session & generation after async upload so account switch A -> B
    // during upload cannot send A's profile payload with B's bearer token.
    let postUploadSession: AccountSessionSnapshot | null;
    try {
      postUploadSession = await params.getSession();
    } catch (err) {
      params.onError?.("Supabase session lookup error after avatar upload:", err);
      return {
        success: false,
        error: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
      };
    }
    const postUploadCheck = validateAccountSession(
      postUploadSession,
      params.profile.id,
      params.expectedGeneration,
      params.getGeneration,
    );
    if (!postUploadCheck.ok) {
      return { success: false, error: postUploadCheck.error };
    }
    activeToken = postUploadCheck.accessToken;
  }

  try {
    const fetchFn = params.fetchImpl;
    const response = await fetchFn(`${params.apiBaseUrl}/api/account/profile`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${activeToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        display_name: params.data.display_name,
        contact_phone: params.data.contact_phone,
        avatar_url: finalAvatarUrl,
      }),
    });

    if (!response.ok) {
      if (response.status === 401) {
        return {
          success: false,
          error: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
        };
      }

      if (response.status === 400 || response.status === 403 || response.status === 422) {
        if (uploadedFilePath) {
          await cleanupUploadedAvatarSafely({
            uploadedFilePath,
            expectedProfileId: params.profile.id,
            expectedGeneration: params.expectedGeneration,
            getGeneration: params.getGeneration,
            getSession: params.getSession,
            removeAvatar: params.removeAvatar,
            onError: params.onError,
          });
        }
        return {
          success: false,
          error:
            response.status === 403
              ? "Bạn không có quyền cập nhật thông tin này."
              : "Dữ liệu hồ sơ không hợp lệ. Vui lòng kiểm tra lại.",
        };
      }

      // Uncertain outcome (e.g. 5xx): keep uploaded avatar intact in case PATCH commits late.
      const syncedProfile = uploadedFilePath
        ? await trySyncProfileAfterUncertainOutcome({
            finalAvatarUrl,
            expectedProfileId: params.profile.id,
            expectedGeneration: params.expectedGeneration,
            getGeneration: params.getGeneration,
            getSession: params.getSession,
            apiBaseUrl: params.apiBaseUrl,
            fetchImpl: params.fetchImpl,
            onError: params.onError,
          })
        : undefined;
      return {
        success: false,
        error: "Chưa lưu được thông tin. Bạn có thể thử lại.",
        syncedProfile,
      };
    }

    const updated = (await response.json()) as AccountProfileSnapshot;
    if (
      params.getGeneration() !== params.expectedGeneration ||
      updated.id !== params.profile.id
    ) {
      return { success: false, error: "Phiên đăng nhập đã thay đổi." };
    }

    return { success: true, profile: updated };
  } catch (err) {
    params.onError?.("Backend update profile error:", err);
    // Uncertain outcome (network drop / timeout): never delete uploaded avatar from client.
    const syncedProfile = uploadedFilePath
      ? await trySyncProfileAfterUncertainOutcome({
          finalAvatarUrl,
          expectedProfileId: params.profile.id,
          expectedGeneration: params.expectedGeneration,
          getGeneration: params.getGeneration,
          getSession: params.getSession,
          apiBaseUrl: params.apiBaseUrl,
          fetchImpl: params.fetchImpl,
          onError: params.onError,
        })
      : undefined;
    return {
      success: false,
      error: "Không kết nối được máy chủ tài khoản. Vui lòng thử lại.",
      syncedProfile,
    };
  }
}

export interface ExecuteRoleSwitchParams {
  profile: AccountProfileSnapshot;
  newMode: "learner" | "tutor";
  expectedGeneration: number;
  getGeneration: () => number;
  getSession: () => Promise<AccountSessionSnapshot | null>;
  apiBaseUrl: string;
  fetchImpl: typeof fetch;
  fallbackUpdateRole?: (
    profileId: string,
    newMode: "learner" | "tutor",
  ) => Promise<{
    profile?: AccountProfileSnapshot;
    error?: { code?: string; message?: string } | null;
  }>;
  onForbiddenRefresh?: () => void;
  onError?: (message: string, err: unknown) => void;
}

export type ExecuteRoleSwitchResult =
  | { success: true; profile: AccountProfileSnapshot }
  | { success: false; error: string; restricted?: boolean };

export async function executeRoleSwitch(
  params: ExecuteRoleSwitchParams,
): Promise<ExecuteRoleSwitchResult> {
  let session: AccountSessionSnapshot | null;
  try {
    session = await params.getSession();
  } catch (err) {
    params.onError?.("Supabase session lookup error:", err);
    return {
      success: false,
      error: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
    };
  }
  const sessionCheck = validateAccountSession(
    session,
    params.profile.id,
    params.expectedGeneration,
    params.getGeneration,
  );
  if (!sessionCheck.ok) {
    return { success: false, error: sessionCheck.error };
  }

  try {
    const fetchFn = params.fetchImpl;
    const response = await fetchFn(`${params.apiBaseUrl}/api/account/role`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${sessionCheck.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ active_role: params.newMode }),
    });

    if (!response.ok) {
      if (response.status === 403) {
        if (params.getGeneration() === params.expectedGeneration) {
          params.onForbiddenRefresh?.();
        }
        if (params.newMode === "tutor") {
          return {
            success: false,
            restricted: true,
            error: "Hồ sơ gia sư cần được duyệt trước khi chuyển chế độ.",
          };
        }
        return {
          success: false,
          error: "Chưa chuyển được chế độ. Chế độ hiện tại vẫn giữ nguyên.",
        };
      }
      if (response.status === 401) {
        return {
          success: false,
          error: "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.",
        };
      }
      return {
        success: false,
        error: "Chưa chuyển được chế độ. Chế độ hiện tại vẫn giữ nguyên.",
      };
    }

    const updated = (await response.json()) as AccountProfileSnapshot;
    if (
      params.getGeneration() !== params.expectedGeneration ||
      updated.id !== params.profile.id
    ) {
      return { success: false, error: "Phiên đăng nhập đã thay đổi." };
    }

    return { success: true, profile: updated };
  } catch (err) {
    params.onError?.("Backend switch mode error:", err);

    // Safe fallback to direct Supabase RLS update ONLY when backend is unreachable
    // (network/CORS failure). DB CHECK constraint & RLS still enforce is_tutor = true.
    if (params.fallbackUpdateRole && params.getGeneration() === params.expectedGeneration) {
      try {
        const fallback = await params.fallbackUpdateRole(params.profile.id, params.newMode);
        if (params.getGeneration() !== params.expectedGeneration) {
          return { success: false, error: "Phiên đăng nhập đã thay đổi." };
        }
        if (!fallback.error && fallback.profile && fallback.profile.id === params.profile.id) {
          return { success: true, profile: fallback.profile };
        }
        const errCode = fallback.error?.code || "";
        const errMsg = (fallback.error?.message || "").toLowerCase();
        if (
          errCode === "23514" ||
          errCode === "42501" ||
          errMsg.includes("profiles_authorized_role") ||
          errMsg.includes("row-level security")
        ) {
          params.onForbiddenRefresh?.();
          return {
            success: false,
            restricted: true,
            error: "Hồ sơ gia sư cần được duyệt trước khi chuyển chế độ.",
          };
        }
      } catch (fallbackErr) {
        params.onError?.("Supabase fallback switch mode error:", fallbackErr);
      }
    }

    return {
      success: false,
      error: "Chưa chuyển được chế độ. Chế độ hiện tại vẫn giữ nguyên.",
    };
  }
}
