/**
 * Multi-Viewport Role-Tailored Homepage, Header Role Switch vs Notification Bell,
 * Monthly Income, and B7 Preferred Tutor Browser QA (T047).
 *
 * Uses an isolated in-memory Supabase stub + real FastAPI + real Next.js server
 * on dedicated localhost ports (no shared Supabase writes or external network calls).
 */
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(__dirname, "..");
const SRC_ROOT = path.resolve(FRONTEND_DIR, "..");
const BACKEND_DIR = path.join(SRC_ROOT, "backend");

const STUB_PORT = Number(process.env.ROLE_QA_STUB_PORT || 54498);
const API_PORT = Number(process.env.ROLE_QA_API_PORT || 8023);
const WEB_PORT = Number(process.env.ROLE_QA_WEB_PORT || 3118);

function findPythonExecutable() {
  const candidates = [
    path.join(BACKEND_DIR, ".venv", "Scripts", "python.exe"),
    path.join(BACKEND_DIR, ".venv", "bin", "python"),
  ];
  return candidates.find((p) => existsSync(p)) || "python";
}

function findBrowserExecutable() {
  if (process.env.TUITION_BROWSER_EXE && existsSync(process.env.TUITION_BROWSER_EXE)) {
    return process.env.TUITION_BROWSER_EXE;
  }
  const candidates = [
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ];
  return candidates.find((p) => existsSync(p)) || undefined;
}

const PYTHON_EXE = findPythonExecutable();
const NEXT_BIN = path.join(FRONTEND_DIR, "node_modules", "next", "dist", "bin", "next");

const TUTOR_PROFILE_ID = "33333333-1234-4123-8123-333333333333";
const TUTOR_2_PROFILE_ID = "33333333-1234-4123-8123-333333333339";
const FIXED_CLASS_ID = "44444444-1234-4123-8123-444444444001";
const FLEX_CLASS_ID = "55555555-1234-4123-8123-555555555002";
const PAUSED_CLASS_ID = "77777777-1234-4123-8123-777777777003";
const ASSIGNED_CLASS_ID = "88888888-1234-4123-8123-888888888004";
const NOTIF_ID = "66666666-1234-4123-8123-666666666001";
const nowIso = new Date().toISOString();

const USERS = {
  "stub-learner-token": {
    id: "11111111-1234-4123-8123-111111111111",
    email: "learner@roleqa.test",
    display_name: "Người học Minh",
    is_parent: true,
    is_tutor: false,
    is_admin: false,
    active_role: "learner",
    tutor_profile: null,
  },
  "stub-tutor-token": {
    id: "22222222-1234-4123-8123-222222222222",
    email: "tutor@roleqa.test",
    display_name: "Gia sư Lan",
    is_parent: true,
    is_tutor: true,
    is_admin: false,
    active_role: "tutor",
    tutor_profile: {
      id: TUTOR_PROFILE_ID,
      profile_id: TUTOR_PROFILE_ID,
      account_id: "22222222-1234-4123-8123-222222222222",
      tutor_code: "100001",
      display_name: "Gia sư Lan",
      avatar_url: "",
      tutor_avatar_url: null,
      verification_status: "verified",
      is_public: true,
      teaching_formats: ["in_person", "online"],
      teaching_areas: ["Quận 5", "Thủ Đức"],
      draft_teaching_areas: ["Quận 5", "Thủ Đức"],
      approved_applicant_group: "student",
      approved_gender: "female",
      approved_institution: "ĐH Sư phạm TP.HCM",
      approved_academic_details: "Sư phạm Toán · GPA 3.8",
      approved_subjects: ["Toán", "Vật lý"],
      approved_grade_levels: ["grade_10", "grade_11", "grade_12"],
      approved_bio: "Tận tâm, bám sát kiến thức nền tảng và luyện thi THPT.",
      approved_teaching_methods: "Hệ thống hóa chuyên đề và bài tập theo năng lực.",
      approved_strengths: "Kiên nhẫn, theo sát tiến độ hàng tuần.",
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
    email: "admin@roleqa.test",
    display_name: "Quản trị viên Hiển",
    is_parent: true,
    is_tutor: false,
    is_admin: true,
    active_role: "learner",
    tutor_profile: null,
  },
};

const EXTRA_PUBLIC_TUTORS = [
  USERS["stub-tutor-token"].tutor_profile,
  {
    id: TUTOR_2_PROFILE_ID,
    profile_id: TUTOR_2_PROFILE_ID,
    account_id: "22222222-1234-4123-8123-222222222229",
    tutor_code: "100002",
    display_name: "Thầy Hưng",
    avatar_url: "",
    tutor_avatar_url: null,
    verification_status: "verified",
    is_public: true,
    teaching_formats: ["online"],
    teaching_areas: ["Quận 1"],
    approved_applicant_group: "professional",
    approved_gender: "male",
    approved_institution: "ĐH Bách Khoa TP.HCM",
    approved_academic_details: "Kỹ thuật Máy tính · 4 năm giảng dạy",
    approved_subjects: ["Tiếng Anh", "Tin học"],
    approved_grade_levels: ["grade_10", "grade_11", "grade_12"],
    approved_bio: "Luyện phản xạ tiếng Anh và tư duy lập trình.",
    approved_teaching_methods: "Học qua dự án và tình huống thực tế.",
    approved_strengths: "Trình bày logic, dễ hiểu.",
    approved_has_experience: true,
    approved_experience_workplace: "Trung tâm Anh ngữ",
    approved_experience_period: "2022 - 2026",
    approved_experience_summary: "4 năm luyện IELTS và Tin học.",
    created_at: "2026-11-21T00:00:00Z",
    updated_at: "2026-12-01T00:00:00Z",
  },
];

const STUB_REQUESTS = [
  {
    id: FIXED_CLASS_ID,
    user_id: USERS["stub-learner-token"].id,
    publication_key: "44444444-1234-4123-8123-444444445001",
    title: "Toán 12 luyện thi tại Thủ Đức",
    subject: "Toán",
    additional_subjects: [],
    grade: "grade_12",
    learning_mode: "in_person",
    public_street: "Võ Văn Ngân",
    district: "TP. Thủ Đức",
    public_area: "TP.HCM",
    full_address: "88 Võ Văn Ngân, Thủ Đức",
    schedule_type: "fixed",
    sessions_per_week: 2,
    session_minutes: 90,
    budget: 250000,
    price_unit: "session",
    status: "available",
    preferred_tutor_profile_id: TUTOR_PROFILE_ID,
    needs_spec_review: false,
    recruitment_paused_at: null,
    recruitment_pause_reason: null,
    closure_reason: "",
    closed_at: null,
    student_information: "Học sinh lớp 12 cần củng cố hình học.",
    tutor_requirements: "Gia sư Toán đã xác minh.",
    student_notes: "Mục tiêu 8+ thi THPT.",
    created_at: nowIso,
    updated_at: nowIso,
  },
  {
    id: FLEX_CLASS_ID,
    user_id: USERS["stub-learner-token"].id,
    publication_key: "55555555-1234-4123-8123-555555556002",
    title: "Tiếng Anh giao tiếp linh hoạt Online",
    subject: "Tiếng Anh",
    additional_subjects: [],
    grade: "other",
    learning_mode: "online",
    public_street: "",
    district: "",
    public_area: "Online",
    full_address: "",
    schedule_type: "flexible",
    sessions_per_week: 2,
    session_minutes: 60,
    budget: 200000,
    price_unit: "session",
    status: "available",
    preferred_tutor_profile_id: null,
    needs_spec_review: false,
    recruitment_paused_at: null,
    recruitment_pause_reason: null,
    closure_reason: "",
    closed_at: null,
    student_information: "Người đi làm luyện giao tiếp.",
    tutor_requirements: "Phát âm rõ.",
    student_notes: "",
    created_at: nowIso,
    updated_at: nowIso,
  },
  {
    id: PAUSED_CLASS_ID,
    user_id: USERS["stub-learner-token"].id,
    publication_key: "77777777-1234-4123-8123-777777778003",
    title: "Tiếng Anh giao tiếp Online buổi tối cần ôn phản xạ",
    subject: "Tiếng Anh",
    additional_subjects: [],
    grade: "other",
    learning_mode: "online",
    public_street: "",
    district: "",
    public_area: "",
    full_address: "",
    schedule_type: "fixed",
    sessions_per_week: 1,
    session_minutes: 60,
    budget: 200000,
    price_unit: "session",
    status: "available",
    preferred_tutor_profile_id: null,
    needs_spec_review: false,
    recruitment_paused_at: nowIso,
    recruitment_pause_reason: "selection_expired",
    closure_reason: "",
    closed_at: null,
    student_information: "Người đi làm cần luyện giao tiếp.",
    tutor_requirements: "Phát âm chuẩn.",
    student_notes: "",
    created_at: nowIso,
    updated_at: nowIso,
  },
  {
    id: ASSIGNED_CLASS_ID,
    user_id: USERS["stub-learner-token"].id,
    publication_key: "88888888-1234-4123-8123-888888888004",
    title: "Địa lý 8 (Đã giao lớp - kiểm tra địa chỉ)",
    subject: "Địa lý",
    additional_subjects: [],
    grade: "grade_8",
    learning_mode: "in_person",
    public_street: "đường bình hưng hòa",
    district: "Quận 10",
    public_area: "",
    full_address: "số 9",
    schedule_type: "fixed",
    sessions_per_week: 2,
    session_minutes: 90,
    budget: 120000,
    price_unit: "session",
    status: "assigned",
    preferred_tutor_profile_id: null,
    needs_spec_review: false,
    recruitment_paused_at: null,
    recruitment_pause_reason: null,
    closure_reason: "",
    closed_at: null,
    student_information: "Học sinh lớp 8 cần hệ thống kiến thức.",
    tutor_requirements: "Sinh viên có kinh nghiệm.",
    student_notes: "",
    created_at: nowIso,
    updated_at: nowIso,
  },
];

const STUB_SLOTS = [
  { id: "slot-1", request_id: FIXED_CLASS_ID, day_of_week: "tuesday", start_time: "18:30:00", end_time: "20:00:00" },
  { id: "slot-2", request_id: FIXED_CLASS_ID, day_of_week: "friday", start_time: "19:00:00", end_time: "20:30:00" },
  { id: "slot-3", request_id: FLEX_CLASS_ID, day_of_week: "monday", start_time: "19:00:00", end_time: "21:00:00" },
  { id: "slot-4", request_id: PAUSED_CLASS_ID, day_of_week: "tuesday", start_time: "19:30:00", end_time: "20:30:00" },
  { id: "slot-5", request_id: ASSIGNED_CLASS_ID, day_of_week: "saturday", start_time: "18:30:00", end_time: "20:00:00" },
];

const EMAIL_TO_TOKEN = {
  "learner@roleqa.test": "stub-learner-token",
  "tutor@roleqa.test": "stub-tutor-token",
  "admin@roleqa.test": "stub-admin-token",
};

const userNotifications = [
  {
    id: NOTIF_ID,
    account_id: USERS["stub-tutor-token"].id,
    target_area: "tutor",
    source_event_type: "preferred_tutor_invite",
    source_event_id: FIXED_CLASS_ID,
    template_key: "preferred_tutor_invite",
    title: "Người học đã đề xuất bạn cho lớp Toán 12",
    body: "Bạn được người học đề xuất cho lớp Toán 12 tại TP. Thủ Đức. Nhấn để xem chi tiết lớp.",
    action_href: `/classes/${FIXED_CLASS_ID}`,
    read_at: null,
    created_at: nowIso,
  },
];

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

const supabaseServer = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return sendJson(res, 204, null);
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

  if (reqPath === "/auth/v1/logout") return sendJson(res, 204, null);

  if (reqPath === "/rest/v1/profiles") {
    const u = resolveUser(req);
    const toProfileRow = (item) => ({
      id: item.id,
      email: item.email,
      display_name: item.display_name,
      contact_phone: "0901234567",
      avatar_url: "",
      is_parent: item.is_parent,
      is_tutor: item.is_tutor,
      is_admin: item.is_admin,
      active_role: item.active_role,
    });
    if (req.method === "PATCH") {
      const body = await readBody(req);
      if (u && typeof body.active_role === "string") {
        u.active_role = body.active_role;
      }
      return sendJson(res, 200, u ? [toProfileRow(u)] : []);
    }
    const allProfiles = Object.values(USERS).map(toProfileRow);
    const idParam = urlObj.searchParams.get("id");
    const wantSingle = (req.headers.accept || "").includes("vnd.pgrst.object+json");
    const finishProfiles = (rows) => (wantSingle ? sendJson(res, rows.length ? 200 : 406, rows[0] || {}) : sendJson(res, 200, rows));
    if (idParam?.startsWith("eq.")) {
      return finishProfiles(allProfiles.filter((p) => p.id === idParam.slice(3)));
    }
    if (u && !u.is_admin) {
      return finishProfiles(allProfiles.filter((p) => p.id === u.id));
    }
    return finishProfiles(allProfiles);
  }

  if (reqPath === "/rest/v1/tutor_profiles") {
    const tp = USERS["stub-tutor-token"].tutor_profile;
    const u = resolveUser(req);
    const idParam = urlObj.searchParams.get("id");
    if (idParam?.startsWith("eq.")) {
      const match = EXTRA_PUBLIC_TUTORS.filter((t) => t.id === idParam.slice(3));
      return sendJson(res, 200, match);
    }
    const accFilter = urlObj.searchParams.get("account_id");
    if (accFilter?.startsWith("eq.")) {
      return sendJson(res, 200, accFilter.slice(3) === tp.account_id ? [tp] : []);
    }
    if (u && !u.is_admin && u.id !== tp.account_id) {
      return sendJson(res, 200, []);
    }
    return sendJson(res, 200, EXTRA_PUBLIC_TUTORS);
  }

  if (reqPath === "/rest/v1/public_tutors") {
    let rows = [...EXTRA_PUBLIC_TUTORS];
    const idParam = urlObj.searchParams.get("profile_id");
    if (idParam?.startsWith("eq.")) {
      rows = rows.filter((t) => t.profile_id === idParam.slice(3));
    }
    const subjParam = urlObj.searchParams.get("approved_subjects");
    if (subjParam?.startsWith("cs.{")) {
      const needle = subjParam.slice(4, -1).replace(/^"|"$/g, "");
      rows = rows.filter((t) => t.approved_subjects.includes(needle));
    }
    return sendJson(res, 200, rows);
  }

  if (reqPath === "/rest/v1/public_tutor_identities") {
    return sendJson(
      res,
      200,
      EXTRA_PUBLIC_TUTORS.map((t) => ({
        account_id: t.account_id,
        profile_id: t.profile_id,
        display_name: t.display_name,
        avatar_url: t.avatar_url,
      })),
    );
  }

  // Exercise the compatibility path on databases without the pagination function.
  if (reqPath === "/rest/v1/rpc/list_public_classes") {
    return sendJson(res, 404, { code: "PGRST202" });
  }

  if (reqPath === "/rest/v1/tuition_requests") {
    let rows = [...STUB_REQUESTS];
    // The class service delegates these equality filters to PostgREST.
    for (const key of ["id", "status", "grade", "schedule_type", "price_unit"]) {
      const condition = urlObj.searchParams.get(key);
      if (condition?.startsWith("eq.")) {
        rows = rows.filter((row) => row[key] === condition.slice(3));
      }
    }
    return sendJson(res, 200, rows);
  }

  if (reqPath === "/rest/v1/tuition_request_private_details") {
    return sendJson(
      res,
      200,
      STUB_REQUESTS.map((r) => ({ request_id: r.id, full_address: r.full_address })),
    );
  }

  if (reqPath === "/rest/v1/availability_slots") {
    const reqParam = urlObj.searchParams.get("request_id");
    if (reqParam?.startsWith("eq.")) {
      return sendJson(res, 200, STUB_SLOTS.filter((s) => s.request_id === reqParam.slice(3)));
    }
    if (reqParam?.startsWith("in.(") && reqParam.endsWith(")")) {
      const ids = reqParam.slice(4, -1).split(",");
      return sendJson(res, 200, STUB_SLOTS.filter((s) => ids.includes(s.request_id)));
    }
    return sendJson(res, 200, STUB_SLOTS);
  }

  if (reqPath === "/rest/v1/user_notifications") {
    const u = resolveUser(req);
    let rows = u ? userNotifications.filter((n) => n.account_id === u.id) : [];
    if (urlObj.searchParams.get("read_at") === "is.null") {
      rows = rows.filter((n) => n.read_at === null);
    }
    return sendJson(res, 200, rows);
  }

  if (reqPath === "/rest/v1/rpc/mark_user_notifications_read") {
    const body = await readBody(req);
    const id = body.p_notification_id;
    let updated = 0;
    for (const n of userNotifications) {
      if (!id || n.id === id) {
        if (!n.read_at) {
          n.read_at = nowIso;
          updated += 1;
        }
      }
    }
    return sendJson(res, 200, updated);
  }

  return sendJson(res, 200, []);
});

