import test from "node:test";
import assert from "node:assert/strict";
import {
  validateDraft,
  estimate,
  api,
  ApiError,
  money,
  containsContact,
  unknownOutcome,
} from "../src/lib/tuition.ts";
import { isNavigationActive } from "../src/components/navigation/navigation.ts";

test("missing historical estimate is unknown rather than zero tuition", () => {
  assert.equal(money(null), "Chưa xác định");
  assert.notEqual(money(0), "Chưa xác định");
});
const base = () => ({
  publication_key: "55555555-5555-4555-8555-555555555555",
  title: "English for adults",
  subject: "English",
  additional_subjects: [],
  grade: "other",
  budget: "80000",
  price_unit: "session",
  learning_mode: "online",
  public_street: "",
  district: "",
  public_area: "",
  full_address: "",
  student_information: "",
  tutor_requirements: "",
  student_notes: "",
  schedule_type: "fixed",
  sessions_per_week: 1,
  session_minutes: null,
  slots: [{ day_of_week: "monday", start_time: "18:00", end_time: "19:30" }],
});
test("contact validation matches backend and preserves monetary input", () => {
  for (const v of ["0901234567", "+84 901 234 567", "person@example.test"])
    assert.equal(containsContact(v), true);
  assert.equal(containsContact("Học phí 10000000"), false);
});
test("definitive 4xx does not lock actions; unknown network and 5xx does", () => {
  for (const status of [400, 401, 403, 404, 409, 422])
    assert.equal(unknownOutcome(new ApiError(status, "test")), false);
  for (const status of [500, 502, 503, 504, 408])
    assert.equal(unknownOutcome(new ApiError(status, "test")), true);
  assert.equal(unknownOutcome(new TypeError("network")), true);
});
test("active navigation handles filters, nested paths and admin sections", () => {
  assert.equal(isNavigationActive("/tutors", "/tutors", "subject=Math"), true);
  assert.equal(isNavigationActive("/classes", "/classes/abc", ""), true);
  assert.equal(isNavigationActive("/requests", "/requests/new", ""), true);
  assert.equal(isNavigationActive("/", "/classes", ""), false);
  assert.equal(isNavigationActive("/requests", "/requests-else", ""), false);
  assert.equal(
    isNavigationActive(
      "/admin?view=verification",
      "/admin",
      "view=transactions",
    ),
    false,
  );
  assert.equal(
    isNavigationActive(
      "/admin?view=verification",
      "/admin",
      "view=verification",
    ),
    true,
  );
});
test("subject bounds and duplicate validation follow backend", () => {
  for (const subjects of [
    ["English"],
    [" Math ", "math"],
    ["a"],
    ["x".repeat(101)],
    Array.from({ length: 21 }, (_, i) => `Subject ${i}`),
  ])
    assert.ok(
      validateDraft({ ...base(), additional_subjects: subjects })
        .additional_subjects,
    );
});
test("flexible windows can exceed seven and empty duration stays invalid", () => {
  const slots = Array.from({ length: 8 }, (_, i) => ({
    day_of_week: "monday",
    start_time: `${String(i * 2).padStart(2, "0")}:00`,
    end_time: `${String(i * 2 + 1).padStart(2, "0")}:00`,
  }));
  assert.deepEqual(
    validateDraft({
      ...base(),
      schedule_type: "flexible",
      slots,
      session_minutes: 60,
    }),
    {},
  );
  assert.ok(
    validateDraft({
      ...base(),
      schedule_type: "flexible",
      slots,
      session_minutes: null,
    }).slots,
  );
});
test("one day and positive sub100k accepted", () =>
  assert.deepEqual(validateDraft(base()), {}));
