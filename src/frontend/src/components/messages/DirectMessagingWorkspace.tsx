"use client";

import { scrollBehavior } from "@/lib/utils";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Lock,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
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
import { ChatMarkdown } from "./ChatMarkdown";
import { CounterpartIdentity, CounterpartMenu, EmptyConversation, OwnMessageAction, ThreadActions, ThreadIndicators } from "./ConversationTools";
import { ChatComposer } from "./ChatComposer";
import { announceInboxChange, isInboxToggle, useInboxRefresh, useThreadList, useVisibleThreadReceipt, waitForChatReceipt } from "./useChatInbox";
import { hideOwnMessage, updateMessagePreference } from "@/lib/messages/api";
import { ApiClientError } from "@/lib/apiClient";
import type { MessagePreferenceAction, MessagePreferenceResponse } from "@/lib/messages/types";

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

export function DirectMessagingWorkspace() {
  const { isAdmin, mode, user, profile } = useAuth();
  const { replace } = useRouter();
  const searchParams = useSearchParams();
  const threadParam = searchParams.get("thread");
  const viewingProfile = searchParams.get("view") === "profile";

  const [role, setRole] = useState<"learner" | "tutor">(mode === "tutor" ? "tutor" : "learner");
  const [selectedId, setSelectedId] = useState<string | null>(threadParam);
  const [activeThread, setActiveThread] = useState<MessageThreadSummary | null>(null);
  const [messages, setMessages] = useState<ClassMessageItem[]>([]);

  const [loadingThreads, setLoadingThreads] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const [draft, setDraft] = useState("");
  const [composerError, setComposerError] = useState("");
  const [sending, setSending] = useState(false);
  const pendingClientMsgIdRef = useRef<string | null>(null);
  const logEndRef = useRef<HTMLDivElement | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const viewer = `${user?.id ?? profile?.id ?? ""}:${mode}`;
  const { threads, setThreads, saveToggle } = useThreadList(viewer);
  const [inboxViewer, setInboxViewer] = useState("");
  const viewerRef = useRef(viewer);
  viewerRef.current = viewer;
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;
  const holdRead = useRef<string | null>(null);
  const listSequence = useRef(0);
  const detailSequence = useRef(0);

  const loadThreads = useCallback(async (silent = false) => {
    const ticket = ++listSequence.current;
    if (isAdmin) {
      setLoadingThreads(false);
      return;
    }
    if (!silent) {
      setLoadingThreads(true);
      setErrorMessage("");
    }
    try {
      const res = await listMessageThreads();
      if (ticket !== listSequence.current || viewerRef.current !== viewer) return;
      setRole(res.role);
      setInboxViewer(viewer);
      setThreads(res.items);
    } catch (err) {
      if (!silent && ticket === listSequence.current && viewerRef.current === viewer) {
        setErrorMessage(err instanceof Error ? err.message : "Không tải được danh sách cuộc trò chuyện.");
      }
    } finally {
      if (viewerRef.current === viewer && (ticket === listSequence.current || !silent)) setLoadingThreads(false);
    }
  }, [isAdmin, setThreads, viewer]);
  useInboxRefresh(!isAdmin, loadThreads);

  const loadThreadDetail = useCallback(
    async (engagementId: string, silent = false) => {
      if (isAdmin) return;
      const ticket = ++detailSequence.current;
      const listTicket = listSequence.current;
      if (!silent) setLoadingDetail(true);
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
          setSelectedId(null);
          setDraft("");
          setActionError(err.message);
          replace("/messages", { scroll: false });
        } else if (!silent) {
          setComposerError(err instanceof Error ? err.message : "Không tải được nội dung cuộc trò chuyện.");
        }
      } finally {
        if (!silent && selectedRef.current === engagementId && viewerRef.current === viewer) setLoadingDetail(false);
      }
    },
    [isAdmin, replace, setThreads, viewer],
  );

  useEffect(() => {
    void loadThreads();
  }, [loadThreads, mode]);

  useEffect(() => {
    // A hidden class can still be opened by its participants through a direct link.
    setSelectedId(threadParam);
  }, [threadParam]);

  useEffect(() => {
    setActiveThread(null);
    setMessages([]);
    setDraft("");
  }, [viewer]);

  useEffect(() => {
    if (!selectedId || isAdmin || viewingProfile) {
      setActiveThread(null);
      setMessages([]);
      return;
    }
    setComposerError("");
    pendingClientMsgIdRef.current = null;
    void loadThreadDetail(selectedId, false);
  }, [selectedId, isAdmin, loadThreadDetail, viewingProfile]);

  // Realtime subscription + lightweight 5s visible-tab polling fallback for active assigned threads
  const activeConversationId = activeThread?.conversation_id ?? null;
  const activeChatState = activeThread?.chat_state ?? null;

  useEffect(() => {
    if (!selectedId || activeChatState !== "active" || isAdmin || viewingProfile) {
      return;
    }

    let cleanupRealtime: (() => void) | null = null;
    if (activeConversationId) {
      try {
        if (supabase && typeof supabase.channel === "function") {
          const channel = supabase
            .channel(`class-messages-${activeConversationId}`)
            .on(
              "postgres_changes",
              {
                event: "INSERT",
                schema: "public",
                table: "class_messages",
                filter: `conversation_id=eq.${activeConversationId}`,
              },
              () => {
                void loadThreadDetail(selectedId, true);
              },
            )
            .subscribe();
          cleanupRealtime = () => {
            try {
              void supabase.removeChannel(channel);
            } catch {
              // ignore teardown errors in test environments
            }
          };
        }
      } catch {
        // Fallback polling below handles offline/stub environments
      }
    }

    const interval = window.setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      void loadThreadDetail(selectedId, true);
    }, 5000);

    return () => {
      window.clearInterval(interval);
      if (cleanupRealtime) cleanupRealtime();
    };
  }, [selectedId, activeConversationId, activeChatState, isAdmin, loadThreadDetail, viewingProfile]);

  useEffect(() => {
    if (messages.length > 0 && logEndRef.current && typeof logEndRef.current.scrollIntoView === "function") {
      logEndRef.current.scrollIntoView({ behavior: scrollBehavior(), block: "end" });
    }
  }, [messages.length]);

  const selectThread = (engagementId: string) => {
    holdRead.current = null;
    if (selectedId === engagementId) void loadThreadDetail(engagementId, true);
    setSelectedId(engagementId);
    replace(`/messages?thread=${encodeURIComponent(engagementId)}`, { scroll: false });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !activeThread || activeThread.engagement_id !== selectedId || activeThread.chat_state !== "active" || sending) {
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
      const res = await sendClassMessage(selectedId, trimmed, clientMsgId);
      if (viewerRef.current === viewer && !threads.some(item => item.engagement_id === selectedId)) {
        announceInboxChange();
      }
      if (selectedRef.current !== selectedId || viewerRef.current !== viewer) return;
      pendingClientMsgIdRef.current = null;
      setDraft("");
      setMessages((prev) => {
        if (prev.some((m) => m.id === res.message.id)) return prev;
        return [...prev, res.message];
      });
      setThreads((prev) =>
        prev.map((item) =>
          item.engagement_id === selectedId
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
          : "Không thể gửi tin nhắn lúc này. Nội dung nháp của bạn vẫn được giữ nguyên để thử lại.",
      );
    } finally {
      setSending(false);
    }
  };

  const currentSummary = useMemo(
    () => inboxViewer === viewer
      ? threads.find((t) => t.engagement_id === selectedId) || (activeThread?.engagement_id === selectedId ? activeThread : null)
      : null,
    [activeThread, inboxViewer, threads, selectedId, viewer],
  );
  const applyReceipt = useCallback((receipt: MessagePreferenceResponse) => {
    if (viewerRef.current !== viewer || !receipt.thread) return;
    listSequence.current++;
    const updated = receipt.thread;
    setThreads((prev) => prev.map((item) => item.engagement_id === updated.engagement_id ? updated : item));
  }, [setThreads, viewer]);

  useVisibleThreadReceipt({
    visible: !viewingProfile && !isAdmin && Boolean(selectedId) && !loadingDetail && !actionBusy,
    summary: currentSummary,
    messages,
    end: logEndRef,
    hold: holdRead,
    onReceipt: applyReceipt,
  });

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
        detailSequence.current++;
        listSequence.current++;
        setThreads((prev) => prev.filter((t) => t.engagement_id !== thread.engagement_id));
        if (selectedRef.current === thread.engagement_id) {
          setActiveThread(null);
          setMessages([]);
          setDraft("");
          setSelectedId(null);
          replace("/messages", { scroll: false });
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
    if (!selectedId || !message.is_mine || message.conversation_id !== currentSummary?.conversation_id || actionBusy) return false;
    setActionBusy(true);
    setActionError("");
    try {
      await hideOwnMessage(selectedId, message.id);
      if (viewerRef.current !== viewer) return false;
      if (selectedRef.current === selectedId) {
        setMessages((prev) => prev.filter((item) => item.id !== message.id));
        void loadThreadDetail(selectedId, true);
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

  // Strict NFR-11 Admin privacy block (zero API calls, clear message)
  if (isAdmin) {
    return (
      <div className="py-5 space-y-4">
        <div className="rounded-xl border border-[var(--error-line)] bg-[var(--error-bg)] p-6 text-center space-y-3 max-w-2xl mx-auto">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[var(--error-line)] bg-white text-[var(--error)]">
            <ShieldAlert className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-xl font-bold text-[var(--ink)]">
            Không có quyền truy cập tin nhắn riêng tư
          </h1>
          <p className="text-sm text-[var(--muted)]">
            Quản trị viên không có quyền xem hoặc tham gia cuộc trò chuyện riêng tư giữa Người học và Gia sư. Mọi bằng chứng tranh chấp cần được gửi qua kênh Hỗ trợ &amp; Tranh chấp.
          </p>
          <div className="pt-1">
            <Link href="/admin?view=disputes" className="shared-button">
              Đi tới Tranh chấp và hoàn phí
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (viewingProfile) {
    const identity = inboxViewer === viewer && threadParam
      ? threads.find((item) => item.engagement_id === threadParam && Boolean(item.conversation_id))
      : undefined;
    const back = identity ? `/messages?thread=${encodeURIComponent(identity.engagement_id)}` : "/messages";
    return (
      <div className="mx-auto max-w-xl space-y-4 py-5">
        <Link href={back} className="shared-button secondary inline-flex">
          <ArrowLeft aria-hidden="true" size={16} /> Quay lại tin nhắn
        </Link>
        <h1 className="text-xl font-bold text-[var(--ink)]">Hồ sơ trong cuộc trò chuyện</h1>
        {loadingThreads ? <p role="status">Đang tải…</p>
          : identity ? <CounterpartIdentity thread={identity} />
          : <p className="text-[var(--muted)]">Không có hồ sơ trong cuộc trò chuyện này.</p>}
      </div>
    );
  }

  return (
    <div className="py-4 sm:py-5 space-y-4 tb-page-enter">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-ink">Tin nhắn lớp học</h1>
          <p className="mt-0.5 text-sm text-muted">
            Kênh nhắn tin văn bản giữa Người học và Gia sư được mở sau khi hoàn tất thủ tục đóng phí và giao nhận lớp.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadThreads()}
          className="shared-button secondary"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Làm mới
        </button>
      </div>

      {actionError ? <p role="alert" className="rounded-lg border border-[var(--error-line)] bg-[var(--error-bg)] px-3 py-2 text-sm text-[var(--error)]">{actionError}</p> : null}
      {loadingThreads ? (
        <div className="rounded-xl border border-line bg-surface p-6 text-sm text-muted">
          Đang tải danh sách cuộc trò chuyện…
        </div>
      ) : errorMessage ? (
        <div
          role="alert"
          className="rounded-xl border border-[var(--error-line)] bg-[var(--error-bg)] p-5 space-y-3"
        >
          <p className="text-sm font-bold text-[var(--error)]">{errorMessage}</p>
          <button type="button" onClick={() => void loadThreads()} className="shared-button">
            Thử lại
          </button>
        </div>
      ) : threads.length === 0 && !selectedId ? (
        <div
          data-testid="messages-empty-state"
          className="rounded-xl border border-line bg-surface p-8 text-center space-y-3 max-w-xl mx-auto"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-line bg-soft text-accent">
            <MessageSquare className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-bold text-ink">Bạn chưa có cuộc trò chuyện nào</h2>
          <p className="text-sm text-muted">
            Cuộc trò chuyện sẽ tự động mở ngay khi lớp học hoàn tất thủ tục đóng phí và giao nhận lớp thành công.
          </p>
          <div className="pt-1">
            <Link
              href={role === "tutor" ? "/classes" : "/requests"}
              className="shared-button"
            >
              {role === "tutor" ? "Xem bảng tin lớp" : "Xem yêu cầu học của tôi"}
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] items-stretch gap-4 lg:grid-cols-[minmax(15rem,28%)_minmax(0,1fr)]">
          {/* Left: Thread list */}
          <aside
            aria-label="Danh sách lớp đang trao đổi"
            data-testid="messages-thread-list"
            className={`${currentSummary ? "hidden lg:flex" : "flex"} min-w-0 flex-col gap-3 rounded-[18px] border border-line bg-paper p-3.5`}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-ink">Cuộc trò chuyện</h2>
              <span className="rounded-full border border-line bg-soft px-2.5 py-0.5 text-sm font-semibold text-ink tb-tabular">
                {threads.length} lớp
              </span>
            </div>
            <ul className="space-y-2">
              {threads.map((item) => {
                const isActive = item.engagement_id === selectedId;
                const previewText =
                  item.chat_state === "active"
                    ? item.last_message_preview || "Bắt đầu trao đổi văn bản…"
                    : item.chat_state === "cancelled_deleted"
                    ? "Lớp đã hủy · Dữ liệu trò chuyện đã xóa"
                    : item.chat_state === "locked_disputed"
                    ? "Đang xử lý tranh chấp · Tạm khóa gửi tin"
                    : "Chờ hoàn tất đóng phí giao nhận lớp";
                return (
                  <li key={item.engagement_id} className="tb-thread-row relative">
                    <button
                      type="button"
                      onClick={() => selectThread(item.engagement_id)}
                      aria-current={isActive ? "true" : undefined}
                      className={`tb-tab-btn w-full min-h-[44px] text-left rounded-xl border p-3 space-y-1.5 cursor-pointer ${
                        isActive
                          ? "border-accent bg-soft"
                          : "border-transparent hover:bg-soft"
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          aria-hidden="true"
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-bold text-white"
                        >
                          {getInitials(item.counterpart_name)}
                        </span>
                        <span className="block min-w-0 flex-1">
                          <span className="block truncate text-sm font-bold text-ink">
                            {item.counterpart_name}
                          </span>
                          <span className="block truncate text-sm text-muted">
                            {item.class_code} · {previewText === item.last_message_preview ? previewText : item.class_title}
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
          </aside>

          {/* Right: Active conversation panel */}
          <section
            aria-label="Nội dung cuộc trò chuyện"
            className={`${currentSummary ? "flex" : "hidden lg:flex"} min-h-[min(32rem,85dvh)] min-w-0 flex-col overflow-hidden rounded-[18px] border border-line bg-surface`}
          >
            {currentSummary ? (
              <>
                <header className="tb-chat-conversation-head" data-chat-participant-header>
                  <span className="lg:hidden">
                    <button type="button" aria-label="Quay lại danh sách trò chuyện"
                      onClick={() => { setSelectedId(null); replace("/messages", { scroll: false }); }}
                      className="tb-chat-icon-button">
                      <ArrowLeft size={18} aria-hidden="true" />
                    </button>
                  </span>
                  <CounterpartMenu
                    key={currentSummary.engagement_id}
                    thread={currentSummary}
                    busy={actionBusy}
                    onAction={(action) => handlePreference(currentSummary, action)}
                  />
                </header>

                {loadingDetail ? (
                  <div className="flex-1 grid place-items-center p-6 text-sm text-muted bg-paper">
                    Đang tải lịch sử tin nhắn…
                  </div>
                ) : currentSummary.chat_state === "locked_before_fee" ? (
                  <div
                    data-testid="messages-locked-panel"
                    className="flex-1 flex flex-col items-center justify-center text-center p-6 gap-3 bg-paper max-w-lg mx-auto"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-full border border-amber-200 bg-amber-50 text-amber-800">
                      <Lock className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-bold text-ink">Khung trò chuyện chưa được mở</h3>
                    <p className="text-sm text-muted">
                      Kênh nhắn tin trực tiếp chỉ mở sau khi gia sư hoàn tất thủ tục đóng phí và nhận lớp thành công.
                    </p>
                    <Link
                      href={
                        role === "tutor"
                          ? `/transactions/${currentSummary.engagement_id}`
                          : "/bookings"
                      }
                      className="shared-button"
                    >
                      {role === "tutor" ? "Đi tới Giao dịch lớp học" : "Đi tới Lịch học"}
                    </Link>
                  </div>
                ) : currentSummary.chat_state === "cancelled_deleted" ? (
                  <div
                    data-testid="messages-cancelled-panel"
                    className="flex-1 flex flex-col items-center justify-center text-center p-6 gap-3 bg-paper max-w-lg mx-auto"
                  >
                    <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--error-line)] bg-[var(--error-bg)] text-[var(--error)]">
                      <XCircle className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-bold text-ink">Cuộc trò chuyện đã bị hủy</h3>
                    <p className="text-sm text-muted">
                      Lớp học này đã bị hủy. Kênh trao đổi đã đóng và toàn bộ lịch sử tin nhắn đã được xóa khỏi cơ sở dữ liệu.
                    </p>
                  </div>
                ) : (
                  <>
                    {currentSummary.chat_state === "locked_disputed" && (
                      <div
                        role="status"
                        className="tb-alert-reveal border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900 flex items-center gap-2"
                      >
                        <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>
                          Lớp học đang trong quá trình xử lý tranh chấp. Lịch sử tin nhắn được giữ nguyên ở chế độ chỉ đọc và tạm khóa gửi tin mới.
                        </span>
                      </div>
                    )}

                    <div
                      data-testid="messages-chat-log"
                      role="log"
                      aria-live="polite"
                      className="tb-chat-log flex-1 space-y-3 overflow-y-auto overscroll-contain px-3.5 py-4 sm:px-5 max-h-[460px]"
                    >
                      {messages.length === 0 ? (
                        <p className="text-center text-sm text-muted py-10">
                          Chưa có tin nhắn nào. Hãy gửi lời chào để trao đổi về mục tiêu và lịch học.
                        </p>
                      ) : (
                        messages.filter((m) => m.conversation_id === currentSummary.conversation_id).map((m) => (
                          <div
                            key={m.id}
                            className={`tb-msg-in flex flex-col gap-1 max-w-[85%] sm:max-w-[74%] ${
                              m.is_mine ? "ml-auto items-end" : "mr-auto items-start"
                            }`}
                          >
                            <span className="text-sm font-semibold text-muted">
                              {m.sender_name}
                            </span>
                            <div
                              className={`rounded-2xl border px-3.5 py-2.5 min-w-0 max-w-full text-sm leading-relaxed break-words ${
                                m.is_mine
                                  ? "tb-chat-bubble-out text-ink"
                                  : "tb-chat-bubble-in text-ink"
                              }`}
                            >
                              <ChatMarkdown body={m.body} />
                            </div>
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              <span className="text-sm text-muted tb-tabular">{formatMessageClock24h(m.created_at)}</span>
                              {m.is_mine ? <OwnMessageAction busy={actionBusy} onHide={() => handleHideMessage(m)} /> : null}
                            </div>
                          </div>
                        ))
                      )}
                      <div ref={logEndRef} className="h-px shrink-0" />
                    </div>

                    {currentSummary.chat_state === "active" && (
                      <div data-testid="messages-composer" className="tb-chat-compose-foot space-y-2">
                        {composerError && (
                          <p id="direct-composer-error" role="alert" className="m-0 text-sm font-semibold text-[var(--error)]">{composerError}</p>
                        )}
                        <ChatComposer
                          id="direct-message-input"
                          label="Nhập tin nhắn văn bản"
                          sendLabel="Gửi tin nhắn"
                          value={draft}
                          sending={sending}
                          maxLength={2000}
                          invalid={Boolean(composerError)}
                          describedBy={composerError ? "direct-composer-error direct-composer-limit" : "direct-composer-limit"}
                          onChange={(next) => {
                            setDraft(next);
                            pendingClientMsgIdRef.current = null;
                            if (composerError) setComposerError("");
                          }}
                          onSubmit={handleSubmit}
                        />
                        <div id="direct-composer-limit" className="flex flex-wrap justify-between gap-x-2 px-0.5 text-sm text-muted">
                          <span className="sr-only">Chỉ hỗ trợ tin nhắn văn bản (tối đa 2.000 ký tự).</span>
                          {draft.length >= 1800 ? (
                            <span className="tb-tabular ms-auto">{draft.length.toLocaleString("vi-VN")} / 2.000</span>
                          ) : null}
                        </div>
                      </div>
                    )}
                  </>
                )}
              </>
            ) : <EmptyConversation />}
          </section>
        </div>
      )}
    </div>
  );
}
