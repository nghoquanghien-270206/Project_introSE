import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const ts = require(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../node_modules/typescript"));
const FRONTEND_SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src");

function loadTsModule(relPath, customMocks = {}) {
  const fullPath = path.join(FRONTEND_SRC, relPath);
  const source = fs.readFileSync(fullPath, "utf8");
  const compiled = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React },
  }).outputText;

  const mod = { exports: {} };
  const localRequire = (spec) => {
    if (customMocks[spec]) return customMocks[spec];
    if (spec.startsWith("@/")) {
      const subRel = `${spec.slice(2)}.ts`;
      return loadTsModule(subRel, customMocks);
    }
    return require(spec);
  };
  const fn = new Function("exports", "require", "module", "__filename", "__dirname", compiled);
  fn(mod.exports, localRequire, mod, fullPath, path.dirname(fullPath));
  return mod.exports;
}

const formatters = loadTsModule("lib/formatters.ts");
const statusUi = loadTsModule("lib/insuranceStatus.ts");

test("formatters: VND formatting & 1,000 VND half-up rounding preview", () => {
  assert.equal(formatters.formatVnd(960000), "960.000 ₫");
  assert.equal(formatters.formatVnd(0), "0 ₫");
  assert.equal(formatters.previewRoundedThousandVnd(612500), 613000);
  assert.equal(formatters.previewRoundedThousandVnd(612499), 612000);
  assert.equal(formatters.previewRoundedThousandVnd(999999, 960000), 960000);
});

test("formatters: Vietnamese dates and ICT (UTC+7) formatting", () => {
  assert.equal(formatters.formatVnDate("2026-12-03"), "03/12/2026");
  // 2026-12-02T17:30:00Z === 2026-12-03 00:30 (UTC+7)
  assert.equal(formatters.formatVnDateTimeIct("2026-12-02T17:30:00Z"), "03/12/2026 · 00:30");
});

test("insuranceStatus: pure Vietnamese labels without UC IDs or raw developer enums", () => {
  const maps = [
    statusUi.ENGAGEMENT_STATUS_UI,
    statusUi.PAYMENT_STATUS_UI,
    statusUi.LEDGER_STATUS_UI,
    statusUi.DEPOSIT_STATUS_UI,
    statusUi.TICKET_STATUS_UI,
    statusUi.PAYOUT_STATUS_UI,
    statusUi.EXCEPTION_DISPOSITION_UI,
    statusUi.REFERRAL_STATUS_UI,
  ];
  for (const map of maps) {
    for (const meta of Object.values(map)) {
      assert.equal(/UC-\d+|FR-\d+/i.test(meta.label), false, `Exposed developer code in label: ${meta.label}`);
      assert.ok(meta.label.length > 0);
    }
  }
  assert.equal(statusUi.getStatusUi(statusUi.ENGAGEMENT_STATUS_UI, "assigned").variant, "success");
  assert.equal(statusUi.getStatusUi(statusUi.TICKET_STATUS_UI, "awaiting_evidence").label, "Cần bổ sung");
  assert.equal(statusUi.getStatusUi(statusUi.REFERRAL_STATUS_UI, "pending").label, "Chờ xem xét tạm ngưng");
  assert.equal(statusUi.getStatusUi(statusUi.REFERRAL_STATUS_UI, "pending").variant, "warning");
  assert.equal(statusUi.getStatusUi(statusUi.REFERRAL_STATUS_UI, "suspended").label, "Đã tạm ngưng");
  assert.equal(statusUi.getStatusUi(statusUi.REFERRAL_STATUS_UI, "suspended").variant, "error");
  assert.equal(statusUi.getStatusUi(statusUi.REFERRAL_STATUS_UI, "dismissed").label, "Không tạm ngưng");
  assert.equal(statusUi.getStatusUi(statusUi.REFERRAL_STATUS_UI, "dismissed").variant, "neutral");
  assert.deepEqual(statusUi.getObligationStatusUi("postpaid_deposit", "paid"), {
    label: "Đã nộp tiền cọc",
    variant: "success",
  });
  assert.deepEqual(statusUi.getObligationStatusUi("prepaid_fee", "paid"), {
    label: "Đã thanh toán phí môi giới",
    variant: "success",
  });
});

