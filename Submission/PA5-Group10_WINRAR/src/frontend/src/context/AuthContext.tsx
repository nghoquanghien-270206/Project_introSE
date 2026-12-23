"use client";

import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { bumpApiSessionGeneration } from "@/lib/apiClient";
import {
  isExistingAccountError,
  isRetryableAuthError,
  isUnverifiedEmailError,
  mapAuthError,
} from "@/lib/authErrors";
import { safeReturnPath } from "@/lib/authReturn";
import { executeProfileUpdate, executeRoleSwitch } from "@/lib/accountMutation";
import { clearPublicClassCache, reconcilePublicClassCacheViewer } from "@/lib/tuition/publicClassCache";
import { clearPrivateListCache } from "@/lib/tuition/privateListCache";
import { clearAssistantSession } from "@/lib/ai/session";

export interface UserProfile {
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

interface AuthContextType {
  user: any | null;
  profile: UserProfile | null;
  mode: "learner" | "tutor";
  isTutor: boolean;
  isAdmin: boolean;
  isLoading: boolean;
  pendingEmail: string;
  setPendingEmail: (email: string) => void;
  signUp: (email: string, password: string) => Promise<{ success: boolean; error?: string; existingAccount?: boolean }>;
  resendOtp: (email: string) => Promise<{ success: boolean; error?: string }>;
  verifyOtp: (email: string, code: string) => Promise<{ success: boolean; error?: string }>;
  signIn: (email: string, password: string) => Promise<{ success: boolean; error?: string; unverified?: boolean; isAdmin?: boolean }>;
  signInWithGoogle: (next?: string) => Promise<boolean>;
  requestPasswordReset: (email: string) => Promise<{ success: boolean; error?: string; retryable?: boolean }>;
  updatePassword: (password: string) => Promise<{ success: boolean; error?: string }>;
  updateProfile: (data: { display_name: string; contact_phone: string; avatar_url?: string }) => Promise<{ success: boolean; error?: string }>;
  switchMode: (newMode: "learner" | "tutor") => Promise<{ success: boolean; error?: string; restricted?: boolean }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Helper to convert Base64 Data URL to Blob
function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(",");
  const mimeMatch = parts[0].match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : "image/jpeg";
  const bstr = atob(parts[1]);
  let n = bstr.length;
  const u8arr = new Uint8Array(n);
  while (n--) {
    u8arr[n] = bstr.charCodeAt(n);
  }
  return new Blob([u8arr], { type: mime });
}

// Helper to synchronize authentication cookies for Next.js SSR middleware
export const syncCookies = (p: UserProfile | null) => {
  if (typeof window === "undefined") return;
  if (p && !isSupabaseConfigured) {
    document.cookie = "tb_auth_user=true; path=/; max-age=604800; SameSite=Lax";
    document.cookie = `tb_is_admin=${p.is_admin ? "true" : "false"}; path=/; max-age=604800; SameSite=Lax`;
    document.cookie = `tb_simulated_user=${encodeURIComponent(JSON.stringify(p))}; path=/; max-age=604800; SameSite=Lax`;
  } else {
    document.cookie = "tb_auth_user=; path=/; max-age=0; SameSite=Lax";
    document.cookie = "tb_is_admin=; path=/; max-age=0; SameSite=Lax";
    document.cookie = "tb_simulated_user=; path=/; max-age=0; SameSite=Lax";
  }
};

// Initial default state for demo / unauthenticated sessions
const DEFAULT_DEMO_PROFILE: UserProfile = {
  id: "11111111-1234-4123-8123-111111111111",
  email: "learner@example.test",
  display_name: "Nguyễn Văn A",
  contact_phone: "0901234567",
  avatar_url: "",
  is_parent: true,
  is_tutor: false,
  is_admin: false,
  active_role: "learner",
};

function getApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000").replace(/\/+$/, "");
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [pendingEmail, setPendingEmailState] = useState<string>(() =>
    isSupabaseConfigured ? "" : "learner@example.test",
  );
  const setPendingEmail = useCallback((email: string) => {
    const clean = email.trim();
    setPendingEmailState(clean);
    if (typeof window !== "undefined") {
      try {
        if (clean) {
          sessionStorage.setItem("tb_pending_email", clean);
        } else {
          sessionStorage.removeItem("tb_pending_email");
        }
      } catch {
        // Ignore storage quota / private-mode restrictions
      }
    }
  }, []);
  const sessionGeneration = useRef(0);
  const accountId = useRef<string | null>(null);
  const inFlightProfileRef = useRef<{
    key: string;
    promise: Promise<UserProfile | undefined>;
  } | null>(null);
  const profileFetchSeqRef = useRef(0);

