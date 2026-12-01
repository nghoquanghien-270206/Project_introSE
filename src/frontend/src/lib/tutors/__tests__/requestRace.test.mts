import assert from "node:assert/strict";
import test from "node:test";
import { createLatestRequestController, isAbortError } from "../requestRace.ts";

test("out-of-order responses keep the latest filter result and ignore stale response", async () => {
  const controller = createLatestRequestController();
  let items: string[] = [];
  let loading = false;
  let error = "";

  async function runLoad(
    fetcher: (signal: AbortSignal) => Promise<string[]>
  ): Promise<void> {
    const { requestId, signal } = controller.begin();
    loading = true;
    error = "";
    try {
      const result = await fetcher(signal);
      if (!controller.isCurrent(requestId)) return;
      items = result;
    } catch (err) {
      if (isAbortError(err) || !controller.isCurrent(requestId)) return;
      error = err instanceof Error ? err.message : "unknown";
    } finally {
      if (controller.isCurrent(requestId)) {
        loading = false;
      }
    }
  }

  let resolveFirst!: (val: string[]) => void;
  let signal1Aborted = false;
  const firstPromise = runLoad(
    (signal) =>
      new Promise<string[]>((resolve) => {
        signal.addEventListener("abort", () => {
          signal1Aborted = true;
        });
        resolveFirst = resolve;
      })
  );

  const secondPromise = runLoad(async () => ["Tutor B"]);
  await secondPromise;

  assert.equal(signal1Aborted, true);
  assert.deepEqual(items, ["Tutor B"]);
  assert.equal(loading, false);
  assert.equal(error, "");

  // Simulate stale Request 1 resolving later despite abort signal
  resolveFirst(["Tutor A (stale)"]);
  await firstPromise;

  assert.deepEqual(items, ["Tutor B"]);
  assert.equal(loading, false);
  assert.equal(error, "");
});

test("late failure from superseded request does not overwrite newer success or loading state", async () => {
  const controller = createLatestRequestController();
  let items: string[] = [];
  let error = "";

  let rejectFirst!: (reason?: unknown) => void;
  const firstPromise = (async () => {
    const { requestId } = controller.begin();
    try {
      await new Promise<void>((_, reject) => {
        rejectFirst = reject;
      });
    } catch (err) {
      if (isAbortError(err) || !controller.isCurrent(requestId)) return;
      error = err instanceof Error ? err.message : "failed";
    }
  })();

  const secondPromise = (async () => {
    const { requestId } = controller.begin();
    const res = ["Tutor New"];
    if (controller.isCurrent(requestId)) {
      items = res;
    }
  })();

  await secondPromise;
  rejectFirst(new Error("Network error on stale request"));
  await firstPromise;

  assert.deepEqual(items, ["Tutor New"]);
  assert.equal(error, "");
});

test("abort() invalidates the current request and aborts its signal", () => {
  const controller = createLatestRequestController();
  const { requestId, signal } = controller.begin();
  assert.equal(controller.isCurrent(requestId), true);
  assert.equal(signal.aborted, false);

  controller.abort();
  assert.equal(signal.aborted, true);
  assert.equal(controller.isCurrent(requestId), false);
});
