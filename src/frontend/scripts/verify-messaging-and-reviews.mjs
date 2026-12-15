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
import http from "node:http";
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

  let reapplyAppStatus = "withdrawn";
  let adminQueueFirstFetchAt = 0;
  let adminSelectionFirstFetchAt = 0;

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
          user: {
            id: sub,
            email,
            email_confirmed_at: "2026-12-01T00:00:00Z",
            aud: "authenticated",
            role: "authenticated",
          },
        }),
      });
    }
    if (url.includes("/auth/v1/user")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: sub,
          email,
          email_confirmed_at: "2026-12-01T00:00:00Z",
          aud: "authenticated",
          role: "authenticated",
        }),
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
    if (url.includes("/api/ai/assistant")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          reply: "Tôi đã gợi ý các gia sư Toán lớp 9 phù hợp tại khu vực của bạn.",
          criteria: { subject: "Toán" },
          recommended_tutors: [],
        }),
      });
    }
    if (url.includes("/api/applications/mine")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          items: [
            {
              id: "app-pending-1",
              request_id: "cls-public-1",
              tutor_id: sub,
              tutor_profile_id: "prof-featured-1",
              tutor_display_name: "Trần Hoàng Nam",
              note: "Tôi có kinh nghiệm luyện giao tiếp cho học sinh lớp 8.",
              proposed_rate: null,
              proposed_rate_unit: null,
              status: "pending",
              applied_at: "2026-12-11T08:00:00Z",
              updated_at: "2026-12-11T08:00:00Z",
              selected_at: null,
              can_withdraw: true,
              engagement_id: null,
              engagement_status: null,
              class_summary: {
                title: "Tiếng Anh lớp 8 giao tiếp và phản xạ buổi tối",
                subject: "Tiếng Anh",
                additional_subjects: [],
                grade: "grade_8",
                learning_mode: "online",
                public_street: "",
                district: "",
                public_area: "Online",
                schedule_type: "flexible",
                sessions_per_week: 2,
                session_minutes: 90,
                budget: 200000,
                price_unit: "session",
                four_week_estimate_vnd: 1600000,
                status: "available",
                recruitment_paused: false,
              },
            },
            {
              id: "app-reapply-1",
              request_id: "cls-reapply",
              tutor_id: sub,
              tutor_profile_id: "prof-featured-1",
              tutor_display_name: "Trần Hoàng Nam",
              note: "Xin phép ứng tuyển lại vì lịch tối thứ Ba đã trống.",
              proposed_rate: null,
              proposed_rate_unit: null,
              status: reapplyAppStatus,
              applied_at: "2026-12-10T09:00:00Z",
              updated_at:
                reapplyAppStatus === "pending"
                  ? "2026-12-12T06:20:00Z"
                  : "2026-12-10T11:00:00Z",
              selected_at: null,
              can_withdraw: reapplyAppStatus === "pending",
              engagement_id: null,
              engagement_status: null,
              class_summary: {
                title: "Hóa học lớp 10 · Nâng cao buổi tối",
                subject: "Hóa học",
                additional_subjects: [],
                grade: "grade_10",
                learning_mode: "in_person",
                public_street: "Lê Văn Việt",
                district: "Thủ Đức",
                public_area: "Lê Văn Việt, Thủ Đức, TP.HCM",
                schedule_type: "fixed",
                sessions_per_week: 2,
                session_minutes: 90,
                budget: 240000,
                price_unit: "session",
                four_week_estimate_vnd: 1920000,
                status: "available",
                recruitment_paused: false,
              },
            },
          ],
        }),
      });
    }
    if (url.includes("/api/requests/admin/queue")) {
      if (!adminSelectionFirstFetchAt) {
        adminSelectionFirstFetchAt = Date.now();
      }
      const updated = Date.now() - adminSelectionFirstFetchAt >= 5000;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          items: [
            {
              id: "req-poll-1",
              user_id: "00000000-0000-4000-8000-000000000903",
              title: "Toán lớp 10 ôn thi chuyên",
              subject: "Toán",
              grade: "grade_10",
              learning_mode: "online",
              schedule_type: "fixed",
              sessions_per_week: 2,
              session_minutes: 90,
              budget: 250000,
              price_unit: "session",
              four_week_estimate_vnd: 2000000,
              status: "available",
              recruitment_paused_at: null,
              recruitment_pause_reason: "",
              public_location: "Online",
              application_count: 1,
              pending_count: updated ? 1 : 0,
              has_active_selection: false,
              preferred_tutor_profile_id: null,
              preferred_tutor: null,
              created_at: "2026-12-10T09:00:00Z",
            },
          ],
        }),
      });
    }
    if (url.includes("/api/requests/req-poll-1/applications")) {
      if (!adminQueueFirstFetchAt) {
        adminQueueFirstFetchAt = Date.now();
      }
      const updated = Date.now() - adminQueueFirstFetchAt >= 5000;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          request_id: "req-poll-1",
          request_title: "Toán lớp 10 ôn thi chuyên",
          request_subject: "Toán",
          request_grade: "grade_10",
          request_learning_mode: "online",
          request_schedule_type: "fixed",
          request_sessions_per_week: 2,
          request_session_minutes: 90,
          request_budget: 250000,
          request_price_unit: "session",
          request_four_week_estimate_vnd: 2000000,
          request_status: "available",
          request_recruitment_paused_at: null,
          request_recruitment_pause_reason: "",
          request_public_location: "Online",
          request_schedule_slots: [
            { day_of_week: "monday", start_time: "19:00", end_time: "20:30" },
          ],
          has_active_selection: false,
          selected_application_id: null,
          engagement_id: null,
          engagement_status: null,
          reopenable_engagement_id: null,
          released_contact: null,
          preferred_tutor_profile_id: null,
          preferred_tutor: null,
          items: [
            {
              id: "app-poll-1",
              request_id: "req-poll-1",
              tutor_id: "00000000-0000-4000-8000-000000000902",
              tutor_profile_id: "prof-featured-1",
              tutor_display_name: "Trần Hoàng Nam",
              tutor_avatar_url: null,
              tutor_school: "ĐH Sư phạm TP.HCM",
              tutor_subjects: ["Toán", "Hóa học"],
              tutor_areas: ["Quận 1", "Quận 5"],
              note: "Em đã sắp xếp lại lịch và xin ứng tuyển lại lớp này.",
              proposed_rate: null,
              proposed_rate_unit: null,
              status: updated ? "pending" : "withdrawn",
              applied_at: "2026-12-10T09:00:00Z",
              updated_at: updated ? "2026-12-12T06:20:00Z" : "2026-12-10T11:00:00Z",
              selected_at: null,
              is_preferred_tutor: false,
            },
          ],
        }),
      });
    }
    if (url.includes("/api/classes/cls-reapply/viewer-state")) {
      const isPending = reapplyAppStatus === "pending";
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          can_apply: !isPending,
          can_reapply: !isPending,
          reason: isPending ? "already_applied" : "can_reapply",
          message: isPending
            ? "Bạn đã gửi đơn ứng tuyển lớp này."
            : "Bạn đã rút đơn trước đó và có thể ứng tuyển lại.",
          existing_application: {
            id: "app-reapply-1",
            request_id: "cls-reapply",
            tutor_id: sub,
            tutor_profile_id: "prof-featured-1",
            tutor_display_name: "Trần Hoàng Nam",
            note: "Xin phép ứng tuyển lại vì lịch tối thứ Ba đã trống.",
            proposed_rate: null,
            proposed_rate_unit: null,
            status: reapplyAppStatus,
            applied_at: "2026-12-10T09:00:00Z",
            updated_at: isPending ? "2026-12-12T06:20:00Z" : "2026-12-10T11:00:00Z",
            selected_at: null,
          },
          is_preferred_tutor: false,
          is_direct_booking: false,
          direct_booking_expires_at: null,
          can_accept_direct: false,
          can_decline_direct: false,
          direct_engagement_id: null,
        }),
      });
    }
    if (url.includes("/api/classes/cls-reapply/apply") && method === "POST") {
      const body = route.request().postDataJSON() || {};
      reapplyAppStatus = "pending";
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          id: "app-reapply-1",
          request_id: "cls-reapply",
          tutor_id: sub,
          tutor_profile_id: "prof-featured-1",
          tutor_display_name: "Trần Hoàng Nam",
          note: body.note ?? "Xin phép ứng tuyển lại vì lịch tối thứ Ba đã trống.",
          proposed_rate: null,
          proposed_rate_unit: null,
          status: "pending",
          applied_at: "2026-12-10T09:00:00Z",
          updated_at: "2026-12-12T06:20:00Z",
          selected_at: null,
        }),
      });
    }
    if (url.includes("/api/classes/cls-reapply")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "cls-reapply",
          title: "Hóa học lớp 10 · Nâng cao buổi tối",
          subject: "Hóa học",
          additional_subjects: [],
          grade: "grade_10",
          learning_mode: "in_person",
          public_street: "Lê Văn Việt",
          district: "Thủ Đức",
          public_area: "Lê Văn Việt, Thủ Đức, TP.HCM",
          schedule_type: "fixed",
          sessions_per_week: 2,
          session_minutes: 90,
          budget: 240000,
          price_unit: "session",
          four_week_estimate_vnd: 1920000,
          status: "available",
          recruitment_paused: false,
          created_at: "2026-12-10T09:00:00Z",
          student_information: "Học sinh lớp 10 ôn kiến thức chuyên Hóa.",
          tutor_requirements: "Gia sư vững Hóa THPT.",
          student_notes: "",
          is_direct_booking: false,
          is_targeted_for_viewer: false,
          direct_booking_expires_at: null,
          schedule_slots: [
            { day_of_week: "tuesday", start_time: "19:00", end_time: "20:30" },
          ],
        }),
      });
    }
    if (url.includes("/api/classes/cls-direct-1/viewer-state")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          can_apply: false,
          reason: "ok",
          message: "Đây là lời mời đăng ký học trực tiếp dành riêng cho bạn.",
          existing_application: null,
          is_preferred_tutor: true,
          is_direct_booking: true,
          can_accept_direct: true,
          can_decline_direct: true,
          direct_engagement_id: null,
        }),
      });
    }
    if (url.includes("/api/classes/cls-direct-1/direct-accept") && method === "POST") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          engagement_id: "eng-direct-99",
          request_id: "cls-direct-1",
          redirect_path: "/transactions/eng-direct-99/plans",
        }),
      });
    }
    if (url.includes("/api/classes/cls-direct-1/direct-decline") && method === "POST") {
      const body = route.request().postDataJSON() || {};
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          request_id: "cls-direct-1",
          status: "cancelled",
          closure_reason: body.reason
            ? `Gia sư đã từ chối lời mời dạy trực tiếp: ${body.reason}`
            : "Gia sư đã từ chối lời mời dạy trực tiếp",
        }),
      });
    }
    if (url.includes("/api/classes/cls-direct-1")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: "cls-direct-1",
          title: "Đăng ký trực tiếp: Toán lớp 9 luyện thi chuyên",
          subject: "Toán",
          additional_subjects: [],
          grade: "grade_9",
          learning_mode: "in_person",
          public_street: "Nguyễn Văn Linh",
          district: "Quận 7",
          public_area: "Nguyễn Văn Linh, Quận 7, TP.HCM",
          schedule_type: "fixed",
          sessions_per_week: 2,
          session_minutes: 90,
          budget: 280000,
          price_unit: "session",
          four_week_estimate_vnd: 2240000,
          status: "available",
          created_at: "2026-12-11T10:00:00Z",
          student_information: "Học sinh lớp 9 ôn thi tuyển sinh.",
          tutor_requirements: "Tận tâm, phương pháp rõ ràng.",
          student_notes: "Học trực tiếp buổi tối.",
          is_direct_booking: true,
          is_targeted_for_viewer: true,
          direct_booking_expires_at: new Date(Date.now() + 6 * 86_400_000).toISOString(),
          schedule_slots: [
            { day_of_week: "monday", start_time: "18:30", end_time: "20:00" },
            { day_of_week: "thursday", start_time: "18:30", end_time: "20:00" },
          ],
        }),
      });
    }
    if (/\/api\/classes(\?|$)/.test(url)) {
      const parsed = new URL(url);
      const subjectFilter = (parsed.searchParams.get("subject") || "").trim();
      const allClasses = [
        {
          id: "cls-direct-1",
          title: "Đăng ký trực tiếp: Toán lớp 9 luyện thi chuyên",
          subject: "Toán",
          additional_subjects: [],
          grade: "grade_9",
          learning_mode: "in_person",
          public_street: "Nguyễn Văn Linh",
          district: "Quận 7",
          public_area: "Nguyễn Văn Linh, Quận 7, TP.HCM",
          schedule_type: "fixed",
          sessions_per_week: 2,
          session_minutes: 90,
          budget: 280000,
          price_unit: "session",
          four_week_estimate_vnd: 2240000,
          status: "available",
          created_at: "2026-12-11T10:00:00Z",
          student_notes: "",
          is_direct_booking: true,
          is_targeted_for_viewer: true,
          direct_booking_expires_at: new Date(Date.now() + 6 * 86_400_000).toISOString(),
          schedule_slots: [
            { day_of_week: "monday", start_time: "18:30", end_time: "20:00" },
          ],
        },
        {
          id: "cls-public-1",
          title: "Tiếng Anh lớp 8 giao tiếp",
          subject: "Tiếng Anh",
          additional_subjects: [],
          grade: "grade_8",
          learning_mode: "online",
          public_street: "",
          district: "",
          public_area: "Online",
          schedule_type: "flexible",
          sessions_per_week: 2,
          session_minutes: 90,
          budget: 200000,
          price_unit: "session",
          four_week_estimate_vnd: 1600000,
          status: "available",
          created_at: "2026-12-10T10:00:00Z",
          student_notes: "",
          is_direct_booking: false,
          is_targeted_for_viewer: false,
          direct_booking_expires_at: null,
          schedule_slots: [],
        },
        {
          id: "cls-reapply",
          title: "Hóa học lớp 10 · Nâng cao buổi tối",
          subject: "Hóa học",
          additional_subjects: [],
          grade: "grade_10",
          learning_mode: "in_person",
          public_street: "Lê Văn Việt",
          district: "Thủ Đức",
          public_area: "Lê Văn Việt, Thủ Đức, TP.HCM",
          schedule_type: "fixed",
          sessions_per_week: 2,
          session_minutes: 90,
          budget: 240000,
          price_unit: "session",
          four_week_estimate_vnd: 1920000,
          status: "available",
          created_at: "2026-12-10T09:00:00Z",
          student_notes: "",
          is_direct_booking: false,
          is_targeted_for_viewer: false,
          direct_booking_expires_at: null,
          schedule_slots: [],
        },
      ];
      const filtered = subjectFilter
        ? allClasses.filter((cls) => cls.subject === subjectFilter)
        : allClasses;
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          items: filtered,
          total: filtered.length,
          page: 1,
          page_size: 12,
        }),
      });
    }
    if (url.includes("/api/payments/engagements/eng-direct-99")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          engagement: { id: "eng-direct-99", status: "awaiting_payment" },
          plans: [],
        }),
      });
    }
    if (/\/api\/tutors(\?|$)/.test(url)) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          items: [
            {
              profile_id: "prof-featured-1",
              tutor_code: "100016",
              display_name: "Trần Hoàng Nam",
              avatar_url: "",
              tutor_avatar_url: null,
              approved_applicant_group: "teacher_or_working_professional",
              approved_institution: "ĐH Sư phạm TP.HCM",
              approved_subjects: ["Toán", "Hóa học"],
              approved_grade_levels: ["grade_9", "grade_10"],
              teaching_formats: ["online", "in_person"],
              teaching_areas: ["Quận 1", "Quận 5"],
              rating_avg: 4.7,
              rating_count: 3,
              is_featured_tutor: true,
            },
          ],
          total: 1,
          page: 1,
          page_size: 12,
        }),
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

