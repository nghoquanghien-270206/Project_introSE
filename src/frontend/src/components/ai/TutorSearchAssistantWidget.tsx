"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageSquare, RotateCcw, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { SignInRequired } from "@/components/auth/SignInRequired";
import { AvatarImage } from "@/components/ui/AvatarImage";
import { createLatestRequestController, isAbortError } from "@/lib/tutors/requestRace";
import { AssistantApiError, sendAssistantMessage } from "@/lib/ai/api";
import {
  clearAssistantSession,
  readAssistantSession,
  resetAssistantSessionForTests,
  writeAssistantSession,
  type ChatTranscriptMessage,
} from "@/lib/ai/session";
import {
  buildFilterHandoffUrl,
  formatAssistantApplicantGroup,
  formatAssistantGender,
  formatUnsupportedPrefillNotice,
  getInitials,
  shouldHideAssistantWidget,
  validateAssistantMessage,
  type AssistantContext,
} from "@/lib/ai/types";
import { ChatMarkdown } from "@/components/messages/ChatMarkdown";
import { ChatComposer } from "@/components/messages/ChatComposer";
import "./assistant-motion.css";

const QUICK_PROMPTS = [
  { label: "Tìm sinh viên dạy Toán lớp 9", prompt: "Tìm sinh viên dạy Toán lớp 9" },
  { label: "Tiếng Anh lớp 6", prompt: "Tiếng Anh lớp 6" },
  { label: "Phí môi giới áp dụng thế nào?", prompt: "Phí môi giới áp dụng thế nào?" },
];

const INITIAL_ASSISTANT_MESSAGE: ChatTranscriptMessage = {
  id: "welcome",
  role: "assistant",
  text: "Chào bạn! Bạn muốn gia sư là sinh viên, giáo viên hay cả hai? Bạn cần học môn nào, lớp mấy, hoặc muốn hỏi chính sách gì?",
};

const SUPPORT_FALLBACK = "/support/new";

function safeSupportUrl(raw?: string | null): string {
  if (!raw || raw.includes("\\")) return SUPPORT_FALLBACK;
  try {
    const base = "https://tutorbridge.local";
    const u = new URL(raw, base);
    if (u.origin === base && u.pathname.startsWith("/support/")) return u.pathname + u.search;
  } catch {
    /* fallback to default support route */
  }
  return SUPPORT_FALLBACK;
}



export { resetAssistantSessionForTests };

