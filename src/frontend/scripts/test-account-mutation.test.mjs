import test from "node:test";
import assert from "node:assert/strict";

import {
  executeProfileUpdate,
  executeRoleSwitch,
  validateAccountSession,
} from "../src/lib/accountMutation.ts";

const ACCOUNT_A = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "account-a@example.test",
  display_name: "Account A",
  contact_phone: "0901111111",
  avatar_url: "https://cdn.example.test/avatars/a/old.jpg",
  is_parent: true,
  is_tutor: true,
  is_admin: false,
  active_role: "learner",
};

const ACCOUNT_B_ID = "22222222-2222-4222-8222-222222222222";

test("validateAccountSession rejects account switch A -> B and generation change", () => {
  const wrongUser = validateAccountSession(
    { access_token: "token-b", user: { id: ACCOUNT_B_ID } },
    ACCOUNT_A.id,
    1,
    () => 1,
  );
  assert.equal(wrongUser.ok, false);
  assert.equal(wrongUser.reason, "session_changed");

  const staleGen = validateAccountSession(
    { access_token: "token-a", user: { id: ACCOUNT_A.id } },
    ACCOUNT_A.id,
    1,
    () => 2,
  );
  assert.equal(staleGen.ok, false);
  assert.equal(staleGen.reason, "session_changed");

  const valid = validateAccountSession(
    { access_token: "token-a", user: { id: ACCOUNT_A.id } },
    ACCOUNT_A.id,
    3,
    () => 3,
  );
  assert.equal(valid.ok, true);
  assert.equal(valid.accessToken, "token-a");
});

test("executeProfileUpdate blocks PATCH when session switches A -> B before request", async () => {
  let fetchCalls = 0;
  let uploadCalls = 0;

  const result = await executeProfileUpdate({
    profile: ACCOUNT_A,
    data: {
      display_name: "A Edited Name",
      contact_phone: "0909999999",
      avatar_url: "data:image/jpeg;base64,AAAA",
    },
    expectedGeneration: 1,
    getGeneration: () => 1,
    getSession: async () => ({
      access_token: "token-b",
      user: { id: ACCOUNT_B_ID },
    }),
    apiBaseUrl: "http://localhost:8000",
    fetchImpl: async () => {
      fetchCalls++;
      return new Response("{}", { status: 200 });
    },
    uploadAvatar: async () => {
      uploadCalls++;
      return {
        filePath: `${ACCOUNT_A.id}/avatar_1.jpg`,
        publicUrl: "https://cdn.example.test/avatars/a/avatar_1.jpg",
        error: null,
      };
    },
    removeAvatar: async () => ({ error: null }),
  });

  assert.equal(result.success, false);
  assert.equal(uploadCalls, 0);
  assert.equal(fetchCalls, 0);
});

test("executeProfileUpdate blocks PATCH when account switches A -> B during avatar upload", async () => {
  let currentGeneration = 1;
  let activeSession = {
    access_token: "token-a",
    user: { id: ACCOUNT_A.id },
  };
  let fetchCalls = 0;
  let removeCalls = 0;

  const result = await executeProfileUpdate({
    profile: ACCOUNT_A,
    data: {
      display_name: "A Edited Name",
      contact_phone: "0909999999",
      avatar_url: "data:image/jpeg;base64,AAAA",
    },
    expectedGeneration: 1,
    getGeneration: () => currentGeneration,
    getSession: async () => activeSession,
    apiBaseUrl: "http://localhost:8000",
    fetchImpl: async () => {
      fetchCalls++;
      return new Response("{}", { status: 200 });
    },
    uploadAvatar: async () => {
      // Account switches mid-upload before PATCH executes
      currentGeneration = 2;
      activeSession = {
        access_token: "token-b",
        user: { id: ACCOUNT_B_ID },
      };
      return {
        filePath: `${ACCOUNT_A.id}/avatar_mid.jpg`,
        publicUrl: "https://cdn.example.test/avatars/a/avatar_mid.jpg",
        error: null,
      };
    },
    removeAvatar: async () => {
      removeCalls++;
      return { error: null };
    },
  });

  assert.equal(result.success, false);
  assert.equal(fetchCalls, 0);
  assert.equal(removeCalls, 0);
});

