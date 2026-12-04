type Entry = { key: string; index: number; url?: string };
type Navigation = EventTarget & {
  currentEntry: Entry | null;
  entries(): Entry[];
  traverseTo(key: string): { committed?: Promise<unknown>; finished: Promise<unknown> };
};
type NavigateEvent = Event & {
  navigationType: string;
  destination: Entry & { sameDocument: boolean; url: string };
};
type Intent = { kind: "href"; href: string } | { kind: "history"; key: string };
type Options = {
  isDirty(): boolean;
  navigate(href: string): void;
  discard(): void;
  prompt(open: boolean): void;
  error(message: string): void;
};

export function installWizardLeaveGuard(options: Options) {
  const nav = (window as unknown as { navigation?: Navigation }).navigation;
  const supported = Boolean(nav?.currentEntry?.key && typeof nav.entries === "function" && typeof nav.traverseTo === "function");
  let disposed = false;
  let bypass = false;
  let original = nav?.currentEntry;
  let pending: Intent | null = null;
  let restoring = false;
  let afterRestore: (() => void) | null = null;
  let trigger: HTMLElement | null = null;
  let restoreTimer: ReturnType<typeof setTimeout> | undefined;
  let restoreVersion = 0;
  let suppressRestoredPop: string | null = null;

  const clearTimer = () => { if (restoreTimer) clearTimeout(restoreTimer); };
  const active = () => !disposed && !bypass && options.isDirty();
  const goToEntry = (key: string) => {
    const current = nav?.currentEntry;
    const target = nav?.entries().find((entry) => entry.key === key);
    if (!current || !target || current.index < 0 || target.index < 0) throw new Error("History entry unavailable");
    const delta = target.index - current.index;
    if (delta !== 0) window.history.go(delta);
  };
  const show = (intent: Intent) => {
    if (pending) return;
    pending = intent;
    trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    options.error("");
    options.prompt(true);
  };
  const restoreFailed = () => {
    clearTimer();
    // Do not silently authorize the pending target or publish again.
    options.error("Chưa khôi phục được trang đang nhập. Vui lòng quay lại trang yêu cầu học trước khi tiếp tục.");
    options.prompt(true);
  };
  const restore = () => {
    if (!nav || !original) return restoreFailed();
    restoring = true;
    const version = ++restoreVersion;
    clearTimer();
    restoreTimer = setTimeout(restoreFailed, 4000);
    const failed = () => { if (restoring && restoreVersion === version) restoreFailed(); };
    // Let the current traversal finish dispatching; nested traversal requests can be dropped.
    const key = original.key;
    setTimeout(() => {
      if (disposed || !restoring || restoreVersion !== version) return;
      try { goToEntry(key); } catch { failed(); }
    }, 0);
  };
  const restored = () => {
    restoring = false;
    restoreVersion++;
    clearTimer();
    suppressRestoredPop = original?.key || null;
    const action = afterRestore;
    afterRestore = null;
    if (action) setTimeout(() => { if (!disposed) action(); }, 0);
    else options.prompt(true);
  };
  const onNavigate = (raw: Event) => {
    const event = raw as NavigateEvent;
    if (!active()) return;
    if (pending && event.navigationType !== "traverse" && event.cancelable) {
      event.preventDefault();
      return;
    }
    if (event.navigationType !== "traverse") return;
    if (restoring && event.destination.key === original?.key) return;
    const current = new URL(window.location.href);
    const target = new URL(event.destination.url);
    if (target.origin !== current.origin || !event.destination.key) return;
    if (event.destination.sameDocument && current.pathname === target.pathname && current.search === target.search) return;
    event.preventDefault();
    if (event.defaultPrevented) {
      show({ kind: "history", key: event.destination.key });
    } else if (event.destination.sameDocument && !pending) {
      event.stopImmediatePropagation();
      pending = { kind: "history", key: event.destination.key };
      trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      // popstate capture restores the original entry before App Router sees it.
    }
  };
  const onPopState = (event: PopStateEvent) => {
    if (disposed || !nav) return;
    if (suppressRestoredPop && nav.currentEntry?.key === suppressRestoredPop) {
      event.stopImmediatePropagation();
      suppressRestoredPop = null;
      return;
    }
    if (!active()) {
      original = nav.currentEntry;
      bypass = false;
      return;
    }
    if (restoring && nav.currentEntry?.key === original?.key) {
      event.stopImmediatePropagation();
      restored();
      return;
    }
    if (pending || restoring) {
      event.stopImmediatePropagation();
      if (!restoring) restore();
    } else original = nav.currentEntry;
  };
  const onClick = (event: MouseEvent) => {
    if (!active() || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const anchor = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
    if (!anchor || anchor.hasAttribute("download") || (anchor.target && anchor.target.toLowerCase() !== "_self")) return;
    const url = new URL(anchor.href, location.href);
    if (url.origin !== location.origin || !["http:", "https:"].includes(url.protocol)) return;
    if (url.pathname === location.pathname && url.search === location.search) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    show({ kind: "href", href: url.pathname + url.search + url.hash });
  };
  const beforeUnload = (event: BeforeUnloadEvent) => {
    if (active()) { event.preventDefault(); event.returnValue = ""; }
  };
  // Track non-traversal changes such as a same-page anchor without adding history.
  const onEntryChange = (event: Event) => {
    const type = (event as Event & { navigationType?: string }).navigationType;
    if (restoring && nav?.currentEntry?.key === original?.key) {
      restored();
      return;
    }
    if (pending?.kind === "history" && active() && type === "traverse") {
      if (!restoring) restore();
      return;
    }
    if (!pending && !restoring && type !== "traverse") {
      original = nav?.currentEntry;
      bypass = false;
    }
  };
  document.addEventListener("click", onClick, true);
  window.addEventListener("beforeunload", beforeUnload);
  window.addEventListener("popstate", onPopState, true);
  nav?.addEventListener("navigate", onNavigate, true);
  nav?.addEventListener("currententrychange", onEntryChange);

  const controller = {
    supported,
    request(href: string) {
      if (!active()) options.navigate(href);
      else show({ kind: "href", href });
    },
    cancel() {
      if (restoring) { afterRestore = () => controller.cancel(); return; }
      pending = null;
      options.error("");
      options.prompt(false);
      const focus = trigger;
      requestAnimationFrame(() => { if (!disposed && focus?.isConnected) focus.focus({ preventScroll: true }); });
    },
    confirm() {
      if (!pending) return;
      if (restoring) { afterRestore = () => controller.confirm(); return; }
      const intent = pending;
      // Bypass before calling router/history: React draft reset is asynchronous.
      bypass = true;
      pending = null;
      options.prompt(false);
      options.discard();
      try {
        if (intent.kind === "href") options.navigate(intent.href);
        else if (nav) {
          const result = nav.traverseTo(intent.key);
          result.committed?.catch(() => {});
          result.finished.then(() => {
            if (!disposed) { bypass = false; original = nav.currentEntry; }
          }, () => {
            if (!disposed) { bypass = false; options.error("Chưa chuyển được trang. Vui lòng thử lại điều hướng."); }
          });
        }
      } catch {
        bypass = false;
        options.error("Chưa chuyển được trang. Vui lòng thử lại điều hướng.");
      }
    },
    allowNavigation(action: () => void) { bypass = true; pending = null; options.prompt(false); action(); },
    dispose() {
      disposed = true;
      pending = null;
      afterRestore = null;
      clearTimer();
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("beforeunload", beforeUnload);
      window.removeEventListener("popstate", onPopState, true);
      nav?.removeEventListener("navigate", onNavigate, true);
      nav?.removeEventListener("currententrychange", onEntryChange);
    },
  };
  return controller;
}