test("apiClient: session generation invalidates stale requests & network failures classify as outcome_unknown", async () => {
  let rejectFetch;
  const mockSupabase = {
    isSupabaseConfigured: false,
    supabase: { auth: { getSession: async () => ({ data: { session: null } }) } },
  };
  const apiClient = loadTsModule("lib/apiClient.ts", { "@/lib/supabase": mockSupabase });

  const op1 = apiClient.createOperationId();
  const op2 = apiClient.createOperationId();
  assert.notEqual(op1, op2);
  assert.match(op1, /^[0-9a-f-]{36}$/i);

  const originalFetch = globalThis.fetch;
  try {
    // 1) Network drop on unchanged session -> outcome_unknown
    globalThis.fetch = async () => {
      throw new TypeError("Failed to fetch");
    };
    const g1 = apiClient.getApiSessionGeneration();
    await assert.rejects(
      () => apiClient.apiFetch("/api/transactions", { token: "tok", expectedGeneration: g1 }),
      (err) => err.kind === "outcome_unknown",
    );

    // 2) Auth session bump while request is in-flight -> session_changed
    globalThis.fetch = () =>
      new Promise((_, reject) => {
        rejectFetch = reject;
      });
    const pending = apiClient.apiFetch("/api/transactions", { token: "tok", expectedGeneration: apiClient.getApiSessionGeneration() });
    apiClient.bumpApiSessionGeneration();
    rejectFetch(new Error("aborted"));
    await assert.rejects(
      () => pending,
      (err) => err.kind === "session_changed",
    );

    // 3) Structured tutor_profiles api_error detail { code, message, field_errors } for 409 & 422
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          detail: {
            code: "ALREADY_SUSPENDED",
            message: "Gia sư hiện đang ở trạng thái tạm ngưng.",
            field_errors: {},
          },
        }),
        { status: 409, headers: { "Content-Type": "application/json" } },
      );
    await assert.rejects(
      () => apiClient.apiFetch("/api/tutors/admin/suspension-referrals", { method: "POST", token: "tok" }),
      (err) =>
        err.kind === "conflict" &&
        err.code === "ALREADY_SUSPENDED" &&
        err.message === "Gia sư hiện đang ở trạng thái tạm ngưng.",
    );

    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          detail: {
            code: "INVALID_REFERRAL_TARGET",
            message: "Gia sư được đề xuất không khớp với lớp của khiếu nại này.",
            field_errors: {},
          },
        }),
        { status: 422, headers: { "Content-Type": "application/json" } },
      );
    await assert.rejects(
      () => apiClient.apiFetch("/api/tutors/admin/suspension-referrals", { method: "POST", token: "tok" }),
      (err) =>
        err.kind === "validation" &&
        err.code === "INVALID_REFERRAL_TARGET" &&
        err.message === "Gia sư được đề xuất không khớp với lớp của khiếu nại này.",
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("AuthContext invalidates real API requests on account switch and sign-out", async () => {
  const effects = [];
  let authEvent;
  const react = {
    createElement: (type, props, ...children) => ({ type, props: { ...props, children } }),
    createContext: () => ({ Provider: "provider" }),
    useState: (initial) => [initial, () => {}],
    useRef: (current) => ({ current }),
    useCallback: (fn) => fn,
    useEffect: (fn) => effects.push(fn),
  };
  const supabaseMock = { isSupabaseConfigured: true, supabase: { auth: {
    getSession: async () => ({ data: { session: null } }),
    onAuthStateChange: (fn) => { authEvent = fn; return { data: { subscription: { unsubscribe() {} } } }; },
    signOut: async () => ({ error: null }),
  } } };
  const api = loadTsModule("lib/apiClient.ts", { "@/lib/supabase": supabaseMock });
  const auth = loadTsModule("context/AuthContext.tsx", {
    react: { ...react, default: react }, "@/lib/supabase": supabaseMock, "@/lib/apiClient": api,
  });
  const tree = auth.AuthProvider({ children: null });
  effects.forEach((effect) => effect());
  await Promise.resolve();
  const originalFetch = globalThis.fetch;
  let complete;
  globalThis.fetch = async (url) => url.includes("/api/auth/me")
    ? new Response(JSON.stringify({ id: "account", active_role: "tutor" }))
    : new Promise((resolve) => { complete = resolve; });
  try {
    await authEvent("SIGNED_IN", { user: { id: "A" }, access_token: "token-A" });
    const first = api.apiFetch("/api/transactions", { token: "token-A" });
    await authEvent("SIGNED_IN", { user: { id: "B" }, access_token: "token-B" });
    complete(new Response(JSON.stringify({ private: "A" })));
    await assert.rejects(first, (err) => err.kind === "session_changed");
    const second = api.apiFetch("/api/transactions", { token: "token-B" });
    await tree.props.value.signOut();
    complete(new Response(JSON.stringify({ private: "B" })));
    await assert.rejects(second, (err) => err.kind === "session_changed");
    const before = api.getApiSessionGeneration();
    await authEvent("SIGNED_OUT", null);
    assert.ok(api.getApiSessionGeneration() > before);
  } finally { globalThis.fetch = originalFetch; }
});

test("Admin page reserves verification and mounts Insurance only for its views", () => {
  let view = "verification";
  let mounts = 0;
  const react = { createElement: (type, props, ...children) => typeof type === "function"
    ? type({ ...props, children }) : { type, children } };
  const page = loadTsModule("app/admin/page.tsx", {
    react: { ...react, default: react, Suspense: ({ children }) => children },
    "next/navigation": { useSearchParams: () => new URLSearchParams(view ? { view } : {}) },
    "@/components/auth/PrivateArea": { PrivateArea: ({ children }) => children },
    "@/components/admin/disputes/AdminDisputeQueue": { AdminDisputeQueue: () => { mounts++; return "insurance"; } },
    "@/components/admin/selections/AdminCandidateSelectionPortal": { AdminCandidateSelectionPortal: () => "selections" },
    "@/components/tutors/AdminVerificationPortal": { AdminVerificationPortal: () => "verification" },
  });
  page.default();
  assert.equal(mounts, 0);
  for (view of ["transactions", "disputes", ""]) page.default();
  assert.equal(mounts, 3);
  view = "unknown"; page.default(); assert.equal(mounts, 3);
});
