/**
 * Wave 006 PA5 Live Dev-Overlay & Navigation Smoke Verification (T037).
 *
 * Spawns an isolated in-memory Supabase stub + real FastAPI (`uvicorn main:app`)
 * + real Next.js 15 dev server (`next dev --turbo`), then drives headless Chrome via
 * Playwright (`chromium.launch({ headless: true, channel: "chrome" })`) across Guest,
 * Learner, Tutor, and Admin routes asserting:
 *   1. 0 Next.js 15 red 'N' error-overlay badges / error dialogs inside `nextjs-portal`
 *   2. 0 `console.error` or uncaught `pageerror` emissions
 *   3. 0 nested `<main>` (`main main`) and 0 invalid `<label>`/`<button>` block descendants
 *   4. `200 OK` on `/icon.svg` and 0 `/favicon.ico` or `/messages` 404s
 *   5. Absence of `/messages` navigation links across all roles
 */
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(__dirname, "..");
const SRC_ROOT = path.resolve(FRONTEND_DIR, "..");
const BACKEND_DIR = path.join(SRC_ROOT, "backend");

const STUB_PORT = Number(process.env.PA5_STUB_PORT || 54499);
const API_PORT = Number(process.env.PA5_API_PORT || 8016);
const WEB_PORT = Number(process.env.PA5_WEB_PORT || 3116);

function findPythonExecutable() {
  const candidates = [
    path.join(BACKEND_DIR, ".venv", "Scripts", "python.exe"),
    path.join(BACKEND_DIR, ".venv", "bin", "python"),
  ];
  return candidates.find((p) => existsSync(p)) || "python";
}

const PYTHON_EXE = findPythonExecutable();
const NEXT_BIN = path.join(FRONTEND_DIR, "node_modules", "next", "dist", "bin", "next");

const ENG_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const REQ_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const APP_ID = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const OB_ID = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
const SESS_ID = "11111111-2222-4333-8444-555555555555";
const TKT_ID = "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee";
const PAYOUT_ACC_ID = "99999999-9999-4999-8999-999999999999";

const USERS = {
  "stub-learner-token": {
    id: "11111111-1234-4123-8123-111111111111",
    email: "learner@pa5.test",
    display_name: "Người học Minh",
    is_parent: true,
    is_tutor: false,
    is_admin: false,
    active_role: "learner",
    tutor_profile: null,
  },
  "stub-tutor-token": {
    id: "22222222-1234-4123-8123-222222222222",
    email: "tutor@pa5.test",
    display_name: "Gia sư Lan",
    is_parent: true,
    is_tutor: true,
    is_admin: false,
    active_role: "tutor",
    tutor_profile: {
      id: "33333333-1234-4123-8123-333333333333",
      profile_id: "33333333-1234-4123-8123-333333333333",
      account_id: "22222222-1234-4123-8123-222222222222",
      display_name: "Gia sư Lan",
      avatar_url: "",
      verification_status: "verified",
      is_public: true,
      teaching_formats: ["in_person", "online"],
      teaching_areas: ["Quận 5", "Thủ Đức"],
      draft_teaching_areas: ["Quận 5", "Thủ Đức"],
      approved_applicant_group: "student",
      approved_gender: "female",
      approved_institution: "ĐH Sư phạm TP.HCM",
      approved_academic_details: "Sư phạm Toán · GPA 3.7",
      approved_subjects: ["Toán", "Vật lý"],
      approved_grade_levels: ["grade_10", "grade_11", "grade_12"],
      approved_bio: "Tận tâm, bám sát kiến thức nền tảng.",
      approved_teaching_methods: "Hệ thống hóa chuyên đề và luyện tập có phản hồi.",
      approved_strengths: "Kiên nhẫn, báo cáo tiến độ rõ ràng.",
      approved_has_experience: true,
      approved_experience_workplace: "Gia sư 1-1",
      approved_experience_period: "2024 - 2026",
      approved_experience_summary: "2 năm kèm học sinh THPT.",
      created_at: "2026-11-20T00:00:00Z",
      updated_at: "2026-12-01T00:00:00Z",
    },
  },
  "stub-admin-token": {
    id: "99999999-1234-4123-8123-999999999999",
    email: "admin@pa5.test",
    display_name: "Quản trị viên Hiển",
    is_parent: true,
    is_tutor: false,
    is_admin: true,
    active_role: "learner",
    tutor_profile: null,
  },
};

