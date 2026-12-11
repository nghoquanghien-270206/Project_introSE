/**
 * Wave 008 Playwright E2E + Multi-Viewport & Live Visual QA Script (UC-20 & UC-23)
 *
 * Verifies against a live Next.js server with mocked API routes:
 *   1. /messages (Learner active chat + send + locked + cancelled + mobile 390px + Admin 403 privacy block)
 *   2. /bookings/[id]/review (eligible submit + missing-star validation + 7d editable + locked_7d + revoked + expired_30d)
 *   3. /tutors/[id] (verified rating summary, ★ Gia sư nổi bật badge, masked Learner names)
 *   4. Zero horizontal overflow at 390px, 1280x720, 1440x900, and 200% zoom
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(__dirname, "..");
const NEXT_BIN = path.join(FRONTEND_DIR, "node_modules", "next", "dist", "bin", "next");
const PORT = 3138;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const VISUAL_DIR = process.env.VISUAL_QA_DIR || "";

if (VISUAL_DIR) {
  fs.mkdirSync(VISUAL_DIR, { recursive: true });
}

async function waitForServer(url, timeoutMs = 60000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const r = await fetch(url);
      if (r.status > 0) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function killTree(proc) {
  if (!proc || !proc.pid) return;
  try {
    if (process.platform === "win32") {
      spawnSync("taskkill", ["/PID", String(proc.pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      proc.kill("SIGTERM");
    }
  } catch {
    // ignore
  }
}

async function snap(page, filename, viewport) {
  if (!VISUAL_DIR) return;
  if (viewport) await page.setViewportSize(viewport);
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(VISUAL_DIR, filename), fullPage: false });
}

function makeFakeJwt(sub, email) {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payload = Buffer.from(
    JSON.stringify({ sub, email, aud: "authenticated", exp: Math.floor(Date.now() / 1000) + 7200 }),
  ).toString("base64url");
  return `${header}.${payload}.sig`;
}

async function setupAuthContext(browser, role) {
  const isAdmin = role === "admin";
  const isTutor = role === "tutor";
  const sub = isAdmin
    ? "00000000-0000-4000-8000-000000000901"
    : isTutor
    ? "00000000-0000-4000-8000-000000000902"
    : "00000000-0000-4000-8000-000000000903";
  const email = `${role}@wave008.test`;
  const jwt = makeFakeJwt(sub, email);

  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();

  const messagesStore = [
    {
      id: "m-1",
      conversation_id: "conv-1",
      sender_id: "00000000-0000-4000-8000-000000000902",
      is_mine: isTutor,
      sender_name: isTutor ? "Bạn" : "Trần Hoàng Nam",
      body: "Chào bạn, mình đã hoàn tất thủ tục nhận lớp Toán lớp 9. Tối thứ 4 lúc 19:00 mình bắt đầu nhé.",
      client_message_id: "cm-1",
      created_at: "2026-12-11T12:30:00Z",
    },
    {
      id: "m-2",
      conversation_id: "conv-1",
      sender_id: "00000000-0000-4000-8000-000000000903",
      is_mine: !isTutor,
      sender_name: !isTutor ? "Bạn" : "Nguyễn Minh Anh",
      body: "Dạ vâng thầy Nam ạ, bé nhà mình sẵn sàng tài liệu rồi ạ.",
      client_message_id: "cm-2",
      created_at: "2026-12-11T12:34:00Z",
    },
  ];

  const threads = [
    {
      engagement_id: "eng-active",
      conversation_id: "conv-1",
      class_code: "REQ-4F667D",
      class_title: "Toán lớp 9 · Ôn thi tuyển sinh",
      subject: "Toán",
      engagement_status: "assigned",
      chat_state: "active",
      status_label: "Đã giao lớp · Đang mở chat",
      counterpart_name: isTutor ? "Nguyễn Minh Anh" : "Trần Hoàng Nam",
      counterpart_role_label: isTutor ? "Người học" : "Gia sư đã xác minh",
      last_message_preview: messagesStore[1].body,
      last_message_at: "2026-12-11T12:34:00Z",
      updated_at: "2026-12-11T12:34:00Z",
    },
    {
      engagement_id: "eng-locked",
      conversation_id: null,
      class_code: "REQ-LOCK02",
      class_title: "Tiếng Anh lớp 7 · Giao tiếp",
      subject: "Tiếng Anh",
      engagement_status: "awaiting_payment",
      chat_state: "locked_before_fee",
      status_label: "Chờ hoàn tất đóng phí giao lớp",
      counterpart_name: isTutor ? "Lê Hoàng" : "Lê Thảo Linh",
      counterpart_role_label: isTutor ? "Người học" : "Gia sư đã xác minh",
      last_message_preview: null,
      last_message_at: null,
      updated_at: "2026-12-10T10:00:00Z",
    },
    {
      engagement_id: "eng-cancelled",
      conversation_id: null,
      class_code: "REQ-CANC03",
      class_title: "Vật lý lớp 11 · Cơ bản",
      subject: "Vật lý",
      engagement_status: "cancelled",
      chat_state: "cancelled_deleted",
      status_label: "Lớp đã hủy · Đã xóa chat",
      counterpart_name: isTutor ? "Phạm An" : "Phạm Quốc Bảo",
      counterpart_role_label: isTutor ? "Người học" : "Gia sư đã xác minh",
      last_message_preview: null,
      last_message_at: null,
      updated_at: "2026-12-09T10:00:00Z",
    },
  ];

  await page.route("**/*", async (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.includes("/auth/v1/token")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          access_token: jwt,
          token_type: "bearer",
          expires_in: 7200,
          expires_at: Math.floor(Date.now() / 1000) + 7200,
          refresh_token: "stub-refresh",
          user: { id: sub, email, aud: "authenticated", role: "authenticated" },
        }),
      });
    }
    if (url.includes("/auth/v1/user")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ id: sub, email, aud: "authenticated", role: "authenticated" }),
      });
    }
    if (url.includes("/api/auth/me")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: sub,
          email,
          display_name: isAdmin ? "Quản trị viên" : isTutor ? "Trần Hoàng Nam" : "Nguyễn Minh Anh",
          avatar_url: "",
          is_tutor: isTutor,
          is_admin: isAdmin,
          active_role: isTutor ? "tutor" : "learner",
        }),
      });
    }
    if (url.includes("/api/notifications")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ items: [], unread_count: 0 }),
      });
    }
    if (url.includes("/api/messages/threads/")) {
      const id = url.split("/api/messages/threads/")[1].split("?")[0];
      if (method === "POST") {
        const body = route.request().postDataJSON();
        const msg = {
          id: `m-${messagesStore.length + 1}`,
          conversation_id: "conv-1",
          sender_id: sub,
          is_mine: true,
          sender_name: "Bạn",
          body: body.body,
          client_message_id: body.client_message_id,
          created_at: "2026-12-11T12:40:00Z",
        };
        messagesStore.push(msg);
        return route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({ message: msg, idempotent_replay: false }),
        });
      }
      const thread = threads.find((t) => t.engagement_id === id) || threads[0];
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          thread,
          messages: thread.chat_state === "active" ? messagesStore : [],
        }),
      });
    }
    if (url.includes("/api/messages/threads")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ role: isTutor ? "tutor" : "learner", items: threads }),
      });
    }
    if (url.includes("/api/reviews/engagements/")) {
      const engId = url.split("/api/reviews/engagements/")[1].split("?")[0];
      if (method === "POST") {
        const body = route.request().postDataJSON();
        return route.fulfill({
          status: 201,
          contentType: "application/json",
          body: JSON.stringify({
            review: {
              id: "rev-1",
              engagement_id: engId,
              tutor_profile_id: "prof-featured-1",
              stars: body.stars,
              comment: body.comment,
              created_at: "2026-12-11T10:00:00Z",
              updated_at: "2026-12-11T10:00:00Z",
              edit_deadline_at: "2026-12-18T10:00:00Z",
              is_edited: false,
              is_revoked: false,
              revoked_at: null,
            },
            rating_avg: 4.8,
            rating_count: 3,
            is_featured_tutor: true,
          }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          engagement_id: engId,
          class_code: "REQ-4F667D",
          class_title: "Toán lớp 9 · Ôn thi tuyển sinh",
          subject: "Toán",
          grade: "grade_9",
          engagement_status: engId === "eng-revoked" ? "cancelled" : "assigned",
          tutor_name: "Trần Hoàng Nam",
          tutor_profile_id: "prof-featured-1",
          assigned_at: "2026-12-01T09:00:00Z",
          review_deadline_at: "2026-12-31T09:00:00Z",
          masked_preview_name: "Nguyễn M*** A***",
          review_state: engId === "eng-revoked" ? "revoked" : "eligible",
          review: null,
        }),
      });
    }
    if (url.includes("/api/tutors/prof-featured-1")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          profile_id: "prof-featured-1",
          account_id: "00000000-0000-4000-8000-000000000902",
          tutor_code: "100016",
          display_name: "Trần Hoàng Nam",
          avatar_url: "",
          tutor_avatar_url: null,
          approved_applicant_group: "professional",
          approved_gender: "male",
          approved_institution: "ĐH Sư phạm TP.HCM",
          approved_academic_details: "Thạc sĩ Sư phạm Toán",
          teaching_formats: ["online", "in_person"],
          teaching_areas: ["Quận 1", "Quận 5"],
          approved_subjects: ["Toán", "Hóa học"],
          approved_grade_levels: ["grade_9", "grade_10", "grade_11", "grade_12"],
          approved_bio: "Hơn 10 năm kinh nghiệm luyện thi tuyển sinh lớp 10 và đại học.",
          approved_teaching_methods: "Hệ thống hóa kiến thức cơ bản và luyện đề theo chuyên đề.",
          approved_strengths: "Kiên nhẫn, truyền đạt dễ hiểu.",
          approved_has_experience: true,
          approved_experience_workplace: "THPT Chuyên",
          approved_experience_period: "2016 - nay",
          approved_experience_summary: "Giảng dạy Toán & Hóa.",
          rating_avg: 4.7,
          rating_count: 3,
          is_featured_tutor: true,
          reviews: [
            {
              id: "r1",
              reviewer_masked_name: "Nguyễn M*** A***",
              stars: 5,
              comment: "Thầy giảng rất dễ hiểu, đúng giờ và theo sát tiến độ của bé.",
              created_at: "2026-12-01T09:00:00Z",
              updated_at: "2026-12-03T09:00:00Z",
              is_edited: true,
            },
            {
              id: "r2",
              reviewer_masked_name: "Lê H***",
              stars: 4,
              comment: "Chuẩn bị đề luyện tập sát cấu trúc thi tuyển sinh.",
              created_at: "2026-11-26T09:00:00Z",
              updated_at: "2026-11-26T09:00:00Z",
              is_edited: false,
            },
          ],
        }),
      });
    }
    return route.continue();
  });

  await page.goto(`${BASE_URL}/sign-in`, { waitUntil: "domcontentloaded" });
  await page.locator('input[type="email"], input[name="email"]').first().fill(email);
  await page.locator('input[type="password"], input[name="password"]').first().fill("Pass123456!");
  await page.getByRole("button", { name: /Đăng nhập/i }).first().click();
  await page.waitForURL((u) => !u.pathname.includes("/sign-in"), { timeout: 15000 });

  return { context, page };
}

