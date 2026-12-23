"use client";

import { useEffect, useRef, useState } from "react";
import { installWizardLeaveGuard } from "./wizardLeaveGuard";

export function useWizardLeaveGuard(options: {
  dirty: boolean;
  active: boolean;
  accountId: string | undefined;
  navigate(href: string): void;
  discard(): void;
}) {
  const latest = useRef(options);
  latest.current = options;
  const guard = useRef<ReturnType<typeof installWizardLeaveGuard> | null>(null);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const [supported, setSupported] = useState<boolean | null>(null);

  useEffect(() => {
    setOpen(false);
    setError("");
    if (!options.active || !options.accountId) return;
    const accountId = options.accountId;
    const current = installWizardLeaveGuard({
      isDirty: () => latest.current.active && latest.current.accountId === accountId && latest.current.dirty,
      navigate: (href) => latest.current.navigate(href),
      discard: () => latest.current.discard(),
      prompt: setOpen,
      error: setError,
    });
    guard.current = current;
    setSupported(current.supported);
    return () => { current.dispose(); guard.current = null; };
  }, [options.active, options.accountId]);

  return {
    open, error, supported,
    request: (href: string) => guard.current?.request(href),
    cancel: () => guard.current?.cancel(),
    confirm: () => guard.current?.confirm(),
    allowNavigation: (action: () => void) => guard.current ? guard.current.allowNavigation(action) : action(),
  };
}
