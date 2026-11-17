"use client";

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";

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
  signUp: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  resendOtp: (email: string) => Promise<{ success: boolean; error?: string }>;
  verifyOtp: (email: string, code: string) => Promise<{ success: boolean; error?: string }>;
  signIn: (email: string, password: string) => Promise<{ success: boolean; error?: string; unverified?: boolean }>;
  signInWithGoogle: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<{ success: boolean; error?: string }>;
  updatePassword: (password: string) => Promise<{ success: boolean; error?: string }>;
  updateProfile: (data: { display_name: string; contact_phone: string; avatar_url?: string }) => Promise<{ success: boolean; error?: string }>;
  switchMode: (newMode: "learner" | "tutor") => Promise<{ success: boolean; error?: string; restricted?: boolean }>;
  approveTutorForDemo: () => Promise<{ success: boolean; error?: string }>;
  setAdminForDemo: (enable?: boolean) => Promise<{ success: boolean }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Helper to synchronize authentication cookies for Next.js SSR middleware
export const syncCookies = (p: UserProfile | null) => {
  if (typeof window === "undefined") return;
  if (p) {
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

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [pendingEmail, setPendingEmail] = useState<string>("learner@example.test");

  const mode = profile?.active_role || "learner";
  const isTutor = Boolean(profile?.is_tutor);
  const isAdmin = Boolean(profile?.is_admin);

  const fetchProfile = useCallback(async (sessionUser: any, token: string) => {
    try {
      const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000";
      const response = await fetch(`${apiBase}/api/auth/me`, {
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
        setProfile(data);
        syncCookies(data);
        return;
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
        setProfile(loadedProfile);
        syncCookies(loadedProfile);
        return;
      }
    }

    // Default active profile for session
    const defaultProfile: UserProfile = {
      id: sessionUser.id,
      email: sessionUser.email || "learner@example.test",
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
  }, []);

  useEffect(() => {
    // Check local storage and cookies for persisted simulation or initial session
    let initialProfile: UserProfile | null = null;
    if (typeof window !== "undefined") {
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
      setUser({ id: initialProfile.id, email: initialProfile.email });
      setProfile(initialProfile);
      syncCookies(initialProfile);
      setIsLoading(false);
      return;
    }

    if (!isSupabaseConfigured) {
      setIsLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUser(session.user);
        fetchProfile(session.user, session.access_token);
      } else {
        syncCookies(null);
      }
      setIsLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user) {
        setUser(session.user);
        await fetchProfile(session.user, session.access_token);
      } else {
        setUser(null);
        setProfile(null);
        syncCookies(null);
      }
      setIsLoading(false);
    });

    return () => {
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
    setPendingEmail(email);
    if (!isSupabaseConfigured) {
      // Simulated flow matching prototype
      if (email.toLowerCase() === "existing@example.test") {
        return { success: false, error: "Tài khoản với email này đã tồn tại." };
      }
      return { success: true };
    }

    const { error } = await supabase.auth.signUp({
      email,
      password,
    });

    if (error) {
      return { success: false, error: error.message };
    }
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
      return { success: false, error: error.message };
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
      return { success: false, error: error.message };
    }

    if (data.session) {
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
      if (error.message.toLowerCase().includes("email not confirmed")) {
        setPendingEmail(email);
        return { success: false, unverified: true, error: "Email chưa được xác minh." };
      }
      return { success: false, error: "Email hoặc mật khẩu chưa đúng. Vui lòng thử lại." };
    }

    if (data.session) {
      setUser(data.session.user);
      await fetchProfile(data.session.user, data.session.access_token);
    }
    return { success: true };
  };

  const signInWithGoogle = async () => {
    const isGoogleOAuthReady = process.env.NEXT_PUBLIC_ENABLE_GOOGLE_OAUTH === "true";

    if (isSupabaseConfigured && isGoogleOAuthReady) {
      await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/`,
        },
      });
      return;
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
    setUser({ id: googleProfile.id, email: googleProfile.email });
    setProfile(googleProfile);
    syncCookies(googleProfile);
    localStorage.setItem("tb_simulated_user", JSON.stringify(googleProfile));
  };

  const requestPasswordReset = async (email: string) => {
    if (!isSupabaseConfigured) {
      return { success: true };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      return { success: false, error: error.message };
    }
    return { success: true };
  };

  const updatePassword = async (password: string) => {
    if (!isSupabaseConfigured) {
      return { success: true };
    }
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      return { success: false, error: error.message };
    }
    return { success: true };
  };

  const updateProfile = async (data: { display_name: string; contact_phone: string; avatar_url?: string }) => {
    if (!profile) return { success: false, error: "Chưa đăng nhập." };

    const avatarToPersist = data.avatar_url ?? profile.avatar_url;
    let dbAvatarUrl = avatarToPersist || "";

    if (typeof window !== "undefined") {
      if (avatarToPersist && avatarToPersist.startsWith("data:")) {
        try {
          localStorage.setItem(`tb_avatar_${profile.id}`, avatarToPersist);
        } catch {
          // localStorage quota handling
        }
        // Constraint: char_length(avatar_url) <= 2048
        if (dbAvatarUrl.length > 2048) {
          dbAvatarUrl = "";
        }
      } else if (!avatarToPersist) {
        localStorage.removeItem(`tb_avatar_${profile.id}`);
        dbAvatarUrl = "";
      }
    }

    const updated: UserProfile = {
      ...profile,
      display_name: data.display_name,
      contact_phone: data.contact_phone,
      avatar_url: avatarToPersist,
    };

    if (isSupabaseConfigured) {
      const { error } = await supabase
        .from("profiles")
        .update({
          display_name: data.display_name,
          contact_phone: data.contact_phone,
          avatar_url: dbAvatarUrl,
        })
        .eq("id", profile.id);

      if (error) {
        console.error("Supabase update profile error:", error);
        return { success: false, error: error.message || "Chưa lưu được thông tin. Bạn có thể thử lại." };
      }
    }

    setProfile(updated);
    syncCookies(updated);
    if (typeof window !== "undefined") {
      localStorage.setItem("tb_simulated_user", JSON.stringify(updated));
    }
    return { success: true };
  };

  const switchMode = async (newMode: "learner" | "tutor") => {
    if (!profile) return { success: false, error: "Chưa đăng nhập." };

    if (newMode === "tutor" && !profile.is_tutor) {
      return { success: false, restricted: true, error: "Hồ sơ gia sư cần được duyệt trước khi chuyển chế độ." };
    }

    const updated = { ...profile, active_role: newMode };

    if (isSupabaseConfigured) {
      const { error } = await supabase
        .from("profiles")
        .update({ active_role: newMode })
        .eq("id", profile.id);

      if (error) {
        return { success: false, error: "Chưa chuyển được chế độ. Chế độ hiện tại vẫn giữ nguyên." };
      }
    }

    setProfile(updated);
    syncCookies(updated);
    if (typeof window !== "undefined") {
      localStorage.setItem("tb_simulated_user", JSON.stringify(updated));
    }
    return { success: true };
  };

  const approveTutorForDemo = async () => {
    if (!profile) return { success: false, error: "Chưa đăng nhập." };
    const updated: UserProfile = { ...profile, is_tutor: true, active_role: "tutor" };
    if (isSupabaseConfigured) {
      await supabase.from("profiles").update({ is_tutor: true, active_role: "tutor" }).eq("id", profile.id);
    }
    setProfile(updated);
    syncCookies(updated);
    if (typeof window !== "undefined") {
      localStorage.setItem("tb_simulated_user", JSON.stringify(updated));
    }
    return { success: true };
  };

  const setAdminForDemo = async (enable: boolean = true) => {
    if (!profile) {
      const adminProfile: UserProfile = {
        ...DEFAULT_DEMO_PROFILE,
        id: "99999999-1234-4123-8123-999999999999",
        email: "admin@tutorbridge.vn",
        display_name: "Quản trị viên Hệ thống",
        is_admin: true,
      };
      setUser({ id: adminProfile.id, email: adminProfile.email });
      setProfile(adminProfile);
      syncCookies(adminProfile);
      if (typeof window !== "undefined") {
        localStorage.setItem("tb_simulated_user", JSON.stringify(adminProfile));
      }
      return { success: true };
    }

    const updated: UserProfile = { ...profile, is_admin: enable };
    setProfile(updated);
    syncCookies(updated);
    if (typeof window !== "undefined") {
      localStorage.setItem("tb_simulated_user", JSON.stringify(updated));
    }
    return { success: true };
  };

  const signOut = async () => {
    if (isSupabaseConfigured) {
      try {
        await supabase.auth.signOut();
      } catch {
        // ignore
      }
    }
    setUser(null);
    setProfile(null);
    if (typeof window !== "undefined") {
      localStorage.removeItem("tb_simulated_user");
      syncCookies(null);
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
        approveTutorForDemo,
        setAdminForDemo,
        signOut,
        refreshProfile,
      }}
    >
      {children}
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