async function waitForHttp(url, timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(url);
      if (r.status > 0) return r.status;
    } catch {}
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
  } catch {}
}

async function signInAs(context, email, trackers) {
  await context.clearCookies();
  const page = await context.newPage();
  attachTrackers(page, trackers);
  await page.goto(`http://127.0.0.1:${WEB_PORT}/sign-in`, { waitUntil: "load", timeout: 60000 });
  await page.evaluate(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
  await page.goto(`http://127.0.0.1:${WEB_PORT}/sign-in`, { waitUntil: "load", timeout: 60000 });
  await page.locator("#email").waitFor({ timeout: 30000 });
  await page.waitForFunction(
    () => {
      const form = document.querySelector("form");
      const btn = form?.querySelector('button[type="submit"]');
      return (
        Boolean(form) &&
        Object.keys(form).some((k) => k.startsWith("__reactProps$")) &&
        Boolean(btn) &&
        !btn.hasAttribute("disabled")
      );
    },
    { timeout: 30000 },
  );
  await page.fill("#email", email);
  await page.fill("#password", "RoleQaPass!123");
  await page.click('form button[type="submit"]');
  await page.waitForFunction(() => !window.location.pathname.startsWith("/sign-in"), { timeout: 30000 });
  await page.waitForTimeout(450);
  return page;
}

function attachTrackers(page, trackers) {
  page.on("console", (msg) => {
    if (msg.type() === "error") trackers.consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => {
    trackers.pageErrors.push(err.message || String(err));
  });
}

const HOME_WIDTHS = [320, 390, 768, 1024, 1280, 1440, 1920];

async function assertDiscoveryFilters(page, snap) {
  // Stub this read only: the featured strip must stay independent of public search.
  const profiles = Array.from({ length: 6 }, (_, index) => ({
    ...EXTRA_PUBLIC_TUTORS[0], profile_id: `portrait-${index}`, display_name: `Gia sư Lan ${index + 1}`,
  }));
  await page.route(`http://127.0.0.1:${API_PORT}/api/tutors?*`, async (route) => {
    const query = new URL(route.request().url()).searchParams;
    const items = query.get("limit") === "6" ? profiles : query.get("q") === "Không có" ? [] : profiles.slice(0, 1);
    await route.fulfill({ json: { items, total: items.length }, headers: { "access-control-allow-origin": "*" } });
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of ["/", "/tutors"]) {
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto(`http://127.0.0.1:${WEB_PORT}${path}`);
    const prompt = "Tìm theo tên, mã số gia sư, trường học";
    const search = page.getByRole("searchbox", { name: prompt, exact: true });
    await search.waitFor();
    assert.equal(await search.getAttribute("placeholder"), prompt);
    for (const width of [1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await search.evaluate((el) => {
        const hint = getComputedStyle(el, "::placeholder");
        const input = getComputedStyle(el);
        const ctx = document.createElement("canvas").getContext("2d");
        ctx.font = [hint.fontWeight, hint.fontSize, hint.fontFamily].join(" ");
        return Number(hint.opacity) < 1 && Number(hint.opacity) > 0 && hint.color !== input.color
          && hint.color !== "rgba(0, 0, 0, 0)" && Number(input.opacity) === 1
          && ctx.measureText(el.placeholder).width < el.clientWidth;
      }), `${path} expected a muted, complete search prompt at ${width}px`);
    }
    await page.setViewportSize({ width: 320, height: 900 });
    await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    const label = page.locator('label[for="tutor-keyword"]');
    assert.equal(await label.textContent(), prompt);
    assert.ok(await label.evaluate((el) => {
      const box = el.getBoundingClientRect();
      return box.width > 1 && box.height > 1 && box.left >= 0 && box.right <= innerWidth
        && el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight;
    }), `${path} search label clipped at 320 px / 200% text`);
    assert.equal(await search.evaluate((el) => getComputedStyle(el, "::placeholder").color), "rgba(0, 0, 0, 0)");
    const grade = page.locator("#tutor-filter-grade");
    await grade.focus();
    const gradeValue = page.locator("#tutor-filter-grade + .tb-filter-value");
    assert.equal(await gradeValue.innerText(), "Tất cả trình độ");
    assert.ok(await gradeValue.evaluate((el) => el.clientWidth > 0 && el.scrollWidth <= el.clientWidth
      && el.scrollHeight <= el.clientHeight && el.offsetHeight >= 44));
    await grade.press("ArrowDown");
    await page.waitForURL((url) => Boolean(url.searchParams.get("grade")));
    assert.equal(await gradeValue.innerText(), await grade.locator("option:checked").innerText());
    await grade.press("Home");
    await page.waitForURL((url) => !url.searchParams.has("grade"));
    await search.fill("Lan");
    await page.locator("#tutor-filter-subject").selectOption("Toán");
    await page.waitForURL((url) => url.searchParams.get("subject") === "Toán" && !url.searchParams.has("q"));
    await page.getByText(/Từ khóa chưa áp dụng/).waitFor();
    await search.press("Enter");
    await page.waitForURL((url) => url.searchParams.get("q") === "Lan");
    for (const count of [1, 0]) {
      if (!count) {
        await search.fill("Không có");
        await search.press("Enter");
        await page.getByText("Không tìm thấy gia sư phù hợp", { exact: true }).waitFor();
      }
      const result = page.getByText(`${count} kết quả`, { exact: true });
      await result.waitFor();
      assert.equal(await page.locator(".tutor-card-interactive").count(), count);
      const strip = page.getByTestId("home-featured-tutors-strip");
      if (path === "/") {
        await strip.getByText("6/6", { exact: true }).waitFor();
        assert.equal(await strip.evaluate((el) => getComputedStyle(el).position), "static");
        assert.equal(await strip.getByRole("link").count(), 6);
        assert.equal(await strip.getByText(/kết quả/).count(), 0);
      } else assert.equal(await strip.count(), 0);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${path} overflow with ${count} results`);
      await snap(page, `discovery-${path === "/" ? "home" : "tutors"}-${count}.png`);
    }
    const reset = page.getByRole("button", { name: "Đặt lại bộ lọc", exact: true });
    assert.equal(await reset.count(), 1);
    await reset.press("Enter");
    await page.waitForURL((url) => !url.search && url.pathname === path);
    assert.ok(await search.evaluate((el) => el === document.activeElement));
    assert.equal(await search.inputValue(), "");
    assert.equal(await reset.count(), 0);
  }
  console.log("  ✔ Home and /tutors: 320 px, 200% text, six featured vs 1/0 matching, keyboard and draft filters");
}

async function assertLearnerRail(page, visualQaDir) {
  const names = ["Minh Quân", "Thanh Hằng", "Khánh Linh", "Hữu Phúc", "Thúy Vy", "Đức Anh"];
  const tutors = Array.from({ length: 10 }, (_, index) => ({
    ...EXTRA_PUBLIC_TUTORS[index % 2], profile_id: `portrait-${index}`, tutor_code: String(100001 + index),
    approved_gender: [0, 3, 5].includes(index) ? "male" : "female",
    display_name: names[index] || `Gia sư ${index + 1}`,
  }));
  await page.route(`http://127.0.0.1:${API_PORT}/api/tutors?*`, async (route) => {
    const params = new URL(route.request().url()).searchParams;
    const items = tutors.slice(0, Number(params.get("limit")));
    await route.fulfill({ json: { items, total: tutors.length }, headers: { "access-control-allow-origin": "*" } });
  });
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto(`http://127.0.0.1:${WEB_PORT}/`);
  const rail = page.getByTestId("home-featured-tutors-strip");
  await rail.getByText("6/6", { exact: true }).waitFor();
  await page.getByTestId("tutor-directory-card").nth(9).waitFor();
  const cards = page.getByTestId("tutor-directory-card");
  // Read layout coordinates, not the staggered entrance animation's temporary transforms.
  const portraits = await rail.getByRole("link").evaluateAll((links) => links.map((a) => ({
    left: a.offsetLeft, top: a.offsetTop, width: a.offsetWidth, height: a.offsetHeight,
  })));
  assert.equal(portraits.length, 6);
  assert.equal(new Set(portraits.map((p) => p.left)).size, 2);
  assert.equal(new Set(portraits.map((p) => p.top)).size, 3);
  assert.ok(portraits.every((p) => p.width >= 100 && Math.abs(p.height - p.width * 4 / 3) < 1));
  assert.equal(await cards.evaluateAll((nodes) => new Set(nodes.map((node) => node.offsetLeft)).size), 2);
  const origin = await page.locator("#market").evaluate((el) => el.getBoundingClientRect().top + scrollY - 76);
  for (const distance of [0, 350, 120]) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), origin + distance);
    await page.waitForFunction((target) => Math.abs(scrollY - target) < 2, origin + distance);
    const bounds = await rail.boundingBox();
    assert.ok(Math.abs(bounds.y - 76) <= 1 && bounds.width === 240 && bounds.y + bounds.height < 720);
    if (visualQaDir && distance !== 120) {
      await page.screenshot({ path: path.join(visualQaDir, `learner-rail-${distance}.png`), animations: "disabled" });
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.locator("#market").evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 76, behavior: "instant" }));
  await page.locator("#tutor-filter-grade").selectOption("grade_12");
  const reset = page.getByRole("button", { name: "Đặt lại bộ lọc", exact: true });
  await reset.waitFor();
  await page.getByText("10 kết quả", { exact: true }).waitFor();
  if (visualQaDir) await page.screenshot({ path: path.join(visualQaDir, "learner-rail-filters.png"), animations: "disabled" });
  await reset.click();
  await page.waitForURL((url) => !url.search);
  await page.setViewportSize({ width: 1280, height: 550 });
  assert.equal(await rail.evaluate((el) => getComputedStyle(el).position), "static");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByTestId("tutor-directory-card").nth(9).waitFor();
  assert.equal(await rail.evaluate((el) => getComputedStyle(el).position), "static");
  const filters = await page.locator(".tb-finder").boundingBox();
  assert.ok((await rail.boundingBox()).y >= filters.y + filters.height);
  await page.locator("#market").evaluate((el) => window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 72, behavior: "instant" }));
  if (visualQaDir) await page.screenshot({ path: path.join(visualQaDir, "learner-rail-mobile.png"), animations: "disabled" });
  console.log("  ✔ Learner: 240px sticky 2×3 portrait rail, two-column results, down/up scrolling and short/mobile fallback");
}