const EMAIL_TO_TOKEN = {
  "learner@pa5.test": "stub-learner-token",
  "tutor@pa5.test": "stub-tutor-token",
  "admin@pa5.test": "stub-admin-token",
};

function sendJson(res, status, data) {
  const body = status === 204 ? "" : JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,PUT,DELETE,OPTIONS",
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
  });
}

function makeStubJwtPayload(tokenKey) {
  const u = USERS[tokenKey];
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({ sub: u.id, email: u.email, role: "authenticated", aud: "authenticated", exp: 4102444800 }),
  ).toString("base64url");
  return `${header}.${payload}.${tokenKey}`;
}

const JWT_TO_USER = Object.fromEntries(
  Object.keys(USERS).map((k) => [makeStubJwtPayload(k), USERS[k]]),
);

function resolveUser(req) {
  const auth = req.headers.authorization || "";
  const token = auth.replace(/^Bearer\s+/i, "").trim();
  return USERS[token] || JWT_TO_USER[token] || null;
}

const nowIso = new Date().toISOString();
const due15mIso = new Date(Date.now() + 14 * 60 * 1000).toISOString();
const due24hIso = new Date(Date.now() + 20 * 60 * 60 * 1000).toISOString();

const STUB_ENGAGEMENT = {
  id: ENG_ID,
  tuition_request_id: REQ_ID,
  selected_application_id: APP_ID,
  learner_id: USERS["stub-learner-token"].id,
  tutor_id: USERS["stub-tutor-token"].id,
  selected_at: nowIso,
  payment_plan: "prepaid",
  commission_rate: 0.3,
  tuition_amount_vnd: 250000,
  tuition_unit: "session",
  sessions_per_week: 2,
  session_duration_minutes: 90,
  monthly_tuition_vnd: 2000000,
  fee_due_vnd: 600000,
  status: "fee_pending",
  contact_released_at: nowIso,
  assigned_at: nowIso,
  official_start_date: "2026-12-05",
  updated_at: nowIso,
};

const STUB_REQUEST = {
  id: REQ_ID,
  user_id: USERS["stub-learner-token"].id,
  publication_key: "bbbbbbbb-bbbb-4bbb-8bbb-000000000001",
  title: "Toán 11 Ôn Thi Học Kỳ",
  subject: "Toán",
  additional_subjects: [],
  grade: "grade_11",
  learning_mode: "in_person",
  public_street: "Nguyễn Văn Cừ",
  district: "Quận 5",
  public_area: "TP.HCM",
  full_address: "227 Nguyễn Văn Cừ, Quận 5",
  schedule_type: "flexible",
  sessions_per_week: 2,
  session_minutes: 90,
  budget: 250000,
  price_unit: "session",
  status: "available",
  needs_spec_review: false,
  recruitment_paused_at: null,
  recruitment_pause_reason: null,
  closure_reason: "",
  closed_at: null,
  student_information: "Học sinh lớp 11",
  tutor_requirements: "Sinh viên Sư phạm",
  student_notes: "",
  created_at: nowIso,
  updated_at: nowIso,
};