test("executeRoleSwitch blocks PATCH when session switches A -> B or generation changes", async () => {
  let fetchCalls = 0;

  const wrongUserResult = await executeRoleSwitch({
    profile: ACCOUNT_A,
    newMode: "tutor",
    expectedGeneration: 1,
    getGeneration: () => 1,
    getSession: async () => ({
      access_token: "token-b",
      user: { id: ACCOUNT_B_ID },
    }),
    apiBaseUrl: "http://localhost:8000",
    fetchImpl: async () => {
      fetchCalls++;
      return new Response("{}", { status: 200 });
    },
  });

  assert.equal(wrongUserResult.success, false);
  assert.equal(fetchCalls, 0);

  const staleGenResult = await executeRoleSwitch({
    profile: ACCOUNT_A,
    newMode: "tutor",
    expectedGeneration: 1,
    getGeneration: () => 2,
    getSession: async () => ({
      access_token: "token-a",
      user: { id: ACCOUNT_A.id },
    }),
    apiBaseUrl: "http://localhost:8000",
    fetchImpl: async () => {
      fetchCalls++;
      return new Response("{}", { status: 200 });
    },
  });

  assert.equal(staleGenResult.success, false);
  assert.equal(fetchCalls, 0);
});

test("executeProfileUpdate removes uploaded avatar on 400 and logs remove { error }", async () => {
  const removedPaths = [];
  const loggedErrors = [];
  const uploadedUrl = "https://cdn.example.test/avatars/a/avatar_400.jpg";

  const result = await executeProfileUpdate({
    profile: ACCOUNT_A,
    data: {
      display_name: "A",
      contact_phone: "bad",
      avatar_url: "data:image/jpeg;base64,AAAA",
    },
    expectedGeneration: 1,
    getGeneration: () => 1,
    getSession: async () => ({
      access_token: "token-a",
      user: { id: ACCOUNT_A.id },
    }),
    apiBaseUrl: "http://localhost:8000",
    fetchImpl: async () => new Response(JSON.stringify({ detail: "Invalid" }), { status: 400 }),
    uploadAvatar: async () => ({
      filePath: `${ACCOUNT_A.id}/avatar_400.jpg`,
      publicUrl: uploadedUrl,
      error: null,
    }),
    removeAvatar: async (filePath) => {
      removedPaths.push(filePath);
      return { error: { message: "RLS denied" } };
    },
    onError: (msg, err) => loggedErrors.push({ msg, err }),
  });

  assert.equal(result.success, false);
  assert.deepEqual(removedPaths, [`${ACCOUNT_A.id}/avatar_400.jpg`]);
  assert.equal(loggedErrors.length, 1);
  assert.match(loggedErrors[0].msg, /storage cleanup error/i);
});