async function assertTutorDirectoryPages(page, visualQaDir) {
  const tutors = Array.from({ length: 25 }, (_, index) => ({
    ...EXTRA_PUBLIC_TUTORS[index % 2], profile_id: `listing-${index}`,
    tutor_code: String(100001 + index), display_name: `Gia sư ${index + 1}`,
  }));
  await page.route(`http://127.0.0.1:${API_PORT}/api/tutors?*`, async (route) => {
    const params = new URL(route.request().url()).searchParams;
    const offset = Number(params.get("offset"));
    const limit = Number(params.get("limit"));
    const results = params.get("q") ? tutors.slice(0, 2) : tutors;
    await route.fulfill({
      json: { items: results.slice(offset, offset + limit), total: results.length, offset, limit },
      headers: { "access-control-allow-origin": "*" },
    });
  });
  await page.setViewportSize({ width: 1228, height: 840 });
  await page.locator("header nav").first().getByRole("link", { name: "Tìm gia sư" }).click();
  await page.waitForURL((url) => url.pathname === "/tutors");
  await page.locator("#tutor-filter-grade").selectOption("grade_12");
  await page.waitForURL((url) => url.searchParams.get("grade") === "grade_12");
  const cards = page.getByTestId("tutor-directory-card");
  const next = page.getByRole("button", { name: "Trang sau" });
  const seen = [];
  for (const number of [1, 2, 3]) {
    await page.getByText(`Trang ${number} / 3 (25 gia sư)`, { exact: true }).waitFor();
    await cards.first().getByText(`Gia sư ${1 + (number - 1) * 12}`, { exact: true }).waitFor();
    assert.equal(new URL(page.url()).searchParams.get("grade"), "grade_12");
    seen.push(...await cards.locator("h3").allTextContents());
    if (number === 3) {
      assert.equal(await cards.count(), 1);
      assert.ok(await next.isDisabled());
      break;
    }
    for (const [width, columns] of [[390, 1], [768, 2], [1228, 3]]) {
      await page.setViewportSize({ width, height: 840 });
      const tops = await cards.evaluateAll((nodes) => nodes.map((el) => el.offsetTop));
      assert.equal(tops.length, 12);
      assert.ok([...new Set(tops)].every((top) => tops.filter((t) => t === top).length === columns));
    }
    await next.scrollIntoViewIfNeeded();
    if (visualQaDir) await page.screenshot({ path: path.join(visualQaDir, `tutors-page-${number}.png`), animations: "disabled" });
    await next.click();
  }
  assert.deepEqual(seen, tutors.map((tutor) => tutor.display_name));
  await page.getByRole("button", { name: "Trang trước" }).click();
  await cards.first().getByText("Gia sư 13", { exact: true }).waitFor();
  const detail = new URL(await cards.first().getByRole("link", { name: "Xem hồ sơ" }).getAttribute("href"), page.url());
  assert.equal(detail.searchParams.get("returnTo"), "/tutors?grade=grade_12&page=2");
  const search = page.getByRole("searchbox");
  await search.fill("Gia sư");
  await search.press("Enter");
  await page.getByText("2 kết quả", { exact: true }).waitFor();
  assert.equal(await cards.count(), 2);
  assert.equal(await next.count(), 0);
  assert.equal(new URL(page.url()).searchParams.has("page"), false);
  console.log("  ✔ Header /tutors: 12 + 12 + 1 unique profiles, full 1/2/3-column rows, previous, return URL and small search");
}