export function TutorAssistantConversationPane(props: {
  embedded?: boolean;
  onClose?: () => void;
  onNavigateAway?: () => void;
  onRequireSignIn?: (nextUrl: string) => void;
  inputRef?: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const { user, profile } = useAuth();
  const ownerId = user?.id ?? profile?.id ?? "guest";
  return <AssistantConversationBody key={ownerId} ownerId={ownerId} {...props} />;
}

function AssistantConversationBody({
  ownerId,
  embedded = false,
  onClose,
  onNavigateAway,
  onRequireSignIn,
  inputRef: externalInputRef,
}: {
  ownerId: string;
  embedded?: boolean;
  onClose?: () => void;
  onNavigateAway?: () => void;
  onRequireSignIn?: (nextUrl: string) => void;
  inputRef?: React.RefObject<HTMLTextAreaElement | null>;
}) {
  const { user, profile, mode, isAdmin, isLoading } = useAuth();
  const signedIn = Boolean(user || profile);

  const initialSnapshot = readAssistantSession(ownerId);
  const [messages, setMessages] = useState<ChatTranscriptMessage[]>(
    () => initialSnapshot?.messages ?? [INITIAL_ASSISTANT_MESSAGE],
  );
  const [context, setContext] = useState<AssistantContext>(
    () => initialSnapshot?.context ?? {},
  );
  const [areaAmbiguous, setAreaAmbiguous] = useState<boolean>(
    () => initialSnapshot?.areaAmbiguous ?? false,
  );
  const [input, setInput] = useState(() => initialSnapshot?.lastFailedText ?? "");
  const [inputError, setInputError] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(
    () => initialSnapshot?.statusError ?? null,
  );
  const [lastFailedText, setLastFailedText] = useState<string | null>(
    () => initialSnapshot?.lastFailedText ?? null,
  );
  const [sending, setSending] = useState(false);
  const [pendingSupportUrl, setPendingSupportUrl] = useState<string | null>(null);

  const requestCtrlRef = useRef(createLatestRequestController());
  const logRef = useRef<HTMLDivElement | null>(null);
  const internalInputRef = useRef<HTMLTextAreaElement | null>(null);
  const inputRef = externalInputRef ?? internalInputRef;

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [messages, sending]);



  useEffect(() => {
    if (isLoading || isAdmin || mode === "tutor" || sending) return;
    writeAssistantSession({
      ownerId,
      messages,
      context,
      areaAmbiguous,
      statusError,
      lastFailedText,
    });
  }, [isLoading, isAdmin, mode, sending, ownerId, messages, context, areaAmbiguous, statusError, lastFailedText]);

  useEffect(() => {
    const ctrl = requestCtrlRef.current;
    return () => ctrl.abort();
  }, []);

  if (isLoading || isAdmin || mode === "tutor") {
    return null;
  }

  const filterHandoffUrl = buildFilterHandoffUrl(context);
  const prefillNotice = formatUnsupportedPrefillNotice(context);
  const closeAfterNav = () => {
    onNavigateAway?.();
    onClose?.();
  };

  const submitQuery = async (rawText: string, { appendUser = true }: { appendUser?: boolean } = {}) => {
    if (sending) return;
    const { trimmed, error } = validateAssistantMessage(rawText);
    if (error || !trimmed) {
      setInputError(error);
      inputRef.current?.focus();
      return;
    }

    setInputError(null);
    setStatusError(null);
    setLastFailedText(null);
    setInput("");

    if (appendUser) {
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, role: "user", text: trimmed },
      ]);
    }

    if (trimmed === "Bỏ lọc khu vực") {
      setAreaAmbiguous(false);
    }

    const { requestId, signal } = requestCtrlRef.current.begin();
    setSending(true);

    try {
      const res = await sendAssistantMessage(
        { message: trimmed, context },
        { signal }
      );
      if (!requestCtrlRef.current.isCurrent(requestId)) return;

      const nextCriteria = res.criteria ?? {};
      setContext(nextCriteria);
      setAreaAmbiguous(
        res.status === "clarify" &&
          !nextCriteria.teaching_area &&
          /khu vực|quận|huyện|thành phố|bỏ lọc khu vực/i.test(res.reply || ""),
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          role: "assistant",
          text: res.reply,
          tutors: res.tutors,
          unfilteredNote: res.unfiltered_preferences_note,
          handoff: res.handoff,
        },
      ]);
    } catch (err) {
      if (isAbortError(err) || !requestCtrlRef.current.isCurrent(requestId)) return;
      if (err instanceof AssistantApiError) {
        if (err.criteria) {
          setContext(err.criteria);
        }
        setStatusError(err.message);
      } else {
        setStatusError("Mình chưa xử lý được yêu cầu lúc này. Bạn thử lại sau một chút nhé, hoặc bấm Dùng bộ lọc để tiếp tục tìm gia sư.");
      }
      setLastFailedText(trimmed);
      setInput(trimmed);
    } finally {
      if (requestCtrlRef.current.isCurrent(requestId)) {
        setSending(false);
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (sending) return;
    void submitQuery(input, { appendUser: true });
  };

  const handleReset = () => {
    requestCtrlRef.current.abort();
    clearAssistantSession();
    setSending(false);
    setContext({});
    setAreaAmbiguous(false);
    setMessages([INITIAL_ASSISTANT_MESSAGE]);
    setInput("");
    setInputError(null);
    setStatusError(null);
    setLastFailedText(null);
    setPendingSupportUrl(null);
    inputRef.current?.focus();
  };

  return (
    <div className="flex flex-1 min-h-0 flex-col overflow-y-auto bg-[var(--surface)]">
      {embedded ? (
        <div className="flex min-w-0 shrink-0 items-center justify-between gap-2 border-b border-[var(--line)] bg-[var(--surface)] px-3.5 py-2.5 sm:px-4">
          <div className="min-w-0">
            <p className="text-sm font-bold text-[var(--ink)] truncate">Trợ lý AI TutorBridge</p>
            <p className="text-sm text-[var(--muted)] truncate">Tìm gia sư phù hợp &amp; giải đáp chính sách</p>
          </div>
          <span className="shrink-0 rounded-full border border-[var(--gold-line)] bg-[var(--warm)] px-2 py-0.5 text-sm font-bold text-[#734b00]">
            Đã ghim
          </span>
        </div>
      ) : null}

      <div
        ref={logRef}
        role="log"
        aria-live="polite"
        className="tb-chat-log flex-1 min-h-[4rem] overflow-y-auto px-3.5 py-3.5 space-y-3 overscroll-contain sm:px-4"
      >
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`tb-msg-in max-w-[92%] rounded-2xl border px-3.5 py-2.5 text-sm leading-relaxed break-words ${
              msg.role === "user"
                ? "tb-chat-bubble-out ml-auto text-[var(--ink)]"
                : "tb-chat-bubble-in mr-auto text-[var(--ink)]"
            }`}
          >
            <strong className="mb-1 block text-sm font-bold text-[var(--muted)]">
              {msg.role === "user" ? "Bạn" : "Trợ lý"}
            </strong>
            <ChatMarkdown body={msg.text} />

            {msg.unfilteredNote && (
              <p className="mt-2 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1.5 text-sm text-[var(--muted)]">
                {msg.unfilteredNote}
              </p>
            )}

            {msg.tutors && msg.tutors.length > 0 && (
              <div className="mt-2.5 space-y-2">
                {msg.tutors.slice(0, 3).map((tutor) => (
                  <Link
                    key={tutor.profile_id}
                    href={tutor.profile_url}
                    onClick={closeAfterNav}
                    className="tb-card-hover flex min-h-[44px] items-center gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface)] p-2.5 hover:border-[var(--accent)] hover:bg-[var(--soft)]"
                  >
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full border border-[var(--line)] bg-[var(--soft)] grid place-items-center text-sm font-bold text-[var(--accent)]">
                      <AvatarImage
                        src={tutor.avatar_url || undefined}
                        alt={tutor.display_name}
                        fallback={getInitials(tutor.display_name)}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-[var(--accent)] underline">
                        {tutor.display_name}
                      </p>
                      <p className="text-sm text-[var(--muted)]">
                        {formatAssistantGender(tutor.gender)} ·{" "}
                        {formatAssistantApplicantGroup(tutor.applicant_group)}
                      </p>
                    </div>
                  </Link>
                ))}
              </div>
            )}

            {msg.handoff?.support_url && (() => {
              const supportUrl = safeSupportUrl(msg.handoff.support_url);
              return (
                <div className="mt-2 pt-1">
                  {signedIn ? (
                    <Link
                      href={supportUrl}
                      onClick={closeAfterNav}
                      className="text-sm font-bold text-[var(--accent)] underline"
                    >
                      Mở kênh Hỗ trợ
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (onRequireSignIn) {
                          onRequireSignIn(supportUrl);
                          return;
                        }
                        setPendingSupportUrl(supportUrl);
                      }}
                      className="text-sm font-bold text-[var(--accent)] underline cursor-pointer"
                    >
                      Mở kênh Hỗ trợ
                    </button>
                  )}
                </div>
              );
            })()}
          </div>
        ))}

        {sending && (
          <div className="tb-msg-in mr-auto rounded-2xl border border-[var(--line)] bg-[var(--soft)] px-3.5 py-2 text-sm text-[var(--muted)]">
            Đang xử lý yêu cầu…
          </div>
        )}
      </div>

      <div className="tb-chat-compose-foot shrink-0 space-y-2">
        <div className="flex gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q.label}
              type="button"
              disabled={sending}
              onClick={() => void submitQuery(q.prompt, { appendUser: true })}
              className="tb-tab-btn max-w-full shrink-0 min-h-[44px] sm:min-h-[36px] whitespace-normal break-words rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-1 text-sm font-bold text-[var(--ink)] hover:border-[var(--accent)] disabled:opacity-50"
            >
              {q.label}
            </button>
          ))}
        </div>

        <ChatComposer
          id="tutor-assistant-input"
          label="Nhắn cho trợ lý"
          sendLabel="Gửi tin nhắn trợ lý"
          inputRef={inputRef}
          value={input}
          sending={sending}
          invalid={Boolean(inputError)}
          describedBy={inputError ? "tutor-assistant-input-error" : undefined}
          onChange={(next) => {
            setInput(next);
            if (inputError) setInputError(null);
          }}
          onSubmit={handleSubmit}
        />

        {inputError && (
          <p id="tutor-assistant-input-error" role="alert" className="m-0 text-sm font-bold text-[var(--error)]">
            {inputError}
          </p>
        )}

        {statusError && (
          <div
            role="alert"
            className="rounded-lg border border-[var(--error-line)] bg-[var(--error-bg)] px-2.5 py-2 text-sm text-[var(--error)] space-y-1.5"
          >
            <p className="m-0">{statusError}</p>
            <div className="flex flex-wrap items-center gap-3">
              {lastFailedText && (
                <button
                  type="button"
                  onClick={() => void submitQuery(lastFailedText, { appendUser: false })}
                  className="inline-flex items-center gap-1 font-bold underline"
                >
                  <RotateCcw size={12} aria-hidden="true" />
                  Thử lại
                </button>
              )}
              <Link
                href={filterHandoffUrl}
                onClick={closeAfterNav}
                className="font-bold text-[var(--accent)] underline"
              >
                Dùng bộ lọc
              </Link>
            </div>
          </div>
        )}

        {prefillNotice && (
          <p className="m-0 text-sm leading-snug text-[var(--muted)]">
            {prefillNotice}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <Link
            href={filterHandoffUrl}
            onClick={closeAfterNav}
            className="font-bold text-[var(--accent)] underline"
          >
            Dùng bộ lọc
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            {(Boolean(context.teaching_area) || areaAmbiguous) && (
              <button
                type="button"
                disabled={sending}
                onClick={() => void submitQuery("Bỏ lọc khu vực", { appendUser: true })}
                className="font-bold text-[var(--accent)] underline disabled:opacity-50"
              >
                Bỏ lọc khu vực
              </button>
            )}
            <button
              type="button"
              onClick={handleReset}
              className="font-bold text-[var(--accent)] underline"
            >
              Bắt đầu lại
            </button>
          </div>
        </div>
      </div>

      {pendingSupportUrl && !signedIn ? (
        <SignInRequired
          action="gửi yêu cầu hỗ trợ và hoàn tiền"
          next={pendingSupportUrl}
          onClose={() => setPendingSupportUrl(null)}
        />
      ) : null}
    </div>
  );
}