test("executeProfileUpdate keeps avatar on network error if /api/auth/me shows server saved it", async () => {
  const removedPaths = [];
  const uploadedUrl = "https://cdn.example.test/avatars/a/avatar_saved.jpg";

  const result = await executeProfileUpdate({
    profile: ACCOUNT_A,
    data: {
      display_name: "A Saved",
      contact_phone: "0901111111",
      avatar_url: "data:image/jpeg;base64,AAAA",
    },
    expectedGeneration: 1,
    getGeneration: () => 1,
    getSession: async () => ({
      access_token: "token-a",
      user: { id: ACCOUNT_A.id },
    }),
    apiBaseUrl: "http://localhost:8000",
    fetchImpl: async (url, init) => {
      if (init?.method === "PATCH") {
        throw new TypeError("Network dropped after server commit");
      }
      assert.equal(url, "http://localhost:8000/api/auth/me");
      return new Response(
        JSON.stringify({ ...ACCOUNT_A, display_name: "A Saved", avatar_url: uploadedUrl }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    },
    uploadAvatar: async () => ({
      filePath: `${ACCOUNT_A.id}/avatar_saved.jpg`,
      publicUrl: uploadedUrl,
      error: null,
    }),
    removeAvatar: async (filePath) => {
      removedPaths.push(filePath);
      return { error: null };
    },
    onError: () => {},
  });

  assert.equal(result.success, false);
  assert.deepEqual(removedPaths, []);
  assert.equal(result.syncedProfile?.avatar_url, uploadedUrl);
});

test("executeProfileUpdate keeps avatar on network error even if GET reads old avatar before late PATCH commit", async () => {
  const storageObjects = new Set();
  const removedPaths = [];
  const timeline = [];
  const uploadedPath = `${ACCOUNT_A.id}/avatar_late_commit.jpg`;
  const uploadedUrl = "https://cdn.example.test/avatars/a/avatar_late_commit.jpg";
  let serverProfile = { ...ACCOUNT_A };
  let commitLatePatch = null;

  const result = await executeProfileUpdate({
    profile: ACCOUNT_A,
    data: {
      display_name: "A Late Commit",
      contact_phone: "0901111111",
      avatar_url: "data:image/jpeg;base64,AAAA",
    },
    expectedGeneration: 1,
    getGeneration: () => 1,
    getSession: async () => ({
      access_token: "token-a",
      user: { id: ACCOUNT_A.id },
    }),
    apiBaseUrl: "http://localhost:8000",
    fetchImpl: async (_url, init) => {
      if (init?.method === "PATCH") {
        timeline.push("patch_dropped_in_flight");
        commitLatePatch = () => {
          serverProfile = { ...serverProfile, display_name: "A Late Commit", avatar_url: uploadedUrl };
          timeline.push("patch_committed_late");
        };
        throw new TypeError("Network dropped while server still processing PATCH");
      }
      timeline.push("get_me_read_old_avatar");
      return new Response(JSON.stringify(serverProfile), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
    uploadAvatar: async () => {
      storageObjects.add(uploadedPath);
      return {
        filePath: uploadedPath,
        publicUrl: uploadedUrl,
        error: null,
      };
    },
    removeAvatar: async (filePath) => {
      removedPaths.push(filePath);
      storageObjects.delete(filePath);
      return { error: null };
    },
    onError: () => {},
  });

  // Simulate in-flight PATCH committing on the backend after client finished handling error
  assert.ok(commitLatePatch);
  commitLatePatch();

  assert.equal(result.success, false);
  assert.deepEqual(timeline, [
    "patch_dropped_in_flight",
    "get_me_read_old_avatar",
    "patch_committed_late",
  ]);
  assert.deepEqual(removedPaths, []);
  assert.equal(serverProfile.avatar_url, uploadedUrl);
  assert.equal(storageObjects.has(uploadedPath), true);
});

test("executeProfileUpdate keeps avatar on 503/504 even if GET reads old avatar before late PATCH commit", async () => {
  const storageObjects = new Set();
  const removedPaths = [];
  const uploadedPath = `${ACCOUNT_A.id}/avatar_504_late.jpg`;
  const uploadedUrl = "https://cdn.example.test/avatars/a/avatar_504_late.jpg";
  let serverProfile = { ...ACCOUNT_A };

  const result = await executeProfileUpdate({
    profile: ACCOUNT_A,
    data: {
      display_name: "A 504 Late",
      contact_phone: "0901111111",
      avatar_url: "data:image/jpeg;base64,AAAA",
    },
    expectedGeneration: 1,
    getGeneration: () => 1,
    getSession: async () => ({
      access_token: "token-a",
      user: { id: ACCOUNT_A.id },
    }),
    apiBaseUrl: "http://localhost:8000",
    fetchImpl: async (_url, init) => {
      if (init?.method === "PATCH") {
        return new Response("{}", { status: 504 });
      }
      // GET /api/auth/me still returns old avatar before late commit
      return new Response(JSON.stringify(serverProfile), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
    uploadAvatar: async () => {
      storageObjects.add(uploadedPath);
      return {
        filePath: uploadedPath,
        publicUrl: uploadedUrl,
        error: null,
      };
    },
    removeAvatar: async (filePath) => {
      removedPaths.push(filePath);
      storageObjects.delete(filePath);
      return { error: null };
    },
    onError: () => {},
  });

  // Late server commit persists uploadedUrl
  serverProfile = { ...serverProfile, avatar_url: uploadedUrl };

  assert.equal(result.success, false);
  assert.deepEqual(removedPaths, []);
  assert.equal(storageObjects.has(uploadedPath), true);
});

test("executeProfileUpdate skips avatar deletion on network error when /api/auth/me is also unreachable", async () => {
  const removedPaths = [];

  const result = await executeProfileUpdate({
    profile: ACCOUNT_A,
    data: {
      display_name: "A Offline",
      contact_phone: "0901111111",
      avatar_url: "data:image/jpeg;base64,AAAA",
    },
    expectedGeneration: 1,
    getGeneration: () => 1,
    getSession: async () => ({
      access_token: "token-a",
      user: { id: ACCOUNT_A.id },
    }),
    apiBaseUrl: "http://localhost:8000",
    fetchImpl: async () => {
      throw new TypeError("Completely offline");
    },
    uploadAvatar: async () => ({
      filePath: `${ACCOUNT_A.id}/avatar_offline.jpg`,
      publicUrl: "https://cdn.example.test/avatars/a/avatar_offline.jpg",
      error: null,
    }),
    removeAvatar: async (filePath) => {
      removedPaths.push(filePath);
      return { error: null };
    },
    onError: () => {},
  });

  assert.equal(result.success, false);
  assert.deepEqual(removedPaths, []);
});

test("executeProfileUpdate verifies /api/auth/me on 503 before cleanup and skips cleanup on 401", async () => {
  const removed503 = [];
  const uploadedUrl = "https://cdn.example.test/avatars/a/avatar_503.jpg";

  const res503 = await executeProfileUpdate({
    profile: ACCOUNT_A,
    data: {
      display_name: "A 503",
      contact_phone: "0901111111",
      avatar_url: "data:image/jpeg;base64,AAAA",
    },
    expectedGeneration: 1,
    getGeneration: () => 1,
    getSession: async () => ({
      access_token: "token-a",
      user: { id: ACCOUNT_A.id },
    }),
    apiBaseUrl: "http://localhost:8000",
    fetchImpl: async (_url, init) => {
      if (init?.method === "PATCH") {
        return new Response("{}", { status: 503 });
      }
      return new Response(
        JSON.stringify({ ...ACCOUNT_A, avatar_url: uploadedUrl }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    },
    uploadAvatar: async () => ({
      filePath: `${ACCOUNT_A.id}/avatar_503.jpg`,
      publicUrl: uploadedUrl,
      error: null,
    }),
    removeAvatar: async (filePath) => {
      removed503.push(filePath);
      return { error: null };
    },
  });

  assert.equal(res503.success, false);
  assert.deepEqual(removed503, []);
  assert.equal(res503.syncedProfile?.avatar_url, uploadedUrl);

  const removed401 = [];
  const res401 = await executeProfileUpdate({
    profile: ACCOUNT_A,
    data: {
      display_name: "A 401",
      contact_phone: "0901111111",
      avatar_url: "data:image/jpeg;base64,AAAA",
    },
    expectedGeneration: 1,
    getGeneration: () => 1,
    getSession: async () => ({
      access_token: "token-a",
      user: { id: ACCOUNT_A.id },
    }),
    apiBaseUrl: "http://localhost:8000",
    fetchImpl: async () => new Response("{}", { status: 401 }),
    uploadAvatar: async () => ({
      filePath: `${ACCOUNT_A.id}/avatar_401.jpg`,
      publicUrl: "https://cdn.example.test/avatars/a/avatar_401.jpg",
      error: null,
    }),
    removeAvatar: async (filePath) => {
      removed401.push(filePath);
      return { error: null };
    },
  });

  assert.equal(res401.success, false);
  assert.deepEqual(removed401, []);
});

test("executeRoleSwitch only triggers 403 refresh when generation still matches", async () => {
  let refreshCount = 0;
  let currentGeneration = 1;

  const res = await executeRoleSwitch({
    profile: ACCOUNT_A,
    newMode: "tutor",
    expectedGeneration: 1,
    getGeneration: () => currentGeneration,
    getSession: async () => ({
      access_token: "token-a",
      user: { id: ACCOUNT_A.id },
    }),
    apiBaseUrl: "http://localhost:8000",
    fetchImpl: async () => {
      currentGeneration = 2;
      return new Response("{}", { status: 403 });
    },
    onForbiddenRefresh: () => {
      refreshCount++;
    },
  });

  assert.equal(res.success, false);
  assert.equal(res.restricted, true);
  assert.equal(refreshCount, 0);
});


test("executeRoleSwitch falls back to Supabase RLS update only when backend is unreachable", async () => {
  const tutorProfile = { ...ACCOUNT_A, is_tutor: true, active_role: "learner" };
  let fallbackCalls = 0;

  const okResult = await executeRoleSwitch({
    profile: tutorProfile,
    newMode: "tutor",
    expectedGeneration: 1,
    getGeneration: () => 1,
    getSession: async () => ({
      access_token: "token-a",
      user: { id: tutorProfile.id },
    }),
    apiBaseUrl: "http://localhost:8000",
    fetchImpl: async () => {
      throw new TypeError("Failed to fetch");
    },
    fallbackUpdateRole: async (profileId, newMode) => {
      fallbackCalls += 1;
      return {
        profile: { ...tutorProfile, id: profileId, active_role: newMode },
        error: null,
      };
    },
    onError: () => {},
  });

  assert.equal(okResult.success, true);
  assert.equal(okResult.profile.active_role, "tutor");
  assert.equal(fallbackCalls, 1);

  // HTTP 403 from backend must NOT trigger fallback
  let forbiddenFallbackCalls = 0;
  let refreshed = 0;
  const forbiddenResult = await executeRoleSwitch({
    profile: tutorProfile,
    newMode: "tutor",
    expectedGeneration: 1,
    getGeneration: () => 1,
    getSession: async () => ({
      access_token: "token-a",
      user: { id: tutorProfile.id },
    }),
    apiBaseUrl: "http://localhost:8000",
    fetchImpl: async () => new Response("{}", { status: 403 }),
    fallbackUpdateRole: async () => {
      forbiddenFallbackCalls += 1;
      return { profile: tutorProfile, error: null };
    },
    onForbiddenRefresh: () => {
      refreshed += 1;
    },
    onError: () => {},
  });

  assert.equal(forbiddenResult.success, false);
  assert.equal(forbiddenResult.restricted, true);
  assert.equal(forbiddenFallbackCalls, 0);
  assert.equal(refreshed, 1);
});


test("executeRoleSwitch and executeProfileUpdate invoke fetch without binding receiver to params (no Illegal invocation)", async () => {
  const tutorProfile = { ...ACCOUNT_A, is_tutor: true, active_role: "learner" };

  function strictBrowserFetch(url, init) {
    if (this !== undefined && this !== globalThis) {
      throw new TypeError("Failed to execute 'fetch' on 'Window': Illegal invocation");
    }
    if (String(url).endsWith("/api/account/role")) {
      return Promise.resolve(
        new Response(JSON.stringify({ ...tutorProfile, active_role: "tutor" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    }
    return Promise.resolve(
      new Response(JSON.stringify({ ...tutorProfile, display_name: "Updated" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
  }

  const roleRes = await executeRoleSwitch({
    profile: tutorProfile,
    newMode: "tutor",
    expectedGeneration: 1,
    getGeneration: () => 1,
    getSession: async () => ({ access_token: "token-a", user: { id: tutorProfile.id } }),
    apiBaseUrl: "http://localhost:8000",
    fetchImpl: strictBrowserFetch,
  });
  assert.equal(roleRes.success, true);
  assert.equal(roleRes.profile.active_role, "tutor");

  const profileRes = await executeProfileUpdate({
    profile: tutorProfile,
    data: { display_name: "Updated", contact_phone: "0901111111" },
    expectedGeneration: 1,
    getGeneration: () => 1,
    getSession: async () => ({ access_token: "token-a", user: { id: tutorProfile.id } }),
    apiBaseUrl: "http://localhost:8000",
    fetchImpl: strictBrowserFetch,
    uploadAvatar: async () => ({ error: new Error("not used") }),
    removeAvatar: async () => ({ error: null }),
  });
  assert.equal(profileRes.success, true);
  assert.equal(profileRes.profile.display_name, "Updated");
});
