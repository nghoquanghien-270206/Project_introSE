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
  finalAvatarUrl: string;
  expectedProfileId: string;
  expectedGeneration: number;
  getGeneration: () => number;
  getSession: () => Promise<AccountSessionSnapshot | null>;
  verifyUnreferenced: boolean;
  apiBaseUrl: string;
  fetchImpl: typeof fetch;
  removeAvatar: (filePath: string) => Promise<{ error: unknown | null }>;
  onError?: (message: string, err: unknown) => void;
}

export interface CleanupAvatarResult {
  cleaned: boolean;
  skippedReason?:
    | "session_changed"
    | "expired"
    | "verification_failed"
    | "still_referenced"
    | "remove_error";
  serverProfile?: AccountProfileSnapshot;
  error?: unknown;
}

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

  if (params.verifyUnreferenced) {
    try {
      const meResponse = await params.fetchImpl(`${params.apiBaseUrl}/api/auth/me`, {
        headers: {
          Authorization: `Bearer ${sessionCheck.accessToken}`,
        },
      });
      if (!meResponse.ok) {
        params.onError?.(
          "Skipping avatar cleanup because profile verification returned non-OK status:",
          meResponse.status,
        );
        return { cleaned: false, skippedReason: "verification_failed" };
      }

      const latestProfile = (await meResponse.json()) as AccountProfileSnapshot;
      if (!latestProfile || latestProfile.id !== params.expectedProfileId) {
        return { cleaned: false, skippedReason: "session_changed" };
      }

      if (latestProfile.avatar_url === params.finalAvatarUrl) {
        return {
          cleaned: false,
          skippedReason: "still_referenced",
          serverProfile: latestProfile,
        };
      }
    } catch (verifyErr) {
      params.onError?.(
        "Skipping avatar cleanup because current profile could not be verified:",
        verifyErr,
      );
      return { cleaned: false, skippedReason: "verification_failed", error: verifyErr };
    }

    if (params.getGeneration() !== params.expectedGeneration) {
      return { cleaned: false, skippedReason: "session_changed" };
    }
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
    const response = await params.fetchImpl(`${params.apiBaseUrl}/api/account/profile`, {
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

      if (response.status === 400 || response.status === 422) {
        if (uploadedFilePath) {
          await cleanupUploadedAvatarSafely({
            uploadedFilePath,
            finalAvatarUrl,
            expectedProfileId: params.profile.id,
            expectedGeneration: params.expectedGeneration,
            getGeneration: params.getGeneration,
            getSession: params.getSession,
            verifyUnreferenced: false,
            apiBaseUrl: params.apiBaseUrl,
            fetchImpl: params.fetchImpl,
            removeAvatar: params.removeAvatar,
            onError: params.onError,
          });
        }
        return {
          success: false,
          error: "Dữ liệu hồ sơ không hợp lệ. Vui lòng kiểm tra lại.",
        };
      }

      let syncedProfile: AccountProfileSnapshot | undefined;
      if (uploadedFilePath) {
        const cleanupResult = await cleanupUploadedAvatarSafely({
          uploadedFilePath,
          finalAvatarUrl,
          expectedProfileId: params.profile.id,
          expectedGeneration: params.expectedGeneration,
          getGeneration: params.getGeneration,
          getSession: params.getSession,
          verifyUnreferenced: true,
          apiBaseUrl: params.apiBaseUrl,
          fetchImpl: params.fetchImpl,
          removeAvatar: params.removeAvatar,
          onError: params.onError,
        });
        if (cleanupResult.skippedReason === "still_referenced") {
          syncedProfile = cleanupResult.serverProfile;
        }
      }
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
    let syncedProfile: AccountProfileSnapshot | undefined;
    if (uploadedFilePath) {
      const cleanupResult = await cleanupUploadedAvatarSafely({
        uploadedFilePath,
        finalAvatarUrl,
        expectedProfileId: params.profile.id,
        expectedGeneration: params.expectedGeneration,
        getGeneration: params.getGeneration,
        getSession: params.getSession,
        verifyUnreferenced: true,
        apiBaseUrl: params.apiBaseUrl,
        fetchImpl: params.fetchImpl,
        removeAvatar: params.removeAvatar,
        onError: params.onError,
      });
      if (cleanupResult.skippedReason === "still_referenced") {
        syncedProfile = cleanupResult.serverProfile;
      }
    }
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
    const response = await params.fetchImpl(`${params.apiBaseUrl}/api/account/role`, {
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
        return {
          success: false,
          restricted: true,
          error: "Hồ sơ gia sư cần được duyệt trước khi chuyển chế độ.",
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
    return {
      success: false,
      error: "Chưa chuyển được chế độ. Chế độ hiện tại vẫn giữ nguyên.",
    };
  }
}
