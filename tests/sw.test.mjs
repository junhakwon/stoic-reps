import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
// the service worker installs all or nothing, so every file it lists must exist, and every file the app loads must be
// on its list (or the app wouldn't open offline)
const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const FILES = JSON.parse(sw.match(/const FILES = (\[[\s\S]*?\]);/)[1]);
const root = new URL("../", import.meta.url);
test("every file the service worker keeps exists", () => {
  for (const f of FILES) if (f !== "./") assert.ok(existsSync(new URL(f, root)), f);
});
test("every script, style, module and font the app loads is kept for offline use", () => {
  const html = readFileSync(new URL("index.html", root), "utf8"), need = new Set();
  for (const m of html.matchAll(/(?:src|href)="([^"#:]+\.(?:js|css|woff2|webmanifest|png|svg))"/g)) need.add(m[1]);
  for (const dir of ["", "core/"]) for (const f of readdirSync(new URL(dir || ".", root))) if (f.endsWith(".js") && f !== "sw.js") {
    const src = readFileSync(new URL(dir + f, root), "utf8");
    for (const m of src.matchAll(/(?:import[^"']*|import\()\s*["'](\.{1,2}\/[^"']+)["']/g)) need.add(new URL(m[1], new URL(dir + f, root)).pathname.slice(root.pathname.length));
  }
  for (const n of need) if (!n.includes("mediapipe")) assert.ok(FILES.includes(n), n + " isn't in sw.js FILES");
});
