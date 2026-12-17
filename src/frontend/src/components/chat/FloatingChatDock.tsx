"use client";

import { scrollBehavior } from "@/lib/utils";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Bot,
  ChevronDown,
  Lock,
  Maximize2,
  MessageSquare,
  Pin,
  Search,
  ShieldQuestion,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { SignInRequired } from "@/components/auth/SignInRequired";
import { TutorAssistantConversationPane } from "@/components/ai/TutorSearchAssistantWidget";
import "@/components/ai/assistant-motion.css";
import {
  subscribeFloatingChatDock,
  type FloatingChatSelection,
} from "@/lib/chat/dockBus";
import {
  formatMessageClock24h,
  generateClientMessageId,
  getMessageThread,
  listMessageThreads,
  sendClassMessage,
} from "@/lib/messages/api";
import type {
  ClassMessageItem,
  MessageThreadSummary,
} from "@/lib/messages/types";
import { supabase } from "@/lib/supabase";
import { ChatMarkdown } from "@/components/messages/ChatMarkdown";
import { CounterpartMenu, EmptyConversation, OwnMessageAction, ThreadActions, ThreadIndicators, UnreadBadge } from "@/components/messages/ConversationTools";
import { ChatComposer } from "@/components/messages/ChatComposer";
import { announceInboxChange, isInboxToggle, useInboxRefresh, useThreadList, useVisibleThreadReceipt, waitForChatReceipt } from "@/components/messages/useChatInbox";
import type { MessagePreferenceAction, MessagePreferenceResponse } from "@/lib/messages/types";
import { hideOwnMessage, updateMessagePreference } from "@/lib/messages/api";
import { ApiClientError } from "@/lib/apiClient";

const AUTH_HIDDEN_PREFIXES = [
  "/messages",
  "/sign-in",
  "/register",
  "/verify",
  "/forgot-password",
  "/reset-password",
] as const;

function getInitials(name: string): string {
  const words = (name.trim().match(/\p{L}+/gu) || []).filter(Boolean);
  if (words.length === 0) return "TB";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[words.length - 2][0] + words[words.length - 1][0]).toUpperCase();
}

function getStatusBadgeClass(state: MessageThreadSummary["chat_state"]): string {
  if (state === "active") {
    return "border-emerald-200 bg-emerald-50 text-emerald-800";
  }
  if (state === "cancelled_deleted") {
    return "border-[var(--error-line)] bg-[var(--error-bg)] text-[var(--error)]";
  }
  return "border-amber-200 bg-amber-50 text-amber-900";
}

