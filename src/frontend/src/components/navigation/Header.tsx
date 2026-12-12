"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Dialog } from "@/components/ui/Dialog";
import { AvatarImage } from "@/components/ui/AvatarImage";
import { isSupabaseConfigured } from "@/lib/supabase";
import { getVerificationStatus } from "@/lib/tutors/api";
import { areaNavigation } from "./navigation";
import { NotificationBellPanel, NotificationBellTrigger, useInAppNotifications } from "./NotificationBell";
import type { InAppNotificationItem } from "@/lib/notifications/api";
import { openFloatingChatDock } from "@/lib/chat/dockBus";
import { ChevronDown, Menu, X } from "lucide-react";

function HeaderContent() {
  const { user, profile, mode, isTutor, isAdmin, isLoading, switchMode, signOut } = useAuth();
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const search = query ? "?" + query : "";
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [restricted, setRestricted] = useState(false);
  const [isSuspendedTutor, setIsSuspendedTutor] = useState(false);
  const [suspendedReason, setSuspendedReason] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const headerRef = useRef<HTMLElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const accountButton = useRef<HTMLButtonElement>(null);
  const bellButton = useRef<HTMLButtonElement>(null);
  const compactBellButton = useRef<HTMLButtonElement>(null);
  const bellPanelRef = useRef<HTMLDivElement>(null);
  const compactButton = useRef<HTMLButtonElement>(null);
  const mobileRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(true);
  const switchSeqRef = useRef(0);
  const sessionKey = user?.id ?? profile?.id ?? "";
  const sessionKeyRef = useRef(sessionKey);
  const [compact, setCompact] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const isResetPassword = pathname.startsWith("/reset-password");
  const signedIn = Boolean(user || profile) && !isResetPassword;
  const area = isAdmin && !isResetPassword ? "admin" : signedIn ? mode : "guest";
  const items = isLoading ? [] : areaNavigation[area];
  const notifications = useInAppNotifications({
    enabled: signedIn && isSupabaseConfigured,
    userId: user?.id ?? profile?.id ?? null,
  });

  useEffect(() => {
    const fit = () => {
      const row = rowRef.current;
      if (!row) return;
      const brand = row.querySelector<HTMLElement>("[data-brand]");
      const nav = row.querySelector<HTMLElement>("[data-area-nav]");
      const identity = row.querySelector<HTMLElement>("[data-identity]");
      const needed = (brand?.offsetWidth || 0) + (nav?.scrollWidth || 0) + (identity?.offsetWidth || 0) + 32;
      setCompact(window.innerWidth < 1024 || needed > row.clientWidth - 48);
    };
    fit();
    const observer = new ResizeObserver(fit);
    if (rowRef.current) observer.observe(rowRef.current);
    document.fonts.ready.then(fit);
    window.addEventListener("resize", fit);
    return () => { observer.disconnect(); window.removeEventListener("resize", fit); };
  }, [area, isLoading, profile?.display_name]);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (accountOpen) accountRef.current?.querySelector<HTMLAnchorElement>("a")?.focus();
    if (mobileOpen) mobileRef.current?.querySelector<HTMLAnchorElement>("a")?.focus();
    if (bellOpen) bellPanelRef.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
  }, [accountOpen, bellOpen, mobileOpen]);

  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) {
        setAccountOpen(false);
        setMobileOpen(false);
        setBellOpen(false);
      }
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  useEffect(() => {
    if (!restricted || !signedIn || isTutor || !isSupabaseConfigured) {
      if (isTutor || !signedIn) {
        setIsSuspendedTutor((prev) => (prev ? false : prev));
        setSuspendedReason((prev) => (prev !== null ? null : prev));
      }
      return;
    }
    let cancelled = false;
    getVerificationStatus()
      .then((status) => {
        if (cancelled) return;
        const suspended =
          status.tutor_profile?.verification_status === "suspended" ||
          status.suspension?.verification_status === "suspended";
        setIsSuspendedTutor(suspended);
        setSuspendedReason(
          suspended
            ? status.suspension?.suspended_reason || status.tutor_profile?.suspended_reason || null
            : null,
        );
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isTutor, restricted, signedIn]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      switchSeqRef.current += 1;
    };
  }, []);

  useEffect(() => {
    sessionKeyRef.current = sessionKey;
    switchSeqRef.current += 1;
    setAccountOpen(false);
    setMobileOpen(false);
    setBellOpen(false);
    setBusy(false);
    setError("");
    setRestricted(false);
  }, [sessionKey]);

  const closeMenus = () => {
    setAccountOpen(false);
    setMobileOpen(false);
    setBellOpen(false);
  };
  const toggleBell = () => {
    const next = !bellOpen;
    setAccountOpen(false);
    setMobileOpen(false);
    setBellOpen(next);
    if (next) {
      void notifications.refresh();
    }
  };
  const handleSelectNotification = async (item: InAppNotificationItem) => {
    closeMenus();
    void notifications.markOneRead(item.id);
    const safeHref = item.action_href && item.action_href.startsWith("/") ? item.action_href : "/";
    const seq = ++switchSeqRef.current;
    const sessionAtStart = sessionKeyRef.current;
    if (!isAdmin) {
      if (item.target_area === "tutor" && mode === "learner") {
        if (!isSupabaseConfigured && !isTutor) {
          setRestricted(true);
          return;
        }
        const switched = await switchMode("tutor");
        if (!mountedRef.current || switchSeqRef.current !== seq || sessionKeyRef.current !== sessionAtStart) {
          return;
        }
        if (!switched.success) {
          if (switched.restricted) setRestricted(true);
          else setError(switched.error || "Chưa chuyển được chế độ. Vui lòng thử lại.");
          return;
        }
      } else if (item.target_area === "learner" && mode === "tutor") {
        const switched = await switchMode("learner");
        if (!mountedRef.current || switchSeqRef.current !== seq || sessionKeyRef.current !== sessionAtStart) {
          return;
        }
        if (!switched.success) {
          setError(switched.error || "Chưa chuyển được chế độ. Vui lòng thử lại.");
          return;
        }
      }
    }
    if (!mountedRef.current || switchSeqRef.current !== seq || sessionKeyRef.current !== sessionAtStart) {
      return;
    }
    if (!isAdmin && (safeHref === "/messages" || safeHref.startsWith("/messages?"))) {
      if (!pathname.startsWith("/messages")) {
        const qIndex = safeHref.indexOf("?");
        const threadId =
          qIndex >= 0 ? new URLSearchParams(safeHref.slice(qIndex + 1)).get("thread") || "" : "";
        openFloatingChatDock(
          threadId ? { selection: { kind: "thread", threadId } } : {},
        );
        return;
      }
    }
    router.push(safeHref);
  };
  const chooseMode = async (target: "learner" | "tutor") => {
    if (busy || target === mode) return;
    closeMenus();
    if (!isSupabaseConfigured && target === "tutor" && !isTutor) { setRestricted(true); return; }
    const seq = ++switchSeqRef.current;
    const sessionAtStart = sessionKeyRef.current;
    setBusy(true);
    setError("");
    try {
      const result = await switchMode(target);
      if (!mountedRef.current || switchSeqRef.current !== seq || sessionKeyRef.current !== sessionAtStart) {
        return;
      }
      if (!result.success) {
        if (result.restricted && target === "tutor") setRestricted(true);
        else setError(result.error || "Chưa chuyển được chế độ. Vui lòng thử lại.");
      } else {
        router.push("/");
      }
    } catch {
      if (mountedRef.current && switchSeqRef.current === seq && sessionKeyRef.current === sessionAtStart) {
        setError("Chưa chuyển được chế độ. Vui lòng thử lại.");
      }
    } finally {
      if (mountedRef.current && switchSeqRef.current === seq) {
        setBusy(false);
      }
    }
  };

  const logout = async () => {
    switchSeqRef.current += 1;
    setBusy(true);
    setError("");
    try {
      await signOut();
      notifications.clear();
      closeMenus();
      router.push("/");
      router.refresh();
    } catch {
      setError("Chưa đăng xuất được. Vui lòng thử lại.");
      setBusy(false);
    }
  };

  const isNavItemActive = (href: string): boolean => {
    const current = href.split("#")[0];
    if (current.includes("?")) {
      const [hrefPath, hrefQuery] = current.split("?");
      const hrefView = new URLSearchParams(hrefQuery).get("view");
      if (hrefPath === "/admin" && hrefView) {
        const currentAdminView = new URLSearchParams(search).get("view") || "disputes";
        return pathname === "/admin" && currentAdminView === hrefView;
      }
      return current === pathname + search;
    }
    if (current === "/") {
      return pathname === "/" && !search.includes("view=tutors");
    }
    if (current === "/tutors") {
      if (pathname === "/tutors") return true;
      return (
        pathname.startsWith("/tutors/") &&
        pathname !== "/tutors/register" &&
        pathname !== "/tutors/schedule"
      );
    }
    return pathname === current || pathname.startsWith(`${current}/`);
  };

  const navigation = () => <nav aria-label="Điều hướng chính" className="area-navigation">
    {items.map(item => {
      const active = isNavItemActive(item.href);
      return <Link key={item.label} href={item.href} aria-current={active ? "page" : undefined} onClick={() => {
        closeMenus();
      }}>{item.label}</Link>;
    })}
  </nav>;

  const modeControl = () => !isAdmin && <div role="group" aria-label="Chế độ sử dụng" className="mode-segment">
    <button type="button" aria-pressed={mode === "learner"} disabled={busy} onClick={() => chooseMode("learner")}>Người học</button>
    <button type="button" aria-pressed={mode === "tutor"} disabled={busy} onClick={() => chooseMode("tutor")}>Gia sư</button>
  </div>;

  const accountLinks = () => <>
    <div className="account-details"><strong>{profile?.display_name || "Chưa đặt tên"}</strong><span>{isAdmin ? "Quản trị viên" : isTutor ? "Gia sư đã duyệt" : "Người học"}</span></div>
    <Link href="/account/settings" onClick={closeMenus}>Thông tin tài khoản</Link>
    {isAdmin ? <Link href="/admin" onClick={closeMenus}>Quản trị</Link> : <>
      {mode === "tutor" && <Link href="/tutor/profile" onClick={closeMenus}>Hồ sơ gia sư</Link>}
      <Link href="/verification-status" onClick={closeMenus}>Trạng thái xác minh</Link>
    </>}
    <button type="button" className="account-signout" disabled={busy} onClick={logout}>Đăng xuất</button>
  </>;

  return <>
    <header ref={headerRef} className={"shared-header" + (compact ? " compact" : "") + (scrolled ? " is-scrolled" : "")} onKeyDown={event => {
      if (event.key === "Escape") {
        if (bellOpen) (compact ? compactBellButton : bellButton).current?.focus();
        else if (accountOpen) accountButton.current?.focus();
        else if (mobileOpen) compactButton.current?.focus();
        closeMenus();
      }
    }} onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) closeMenus();
    }}>
      <div className="header-row" ref={rowRef}>
        <Link href="/" data-brand className="header-brand" onClick={closeMenus}>
          <span aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M2 19h20M5 20V5m14 15V5M2 15c4 0 8-3 10-7 2 4 6 7 10 7M9 13v6m6-6v6"/></svg></span>TutorBridge
        </Link>
        <div data-area-nav className="desktop-navigation">{navigation()}</div>
        <div data-identity className="header-identity">
          {isLoading ? <div className="identity-loading" role="status" aria-label="Đang kiểm tra phiên đăng nhập"/> : signedIn ? <>
            {modeControl()}
            <div className="notification-disclosure">
              <NotificationBellTrigger
                ref={bellButton}
                unreadCount={notifications.unreadCount}
                open={bellOpen}
                controlsId="notifications-menu"
                hiddenFromA11y={compact}
                onClick={toggleBell}
              />
              {!compact && bellOpen && (
                <NotificationBellPanel
                  id="notifications-menu"
                  items={notifications.items}
                  unreadCount={notifications.unreadCount}
                  loading={notifications.loading}
                  busyReadAll={notifications.busyReadAll}
                  error={notifications.error}
                  onMarkAllRead={() => void notifications.markAllRead()}
                  onSelectItem={(item) => void handleSelectNotification(item)}
                  panelRef={bellPanelRef}
                />
              )}
            </div>
            <div className="account-disclosure">
              <button ref={accountButton} type="button" className="account-trigger" aria-expanded={accountOpen} aria-controls="account-menu" onClick={() => { setMobileOpen(false); setBellOpen(false); setAccountOpen(!accountOpen); }}>
                <span aria-hidden="true" className="header-avatar"><AvatarImage src={profile?.avatar_url} alt="" fallback={(profile?.display_name || "TB").slice(0,2).toUpperCase()} /></span>
                Tài khoản<ChevronDown size={16} aria-hidden="true" className="account-chevron"/>
              </button>
              {accountOpen && <div id="account-menu" className="account-dropdown" ref={accountRef}>{accountLinks()}</div>}
            </div>
          </> : <Link href="/sign-in" className="shared-button">Đăng nhập</Link>}
        </div>
        <div className="compact-actions">
          {signedIn && (
            <NotificationBellTrigger
              ref={compactBellButton}
              className="compact-bell-trigger"
              unreadCount={notifications.unreadCount}
              open={bellOpen}
              controlsId="compact-notifications"
              hiddenFromA11y={!compact}
              onClick={toggleBell}
            />
          )}
          <button ref={compactButton} type="button" className="compact-menu-trigger shared-icon-button" aria-label={mobileOpen ? "Đóng menu" : "Mở menu"} aria-expanded={mobileOpen} aria-controls="compact-navigation" onClick={() => { setAccountOpen(false); setBellOpen(false); setMobileOpen(!mobileOpen); }}>
            {mobileOpen ? <X size={20} aria-hidden="true"/> : <Menu size={20} aria-hidden="true"/>}<span>Menu</span>
          </button>
        </div>
      </div>
      {mobileOpen && <div className="compact-navigation" id="compact-navigation" ref={mobileRef}>{navigation()}
        {isLoading ? <p role="status">Đang kiểm tra phiên đăng nhập…</p> : signedIn ? <div className="compact-account">{modeControl()}<strong>Tài khoản</strong>{accountLinks()}</div> : <Link href="/sign-in" onClick={closeMenus} className="shared-button">Đăng nhập</Link>}
      </div>}
      {compact && bellOpen && signedIn && (
        <div className="compact-navigation" id="compact-notifications">
          <NotificationBellPanel
            id="compact-notifications-panel"
            className="notification-mobile-panel"
            items={notifications.items}
            unreadCount={notifications.unreadCount}
            loading={notifications.loading}
            busyReadAll={notifications.busyReadAll}
            error={notifications.error}
            onMarkAllRead={() => void notifications.markAllRead()}
            onSelectItem={(item) => void handleSelectNotification(item)}
            panelRef={bellPanelRef}
          />
        </div>
      )}
      {error && <p role="alert" className="header-feedback">{error}</p>}
    </header>
    {restricted && (
      <Dialog
        title={isSuspendedTutor ? "Hồ sơ gia sư đang tạm ngưng" : "Chưa thể chuyển sang Gia sư"}
        onClose={() => setRestricted(false)}
      >
        {isSuspendedTutor ? (
          <div className="mb-6 space-y-2 text-muted">
            <p>
              Hồ sơ gia sư của bạn hiện đang bị tạm ngưng nên tạm khóa chế độ Gia sư. Bạn vẫn đang ở chế độ Người học.
            </p>
            {suspendedReason ? (
              <p className="rounded-lg border border-[var(--error-line)] bg-[var(--error-bg)] px-3 py-2 text-sm text-[var(--error)]">
                Lý do tạm ngưng: {suspendedReason}
              </p>
            ) : null}
            <p className="text-sm">Bạn có thể xem chi tiết quyết định tại trang Trạng thái xác minh.</p>
          </div>
        ) : (
          <p className="mb-6 text-muted">
            Tài khoản của bạn chưa có hồ sơ gia sư được phê duyệt. Hồ sơ cần được quản trị viên đối chiếu CCCD và minh chứng chuyên môn trước khi mở chế độ Gia sư. Bạn vẫn đang ở chế độ Người học.
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Link className="shared-button" href="/verification-status" onClick={() => setRestricted(false)}>
            Hồ sơ và trạng thái xác minh
          </Link>
          <button className="shared-button secondary" type="button" onClick={() => setRestricted(false)}>
            Quay lại
          </button>
        </div>
      </Dialog>
    )}
  </>;
}

export function Header() {
  return <Suspense fallback={<header className="shared-header"><div className="header-row"><Link href="/" className="header-brand">TutorBridge</Link><div className="identity-loading ml-auto" role="status" aria-label="Đang kiểm tra phiên đăng nhập" /></div></header>}><HeaderContent /></Suspense>;
}