test("all 14 levels accepted", () => {
  for (const grade of [
    ...Array.from({ length: 12 }, (_, i) => `grade_${i + 1}`),
    "university",
    "other",
  ])
    assert.deepEqual(validateDraft({ ...base(), grade }), {});
});
test("nonpositive and nonfinite price rejected", () => {
  for (const budget of ["0", "-1", "NaN", "Infinity"])
    assert.ok(validateDraft({ ...base(), budget }).budget);
});
test("private address required for in person only", () =>
  assert.ok(
    validateDraft({ ...base(), learning_mode: "in_person" }).full_address,
  ));
test("reject direct public contact or copied full address", () => {
  for (const student_notes of [
    "0901234567",
    "person@example.test",
    "PRIVATE-101",
  ])
    assert.ok(
      validateDraft({ ...base(), full_address: "PRIVATE-101", student_notes })
        .student_notes,
    );
});
test("overlap rejected", () => {
  const d = base();
  d.slots.push({ ...d.slots[0] });
  assert.ok(validateDraft(d).slots);
});
test("range end must follow start", () => {
  const d = base();
  d.slots[0].end_time = "17:00";
  assert.ok(validateDraft(d).slots);
});
test("bad hour or second precision rejected", () => {
  const d = base();
  d.slots[0].start_time = "25:00";
  assert.ok(validateDraft(d).slots);
  d.slots[0].start_time = "18:00:15";
  assert.ok(validateDraft(d).slots);
});
test("flexible capacity enforced without purchasing every window", () => {
  const d = {
    ...base(),
    price_unit: "hour",
    budget: "150000",
    schedule_type: "flexible",
    sessions_per_week: 2,
    session_minutes: 90,
  };
  assert.ok(validateDraft(d).slots);
  d.slots[0].end_time = "21:00";
  assert.deepEqual(validateDraft(d), {});
  assert.equal(estimate(d), 1800000);
});
test("unequal fixed duration estimate", () => {
  const d = {
    ...base(),
    price_unit: "hour",
    budget: "200000",
    sessions_per_week: 2,
    slots: [
      { day_of_week: "monday", start_time: "18:00", end_time: "19:00" },
      { day_of_week: "tuesday", start_time: "18:00", end_time: "20:30" },
    ],
  };
  assert.equal(estimate(d), 2800000);
});
test("session unit estimate is frequency not available hours", () =>
  assert.equal(estimate(base()), 320000));
test("api sends stable key, exact body and bearer, reads authoritative replay", async () => {
  const previous = globalThis.fetch;
  const d = base();
  try {
    globalThis.fetch = async (url, init) => {
      assert.ok(String(url).endsWith("/api/tuition-requests"));
      assert.equal(init.headers.Authorization, "Bearer test-token");
      assert.equal(JSON.parse(init.body).publication_key, d.publication_key);
      return new Response(
        JSON.stringify({ id: "recorded", title: "Original saved payload" }),
        { status: 200 },
      );
    };
    assert.equal(
      (
        await api("/api/tuition-requests", {
          method: "POST",
          token: "test-token",
          body: d,
        })
      ).title,
      "Original saved payload",
    );
  } finally {
    globalThis.fetch = previous;
  }
});
test("503 does not retry and has safe unknown-outcome error", async () => {
  const previous = globalThis.fetch;
  let calls = 0;
  try {
    globalThis.fetch = async () => {
      calls++;
      return new Response("SECRET SQL", { status: 503 });
    };
    await assert.rejects(
      () => api("/api/tuition-requests", { method: "POST", body: base() }),
      (e) =>
        e instanceof ApiError &&
        e.status === 503 &&
        !e.message.includes("SECRET"),
    );
    assert.equal(calls, 1);
  } finally {
    globalThis.fetch = previous;
  }
});
test("empty response stays empty, public request has no bearer", async () => {
  const previous = globalThis.fetch;
  try {
    globalThis.fetch = async (url, init) => {
      assert.equal(init.headers.Authorization, undefined);
      return new Response("[]", { status: 200 });
    };
    assert.deepEqual(await api("/api/tuition-requests"), []);
  } finally {
    globalThis.fetch = previous;
  }
});
