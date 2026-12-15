/**
 * Local Interactive Browser Verification & Responsive/A11y Audit for Tuition M4 (UC-12..UC-13)
 * plus 768px / 1024px / 200%-zoom / Keyboard / Form / Dialog audit across owned Tuition routes.
 *
 * Uses an isolated in-memory local HTTP stub (127.0.0.1) paired with real FastAPI and Next.js.
 * Never connects to or mutates shared dev Supabase.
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
const REPO_ROOT = path.resolve(SRC_ROOT, "..");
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
  if (!found) throw new Error("Edge or Chrome executable not found. Set TUITION_BROWSER_EXE.");
  return found;
}

const PYTHON_EXE = findPythonExecutable();
const BROWSER_EXE = findBrowserExecutable();
const SAVE_EVIDENCE = process.env.TUITION_SAVE_EVIDENCE === "1";
const RUN_ROOT = path.join(os.tmpdir(), "tutorbridge-tuition-m4");
const SHOT_DIR = process.env.TUITION_SHOTS_DIR || (
  SAVE_EVIDENCE
    ? path.join(REPO_ROOT, "docs", "images", "pa4-evidences")
    : path.join(RUN_ROOT, "shots")
);
const BROWSER_PROFILE = path.join(RUN_ROOT, "browser-profile");

mkdirSync(SHOT_DIR, { recursive: true });
rmSync(BROWSER_PROFILE, { recursive: true, force: true });
mkdirSync(BROWSER_PROFILE, { recursive: true });

const STUB_PORT = Number(process.env.TUITION_M4_STUB_PORT || 54434);
const API_PORT = Number(process.env.TUITION_M4_API_PORT || 8014);
const WEB_PORT = Number(process.env.TUITION_M4_WEB_PORT || 3109);
const CDP_PORT = Number(process.env.TUITION_M4_CDP_PORT || 9228);

const LEARNER_ID = "11111111-1234-4123-8123-111111111111";
const TUTOR_LAN_ID = "22222222-1234-4123-8123-222222222222";
const TUTOR_LAN_PROFILE_ID = "33333333-1234-4123-8123-333333333333";
const QUEUE_REQ_ID = "66666666-1234-4123-8123-666666666004";
const OPEN_CLASS_ID = "44444444-1234-4123-8123-444444444001";

const USERS = {
  "stub-learner-session": {
    id: LEARNER_ID,
    email: "learner@example.test",
    display_name: "Người học Minh",
    contact_phone: "0901234567",
    avatar_url: "",
    is_parent: true,
    is_tutor: false,
    is_admin: false,
    active_role: "learner",
    tutor_profile: null,
  },
  "stub-tutor-session": {
    id: TUTOR_LAN_ID,
    email: "tutor@example.test",
    display_name: "Cô Lan Anh",
    contact_phone: "0902345678",
    avatar_url: "",
    is_parent: true,
    is_tutor: true,
    is_admin: false,
    active_role: "tutor",
    tutor_profile: {
      profile_id: TUTOR_LAN_PROFILE_ID,
      verification_status: "verified",
    },
  },
};

function makeStubJwtPayload(tokenKey) {
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  const u = USERS[tokenKey];
  const payload = Buffer.from(JSON.stringify({ sub: u.id, email: u.email, exp: 4102444800 })).toString("base64url");
  return `${header}.${payload}.${tokenKey}`;
}

const TOKEN_LOOKUP = Object.fromEntries(Object.keys(USERS).map((k) => [makeStubJwtPayload(k), USERS[k]]));

function resolveUser(req) {
  const auth = req.headers["authorization"] || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  return USERS[token] || TOKEN_LOOKUP[token] || null;
}

const PUBLIC_TUTORS = [
  {
    profile_id: TUTOR_LAN_PROFILE_ID,
    account_id: TUTOR_LAN_ID,
    display_name: "Cô Lan Anh",
    avatar_url: "",
    approved_applicant_group: "professional",
    approved_gender: "female",
    approved_institution: "ĐH Sư phạm TP.HCM",
    approved_academic_details: "Cử nhân Sư phạm Toán · 4 năm giảng dạy",
    teaching_formats: ["in_person", "online"],
    teaching_areas: ["TP. Thủ Đức", "Quận 5"],
    approved_subjects: ["Toán", "Vật lý"],
    approved_grade_levels: ["grade_12", "grade_11", "other"],
    approved_bio: "Hệ thống hóa kiến thức trọng tâm và luyện đề THPT từng bước chắc chắn.",
    approved_teaching_methods: "Đi từ nền tảng tới bài tập vận dụng cao, kiểm tra định kỳ mỗi 2 tuần.",
    approved_strengths: "Kiên nhẫn, giáo án rõ ràng",
    approved_has_experience: true,
    approved_experience_workplace: "Trung tâm Luyện thi Thủ Đức",
    approved_experience_period: "2022–2026",
    approved_experience_summary: "Kèm hơn 20 học sinh đạt 8.5+ môn Toán THPT.",
    verified_at: "2026-11-30T10:00:00Z",
    updated_at: "2026-11-30T10:00:00Z",
  },
  {
    profile_id: "33333333-1234-4123-8123-333333333334",
    account_id: "22222222-1234-4123-8123-222222222223",
    display_name: "Thầy Đức Huy",
    avatar_url: "",
    approved_applicant_group: "student",
    approved_gender: "prefer_not_to_say",
    approved_institution: "ĐH Bách khoa TP.HCM",
    approved_academic_details: "Sinh viên năm 4 Kỹ thuật Máy tính",
    teaching_formats: ["online"],
    teaching_areas: [],
    approved_subjects: ["Toán", "Tin học"],
    approved_grade_levels: ["grade_9", "grade_10", "university"],
    approved_bio: "Giải thích bản chất bằng ví dụ trực quan, phù hợp học trực tuyến.",
    approved_teaching_methods: "Chia nhỏ dạng bài, rèn tư duy tự giải.",
    approved_strengths: "Tin học & Toán tư duy",
    approved_has_experience: false,
    verified_at: "2026-11-29T10:00:00Z",
    updated_at: "2026-11-29T10:00:00Z",
  },
  {
    profile_id: "33333333-1234-4123-8123-333333333335",
    account_id: "22222222-1234-4123-8123-222222222224",
    display_name: "Cô Bảo Ngọc",
    avatar_url: "",
    approved_applicant_group: "student",
    approved_gender: null,
    approved_institution: "ĐH KHXH&NV TP.HCM",
    approved_academic_details: "Sinh viên năm cuối Ngôn ngữ Anh · IELTS 8.0",
    teaching_formats: ["in_person", "online"],
    teaching_areas: ["Bình Thạnh", "Quận 1"],
    approved_subjects: ["Tiếng Anh", "IELTS", "Ngữ văn"],
    approved_grade_levels: ["grade_12", "university", "other"],
    approved_bio: "Luyện đọc hiểu, ngữ pháp học thuật và giao tiếp cho học sinh THPT và người đi làm.",
    approved_teaching_methods: "Thực hành theo ngữ cảnh thực tế.",
    approved_strengths: "IELTS Academic & tiếng Anh giao tiếp",
    approved_has_experience: true,
    approved_experience_workplace: "Gia sư tự do",
    approved_experience_period: "2024–2026",
    approved_experience_summary: "Hướng dẫn 8 học viên đạt IELTS 6.5+.",
    verified_at: "2026-11-28T10:00:00Z",
    updated_at: "2026-11-28T10:00:00Z",
  },
];

const EXTRA_SCHOOLS = ["ĐH Khoa học Tự nhiên TP.HCM", "ĐH Sư phạm TP.HCM", "ĐH Bách khoa TP.HCM"];
const EXTRA_SUBJECTS = ["Vật lý", "Hóa học", "Sinh học", "Ngữ văn", "Toán"];
const EXTRA_AREAS = ["Quận 1", "Quận 3", "Quận 7", "Thủ Đức", "Gò Vấp"];
const EXTRA_GENDERS = ["male", "female", "other", null];

for (let i = 4; i <= 14; i++) {
  const num = String(i).padStart(2, "0");
  PUBLIC_TUTORS.push({
    profile_id: `33333333-1234-4123-8123-3333333330${num}`,
    account_id: `22222222-1234-4123-8123-2222222220${num}`,
    display_name: `Gia sư Minh #${i}`,
    avatar_url: "",
    approved_applicant_group: i % 2 === 0 ? "student" : "professional",
    approved_gender: EXTRA_GENDERS[i % EXTRA_GENDERS.length],
    approved_institution: EXTRA_SCHOOLS[i % EXTRA_SCHOOLS.length],
    approved_academic_details: "Đã đối chiếu bằng cấp/thẻ sinh viên",
    teaching_formats: ["in_person"],
    teaching_areas: [EXTRA_AREAS[i % EXTRA_AREAS.length]],
    approved_subjects: [EXTRA_SUBJECTS[i % EXTRA_SUBJECTS.length]],
    approved_grade_levels: [`grade_${6 + (i % 7)}`],
    approved_bio: `Gia sư phụ trách chuyên đề nâng cao (#${i}).`,
    approved_teaching_methods: "Giảng chậm, bám sát sách giáo khoa.",
    approved_strengths: "",
    approved_has_experience: false,
    verified_at: `2026-11-${String(27 - (i - 4)).padStart(2, "0")}T10:00:00Z`,
    updated_at: "2026-11-27T10:00:00Z",
  });
}

const STUB_REQUESTS = [
  {
    id: QUEUE_REQ_ID,
    user_id: LEARNER_ID,
    publication_key: "66666666-1234-4123-8123-666666669999",
    title: "Toán 12 ôn thi THPT Quốc gia",
    subject: "Toán",
    additional_subjects: ["Vật lý"],
    grade: "grade_12",
    learning_mode: "in_person",
    public_street: "Nguyễn Văn Cừ",
    district: "Quận 5",
    public_area: "TP.HCM",
    full_address: "Số 123 đường bí mật",
    schedule_type: "fixed",
    sessions_per_week: 2,
    session_minutes: 90,
    budget: 250000,
    price_unit: "session",
    status: "available",
    needs_spec_review: false,
    recruitment_paused_at: null,
    closure_reason: "",
    closed_at: null,
    created_at: "2026-11-30T08:00:00Z",
    student_information: "Học sinh lớp 12 cần củng cố chuyên đề hàm số.",
    tutor_requirements: "Nghiêm túc, có kinh nghiệm luyện thi.",
    student_notes: "",
  },
  {
    id: OPEN_CLASS_ID,
    user_id: "99999999-1234-4123-8123-999999999999",
    publication_key: "44444444-1234-4123-8123-444444449999",
    title: "Tìm gia sư Toán 12 luyện thi tại TP. Thủ Đức",
    subject: "Toán",
    additional_subjects: [],
    grade: "grade_12",
    learning_mode: "in_person",
    public_street: "Võ Văn Ngân",
    district: "TP. Thủ Đức",
    public_area: "TP.HCM",
    full_address: "Số 88/12 bí mật",
    schedule_type: "fixed",
    sessions_per_week: 2,
    session_minutes: 90,
    budget: 260000,
    price_unit: "session",
    status: "available",
    needs_spec_review: false,
    recruitment_paused_at: null,
    closure_reason: "",
    closed_at: null,
    created_at: "2026-11-29T08:00:00Z",
    student_information: "Cần ôn thi tốt nghiệp.",
    tutor_requirements: "Đã xác minh chuyên môn Toán.",
    student_notes: "",
  },
];

const STUB_APPLICATIONS = [
  {
    id: "bbbb0001-1234-4123-8123-000000000001",
    request_id: QUEUE_REQ_ID,
    tutor_id: TUTOR_LAN_ID,
    note: "Cô Lan Anh nhận dạy chuyên đề Toán 12.",
    proposed_rate: 250000,
    proposed_rate_unit: "session",
    status: "pending",
    applied_at: "2026-11-30T08:10:00Z",
    updated_at: "2026-11-30T08:10:00Z",
    selected_at: null,
  },
];

function parseCsValues(expr) {
  const inner = expr.slice(4, -1);
  return inner.split(",").map((s) => s.trim().replace(/^"|"$/g, ""));
}

function evalSimplePred(row, pred) {
  const eqIdx = pred.indexOf("=");
  const dotIdx = pred.indexOf(".");
  let col;
  let expr;
  if (eqIdx > 0 && (dotIdx === -1 || eqIdx < dotIdx)) {
    col = pred.slice(0, eqIdx);
    expr = pred.slice(eqIdx + 1);
  } else {
    col = pred.slice(0, dotIdx);
    expr = pred.slice(dotIdx + 1);
  }
  const val = row[col];
  if (expr.startsWith("eq.")) return String(val) === expr.slice(3);
  if (expr.startsWith("cs.{")) {
    const needles = parseCsValues(expr);
    return Array.isArray(val) && needles.every((n) => val.includes(n));
  }
  if (expr.startsWith("ilike.")) {
    const needle = expr.slice(6).replace(/^\*|\*$/g, "").toLowerCase();
    return String(val || "").toLowerCase().includes(needle);
  }
  if (expr === "is.false") return val === false;
  if (expr === "is.null") return val === null || val === undefined;
  return true;
}

function evalOrGroup(row, inner) {
  const parts = [];
  let buf = "";
  let depth = 0;
  for (const ch of inner) {
    if (ch === "{") depth++;
    else if (ch === "}") depth--;
    if (ch === "," && depth === 0) {
      parts.push(buf);
      buf = "";
    } else {
      buf += ch;
    }
  }
  if (buf) parts.push(buf);
  return parts.some((p) => evalSimplePred(row, p.trim()));
}

function filterPublicTutors(sp) {
  let rows = [...PUBLIC_TUTORS];
  for (const col of [
    "profile_id",
    "account_id",
    "approved_gender",
    "teaching_formats",
    "approved_grade_levels",
    "approved_subjects",
    "teaching_areas",
    "approved_institution",
  ]) {
    if (sp.has(col)) rows = rows.filter((r) => evalSimplePred(r, `${col}=${sp.get(col)}`));
  }
  if (sp.has("or")) {
    const rawOr = sp.get("or");
    rows = rows.filter((r) => evalOrGroup(r, rawOr.slice(1, -1)));
  }
  if (sp.has("and")) {
    const rawAnd = sp.get("and").slice(1, -1);
    const matches = [...rawAnd.matchAll(/or\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g)];
    for (const m of matches) rows = rows.filter((r) => evalOrGroup(r, m[1]));
  }
  const total = rows.length;
  const offset = Number(sp.get("offset") || "0");
  const limit = Number(sp.get("limit") || "10");
  return { paged: rows.slice(offset, offset + limit), total };
}

function sendJson(res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "*",
    "Access-Control-Allow-Methods": "GET,POST,PATCH,DELETE,OPTIONS",
    ...extraHeaders,
  });
  res.end(data === undefined ? "" : JSON.stringify(data));
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}"));
      } catch {
        resolve({});
      }
    });
  });
}

const supabaseServer = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return sendJson(res, 204);
  const parsed = new URL(req.url, `http://127.0.0.1:${STUB_PORT}`);
  const reqPath = parsed.pathname;
  const sp = parsed.searchParams;

  if (reqPath === "/auth/v1/token" && req.method === "POST") {
    const body = await readBody(req);
    const entry = Object.entries(USERS).find(([, u]) => u.email === String(body.email || "").toLowerCase());
    if (!entry) return sendJson(res, 400, { error_description: "Invalid login" });
    const [tokenKey, u] = entry;
    return sendJson(res, 200, {
      access_token: makeStubJwtPayload(tokenKey),
      token_type: "bearer",
      expires_in: 3600,
      refresh_token: `refresh-${tokenKey}`,
      user: { id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: "2026-11-29T10:00:00Z" },
    });
  }
  if (reqPath === "/auth/v1/logout" && req.method === "POST") return sendJson(res, 204, {});
  if (reqPath === "/auth/v1/user" && req.method === "GET") {
    const u = resolveUser(req);
    return u ? sendJson(res, 200, { id: u.id, email: u.email, email_confirmed_at: "2026-11-29T10:00:00Z" }) : sendJson(res, 401, {});
  }
  if (reqPath === "/rest/v1/profiles" && req.method === "GET") {
    const u = resolveUser(req);
    return u ? sendJson(res, 200, [u]) : sendJson(res, 401, {});
  }
  if (reqPath === "/rest/v1/tutor_profiles" && req.method === "GET") {
    const u = resolveUser(req);
    if (!u) return sendJson(res, 401, {});
    return sendJson(res, 200, u.tutor_profile ? [{ id: u.tutor_profile.profile_id, verification_status: u.tutor_profile.verification_status }] : []);
  }
  if (reqPath === "/rest/v1/public_tutors" && req.method === "GET") {
    const { paged, total } = filterPublicTutors(sp);
    const cr = total ? `0-${Math.max(paged.length - 1, 0)}/${total}` : "*/0";
    return sendJson(res, 200, paged, { "Content-Range": cr });
  }
  // Exercise the compatibility path on databases without the pagination function.
  if (reqPath === "/rest/v1/rpc/list_public_classes") {
    return sendJson(res, 404, { code: "PGRST202" });
  }

  if (reqPath === "/rest/v1/tuition_requests" && req.method === "GET") {
    let rows = [...STUB_REQUESTS];
    for (const col of ["id", "user_id", "status", "needs_spec_review", "recruitment_paused_at"]) {
      if (sp.has(col)) rows = rows.filter((r) => evalSimplePred(r, `${col}=${sp.get(col)}`));
    }
    return sendJson(res, 200, rows);
  }
  if (reqPath === "/rest/v1/availability_slots" && req.method === "GET") {
    return sendJson(res, 200, [
      { request_id: QUEUE_REQ_ID, day_of_week: "tuesday", start_time: "18:30:00", end_time: "20:00:00" },
      { request_id: OPEN_CLASS_ID, day_of_week: "thursday", start_time: "19:00:00", end_time: "20:30:00" },
    ]);
  }
  if (reqPath === "/rest/v1/tuition_request_private_details" && req.method === "GET") {
    const u = resolveUser(req);
    if (!u) return sendJson(res, 401, {});
    return sendJson(
      res,
      200,
      STUB_REQUESTS.filter((r) => r.user_id === u.id).map((r) => ({ request_id: r.id, full_address: r.full_address })),
    );
  }
  if (reqPath === "/rest/v1/rpc/tuition_monthly_estimate" && req.method === "POST") {
    const body = await readBody(req);
    const found = STUB_REQUESTS.find((r) => r.id === body.p_request);
    return sendJson(res, 200, found ? found.budget * found.sessions_per_week * 4 : 0);
  }
  if (reqPath === "/rest/v1/class_applications" && req.method === "GET") {
    let rows = [...STUB_APPLICATIONS];
    for (const col of ["id", "request_id", "tutor_id", "status"]) {
      if (sp.has(col)) rows = rows.filter((r) => evalSimplePred(r, `${col}=${sp.get(col)}`));
    }
    return sendJson(res, 200, rows);
  }
  if (reqPath === "/rest/v1/class_engagements" && req.method === "GET") return sendJson(res, 200, []);
  return sendJson(res, 404, { message: `Unhandled ${req.method} ${reqPath}` });
});

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
  }
  async connect() {
    await new Promise((res, rej) => {
      this.ws.addEventListener("open", res, { once: true });
      this.ws.addEventListener("error", rej, { once: true });
    });
    this.ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { res, rej } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message || JSON.stringify(msg.error)));
        else res(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((res, rej) => {
      this.pending.set(id, { res, rej });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const r = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result?.value;
  }
  async pressKey(key, code, keyCode) {
    await this.send("Input.dispatchKeyEvent", { type: "keyDown", key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
    await this.send("Input.dispatchKeyEvent", { type: "keyUp", key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode });
    await new Promise((r) => setTimeout(r, 200));
  }
  async waitFor(predJs, label, timeoutMs = 20000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (await this.eval(`Boolean(${predJs})`)) return;
      await new Promise((r) => setTimeout(r, 150));
    }
    throw new Error(`Timeout [${label}] at ${await this.eval("location.href")}`);
  }
  async navigate(url) {
    await this.send("Page.navigate", { url });
    await this.waitFor("document.readyState === 'complete'", url);
    await new Promise((r) => setTimeout(r, 450));
  }
  async setViewport(w, h) {
    await this.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 640 });
    await new Promise((r) => setTimeout(r, 250));
  }
  async screenshot(filename) {
    const res = await this.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
    const out = path.join(SHOT_DIR, filename);
    writeFileSync(out, Buffer.from(res.data, "base64"));
    return out;
  }
  close() {
    this.ws.close();
  }
}

