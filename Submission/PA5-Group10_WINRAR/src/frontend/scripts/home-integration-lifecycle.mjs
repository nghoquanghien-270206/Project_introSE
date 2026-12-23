/** Scope config restoration to this invocation; never reset files from Git. */
import { execFile } from "node:child_process";
import { once } from "node:events";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { isDeepStrictEqual, promisify } from "node:util";

export function captureNextConfig(frontend, distDir) {
  const files = ["next-env.d.ts", "tsconfig.json"].map((name) => {
    const file = path.join(frontend, name);
    return { name, file, original: readFileSync(file) };
  });
  return {
    restore() {
      const conflicts = [];
      for (const { name, file, original } of files) {
        let current;
        try { current = readFileSync(file); } catch { conflicts.push(name); continue; }
        if (current.equals(original)) continue;
        let controlled = false;
        if (name === "next-env.d.ts") {
          const expected = original.toString().replace(/^\/\/\/ <reference path="[^"\r\n]*\/types\/routes\.d\.ts" \/>$/m,
            `/// <reference path="./${distDir}/types/routes.d.ts" />`);
          controlled = current.toString().replaceAll("\r\n", "\n") === expected.replaceAll("\r\n", "\n");
        } else {
          try {
            const before = JSON.parse(original.toString());
            const after = JSON.parse(current.toString());
            const generatedInclude = `${distDir}/types/**/*.ts`;
            // Next reorders/formats includes and adds its own generated type path.
            // All other settings and include entries must still match the snapshot.
            for (const config of [before, after]) {
              if (Array.isArray(config.include)) config.include = config.include.filter((entry) => entry !== generatedInclude).sort();
            }
            controlled = isDeepStrictEqual(before, after);
          } catch { controlled = false; }
        }
        if (!controlled) { conflicts.push(name); continue; }
        writeFileSync(file, original);
      }
      if (conflicts.length) throw new Error(`Preserved unrelated edits; cannot restore ${conflicts.join(", ")}`);
    },
  };
}

export async function stopFixture(fixture) {
  if (!fixture || fixture.exitCode !== null || fixture.signalCode !== null) return;
  // Register before sending IPC or killing, so a fast exit cannot be missed.
  const exited = once(fixture, "exit");
  let timer;
  try {
    if (fixture.connected) fixture.send("stop-fixture");
    const graceful = await Promise.race([
      exited.then(() => true),
      new Promise((resolve) => { timer = setTimeout(() => resolve(false), 10000); }),
    ]);
    if (!graceful) {
      // Kill only this invocation's process tree, then still await actual exit.
      if (process.platform === "win32") await promisify(execFile)("taskkill", ["/T", "/F", "/PID", String(fixture.pid)], { windowsHide: true });
      else fixture.kill("SIGKILL");
      await exited;
    }
  } finally { clearTimeout(timer); }
}
