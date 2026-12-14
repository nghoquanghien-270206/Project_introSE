export type PrivateListKind = "requests" | "applications";

export interface PrivateListScope {
  accountId: string;
  role: "learner" | "tutor";
  sessionGeneration: number;
}

interface CacheEntry<T> {
  kind: PrivateListKind;
  accountId: string;
  role: "learner" | "tutor";
  sessionGeneration: number;
  cachedAt: number;
  items: T[];
}

export const PRIVATE_LIST_CACHE_TTL_MS = 30_000;
const MAX_CACHE_ENTRIES = 24;

// Strictly in-memory only; never persisted to localStorage, sessionStorage, or cookies.
const memoryCache = new Map<string, CacheEntry<unknown>>();

export function buildPrivateListScopeKey(
  kind: PrivateListKind,
  scope: PrivateListScope | null | undefined,
): string | null {
  const accountId = scope?.accountId?.trim();
  if (!scope || !accountId || !Number.isFinite(scope.sessionGeneration)) {
    return null;
  }
  return `${kind}:${accountId}:${scope.role}:${scope.sessionGeneration}`;
}

export function getPrivateListCache<T>(
  kind: PrivateListKind,
  scope: PrivateListScope | null | undefined,
  options: { ttlMs?: number; now?: number } = {},
): T[] | null {
  const key = buildPrivateListScopeKey(kind, scope);
  if (!key || !scope) return null;

  const entry = memoryCache.get(key);
  if (!entry) return null;

  const accountId = scope.accountId.trim();
  if (
    entry.kind !== kind ||
    entry.accountId !== accountId ||
    entry.role !== scope.role ||
    entry.sessionGeneration !== scope.sessionGeneration
  ) {
    memoryCache.delete(key);
    return null;
  }

  const ttlMs = options.ttlMs ?? PRIVATE_LIST_CACHE_TTL_MS;
  const now = options.now ?? Date.now();
  if (ttlMs <= 0 || now < entry.cachedAt || now - entry.cachedAt > ttlMs) {
    memoryCache.delete(key);
    return null;
  }

  return [...(entry.items as T[])];
}

export function setPrivateListCache<T>(
  kind: PrivateListKind,
  scope: PrivateListScope | null | undefined,
  items: readonly T[],
  options: { now?: number } = {},
): void {
  const key = buildPrivateListScopeKey(kind, scope);
  if (!key || !scope) return;

  if (memoryCache.has(key)) {
    memoryCache.delete(key);
  } else if (memoryCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = memoryCache.keys().next().value;
    if (oldestKey !== undefined) {
      memoryCache.delete(oldestKey);
    }
  }

  memoryCache.set(key, {
    kind,
    accountId: scope.accountId.trim(),
    role: scope.role,
    sessionGeneration: scope.sessionGeneration,
    cachedAt: options.now ?? Date.now(),
    items: [...items],
  });
}

export function invalidatePrivateListCache(
  kind?: PrivateListKind,
  scope?: PrivateListScope | null,
): void {
  if (!kind) {
    memoryCache.clear();
    return;
  }
  if (scope !== undefined) {
    const key = buildPrivateListScopeKey(kind, scope);
    if (key) {
      memoryCache.delete(key);
    }
    return;
  }
  for (const [key, entry] of memoryCache.entries()) {
    if (entry.kind === kind) {
      memoryCache.delete(key);
    }
  }
}

export function clearPrivateListCache(): void {
  memoryCache.clear();
}