export function TutorSearchAssistantWidget() {
  const { mode, isAdmin, isLoading } = useAuth();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const launcherRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      inputRef.current?.focus();
    } else if (wasOpenRef.current) {
      wasOpenRef.current = false;
      launcherRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  if (shouldHideAssistantWidget({ isLoading, isAdmin, mode, pathname })) {
    return null;
  }

  return (
    <>
      {!open && (
        <button
          ref={launcherRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-controls="tutor-assistant-widget"
          aria-expanded={false}
          className="fixed right-3 bottom-3 sm:right-5 sm:bottom-5 z-50 inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-white shadow-lg transition-colors hover:bg-[var(--accent-hover)] focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)]"
        >
          <MessageSquare size={18} aria-hidden="true" />
          <span>Trợ lý tìm gia sư</span>
        </button>
      )}

      {open && (
        <section
          id="tutor-assistant-widget"
          aria-label="Trò chuyện với trợ lý tìm gia sư"
          className="assistant-panel-rise fixed right-2.5 bottom-2.5 sm:right-5 sm:bottom-5 z-50 flex h-[580px] max-h-[calc(100dvh-32px)] w-[420px] flex-col overflow-hidden rounded-[18px] border border-[var(--line)] bg-[var(--surface)] shadow-2xl max-md:w-[calc(100vw-20px)] max-md:h-[min(580px,calc(100dvh-24px))] max-md:max-w-[calc(100vw-20px)]"
        >
          <div className="flex items-center justify-between gap-3 border-b border-[var(--line)] bg-[var(--surface)] px-3.5 py-2 text-[var(--ink)]">
            <h2 className="m-0 text-base font-bold text-[var(--ink)]">Trợ lý tìm gia sư</h2>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Đóng khung chat"
              className="tb-chat-icon-button"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <TutorAssistantConversationPane embedded={false} onClose={() => setOpen(false)} inputRef={inputRef} />
        </section>
      )}
    </>
  );
}