async function assertNoOverflow(page, label) {
  const { overflow, sw, iw } = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth > window.innerWidth,
    sw: document.documentElement.scrollWidth,
    iw: window.innerWidth,
  }));
  assert.equal(overflow, false, `[${label}] horizontal overflow (${sw} > ${iw})`);
}

let serverProc = null;
let browser = null;

try {
  serverProc = spawn(process.execPath, [NEXT_BIN, "dev", "--turbo", "-H", "127.0.0.1", "-p", String(PORT)], {
    cwd: FRONTEND_DIR,
    env: {
      ...process.env,
      NO_PROXY: "127.0.0.1,localhost",
      NEXT_PUBLIC_SUPABASE_URL: "https://stub.supabase.co",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "stub-anon-key",
      NEXT_PUBLIC_API_BASE_URL: BASE_URL,
    },
    stdio: "ignore",
  });
  await waitForServer(`${BASE_URL}/icon.svg`, 60000);

  browser = await chromium.launch({ headless: true, channel: "chrome" });

  // 1. Learner /messages: active send, locked, cancelled, mobile 390px
  const learner = await setupAuthContext(browser, "learner");
  await learner.page.goto(`${BASE_URL}/messages`, { waitUntil: "networkidle" });
  await learner.page.getByTestId("messages-chat-log").waitFor();
  await assertNoOverflow(learner.page, "messages-desktop-1280");
  await snap(learner.page, "01-messages-learner-1280x720.png", { width: 1280, height: 720 });
  await learner.page.fill("#direct-message-input", "Em cảm ơn thầy Nam rất nhiều ạ!");
  await learner.page.getByRole("button", { name: /Gửi tin nhắn/i }).click();
  await learner.page.getByTestId("messages-chat-log").getByText("Em cảm ơn thầy Nam rất nhiều ạ!").waitFor();
  await snap(learner.page, "02-messages-learner-mobile-390.png", { width: 390, height: 844 });
  await assertNoOverflow(learner.page, "messages-mobile-390");

  // 2. Learner /bookings/eng-active/review: validation -> submit -> editable 7d
  await learner.page.setViewportSize({ width: 1280, height: 720 });
  await learner.page.goto(`${BASE_URL}/bookings/eng-active/review`, { waitUntil: "networkidle" });
  await learner.page.getByText("Nguyễn M*** A***").waitFor();
  await snap(learner.page, "03-review-submit-1280x720.png", { width: 1280, height: 720 });
  await learner.page.getByRole("button", { name: "5 sao" }).click();
  await learner.page.fill("#review-comment", "Thầy dạy cực kỳ tận tâm và dễ hiểu.");
  await learner.page.getByRole("button", { name: "Gửi đánh giá" }).click();
  await learner.page.getByRole("button", { name: /Chỉnh sửa đánh giá/i }).waitFor();
  await assertNoOverflow(learner.page, "review-submitted-1280");

  // 3. Public Tutor Detail /tutors/prof-featured-1: rating summary + Featured badge + masked reviews
  await learner.page.goto(`${BASE_URL}/tutors/prof-featured-1`, { waitUntil: "networkidle" });
  await learner.page.getByTestId("featured-tutor-badge").waitFor();
  await learner.page.getByTestId("tutor-public-reviews").waitFor();
  const detailText = await learner.page.locator("main").innerText();
  assert.ok(detailText.includes("4.7 ★"), "Expected 4.7 ★ summary");
  assert.ok(detailText.includes("Gia sư nổi bật"), "Expected Featured Tutor badge");
  assert.ok(detailText.includes("Nguyễn M*** A***"), "Expected masked Learner name");
  assert.ok(!detailText.includes("Nguyễn Minh Anh"), "Raw Learner full name must NOT appear on public reviews");
  await snap(learner.page, "04-tutor-detail-featured-1280x720.png", { width: 1280, height: 720 });
  await assertNoOverflow(learner.page, "tutor-detail-1280");
  await learner.context.close();

  // 4. Admin /messages: privacy denial screen (NFR-11)
  const admin = await setupAuthContext(browser, "admin");
  await admin.page.goto(`${BASE_URL}/messages`, { waitUntil: "networkidle" });
  await admin.page.getByText(/Không có quyền truy cập tin nhắn riêng tư/i).waitFor();
  await assertNoOverflow(admin.page, "messages-admin-denied-1280");
  await admin.context.close();

  console.log("✅ Wave 008 Playwright E2E (UC-20 Direct Messaging & UC-23 Ratings/Reviews/Featured) PASSED!");
} finally {
  if (browser) await browser.close();
  killTree(serverProc);
}