let ssrStubServer = null;
let serverProc = null;
let browser = null;

function decodeJwtPayload(authHeader) {
  try {
    const token = String(authHeader || "").replace(/^Bearer\s+/i, "").trim();
    const part = token.split(".")[1];
    if (!part) return null;
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

try {
  ssrStubServer = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    if (reqUrl.pathname.startsWith("/auth/v1/user")) {
      const payload = decodeJwtPayload(req.headers.authorization);
      if (!payload?.sub) {
        res.statusCode = 401;
        res.end(JSON.stringify({ message: "Unauthorized" }));
        return;
      }
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          id: payload.sub,
          email: payload.email || "user@wave008.test",
          email_confirmed_at: "2026-12-01T00:00:00Z",
          aud: "authenticated",
          role: "authenticated",
          user_metadata: { display_name: "Quản trị viên" },
          app_metadata: { provider: "email" },
        }),
      );
      return;
    }
    if (reqUrl.pathname.startsWith("/rest/v1/profiles")) {
      const payload = decodeJwtPayload(req.headers.authorization);
      const idFilter = (reqUrl.searchParams.get("id") || "").replace(/^eq\./, "");
      const sub = idFilter || payload?.sub || "";
      const row = {
        id: sub,
        is_admin: sub.endsWith("901"),
      };
      const isSingle = String(req.headers.accept || "").includes("vnd.pgrst.object+json");
      res.statusCode = 200;
      res.end(JSON.stringify(isSingle ? row : [row]));
      return;
    }
    res.statusCode = 404;
    res.end(JSON.stringify({ error: "Not mocked in SSR stub" }));
  });
  await new Promise((resolve) => ssrStubServer.listen(0, "127.0.0.1", resolve));
  const stubAddr = ssrStubServer.address();
  const stubSupabaseUrl = `http://127.0.0.1:${stubAddr.port}`;

  serverProc = spawn(process.execPath, [NEXT_BIN, "dev", "--turbo", "-H", "127.0.0.1", "-p", String(PORT)], {
    cwd: FRONTEND_DIR,
    env: {
      ...process.env,
      NO_PROXY: "127.0.0.1,localhost",
      NEXT_PUBLIC_SUPABASE_URL: stubSupabaseUrl,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "stub-anon-key",
      NEXT_PUBLIC_API_BASE_URL: BASE_URL,
    },
    stdio: "ignore",
  });
  await waitForServer(`${BASE_URL}/icon.svg`, 60000);

  browser = await chromium.launch({ headless: true, channel: "chrome" });

  // 1. Learner Shopee-style FloatingChatDock (Pinned AI #1 + UC-20 class thread + Admin support link) + /messages fallback
  const learner = await setupAuthContext(browser, "learner");
  await learner.page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  const learnerHeaderText = await learner.page.locator("header nav").first().innerText();
  assert.ok(!learnerHeaderText.includes("Tin nhắn"), `Learner header must hide Tin nhắn: ${learnerHeaderText}`);

  await learner.page.getByTestId("floating-chat-launcher").click();
  const learnerDock = await learner.page.getByTestId("floating-chat-dock").waitFor();
  void learnerDock;
  const dockButtonsInvalid = await learner.page
    .getByTestId("floating-chat-dock")
    .evaluate((el) => el.querySelectorAll("button div, button p").length);
  assert.equal(dockButtonsInvalid, 0, "FloatingChatDock must never nest div/p inside button");
  await learner.page.getByTestId("dock-pinned-ai-item").click();
  await snap(learner.page, "01-chat-dock-learner-ai-1280x720.png", { width: 1280, height: 720 });

  await learner.page.getByTestId("dock-thread-item-eng-active").click();
  await learner.page.getByTestId("dock-messages-log").waitFor();
  assert.equal(await learner.page.getByTestId("floating-chat-dock").locator('input[type="file"]').count(), 0);
  await learner.page.getByRole("textbox", { name: "Nhập tin nhắn văn bản", exact: true }).fill("Em cảm ơn thầy Nam rất nhiều ạ!");
  await learner.page.getByRole("button", { name: "Gửi tin nhắn" }).click();
  await learner.page.getByTestId("dock-messages-log").getByText("Em cảm ơn thầy Nam rất nhiều ạ!").waitFor();
  await snap(learner.page, "02-chat-dock-learner-uc20-1280x720.png", { width: 1280, height: 720 });
  await snap(learner.page, "03-chat-dock-learner-mobile-390.png", { width: 390, height: 844 });
  await assertNoOverflow(learner.page, "chat-dock-mobile-390");

  await learner.page.setViewportSize({ width: 1280, height: 720 });
  await learner.page.goto(`${BASE_URL}/messages?thread=eng-active`, { waitUntil: "networkidle" });
  await learner.page.getByTestId("messages-chat-log").waitFor();
  await assertNoOverflow(learner.page, "messages-fallback-desktop-1280");

  // 2. Learner /bookings/eng-active/review: validation -> submit -> editable 7d
  await learner.page.goto(`${BASE_URL}/bookings/eng-active/review`, { waitUntil: "networkidle" });
  await learner.page.getByText("Nguyễn M*** A***").waitFor();
  await snap(learner.page, "04-review-submit-1280x720.png", { width: 1280, height: 720 });
  await learner.page.getByRole("button", { name: "5 sao" }).click();
  await learner.page.fill("#review-comment", "Thầy dạy cực kỳ tận tâm và dễ hiểu.");
  await learner.page.getByRole("button", { name: "Gửi đánh giá" }).click();
  await learner.page.getByRole("button", { name: /Chỉnh sửa đánh giá/i }).waitFor();
  await assertNoOverflow(learner.page, "review-submitted-1280");

  // 3. Public Tutor Detail /tutors/prof-featured-1: No verification box, CTA above Google Maps ratings
  await learner.page.goto(`${BASE_URL}/tutors/prof-featured-1`, { waitUntil: "networkidle" });
  await learner.page.getByTestId("featured-tutor-badge").waitFor();
  await learner.page.getByTestId("tutor-google-maps-reviews").waitFor();
  const detailText = await learner.page.locator("main").innerText();
  assert.ok(!detailText.includes("Thông tin xác minh & quyền riêng tư"), "Right verification sidebar must be removed");
  assert.ok(detailText.includes("4.7"), "Expected 4.7 rating score in Google Maps summary");
  assert.ok(detailText.includes("Gia sư nổi bật"), "Expected Featured Tutor badge");
  assert.ok(detailText.includes("Nguyễn M*** A***"), "Expected masked Learner name");
  assert.ok(!detailText.includes("Nguyễn Minh Anh"), "Raw Learner full name must NOT appear on public reviews");
  const ctaBtn = learner.page.getByRole("button", { name: "Đăng ký học với gia sư này" });
  const ctaBox = await ctaBtn.boundingBox();
  const gmapsBox = await learner.page.getByTestId("tutor-google-maps-reviews").boundingBox();
  assert.ok(ctaBox && gmapsBox && ctaBox.y < gmapsBox.y, "CTA button must sit above Google Maps ratings section");
  await assertNoOverflow(learner.page, "tutor-detail-1280");
  await snap(learner.page, "05-tutor-detail-google-maps-1280x720.png", { width: 1280, height: 720 });
  await learner.page.getByTestId("tutor-google-maps-reviews").scrollIntoViewIfNeeded();
  await snap(learner.page, "06-tutor-detail-reviews-scroll-1280x720.png", { width: 1280, height: 720 });
  await learner.page.setViewportSize({ width: 390, height: 844 });
  await assertNoOverflow(learner.page, "tutor-detail-mobile-390");
  await learner.context.close();

  // 4. Tutor Mode: Header includes Bảng tin lớp (no Tin nhắn), FloatingChatDock omits AI, Class Board & Detail Direct Registration
  const tutor = await setupAuthContext(browser, "tutor");
  await tutor.page.goto(`${BASE_URL}/classes`, { waitUntil: "networkidle" });
  const tutorHeaderText = await tutor.page.locator("header nav").first().innerText();
  assert.ok(tutorHeaderText.includes("Bảng tin lớp"), `Tutor header must include Bảng tin lớp: ${tutorHeaderText}`);
  assert.ok(!tutorHeaderText.includes("Tin nhắn"), `Tutor header must hide Tin nhắn: ${tutorHeaderText}`);

  await tutor.page.getByTestId("floating-chat-launcher").click();
  await tutor.page.getByTestId("floating-chat-dock").waitFor();
  assert.equal(await tutor.page.getByTestId("dock-pinned-ai-item").count(), 0, "Tutor dock must exclude Learner AI Assistant");
  await tutor.page.getByTestId("dock-thread-item-eng-active").waitFor();
  await snap(tutor.page, "07-chat-dock-tutor-1280x720.png", { width: 1280, height: 720 });
  await tutor.page.getByRole("button", { name: "Thu gọn khung chat" }).click();

  const pinnedCard = tutor.page.getByTestId("class-board-direct-card").first();
  await pinnedCard.waitFor();
  const pinnedBox = await pinnedCard.boundingBox();
  const regularBox = await tutor.page.getByTestId("class-board-card").first().boundingBox();
  assert.ok(pinnedBox && regularBox && pinnedBox.y <= regularBox.y, "Direct booking card must be pinned above regular cards");
  await snap(tutor.page, "08-tutor-classes-direct-pinned-1280x720.png", { width: 1280, height: 720 });

  await tutor.page.goto(`${BASE_URL}/classes/cls-direct-1`, { waitUntil: "networkidle" });
  await tutor.page.getByTestId("direct-booking-invite-banner").waitFor();
  assert.equal(await tutor.page.getByRole("button", { name: "Ứng tuyển nhận lớp" }).count(), 0);
  await tutor.page.getByRole("button", { name: "Xác nhận dạy" }).waitFor();
  await tutor.page.getByRole("button", { name: "Từ chối dạy" }).waitFor();
  await snap(tutor.page, "09-tutor-class-direct-detail-1280x720.png", { width: 1280, height: 720 });

  await tutor.page.getByRole("button", { name: "Từ chối dạy" }).click();
  await tutor.page.getByLabel("Lý do từ chối (tùy chọn)").fill("Bận lịch dạy tối thứ Hai");
  await tutor.page.getByRole("button", { name: "Xác nhận từ chối" }).click();
  await tutor.page.getByTestId("direct-booking-declined-panel").waitFor();

  await tutor.page.goto(`${BASE_URL}/classes/cls-direct-1`, { waitUntil: "networkidle" });
  await tutor.page.getByRole("button", { name: "Xác nhận dạy" }).click();
  await tutor.page.waitForURL((u) => u.pathname === "/transactions/eng-direct-99/plans", { timeout: 15000 });

  // 4b. Batch 2 (RV-03 & OBS-01): /classes URL filter + returnTo, /applications alignment + withdrawn copy, /classes/cls-reapply
  await tutor.page.goto(`${BASE_URL}/classes`, { waitUntil: "networkidle" });
  await tutor.page.selectOption("#class-filter-subject", "Toán");
  await tutor.page.waitForURL((u) => u.pathname === "/classes" && u.searchParams.get("subject") === "Toán", {
    timeout: 15000,
  });
  await tutor.page.getByTestId("class-board-direct-card").waitFor();
  const detailLinkHref = await tutor.page
    .getByTestId("class-board-direct-card")
    .locator('a[href*="/classes/cls-direct-1"]')
    .first()
    .getAttribute("href");
  assert.ok(detailLinkHref && detailLinkHref.includes("returnTo="), `Expected safe returnTo in card link: ${detailLinkHref}`);

  await tutor.page.goto(`${BASE_URL}/applications`, { waitUntil: "networkidle" });
  await tutor.page.getByText("Lớp đang mở nhận đơn — bạn có thể ứng tuyển lại trực tiếp trên trang chi tiết lớp.").waitFor();
  const firstAppCard = tutor.page.locator("article").first();
  const appTitleBox = await firstAppCard.locator("h2").boundingBox();
  const appBadgeBox = await firstAppCard.getByText("Đang chờ", { exact: true }).boundingBox();
  assert.ok(
    appTitleBox && appBadgeBox && appBadgeBox.x > appTitleBox.x && Math.abs(appBadgeBox.y - appTitleBox.y) < 18,
    `Pending badge must sit top-right aligned with title: title=${JSON.stringify(appTitleBox)} badge=${JSON.stringify(appBadgeBox)}`,
  );
  await assertNoOverflow(tutor.page, "applications-desktop-1280");
  await snap(tutor.page, "10-tutor-applications-1280x720.png", { width: 1280, height: 720 });
  await snap(tutor.page, "11-tutor-applications-mobile-390.png", { width: 390, height: 844 });
  await assertNoOverflow(tutor.page, "applications-mobile-390");

  await tutor.page.setViewportSize({ width: 1280, height: 720 });
  await tutor.page.goto(`${BASE_URL}/classes/cls-reapply?returnTo=${encodeURIComponent("/classes?subject=Toán")}`, {
    waitUntil: "networkidle",
  });
  await tutor.page.getByRole("button", { name: "Ứng tuyển lại" }).click();
  await tutor.page.getByRole("heading", { name: "Xác nhận ứng tuyển lại?" }).waitFor();
  await tutor.page.getByRole("button", { name: "Xác nhận ứng tuyển lại" }).click();
  await tutor.page.getByText("Đã gửi đơn ứng tuyển").waitFor();
  await tutor.page.getByText(/Đơn của bạn đang ở trạng thái\s+Đang chờ/i).waitFor();
  await snap(tutor.page, "12-tutor-class-reapply-1280x720.png", { width: 1280, height: 720 });
  await tutor.context.close();

  // 5. Admin / & /messages (NFR-11) + AV-PA5-004 10s Live Queue Polling Banner
  const admin = await setupAuthContext(browser, "admin");
  await admin.page.goto(`${BASE_URL}/`, { waitUntil: "networkidle" });
  assert.equal(await admin.page.getByTestId("floating-chat-launcher").count(), 0);
  await admin.page.goto(`${BASE_URL}/messages`, { waitUntil: "networkidle" });
  await admin.page.getByText(/Không có quyền truy cập tin nhắn riêng tư/i).waitFor();
  await assertNoOverflow(admin.page, "messages-admin-denied-1280");

  await admin.page.goto(`${BASE_URL}/admin?view=selections`, { waitUntil: "networkidle" });
  assert.ok(admin.page.url().includes("/admin"), `Expected Admin portal URL, got ${admin.page.url()}`);
  const selection = admin.page.getByRole("article")
    .filter({ hasText: "Toán lớp 10 ôn thi chuyên" })
    .filter({ hasText: /(?<!\d)1\s+ứng viên/i });
  await selection.getByText("0 đang chờ", { exact: true }).waitFor();
  await admin.page.getByTestId("admin-selection-list-update-banner").waitFor({ timeout: 15000 });
  await admin.page.getByRole("button", { name: "Cập nhật danh sách" }).click();
  await selection.getByText("1 đang chờ", { exact: true }).waitFor();

  await admin.page.goto(`${BASE_URL}/admin?view=selections&requestId=req-poll-1`, { waitUntil: "networkidle" });
  await admin.page.getByText("Đã rút đơn", { exact: true }).waitFor();
  await admin.page.getByTestId("admin-queue-update-banner").waitFor({ timeout: 15000 });
  await assertNoOverflow(admin.page, "admin-queue-poll-1280");
  await snap(admin.page, "13-admin-queue-live-update-1280x720.png", { width: 1280, height: 720 });
  await admin.page.getByRole("button", { name: "Cập nhật danh sách" }).click();
  await admin.page.getByText("Đang chờ", { exact: true }).waitFor();
  await admin.context.close();

  console.log("✅ Wave 008 Playwright E2E (Batch 1 + Batch 2: FloatingChatDock, Ratings, Reapply, URL Persistence, Admin Live Polling & NFR-11) PASSED!");
} finally {
  if (browser) await browser.close();
  killTree(serverProc);
  if (ssrStubServer) ssrStubServer.close();
}