export function FloatingChatDock() {
  const { user, profile, mode, isAdmin, isLoading } = useAuth();
  const pathname = usePathname() || "/";
  const signedIn = Boolean(user || profile);
  const showAiAssistant = !isAdmin && mode !== "tutor";

  const isHiddenRoute = AUTH_HIDDEN_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
  const isHidden = isLoading || isAdmin || isHiddenRoute;

  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selection, setSelection] = useState<FloatingChatSelection>(
    showAiAssistant && !signedIn ? { kind: "ai" } : { kind: "thread", threadId: "" },
  );
  const [mobileView, setMobileView] = useState<"list" | "pane">(
    showAiAssistant && !signedIn ? "pane" : "list",
  );

  const [threadsLoading, setThreadsLoading] = useState(false);
  const [threadsError, setThreadsError] = useState("");

  const [activeThread, setActiveThread] = useState<MessageThreadSummary | null>(null);
  const [messages, setMessages] = useState<ClassMessageItem[]>([]);
  const [detailLoading, setDetailLoading] = useState(false);

  const [draft, setDraft] = useState("");
  const [composerError, setComposerError] = useState("");
  const [sending, setSending] = useState(false);

  const pendingClientMsgIdRef = useRef<string | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const collapseRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);
  const viewer = `${user?.id ?? profile?.id ?? ""}:${mode}`;
  const { threads, setThreads, saveToggle } = useThreadList(viewer);
  const viewerRef = useRef(viewer);
  const audienceRef = useRef("");
  viewerRef.current = viewer;
  const [inbox, setInbox] = useState({ viewer: "", unread: 0 });
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [pendingSignInUrl, setPendingSignInUrl] = useState<string | null>(null);
  const pendingSignInUrlRef = useRef<string | null>(null);
  const restoreLauncherFocusRef = useRef(false);
  const holdRead = useRef<string | null>(null);
  const selectedRef = useRef("");
  const listSequence = useRef(0);
  const detailSequence = useRef(0);

  const loadThreads = useCallback(async (silent = false) => {
    const ticket = ++listSequence.current;
    if (!signedIn || isAdmin) {
      setThreads([]);
      return;
    }
    if (!silent) {
      setThreadsLoading(true);
      setThreadsError("");
    }
    try {
      const res = await listMessageThreads();
      if (ticket !== listSequence.current || viewerRef.current !== viewer) return;
      setInbox({ viewer, unread: res.total_unread_count ?? 0 });
      setThreads(res.items);
    } catch (err) {
      if (!silent && ticket === listSequence.current && viewerRef.current === viewer) {
        setThreadsError(err instanceof Error ? err.message : "Không tải được danh sách trò chuyện.");
      }
    } finally {
      if (viewerRef.current === viewer && (ticket === listSequence.current || !silent)) setThreadsLoading(false);
    }
  }, [isAdmin, signedIn, setThreads, viewer]);
  useInboxRefresh(signedIn && !isHidden, loadThreads);

  const loadThreadDetail = useCallback(
    async (engagementId: string, silent = false) => {
      if (!engagementId || !signedIn || isAdmin) return;
      const ticket = ++detailSequence.current;
      const listTicket = listSequence.current;
      if (!silent) setDetailLoading(true);
      try {
        const res = await getMessageThread(engagementId);
        if (ticket !== detailSequence.current || selectedRef.current !== engagementId || viewerRef.current !== viewer) return;
        setActiveThread(res.thread);
        setMessages(res.messages);
        if (listTicket !== listSequence.current) return;
        setThreads((prev) =>
          prev.map((item) =>
            item.engagement_id === res.thread.engagement_id ? res.thread : item,
          ),
        );
      } catch (err) {
        if (ticket !== detailSequence.current || selectedRef.current !== engagementId || viewerRef.current !== viewer) return;
        if (err instanceof ApiClientError && (err.status === 403 || err.status === 404)) {
          setSelection({ kind: "thread", threadId: "" });
          setMobileView("list");
          setDraft("");
          setActionError(err.message);
        } else if (!silent) {
          setComposerError(err instanceof Error ? err.message : "Không tải được nội dung trò chuyện.");
        }
      } finally {
        if (!silent && selectedRef.current === engagementId && viewerRef.current === viewer) setDetailLoading(false);
      }
    },
    [isAdmin, signedIn, setThreads, viewer],
  );

  // A signed-in inbox starts on the list. A guest only has the assistant.
  useEffect(() => {
    if (isLoading) return;
    const audience = `${viewer}:${isAdmin}`;
    if (audienceRef.current === audience) return;
    audienceRef.current = audience;
    setThreads([]);
    setActiveThread(null);
    setMessages([]);
    setDraft("");
    holdRead.current = null;
    pendingClientMsgIdRef.current = null;
    pendingSignInUrlRef.current = null;
    setPendingSignInUrl(null);
    const guestAssistant = !signedIn && showAiAssistant;
    setSelection(guestAssistant ? { kind: "ai" } : { kind: "thread", threadId: "" });
    setMobileView(guestAssistant ? "pane" : "list");
  }, [isAdmin, isLoading, showAiAssistant, signedIn, setThreads, viewer]);

  useEffect(() => {
    if (signedIn && !isHidden) {
      void loadThreads();
    }
  }, [isHidden, loadThreads, mode, signedIn, user?.id, profile?.id]);

  // Deep-open event listener from /bookings, /transactions, and NotificationBell
  useEffect(() => {
    return subscribeFloatingChatDock((detail) => {
      if (isHidden) return;
      pendingSignInUrlRef.current = null;
      restoreLauncherFocusRef.current = false;
      setPendingSignInUrl(null);
      setOpen(true);
      if (detail.selection?.kind === "ai" && showAiAssistant) {
        setSelection({ kind: "ai" });
        setMobileView("pane");
      } else if (detail.selection?.kind === "thread" && detail.selection.threadId) {
        holdRead.current = null;
        setSelection({ kind: "thread", threadId: detail.selection.threadId });
        setMobileView("pane");
      }
      if (signedIn) {
        void loadThreads();
      }
    });
  }, [isHidden, loadThreads, showAiAssistant, signedIn]);

  const selectedThreadId = selection.kind === "thread" ? selection.threadId : "";
  selectedRef.current = selectedThreadId;

  useEffect(() => {
    if (!open || !selectedThreadId || isHidden) {
      if (!selectedThreadId) {
        setActiveThread(null);
        setMessages([]);
      }
      return;
    }
    setComposerError("");
    pendingClientMsgIdRef.current = null;
    void loadThreadDetail(selectedThreadId, false);
  }, [isHidden, loadThreadDetail, open, selectedThreadId]);

  const activeConversationId = activeThread?.conversation_id ?? null;
  const activeChatState = activeThread?.chat_state ?? null;

  useEffect(() => {
    if (!open || !selectedThreadId || activeChatState !== "active" || isHidden) {
      return;
    }

    let cleanupRealtime: (() => void) | null = null;
    if (activeConversationId) {
      try {
        if (supabase && typeof supabase.channel === "function") {
          const channel = supabase
            .channel(`dock-class-messages-${activeConversationId}`)
            .on(
              "postgres_changes",
              {
                event: "INSERT",
                schema: "public",
                table: "class_messages",
                filter: `conversation_id=eq.${activeConversationId}`,
              },
              () => {
                void loadThreadDetail(selectedThreadId, true);
              },
            )
            .subscribe();
          cleanupRealtime = () => {
            try {
              void supabase.removeChannel(channel);
            } catch {
              // ignore cleanup errors in tests
            }
          };
        }
      } catch {
        // polling fallback below handles offline fixtures
      }
    }

    const interval = window.setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      void loadThreadDetail(selectedThreadId, true);
    }, 5000);

    return () => {
      window.clearInterval(interval);
      if (cleanupRealtime) cleanupRealtime();
    };
  }, [activeChatState, activeConversationId, isHidden, loadThreadDetail, open, selectedThreadId]);

  useEffect(() => {
    if (!open) {
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        if (!pendingSignInUrlRef.current) {
          launcherRef.current?.focus();
        }
      }
      return;
    }
    wasOpenRef.current = true;
    collapseRef.current?.focus({ preventScroll: true });
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  useEffect(() => {
    pendingSignInUrlRef.current = null;
    setPendingSignInUrl(null);
  }, [pathname, signedIn, isHidden]);

  useEffect(() => {
    if (!restoreLauncherFocusRef.current || pendingSignInUrl) return;
    restoreLauncherFocusRef.current = false;
    if (open || isHidden) return;
    launcherRef.current?.focus();
  }, [pendingSignInUrl, open, isHidden]);

  useEffect(() => {
    if (messages.length > 0 && logEndRef.current && typeof logEndRef.current.scrollIntoView === "function") {
      logEndRef.current.scrollIntoView({ behavior: scrollBehavior(), block: "end" });
    }
  }, [messages.length]);

  const filteredThreads = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return threads;
    return threads.filter(
      (t) =>
        t.counterpart_name.toLowerCase().includes(q) ||
        t.class_code.toLowerCase().includes(q) ||
        t.class_title.toLowerCase().includes(q),
    );
  }, [searchQuery, threads]);

  const currentSummary = useMemo(
    () =>
      inbox.viewer === viewer
        ? threads.find((t) => t.engagement_id === selectedThreadId) ||
          (activeThread?.engagement_id === selectedThreadId ? activeThread : null)
        : null,
    [activeThread, inbox.viewer, selectedThreadId, threads, viewer],
  );

  const applyReceipt = useCallback((receipt: MessagePreferenceResponse) => {
    if (viewerRef.current !== viewer) return;
    listSequence.current++;
    setInbox({ viewer, unread: receipt.total_unread_count });
    if (receipt.thread) {
      const updated = receipt.thread;
      setThreads((prev) => prev.map((item) => item.engagement_id === updated.engagement_id ? updated : item));
    }
  }, [setThreads, viewer]);
  useVisibleThreadReceipt({
    visible: open && !isHidden && Boolean(selectedThreadId) && !detailLoading && !actionBusy,
    summary: currentSummary,
    messages,
    end: logEndRef,
    hold: holdRead,
    onReceipt: applyReceipt,
  });

  useEffect(() => {
    if (isHidden || open) return;
    const viewport = window.visualViewport;
    let frame = 0;
    const revealControl = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const launcher = launcherRef.current;
        if (!launcher) return;
        const bottom = viewport ? viewport.offsetTop + viewport.height : window.innerHeight;
        const inset = viewport?.scale === 1 ? Math.max(0, window.innerHeight - bottom) : 0;
        launcher.style.setProperty("--chat-keyboard", `${inset}px`);
        const control = document.activeElement;
        if (!control?.closest("main")) return;
        const field = control.getBoundingClientRect();
        const bounds = launcher.getBoundingClientRect();
        const underLauncher = field.right > bounds.left - 8 && field.left < bounds.right + 8;
        const limit = underLauncher ? Math.min(bounds.top, bottom) : bottom;
        if (field.bottom > limit - 8 && field.height < limit - 8) {
          window.scrollBy({ top: Math.ceil(field.bottom - limit + 8), behavior: "instant" });
        }
      });
    };
    revealControl();
    document.addEventListener("focusin", revealControl);
    viewport?.addEventListener("resize", revealControl);
    viewport?.addEventListener("scroll", revealControl);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("focusin", revealControl);
      viewport?.removeEventListener("resize", revealControl);
      viewport?.removeEventListener("scroll", revealControl);
    };
  }, [isHidden, open]);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!open || isHidden || !viewport) return;
    const sync = () => {
      const panel = panelRef.current;
      if (!panel) return;
      const keyboardInset = viewport.scale === 1 ? Math.max(0, innerHeight - viewport.offsetTop - viewport.height) : 0;
      panel.style.setProperty("--chat-keyboard", `${keyboardInset}px`);
      panel.style.setProperty("--chat-available-height", viewport.scale === 1 ? `${viewport.height}px` : "100dvh");
    };
    sync();
    viewport.addEventListener("resize", sync);
    viewport.addEventListener("scroll", sync);
    return () => {
      viewport.removeEventListener("resize", sync);
      viewport.removeEventListener("scroll", sync);
    };
  }, [isHidden, open]);

  if (isHidden) {
    return null;
  }

  const totalUnread = inbox.viewer === viewer ? inbox.unread : 0;
  const handlePreference = async (thread: MessageThreadSummary, action: MessagePreferenceAction) => {
    if (actionBusy) return false;
    setActionBusy(true);
    setActionError("");
    const prevHold = holdRead.current;
    if (action === "mark_unread") holdRead.current = thread.engagement_id;
    try {
      if (isInboxToggle(action)) {
        if (!await saveToggle(thread.engagement_id, action, viewerRef)) return false;
        listSequence.current++;
        announceInboxChange(loadThreads);
        return true;
      }
      await waitForChatReceipt(thread.engagement_id);
      if (viewerRef.current !== viewer) return false;
      applyReceipt(await updateMessagePreference(thread.engagement_id, action));
      if (viewerRef.current !== viewer) return false;
      if (action === "hide") {
        setThreads((prev) => prev.filter((item) => item.engagement_id !== thread.engagement_id));
        if (selectedRef.current === thread.engagement_id) {
          setActiveThread(null);
          setMessages([]);
          setDraft("");
          setSelection({ kind: "thread", threadId: "" });
          setMobileView("list");
        }
      }
      announceInboxChange();
      return true;
    } catch (err) {
      if (viewerRef.current === viewer) {
        holdRead.current = prevHold;
        setActionError(err instanceof Error ? err.message : "Không thể cập nhật cuộc trò chuyện.");
      }
      return false;
    } finally {
      setActionBusy(false);
    }
  };

  const handleHideMessage = async (message: ClassMessageItem) => {
    if (!message.is_mine || !selectedThreadId || message.conversation_id !== currentSummary?.conversation_id || actionBusy) return false;
    setActionBusy(true);
    setActionError("");
    try {
      await hideOwnMessage(selectedThreadId, message.id);
      if (viewerRef.current !== viewer) return false;
      if (selectedRef.current === selectedThreadId) {
        setMessages((prev) => prev.filter((item) => item.id !== message.id));
        void loadThreadDetail(selectedThreadId, true);
      }
      announceInboxChange();
      return true;
    } catch (err) {
      if (viewerRef.current === viewer) setActionError(err instanceof Error ? err.message : "Không thể xóa tin nhắn khỏi phía bạn.");
      return false;
    } finally {
      setActionBusy(false);
    }
  };
  const roleArea: "learner" | "tutor" = mode === "tutor" ? "tutor" : "learner";

  const handleSendThreadMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThreadId || !currentSummary || currentSummary.chat_state !== "active" || sending) {
      return;
    }
    const trimmed = draft.trim();
    if (!trimmed || trimmed.length > 2000) {
      setComposerError(
        "Vui lòng nhập nội dung văn bản từ 1 đến 2.000 ký tự. Hệ thống chỉ hỗ trợ nhắn tin văn bản.",
      );
      return;
    }
    if (!pendingClientMsgIdRef.current) {
      pendingClientMsgIdRef.current = generateClientMessageId();
    }
    const clientMsgId = pendingClientMsgIdRef.current;

    setSending(true);
    setComposerError("");
    try {
      const res = await sendClassMessage(selectedThreadId, trimmed, clientMsgId);
      if (viewerRef.current === viewer && !threads.some(item => item.engagement_id === selectedThreadId)) {
        announceInboxChange();
      }
      if (selectedRef.current !== selectedThreadId || viewerRef.current !== viewer) return;
      pendingClientMsgIdRef.current = null;
      setDraft("");
      setMessages((prev) => {
        if (prev.some((m) => m.id === res.message.id)) return prev;
        return [...prev, res.message];
      });
      setThreads((prev) =>
        prev.map((item) =>
          item.engagement_id === selectedThreadId
            ? {
                ...item,
                last_message_preview: res.message.body,
                last_message_at: res.message.created_at,
                updated_at: res.message.created_at,
              }
            : item,
        ),
      );
    } catch (err) {
      setComposerError(
        err instanceof Error
          ? err.message
          : "Không thể gửi tin nhắn lúc này. Nội dung nháp của bạn vẫn được giữ nguyên.",
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      {!open && (
        <button
          ref={launcherRef}
          type="button"
          data-testid="floating-chat-launcher"
          onClick={() => setOpen(true)}
          aria-controls="tutorbridge-chat-dock"
          aria-expanded={false}
          className="tb-chat-launcher fixed z-50 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-white shadow-lg hover:bg-[var(--accent-hover)] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] cursor-pointer"
        >
          <MessageSquare size={18} aria-hidden="true" />
          <span>Chat</span>
          {signedIn ? <UnreadBadge count={totalUnread} launcher /> : null}
        </button>
      )}

      {open && (
        <section
          id="tutorbridge-chat-dock"
          ref={panelRef}
          data-testid="floating-chat-dock"
          aria-label="Cửa sổ trò chuyện TutorBridge"
          className="assistant-panel-rise tb-chat-panel fixed z-50 flex flex-col overflow-hidden rounded-[20px] bg-[var(--surface)]"
        >
          {/* Compact title bar; conversation tools stay with their conversation. */}
          {actionError ? <p role="alert" className="shrink-0 border-b border-[var(--error-line)] bg-[var(--error-bg)] px-3 py-2 text-sm text-[var(--error)]">{actionError}</p> : null}
          <header className="flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 sm:px-3.5">
            <div className="flex items-center gap-2 min-w-0">
              {mobileView === "pane" && (
                <button
                  type="button"
                  onClick={() => setMobileView("list")}
                  aria-label="Quay lại danh sách trò chuyện"
                  className="tb-chat-icon-button md:hidden"
                >
                  <ArrowLeft size={18} aria-hidden="true" />
                </button>
              )}
              <div aria-hidden="true" className={`${mobileView === "pane" ? "hidden md:grid" : "grid"} h-9 w-9 shrink-0 place-content-center rounded-xl bg-[var(--soft)] text-[var(--accent)]`}>
                <MessageSquare size={18} />
              </div>
              <h2 className="m-0 break-words text-base font-bold text-[var(--ink)]">Chat</h2>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {signedIn && selectedThreadId ? (
                <Link
                  href={`/messages?thread=${encodeURIComponent(selectedThreadId)}`}
                  onClick={() => setOpen(false)}
                  title="Mở toàn màn hình Tin nhắn"
                  aria-label="Mở toàn màn hình Tin nhắn"
                  className="tb-chat-icon-button"
                >
                  <Maximize2 size={16} aria-hidden="true" />
                </Link>
              ) : null}
              <button
                type="button"
                onClick={() => setOpen(false)}
                ref={collapseRef}
                aria-label="Thu gọn khung chat"
                title="Thu gọn khung chat"
                className="tb-chat-icon-button"
              >
                <ChevronDown size={18} aria-hidden="true" />
              </button>
            </div>
          </header>

          {/* Body Split: Left Conversation Sidebar + Right Active Conversation */}
          <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] md:grid-cols-[minmax(13.5rem,36%)_minmax(0,1fr)]">
            {/* Left List Column */}
            <aside
              aria-label="Danh sách trò chuyện"
              data-testid="floating-chat-sidebar"
              className={`${
                mobileView === "pane" ? "hidden md:flex" : "flex"
              } min-w-0 flex-col min-h-0 bg-[var(--paper)] md:border-r md:border-[var(--line)]`}
            >
              <div className="p-3 pb-2">
                <label htmlFor="dock-thread-search" className="sr-only">
                  Tìm cuộc trò chuyện theo tên hoặc mã lớp
                </label>
                <div className="relative">
                  <Search
                    size={15}
                    aria-hidden="true"
                    className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                  />
                  <input
                    id="dock-thread-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm tên hoặc mã lớp…"
                    className="min-h-11 w-full min-w-0 rounded-xl border border-[var(--line)] bg-[var(--surface)] pe-3 ps-8 text-base text-[var(--ink)] placeholder:text-[var(--muted)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] sm:text-sm"
                  />
                </div>
              </div>

              <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain px-3 pb-4">
                {/* Pinned AI Chatbot first for Guest & Learner (excluded in Tutor Mode per 2A) */}
                {showAiAssistant && (
                  <button
                    type="button"
                    data-testid="dock-pinned-ai-item"
                    onClick={() => {
                      setSelection({ kind: "ai" });
                      setMobileView("pane");
                    }}
                    className={`tb-tab-btn w-full min-h-[44px] text-left rounded-xl border p-2.5 cursor-pointer ${
                      selection.kind === "ai"
                        ? "border-[var(--accent)] bg-[var(--soft)]"
                        : "border-transparent bg-transparent hover:bg-[var(--soft)]"
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden="true"
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-white"
                      >
                        <Bot size={16} aria-hidden="true" />
                      </span>
                      <span className="block min-w-0 flex-1 truncate whitespace-nowrap text-sm font-bold text-[var(--ink)]">
                        Trợ lý AI TutorBridge
                      </span>
                      <Pin size={15} role="img" aria-label="Đã ghim" className="shrink-0 rotate-45 text-[var(--muted)]" />
                    </span>
                  </button>
                )}

                {signedIn ? (
                  <>
                    {threadsLoading && threads.length === 0 ? (
                      <p className="px-2 py-3 text-sm text-[var(--muted)]">
                        Đang tải hội thoại lớp học…
                      </p>
                    ) : threadsError ? (
                      <div className="rounded-lg border border-[var(--error-line)] bg-[var(--error-bg)] p-2.5 space-y-1.5">
                        <p className="text-sm text-[var(--error)]">{threadsError}</p>
                        <button
                          type="button"
                          onClick={() => void loadThreads()}
                          className="text-sm font-bold text-[var(--accent)] underline"
                        >
                          Thử lại
                        </button>
                      </div>
                    ) : filteredThreads.length === 0 ? (
                      <p className="px-2 py-3 text-sm text-[var(--muted)]">
                        {threads.length === 0
                          ? "Chưa có cuộc trò chuyện lớp học nào."
                          : "Không tìm thấy hội thoại khớp từ khóa."}
                      </p>
                    ) : (
                      <ul className="space-y-1.5">
                        {filteredThreads.map((item) => {
                          const isSelected =
                            selection.kind === "thread" &&
                            selection.threadId === item.engagement_id;
                          return (
                            <li key={item.engagement_id} className="tb-thread-row relative">
                              <button
                                type="button"
                                data-testid={`dock-thread-item-${item.engagement_id}`}
                                onClick={() => {
                                  holdRead.current = null;
                                  if (item.engagement_id === selectedThreadId) void loadThreadDetail(item.engagement_id, true);
                                  setSelection({ kind: "thread", threadId: item.engagement_id });
                                  setMobileView("pane");
                                }}
                                className={`tb-tab-btn w-full min-h-[44px] text-left rounded-xl border p-2.5 space-y-1 cursor-pointer ${
                                  isSelected
                                    ? "border-[var(--accent)] bg-[var(--soft)]"
                                    : "border-transparent bg-transparent hover:bg-[var(--soft)]"
                                }`}
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <span
                                    aria-hidden="true"
                                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-sm font-bold text-white"
                                  >
                                    {getInitials(item.counterpart_name)}
                                  </span>
                                  <span className="block min-w-0 flex-1">
                                    <span className="block truncate text-sm font-bold text-[var(--ink)]">
                                      {item.counterpart_name}
                                    </span>
                                    <span className="block truncate text-sm text-[var(--muted)]">
                                      {item.class_code} · {item.last_message_preview || item.class_title}
                                    </span>
                                  </span>
                                  <ThreadIndicators thread={item} />
                                </span>
                                {item.chat_state !== "active" ? (
                                  <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-sm font-semibold ${getStatusBadgeClass(item.chat_state)}`}>
                                    {item.status_label}
                                  </span>
                                ) : null}
                              </button>
                              {item.conversation_id ? <ThreadActions thread={item} busy={actionBusy} onAction={(action) => handlePreference(item, action)} /> : null}
                            </li>
                          );
                        })}
                      </ul>
                    )}

                    {/* Safe NFR-11 Admin Support Ticket Shortcut */}
                    <div className="pt-1.5 border-t border-[var(--line)]">
                      <Link
                        href="/support/new"
                        onClick={() => setOpen(false)}
                        className="tb-tab-btn flex min-h-[44px] items-center gap-2.5 rounded-xl border border-[var(--line)] bg-[var(--paper)]/70 p-2.5 text-sm font-bold text-[var(--ink)] hover:border-[var(--accent)] hover:bg-[var(--soft)]"
                      >
                        <span
                          aria-hidden="true"
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--line)] bg-[var(--surface)] text-[var(--accent)]"
                        >
                          <ShieldQuestion size={16} aria-hidden="true" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate">Hỗ trợ từ Quản trị viên</span>
                          <span className="block truncate text-sm font-normal text-[var(--muted)]">
                            Mở kênh khiếu nại &amp; hỗ trợ lớp
                          </span>
                        </span>
                      </Link>
                    </div>
                  </>
                ) : null}
              </div>
            </aside>

            {/* Right Conversation Column */}
            <div
              className={`${
                mobileView === "list" ? "hidden md:flex" : "flex"
              } flex-col min-h-0 min-w-0 overflow-y-auto bg-[var(--surface)]`}
            >
              {selection.kind === "ai" && showAiAssistant ? (
                <TutorAssistantConversationPane
                  embedded
                  onClose={() => setOpen(false)}
                  onNavigateAway={() => setOpen(false)}
                  onRequireSignIn={(nextUrl) => {
                    pendingSignInUrlRef.current = nextUrl;
                    setPendingSignInUrl(nextUrl);
                    setOpen(false);
                  }}
                />
              ) : currentSummary ? (
                <>
                  <div className="tb-chat-conversation-head" data-chat-participant-header>
                    <CounterpartMenu
                      key={currentSummary.engagement_id}
                      thread={currentSummary}
                      busy={actionBusy}
                      onAction={(action) => handlePreference(currentSummary, action)}
                      onNavigate={() => setOpen(false)}
                    />
                  </div>

                  {detailLoading ? (
                    <div className="flex-1 grid place-items-center p-4 text-sm text-[var(--muted)]">
                      Đang tải tin nhắn…
                    </div>
                  ) : currentSummary.chat_state === "locked_before_fee" ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center p-5 gap-2.5">
                      <Lock className="h-6 w-6 text-amber-800" aria-hidden="true" />
                      <p className="text-sm font-bold text-[var(--ink)]">Khung trò chuyện chưa được mở</p>
                      <p className="text-sm text-[var(--muted)]">
                        Kênh nhắn tin trực tiếp chỉ mở sau khi hoàn tất thủ tục đóng phí nhận lớp.
                      </p>
                      <Link
                        href={
                          roleArea === "tutor"
                            ? `/transactions/${currentSummary.engagement_id}`
                            : "/bookings"
                        }
                        onClick={() => setOpen(false)}
                        className="shared-button"
                      >
                        {roleArea === "tutor" ? "Đi tới Giao dịch" : "Đi tới Lịch học"}
                      </Link>
                    </div>
                  ) : currentSummary.chat_state === "cancelled_deleted" ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-center p-5 gap-2.5">
                      <XCircle className="h-6 w-6 text-[var(--error)]" aria-hidden="true" />
                      <p className="text-sm font-bold text-[var(--ink)]">Cuộc trò chuyện đã bị hủy</p>
                      <p className="text-sm text-[var(--muted)]">
                        Lớp học đã bị hủy và toàn bộ lịch sử tin nhắn đã được xóa.
                      </p>
                    </div>
                  ) : (
                    <>
                      {currentSummary.chat_state === "locked_disputed" && (
                        <div
                          role="status"
                          className="border-b border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 flex items-center gap-2"
                        >
                          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                          <span>Đang xử lý tranh chấp · Chỉ đọc và tạm khóa gửi tin mới.</span>
                        </div>
                      )}

                      <div
                        data-testid="dock-messages-log"
                        role="log"
                        aria-live="polite"
                        className="tb-chat-log min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain px-3.5 py-4 sm:px-4"
                      >
                        {messages.length === 0 ? (
                          <p className="text-center text-sm text-[var(--muted)] py-8">
                            Chưa có tin nhắn nào. Hãy gửi lời chào để bắt đầu trao đổi!
                          </p>
                        ) : (
                          messages.filter((m) => m.conversation_id === currentSummary.conversation_id).map((m) => (
                            <div
                              key={m.id}
                              className={`tb-msg-in flex flex-col gap-0.5 max-w-[85%] ${
                                m.is_mine ? "ml-auto items-end" : "mr-auto items-start"
                              }`}
                            >
                              <span className="text-sm font-semibold text-[var(--muted)]">
                                {m.sender_name}
                              </span>
                              <div
                                className={`rounded-2xl border px-3 py-2 min-w-0 max-w-full text-sm leading-relaxed break-words ${
                                  m.is_mine
                                    ? "tb-chat-bubble-out text-[var(--ink)]"
                                    : "tb-chat-bubble-in text-[var(--ink)]"
                                }`}
                              >
                                <ChatMarkdown body={m.body} />
                              </div>
                              <div className="flex flex-wrap items-center justify-end gap-1.5">
                                <span className="text-sm text-[var(--muted)] tb-tabular">{formatMessageClock24h(m.created_at)}</span>
                                {m.is_mine ? <OwnMessageAction busy={actionBusy} onHide={() => handleHideMessage(m)} /> : null}
                              </div>
                            </div>
                          ))
                        )}
                        <div ref={logEndRef} className="h-px shrink-0" />
                      </div>

                      {currentSummary.chat_state === "active" && (
                        <div className="tb-chat-compose-foot space-y-2">
                          {composerError && (
                            <p id="dock-composer-error" role="alert" className="m-0 text-sm font-semibold text-[var(--error)]">{composerError}</p>
                          )}
                          <ChatComposer
                            id="dock-direct-message-input"
                            label="Nhập tin nhắn văn bản"
                            sendLabel="Gửi tin nhắn"
                            value={draft}
                            sending={sending}
                            maxLength={2000}
                            invalid={Boolean(composerError)}
                            describedBy={composerError ? "dock-composer-error" : undefined}
                            onChange={(next) => {
                              setDraft(next);
                              pendingClientMsgIdRef.current = null;
                              if (composerError) setComposerError("");
                            }}
                            onSubmit={handleSendThreadMessage}
                          />
                        </div>
                      )}
                    </>
                  )}
                </>
              ) : (
                <EmptyConversation />
              )}
            </div>
          </div>
        </section>
      )}

      {pendingSignInUrl && !signedIn ? (
        <SignInRequired
          action="gửi yêu cầu hỗ trợ và hoàn tiền"
          next={pendingSignInUrl}
          onClose={() => {
            pendingSignInUrlRef.current = null;
            restoreLauncherFocusRef.current = true;
            setPendingSignInUrl(null);
          }}
        />
      ) : null}
    </>
  );
}
