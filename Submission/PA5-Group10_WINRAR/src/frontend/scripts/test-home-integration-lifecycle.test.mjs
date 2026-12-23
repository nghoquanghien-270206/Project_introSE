import assert from "node:assert/strict";
import { fork } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { captureNextConfig, stopFixture } from "./home-integration-lifecycle.mjs";

const distDir = ".next/home-integration";
function workspace(t) {
  const directory = mkdtempSync(path.join(os.tmpdir(), "tuition-home-config-"));
  t.after(() => {
    assert.equal(path.dirname(path.resolve(directory)), path.resolve(os.tmpdir()));
    assert.ok(path.basename(directory).startsWith("tuition-home-config-"));
    rmSync(directory, { recursive: true, force: true });
  });
  const originals = new Map([
    ["next-env.d.ts", Buffer.from('/// <reference path="./.next/types/routes.d.ts" />\r\n// existing user note\r\n')],
    ["tsconfig.json", Buffer.from('{\r\n  "compilerOptions": {"strict": true, "customUserSetting": "retain"},\r\n  "include": ["next-env.d.ts", "**/*.tsx", ".next/types/**/*.ts"]\r\n}\r\n')],
  ]);
  for (const [file, bytes] of originals) writeFileSync(path.join(directory, file), bytes);
  writeFileSync(path.join(directory, "source.tsx"), "existing source edits");
  return { directory, originals };
}
function nextWrites(directory) {
  const file = path.join(directory, "next-env.d.ts");
  writeFileSync(file, readFileSync(file, "utf8").replace("./.next/types/", `./${distDir}/types/`).replaceAll("\r\n", "\n"));
  const config = JSON.parse(readFileSync(path.join(directory, "tsconfig.json"), "utf8"));
  config.include = [...config.include, `${distDir}/types/**/*.ts`].reverse();
  writeFileSync(path.join(directory, "tsconfig.json"), JSON.stringify(config, null, 2) + "\n");
}
function originalBytes(directory, originals) {
  for (const [file, bytes] of originals) assert.deepEqual(readFileSync(path.join(directory, file)), bytes);
  assert.equal(readFileSync(path.join(directory, "source.tsx"), "utf8"), "existing source edits");
}

test("restores original bytes including pre-existing config edits; controls only two files", (t) => {
  const { directory, originals } = workspace(t);
  const snapshot = captureNextConfig(directory, distDir);
  nextWrites(directory);
  snapshot.restore();
  originalBytes(directory, originals);
});

test("preserves unrelated config edits made during the invocation instead of overwriting them", (t) => {
  const { directory } = workspace(t);
  const snapshot = captureNextConfig(directory, distDir);
  nextWrites(directory);
  const file = path.join(directory, "tsconfig.json");
  const config = JSON.parse(readFileSync(file, "utf8"));
  config.compilerOptions.customUserSetting = "new user edit";
  writeFileSync(file, JSON.stringify(config));
  const edited = readFileSync(file);
  assert.throws(() => snapshot.restore(), /unrelated edits.*tsconfig.json/);
  assert.deepEqual(readFileSync(file), edited);
});

test("failed-test finally waits for fixture exit before restoring, including a late shutdown write", async (t) => {
  const { directory, originals } = workspace(t);
  const snapshot = captureNextConfig(directory, distDir);
  nextWrites(directory);
  const fixtureFile = path.join(directory, "fixture.mjs");
  writeFileSync(fixtureFile, `import { writeFileSync } from 'node:fs';
process.on('message', () => {
  setTimeout(() => { writeFileSync(${JSON.stringify(path.join(directory, "next-env.d.ts"))}, ${JSON.stringify(readFileSync(path.join(directory, "next-env.d.ts"), "utf8"))}); process.exit(0); }, 50);
});
process.send('ready');`);
  const child = fork(fixtureFile, { stdio: ["ignore", "ignore", "ignore", "ipc"], windowsHide: true });
  await once(child, "message");
  await assert.rejects(async () => {
    try { throw new Error("intentional browser assertion failure"); }
    finally { await stopFixture(child); snapshot.restore(); }
  }, /intentional browser assertion failure/);
  assert.equal(child.exitCode, 0);
  originalBytes(directory, originals);
});