  const mode = profile?.active_role || "learner";
  const isTutor = Boolean(profile?.is_tutor);
  const isAdmin = Boolean(profile?.is_admin);

  const fetchProfile = useCallback(async (sessionUser: any, token: string): Promise<UserProfile | undefined> => {
    const prevAccountId = accountId.current;
    if (prevAccountId !== sessionUser.id) {
      sessionGeneration.current++;
      bumpApiSessionGeneration();
      accountId.current = sessionUser.id;
      inFlightProfileRef.current = null;
      profileFetchSeqRef.current++;
      if (prevAccountId !== null) {
        clearPublicClassCache();
        clearPrivateListCache();
        clearAssistantSession();
      } else {
        reconcilePublicClassCacheViewer(sessionUser.id);
      }
    }

    const generation = sessionGeneration.current;
    const requestKey = `${generation}:${sessionUser.id}:${token || ""}`;
    if (inFlightProfileRef.current && inFlightProfileRef.current.key === requestKey) {
      return inFlightProfileRef.current.promise;
    }

    const fetchSeq = ++profileFetchSeqRef.current;
    const promise = (async (): Promise<UserProfile | undefined> => {
      try {
        const response = await fetch(`${getApiBaseUrl()}/api/auth/me`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        if (response.ok) {
          const data = await response.json();
          if (typeof window !== "undefined") {
            const localAvatar = localStorage.getItem(`tb_avatar_${data.id}`);
            if (localAvatar) {
              data.avatar_url = localAvatar;
            }
          }
          if (generation !== sessionGeneration.current || fetchSeq !== profileFetchSeqRef.current) {
            return undefined;
          }
          setProfile(data);
          syncCookies(data);
          return data;
        }
      } catch {
        // Backend not running; fallback to Supabase table or local state
      }

      if (isSupabaseConfigured) {
        const { data } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", sessionUser.id)
          .single();

        if (data) {
          let finalAvatar = data.avatar_url || sessionUser.user_metadata?.avatar_url || sessionUser.user_metadata?.picture || "";
          if (typeof window !== "undefined") {
            const localAvatar = localStorage.getItem(`tb_avatar_${sessionUser.id}`);
            if (localAvatar) {
              finalAvatar = localAvatar;
            }
          }
          const loadedProfile: UserProfile = {
            id: sessionUser.id,
            email: sessionUser.email || "",
            display_name: data.display_name || sessionUser.user_metadata?.full_name || sessionUser.user_metadata?.name || "Học viên",
            contact_phone: data.contact_phone || "",
            avatar_url: finalAvatar,
            is_parent: data.is_parent ?? true,
            is_tutor: data.is_tutor ?? false,
            is_admin: data.is_admin ?? false,
            active_role: data.active_role || "learner",
          };
          if (generation !== sessionGeneration.current || fetchSeq !== profileFetchSeqRef.current) {
            return undefined;
          }
          setProfile(loadedProfile);
          syncCookies(loadedProfile);
          return loadedProfile;
        }
      }

      if (generation !== sessionGeneration.current || fetchSeq !== profileFetchSeqRef.current) {
        return undefined;
      }
      if (isSupabaseConfigured) {
        setProfile(null);
        return undefined;
      }
      // Default active profile only for the isolated local demo.
      const defaultProfile: UserProfile = {
        id: sessionUser.id,
        email: sessionUser.email || "",
        display_name: sessionUser.user_metadata?.display_name || "Học viên",
        contact_phone: "",
        avatar_url: "",
        is_parent: true,
        is_tutor: false,
        is_admin: false,
        active_role: "learner",
      };
      setProfile(defaultProfile);
      syncCookies(defaultProfile);
      return defaultProfile;
    })().finally(() => {
      if (inFlightProfileRef.current?.promise === promise) {
        inFlightProfileRef.current = null;
      }
    });

    inFlightProfileRef.current = { key: requestKey, promise };
    return promise;
  }, []);

  useEffect(() => {
    // Check local storage and cookies for persisted simulation or initial session
    let initialProfile: UserProfile | null = null;
    if (typeof window !== "undefined" && !isSupabaseConfigured) {
      const savedSimulation = localStorage.getItem("tb_simulated_user");
      if (savedSimulation) {
        try {
          initialProfile = JSON.parse(savedSimulation);
        } catch {
          // ignore
        }
      }
      if (!initialProfile) {
        const match = document.cookie.match(/tb_simulated_user=([^;]+)/);
        if (match && match[1]) {
          try {
            initialProfile = JSON.parse(decodeURIComponent(match[1]));
          } catch {
            // ignore
          }
        }
      }
    }

    if (initialProfile) {
      if (typeof window !== "undefined") {
        const localAvatar = localStorage.getItem(`tb_avatar_${initialProfile.id}`);
        if (localAvatar) {
          initialProfile.avatar_url = localAvatar;
        }
      }
      accountId.current = initialProfile.id;
      reconcilePublicClassCacheViewer(initialProfile.id);
      setUser({ id: initialProfile.id, email: initialProfile.email });
      setProfile(initialProfile);
      syncCookies(initialProfile);
      setIsLoading(false);
      return;
    }

    if (!isSupabaseConfigured) {
      reconcilePublicClassCacheViewer("guest");
      setIsLoading(false);
      return;
    }

    let live = true;
    const genAtBoot = sessionGeneration.current;
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (!live) return;
      if (session?.user) {
        setUser(session.user);
        await fetchProfile(session.user, session.access_token);
      } else if (sessionGeneration.current === genAtBoot) {
        reconcilePublicClassCacheViewer("guest");
        syncCookies(null);
      }
      if (live && (!inFlightProfileRef.current || sessionGeneration.current === genAtBoot)) {
        setIsLoading(false);
      }
    }).catch(() => { if (live) { setProfile(null); setUser(null); setIsLoading(false); } });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (!live) return;
      if (session?.user) {
        setUser(session.user);
        await fetchProfile(session.user, session.access_token);
      } else {
        const hadAccount = accountId.current !== null;
        sessionGeneration.current++; bumpApiSessionGeneration();
        accountId.current = null;
        inFlightProfileRef.current = null;
        profileFetchSeqRef.current++;
        if (event === "SIGNED_OUT" || hadAccount) {
          clearPublicClassCache();
          clearPrivateListCache();
          clearAssistantSession();
        } else {
          reconcilePublicClassCacheViewer("guest");
        }
        setUser(null);
        setProfile(null);
        syncCookies(null);
      }
      if (live && !inFlightProfileRef.current) setIsLoading(false);
    });

    return () => {
      live = false;
      subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const refreshProfile = async () => {
    if (isSupabaseConfigured) {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        await fetchProfile(session.user, session.access_token);
      }
    }
  };

  const signUp = async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      // Simulated flow matching prototype
      if (email.toLowerCase() === "existing@example.test") {
        return {
          success: false,
          existingAccount: true,
          error: "Tài khoản với email này đã tồn tại.",
        };
      }
      setPendingEmail(email);
      return { success: true };
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password,
    });

    if (error) {
      return {
        success: false,
        existingAccount: isExistingAccountError(error),
        error: mapAuthError(error, "sign_up"),
      };
    }

    // Supabase returns HTTP 200 with empty identities array for already-confirmed accounts when email confirmation is enabled
    if (Array.isArray(data?.user?.identities) && data.user.identities.length === 0) {
      return {
        success: false,
        existingAccount: true,
        error: "Email này đã được đăng ký. Hãy đăng nhập hoặc đặt lại mật khẩu.",
      };
    }

    setPendingEmail(email);
    return { success: true };
  };

  const resendOtp = async (email: string) => {
    if (!isSupabaseConfigured) {
      return { success: true };
    }

    const { error } = await supabase.auth.resend({
      type: "signup",
      email,
    });

    if (error) {
      return { success: false, error: mapAuthError(error, "resend_otp") };
    }
    return { success: true };
  };

  const verifyOtp = async (email: string, code: string) => {
    if (!isSupabaseConfigured) {
      // Prototype demo OTP validation: code '426815' or any 6 digits for testing
      if (code !== "426815" && code !== "123456") {
        return { success: false, error: "Mã chưa đúng. Kiểm tra email và thử lại." };
      }
      const newProfile: UserProfile = {
        ...DEFAULT_DEMO_PROFILE,
        email,
        display_name: email.split("@")[0],
      };
      sessionGeneration.current++; bumpApiSessionGeneration();
      accountId.current = newProfile.id;
      inFlightProfileRef.current = null;
      profileFetchSeqRef.current++;
      clearPublicClassCache();
      clearPrivateListCache();
      clearAssistantSession();
      setUser({ id: newProfile.id, email });
      setProfile(newProfile);
      syncCookies(newProfile);
      localStorage.setItem("tb_simulated_user", JSON.stringify(newProfile));
      return { success: true };
    }

    const { data, error } = await supabase.auth.verifyOtp({
      email,
      token: code,
      type: "signup",
    });

    if (error) {
      return { success: false, error: mapAuthError(error, "verify_otp") };
    }

    if (data.session) {
      clearPublicClassCache();
      clearPrivateListCache();
      clearAssistantSession();
      setUser(data.session.user);
      await fetchProfile(data.session.user, data.session.access_token);
    }
    return { success: true };
  };

  const signIn = async (email: string, password: string) => {
    if (!isSupabaseConfigured) {
      // Simulated sign-in for prototype verification
      if (email.toLowerCase() === "unverified@example.test") {
        setPendingEmail(email);
        return { success: false, unverified: true, error: "Email chưa được xác minh." };
      }
      if (email.toLowerCase() === "learner@example.test" && password === "TutorBridge2026") {
        const newProfile: UserProfile = { ...DEFAULT_DEMO_PROFILE, email };
        sessionGeneration.current++; bumpApiSessionGeneration();
        accountId.current = newProfile.id;
        inFlightProfileRef.current = null;
        profileFetchSeqRef.current++;
        clearPublicClassCache();
        clearPrivateListCache();
        clearAssistantSession();
        setUser({ id: newProfile.id, email });
        setProfile(newProfile);
        syncCookies(newProfile);
        localStorage.setItem("tb_simulated_user", JSON.stringify(newProfile));
        return { success: true };
      }
      if (email.toLowerCase() === "tutor@example.test" && password === "TutorBridge2026") {
        const newProfile: UserProfile = {
          ...DEFAULT_DEMO_PROFILE,
          id: "22222222-1234-4123-8123-222222222222",
          email,
          display_name: "Gia sư Trần Thị B",
          is_tutor: true,
          active_role: "tutor",
        };
        sessionGeneration.current++; bumpApiSessionGeneration();
        accountId.current = newProfile.id;
        inFlightProfileRef.current = null;
        profileFetchSeqRef.current++;
        clearPublicClassCache();
        clearPrivateListCache();
        clearAssistantSession();
        setUser({ id: newProfile.id, email });
        setProfile(newProfile);
        syncCookies(newProfile);
        localStorage.setItem("tb_simulated_user", JSON.stringify(newProfile));
        return { success: true };
      }
      return { success: false, error: "Email hoặc mật khẩu chưa đúng. Vui lòng thử lại." };
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      if (isUnverifiedEmailError(error)) {
        setPendingEmail(email);
        return { success: false, unverified: true, error: mapAuthError(error, "sign_in") };
      }
      return { success: false, error: mapAuthError(error, "sign_in") };
    }

    if (data.session) {
      clearPublicClassCache();
      clearPrivateListCache();
      clearAssistantSession();
      setUser(data.session.user);
      const loaded = await fetchProfile(data.session.user, data.session.access_token);
      return { success:true, isAdmin:loaded?.is_admin === true };
    }
    return { success: true };
  };

  const signInWithGoogle = async (next = "/") => {
    if (isSupabaseConfigured) {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(safeReturnPath(next))}`,
        },
      });
      if (error) throw error;
      return false;
    }

    // Seamless Mock for Demo/Presentation when Google Cloud credentials are not yet linked
    const googleProfile: UserProfile = {
      ...DEFAULT_DEMO_PROFILE,
      id: "33333333-1234-4123-8123-333333333333",
      email: "quanghien.google@gmail.com",
      display_name: "Quang Hiển (Google)",
      avatar_url: "",
      is_parent: true,
      is_tutor: false,
      is_admin: false,
      active_role: "learner",
    };
    sessionGeneration.current++; bumpApiSessionGeneration();
    accountId.current = googleProfile.id;
    inFlightProfileRef.current = null;
    profileFetchSeqRef.current++;
    clearPublicClassCache();
    clearPrivateListCache();
    clearAssistantSession();
    setUser({ id: googleProfile.id, email: googleProfile.email });
    setProfile(googleProfile);
    syncCookies(googleProfile);
    localStorage.setItem("tb_simulated_user", JSON.stringify(googleProfile));
    return true;
  };

  const requestPasswordReset = async (email: string) => {
    if (!isSupabaseConfigured) {
      return { success: true };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?type=recovery`,
    });
    if (error) {
      return {
        success: false,
        retryable: isRetryableAuthError(error),
        error: mapAuthError(error, "request_password_reset"),
      };
    }
    return { success: true };
  };

  const updatePassword = async (password: string) => {
    if (!isSupabaseConfigured) {
      return { success: true };
    }
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      return { success: false, error: mapAuthError(error, "update_password") };
    }
    return { success: true };
  };

  const updateProfile = async (data: { display_name: string; contact_phone: string; avatar_url?: string }) => {
    if (!profile) return { success: false, error: "Chưa đăng nhập." };
    const generation = sessionGeneration.current;

    const finalAvatarUrl = data.avatar_url ?? profile.avatar_url;

    let updated: UserProfile = {
      ...profile,
      display_name: data.display_name,
      contact_phone: data.contact_phone,
      avatar_url: finalAvatarUrl,
    };

    if (isSupabaseConfigured) {
      const result = await executeProfileUpdate({
        profile,
        data,
        expectedGeneration: generation,
        getGeneration: () => sessionGeneration.current,
        getSession: async () => {
          const { data: { session } } = await supabase.auth.getSession();
          return session;
        },
        apiBaseUrl: getApiBaseUrl(),
        fetchImpl: (...args) => fetch(...args),
        uploadAvatar: async (profileId, dataUrl) => {
          try {
            const blob = dataUrlToBlob(dataUrl);
            const filePath = `${profileId}/avatar_${Date.now()}.jpg`;
            const { error: uploadError } = await supabase.storage
              .from("avatars")
              .upload(filePath, blob, {
                contentType: "image/jpeg",
                upsert: true,
              });

            if (uploadError) {
              return { error: uploadError };
            }

            const { data: publicUrlData } = supabase.storage
              .from("avatars")
              .getPublicUrl(filePath);

            return {
              filePath,
              publicUrl: publicUrlData.publicUrl,
              error: null,
            };
          } catch (err) {
            return { error: err };
          }
        },
        removeAvatar: async (filePath) => {
          const { error } = await supabase.storage.from("avatars").remove([filePath]);
          return { error };
        },
        onError: () => {
          // Handled via structured return state without triggering Next.js dev error overlay
        },
      });

      if (!result.success) {
        if (
          result.syncedProfile &&
          generation === sessionGeneration.current &&
          result.syncedProfile.id === profile.id
        ) {
          if (typeof window !== "undefined") {
            try { localStorage.removeItem(`tb_avatar_${profile.id}`); } catch {}
          }
          setProfile(result.syncedProfile);
          syncCookies(result.syncedProfile);
        }
        return { success: false, error: result.error };
      }

      updated = result.profile;
    }

    if (generation !== sessionGeneration.current) {
      return { success: false, error: "Phiên đăng nhập đã thay đổi." };
    }
    inFlightProfileRef.current = null;
    profileFetchSeqRef.current++;
    if (typeof window !== "undefined") {
      try { localStorage.removeItem(`tb_avatar_${profile.id}`); } catch {}
    }
    setProfile(updated);
    syncCookies(updated);
    if (typeof window !== "undefined") {
      if (!isSupabaseConfigured) localStorage.setItem("tb_simulated_user", JSON.stringify(updated));
    }
    return { success: true };
  };

  const switchMode = async (newMode: "learner" | "tutor") => {
    if (!profile) return { success: false, error: "Chưa đăng nhập." };
    const generation = sessionGeneration.current;

    if (!isSupabaseConfigured && newMode === "tutor" && !profile.is_tutor) {
      return { success: false, restricted: true, error: "Hồ sơ gia sư cần được duyệt trước khi chuyển chế độ." };
    }

    let updated: UserProfile = { ...profile, active_role: newMode };

    if (isSupabaseConfigured) {
      const result = await executeRoleSwitch({
        profile,
        newMode,
        expectedGeneration: generation,
        getGeneration: () => sessionGeneration.current,
        getSession: async () => {
          const { data: { session } } = await supabase.auth.getSession();
          return session;
        },
        apiBaseUrl: getApiBaseUrl(),
        fetchImpl: (...args) => fetch(...args),
        fallbackUpdateRole: async (profileId, targetMode) => {
          const { data, error } = await supabase
            .from("profiles")
            .update({ active_role: targetMode })
            .eq("id", profileId)
            .select("id,display_name,contact_phone,avatar_url,is_parent,is_tutor,is_admin,active_role")
            .single();
          if (error || !data) {
            return { error: error || { message: "Update failed" } };
          }
          return {
            profile: {
              id: data.id,
              email: profile.email,
              display_name: data.display_name || profile.display_name,
              contact_phone: data.contact_phone || "",
              avatar_url: data.avatar_url || "",
              is_parent: data.is_parent ?? true,
              is_tutor: data.is_tutor ?? false,
              is_admin: data.is_admin ?? false,
              active_role: data.active_role || targetMode,
            },
            error: null,
          };
        },
        onForbiddenRefresh: () => {
          void refreshProfile();
        },
        onError: () => {
          // Handled via structured return state without triggering Next.js dev error overlay
        },
      });

      if (!result.success) {
        return {
          success: false,
          restricted: result.restricted,
          error: result.error,
        };
      }

      updated = result.profile;
    }

    if (generation !== sessionGeneration.current) {
      return { success: false, error: "Phiên đăng nhập đã thay đổi." };
    }
    inFlightProfileRef.current = null;
    profileFetchSeqRef.current++;
    setProfile(updated);
    syncCookies(updated);
    if (typeof window !== "undefined") {
      if (!isSupabaseConfigured) localStorage.setItem("tb_simulated_user", JSON.stringify(updated));
    }
    return { success: true };
  };

  const signOut = async () => {
    try {
      if (isSupabaseConfigured) {
        let shouldFallbackLocal = false;
        try {
          const { error } = await supabase.auth.signOut({ scope: "global" });
          if (error) {
            shouldFallbackLocal = true;
          }
        } catch {
          shouldFallbackLocal = true;
        }

        if (shouldFallbackLocal) {
          try {
            await supabase.auth.signOut({ scope: "local" });
          } catch {
            // Local session cleanup proceeds in finally block
          }
        }
      }
    } finally {
      sessionGeneration.current++; bumpApiSessionGeneration();
      accountId.current = null;
      inFlightProfileRef.current = null;
      profileFetchSeqRef.current++;
      clearPublicClassCache();
      clearPrivateListCache();
      clearAssistantSession();
      setUser(null);
      setProfile(null);
      if (typeof window !== "undefined") {
        for (const storage of [localStorage, sessionStorage]) {
          for (const key of Object.keys(storage)) {
            if (key.startsWith("tb_") || key.startsWith("sb-")) {
              storage.removeItem(key);
            }
          }
        }
        syncCookies(null);
        for (const cookie of document.cookie.split(";")) {
          const cookieName = cookie.split("=")[0]?.trim();
          if (cookieName && cookieName.startsWith("sb-")) {
            document.cookie = `${cookieName}=; path=/; max-age=0; SameSite=Lax`;
          }
        }
      }
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        mode,
        isTutor,
        isAdmin,
        isLoading,
        pendingEmail,
        setPendingEmail,
        signUp,
        resendOtp,
        verifyOtp,
        signIn,
        signInWithGoogle,
        requestPasswordReset,
        updatePassword,
        updateProfile,
        switchMode,
        signOut,
        refreshProfile,
      }}
    >
      <React.Fragment key={user?.id || "guest"}>{children}</React.Fragment>
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
