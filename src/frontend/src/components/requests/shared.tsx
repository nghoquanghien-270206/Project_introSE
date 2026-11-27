"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import { ApiError, api } from "@/lib/tuition";
import { SignInRequired } from "@/components/auth/SignInRequired";
export function useTuitionApi() {
  const { profile } = useAuth();
  const current = useRef(profile?.id);
  current.current = profile?.id;
  return useCallback(
    async <T,>(
      path: string,
      options: { method?: string; body?: unknown; signal?: AbortSignal } = {},
      privateCall = false,
    ) => {
      const expected = profile?.id;
      let token: string | undefined;
      if (privateCall) {
        if (!expected || !isSupabaseConfigured)
          throw new ApiError(
            401,
            "Cần phiên đăng nhập thật để thao tác với máy chủ.",
          );
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (
          !session?.access_token ||
          session.user.id !== expected ||
          current.current !== expected
        )
          throw new ApiError(
            401,
            "Phiên đăng nhập đã thay đổi. Vui lòng đăng nhập lại.",
          );
        token = session.access_token;
      }
      const result = await api<T>(path, { ...options, token });
      if (privateCall && current.current !== expected)
        throw new ApiError(401, "Phiên đăng nhập đã thay đổi.");
      return result;
    },
    [profile?.id],
  );
}
export function useResource<T>(path: string, privateCall = false) {
  const call = useTuitionApi();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [version, reload] = useState(0);
  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    setLoading(true);
    setData(null);
    setError("");
    call<T>(path, { signal: controller.signal }, privateCall)
      .then((d) => {
        if (live) setData(d);
      })
      .catch((e) => {
        if (live)
          setError(
            e instanceof ApiError
              ? e.message
              : "Không kết nối được máy chủ. Vui lòng thử lại.",
          );
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
      controller.abort();
    };
  }, [path, privateCall, version, call]);
  return { data, error, loading, reload: () => reload((n) => n + 1) };
}
export function Guard({
  mode,
  children,
}: {
  mode: "learner" | "tutor";
  children: React.ReactNode;
}) {
  const { profile, isLoading } = useAuth();
  if (isLoading) return <p role="status">Đang kiểm tra phiên đăng nhập…</p>;
  if (!profile)
    return (
      <SignInRequired
        action="mở khu vực này"
        next={
          typeof window === "undefined"
            ? "/"
            : window.location.pathname + window.location.search
        }
        onClose={() => window.location.assign("/classes")}
      />
    );
  if (profile.active_role !== mode || (mode === "tutor" && !profile.is_tutor))
    return (
      <section className="py-8 space-y-4">
        <h1 className="text-2xl font-bold">Chọn đúng chế độ để tiếp tục</h1>
        <p>
          {mode === "learner"
            ? "Chuyển sang Người học trên thanh tài khoản để quản lý yêu cầu."
            : "Cần hồ sơ được duyệt và chuyển sang Gia sư để quản lý ứng tuyển."}
        </p>
        <Link href="/classes" className="shared-button secondary">
          Về bảng tin lớp
        </Link>
      </section>
    );
  return <div key={`${profile.id}:${profile.active_role}`}>{children}</div>;
}
export function State({
  loading,
  error,
  empty,
  retry,
}: {
  loading: boolean;
  error: string;
  empty: boolean;
  retry: () => void;
}) {
  if (loading)
    return (
      <p role="status" className="py-8">
        Đang tải dữ liệu…
      </p>
    );
  if (error)
    return (
      <div role="alert" className="p-5 border rounded-xl space-y-3">
        <p>{error}</p>
        {error.toLowerCase().includes("đăng nhập") && (
          <Link
            className="shared-button"
            href={`/sign-in?next=${encodeURIComponent(typeof window === "undefined" ? "/" : window.location.pathname + window.location.search)}`}
          >
            Đăng nhập lại
          </Link>
        )}
        <button className="shared-button secondary" onClick={retry}>
          Thử lại
        </button>
      </div>
    );
  if (empty)
    return <p className="p-5 border rounded-xl">Chưa có dữ liệu phù hợp.</p>;
  return null;
}
export function Pager({
  page,
  count,
  size,
  onChange,
}: {
  page: number;
  count: number;
  size: number;
  onChange: (p: number) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-4 py-6">
      <button
        className="shared-button secondary"
        disabled={page === 1}
        onClick={() => onChange(page - 1)}
      >
        Trang trước
      </button>
      <span>Trang {page}</span>
      <button
        className="shared-button secondary"
        disabled={count < size}
        onClick={() => onChange(page + 1)}
      >
        Trang sau
      </button>
    </div>
  );
}