const supabaseServer = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    return sendJson(res, 204, null);
  }
  const urlObj = new URL(req.url || "/", `http://127.0.0.1:${STUB_PORT}`);
  const reqPath = urlObj.pathname;

  if (reqPath === "/auth/v1/token" && req.method === "POST") {
    const body = await readBody(req);
    const grantType = urlObj.searchParams.get("grant_type") || body.grant_type || "password";
    let tokenKey = "stub-learner-token";
    if (grantType === "refresh_token" && body.refresh_token) {
      const stripped = String(body.refresh_token).replace(/^refresh-/, "");
      if (USERS[stripped]) tokenKey = stripped;
    } else if (body.email && EMAIL_TO_TOKEN[String(body.email).toLowerCase()]) {
      tokenKey = EMAIL_TO_TOKEN[String(body.email).toLowerCase()];
    }
    const u = USERS[tokenKey];
    const jwt = makeStubJwtPayload(tokenKey);
    return sendJson(res, 200, {
      access_token: jwt,
      token_type: "bearer",
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      refresh_token: `refresh-${tokenKey}`,
      user: {
        id: u.id,
        aud: "authenticated",
        role: "authenticated",
        email: u.email,
        email_confirmed_at: "2026-11-20T00:00:00Z",
        user_metadata: { display_name: u.display_name },
        app_metadata: { provider: "email" },
      },
    });
  }

  if (reqPath === "/auth/v1/user" && req.method === "GET") {
    const u = resolveUser(req);
    if (!u) return sendJson(res, 401, { message: "Unauthorized" });
    return sendJson(res, 200, {
      id: u.id,
      aud: "authenticated",
      role: "authenticated",
      email: u.email,
      email_confirmed_at: "2026-11-20T00:00:00Z",
      user_metadata: { display_name: u.display_name },
      app_metadata: { provider: "email" },
    });
  }

  if (reqPath === "/auth/v1/logout") {
    return sendJson(res, 204, null);
  }

  if (reqPath === "/rest/v1/profiles") {
    const u = resolveUser(req);
    const allProfiles = Object.values(USERS).map((item) => ({
      id: item.id,
      email: item.email,
      display_name: item.display_name,
      contact_phone: "0901234567",
      avatar_url: "",
      is_parent: item.is_parent,
      is_tutor: item.is_tutor,
      is_admin: item.is_admin,
      active_role: item.active_role,
    }));
    const idParam = urlObj.searchParams.get("id");
    if (idParam?.startsWith("eq.")) {
      const targetId = idParam.slice(3);
      return sendJson(res, 200, allProfiles.filter((p) => p.id === targetId));
    }
    if (u && !u.is_admin) {
      return sendJson(res, 200, allProfiles.filter((p) => p.id === u.id));
    }
    return sendJson(res, 200, allProfiles);
  }

  if (reqPath === "/rest/v1/tutor_profiles") {
    const tp = USERS["stub-tutor-token"].tutor_profile;
    const u = resolveUser(req);
    const accFilter = urlObj.searchParams.get("account_id");
    if (accFilter) {
      if (accFilter.startsWith("eq.") && accFilter.slice(3) !== tp.account_id) {
        return sendJson(res, 200, []);
      }
      if (accFilter.startsWith("in.(") && accFilter.endsWith(")")) {
        const ids = accFilter.slice(4, -1).split(",");
        if (!ids.includes(tp.account_id)) {
          return sendJson(res, 200, []);
        }
      }
    }
    if (u && !u.is_admin && u.id !== tp.account_id) {
      return sendJson(res, 200, []);
    }
    return sendJson(res, 200, [tp]);
  }

  if (reqPath === "/rest/v1/public_tutors") {
    return sendJson(res, 200, [USERS["stub-tutor-token"].tutor_profile]);
  }

  if (reqPath === "/rest/v1/public_tutor_identities") {
    return sendJson(res, 200, [
      {
        account_id: USERS["stub-tutor-token"].id,
        profile_id: USERS["stub-tutor-token"].tutor_profile.id,
        display_name: USERS["stub-tutor-token"].display_name,
        avatar_url: "",
      },
    ]);
  }

  // Exercise the compatibility path on databases without the pagination function.
  if (reqPath === "/rest/v1/rpc/list_public_classes") {
    return sendJson(res, 404, { code: "PGRST202" });
  }

  if (reqPath === "/rest/v1/tuition_requests") {
    return sendJson(res, 200, [STUB_REQUEST]);
  }

  if (reqPath === "/rest/v1/tuition_request_private_details") {
    return sendJson(res, 200, [{ request_id: REQ_ID, full_address: STUB_REQUEST.full_address }]);
  }

  if (reqPath === "/rest/v1/availability_slots") {
    return sendJson(res, 200, [
      { id: "slot-1", request_id: REQ_ID, day_of_week: "saturday", start_time: "08:00:00", end_time: "18:00:00" },
    ]);
  }

  if (reqPath === "/rest/v1/class_applications") {
    return sendJson(res, 200, [
      {
        id: APP_ID,
        request_id: REQ_ID,
        tutor_id: USERS["stub-tutor-token"].id,
        tutor_profile_id: USERS["stub-tutor-token"].tutor_profile.id,
        note: "Sẵn sàng nhận lớp ngay.",
        cover_note: "Sẵn sàng nhận lớp ngay.",
        proposed_rate: 250000,
        proposed_rate_unit: "session",
        status: "selected",
        applied_at: nowIso,
        updated_at: nowIso,
        selected_at: nowIso,
      },
    ]);
  }

  if (reqPath === "/rest/v1/class_engagements") {
    return sendJson(res, 200, [STUB_ENGAGEMENT]);
  }

  if (reqPath === "/rest/v1/payment_obligations") {
    return sendJson(res, 200, [
      {
        id: OB_ID,
        engagement_id: ENG_ID,
        kind: "prepaid_fee",
        amount_due_vnd: 600000,
        open_due_at: due24hIso,
        status: "open",
        created_at: nowIso,
      },
    ]);
  }

  if (reqPath === "/rest/v1/payment_sessions") {
    return sendJson(res, 200, [
      {
        id: SESS_ID,
        obligation_id: OB_ID,
        operation_id: "77777777-7777-4777-8777-777777777777",
        reference: "TB0123456789ABCD",
        amount_vnd: 600000,
        qr_created_at: nowIso,
        payment_due_at: due15mIso,
        status: "open",
        qr_payload: "VIETQR|SANDBOX|TB0123456789ABCD|600000",
        created_at: nowIso,
      },
    ]);
  }

  if (reqPath === "/rest/v1/payment_ledger") {
    const statusFilter = urlObj.searchParams.get("status");
    if (statusFilter === "eq.exception") {
      return sendJson(res, 200, []);
    }
    return sendJson(res, 200, [
      {
        id: "led-1",
        obligation_id: OB_ID,
        session_id: SESS_ID,
        status: "matched",
        amount_received_vnd: 600000,
        bank_completed_at: nowIso,
        reconciled_at: nowIso,
        created_at: nowIso,
      },
    ]);
  }

  if (reqPath === "/rest/v1/tutor_payout_accounts") {
    return sendJson(res, 200, [
      {
        id: PAYOUT_ACC_ID,
        account_id: USERS["stub-tutor-token"].id,
        bank_code: "970436",
        bank_name: "Vietcombank",
        account_number_last4: "5678",
        account_holder_name: "GIA SU LAN",
        verification_status: "verified",
        rejection_reason: null,
        is_active: true,
        created_at: nowIso,
        updated_at: nowIso,
      },
    ]);
  }

  if (reqPath === "/rest/v1/support_tickets") {
    return sendJson(res, 200, [
      {
        id: TKT_ID,
        engagement_id: ENG_ID,
        opened_by: USERS["stub-tutor-token"].id,
        category: "insurance",
        description: "Hồ sơ kiểm tra giao diện thẩm định.",
        status: "open",
        created_at: nowIso,
      },
    ]);
  }

  if (reqPath === "/rest/v1/insurance_claims") {
    const tktParam = urlObj.searchParams.get("ticket_id");
    if (tktParam) {
      return sendJson(res, 200, [
        {
          id: "cl-1",
          engagement_id: ENG_ID,
          ticket_id: TKT_ID,
          claim_kind: "in_coverage",
          official_start_date: "2026-12-05",
          stop_date: "2026-12-12",
          sessions_taught: 1,
          calculated_refund_vnd: 525000,
        },
      ]);
    }
    return sendJson(res, 200, []);
  }

  if (reqPath === "/rest/v1/tutor_schedule_overview") {
    return sendJson(res, 200, [
      {
        engagement_id: ENG_ID,
        class_title: STUB_REQUEST.title,
        subject: STUB_REQUEST.subject,
        grade: STUB_REQUEST.grade,
        learner_display_name: USERS["stub-learner-token"].display_name,
        learning_mode: "in_person",
        schedule_type: "flexible",
        engagement_status: "assigned",
        payment_plan: "prepaid",
        commission_rate: 0.3,
        contact_released_at: nowIso,
        official_start_date: "2026-12-05",
        schedule_report_id: null,
        weekly_slots: [],
        request_availability_slots: [{ day_of_week: "saturday", start_time: "08:00", end_time: "18:00" }],
      },
    ]);
  }

  if (reqPath === "/rest/v1/rpc/get_payment_pilot_clock") {
    return sendJson(res, 200, {
      server_now: nowIso,
      is_pilot_window: true,
      pilot_ends_at: "2026-12-31T23:59:59+07:00",
    });
  }

  if (reqPath === "/rest/v1/rpc/get_admin_arbitration_notes" || reqPath === "/rest/v1/rpc/get_admin_deposit_refund_notes") {
    return sendJson(res, 200, []);
  }

  if (reqPath === "/rest/v1/rpc/get_released_engagement_contact") {
    return sendJson(res, 200, [
      {
        engagement_id: ENG_ID,
        tuition_request_id: REQ_ID,
        learner_display_name: "Người học Minh",
        learner_contact_phone: "0901234567",
        contact_phone: "0901234567",
        full_address: "227 Nguyễn Văn Cừ, Quận 5",
        contact_released_at: nowIso,
      },
    ]);
  }

  return sendJson(res, 200, []);
});

