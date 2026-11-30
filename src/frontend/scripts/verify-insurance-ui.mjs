/**
 * Headless Playwright UI, Layout, Accessibility, Motion & Responsive Verification Script (T047)
 * Starts local Next.js server (`next start`), mocks FastAPI & browser Supabase HTTP responses cleanly in browser routes,
 * verifies typography, contrast/tokens, touch targets, overflow, 200% zoom, reduced-motion, keyboard interaction,
 * and saves desktop + mobile screenshots to the QA scratch directory.
 */

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIR = path.resolve(SCRIPT_DIR, "..");
const SCREENSHOT_DIR =
  process.env.QA_SCREENSHOT_DIR ||
  path.join(FRONTEND_DIR, ".qa-screenshots");

const PORT = Number(process.env.QA_PORT || 3107);
const BASE_URL = `http://localhost:${PORT}`;
const ENG_ID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const REQ_ID = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const TICKET_ID = "99999999-9999-4999-8999-999999999999";

function getSupabaseProjectRef() {
  const envPath = path.join(FRONTEND_DIR, ".env.local");
  if (!fs.existsSync(envPath)) return null;
  const content = fs.readFileSync(envPath, "utf8");
  const match = content.match(/NEXT_PUBLIC_SUPABASE_URL=(.+)/);
  if (!match) return null;
  try {
    const u = new URL(match[1].trim());
    return u.hostname.split(".")[0];
  } catch {
    return null;
  }
}

