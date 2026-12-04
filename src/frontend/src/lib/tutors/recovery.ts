export type RecoveryFlow =
  | "tutor_application"
  | "tutor_profile_save"
  | "tutor_supplement"
  | "admin_decision";

export interface RecoveryRecord<T = unknown> {
  accountId: string;
  flow: RecoveryFlow;
  operationId: string;
  draft: T;
  createdAt: string;
}

const KEY_PREFIX = "tb_tutor_op_recovery_v1:";

export function createOperationId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

function buildKey(accountId: string, flow: RecoveryFlow): string {
  return `${KEY_PREFIX}${accountId}:${flow}`;
}

export function saveRecoveryRecord<T>(
  accountId: string,
  flow: RecoveryFlow,
  operationId: string,
  draft: T
): void {
  if (typeof window === "undefined") return;
  try {
    const record: RecoveryRecord<T> = {
      accountId,
      flow,
      operationId,
      draft,
      createdAt: new Date().toISOString(),
    };
    window.sessionStorage.setItem(buildKey(accountId, flow), JSON.stringify(record));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function loadRecoveryRecord<T>(
  accountId: string,
  flow: RecoveryFlow
): RecoveryRecord<T> | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(buildKey(accountId, flow));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RecoveryRecord<T>;
    if (!parsed || parsed.accountId !== accountId || !parsed.operationId) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearRecoveryRecord(accountId: string, flow: RecoveryFlow): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(buildKey(accountId, flow));
  } catch {
    // Ignore
  }
}

export function clearAllTutorRecoveryState(storage?: Storage): void {
  const target = storage ?? (typeof window !== "undefined" ? window.sessionStorage : undefined);
  if (!target) return;
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < target.length; i += 1) {
      const key = target.key(i);
      if (key && key.startsWith(KEY_PREFIX)) {
        toRemove.push(key);
      }
    }
    for (const key of toRemove) {
      target.removeItem(key);
    }
  } catch {
    // Ignore
  }
}