async function assertViewportLayout(page, label, widths = [1440, 1024, 768, 390]) {
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(150);
    const metrics = await page.evaluate(() => ({
      mainCount: document.querySelectorAll("main").length,
      nestedMain: document.querySelectorAll("main main").length,
      overflow: document.documentElement.scrollWidth > window.innerWidth,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      deadMessages: document.querySelectorAll('a[href="/messages"], a[href^="/messages/"]').length,
      smallMobileInputs:
        window.innerWidth < 768
          ? [...document.querySelectorAll("main input, main select, main textarea")]
              .filter((el) => el.getBoundingClientRect().width > 0 && el.type !== "checkbox" && el.type !== "radio")
              .map((el) => ({ name: el.name || el.id, font: parseFloat(getComputedStyle(el).fontSize) }))
              .filter((x) => x.font < 16)
          : [],
    }));
    assert.equal(metrics.mainCount, 1, `[${label}@${width}] expected exactly 1 <main>`);
    assert.equal(metrics.nestedMain, 0, `[${label}@${width}] nested <main> detected`);
    assert.equal(
      metrics.overflow,
      false,
      `[${label}@${width}] horizontal overflow (${metrics.scrollWidth} > ${metrics.innerWidth})`,
    );
    if (/^(guest|admin)/i.test(label)) {
      assert.equal(metrics.deadMessages, 0, `[${label}@${width}] /messages link must stay hidden for Guest/Admin`);
    }
    assert.deepEqual(
      metrics.smallMobileInputs,
      [],
      `[${label}@${width}] mobile inputs below 16px: ${JSON.stringify(metrics.smallMobileInputs)}`,
    );
  }
  // 200% text zoom at 390px and 1024px
  for (const width of [1024, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });
    await page.waitForTimeout(150);
    const zoomedOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "";
    });
    assert.equal(zoomedOverflow, false, `[${label}@${width} 200% zoom] horizontal overflow`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

const tsconfigPath = path.join(FRONTEND_DIR, "tsconfig.json");
const nextEnvPath = path.join(FRONTEND_DIR, "next-env.d.ts");
const origTsconfig = readFileSync(tsconfigPath);
const origNextEnv = readFileSync(nextEnvPath);

const outputDir = path.join(FRONTEND_DIR, ".next", "role-layout-qa");
mkdirSync(outputDir, { recursive: true });

let apiProc = null;
let webProc = null;
let browser = null;

try {
  await new Promise((resolve) => supabaseServer.listen(STUB_PORT, "127.0.0.1", resolve));
  const cleanEnv = {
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
        ...cleanEnv,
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

  webProc = spawn(
    process.execPath,
    [NEXT_BIN, ...(process.env.ROLE_QA_PRODUCTION === "1" ? ["start"] : ["dev", "--turbo"]), "-H", "127.0.0.1", "-p", String(WEB_PORT)],
    {
      cwd: FRONTEND_DIR,
      env: {
        ...cleanEnv,
        NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${STUB_PORT}`,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "local-stub-anon-key",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "local-stub-anon-key",
        NEXT_PUBLIC_API_BASE_URL: `http://127.0.0.1:${API_PORT}`,
      },
      stdio: "ignore",
    },
  );
  await waitForHttp(`http://127.0.0.1:${WEB_PORT}/`, 90000);

  const exePath = findBrowserExecutable();
  browser = await chromium.launch({ headless: true, executablePath: exePath });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.route("**/*", (route) =>
    ["127.0.0.1", "localhost"].includes(new URL(route.request().url()).hostname)
      ? route.continue()
      : route.abort(),
  );
  const trackers = { consoleErrors: [], pageErrors: [] };

  const visualQaDir = process.env.VISUAL_QA_DIR || "";
  if (visualQaDir) mkdirSync(visualQaDir, { recursive: true });
  async function snapVisual(page, fileName, viewport) {
    if (!visualQaDir) return;
    if (viewport) await page.setViewportSize(viewport);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(visualQaDir, fileName), fullPage: false, animations: "disabled" });
  }

  // 1. Guest Full-Width Homepage (R1-R3, R8, D1-D5) + Laptop 1280x720 + Multi-Viewport + 200% Zoom + Filter/Return Restore
  const guestPage = await context.newPage();
  attachTrackers(guestPage, trackers);
  await guestPage.setViewportSize({ width: 1280, height: 720 });
  await guestPage.goto(`http://127.0.0.1:${WEB_PORT}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await guestPage.getByTestId("home-featured-tutors-strip").getByRole("link").first().waitFor({ timeout: 30000 });
  const launcher = guestPage.getByTestId("floating-chat-launcher");
  await launcher.evaluate((button) => Promise.all(button.getAnimations().map((anim) => anim.finished)));
  const shell = await launcher.evaluate((button) => {
    const bounds = button.getBoundingClientRect();
    const main = document.querySelector("main");
    return {
      reservesViewport: parseFloat(getComputedStyle(main).minHeight) >= innerHeight - 58,
      position: getComputedStyle(button).position,
      hasRail: !!button.closest(".tb-chat-rail"),
      rightGap: document.documentElement.clientWidth - bounds.right,
      bottomGap: innerHeight - bounds.bottom,
    };
  });
  assert.ok(shell.reservesViewport, "Reserve space before route data arrives to prevent footer shifts");
  assert.equal(shell.position, "fixed");
  assert.equal(shell.hasRail, false, "Chat must not add a full-width bottom bar");
  assert.ok(shell.rightGap >= 12 && shell.rightGap <= 40 && shell.bottomGap >= 12 && shell.bottomGap <= 40);
  await launcher.press("Enter");
  const dock = guestPage.getByTestId("floating-chat-dock");
  await dock.getByRole("button", { name: "Thu gọn khung chat" }).waitFor();
  await guestPage.keyboard.press("Escape");
  await launcher.waitFor();
  assert.ok(await launcher.evaluate((button) => document.activeElement === button));
  // D1 & E1: Compact full-width desktop header (<= 64px) & tall full-bleed Hero at 1280x720
  const guestHeaderMetrics = await guestPage.locator("header").first().evaluate((el) => ({
    height: el.getBoundingClientRect().height,
    width: el.getBoundingClientRect().width,
  }));
  assert.ok(guestHeaderMetrics.height <= 64, `Expected compact desktop header <= 64px at 1280x720, got ${guestHeaderMetrics.height}`);
  assert.ok(guestHeaderMetrics.width >= 1260, `Expected full-width desktop header at 1280x720, got ${guestHeaderMetrics.width}`);
  const guestHeroMetrics = await guestPage.evaluate(() => {
    const hero = document.querySelector('[data-testid="home-hero-banner"]');
    const h1 = document.getElementById("hero-title");
    return {
      width: hero ? hero.getBoundingClientRect().width : 0,
      h1FontSize: h1 ? parseFloat(getComputedStyle(h1).fontSize) : 0,
    };
  });
  assert.ok(guestHeroMetrics.width >= 1260, `Expected full-bleed Hero at 1280x720, got ${guestHeroMetrics.width}`);
  assert.ok(guestHeroMetrics.h1FontSize >= 48, `Expected original large Hero h1 (>=48px) at 1280px, got ${guestHeroMetrics.h1FontSize}`);
  // E2, E3 & F5: Trust Bar, redundant tab bar, and embedded "Tìm kiếm gia sư đầy đủ" header/subtitle/count removed
  assert.equal(await guestPage.locator('section[aria-label="Cam kết nền tảng TutorBridge"]').count(), 0);
  assert.equal(await guestPage.getByRole("tablist", { name: "Chuyển mục khám phá" }).count(), 0);
  assert.equal(await guestPage.getByRole("heading", { name: "Tìm kiếm gia sư đầy đủ" }).count(), 0);
  assert.equal(await guestPage.getByText(/Lọc theo môn học, khối lớp/).count(), 0);
  assert.equal(await guestPage.getByText(/^\d+\s+kết quả$/).count(), 0);
  const strip = guestPage.getByTestId("home-featured-tutors-strip");
  const filterBox = await guestPage.locator("#market .tb-finder").boundingBox();
  const stripBox = await strip.boundingBox();
  assert.ok(stripBox && filterBox && stripBox.x + stripBox.width < filterBox.x && Math.abs(stripBox.y - filterBox.y) <= 1);
  const portrait = await strip.getByRole("link").first().boundingBox();
  assert.ok(portrait && portrait.width >= 44 && Math.abs(portrait.height - portrait.width * 4 / 3) <= 1);
  // Featured strip strictly displays up to 6 portraits with zero "Xem tất cả" footer button
  assert.equal(
    await guestPage.getByTestId("home-featured-tutors-strip").getByRole("button", { name: /Xem tất cả/i }).count(),
    0,
  );
  assert.ok(
    (await guestPage.getByTestId("home-featured-tutors-strip").getByRole("link").count()) <= 6,
    "Featured Tutors strip should display at most 6 portraits",
  );
  await snapVisual(guestPage, "01-guest-home-1280x720.png", { width: 1280, height: 720 });
  await guestPage.setViewportSize({ width: 1440, height: 900 });
  await snapVisual(guestPage, "01-guest-home-1440x900.png", { width: 1440, height: 900 });
  // E1: Full-width Header & Hero (>=1400px at 1440px), centered <=1200px body content below Hero
  const guest1440 = await guestPage.evaluate(() => ({
    headerWidth: document.querySelector("header")?.getBoundingClientRect().width ?? 0,
    heroWidth: document.querySelector('[data-testid="home-hero-banner"]')?.getBoundingClientRect().width ?? 0,
    contentWidth: document.querySelector('[data-testid="home-content-container"]')?.getBoundingClientRect().width ?? 0,
  }));
  assert.ok(guest1440.headerWidth >= 1400, `Expected full-width header at 1440px, got ${guest1440.headerWidth}`);
  assert.ok(guest1440.heroWidth >= 1400, `Expected full-bleed Hero at 1440px, got ${guest1440.heroWidth}`);
  assert.ok(guest1440.contentWidth <= 1205, `Expected centered <=1200px content container at 1440px, got ${guest1440.contentWidth}`);
  // R2: Page-scrolling directory (no inner overflow-y-auto box)
  const dirOverflowY = await guestPage.getByTestId("home-tutor-directory").evaluate((el) => getComputedStyle(el).overflowY);
  assert.notEqual(dirOverflowY, "auto", "Embedded tutor directory should scroll with the page, not inside an inner scroll box");
  // R3: Avatar-only featured strip (no visible text metadata lines or "Xem hồ sơ" buttons)
  assert.equal(
    await guestPage.getByTestId("home-featured-tutors-strip").getByRole("link", { name: "Xem hồ sơ", exact: true }).count(),
    0,
  );
  const featuredStripLinksText = await guestPage
    .getByTestId("home-featured-tutors-strip")
    .locator("a")
    .evaluateAll((nodes) => nodes.map((el) => (el.textContent || "").trim()));
  assert.ok(
    featuredStripLinksText.every((txt) => !txt.includes("Gia sư Lan") && !txt.includes("ĐH Sư phạm") && !txt.includes("Xem hồ sơ")),
    `Featured avatar strip must be avatar-only without text metadata, got: ${JSON.stringify(featuredStripLinksText)}`,
  );
  const guestNavText = await guestPage.locator("header nav").first().innerText();
  assert.ok(
    guestNavText.includes("Trang chủ") &&
      guestNavText.includes("Tìm gia sư") &&
      guestNavText.includes("Bảng tin lớp"),
    `Guest header nav mismatch: ${guestNavText}`,
  );
  assert.ok(!guestNavText.includes("Tin nhắn"));
  assert.doesNotMatch(await guestPage.locator("main").innerText(), /học thử/i);
  await assertViewportLayout(guestPage, "GuestHome", HOME_WIDTHS);
  const discovery = await context.newPage();
  attachTrackers(discovery, trackers);
  await assertDiscoveryFilters(discovery, async (page, fileName) => {
    if (visualQaDir) await page.screenshot({ path: path.join(visualQaDir, fileName), fullPage: true });
  });
  await discovery.close();

  // Filter on embedded directory & verify returnTo round-trip restores filter
  await guestPage.locator("#tutor-filter-subject").selectOption("Tiếng Anh");
  await guestPage.waitForFunction(() => window.location.search.includes("subject=Ti"));
  await guestPage.locator("#market .tutor-card-interactive a").first().click();
  await guestPage.waitForURL((u) => u.pathname === `/tutors/${TUTOR_2_PROFILE_ID}`);
  await guestPage.getByRole("heading", { name: "THÔNG TIN GIA SƯ" }).waitFor({ timeout: 15000 });
  await guestPage.getByRole("link", { name: /Quay lại/ }).first().click();
  await guestPage.waitForURL((u) => u.pathname === "/" && u.searchParams.get("subject") === "Tiếng Anh");
  assert.equal(await guestPage.locator("#tutor-filter-subject").inputValue(), "Tiếng Anh");
  console.log("  ✔ Guest full-width homepage (R1-R3), multi-viewport + 200% zoom, and filter/return restore");
  await guestPage.close();

  // 2. Learner Homepage (R4, R6, R8) + Header Nav + Account Dropdown + B7 Nomination CTA & Prefill
  const learnerPage = await signInAs(context, "learner@roleqa.test", trackers);
  await learnerPage.goto(`http://127.0.0.1:${WEB_PORT}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await learnerPage.getByTestId("home-featured-tutors-strip").getByRole("link").first().waitFor({ timeout: 30000 });
  const learnerNavText = await learnerPage.locator("header nav").first().innerText();
  assert.ok(
    learnerNavText.includes("Trang chủ") &&
      learnerNavText.includes("Tìm gia sư") &&
      learnerNavText.includes("Bảng tin lớp") &&
      learnerNavText.includes("Yêu cầu học của tôi") &&
      learnerNavText.includes("Lịch học"),
    `Learner header nav mismatch: ${learnerNavText}`,
  );
  assert.ok(!learnerNavText.includes("Tin nhắn"), `Learner header must omit Tin nhắn: ${learnerNavText}`);
  assert.equal(await learnerPage.getByTestId("floating-chat-launcher").count(), 1, "Learner should render bottom-right FloatingChatDock launcher");
  // E2 & E3: Learner homepage omits Trust Bar and redundant [Tìm gia sư | Bảng tin lớp] tab bar
  assert.equal(await learnerPage.locator('section[aria-label="Cam kết nền tảng TutorBridge"]').count(), 0);
  assert.equal(await learnerPage.getByRole("tablist", { name: "Chuyển mục khám phá" }).count(), 0);
  // R4: Account dropdown hides "Hồ sơ gia sư" in Learner Mode
  await learnerPage.locator('header button.account-trigger').click();
  const learnerAcctMenu = await learnerPage.locator("#account-menu").innerText();
  assert.ok(learnerAcctMenu.includes("Thông tin tài khoản") && learnerAcctMenu.includes("Trạng thái xác minh"));
  assert.ok(!learnerAcctMenu.includes("Hồ sơ gia sư"), "Learner account dropdown must hide Hồ sơ gia sư");
  await learnerPage.keyboard.press("Escape");
  await snapVisual(learnerPage, "02-learner-home-1280x720.png", { width: 1280, height: 720 });
  await assertViewportLayout(learnerPage, "LearnerHome", HOME_WIDTHS);

  // E3: Learner navigates to Bảng tin lớp (/classes) & Tìm gia sư (/tutors) directly via Header links inside centered 1,200 px shell
  await learnerPage.locator("header nav").first().getByRole("link", { name: "Bảng tin lớp" }).click();
  await learnerPage.waitForURL((u) => u.pathname === "/classes", { timeout: 15000 });
  await learnerPage.getByText("Toán 12 luyện thi tại Thủ Đức").waitFor({ timeout: 20000 });
  await learnerPage.setViewportSize({ width: 1440, height: 900 });
  const classesMainWidth = await learnerPage.locator("main").evaluate((el) => el.getBoundingClientRect().width);
  assert.ok(classesMainWidth <= 1205, `Expected centered <=1200px <main> on /classes at 1440px, got ${classesMainWidth}`);
  await snapVisual(learnerPage, "02-learner-classes-1280x720.png", { width: 1280, height: 720 });
  await learnerPage.locator("header nav").first().getByRole("link", { name: "Tìm gia sư" }).click();
  await learnerPage.waitForURL((u) => u.pathname === "/tutors", { timeout: 15000 });
  await learnerPage.getByText("Gia sư Lan").first().waitFor({ timeout: 20000 });
  await snapVisual(learnerPage, "02-learner-tutors-1280x720.png", { width: 1280, height: 720 });

  await learnerPage.goto(`http://127.0.0.1:${WEB_PORT}/tutors/${TUTOR_PROFILE_ID}`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await learnerPage.getByRole("heading", { name: "THÔNG TIN GIA SƯ" }).waitFor({ timeout: 30000 });
  await snapVisual(learnerPage, "04-tutor-detail-1280x720.png", { width: 1280, height: 720 });
  const detailText = await learnerPage.locator("main").innerText();
  assert.match(detailText, /Mã số:\s*100001/);
  assert.match(detailText, /Tên gia sư:\s*Gia sư Lan/);
  assert.match(detailText, /Nhận dạy:/);
  assert.match(detailText, /Các môn:/);
  assert.doesNotMatch(detailText, /Thông tin xác minh & quyền riêng tư/);
  const nominateBtn = learnerPage.getByRole("button", { name: "Đăng ký học với gia sư này" }).first();
  await nominateBtn.waitFor({ timeout: 30000 });
  const ctaBox = await nominateBtn.boundingBox();
  const reviewsBox = await learnerPage.getByTestId("tutor-google-maps-reviews").boundingBox();
  assert.ok(ctaBox && reviewsBox && ctaBox.y < reviewsBox.y, `CTA must sit above ratings: cta=${ctaBox?.y}, reviews=${reviewsBox?.y}`);
  await assertViewportLayout(learnerPage, "PublicTutorDetailB7");
  await Promise.all([
    learnerPage.waitForURL(
      (url) => url.pathname === "/requests/new" && url.searchParams.get("preferredTutorProfileId") === TUTOR_PROFILE_ID,
      { timeout: 30000 },
    ),
    nominateBtn.click(),
  ]);
  await learnerPage.getByRole("heading", { name: "Đăng ký học với gia sư Gia sư Lan" }).waitFor({ timeout: 30000 });
  const wizardCheck = await learnerPage.evaluate(() => {
    const budgetEl = document.getElementById("req-budget");
    const cityEl = document.getElementById("req-city");
    const mainText = document.querySelector("main")?.innerText || "";
    return {
      hasYellowCard: Boolean(document.querySelector('[data-testid="preferred-tutor-summary-card"]')),
      hasPublicArea: Boolean(document.getElementById("req-publicArea")),
      hasCityInput: Boolean(cityEl),
      cityValue: cityEl instanceof HTMLInputElement ? cityEl.value : "",
      hasSubtitle: mainText.includes("Thông tin rõ ràng giúp gia sư hiểu đúng nhu cầu"),
      hasPublicParens: /\(công khai/i.test(mainText),
      budgetMin: budgetEl?.getAttribute("min"),
      budgetStep: budgetEl?.getAttribute("step"),
    };
  });
  assert.equal(wizardCheck.hasYellowCard, false, "Batch 2 (1A) must remove yellow preferred-tutor card");
  assert.equal(wizardCheck.hasPublicArea, false, "Batch 2 (2A) must remove Khu vực field");
  assert.equal(wizardCheck.hasCityInput, true, "Batch 3 (FR-040) must restore required Thành phố field (#req-city)");
  assert.equal(wizardCheck.cityValue, "TP. Hồ Chí Minh", "Batch 3 (FR-040) Thành phố must default to TP. Hồ Chí Minh");
  assert.equal(wizardCheck.hasSubtitle, false, "Batch 2 (1A) must remove wizard subtitle");
  assert.equal(wizardCheck.hasPublicParens, false, "Batch 2 (2A) must remove '(công khai' labels");
  assert.equal(wizardCheck.budgetMin, "0");
  assert.equal(wizardCheck.budgetStep, "10000");
  await snapVisual(learnerPage, "05-learner-wizard-1280x720.png", { width: 1280, height: 720 });
  await assertViewportLayout(learnerPage, "LearnerWizardB7", [1440, 390]);

  await learnerPage.goto(`http://127.0.0.1:${WEB_PORT}/requests?published=demo-uuid-999`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await learnerPage.getByText("Toán 12 luyện thi tại Thủ Đức").waitFor({ timeout: 30000 });
  await snapVisual(learnerPage, "05-learner-requests-1280x720.png", { width: 1280, height: 720 });
  const requestsText = await learnerPage.locator("main").innerText();
  assert.match(requestsText, /Yêu cầu học của bạn đã được ghi nhận\./);
  assert.doesNotMatch(requestsText, /demo-uuid-999|Mã yêu cầu:/);
  assert.doesNotMatch(requestsText, /\bselection_expired\b/);
  assert.match(requestsText, /Ứng viên được chọn trước đó đã quá hạn 24 giờ mở thanh toán/);
  assert.match(requestsText, /88 Võ Văn Ngân, Thủ Đức, TP\. Thủ Đức, TP\.HCM/);
  assert.match(requestsText, /số 9, đường bình hưng hòa, Quận 10, TP\. Hồ Chí Minh/);
  const requestBadgeColors = await learnerPage.evaluate(() => {
    const findBadgeColors = (titleNeedle, badgeText) => {
      const card = [...document.querySelectorAll("main article")].find((a) =>
        (a.textContent || "").includes(titleNeedle),
      );
      if (!card) return "";
      const pill = [...card.querySelectorAll("span")].find(
        (s) => (s.textContent || "").trim() === badgeText,
      );
      if (!pill) return null;
      const style = getComputedStyle(pill);
      return [style.backgroundColor, style.color];
    };
    return {
      openClass: findBadgeColors("Toán 12 luyện thi tại Thủ Đức", "Đang tuyển"),
      assignedClass: findBadgeColors("Địa lý 8 (Đã giao lớp - kiểm tra địa chỉ)", "Đã giao lớp"),
    };
  });
  assert.deepEqual(requestBadgeColors.openClass, ["rgb(235, 243, 255)", "rgb(29, 78, 216)"]);
  assert.deepEqual(requestBadgeColors.assignedClass, ["rgb(233, 245, 237)", "rgb(33, 87, 63)"]);
  assert.match(requestsText, /Tất cả/);
  assert.match(requestsText, /Đang tuyển/);
  assert.match(requestsText, /Đã giao lớp/);
  assert.match(requestsText, /Đã đóng/);
  assert.doesNotMatch(requestsText, /Đang học thử/);
  assert.match(requestsText, /Đăng ký trực tiếp|Gia sư đề xuất/);
  await assertViewportLayout(learnerPage, "LearnerMyRequests", [1280, 390]);
  await snapVisual(learnerPage, "05-learner-requests-390.png", { width: 390, height: 844 });
  console.log("  ✔ Learner homepage, /tutors/[id], B7 wizard, and /requests 4-tab multi-viewport checks");
  await assertLearnerRail(learnerPage, visualQaDir);
  await assertTutorDirectoryPages(learnerPage, visualQaDir);
  await learnerPage.close();

  // 3. Tutor home shows real class cards directly below the raised search, with no extra board title.
  const tutorPage = await signInAs(context, "tutor@roleqa.test", trackers);
  const tutorHomeListings = [];
  function trackListings(request) {
    const { pathname } = new URL(request.url());
    if (pathname === "/api/classes" || pathname === "/api/tutors") tutorHomeListings.push(pathname);
  }
  tutorPage.on("request", trackListings);
  await tutorPage.setViewportSize({ width: 1280, height: 720 });
  await tutorPage.goto(`http://127.0.0.1:${WEB_PORT}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
  const tutorSearch = tutorPage.getByRole("search", { name: "Tìm lớp dạy" });
  await tutorSearch.waitFor({ timeout: 30000 });
  const tutorMain = tutorPage.locator("main");
  assert.equal(await tutorMain.getByRole("heading", { name: "Bảng tin lớp" }).count(), 0);
  const homeCards = tutorMain.getByTestId("class-board-card");
  await homeCards.nth(1).waitFor({ timeout: 30000 });
  const initialHomeCount = await homeCards.count();
  assert.match(await tutorMain.innerText(), /Học phí:\s*2\.000\.000 ₫\/tháng/);
  assert.match(await tutorMain.innerText(), /Học phí:\s*1\.600\.000 ₫\/tháng/);
  assert.deepEqual(tutorHomeListings, ["/api/classes"]);
  const schedule = tutorSearch.getByLabel("Loại lịch học", { exact: true });
  const tuition = tutorSearch.getByLabel("Học phí/buổi", { exact: true });
  const area = tutorSearch.getByLabel("Khu vực", { exact: true });
  const resetClasses = tutorSearch.getByRole("button", { name: "Đặt lại bộ lọc" });
  assert.equal(await tutorSearch.getByRole("combobox").count(), 5);
  assert.equal(await tutorSearch.getByRole("button", { name: "Tìm lớp" }).count(), 0);
  assert.ok(await resetClasses.isDisabled());
  const checkClassPlacement = async () => {
    const banner = await tutorMain.getByTestId("home-hero-banner").boundingBox();
    const finder = await tutorMain.locator(".tb-finder").boundingBox();
    const firstCard = await homeCards.first().boundingBox();
    assert.ok(Math.abs(banner.y + banner.height - finder.y - 52) <= 1, "Search must overlap the yellow banner by 52px");
    const gap = firstCard.y - (finder.y + finder.height);
    assert.ok(gap >= 0 && gap <= 36, "Cards should follow the raised filters directly: gap=" + gap);
  };
  assert.equal(await tutorMain.getByRole("link", { name: "Ứng tuyển của tôi" }).getAttribute("href"), "/applications");
  assert.equal(await tutorMain.getByRole("link", { name: "Hồ sơ gia sư" }).getAttribute("href"), "/tutor/profile");
  // D2: Assert Tutor Hero accent phrase & subtitle render on 1 unbroken line (0 orphan wrapping) at 1280x720 and 1440x900
  for (const vp of [{ width: 1280, height: 720 }, { width: 1440, height: 900 }]) {
    await tutorPage.setViewportSize(vp);
    await checkClassPlacement();
    const heroCheck = await tutorPage.evaluate(() => {
      const accent = document.querySelector('[data-testid="tutor-hero-accent"]');
      const subtitle = document.querySelector('[data-testid="tutor-hero-subtitle"]');
      const market = document.querySelector("main .tb-market");
      const header = document.querySelector("header");
      const singleLine = (el) => {
        if (!el) return { ok: false, height: 0, lineHeight: 0 };
        const rect = el.getBoundingClientRect();
        const cs = getComputedStyle(el);
        const lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.25;
        return { ok: rect.height <= lh * 1.45, height: rect.height, lineHeight: lh };
      };
      return {
        bottom: market?.getBoundingClientRect().bottom ?? 0,
        accent: singleLine(accent),
        subtitle: singleLine(subtitle),
        heroWidth: document.querySelector('[data-testid="home-hero-banner"]')?.getBoundingClientRect().width ?? 0,
        contentWidth: document.querySelector('[data-testid="home-content-container"]')?.getBoundingClientRect().width ?? 0,
        headerHeight: header ? header.getBoundingClientRect().height : 9999,
      };
    });
    assert.ok(heroCheck.bottom >= vp.height - 1, "The tutor surface must cover the space below the quick search");
    assert.ok(heroCheck.accent.ok, `Tutor hero accent wrapped onto >1 line at ${vp.width}px: ${JSON.stringify(heroCheck.accent)}`);
    assert.ok(heroCheck.subtitle.ok, `Tutor hero subtitle wrapped onto >1 line at ${vp.width}px: ${JSON.stringify(heroCheck.subtitle)}`);
    assert.ok(heroCheck.headerHeight <= 64, `Tutor desktop header > 64px at ${vp.width}px: ${heroCheck.headerHeight}`);
    assert.ok(heroCheck.heroWidth >= vp.width - 20, `Tutor Hero should span full viewport width at ${vp.width}px, got ${heroCheck.heroWidth}`);
    assert.ok(heroCheck.contentWidth <= 1205, `Tutor search container should stay centered <=1200px, got ${heroCheck.contentWidth}`);
  }
  await snapVisual(tutorPage, "03-tutor-home-1280x720.png", { width: 1280, height: 720 });
  await snapVisual(tutorPage, "03-tutor-home-1440x900.png", { width: 1440, height: 900 });
  const tutorNavText = await tutorPage.locator("header nav").first().innerText();
  assert.ok(
    tutorNavText.includes("Trang chủ") &&
      tutorNavText.includes("Bảng tin lớp") &&
      tutorNavText.includes("Ứng tuyển của tôi") &&
      tutorNavText.includes("Lịch dạy") &&
      tutorNavText.includes("Giao dịch"),
    `Tutor header nav mismatch: ${tutorNavText}`,
  );
  assert.ok(!tutorNavText.includes("Tin nhắn"), `Tutor header must omit Tin nhắn: ${tutorNavText}`);
  assert.equal(await tutorPage.getByTestId("floating-chat-launcher").count(), 1, "Tutor should render bottom-right FloatingChatDock launcher");
  // R4: Account dropdown shows "Hồ sơ gia sư" in Tutor Mode
  await tutorPage.locator("header button.account-trigger").click();
  const tutorAcctMenu = await tutorPage.locator("#account-menu").innerText();
  assert.ok(tutorAcctMenu.includes("Hồ sơ gia sư"), "Tutor account dropdown must show Hồ sơ gia sư");
  await tutorPage.keyboard.press("Escape");
  await assertViewportLayout(tutorPage, "TutorHome", HOME_WIDTHS);
  await snapVisual(tutorPage, "03-tutor-home-390.png", { width: 390, height: 844 });
  await checkClassPlacement();

  await tutorPage.setViewportSize({ width: 320, height: 900 });
  await tutorPage.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  assert.equal(await tutorSearch.getByRole("combobox").count(), 2);
  const moreClassFilters = tutorSearch.getByRole("button", { name: "Bộ lọc khác", exact: true });
  assert.equal(await moreClassFilters.getAttribute("aria-expanded"), "false");
  const gradeSelect = tutorSearch.getByLabel("Trình độ / Lớp", { exact: true });
  await gradeSelect.focus();
  await gradeSelect.press("ArrowDown");
  const wrappedGrade = tutorPage.locator("#class-filter-grade + .tb-filter-value");
  assert.equal(await wrappedGrade.innerText(), await gradeSelect.locator("option:checked").innerText());
  assert.ok(await wrappedGrade.evaluate(el => el.clientWidth > 0 && el.scrollWidth <= el.clientWidth));
  await tutorPage.waitForURL(url => !!url.searchParams.get("c_grade"));
  await gradeSelect.press("Home");
  await tutorPage.waitForURL(url => !url.searchParams.has("c_grade"));
  await homeCards.nth(1).waitFor();
  await moreClassFilters.press("Enter");
  assert.equal(await tutorSearch.getByRole("combobox").count(), 5);
  const wrappedRate = tutorPage.locator("#class-filter-salary + .tb-filter-value");
  await tuition.selectOption("200_300");
  await tutorPage.waitForURL(url => url.searchParams.get("c_salary_range") === "200_300");
  assert.equal(await wrappedRate.innerText(), await tuition.locator("option:checked").innerText());
  assert.ok(await wrappedRate.evaluate(el => el.clientWidth > 0 && el.scrollWidth <= el.clientWidth));
  assert.ok(await tutorPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await resetClasses.press("Enter");
  await tutorPage.waitForURL(url => !url.search);
  await homeCards.nth(1).waitFor();
  assert.equal(await wrappedGrade.innerText(), "Tất cả trình độ");
  assert.ok(await tutorPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await tutorPage.evaluate(() => { document.documentElement.style.fontSize = ""; });

  // Each change filters in place without a submit button. Check the original mobile layout too.
  await snapVisual(tutorPage, "03-tutor-home-expanded-390.png", { width: 390, height: 844 });
  await schedule.selectOption("flexible");
  await tutorPage.waitForURL(url => url.searchParams.get("c_schedule_type") === "flexible");
  await tutorMain.getByText("1 lớp học đang tuyển", { exact: true }).waitFor({ timeout: 10000 });
  assert.match(await homeCards.first().innerText(), /Tiếng Anh giao tiếp linh hoạt Online/);
  await schedule.selectOption("fixed");
  await tutorPage.waitForURL(url => url.searchParams.get("c_schedule_type") === "fixed");
  await tuition.selectOption("over_400");
  await tutorPage.waitForURL(url => url.searchParams.get("c_salary_range") === "over_400");
  await tutorMain.getByText("Không có lớp phù hợp với bộ lọc").waitFor({ timeout: 10000 });
  await tuition.selectOption("200_300");
  await tutorPage.waitForURL(url => url.searchParams.get("c_salary_range") === "200_300");
  await area.selectOption("Thủ Đức");
  await tutorPage.waitForURL(url => url.searchParams.get("c_area") === "Thủ Đức");
  await tutorSearch.getByRole("button", { name: "Thu gọn bộ lọc (3)" }).click();
  assert.equal(await tutorSearch.getByRole("button", { name: "Bộ lọc khác (3)" }).getAttribute("aria-expanded"), "false");
  await tutorSearch.getByLabel("Môn học", { exact: true }).selectOption("Toán");
  await tutorPage.waitForURL(url => url.searchParams.get("c_subject") === "Toán");
  await gradeSelect.selectOption("grade_12");
  await tutorPage.waitForURL(url => url.pathname === "/" && url.searchParams.get("c_grade") === "grade_12");
  await tutorMain.getByText("1 lớp học đang tuyển", { exact: true }).waitFor({ timeout: 10000 });
  assert.equal(await homeCards.count(), 1);
  assert.ok((await homeCards.first().innerText()).includes("Toán 12 luyện thi tại Thủ Đức"));
  assert.ok(tutorHomeListings.every(path => path === "/api/classes"));
  tutorPage.off("request", trackListings);
  await tutorPage.setViewportSize({ width: 1440, height: 900 });
  await snapVisual(tutorPage, "03-tutor-home-filtered-1440x900.png", { width: 1440, height: 900 });
  await homeCards.first().getByRole("link", { name: "Xem chi tiết" }).click();
  await tutorPage.waitForURL((url) => url.pathname === "/classes/" + FIXED_CLASS_ID);
  await tutorMain.getByRole("link", { name: "Bảng tin lớp", exact: true }).click();
  await tutorPage.waitForURL((url) => url.pathname === "/" && url.searchParams.get("c_grade") === "grade_12");
  await homeCards.first().waitFor();
  assert.equal(await homeCards.count(), 1);
  assert.equal(await tutorSearch.getByLabel("Môn học", { exact: true }).inputValue(), "Toán");
  assert.equal(await gradeSelect.inputValue(), "grade_12");
  assert.equal(await tutorSearch.getByLabel("Khu vực", { exact: true }).inputValue(), "Thủ Đức");
  assert.equal(await schedule.inputValue(), "fixed");
  assert.equal(await tuition.inputValue(), "200_300");
  await tutorSearch.getByRole("button", { name: "Bỏ lọc Loại lịch: Lịch cố định" }).click();
  await tutorPage.waitForURL(url => !url.searchParams.has("c_schedule_type"));
  assert.equal(await schedule.inputValue(), "");
  assert.equal(await tuition.inputValue(), "200_300");
  await tutorSearch.getByLabel("Môn học", { exact: true }).selectOption("Tiếng Anh");
  await tutorMain.getByText("Không có lớp phù hợp với bộ lọc").waitFor({ timeout: 10000 });
  assert.equal(await homeCards.count(), 0);
  await tutorMain.getByRole("button", { name: "Đặt lại bộ lọc" }).click();
  await homeCards.nth(1).waitFor();
  assert.equal(await homeCards.count(), initialHomeCount);
  assert.equal(await tutorPage.evaluate(() => document.activeElement.id), "class-filter-subject");
  await tutorPage.waitForURL((url) => url.pathname === "/" && !url.search);

  // Header navigation still opens the complete standalone board with its own title and filters.
  const tutorNav = tutorPage.locator("header nav").first();
  await tutorNav.getByRole("link", { name: "Bảng tin lớp" }).click();
  await tutorPage.waitForURL((url) => url.pathname === "/classes" && !url.search);
  await tutorPage.getByRole("heading", { name: "Bảng tin lớp", exact: true }).waitFor();
  await tutorPage.getByText("Toán 12 luyện thi tại Thủ Đức").waitFor({ timeout: 30000 });
  await snapVisual(tutorPage, "03-tutor-classes-390.png", { width: 390, height: 844 });
  await snapVisual(tutorPage, "03-tutor-classes-1440x900.png", { width: 1440, height: 900 });
  await tutorPage.setViewportSize({ width: 1440, height: 900 });
  // F1 & F2: Month picker and top monthly-income disclaimer banner removed; uniform 4-week Học phí on every card
  assert.equal(await tutorPage.locator("#class-board-income-month").count(), 0);
  assert.equal(await tutorPage.getByTestId("class-board-income-disclaimer").count(), 0);
  assert.ok((await tutorPage.getByTestId("class-board-card").count()) >= 2);
  const tutorBoardText = await tutorPage.locator("main").innerText();
  assert.doesNotMatch(tutorBoardText, /Lương tháng \d{2}\/\d{4}/);
  assert.match(tutorBoardText, /ước tính cho 4 tuần, chưa trừ phí nhận lớp/);
  // F2: Uniform 4-week Học phí (250,000 × 2 × 4 = 2.000.000 ₫/tháng; 200,000 × 2 × 4 = 1.600.000 ₫/tháng)
  assert.match(tutorBoardText, /Học phí:\s*2\.000\.000 ₫\/tháng/);
  assert.match(tutorBoardText, /Học phí:\s*1\.600\.000 ₫\/tháng/);
  // F3: Fixed stays "Lịch cố định", flexible renders "Lịch sắp xếp"
  assert.match(tutorBoardText, /Đang tuyển · Lịch cố định/);
  assert.match(tutorBoardText, /Đang tuyển · Lịch sắp xếp/);

  // F4: Tutor Profile omits "Cập nhật giấy tờ xác minh" & "Đang công khai trên danh sách" while keeping "Trạng thái xác minh"
  await tutorPage.goto(`http://127.0.0.1:${WEB_PORT}/tutor/profile`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await tutorPage.getByRole("link", { name: "Trạng thái xác minh" }).waitFor({ timeout: 30000 });
  const tutorProfileText = await tutorPage.locator("main").innerText();
  assert.doesNotMatch(tutorProfileText, /Cập nhật giấy tờ xác minh/);
  assert.doesNotMatch(tutorProfileText, /Đang công khai trên danh sách/);
  await snapVisual(tutorPage, "07-tutor-profile-1280x720.png", { width: 1280, height: 720 });
  const uniformBorder = (el) => {
    const style = getComputedStyle(el);
    return style.borderTopWidth === "1px" && style.borderTopColor === style.borderRightColor;
  };
  assert.ok(await tutorPage.locator("main aside").filter({ hasText: "Tên hiển thị công khai" }).evaluate(uniformBorder));
  await tutorPage.getByRole("button", { name: "Chỉnh sửa hồ sơ", exact: true }).click();
  const editor = tutorPage.locator("main section").filter({ has: tutorPage.getByRole("heading", { name: "Chỉnh sửa hồ sơ" }) }).last();
  await editor.waitFor();
  assert.ok(await editor.evaluate(uniformBorder));
  await snapVisual(tutorPage, "07-tutor-profile-edit-390.png", { width: 390, height: 844 });
  await tutorPage.getByRole("button", { name: "Hủy", exact: true }).click();
  await tutorPage.getByRole("button", { name: "Chỉnh sửa hồ sơ", exact: true }).waitFor();

  // Open fixed class detail -> verify B5 heading + B7 private invitation banner + Tutor /classes back link
  await tutorPage.goto(`http://127.0.0.1:${WEB_PORT}/classes/${FIXED_CLASS_ID}`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await tutorPage.getByText("Bạn được người học đề xuất cho lớp này").waitFor({ timeout: 30000 });
  await tutorPage.getByRole("heading", { name: "Lịch học cố định" }).waitFor({ timeout: 15000 });
  const backHref = await tutorPage.locator('main a[href="/classes"]').first().getAttribute("href");
  assert.equal(backHref, "/classes", "Tutor class detail back link should point to /classes");
  await assertViewportLayout(tutorPage, "TutorClassDetail", [1440, 390]);

  // Manual mode switch from /applications -> MUST land on / (Learner full-width discovery)
  await tutorPage.goto(`http://127.0.0.1:${WEB_PORT}/applications`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await tutorPage.getByRole("button", { name: "Người học", exact: true }).first().waitFor({ timeout: 30000 });
  await tutorPage.getByRole("button", { name: "Người học", exact: true }).first().click();
  await tutorPage.waitForURL((u) => u.pathname === "/", { timeout: 15000 });
  await tutorPage.getByTestId("home-featured-tutors-strip").waitFor();

  // Notification Bell cross-mode deep link -> MUST switch to Tutor Mode and navigate to /classes/<FIXED_CLASS_ID> (NOT /)
  const bellBtn = tutorPage.locator('header button[aria-label^="Thông báo"]').first();
  await bellBtn.click();
  await tutorPage.getByText("Người học đã đề xuất bạn cho lớp Toán 12").click();
  await tutorPage.waitForURL((u) => u.pathname === `/classes/${FIXED_CLASS_ID}`, { timeout: 15000 });
  assert.equal(
    await tutorPage.getByRole("button", { name: "Gia sư", exact: true }).first().getAttribute("aria-pressed"),
    "true",
    "Notification Bell deep link should auto-switch active mode to Tutor",
  );
  console.log("  ✔ Tutor home cards, 5 live filters, mobile disclosure, chip removal, detail return, empty/reset, header -> /classes + monthly income, B5/B7 detail, manual switch -> / vs Bell deep-link");
  await tutorPage.close();

  // 4. Admin Banner-Only Homepage (Zero Public Tutor/Class Fetches)
  const adminPage = await signInAs(context, "admin@roleqa.test", trackers);
  const publicApiFetches = [];
  adminPage.on("request", (req) => {
    const pathname = new URL(req.url()).pathname;
    if (pathname === "/api/tutors" || pathname.startsWith("/api/tutors/public") || pathname.startsWith("/api/classes")) {
      publicApiFetches.push(pathname);
    }
  });
  await adminPage.goto(`http://127.0.0.1:${WEB_PORT}/`, { waitUntil: "domcontentloaded", timeout: 60000 });
  await adminPage.getByRole("heading", { name: /Chào mừng Quản trị viên/ }).waitFor({ timeout: 30000 });
  await snapVisual(adminPage, "06-admin-home-1280x720.png", { width: 1280, height: 720 });
  assert.deepEqual(publicApiFetches, [], `Admin homepage must not fetch public tutor/class APIs: ${JSON.stringify(publicApiFetches)}`);
  assert.equal(await adminPage.getByTestId("home-featured-tutors-strip").count(), 0);
  const adminNavText = await adminPage.locator("header nav").first().innerText();
  assert.ok(adminNavText.includes("Xác minh gia sư") && adminNavText.includes("Chọn gia sư cho lớp"));
  assert.ok(!adminNavText.includes("Tin nhắn"));
  assert.equal(await adminPage.getByTestId("floating-chat-launcher").count(), 0, "Admin must never see FloatingChatDock launcher");
  await assertViewportLayout(adminPage, "AdminHome", HOME_WIDTHS);
  console.log("  ✔ Admin banner-only homepage (0 public tutor/class API fetches) and multi-viewport checks");
  // A local read-only fixture for the UI: no review POST leaves the browser.
  const payout = {
    id: "synthetic-payout", tutor_display_name: "Gia sư thử nghiệm", verification_status: "pending",
    bank_code: "TEST", bank_name: "Ngân hàng thử nghiệm", account_number_last4: "0000",
    account_holder_name: "TEST", created_at: "2026-12-10T08:00:00Z",
  };
  let posts = 0;
  await adminPage.route(`http://127.0.0.1:${API_PORT}/api/admin/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const headers = { "access-control-allow-origin": "*" };
    if (request.method() === "POST") {
      assert.equal(url.pathname, "/api/admin/payout-accounts/synthetic-payout/review");
      ++posts;
      return route.fulfill({ status: 200, body: "", headers });
    }
    const item = url.searchParams.get("status") === "all" ? { ...payout, verification_status: "verified" } : payout;
    const items = url.pathname === "/api/admin/payout-accounts" ? [item] : [];
    return route.fulfill({ json: { items, total: items.length }, headers });
  });
  await adminPage.goto(`http://127.0.0.1:${WEB_PORT}/admin?view=transactions`);
  const payoutTab = adminPage.getByRole("button", { name: "Tài khoản nhận hoàn của gia sư" });
  const approve = adminPage.getByRole("button", { name: "Xác minh tài khoản", exact: true });
  const check = adminPage.getByRole("button", { name: "Kiểm tra trạng thái" });
  await payoutTab.click();
  await approve.click();
  await check.waitFor();
  await adminPage.reload();
  await payoutTab.click();
  await check.waitFor();
  assert.ok(await approve.isDisabled());
  assert.ok(await adminPage.getByRole("button", { name: "Từ chối", exact: true }).isDisabled());
  await adminPage.locator("#payout-account-filter").selectOption("all");
  await adminPage.locator("main span").filter({ hasText: /^Đã xác minh$/ }).waitFor();
  assert.equal(await check.count(), 0);
  assert.equal(posts, 1);
  console.log("  ✔ Payout review: interrupted confirmation, page reload, disabled duplicate actions and authoritative read");
  await adminPage.close();

  assert.deepEqual(trackers.consoleErrors, [], `Unexpected console.error: ${JSON.stringify(trackers.consoleErrors)}`);
  assert.deepEqual(trackers.pageErrors, [], `Unexpected pageerror: ${JSON.stringify(trackers.pageErrors)}`);
  console.log("\n✅ T047 Multi-Viewport Role Layout & B7 Browser QA PASSED across all roles and viewports!");
} finally {
  if (browser) await browser.close().catch(() => {});
  killProcessTree(webProc);
  killProcessTree(apiProc);
  supabaseServer.close();
  writeFileSync(tsconfigPath, origTsconfig);
  writeFileSync(nextEnvPath, origNextEnv);
}