async function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for Next.js server at ${url}`);
}

function buildCookieValue(role = "tutor") {
  const userId = role === "learner" ? "00000000-0000-4000-8000-000000000002" : "00000000-0000-4000-8000-000000000005";
  const session = {
    access_token: `pw-fake-jwt-${role}`,
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    refresh_token: "pw-fake-refresh",
    user: {
      id: userId,
      aud: "authenticated",
      role: "authenticated",
      email: `${role}@tutorbridge.local`,
      email_confirmed_at: "2026-11-20T00:00:00Z",
      user_metadata: { display_name: role === "learner" ? "Nguyễn Minh Anh" : "Trần Gia Bảo" },
    },
  };
  return `base64-${Buffer.from(JSON.stringify(session), "utf8").toString("base64url")}`;
}

async function attachApiMock(context, activeRoleHolder) {
  await context.route("https://*.supabase.co/**", async (route) => {
    const reqUrl = route.request().url();
    const role = activeRoleHolder.role;
    const uid = role === "learner" ? "00000000-0000-4000-8000-000000000002" : "00000000-0000-4000-8000-000000000005";
    if (reqUrl.includes("/auth/v1/user")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: uid,
          email: `${role}@tutorbridge.local`,
          email_confirmed_at: "2026-11-20T00:00:00Z",
        }),
      });
    }
    if (reqUrl.includes("/rest/v1/profiles")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: uid,
          email: `${role}@tutorbridge.local`,
          display_name: role === "learner" ? "Nguyễn Minh Anh" : "Trần Gia Bảo",
          contact_phone: "0909123456",
          avatar_url: "",
          is_parent: true,
          is_tutor: role !== "learner",
          is_admin: false,
          active_role: role === "learner" ? "learner" : "tutor",
        }),
      });
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: "[]" });
  });

  await context.route("http://localhost:8000/api/**", async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const pathname = u.pathname;
    const method = req.method();
    const role = activeRoleHolder.role;
    const uid = role === "learner" ? "00000000-0000-4000-8000-000000000002" : "00000000-0000-4000-8000-000000000005";

    const json = (status, body) =>
      route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

    if (pathname === "/api/auth/me") {
      return json(200, {
        id: uid,
        email: `${role}@tutorbridge.local`,
        display_name: role === "learner" ? "Nguyễn Minh Anh" : "Trần Gia Bảo",
        contact_phone: "0909123456",
        avatar_url: "",
        is_parent: true,
        is_tutor: role !== "learner",
        is_admin: false,
        active_role: role === "learner" ? "learner" : "tutor",
      });
    }

    if (pathname === "/api/bookings/overview") {
      return json(200, {
        role,
        items: [
          {
            engagement_id: ENG_ID,
            tuition_request_id: REQ_ID,
            class_title: "Toán 12 luyện thi đại học · Quận 3",
            subject: "Toán",
            schedule_type: "flexible",
            payment_plan: "postpaid",
            status: "trial_pending",
            contact_released_at: "2026-11-28T04:00:00Z",
            schedule_report: null,
          },
        ],
        paused_reopen_items:
          role === "learner"
            ? [
                {
                  engagement_id: ENG_ID,
                  tuition_request_id: REQ_ID,
                  class_title: "Lý 11 ôn học kỳ · Phú Nhuận",
                  pause_reason: "selection_expired",
                  paused_at: "2026-11-28T03:00:00Z",
                },
              ]
            : [],
        tickets: [
          {
            id: TICKET_ID,
            engagement_id: ENG_ID,
            category: "insurance",
            status: "awaiting_evidence",
            description: "Phụ huynh xin tạm dừng lịch học sau buổi thứ 2.",
            created_at: "2026-11-28T09:00:00Z",
          },
        ],
      });
    }

    if (pathname === `/api/bookings/engagements/${ENG_ID}/reopen` && method === "POST") {
      return json(200, { ok: true, restored_reserve_count: 1 });
    }

    if (pathname === `/api/bookings/engagements/${ENG_ID}/schedule-report`) {
      if (method === "GET") {
        return json(200, {
          engagement: { id: ENG_ID, payment_plan: "postpaid", status: "trial_pending" },
          class_title: "Toán 12 luyện thi đại học · Quận 3",
          schedule_type: "flexible",
          payment_plan: "postpaid",
          applicable_case: "postpaid_flexible",
          sessions_per_week: 2,
          session_duration_minutes: 120,
          available_weekdays: ["tuesday", "thursday", "saturday"],
          posted_slots: [
            { day_of_week: "tuesday", start_time: "18:00", end_time: "20:00" },
            { day_of_week: "thursday", start_time: "18:00", end_time: "20:00" },
          ],
          contact_released: true,
          paid_at: "2026-11-28T04:00:00Z",
          report_due_at: new Date(Date.now() + 18 * 3600 * 1000).toISOString(),
          is_overdue: false,
          submitted_report: null,
        });
      }
      return json(201, { report: { id: "rep-1", first_trial_start_at: "2026-12-05T11:00:00Z" } });
    }

    if (pathname === "/api/transactions") {
      return json(200, {
        summary: {
          total_paid_vnd: 960000,
          pending_count: 1,
          held_deposit_vnd: 0,
          pending_refund_vnd: 0,
        },
        items: [
          {
            engagement_id: ENG_ID,
            tuition_request_id: REQ_ID,
            class_title: "Toán 12 luyện thi đại học · Quận 3",
            subject: "Toán",
            district: "Quận 3",
            payment_plan: "prepaid",
            commission_rate: 0.3,
            monthly_tuition_vnd: 3200000,
            fee_due_vnd: 960000,
            status: "selected",
            selected_at: "2026-11-28T03:00:00Z",
            obligations: [],
            deposit_refund: null,
          },
        ],
        page: 1,
        page_size: 10,
        total: 1,
      });
    }

    if (pathname === `/api/transactions/${ENG_ID}`) {
      return json(200, {
        engagement: {
          id: ENG_ID,
          tuition_request_id: REQ_ID,
          status: "trial_pending",
          payment_plan: "postpaid",
          commission_rate: 0.35,
          tuition_amount_vnd: 200000,
          tuition_unit: "hour",
          sessions_per_week: 2,
          session_duration_minutes: 120,
          monthly_tuition_vnd: 3200000,
          fee_due_vnd: 1120000,
          assigned_at: null,
          official_start_date: null,
          contact_released_at: "2026-11-28T04:00:00Z",
        },
        tuition_request: { id: REQ_ID, title: "Toán 12 luyện thi đại học · Quận 3", subject: "Toán", district: "Quận 3" },
        obligations: [
          {
            id: "ob-1",
            kind: "prepaid_fee",
            amount_due_vnd: 960000,
            status: "open",
            open_due_at: "2026-11-29T04:00:00Z",
          },
        ],
        sessions: [],
        ledger: [],
        deposit_refunds: [],
        payouts: [],
        payment_exception_dispositions: [],
        insurance_claim: null,
        schedule_report: {
          id: "rep-1",
          reported_weekdays: ["tuesday", "thursday"],
          first_trial_start_at: "2026-12-03T11:00:00Z",
          first_trial_end_at: "2026-12-03T13:00:00Z",
        },
        tickets: [],
        released_contact: {
          learner_display_name: "Nguyễn Minh Anh",
          learner_contact_phone: "0909 123 456",
          full_address: "128 Lê Văn Sỹ, Phường 10, Quận 3",
          contact_released_at: "2026-11-28T04:00:00Z",
        },
      });
    }

    if (pathname === `/api/transactions/${ENG_ID}/plans`) {
      if (method === "GET") {
        return json(200, {
          engagement: { id: ENG_ID, status: "selected", payment_plan: null, fee_due_vnd: 960000 },
          quote: {
            tuition_amount_vnd: 200000,
            tuition_unit: "hour",
            sessions_per_week: 2,
            session_duration_minutes: 120,
            slot_durations_minutes: [120, 120],
            monthly_tuition_vnd: 3200000,
            quote_changed: false,
          },
          is_pilot_window: true,
          pilot_ends_at: "2027-01-31T16:59:59Z",
          initial_payment_open_due_at: new Date(Date.now() + 10 * 3600 * 1000).toISOString(),
          has_verified_payout_account: true,
          verified_payout_account: {
            id: "pa-1",
            bank_name: "Vietcombank",
            account_number_last4: "6789",
            account_holder_name: "TRAN GIA BAO",
            verification_status: "verified",
          },
          offers: [
            {
              payment_plan: "prepaid",
              label: "Trả trước 30%",
              commission_rate: 0.3,
              fee_due_vnd: 960000,
              deposit_vnd: 0,
              selectable: true,
              disabled_reason: null,
            },
            {
              payment_plan: "postpaid",
              label: "Trả sau 35% · Cọc 100.000 ₫",
              commission_rate: 0.35,
              fee_due_vnd: 1120000,
              deposit_vnd: 100000,
              selectable: true,
              disabled_reason: null,
            },
          ],
        });
      }
      return json(200, { engagement_id: ENG_ID, obligation_id: "ob-1", status: "awaiting_payment" });
    }

    if (pathname === `/api/payments/${ENG_ID}/sessions` && method === "POST") {
      const qrDue = new Date(Date.now() + 14 * 60 * 1000 + 30 * 1000).toISOString();
      return json(200, {
        session: {
          id: "sess-1",
          reference: "TB9600PRE1",
          amount_vnd: 960000,
          status: "open",
          qr_created_at: new Date().toISOString(),
          payment_due_at: qrDue,
        },
        qr: {
          reference: "TB9600PRE1",
          qr_image_url:
            "data:image/svg+xml;utf8," +
            encodeURIComponent(
              "<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><rect width='220' height='220' fill='white'/><rect x='24' y='24' width='64' height='64' fill='#101828'/><rect x='132' y='24' width='64' height='64' fill='#101828'/><rect x='24' y='132' width='64' height='64' fill='#101828'/><rect x='100' y='100' width='40' height='40' fill='#2855CE'/></svg>",
            ),
          qr_payload: "000201010212",
          bank_name: "Vietcombank",
          bank_bin: "970436",
          account_no: "1029384756",
          account_name: "CONG TY TUTORBRIDGE",
          amount_vnd: 960000,
        },
      });
    }

    if (pathname === `/api/payments/sessions/sess-1/status`) {
      return json(200, {
        session: { id: "sess-1", status: "open", payment_due_at: new Date(Date.now() + 14 * 60 * 1000).toISOString() },
        ledger: null,
        bank_completed_at: null,
        payment_reconciled_at: null,
      });
    }

    if (pathname === `/api/transactions/${ENG_ID}/insurance`) {
      return json(200, {
        eligible: true,
        ineligible_reason: null,
        existing_claim: null,
        engagement: {
          id: ENG_ID,
          status: "assigned",
          payment_plan: "prepaid",
          official_start_date: "2026-12-03",
        },
        fee_paid_vnd: 960000,
        commission_rate: 0.3,
        tuition_per_session_vnd: 400000,
        trial_reference_date: "2026-12-03",
        verified_payout_account: {
          bank_name: "Vietcombank",
          account_number_last4: "6789",
          account_holder_name: "TRAN GIA BAO",
        },
      });
    }

    if (pathname === `/api/transactions/${ENG_ID}/insurance/claim` && method === "POST") {
      return json(201, { ticket_id: TICKET_ID, claim_id: "claim-1", deduplicated: false });
    }

    if (pathname === `/api/transactions/${ENG_ID}/insurance/estimate`) {
      let body = {};
      try {
        body = JSON.parse(req.postData() || "{}");
      } catch {
        body = {};
      }
      const sessions = Number(body.sessions_taught || 0);
      const claimKind = body.claim_kind || "in_coverage";
      const netPaid = 960000;
      const deduction = Math.floor((sessions * 400000 * 0.3 + 500) / 1000) * 1000;
      const refund = claimKind === "pre_start" || sessions === 0 ? netPaid : Math.max(0, netPaid - deduction);
      return json(200, {
        claim_kind: claimKind,
        eligible: true,
        official_start_date: claimKind === "pre_start" ? null : body.declared_start_date || "2026-12-03",
        coverage_end_at: claimKind === "pre_start" ? null : "2027-01-01",
        fee_paid_vnd: netPaid,
        tuition_per_session_vnd: 400000,
        sessions_taught: sessions,
        estimated_refund_vnd: refund,
        label: "Ước tính hoàn phí · Chưa được duyệt",
      });
    }

    if (pathname === "/api/support/tickets" && method === "GET") {
      return json(200, {
        items: [
          {
            id: TICKET_ID,
            engagement_id: ENG_ID,
            category: "insurance",
            status: "awaiting_evidence",
            description: "Phụ huynh xin tạm dừng lịch học sau buổi thứ 2 do thay đổi giờ học.",
            created_at: "2026-11-28T09:00:00Z",
          },
        ],
      });
    }

    if (pathname === `/api/support/tickets/${TICKET_ID}`) {
      return json(200, {
        ticket: {
          id: TICKET_ID,
          engagement_id: ENG_ID,
          category: "insurance",
          claim_reason: "Phụ huynh báo dừng lớp sớm trong thời gian bảo hiểm",
          description: "Phụ huynh nhắn tin tạm dừng lịch học sau buổi thứ 2.",
          status: "awaiting_evidence",
          created_at: "2026-11-28T09:00:00Z",
        },
        engagement: {
          id: ENG_ID,
          status: "disputed",
          payment_plan: "prepaid",
          fee_due_vnd: 960000,
          official_start_date: "2026-12-03",
        },
        insurance_claim: {
          claim_kind: "in_coverage",
          official_start_date: "2026-12-03",
          coverage_end_at: "2027-01-01T16:59:59Z",
          sessions_taught: 2,
          calculated_refund_vnd: 720000,
        },
        decisions: [
          {
            id: "dec-1",
            action: "request_evidence",
            reason: "Vui lòng bổ sung ảnh chụp tin nhắn phụ huynh xác nhận dừng lớp.",
            decided_at: "2026-11-28T11:00:00Z",
          },
        ],
        evidence: [
          {
            id: "ev-1",
            storage_path: `${uid}/tin-nhan-phu-huynh.png`,
            signed_url: "https://example.invalid/private-evidence",
            created_at: "2026-11-28T09:01:00Z",
          },
        ],
        payout: null,
        can_supplement: true,
      });
    }

    return json(404, { detail: `Unmatched mock API route: ${method} ${pathname}` });
  });
}

async function auditPageMetrics(page, routePath, viewportLabel) {
  await page.waitForTimeout(350);
  const metrics = await page.evaluate(() => {
    const bodyText = document.body?.innerText || "";
    const bodyStyle = window.getComputedStyle(document.body);
    const overflow = document.documentElement.scrollWidth > window.innerWidth + 1;

    const smallControls = [];
    document.querySelectorAll("main button, main a, main input[type='submit']").forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      if (rect.height < 43.5 || rect.width < 43.5) {
        smallControls.push({ tag: el.tagName, text: (el.textContent || "").trim().slice(0, 30), h: Math.round(rect.height) });
      }
    });

    const leakMatch = bodyText.match(/(UC-\d+|FR-\d+|\/api\/[a-z0-9/_-]+|simulator)/i);
    return {
      fontFamily: bodyStyle.fontFamily,
      fontLoaded: document.fonts.check('16px "Bridge Sans"'),
      motionDisabled: [...document.querySelectorAll("main button, main a")].every((el) => {
        const style = getComputedStyle(el);
        return [...style.transitionDuration.split(","), ...style.animationDuration.split(",")]
          .every((duration) => parseFloat(duration) <= 0.00001);
      }),
      overflow,
      overflowing: [...document.querySelectorAll("main *")].filter((el) => el.getBoundingClientRect().right > innerWidth + 1).slice(-8).map((el) => `${el.tagName}.${el.className}: ${(el.textContent || '').slice(0, 65)}`),
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      smallControls,
      leak: leakMatch ? leakMatch[0] : null,
      heading: document.querySelector("h1")?.textContent?.trim() || "",
    };
  });

  assert.equal(metrics.overflow, false, `[${routePath} @ ${viewportLabel}] Horizontal overflow detected (${metrics.scrollWidth} > ${metrics.innerWidth}): ${JSON.stringify(metrics.overflowing)}`);
  assert.match(metrics.fontFamily, /Bridge Sans/i, `[${routePath} @ ${viewportLabel}] Expected Bridge Sans font, got ${metrics.fontFamily}`);
  assert.ok(metrics.fontLoaded, "Bridge Sans must finish loading");
  assert.ok(metrics.motionDisabled, "Reduced motion must disable control transitions/animations");
  assert.equal(metrics.leak, null, `[${routePath} @ ${viewportLabel}] Developer token leaked into UI text: ${metrics.leak}`);
  assert.equal(
    metrics.smallControls.length,
    0,
    `[${routePath} @ ${viewportLabel}] Interactive main controls smaller than 44px threshold: ${JSON.stringify(metrics.smallControls)}`,
  );
  return metrics;
}

async function run() {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  const ref = getSupabaseProjectRef();

  const nextBin = path.join(FRONTEND_DIR, "node_modules", "next", "dist", "bin", "next");
  const server = spawn(process.execPath, [nextBin, "start", "-H", "localhost", "-p", String(PORT)], {
    cwd: FRONTEND_DIR,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"],
    env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
  });

  let serverLogs = "";
  server.stdout.on("data", (d) => {
    serverLogs += d.toString();
  });
  server.stderr.on("data", (d) => {
    serverLogs += d.toString();
  });

  let browser;
  let failed = false;
  try {
    await waitForServer(`${BASE_URL}/`, 30000);
    browser = await chromium.launch({ headless: true });

    const activeRoleHolder = { role: "tutor" };
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
    });

    if (ref) {
      await context.addCookies([
        {
          name: `sb-${ref}-auth-token`,
          value: buildCookieValue("tutor"),
          domain: "localhost",
          path: "/",
          httpOnly: false,
          sameSite: "Lax",
        },
      ]);
    }
    await attachApiMock(context, activeRoleHolder);

    const page = await context.newPage();
    const consoleErrors = [];
    const pageErrors = [];
    const notFoundUrls = [];
    page.on("response", (res) => {
      if (res.status() === 404) {
        notFoundUrls.push(res.url());
      }
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
        console.error("[BROWSER CONSOLE ERROR]", msg.text());
      }
    });
    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
      console.error("[BROWSER PAGE ERROR]", err.stack || err.message);
    });

    const routesToVerify = [
      { path: `/transactions`, shot: "transactions-list", role: "tutor" },
      { path: `/transactions/${ENG_ID}`, shot: "transaction-detail", role: "tutor" },
      { path: `/transactions/${ENG_ID}/plans`, shot: "fee-plans", role: "tutor" },
      { path: `/transactions/${ENG_ID}/pay`, shot: "vietqr-pay", role: "tutor" },
      { path: `/transactions/${ENG_ID}/continue`, shot: "continuation", role: "tutor" },
      { path: `/transactions/${ENG_ID}/insurance`, shot: "insurance-estimator", role: "tutor" },
      { path: `/bookings/${ENG_ID}/schedule-report`, shot: "schedule-report", role: "tutor" },
      { path: `/support/new?engagement_id=${ENG_ID}&category=insurance`, shot: "support-wizard", role: "tutor" },
      { path: `/support/tickets/${TICKET_ID}`, shot: "support-ticket-detail", role: "tutor" },
      { path: `/bookings`, shot: "learner-bookings", role: "learner" },
      { path: `/support/new?engagement_id=${ENG_ID}&category=insurance`, shot: "learner-support", role: "learner" },
      { path: `/support/tickets/${TICKET_ID}`, shot: "learner-ticket", role: "learner" },
    ];

    for (const item of routesToVerify) {
      if (activeRoleHolder.role !== item.role) {
        activeRoleHolder.role = item.role;
        if (ref) {
          await context.addCookies([
            {
              name: `sb-${ref}-auth-token`,
              value: buildCookieValue(item.role),
              domain: "localhost",
              path: "/",
              httpOnly: false,
              sameSite: "Lax",
            },
          ]);
        }
      }

      // Desktop 1440px
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`${BASE_URL}${item.path}`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("main h1", { timeout: 15000 });
      const deskMetrics = await auditPageMetrics(page, item.path, "1440px");
      await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${item.shot}-1440.png`), fullPage: true });

      // Mobile 390px + 200% zoom check on key pages
      await page.setViewportSize({ width: 390, height: 844 });
      await auditPageMetrics(page, item.path, "390px");
      if (["fee-plans", "vietqr-pay", "insurance-estimator", "learner-bookings"].includes(item.shot)) {
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, `${item.shot}-390.png`), fullPage: true });
      }
      {
        // Test 200% font scaling & zero horizontal overflow + interactive estimator calculation
        await page.evaluate(() => {
          document.documentElement.style.fontSize = "200%";
        });
        await auditPageMetrics(page, item.path, "390px-200%-zoom");
        await page.evaluate(() => {
          document.documentElement.style.fontSize = "";
        });
      }

      // Intermediate breakpoints 768px & 1024px for core flows
      {
        await page.setViewportSize({ width: 768, height: 1024 });
        await auditPageMetrics(page, item.path, "768px");
        await page.setViewportSize({ width: 1024, height: 768 });
        await auditPageMetrics(page, item.path, "1024px");
      }

      console.log(`VERIFIED ${item.path}: heading="${deskMetrics.heading}"`);
    }

    // Switch back to tutor role before interactive tutor insurance & fee plan assertions
    activeRoleHolder.role = "tutor";
    if (ref) {
      await context.addCookies([
        {
          name: `sb-${ref}-auth-token`,
          value: buildCookieValue("tutor"),
          domain: "localhost",
          path: "/",
          httpOnly: false,
          sameSite: "Lax",
        },
      ]);
    }

    // Interactive keyboard test on ScheduleReportForm weekday combobox (Enter -> ArrowDown -> Enter)
    await page.goto(`${BASE_URL}/bookings/${ENG_ID}/schedule-report`, { waitUntil: "domcontentloaded" });
    const combo = page.locator("button[role='combobox']").first();
    await combo.waitFor({ timeout: 15000 });
    await combo.focus();
    await page.keyboard.press("Enter");
    assert.equal(await combo.getAttribute("aria-expanded"), "true");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    assert.equal(await combo.getAttribute("aria-expanded"), "false");
    assert.notEqual((await combo.innerText()).trim(), "Chọn thứ");

    // Simplified insurance form: count includes first lesson; actual stop date is required.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE_URL}/transactions/${ENG_ID}/insurance`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#ins-sessions", { timeout: 15000 });
    await page.selectOption("#ins-sessions", "0");
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    await page.fill("#ins-stop-date", today);
    await page.getByRole("button", { name: "Gửi yêu cầu hoàn phí", exact: true }).click();
    await page.getByRole("link", { name: "Xem yêu cầu hoàn phí", exact: true }).waitFor();

    // Interactive check on FeePlanSelector button size stability & Accordion
    await page.goto(`${BASE_URL}/transactions/${ENG_ID}/plans`, { waitUntil: "domcontentloaded" });
    const planBtn = page.getByRole("button", { name: "Tiếp tục mở mã thanh toán QR" });
    await planBtn.waitFor({ timeout: 15000 });
    const btnBefore = await planBtn.boundingBox();
    assert.ok(btnBefore && btnBefore.height >= 44, "Submit CTA height should be >= 44px");
    let releaseCommit;
    const commitGate = new Promise((resolve) => { releaseCommit = resolve; });
    await page.route(`**/api/transactions/${ENG_ID}/plans`, async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      await commitGate;
      return route.fallback();
    });
    await planBtn.click();
    await page.waitForSelector('button[aria-busy="true"]');
    const btnDuring = await page.locator('button[aria-busy="true"]').boundingBox();
    assert.ok(btnDuring && Math.abs(btnBefore.width - btnDuring.width) < 1 && Math.abs(btnBefore.height - btnDuring.height) < 1,
      "Submit CTA dimensions must remain stable while sending");
    releaseCommit();
    await page.waitForURL(`**/transactions/${ENG_ID}/pay`);

    // Security check: fail-closed middleware redirect for unverified /admin server session
    await page.goto(`${BASE_URL}/admin`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(300);
    if (ref) {
      assert.equal(new URL(page.url()).pathname, "/", "Unverified /admin access must fail-closed to /");
      console.log("VERIFIED /admin fail-closed middleware redirect -> /");
    }

    // Filter out pre-existing unbuilt sibling header prefetches (/requests, /messages, /applications) while strictly failing on any real runtime/UI error
    const unexpected404s = notFoundUrls.filter(
      (u) => !u.includes("/requests") && !u.includes("/messages") && !u.includes("/applications"),
    );
    assert.equal(unexpected404s.length, 0, `Unexpected 404 URLs in our module: ${JSON.stringify(unexpected404s)}`);

    const unexpectedErrors = [...consoleErrors, ...pageErrors].filter(
      (msg) =>
        !msg.includes("net::ERR_ABORTED") &&
        !msg.includes("example.invalid") &&
        !msg.includes("status of 404 (Not Found)"),
    );
    assert.equal(unexpectedErrors.length, 0, `Unexpected browser errors: ${JSON.stringify(unexpectedErrors)}`);

    console.log(`ALL PLAYWRIGHT VERIFICATION CHECKS PASSED. Screenshots saved in ${SCREENSHOT_DIR}`);
  } catch (err) {
    failed = true;
    throw err;
  } finally {
    if (browser) await browser.close();
    server.kill();
    if (serverLogs && (failed || process.env.DEBUG_NEXT_SERVER)) {
      console.log("--- Next.js server logs ---\n", serverLogs);
    }
  }
}

run().catch((err) => {
  console.error("PLAYWRIGHT VERIFICATION FAILED:", err);
  process.exit(1);
});