async function waitForHttp(url, timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(url);
      if (r.status > 0) return r.status;
    } catch {
      // retry until ready
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function killProcessTree(proc) {
  if (!proc || !proc.pid) return;
  try {
    if (process.platform === "win32") {
      spawnSync("taskkill", ["/PID", String(proc.pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      proc.kill("SIGTERM");
    }
  } catch {
    // ignore shutdown race
  }
}

async function auditPage(page, routePath, roleLabel, trackers) {
  const beforeConsoleIdx = trackers.consoleErrors.length;
  const beforePageErrIdx = trackers.pageErrors.length;
  const beforeBad404Idx = trackers.bad404s.length;

  const targetUrl = `http://127.0.0.1:${WEB_PORT}${routePath}`;
  const navRes = await page.goto(targetUrl, { waitUntil: "networkidle", timeout: 45000 });
  assert.ok(navRes && navRes.status() < 400, `[${roleLabel}] ${routePath} returned HTTP ${navRes?.status()}`);
  await page.waitForTimeout(450);

  const domAudit = await page.evaluate(() => {
    const portalHosts = [...document.querySelectorAll("nextjs-portal")];
    const overlayErrors = [];
    for (const host of portalHosts) {
      const sr = host.shadowRoot;
      if (!sr) continue;
      const errToast = sr.querySelector(
        "[data-nextjs-toast-errors], [data-nextjs-dialog], [data-nextjs-error-overlay-nav]",
      );
      const rawText = (sr.textContent || "").trim();
      if (errToast || /\b\d+\s+(?:errors?|issues?)\b|Unhandled Runtime Error|Console Error/i.test(rawText)) {
        overlayErrors.push(rawText.slice(0, 300) || "nextjs-portal error element");
      }
    }

    const nestedMains = document.querySelectorAll("main main").length;
    const invalidLabelBlocks = [...document.querySelectorAll("label div, label p")].map((el) =>
      el.parentElement?.outerHTML.slice(0, 140),
    );
    const invalidButtonBlocks = [...document.querySelectorAll("button div, button p")].map((el) =>
      el.parentElement?.outerHTML.slice(0, 140),
    );
    const deadMessageLinks = [...document.querySelectorAll('a[href="/messages"], a[href^="/messages/"]')].map((a) =>
      a.getAttribute("href"),
    );

    return {
      overlayErrors,
      nestedMains,
      invalidLabelBlocks,
      invalidButtonBlocks,
      deadMessageLinks,
    };
  });

  const routeConsoleErrors = trackers.consoleErrors.slice(beforeConsoleIdx);
  const routePageErrors = trackers.pageErrors.slice(beforePageErrIdx);
  const routeBad404s = trackers.bad404s.slice(beforeBad404Idx);

  assert.deepEqual(
    domAudit.overlayErrors,
    [],
    `[${roleLabel}] ${routePath} triggered Next.js red 'N' overlay: ${JSON.stringify(domAudit.overlayErrors)}`,
  );
  assert.equal(domAudit.nestedMains, 0, `[${roleLabel}] ${routePath} rendered nested <main> tags`);
  assert.deepEqual(
    domAudit.invalidLabelBlocks,
    [],
    `[${roleLabel}] ${routePath} has invalid <div>/<p> inside <label>: ${JSON.stringify(domAudit.invalidLabelBlocks)}`,
  );
  assert.deepEqual(
    domAudit.invalidButtonBlocks,
    [],
    `[${roleLabel}] ${routePath} has invalid <div>/<p> inside <button>: ${JSON.stringify(domAudit.invalidButtonBlocks)}`,
  );
  if (roleLabel === "Guest" || roleLabel === "Admin") {
    assert.deepEqual(
      domAudit.deadMessageLinks,
      [],
      `[${roleLabel}] ${routePath} must hide /messages links: ${JSON.stringify(domAudit.deadMessageLinks)}`,
    );
  }
  assert.deepEqual(
    routeConsoleErrors,
    [],
    `[${roleLabel}] ${routePath} emitted console.error: ${JSON.stringify(routeConsoleErrors)} (HTTP errors: ${JSON.stringify(trackers.httpErrors)})`,
  );
  assert.deepEqual(
    routePageErrors,
    [],
    `[${roleLabel}] ${routePath} emitted uncaught pageerror: ${JSON.stringify(routePageErrors)}`,
  );
  assert.deepEqual(
    routeBad404s,
    [],
    `[${roleLabel}] ${routePath} hit 404 on icon/messages: ${JSON.stringify(routeBad404s)}`,
  );

  console.log(`  ✔ [${roleLabel}] ${routePath} — 0 red 'N' badges, 0 console.error, valid HTML`);
}

async function signInAs(context, email, trackers) {
  await context.clearCookies();
  const page = await context.newPage();
  attachTrackers(page, trackers);
  await page.goto(`http://127.0.0.1:${WEB_PORT}/sign-in`, { waitUntil: "networkidle", timeout: 45000 });
  await page.evaluate(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
  await page.goto(`http://127.0.0.1:${WEB_PORT}/sign-in`, { waitUntil: "networkidle", timeout: 45000 });
  await page.fill("#email", email);
  await page.fill("#password", "Pa5TestPass!123");
  await page.click('form button[type="submit"]');
  await page.waitForFunction(() => !window.location.pathname.startsWith("/sign-in"), { timeout: 20000 });
  await page.waitForTimeout(400);
  return page;
}

function attachTrackers(page, trackers) {
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      trackers.consoleErrors.push(msg.text());
    }
  });
  page.on("pageerror", (err) => {
    trackers.pageErrors.push(err.message || String(err));
  });
  page.on("response", (res) => {
    const u = res.url();
    if (res.status() >= 400) {
      trackers.httpErrors.push(`${res.status()} ${res.request().method()} ${u}`);
    }
    if (res.status() === 404 && (u.includes("/messages") || u.includes("/favicon.ico") || u.includes("/icon.svg"))) {
      trackers.bad404s.push(`${res.status()} ${u}`);
    }
  });
}

const tsconfigPath = path.join(FRONTEND_DIR, "tsconfig.json");
const nextEnvPath = path.join(FRONTEND_DIR, "next-env.d.ts");
const origTsconfig = readFileSync(tsconfigPath);
const origNextEnv = readFileSync(nextEnvPath);

let apiProc = null;
let webProc = null;
let browser = null;

try {
  await new Promise((resolve) => supabaseServer.listen(STUB_PORT, "127.0.0.1", resolve));
  console.log(`[PA5 Overlay Gate] Stub Supabase listening on http://127.0.0.1:${STUB_PORT}`);

  const cleanNoProxyEnv = {
    ...process.env,
    HTTP_PROXY: "",
    HTTPS_PROXY: "",
    ALL_PROXY: "",
    http_proxy: "",
    https_proxy: "",
    all_proxy: "",
    NO_PROXY: "127.0.0.1,localhost",
    no_proxy: "127.0.0.1,localhost",
  };

  apiProc = spawn(
    PYTHON_EXE,
    ["-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", String(API_PORT)],
    {
      cwd: BACKEND_DIR,
      env: {
        ...cleanNoProxyEnv,
        SUPABASE_URL: `http://127.0.0.1:${STUB_PORT}`,
        SUPABASE_ANON_KEY: "local-stub-anon-key",
        SUPABASE_PUBLISHABLE_KEY: "local-stub-anon-key",
        SUPABASE_SERVICE_ROLE_KEY: "local-stub-service-key",
        PAYMENT_PROVIDER_MODE: "sandbox",
        PAYMENT_WEBHOOK_SECRET: "local-stub-webhook-secret",
        EMAIL_PROVIDER: "disabled",
        FRONTEND_ORIGIN: `http://127.0.0.1:${WEB_PORT},http://localhost:${WEB_PORT}`,
      },
      stdio: "ignore",
    },
  );
  await waitForHttp(`http://127.0.0.1:${API_PORT}/docs`, 30000);
  console.log(`[PA5 Overlay Gate] FastAPI main:app ready on http://127.0.0.1:${API_PORT}`);

  webProc = spawn(
    process.execPath,
    [NEXT_BIN, "dev", "--turbo", "-H", "127.0.0.1", "-p", String(WEB_PORT)],
    {
      cwd: FRONTEND_DIR,
      env: {
        ...cleanNoProxyEnv,
        NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${STUB_PORT}`,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "local-stub-anon-key",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "local-stub-anon-key",
        NEXT_PUBLIC_API_BASE_URL: `http://127.0.0.1:${API_PORT}`,
      },
      stdio: "ignore",
    },
  );
  await waitForHttp(`http://127.0.0.1:${WEB_PORT}/icon.svg`, 60000);
  const iconRes = await fetch(`http://127.0.0.1:${WEB_PORT}/icon.svg`);
  assert.equal(iconRes.status, 200, `/icon.svg expected 200 OK, got ${iconRes.status}`);
  console.log(`[PA5 Overlay Gate] next dev --turbo ready on http://127.0.0.1:${WEB_PORT} (/icon.svg -> 200 OK)`);

  browser = await chromium.launch({ headless: true, channel: "chrome" });
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 } });
  const trackers = { consoleErrors: [], pageErrors: [], bad404s: [], httpErrors: [] };

  // 1. Guest pages
  const guestPage = await context.newPage();
  attachTrackers(guestPage, trackers);
  for (const route of ["/", "/tutors", "/classes"]) {
    await auditPage(guestPage, route, "Guest", trackers);
  }
  await guestPage.close();

  // 2. Learner pages
  const learnerPage = await signInAs(context, "learner@pa5.test", trackers);
  for (const route of [
    "/bookings",
    `/bookings/${ENG_ID}/review`,
    "/messages",
    "/requests",
    "/requests?published=11111111-1111-4111-8111-111111111111",
    "/support/new",
    "/account/settings",
  ]) {
    await auditPage(learnerPage, route, "Learner", trackers);
  }
  await learnerPage.close();

  // 3. Tutor pages
  const tutorPage = await signInAs(context, "tutor@pa5.test", trackers);
  for (const route of [
    "/applications",
    "/messages",
    "/tutors/schedule",
    "/transactions",
    `/transactions/${ENG_ID}/plans`,
    `/transactions/${ENG_ID}/pay`,
    `/transactions/${ENG_ID}/insurance`,
    `/bookings/${ENG_ID}/schedule-report`,
    "/account/settings",
    "/verification-status",
    "/tutor/profile",
    "/tutor/ai-cv",
  ]) {
    await auditPage(tutorPage, route, "Tutor", trackers);
  }
  await tutorPage.close();

  // 4. Admin pages
  const adminPage = await signInAs(context, "admin@pa5.test", trackers);
  for (const route of [
    "/admin",
    "/messages",
    "/admin?view=transactions",
    "/admin?view=selections",
    "/admin?view=verification",
    `/admin/disputes/${TKT_ID}?kind=ticket`,
  ]) {
    await auditPage(adminPage, route, "Admin", trackers);
  }
  await adminPage.close();

  console.log("\n✅ PA5 Playwright Dev-Overlay Gate PASSED across all 24 Guest/Learner/Tutor/Admin routes!");
} finally {
  if (browser) {
    await browser.close().catch(() => {});
  }
  killProcessTree(webProc);
  killProcessTree(apiProc);
  supabaseServer.closeAllConnections?.();
  supabaseServer.close();
  writeFileSync(tsconfigPath, origTsconfig);
  writeFileSync(nextEnvPath, origNextEnv);
}
process.exit(0);
