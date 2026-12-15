import type {
  GradeLevel,
  PublicClassListResponse,
  PublicClassSummary,
  ScheduleType,
} from "./constants";

export const PUBLIC_CLASS_CACHE_STORAGE_KEY = "tb_classes_public_summary_cache_v1";
export const PUBLIC_CLASS_CACHE_MAX_ENTRIES = 16;
export const PUBLIC_CLASS_CACHE_MAX_ITEMS_PER_ENTRY = 50;
export const PUBLIC_CLASS_CACHE_TTL_MS = 5 * 60 * 1000;

export interface PublicClassCacheFilters {
  subject: string;
  grade: GradeLevel | "";
  area: string;
  scheduleType: ScheduleType | "";
  salaryRange: string;
}

export interface PublicClassCacheScope {
  viewer: string;
  role: string;
  filters: PublicClassCacheFilters;
  page: number;
  pageSize: number;
}

interface PublicClassCacheEntry {
  key: string;
  viewer: string;
  role: string;
  items: PublicClassSummary[];
  total: number;
  page: number;
  pageSize: number;
  storedAt: number;
  lastAccessedAt: number;
}

interface PublicClassCacheStore {
  version: 1;
  activeViewer: string | null;
  entries: PublicClassCacheEntry[];
}

let cacheMutationEpoch = 0;

export function getPublicClassCacheMutationEpoch(): number {
  return cacheMutationEpoch;
}

export function isPrivateClassInvitation(
  item: Partial<PublicClassSummary> | null | undefined,
): boolean {
  return Boolean(item?.is_direct_booking || item?.is_targeted_for_viewer);
}

export function isSafePublicClassSummary(
  item: PublicClassSummary | null | undefined,
): item is PublicClassSummary {
  return Boolean(item && typeof item.id === "string" && item.id.length > 0 && !isPrivateClassInvitation(item));
}

/**
 * Strips any private invitation flags or non-public fields so only public summary
 * data is persisted in sessionStorage.
 */
export function sanitizePublicClassSummary(
  item: PublicClassSummary | null | undefined,
): PublicClassSummary | null {
  if (!isSafePublicClassSummary(item)) {
    return null;
  }

  return {
    id: item.id,
    title: item.title,
    subject: item.subject,
    additional_subjects: Array.isArray(item.additional_subjects)
      ? [...item.additional_subjects]
      : [],
    grade: item.grade,
    learning_mode: item.learning_mode,
    public_street: item.public_street,
    district: item.district,
    public_area: item.public_area,
    schedule_type: item.schedule_type,
    sessions_per_week: item.sessions_per_week,
    session_minutes: item.session_minutes,
    budget: item.budget,
    price_unit: item.price_unit,
    four_week_estimate_vnd: item.four_week_estimate_vnd,
    status: item.status,
    recruitment_paused: Boolean(item.recruitment_paused),
    created_at: item.created_at,
    student_information: item.student_information,
    tutor_requirements: item.tutor_requirements,
    student_notes: item.student_notes,
    schedule_slots: Array.isArray(item.schedule_slots)
      ? item.schedule_slots.map((slot) => ({
          day_of_week: slot.day_of_week,
          start_time: slot.start_time,
          end_time: slot.end_time,
        }))
      : [],
  };
}

function normalizeViewer(viewer: string | null | undefined): string {
  const trimmed = (viewer || "").trim();
  return trimmed || "guest";
}

function normalizeRole(role: string | null | undefined): string {
  const trimmed = (role || "").trim();
  return trimmed || "learner";
}

export function buildPublicClassQueryKey(
  filters: PublicClassCacheFilters,
  page: number,
  pageSize: number,
): string {
  const safePage = Number.isInteger(page) && page >= 1 ? page : 1;
  const safePageSize = Number.isInteger(pageSize) && pageSize >= 1 ? pageSize : 12;
  return JSON.stringify({
    subject: (filters.subject || "").trim(),
    grade: filters.grade || "",
    area: (filters.area || "").trim(),
    scheduleType: filters.scheduleType || "",
    salaryRange: filters.salaryRange || "",
    page: safePage,
    pageSize: safePageSize,
  });
}