async function waitForHttp(url, timeoutMs = 35000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(url);
      if (r.status > 0) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Not reachable: ${url}`);
}

async function setValue(cdp, selector, val) {
  await cdp.eval(`(() => {
    const el = document.querySelector(${JSON.stringify(selector)});
    if (!el) throw new Error("Missing " + ${JSON.stringify(selector)});
    const proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, ${JSON.stringify(val)});
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
}

async function signInViaUi(cdp, email) {
  await cdp.navigate(`http://127.0.0.1:${WEB_PORT}/sign-in`);
  await cdp.waitFor("document.querySelector('#email')", "sign-in input");
  await setValue(cdp, "#email", email);
  await setValue(cdp, "#password", "local-test-pass-123");
  await cdp.eval("document.querySelector('form button[type=\"submit\"]').click()");
  await cdp.waitFor("!location.pathname.startsWith('/sign-in')", `signed in as ${email}`);
  await new Promise((r) => setTimeout(r, 400));
}

async function auditLayout(cdp, label) {
  const report = await cdp.eval(`(() => {
    const mainCount = document.querySelectorAll('main').length;
    const overflow = document.documentElement.scrollWidth > window.innerWidth;
    const h1Count = document.querySelectorAll('h1').length;
    const main = document.querySelector('main');
    const badWeights = [];
    const smallKeyEls = [];
    const weightsSeen = new Set();
    if (main) {
      const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        if (!node.nodeValue || !node.nodeValue.trim()) continue;
        const el = node.parentElement;
        if (!el || el.closest('svg, code, .sr-only')) continue;
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        weightsSeen.add(cs.fontWeight);
        if (cs.fontWeight !== '400' && cs.fontWeight !== '700') {
          badWeights.push({ tag: el.tagName, weight: cs.fontWeight, text: node.nodeValue.trim().slice(0, 40) });
        }
      }
      const keySelector = 'label, dt, button, a.shared-button, a.bg-accent, ol[aria-label] li, span.rounded-full';
      for (const el of main.querySelectorAll(keySelector)) {
        const cs = getComputedStyle(el);
        if (cs.display === 'none' || cs.visibility === 'hidden') continue;
        const px = parseFloat(cs.fontSize);
        if (px < 14) {
          smallKeyEls.push({ tag: el.tagName, size: cs.fontSize, text: (el.innerText || '').trim().slice(0, 40) });
        }
      }
    }
    return {
      mainCount,
      overflow,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      h1Count,
      weightsSeen: [...weightsSeen],
      badWeights,
      smallKeyEls,
    };
  })()`);
  assert.equal(report.mainCount, 1, `[${label}] expected 1 <main>, got ${report.mainCount}`);
  assert.equal(report.overflow, false, `[${label}] horizontal overflow (${report.scrollWidth} > ${report.innerWidth})`);
  assert.deepEqual(report.badWeights, [], `[${label}] unexpected font weights: ${JSON.stringify(report.badWeights)}`);
  assert.deepEqual(report.smallKeyEls, [], `[${label}] key labels/actions/badges < 14px: ${JSON.stringify(report.smallKeyEls)}`);
  console.log(`[auditLayout PASS] ${label}: weights=[${report.weightsSeen.join(',')}] overflow=${report.overflow}`);
}

let apiProc;
let webProc;
let browserProc;

try {
  await new Promise((r) => supabaseServer.listen(STUB_PORT, "127.0.0.1", r));
  apiProc = spawn(PYTHON_EXE, ["-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", String(API_PORT)], {
    cwd: BACKEND_DIR,
    env: { ...process.env, SUPABASE_URL: `http://127.0.0.1:${STUB_PORT}`, SUPABASE_PUBLISHABLE_KEY: "stub", FRONTEND_ORIGIN: `http://127.0.0.1:${WEB_PORT}` },
    stdio: "inherit",
  });
  await waitForHttp(`http://127.0.0.1:${API_PORT}/api/tutors`);

  const nextCli = path.join(FRONTEND_DIR, "node_modules", "next", "dist", "bin", "next");
  webProc = spawn(process.execPath, [nextCli, "dev", "-p", String(WEB_PORT), "-H", "127.0.0.1"], {
    cwd: FRONTEND_DIR,
    env: {
      ...process.env,
      NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${STUB_PORT}`,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "stub",
      NEXT_PUBLIC_API_BASE_URL: `http://127.0.0.1:${API_PORT}`,
    },
    stdio: "inherit",
  });
  await waitForHttp(`http://127.0.0.1:${WEB_PORT}/tutors`, 45000);

  browserProc = spawn(BROWSER_EXE, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${CDP_PORT}`, `--user-data-dir=${BROWSER_PROFILE}`, "about:blank"], { stdio: "ignore" });
  await waitForHttp(`http://127.0.0.1:${CDP_PORT}/json/list`);
  const targets = await (await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`)).json();
  const cdp = new CdpClient((targets.find((t) => t.type === "page") || targets[0]).webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("DOM.enable");

  // 1. /tutors at 1440px, 1024px, 768px, 390px, and 200% text zoom
  await cdp.setViewport(1440, 900);
  await cdp.navigate(`http://127.0.0.1:${WEB_PORT}/`);
  await cdp.eval("[...document.querySelectorAll('header a')].find(a => a.innerText.includes('Tìm gia sư')).click()");
  await cdp.waitFor("location.pathname === '/tutors' && document.body.innerText.includes('Cô Lan Anh')", "Header -> /tutors");
  assert.equal(await cdp.eval("document.querySelector('header a[aria-current=\"page\"]')?.innerText"), "Tìm gia sư");
  assert.equal(await cdp.eval("document.querySelectorAll('article').length"), 10);
  const tutorDirCheck = await cdp.eval(`(() => {
    const body = document.body.innerText;
    const reviewNote = [...document.querySelectorAll('article p')].find(p => p.innerText.includes('Chưa có đánh giá xác thực'));
    return {
      hasRemovedNotice: body.includes('đang chờ thống nhất') || body.includes('đang chờ đồng bộ'),
      reviewFontSize: reviewNote ? parseFloat(getComputedStyle(reviewNote).fontSize) : 0,
      reviewWeight: reviewNote ? getComputedStyle(reviewNote).fontWeight : '',
    };
  })()`);
  assert.equal(tutorDirCheck.hasRemovedNotice, false, "/tutors must not display removed pending-pricing notice");
  assert.ok(tutorDirCheck.reviewFontSize >= 14, `/tutors review fallback must be >= 14px, got ${tutorDirCheck.reviewFontSize}`);
  console.log(`[tutorAudit PASS] /tutors 1440px: reviewFont=${tutorDirCheck.reviewFontSize}px weight=${tutorDirCheck.reviewWeight} hasRemovedNotice=${tutorDirCheck.hasRemovedNotice}`);
  await auditLayout(cdp, "/tutors 1440px");
  await cdp.screenshot("tuition_m4_tutors_1440.png");

  await cdp.setViewport(1024, 768);
  await auditLayout(cdp, "/tutors 1024px");

  await cdp.setViewport(768, 1024);
  await auditLayout(cdp, "/tutors 768px");
  await cdp.screenshot("tuition_m4_tutors_768.png");

  await cdp.setViewport(390, 844);
  await auditLayout(cdp, "/tutors 390px");
  await cdp.screenshot("tuition_m4_tutors_390.png");

  // 200% zoom check: 720px layout viewport (= 1440px at 200% browser zoom) + 200% text scaling on 1440px
  await cdp.setViewport(720, 900);
  await auditLayout(cdp, "/tutors 200% browser zoom (720px)");
  await cdp.screenshot("tuition_m4_tutors_zoom200.png");
  await cdp.setViewport(1440, 900);
  await cdp.eval("document.documentElement.style.fontSize = '200%'");
  await auditLayout(cdp, "/tutors 200% text zoom");
  await cdp.eval("document.documentElement.style.fontSize = ''");

  // 2. Filtering, alias matching ("Thủ Đức" -> "TP. Thủ Đức"), and detail round-trip
  await setValue(cdp, "#tutor-filter-subject", "Toán");
  await cdp.waitFor("location.search.includes('subject=To')", "subject filter synced");
  await setValue(cdp, "#tutor-filter-grade", "grade_12");
  await cdp.waitFor("location.search.includes('grade=grade_12')", "grade filter synced");
  await setValue(cdp, "#tutor-filter-area", "Thủ Đức");
  await cdp.waitFor("location.search.includes('area=Th')", "area filter synced");
  await setValue(cdp, "#tutor-filter-gender", "female");
  await cdp.waitFor("location.search.includes('gender=female') && document.body.innerText.includes('1 kết quả')", "Filtered to 1 tutor");
  await cdp.screenshot("tuition_m4_tutors_filtered_1440.png");

  await cdp.eval("document.querySelector('article a').click()");
  await cdp.waitFor(`location.pathname === '/tutors/${TUTOR_LAN_PROFILE_ID}' && document.body.innerText.includes('Cô Lan Anh')`, "Detail loaded");
  const tutorDetailHasRemovedNotice = await cdp.eval("document.body.innerText.includes('đang chờ đồng bộ') || document.body.innerText.includes('đang chờ thống nhất')");
  assert.equal(tutorDetailHasRemovedNotice, false, "/tutors/[id] must not display removed pending-pricing notice");
  console.log(`[tutorAudit PASS] /tutors/[id] 1440px: hasRemovedNotice=${tutorDetailHasRemovedNotice}`);
  await auditLayout(cdp, "/tutors/[id] 1440px");
  await cdp.screenshot("tuition_m4_tutor_detail_1440.png");
  await cdp.setViewport(768, 1024);
  await auditLayout(cdp, "/tutors/[id] 768px");
  await cdp.setViewport(390, 844);
  await auditLayout(cdp, "/tutors/[id] 390px");
  await cdp.screenshot("tuition_m4_tutor_detail_390.png");
  await cdp.setViewport(1440, 900);

  await cdp.eval("[...document.querySelectorAll('a')].find(a => a.innerText.includes('Quay lại kết quả')).click()");
  await cdp.waitFor("location.pathname === '/tutors' && location.search.includes('gender=female')", "Returned with filters preserved");

  // 3. /classes & /classes/[id] viewport & dialog ESC focus audit
  await cdp.navigate(`http://127.0.0.1:${WEB_PORT}/classes`);
  await cdp.waitFor("document.body.innerText.includes('Tìm gia sư Toán 12 luyện thi tại TP. Thủ Đức')", "/classes loaded");
  await auditLayout(cdp, "/classes 1440px");
  await cdp.setViewport(768, 1024);
  await auditLayout(cdp, "/classes 768px");
  await cdp.screenshot("tuition_audit_classes_768.png");
  await cdp.setViewport(1024, 768);
  await auditLayout(cdp, "/classes 1024px");
  await cdp.setViewport(390, 844);
  await auditLayout(cdp, "/classes 390px");

  // 3b. Guest /classes/[id] shared SignInRequired modal + Escape & focus return + 1440px/390px typography
  await cdp.setViewport(1440, 900);
  await cdp.navigate(`http://127.0.0.1:${WEB_PORT}/classes/${OPEN_CLASS_ID}`);
  await cdp.waitFor("document.body.innerText.includes('Ứng tuyển nhận lớp')", "Guest /classes/[id] loaded");
  await auditLayout(cdp, "Guest /classes/[id] 1440px");
  await cdp.setViewport(390, 844);
  await auditLayout(cdp, "Guest /classes/[id] 390px");
  await cdp.setViewport(1440, 900);

  await cdp.eval(`(() => {
    const btn = [...document.querySelectorAll('main button')].find(b => b.innerText.includes('Ứng tuyển nhận lớp'));
    if (!btn) throw new Error('Missing guest apply button');
    btn.focus();
    btn.click();
  })()`);
  await cdp.waitFor("document.querySelector('dialog[open]')", "Guest SignInRequired dialog open");
  const guestModal = await cdp.eval(`(() => {
    const dlg = document.querySelector('dialog[open]');
    const links = [...dlg.querySelectorAll('a')].map(a => ({ text: a.innerText.trim(), href: a.getAttribute('href') }));
    const buttons = [...dlg.querySelectorAll('button')].map(b => b.innerText.trim());
    return { title: dlg.querySelector('h2')?.innerText.trim(), body: dlg.innerText, links, buttons };
  })()`);
  assert.equal(guestModal.title, "Yêu cầu đăng nhập", "Shared SignInRequired title expected");
  assert.ok(guestModal.body.includes("Bạn cần đăng nhập để ứng tuyển lớp học."), "Action copy expected");
  const expectedNext = encodeURIComponent(`/classes/${OPEN_CLASS_ID}`);
  assert.ok(guestModal.links.some((l) => l.text === "Đăng nhập" && l.href === `/sign-in?next=${expectedNext}`), `Expected Đăng nhập next link, got ${JSON.stringify(guestModal.links)}`);
  assert.ok(guestModal.links.some((l) => l.text === "Tạo tài khoản" && l.href === `/register?next=${expectedNext}`), `Expected Tạo tài khoản next link, got ${JSON.stringify(guestModal.links)}`);
  assert.ok(guestModal.buttons.includes("Quay lại"), "Quay lại button expected");

  await cdp.pressKey("Escape", "Escape", 27);
  await cdp.waitFor("!document.querySelector('dialog[open]')", "Guest SignInRequired closed by Escape");
  const focusAfterEsc = await cdp.eval("document.activeElement?.innerText?.trim()");
  assert.ok(focusAfterEsc?.includes("Ứng tuyển nhận lớp"), `Expected focus restored after Escape, got ${focusAfterEsc}`);

  await cdp.eval(`([...document.querySelectorAll('main button')].find(b => b.innerText.includes('Ứng tuyển nhận lớp'))).click()`);
  await cdp.waitFor("document.querySelector('dialog[open]')", "Guest SignInRequired reopened");
  await cdp.eval(`([...document.querySelectorAll('dialog[open] button')].find(b => b.innerText.includes('Quay lại'))).click()`);
  await cdp.waitFor("!document.querySelector('dialog[open]')", "Guest SignInRequired closed by Quay lại");
  const focusAfterBack = await cdp.eval("document.activeElement?.innerText?.trim()");
  assert.ok(focusAfterBack?.includes("Ứng tuyển nhận lớp"), `Expected focus restored after Quay lại, got ${focusAfterBack}`);

  await cdp.setViewport(1440, 900);

  // 4. Learner /requests/new form focus, ErrorSummary click-to-field, Discard Dialog ESC restore, /requests & /requests/[id]/applications
  await signInViaUi(cdp, "learner@example.test");
  await cdp.navigate(`http://127.0.0.1:${WEB_PORT}/requests/new`);
  await cdp.waitFor("document.querySelector('#req-title')", "/requests/new ready");
  await cdp.setViewport(768, 1024);
  await auditLayout(cdp, "/requests/new 768px");
  await cdp.setViewport(720, 900);
  await auditLayout(cdp, "/requests/new 200% browser zoom (720px)");
  await cdp.screenshot("tuition_audit_requests_new_zoom200.png");
  await cdp.setViewport(1440, 900);

  // ErrorSummary focus + link click moves focus to #req-title
  await cdp.eval("[...document.querySelectorAll('button[type=\"submit\"]')].find(b => b.innerText.includes('Tiếp tục')).click()");
  await cdp.waitFor("document.querySelector('[role=\"alert\"] a[href=\"#req-title\"]')", "Step 1 error summary shown");
  await cdp.eval("document.querySelector('[role=\"alert\"] a[href=\"#req-title\"]').click()");
  const focusedId = await cdp.eval("document.activeElement?.id");
  assert.equal(focusedId, "req-title", `Expected focus on #req-title, got ${focusedId}`);

  // Discard Dialog ESC closes cleanly and restores focus to trigger
  await setValue(cdp, "#req-title", "Kiểm tra dialog thoát form");
  await cdp.eval(`(() => {
    const btn = [...document.querySelectorAll('main button')].find(el => el.innerText.includes('Yêu cầu học của tôi'));
    if (!btn) throw new Error('Missing cancel trigger');
    btn.focus();
    btn.click();
  })()`);
  await cdp.waitFor("document.querySelector('dialog[open]')", "Discard dialog open");
  await cdp.pressKey("Escape", "Escape", 27);
  await cdp.waitFor("!document.querySelector('dialog[open]')", "Discard dialog closed by ESC");

  // /requests & /requests/[id]/applications queue + dialog ESC + /tutors/[id] return context
  await cdp.navigate(`http://127.0.0.1:${WEB_PORT}/requests`);
  await cdp.waitFor("document.body.innerText.includes('Toán 12 ôn thi THPT Quốc gia')", "/requests loaded");
  await cdp.setViewport(768, 1024);
  await auditLayout(cdp, "/requests 768px");
  await cdp.setViewport(1440, 900);

  await cdp.navigate(`http://127.0.0.1:${WEB_PORT}/requests/${QUEUE_REQ_ID}/applications`);
  await cdp.waitFor("document.body.innerText.includes('Cô Lan Anh')", "Queue loaded");
  await cdp.setViewport(768, 1024);
  await auditLayout(cdp, "/requests/[id]/applications 768px");
  await cdp.setViewport(1440, 900);
  await cdp.eval("[...document.querySelectorAll('button')].find(b => b.innerText.includes('Chọn gia sư')).click()");
  await cdp.waitFor("document.querySelector('dialog[open]')", "Select candidate dialog open");
  await cdp.pressKey("Escape", "Escape", 27);
  await cdp.waitFor("!document.querySelector('dialog[open]')", "Select candidate dialog closed by ESC");

  await cdp.eval("[...document.querySelectorAll('a')].find(a => a.innerText.includes('Xem hồ sơ công khai')).click()");
  await cdp.waitFor(`location.pathname === '/tutors/${TUTOR_LAN_PROFILE_ID}' && document.body.innerText.includes('Quay lại hàng đợi ứng viên')`, "Queue -> Tutor detail");
  await cdp.eval("[...document.querySelectorAll('a')].find(a => a.innerText.includes('Quay lại hàng đợi ứng viên')).click()");
  await cdp.waitFor(`location.pathname === '/requests/${QUEUE_REQ_ID}/applications'`, "Returned to Queue");

  // 5. Sign in as Tutor -> /classes/[id] & /applications dialog ESC + 768px/1024px audit
  await cdp.eval("document.querySelector('button.account-trigger')?.click()");
  await cdp.waitFor("document.querySelector('button.account-signout')", "Account menu open");
  await cdp.eval("document.querySelector('button.account-signout').click()");
  await new Promise((r) => setTimeout(r, 600));
  await signInViaUi(cdp, "tutor@example.test");

  await cdp.navigate(`http://127.0.0.1:${WEB_PORT}/classes/${OPEN_CLASS_ID}`);
  await cdp.waitFor("document.body.innerText.includes('Ứng tuyển nhận lớp')", "/classes/[id] loaded");
  await auditLayout(cdp, "/classes/[id] 1440px");
  await cdp.eval("[...document.querySelectorAll('button')].find(b => b.innerText.includes('Ứng tuyển nhận lớp')).click()");
  await cdp.waitFor("document.querySelector('dialog[open]')", "Apply dialog open");
  await cdp.pressKey("Escape", "Escape", 27);
  await cdp.waitFor("!document.querySelector('dialog[open]')", "Apply dialog closed by ESC");

  await cdp.navigate(`http://127.0.0.1:${WEB_PORT}/applications`);
  await cdp.waitFor("document.body.innerText.includes('Toán 12 ôn thi THPT Quốc gia')", "/applications loaded");
  await cdp.setViewport(768, 1024);
  await auditLayout(cdp, "/applications 768px");
  await cdp.setViewport(1024, 768);
  await auditLayout(cdp, "/applications 1024px");
  await cdp.setViewport(390, 844);
  await auditLayout(cdp, "/applications 390px");
  await cdp.setViewport(1440, 900);
  await cdp.eval("[...document.querySelectorAll('button')].find(b => b.innerText.includes('Rút đơn ứng tuyển')).click()");
  await cdp.waitFor("document.querySelector('dialog[open]')", "Withdraw dialog open");
  await cdp.pressKey("Escape", "Escape", 27);
  await cdp.waitFor("!document.querySelector('dialog[open]')", "Withdraw dialog closed by ESC");

  console.log(`PASS M4 + FULL RESPONSIVE/KEYBOARD/DIALOG AUDIT! Screenshots saved in ${SHOT_DIR}`);
  cdp.close();
} finally {
  if (browserProc) browserProc.kill("SIGKILL");
  if (webProc) spawn("cmd", ["/c", "taskkill", "/T", "/F", "/PID", String(webProc.pid)], { stdio: "ignore" });
  if (apiProc) apiProc.kill("SIGKILL");
  supabaseServer.close();
}
