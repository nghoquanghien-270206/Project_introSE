export type FloatingChatSelection =
  | { kind: "ai" }
  | { kind: "thread"; threadId: string };

export interface OpenFloatingChatDockDetail {
  selection?: FloatingChatSelection;
}

const EVENT_NAME = "tutorbridge:open-floating-chat-dock";

export function openFloatingChatDock(detail: OpenFloatingChatDockDetail = {}): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<OpenFloatingChatDockDetail>(EVENT_NAME, { detail }));
}

export function subscribeFloatingChatDock(
  listener: (detail: OpenFloatingChatDockDetail) => void,
): () => void {
  if (typeof window === "undefined") return () => {};
  const handler = (event: Event) => {
    const custom = event as CustomEvent<OpenFloatingChatDockDetail>;
    listener(custom.detail ?? {});
  };
  window.addEventListener(EVENT_NAME, handler);
  return () => {
    window.removeEventListener(EVENT_NAME, handler);
  };
}