export function buildPublicClassCacheKey(scope: PublicClassCacheScope): string {
  return JSON.stringify({
    viewer: normalizeViewer(scope.viewer),
    role: normalizeRole(scope.role),
    query: buildPublicClassQueryKey(scope.filters, scope.page, scope.pageSize),
  });
}

function getSessionStorageSafe(): Storage | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

function createEmptyStore(activeViewer: string | null = null): PublicClassCacheStore {
  return {
    version: 1,
    activeViewer,
    entries: [],
  };
}

function readRawStore(): PublicClassCacheStore | null {
  const storage = getSessionStorageSafe();
  if (!storage) return null;
  try {
    const raw = storage.getItem(PUBLIC_CLASS_CACHE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PublicClassCacheStore> | null;
    if (
      !parsed ||
      parsed.version !== 1 ||
      !Array.isArray(parsed.entries)
    ) {
      storage.removeItem(PUBLIC_CLASS_CACHE_STORAGE_KEY);
      return null;
    }
    return {
      version: 1,
      activeViewer: typeof parsed.activeViewer === "string" ? parsed.activeViewer : null,
      entries: parsed.entries,
    };
  } catch {
    try {
      storage.removeItem(PUBLIC_CLASS_CACHE_STORAGE_KEY);
    } catch {
      // Ignore storage cleanup error
    }
    return null;
  }
}

function writeRawStore(store: PublicClassCacheStore): void {
  const storage = getSessionStorageSafe();
  if (!storage) return;

  const trimmedEntries = [...store.entries]
    .sort((a, b) => a.lastAccessedAt - b.lastAccessedAt)
    .slice(-PUBLIC_CLASS_CACHE_MAX_ENTRIES);

  const payload: PublicClassCacheStore = {
    version: 1,
    activeViewer: store.activeViewer,
    entries: trimmedEntries,
  };

  try {
    storage.setItem(PUBLIC_CLASS_CACHE_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Retry with only the newest entry on quota pressure; fail silently if blocked.
    try {
      const minimal: PublicClassCacheStore = {
        version: 1,
        activeViewer: store.activeViewer,
        entries: trimmedEntries.slice(-1),
      };
      storage.setItem(PUBLIC_CLASS_CACHE_STORAGE_KEY, JSON.stringify(minimal));
    } catch {
      try {
        storage.removeItem(PUBLIC_CLASS_CACHE_STORAGE_KEY);
      } catch {
        // Ignore storage error
      }
    }
  }
}

function isExpiredEntry(entry: PublicClassCacheEntry, now: number): boolean {
  if (!Number.isFinite(entry.storedAt) || !Number.isFinite(entry.lastAccessedAt)) {
    return true;
  }
  if (entry.storedAt > now + 60_000) {
    return true;
  }
  return now - entry.storedAt > PUBLIC_CLASS_CACHE_TTL_MS;
}

export function clearPublicClassCache(): void {
  cacheMutationEpoch += 1;
  const storage = getSessionStorageSafe();
  if (!storage) return;
  try {
    storage.removeItem(PUBLIC_CLASS_CACHE_STORAGE_KEY);
  } catch {
    // Ignore restricted storage errors
  }
}

export function reconcilePublicClassCacheViewer(viewer: string): void {
  const normalized = normalizeViewer(viewer);
  const store = readRawStore();
  if (!store) return;
  if (store.activeViewer !== null && store.activeViewer !== normalized) {
    clearPublicClassCache();
  }
}

export function readPublicClassCache(
  scope: PublicClassCacheScope,
  now: number = Date.now(),
): { items: PublicClassSummary[]; total: number; storedAt: number } | null {
  const viewer = normalizeViewer(scope.viewer);
  const role = normalizeRole(scope.role);
  const key = buildPublicClassCacheKey(scope);
  const store = readRawStore();
  if (!store) return null;

  if (store.activeViewer !== null && store.activeViewer !== viewer) {
    clearPublicClassCache();
    return null;
  }

  let dirty = false;
  const validEntries: PublicClassCacheEntry[] = [];
  for (const entry of store.entries) {
    if (!entry || typeof entry.key !== "string" || isExpiredEntry(entry, now)) {
      dirty = true;
      continue;
    }
    validEntries.push(entry);
  }

  const matched = validEntries.find(
    (entry) => entry.key === key && entry.viewer === viewer && entry.role === role,
  );
  if (!matched) {
    if (dirty) {
      writeRawStore({ ...store, entries: validEntries });
    }
    return null;
  }

  if (!Array.isArray(matched.items)) {
    writeRawStore({
      ...store,
      entries: validEntries.filter((entry) => entry.key !== key),
    });
    return null;
  }

  const safeItems: PublicClassSummary[] = [];
  for (const rawItem of matched.items) {
    const sanitized = sanitizePublicClassSummary(rawItem);
    if (!sanitized) {
      // Never serve an entry that contains a private invitation or malformed item.
      writeRawStore({
        ...store,
        entries: validEntries.filter((entry) => entry.key !== key),
      });
      return null;
    }
    safeItems.push(sanitized);
  }

  matched.lastAccessedAt = now;
  writeRawStore({
    version: 1,
    activeViewer: viewer,
    entries: validEntries,
  });

  const safeTotal = Number.isFinite(matched.total)
    ? Math.max(safeItems.length, matched.total)
    : safeItems.length;

  return {
    items: safeItems,
    total: safeTotal,
    storedAt: matched.storedAt,
  };
}

export function writePublicClassCache(
  scope: PublicClassCacheScope,
  response: PublicClassListResponse,
  now: number = Date.now(),
): void {
  if (!getSessionStorageSafe()) return;

  const viewer = normalizeViewer(scope.viewer);
  const role = normalizeRole(scope.role);
  const key = buildPublicClassCacheKey(scope);
  const rawItems = Array.isArray(response.items) ? response.items : [];

  let privateCount = 0;
  const safeItems: PublicClassSummary[] = [];
  for (const item of rawItems) {
    const sanitized = sanitizePublicClassSummary(item);
    if (!sanitized) {
      privateCount += 1;
      continue;
    }
    if (safeItems.length < PUBLIC_CLASS_CACHE_MAX_ITEMS_PER_ENTRY) {
      safeItems.push(sanitized);
    }
  }

  const existingStore = readRawStore();
  const store =
    existingStore && (existingStore.activeViewer === null || existingStore.activeViewer === viewer)
      ? existingStore
      : createEmptyStore(viewer);

  const retainedEntries = store.entries.filter(
    (entry) => entry && typeof entry.key === "string" && entry.key !== key && !isExpiredEntry(entry, now),
  );

  if (privateCount > 0 && safeItems.length === 0) {
    // Avoid storing a misleading 0-item cache entry when the page only had private invitations.
    writeRawStore({
      version: 1,
      activeViewer: viewer,
      entries: retainedEntries,
    });
    return;
  }

  const rawTotal = Number.isFinite(response.total) ? response.total : safeItems.length;
  const safeTotal =
    privateCount > 0
      ? Math.max(safeItems.length, rawTotal - privateCount)
      : Math.max(safeItems.length, rawTotal);

  retainedEntries.push({
    key,
    viewer,
    role,
    items: safeItems,
    total: safeTotal,
    page: Number.isInteger(scope.page) && scope.page >= 1 ? scope.page : 1,
    pageSize: Number.isInteger(scope.pageSize) && scope.pageSize >= 1 ? scope.pageSize : 12,
    storedAt: now,
    lastAccessedAt: now,
  });

  writeRawStore({
    version: 1,
    activeViewer: viewer,
    entries: retainedEntries,
  });
}
