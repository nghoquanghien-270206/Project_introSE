/**
 * Local Interactive Browser Verification for Tuition M1-M3 (UC-14..UC-16).
 *
 * Uses an in-memory local HTTP stub (127.0.0.1) for Supabase Auth/PostgREST/RPCs
 * paired with real FastAPI (`uvicorn main:app`) and real Next.js frontend.
 *
 * Strictly for isolated local verification — never touches shared dev Supabase
 * and never injects test configuration into standard `npm run build` / `npm run dev`.
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(__dirname, "..");
const SRC_ROOT = path.resolve(FRONTEND_DIR, "..");
const BACKEND_DIR = path.join(SRC_ROOT, "backend");

function findPythonExecutable() {
  if (process.env.TUITION_PYTHON_EXE && existsSync(process.env.TUITION_PYTHON_EXE)) {
    return process.env.TUITION_PYTHON_EXE;
  }
  const candidates = [
    path.join(BACKEND_DIR, ".venv", "Scripts", "python.exe"),
    path.join(BACKEND_DIR, ".venv", "bin", "python"),
    path.resolve(SRC_ROOT, "../../..", "src", "backend", ".venv", "Scripts", "python.exe"),
  ];
  return candidates.find((p) => existsSync(p)) || "python";
}

function findBrowserExecutable() {
  if (process.env.TUITION_BROWSER_EXE && existsSync(process.env.TUITION_BROWSER_EXE)) {
    return process.env.TUITION_BROWSER_EXE;
  }
  const candidates = [
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  ];
  const found = candidates.find((p) => existsSync(p));
  if (!found) {
    throw new Error("Edge or Chrome executable not found. Set TUITION_BROWSER_EXE env var.");
  }
  return found;
}

const SERVE_ONLY = process.argv.includes("--serve-only");
const PYTHON_EXE = findPythonExecutable();
const BROWSER_EXE = SERVE_ONLY ? "" : findBrowserExecutable();
const E2E_RUN_ROOT = path.join(os.tmpdir(), "tutorbridge-tuition-e2e");
const SHOT_DIR = process.env.TUITION_SHOTS_DIR || path.join(E2E_RUN_ROOT, "shots");
const BROWSER_PROFILE = path.join(E2E_RUN_ROOT, "browser-profile");

mkdirSync(SHOT_DIR, { recursive: true });
rmSync(BROWSER_PROFILE, { recursive: true, force: true });
mkdirSync(BROWSER_PROFILE, { recursive: true });

const STUB_PORT = Number(process.env.TUITION_STUB_PORT || 54399);
const API_PORT = Number(process.env.TUITION_API_PORT || 8011);
const WEB_PORT = Number(process.env.TUITION_WEB_PORT || 3106);
const CDP_PORT = Number(process.env.TUITION_CDP_PORT || 9225);

const USERS = {
  "stub-learner-session": {
    id: "11111111-1234-4123-8123-111111111111",
    email: "learner@example.test",
    display_name: "Người học Minh",
    is_parent: true,
    is_tutor: false,
    is_admin: false,
    active_role: "learner",
    tutor_profile: null,
  },
  "stub-tutor-session": {
    id: "22222222-1234-4123-8123-222222222222",
    email: "tutor@example.test",
    display_name: "Gia sư Lan",
    is_parent: true,
    is_tutor: true,
    is_admin: false,
    active_role: "tutor",
    tutor_profile: {
      profile_id: "33333333-1234-4123-8123-333333333333",
      account_id: "22222222-1234-4123-8123-222222222222",
      display_name: "Gia sư Lan",
      avatar_url: null,
      approved_institution: "ĐH Sư Phạm TP.HCM",
      hourly_rate_vnd: 200000,
      approved_subjects: ["Toán", "Vật lý"],
      teaching_areas: ["Thủ Đức", "Quận 5"],
      verification_status: "verified",
    },
  },
  "stub-tutor2-session": {
    id: "22222222-1234-4123-8123-222222222229",
    email: "tutor2@example.test",
    display_name: "Thầy Hưng",
    is_parent: true,
    is_tutor: true,
    is_admin: false,
    active_role: "tutor",
    tutor_profile: {
      profile_id: "33333333-1234-4123-8123-333333333339",
      account_id: "22222222-1234-4123-8123-222222222229",
      display_name: "Thầy Hưng",
      avatar_url: null,
      approved_institution: "ĐH Bách Khoa TP.HCM",
      hourly_rate_vnd: null,
      approved_subjects: ["Toán"],
      teaching_areas: ["Quận 5"],
      verification_status: "verified",
    },
  },
};

const LEARNER_OTHER_ID = "aaaaaaaa-0000-4000-8000-000000000001";
const TUTOR_QUEUE_REQ_ID = "66666666-1234-4123-8123-666666666004";
const LEGACY_SELECTED_REQ_ID = "55555555-1234-4123-8123-555555555002";
const ASSIGNED_OTHER_REQ_ID = "88888888-1234-4123-8123-888888888005";

const SEED_CLASSES = [
  {
    id: "44444444-1234-4123-8123-444444444001",
    user_id: LEARNER_OTHER_ID,
    publication_key: "44444444-1234-4123-8123-444444445001",
    title: "Tìm gia sư Toán 12 luyện thi tại TP. Thủ Đức",
    subject: "Toán",
    additional_subjects: ["Vật lý"],
    grade: "grade_12",
    learning_mode: "in_person",
    public_street: "Đường Võ Văn Ngân",
    district: "TP. Thủ Đức",
    public_area: "TP. Thủ Đức",
    full_address: "Số 88/12 bí mật tuyệt đối",
    schedule_type: "fixed",
    sessions_per_week: 2,
    session_minutes: 90,
    budget: 260000,
    price_unit: "session",
    status: "available",
    needs_spec_review: false,
    closure_reason: "",
    closed_at: null,
    created_at: "2026-11-30T08:00:00Z",
    student_information: "Học sinh lớp 12 ôn thi THPT Quốc gia.",
    tutor_requirements: "Gia sư có kinh nghiệm giải đề.",
    student_notes: "Học 2 buổi tối Thứ 3 & Thứ 5.",
    slots: [
      { day_of_week: "tuesday", start_time: "18:30:00", end_time: "20:00:00" },
      { day_of_week: "thursday", start_time: "19:00:00", end_time: "20:30:00" },
    ],
  },
  {
    id: LEGACY_SELECTED_REQ_ID,
    user_id: LEARNER_OTHER_ID,
    publication_key: "55555555-1234-4123-8123-555555556002",
    title: "Lớp Tiếng Anh giao tiếp theo giờ (dữ liệu cũ)",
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
    price_unit: "hour",
    status: "available",
    needs_spec_review: false,
    closure_reason: "",
    closed_at: null,
    created_at: "2026-11-29T08:00:00Z",
    student_information: "Người đi làm luyện phản xạ.",
    tutor_requirements: "Phát âm chuẩn.",
    student_notes: "Linh hoạt tối 19h–21h.",
    slots: [{ day_of_week: "monday", start_time: "19:00:00", end_time: "21:00:00" }],
  },
  {
    id: TUTOR_QUEUE_REQ_ID,
    user_id: USERS["stub-learner-session"].id,
    publication_key: "66666666-1234-4123-8123-666666667004",
    title: "Toán 12 ôn thi THPT tại Quận 5",
    subject: "Toán",
    additional_subjects: [],
    grade: "grade_12",
    learning_mode: "in_person",
    public_street: "Nguyễn Văn Cừ",
    district: "Quận 5",
    public_area: "TP.HCM",
    full_address: "210/9 Nguyễn Văn Cừ, Quận 5",
    schedule_type: "fixed",
    sessions_per_week: 2,
    session_minutes: 90,
    budget: 250000,
    price_unit: "session",
    status: "available",
    needs_spec_review: false,
    closure_reason: "",
    closed_at: null,
    created_at: "2026-11-28T09:00:00Z",
    student_information: "Cần kèm sát chuyên đề hàm số.",
    tutor_requirements: "Có kinh nghiệm luyện thi.",
    student_notes: "",
    slots: [
      { day_of_week: "tuesday", start_time: "18:30:00", end_time: "20:00:00" },
      { day_of_week: "friday", start_time: "19:00:00", end_time: "20:30:00" },
    ],
  },
  {
    id: ASSIGNED_OTHER_REQ_ID,
    user_id: LEARNER_OTHER_ID,
    publication_key: "88888888-1234-4123-8123-888888889005",
    title: "Vật lý lớp 11 (đã giao cho gia sư khác)",
    subject: "Vật lý",
    additional_subjects: [],
    grade: "grade_11",
    learning_mode: "in_person",
    public_street: "An Dương Vương",
    district: "Quận 5",
    public_area: "TP.HCM",
    full_address: "15 An Dương Vương",
    schedule_type: "fixed",
    sessions_per_week: 2,
    session_minutes: 90,
    budget: 220000,
    price_unit: "session",
    status: "assigned",
    needs_spec_review: false,
    closure_reason: "",
    closed_at: null,
    created_at: "2026-11-26T08:00:00Z",
    student_information: "",
    tutor_requirements: "",
    student_notes: "",
    slots: [],
  },
];

for (let i = 1; i <= 10; i++) {
  const num = String(i).padStart(2, "0");
  SEED_CLASSES.push({
    id: `77777777-1234-4123-8123-7777777770${num}`,
    user_id: LEARNER_OTHER_ID,
    publication_key: `77777777-1234-4123-8123-7777777780${num}`,
    title: `Lớp Vật lý lớp ${8 + (i % 4)} khu vực Quận ${1 + (i % 5)} (#${i})`,
    subject: i % 2 === 0 ? "Hóa học" : "Vật lý",
    additional_subjects: [],
    grade: `grade_${8 + (i % 4)}`,
    learning_mode: "in_person",
    public_street: `Đường số ${i}`,
    district: `Quận ${1 + (i % 5)}`,
    public_area: "TP.HCM",
    full_address: `Nhà số ${i}99 bí mật`,
    schedule_type: "fixed",
    sessions_per_week: 2,
    session_minutes: 90,
    budget: 200000 + i * 10000,
    price_unit: "session",
    status: "available",
    needs_spec_review: false,
    closure_reason: "",
    closed_at: null,
    created_at: `2026-11-27T${num}:00:00Z`,
    student_information: "Học sinh cần kèm bài tập.",
    tutor_requirements: "Nhiệt tình.",
    student_notes: "",
    slots: [{ day_of_week: "friday", start_time: "18:00:00", end_time: "19:30:00" }],
  });
}

const db = {
  requests: [...SEED_CLASSES],
  applications: [
    {
      id: "bbbb0001-1234-4123-8123-000000000001",
      request_id: TUTOR_QUEUE_REQ_ID,
      tutor_id: USERS["stub-tutor-session"].id,
      note: "Cô Lan có 4 năm kinh nghiệm dạy Toán 12 luyện chuyên đề.",
      proposed_rate: 250000,
      proposed_rate_unit: "session",
      status: "pending",
      applied_at: "2026-11-30T08:10:00Z",
      updated_at: "2026-11-30T08:10:00Z",
      selected_at: null,
    },
    {
      id: "bbbb0002-1234-4123-8123-000000000002",
      request_id: TUTOR_QUEUE_REQ_ID,
      tutor_id: USERS["stub-tutor2-session"].id,
      note: "Thầy Hưng nhận dạy các tối Thứ 3, Thứ 6.",
      proposed_rate: null,
      proposed_rate_unit: "session",
      status: "pending",
      applied_at: "2026-11-30T08:25:00Z",
      updated_at: "2026-11-30T08:25:00Z",
      selected_at: null,
    },
    {
      id: "bbbb0003-1234-4123-8123-000000000003",
      request_id: LEGACY_SELECTED_REQ_ID,
      tutor_id: USERS["stub-tutor-session"].id,
      note: "Cô Lan nhận lớp giao tiếp online theo giờ cũ.",
      proposed_rate: 200000,
      proposed_rate_unit: "hour",
      status: "selected",
      applied_at: "2026-11-29T10:00:00Z",
      updated_at: "2026-11-30T07:00:00Z",
      selected_at: "2026-11-30T07:00:00Z",
    },
    {
      id: "bbbb0004-1234-4123-8123-000000000004",
      request_id: ASSIGNED_OTHER_REQ_ID,
      tutor_id: USERS["stub-tutor-session"].id,
      note: "Ứng tuyển Vật lý 11.",
      proposed_rate: null,
      proposed_rate_unit: "session",
      status: "closed_unselected",
      applied_at: "2026-11-27T10:00:00Z",
      updated_at: "2026-11-28T10:00:00Z",
      selected_at: null,
    },
  ],
  engagements: [],
  simulateUnknownOnNextPublish: true,
  simulateUncertainWithdrawOnce: true,
  simulateUncertainSelectOnce: true,
};

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
  });
}

function sendJson(res, status, data) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
  });
  res.end(data === undefined ? "" : JSON.stringify(data));
}

function makeStubJwtPayload(tokenKey) {
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  const u = USERS[tokenKey];
  const payload = Buffer.from(
    JSON.stringify({ sub: u.id, email: u.email, exp: 4102444800 }),
  ).toString("base64url");
  return `${header}.${payload}.${tokenKey}`;
}

const TOKEN_LOOKUP = Object.fromEntries(
  Object.keys(USERS).map((k) => [makeStubJwtPayload(k), USERS[k]]),
);

function resolveUser(req) {
  const auth = req.headers["authorization"] || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  return USERS[token] || TOKEN_LOOKUP[token] || null;
}

function matchFilter(val, expr) {
  if (expr.startsWith("eq.")) return String(val) === expr.slice(3);
  if (expr.startsWith("neq.")) return String(val) !== expr.slice(4);
  if (expr.startsWith("is.false")) return val === false;
  if (expr.startsWith("in.(")) {
    const set = new Set(expr.slice(4, -1).split(","));
    return set.has(String(val));
  }
  return true;
}

const supabaseServer = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Headers": "*",
      "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
    });
    res.end();
    return;
  }

  const parsed = new URL(req.url, `http://127.0.0.1:${STUB_PORT}`);
  const reqPath = parsed.pathname;
  const sp = parsed.searchParams;

  if (reqPath === "/auth/v1/token" && req.method === "POST") {
    const body = await readBody(req);
    const email = String(body.email || "").toLowerCase();
    const entry = Object.entries(USERS).find(([, u]) => u.email === email);
    if (!entry) return sendJson(res, 400, { error_description: "Invalid login credentials" });
    const [tokenKey, userObj] = entry;
    return sendJson(res, 200, {
      access_token: makeStubJwtPayload(tokenKey),
      token_type: "bearer",
      expires_in: 3600,
      refresh_token: `refresh-${tokenKey}`,
      user: {
        id: userObj.id,
        aud: "authenticated",
        role: "authenticated",
        email: userObj.email,
        email_confirmed_at: "2026-11-29T10:00:00Z",
      },
    });
  }

  if (reqPath === "/auth/v1/logout" && req.method === "POST") {
    return sendJson(res, 204, {});
  }

  if (reqPath === "/auth/v1/user" && req.method === "GET") {
    const userObj = resolveUser(req);
    if (!userObj) return sendJson(res, 401, { message: "Unauthorized" });
    return sendJson(res, 200, {
      id: userObj.id,
      email: userObj.email,
      email_confirmed_at: "2026-11-29T10:00:00Z",
    });
  }

  if (reqPath === "/rest/v1/profiles" && req.method === "GET") {
    const userObj = resolveUser(req);
    if (!userObj) return sendJson(res, 401, { message: "Unauthorized" });
    return sendJson(res, 200, [
      {
        id: userObj.id,
        display_name: userObj.display_name,
        contact_phone: "0901234567",
        avatar_url: "",
        is_parent: userObj.is_parent,
        is_tutor: userObj.is_tutor,
        is_admin: userObj.is_admin,
        active_role: userObj.active_role,
      },
    ]);
  }

  if (reqPath === "/rest/v1/tutor_profiles" && req.method === "GET") {
    const userObj = resolveUser(req);
    if (!userObj) return sendJson(res, 401, { message: "Unauthorized" });
    const allProfiles = Object.values(USERS)
      .filter((u) => u && u.tutor_profile)
      .map((u) => ({
        id: u.tutor_profile.profile_id,
        account_id: u.id,
        verification_status: u.tutor_profile.verification_status,
      }));
    const accExpr = sp.get("account_id");
    if (accExpr) {
      return sendJson(
        res,
        200,
        allProfiles.filter((tp) => matchFilter(tp.account_id, accExpr)),
      );
    }
    if (!userObj.tutor_profile) return sendJson(res, 200, []);
    return sendJson(res, 200, allProfiles.filter((tp) => tp.account_id === userObj.id));
  }

  if (reqPath === "/rest/v1/public_tutors" && req.method === "GET") {
    const allPublic = Object.values(USERS)
      .map((u) => u.tutor_profile)
      .filter((tp) => tp && tp.verification_status === "verified")
      .map((tp) => ({ ...tp, avatar_url: tp.avatar_url || "", approved_applicant_group: "student", approved_academic_details: "Local fixture academic summary", teaching_formats: ["in_person", "online"], approved_grade_levels: ["grade_12"], approved_bio: "Local fixture tutor", approved_teaching_methods: "Local fixture methods" }));
    const accExpr = sp.get("account_id");
    const rows = accExpr ? allPublic.filter((tp) => matchFilter(tp.account_id, accExpr)) : allPublic;
    return sendJson(res, 200, rows);
  }

  if (reqPath === "/rest/v1/rpc/publish_tuition_request" && req.method === "POST") {
    const userObj = resolveUser(req);
    if (!userObj || userObj.active_role !== "learner") {
      return sendJson(res, 403, { message: "learner session required" });
    }
    const rpc = await readBody(req);
    const pKey = rpc.p_key;
    const pReq = rpc.p_details;
    let existing = db.requests.find((r) => r.publication_key === pKey);
    if (!existing) {
      existing = {
        id: "99999999-1234-4123-8123-999999999001",
        user_id: userObj.id,
        publication_key: pKey,
        title: pReq.title,
        subject: pReq.subject,
        additional_subjects: pReq.additional_subjects || [],
        grade: pReq.grade,
        learning_mode: pReq.learning_mode,
        public_street: pReq.public_street || "",
        district: pReq.district || "",
        public_area: pReq.public_area || "",
        full_address: rpc.p_private_address || "",
        schedule_type: pReq.schedule_type,
        sessions_per_week: pReq.sessions_per_week,
        session_minutes: pReq.session_minutes,
        budget: pReq.budget,
        price_unit: pReq.price_unit,
        status: "available",
        needs_spec_review: false,
        closure_reason: "",
        closed_at: null,
        created_at: new Date().toISOString(),
        student_information: pReq.student_information || "",
        tutor_requirements: pReq.tutor_requirements || "",
        student_notes: pReq.student_notes || "",
        slots: (rpc.p_slots || []).map((s) => ({
          day_of_week: s.day_of_week,
          start_time: `${s.start_time}:00`,
          end_time: `${s.end_time}:00`,
        })),
      };
      db.requests.unshift(existing);
    }
    if (db.simulateUnknownOnNextPublish) {
      db.simulateUnknownOnNextPublish = false;
      return sendJson(res, 502, { message: "Simulated gateway timeout after write" });
    }
    return sendJson(res, 200, existing.id);
  }

  if (reqPath === "/rest/v1/rpc/withdraw_tuition_application" && req.method === "POST") {
    const userObj = resolveUser(req);
    if (!userObj || userObj.active_role !== "tutor" || !userObj.is_tutor) {
      return sendJson(res, 403, { message: "Verified tutor required" });
    }
    if (db.simulateUncertainWithdrawOnce) {
      db.simulateUncertainWithdrawOnce = false;
      return sendJson(res, 502, { message: "Simulated uncertain RPC timeout" });
    }
    const rpc = await readBody(req);
    const appRow = db.applications.find((a) => a.id === rpc.p_application);
    if (!appRow) return sendJson(res, 404, { message: "Application unavailable" });
    if (appRow.tutor_id !== userObj.id) return sendJson(res, 403, { message: "Verified tutor required" });
    if (appRow.status === "withdrawn") return sendJson(res, 204);
    if (appRow.status !== "pending") {
      return sendJson(res, 400, { message: "Only pending applications can be withdrawn" });
    }
    appRow.status = "withdrawn";
    appRow.updated_at = new Date().toISOString();
    return sendJson(res, 204);
  }

  if (reqPath === "/rest/v1/rpc/select_tuition_candidate" && req.method === "POST") {
    const userObj = resolveUser(req);
    if (!userObj || userObj.active_role !== "learner") {
      return sendJson(res, 403, { message: "Learner owner required" });
    }
    if (db.simulateUncertainSelectOnce) {
      db.simulateUncertainSelectOnce = false;
      return sendJson(res, 502, { message: "Simulated uncertain selection RPC timeout" });
    }
    const rpc = await readBody(req);
    const appRow = db.applications.find((a) => a.id === rpc.p_application);
    if (!appRow) return sendJson(res, 404, { message: "Application unavailable" });
    const reqRow = db.requests.find((r) => r.id === appRow.request_id);
    if (!reqRow || reqRow.user_id !== userObj.id) {
      return sendJson(res, 403, { message: "Learner owner required" });
    }
    if (appRow.status === "selected") return sendJson(res, 204);
    if (
      reqRow.status !== "available" ||
      appRow.status !== "pending" ||
      db.applications.some(
        (a) =>
          a.request_id === reqRow.id &&
          ["selected", "trial_scheduled", "assigned"].includes(a.status),
      )
    ) {
      return sendJson(res, 400, { message: "Candidate no longer eligible" });
    }
    appRow.status = "selected";
    appRow.selected_at = new Date().toISOString();
    appRow.updated_at = new Date().toISOString();
    return sendJson(res, 204);
  }

  // Exercise the compatibility path on databases without the pagination function.
  if (reqPath === "/rest/v1/rpc/list_public_classes") {
    return sendJson(res, 404, { code: "PGRST202" });
  }

  if (reqPath === "/rest/v1/tuition_requests" && req.method === "GET") {
    let rows = [...db.requests];
    for (const field of ["id", "publication_key", "user_id", "grade", "schedule_type", "price_unit", "status"]) {
      if (sp.has(field)) rows = rows.filter((r) => matchFilter(r[field], sp.get(field)));
    }
    if (sp.get("needs_spec_review") === "is.false") {
      rows = rows.filter((r) => !r.needs_spec_review);
    }
    const selectCols = (sp.get("select") || "id").split(",").map((c) => c.trim());
    return sendJson(
      res,
      200,
      rows.map((r) => Object.fromEntries(selectCols.filter((c) => c in r).map((c) => [c, r[c]]))),
    );
  }

  if (reqPath === "/rest/v1/availability_slots" && req.method === "GET") {
    const reqExpr = sp.get("request_id");
    const out = [];
    for (const r of db.requests) {
      if (reqExpr && !matchFilter(r.id, reqExpr)) continue;
      for (const s of r.slots) out.push({ request_id: r.id, ...s });
    }
    return sendJson(res, 200, out);
  }

  if (reqPath === "/rest/v1/tuition_request_private_details" && req.method === "GET") {
    const userObj = resolveUser(req);
    if (!userObj) return sendJson(res, 401, { message: "Unauthorized" });
    const reqExpr = sp.get("request_id");
    const out = db.requests
      .filter((r) => (!reqExpr || matchFilter(r.id, reqExpr)) && r.user_id === userObj.id)
      .map((r) => ({ request_id: r.id, full_address: r.full_address }));
    return sendJson(res, 200, out);
  }

  if (reqPath === "/rest/v1/class_engagements" && req.method === "GET") {
    return sendJson(res, 200, db.engagements);
  }

  if (reqPath === "/rest/v1/class_applications") {
    const userObj = resolveUser(req);
    if (!userObj) return sendJson(res, 401, { message: "Unauthorized" });
    if (req.method === "GET") {
      let rows = [...db.applications];
      for (const field of ["id", "request_id", "tutor_id", "status"]) {
        if (sp.has(field)) rows = rows.filter((a) => matchFilter(a[field], sp.get(field)));
      }
      return sendJson(res, 200, rows);
    }
    if (req.method === "POST") {
      const body = await readBody(req);
      const dup = db.applications.find(
        (a) => a.request_id === body.request_id && a.tutor_id === body.tutor_id,
      );
      if (dup) {
        return sendJson(res, 409, {
          message: 'duplicate key value violates unique constraint "class_applications_unique_pair"',
        });
      }
      const created = {
        id: `aaaaaaaa-1234-4123-8123-00000000000${db.applications.length + 1}`,
        request_id: body.request_id,
        tutor_id: body.tutor_id,
        note: body.note || "",
        proposed_rate: body.proposed_rate ?? null,
        proposed_rate_unit: body.proposed_rate_unit,
        status: "pending",
        applied_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
        selected_at: null,
      };
      db.applications.unshift(created);
      return sendJson(res, 201, [created]);
    }
  }

  return sendJson(res, 404, { message: `Unhandled stub ${req.method} ${reqPath}` });
});

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
  }
  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener("error", reject, { once: true });
    });
    this.ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const res = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(
        `JS exception: ${res.exceptionDetails.exception?.description || res.exceptionDetails.text}`,
      );
    }
    return res.result?.value;
  }
  async waitFor(predicateJs, label, timeoutMs = 20000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      const ok = await this.eval(`Boolean(${predicateJs})`);
      if (ok) return;
      await new Promise((r) => setTimeout(r, 150));
    }
    const text = await this.eval("document.body.innerText.slice(0, 600)");
    throw new Error(`Timeout waiting for [${label}] at ${await this.eval("location.href")}. Body:\n${text}`);
  }
  async navigate(url) {
    await this.send("Page.navigate", { url });
    await this.waitFor("document.readyState === 'complete'", `load ${url}`);
    await new Promise((r) => setTimeout(r, 450));
  }
  async setViewport(width, height) {
    await this.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor: 1,
      mobile: width < 640,
    });
    await new Promise((r) => setTimeout(r, 250));
  }
  async screenshot(name) {
    const res = await this.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
    const filePath = path.join(SHOT_DIR, name);
    writeFileSync(filePath, Buffer.from(res.data, "base64"));
    return filePath;
  }
  close() {
    this.ws.close();
  }
}

async function waitForHttp(url, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(url);
      if (r.status > 0) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Service not reachable at ${url}`);
}

async function setInputValue(cdp, selector, value) {
  await cdp.eval(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) throw new Error("Missing element: " + ${JSON.stringify(selector)});
    const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
    setter.call(el, ${JSON.stringify(value)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
}

async function clickByText(cdp, selector, textNeedle) {
  await cdp.eval(`(() => {
    const els = [...document.querySelectorAll(${JSON.stringify(selector)})];
    const target = els.find(el => el.innerText && el.innerText.includes(${JSON.stringify(textNeedle)}));
    if (!target) throw new Error("Button/Link not found: " + ${JSON.stringify(textNeedle)});
    target.click();
  })()`);
}

async function signInViaUi(cdp, email) {
  await cdp.navigate(`http://127.0.0.1:${WEB_PORT}/sign-in`);
  await cdp.waitFor("document.querySelector('#email')", "sign-in email input");
  await setInputValue(cdp, "#email", email);
  await setInputValue(cdp, "#password", "local-test-pass-123");
  await cdp.eval("document.querySelector('form button[type=\"submit\"]').click()");
  await cdp.waitFor("!location.pathname.startsWith('/sign-in')", `signed in as ${email}`);
  await new Promise((r) => setTimeout(r, 500));
}

async function signOutViaUi(cdp) {
  await cdp.eval(`(() => {
    const desktopTrigger = document.querySelector('button.account-trigger');
    const mobileTrigger = document.querySelector('button.compact-menu-trigger');
    if (desktopTrigger && desktopTrigger.offsetParent !== null) desktopTrigger.click();
    else if (mobileTrigger && mobileTrigger.offsetParent !== null) mobileTrigger.click();
  })()`);
  await new Promise((r) => setTimeout(r, 250));
  await cdp.eval(`(() => {
    const btn = document.querySelector('button.account-signout');
    if (!btn) throw new Error('Missing account-signout button');
    btn.click();
  })()`);
  await new Promise((r) => setTimeout(r, 700));
}

let apiProc;
let webProc;
let browserProc;

try {
  await new Promise((resolve) => supabaseServer.listen(STUB_PORT, "127.0.0.1", resolve));

  apiProc = spawn(
    PYTHON_EXE,
    ["-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", String(API_PORT)],
    {
      cwd: BACKEND_DIR,
      env: {
        ...process.env,
        SUPABASE_URL: `http://127.0.0.1:${STUB_PORT}`,
        SUPABASE_PUBLISHABLE_KEY: "local-stub-anon-key",
        FRONTEND_ORIGIN: `http://127.0.0.1:${WEB_PORT}`,
      },
      stdio: "inherit",
    },
  );
  await waitForHttp(`http://127.0.0.1:${API_PORT}/api/classes`);

  const nextCli = path.join(FRONTEND_DIR, "node_modules", "next", "dist", "bin", "next");
  webProc = spawn(
    process.execPath,
    [nextCli, "dev", "-p", String(WEB_PORT), "-H", "127.0.0.1"],
    {
      cwd: FRONTEND_DIR,
      env: {
        ...process.env,
        NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${STUB_PORT}`,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "local-stub-anon-key",
        NEXT_PUBLIC_API_BASE_URL: `http://127.0.0.1:${API_PORT}`,
      },
      stdio: "inherit",
    },
  );
  await waitForHttp(`http://127.0.0.1:${WEB_PORT}/classes`, 45000);

  if (SERVE_ONLY) {
    console.log("");
    console.log("=== [SIMULATED FIXTURE MODE — DU LIEU GIA LAP CUC BO] ===");
    console.log(`Frontend URL : http://127.0.0.1:${WEB_PORT}`);
    console.log(`Backend URL  : http://127.0.0.1:${API_PORT}`);
    console.log(`Stub Supabase: http://127.0.0.1:${STUB_PORT} (in-memory only, NOT shared dev Supabase)`);
    console.log("Demo accounts (bat ky mat khau): learner@example.test | tutor@example.test");
    console.log("Press Ctrl+C to stop.");
    await new Promise((resolve) => {
      process.on("SIGINT", resolve);
      process.on("SIGTERM", resolve);
      process.on("message", (message) => { if (message === "stop-fixture") resolve(); });
    });
    if (process.connected) process.disconnect();
  } else {
    browserProc = spawn(
    BROWSER_EXE,
    [
      "--headless=new",
      "--disable-gpu",
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=${BROWSER_PROFILE}`,
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  await waitForHttp(`http://127.0.0.1:${CDP_PORT}/json/list`);
  const targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
  const pageTarget = targets.find((t) => t.type === "page") || targets[0];
  const cdp = new CdpClient(pageTarget.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("DOM.enable");
  await cdp.setViewport(1440, 900);

  // 1. M1 3-step Wizard + Outcome Unknown -> /requests -> M3B Queue
  await signInViaUi(cdp, "learner@example.test");
  await cdp.navigate(`http://127.0.0.1:${WEB_PORT}/requests/new`);
  await cdp.waitFor("document.querySelector('#req-title')", "M1 Wizard Step 1");
  await setInputValue(cdp, "#req-title", "Tìm gia sư Toán 12 hồi quy luồng");
  await setInputValue(cdp, "#req-subject", "Toán");
  await setInputValue(cdp, "#req-grade", "grade_12");
  await setInputValue(cdp, "#req-budget", "250000");
  await setInputValue(cdp, "#req-sessionMinutes", "90");
  await setInputValue(cdp, "#req-publicStreet", "Nguyễn Văn Cừ");
  await setInputValue(cdp, "#req-district", "Quận 5");
  await setInputValue(cdp, "#req-fullAddress", "Số 456 bí mật");
  await clickByText(cdp, "button", "Tiếp tục");
  await cdp.waitFor("document.body.innerText.includes('Lịch học mong muốn')", "Wizard Step 2");
  await cdp.eval("document.querySelectorAll('input[type=\"checkbox\"]')[1].click()");
  await clickByText(cdp, "button", "Tiếp tục");
  await cdp.waitFor("document.body.innerText.includes('Kiểm tra yêu cầu trước khi đăng')", "Wizard Step 3");
  await clickByText(cdp, "button[type='submit']", "Đăng lên bảng tin");
  await cdp.waitFor("document.body.innerText.includes('Chưa xác định được kết quả gửi')", "Outcome Unknown banner");
  await clickByText(cdp, "button", "Kiểm tra trạng thái");
  await cdp.waitFor("location.pathname.startsWith('/requests') && !location.pathname.includes('/new')", "Redirected to /requests");
  await cdp.waitFor("document.body.innerText.includes('Xem 2 ứng viên')", "Link from /requests to M3B queue");
  console.log("PASS 1: M1 Wizard + Outcome Unknown recovery + /requests link verified");

  // 2. M3B Candidate Queue, reserve pool, uncertain 503 select, desktop + mobile
  await clickByText(cdp, "a", "Xem 2 ứng viên");
  await cdp.waitFor("document.body.innerText.includes('Gia sư Lan')", "M3B Queue loaded");
  assert.equal(await cdp.eval("document.querySelectorAll('main').length"), 1, "Single <main> on M3B queue");
  await cdp.screenshot("m3b-queue-desktop.png");

  await clickByText(cdp, "button", "Chọn gia sư");
  await cdp.waitFor("document.body.innerText.includes('Xác nhận chọn gia sư')", "Select dialog open");
  await clickByText(cdp, "button", "Xác nhận chọn gia sư");
  await cdp.waitFor("document.body.innerText.includes('Chưa xác định được kết quả chọn ứng viên')", "Uncertain 503 select notice");
  await clickByText(cdp, "button", "Tải lại hàng đợi để kiểm tra");
  await cdp.waitFor("document.body.innerText.includes('Chọn gia sư')", "Queue refreshed after 503");

  await clickByText(cdp, "button", "Chọn gia sư");
  await cdp.waitFor("document.body.innerText.includes('Xác nhận chọn gia sư')", "Select dialog open 2");
  await clickByText(cdp, "button", "Xác nhận chọn gia sư");
  await cdp.waitFor("document.body.innerText.includes('Đã chọn Gia sư Lan')", "Candidate selected");
  await cdp.waitFor("document.body.innerText.includes('Đang chờ')", "Reserve candidate pending");
  await cdp.screenshot("m3b-queue-selected-desktop.png");

  await cdp.setViewport(390, 844);
  assert.equal(await cdp.eval("document.documentElement.scrollWidth > window.innerWidth"), false, "Mobile queue overflow");
  await cdp.screenshot("m3b-queue-mobile.png");
  await cdp.setViewport(1440, 900);
  console.log("PASS 2: M3B Candidate Queue, reserve pool & uncertain 503 recovery verified");

  // 3. M2 Class Board -> Detail Apply -> M3A /applications + Withdraw + Handoffs
  await signOutViaUi(cdp);
  await signInViaUi(cdp, "tutor@example.test");
  await cdp.navigate(`http://127.0.0.1:${WEB_PORT}/classes`);
  await cdp.waitFor("document.body.innerText.includes('Tìm gia sư Toán 12 luyện thi tại TP. Thủ Đức')", "M2 Board loaded");
  assert.equal(await cdp.eval("document.body.innerText.includes('88/12 bí mật')"), false, "Private address hidden on /classes");
  await cdp.screenshot("m2-classes-board-desktop.png");

  await cdp.navigate(`http://127.0.0.1:${WEB_PORT}/classes/44444444-1234-4123-8123-444444444001`);
  await cdp.waitFor("document.body.innerText.includes('Ứng tuyển nhận lớp')", "M2 Detail ready");
  await clickByText(cdp, "button", "Ứng tuyển nhận lớp");
  await cdp.waitFor("document.querySelector('#apply-proposed-rate')", "Apply dialog open");
  await setInputValue(cdp, "#apply-proposed-rate", "255000");
  await clickByText(cdp, "button", "Xác nhận ứng tuyển");
  await cdp.waitFor("document.body.innerText.includes('Xem ứng tuyển của tôi')", "Link to /applications visible");
  await clickByText(cdp, "a", "Xem ứng tuyển của tôi");
  await cdp.waitFor("location.pathname === '/applications'", "Navigated to /applications");
  await cdp.waitFor("document.body.innerText.includes('Đã được chọn')", "Selected status rendered");
  await cdp.waitFor("document.body.innerText.includes('200.000 ₫/giờ')", "Legacy hour preserved");
  await cdp.screenshot("m3a-applications-desktop.png");

  await cdp.setViewport(390, 844);
  assert.equal(await cdp.eval("document.documentElement.scrollWidth > window.innerWidth"), false, "Mobile /applications overflow");
  await cdp.screenshot("m3a-applications-mobile.png");
  await cdp.setViewport(1440, 900);

  await clickByText(cdp, "button", "Rút đơn ứng tuyển");
  await cdp.waitFor("document.body.innerText.includes('Xác nhận rút đơn')", "Withdraw modal open");
  await clickByText(cdp, "button", "Xác nhận rút đơn");
  await cdp.waitFor("document.body.innerText.includes('Chưa xác định được kết quả rút đơn')", "Uncertain withdraw 503 notice");
  await clickByText(cdp, "button", "Tải lại danh sách để kiểm tra");
  await cdp.waitFor("document.body.innerText.includes('Rút đơn ứng tuyển')", "Applications refreshed");

  await clickByText(cdp, "button", "Rút đơn ứng tuyển");
  await cdp.waitFor("document.body.innerText.includes('Xác nhận rút đơn')", "Withdraw modal open 2");
  await clickByText(cdp, "button", "Xác nhận rút đơn");
  await cdp.waitFor("document.body.innerText.includes('Đã rút đơn')", "Withdrawn status updated");
  console.log(`PASS 3: M2 + M3A verified cleanly! Screenshots saved in ${SHOT_DIR}`);

  cdp.close();
  }
} finally {
  if (browserProc) browserProc.kill("SIGKILL");
  if (webProc) spawn("cmd", ["/c", "taskkill", "/T", "/F", "/PID", String(webProc.pid)], { stdio: "ignore" });
  if (apiProc) apiProc.kill("SIGKILL");
  supabaseServer.close();
}
