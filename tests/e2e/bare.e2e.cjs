// Browser test for "Just the Core" (no interface: the figure and Begin; everything else one tap away). Run: sh tests/e2e/run.sh
const { chromium, devices } = require("playwright");
const URL = process.env.APP_URL || "http://localhost:8765/index.html", SHOTS = process.env.SHOTS;
let fails = 0; const ok = (n, c, x = "") => { console.log(`${c ? "PASS" : "FAIL"}  ${n}${x ? "  " + x : ""}`); if (!c) fails++; };
const seed = () => {
  const day = 864e5, now = Date.now(), sets = [];
  for (let d = 20; d >= 2; d -= 2) for (const ex of ["pullup", "pushup"]) for (let i = 0; i < 3; i++) sets.push({ t: now - d * day - 5e6 + i * 6e4, ex, reps: 10, kg: 0, v: 0, gtg: false });
  localStorage.setItem("stoicreps.v1", JSON.stringify({ sets, runs: [], wods: [], settings: { look: "gotham" } }));
};
const shown = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.bottom > 0 && r.top < innerHeight; }, sel);
(async () => {
  const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] });
  const p = await (await b.newContext({ ...devices["iPhone 13"] })).newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto(URL); await p.evaluate(seed); await p.reload(); await p.waitForTimeout(2000);
  await p.evaluate(() => { const s = document.getElementById("suit"); if (s) s.hidden = true; });
  if (SHOTS) await p.screenshot({ path: SHOTS + "/bare-0.png" });
  ok("by default Train is just the Core", await p.evaluate(() => document.documentElement.classList.contains("bare")));
  const vis = {}; for (const s of [".core-begin", ".bare-more", ".tabs", ".core-hud", ".core-lensbtn", ".core-drawer", ".core-hdr"]) vis[s] = await shown(p, s);
  ok("only the figure, Begin, a way to everything else, and the three words", vis[".core-begin"] && vis[".bare-more"] && vis[".tabs"] && !vis[".core-hud"] && !vis[".core-lensbtn"] && !vis[".core-drawer"] && !vis[".core-hdr"], JSON.stringify(vis));
  ok("the figure fills the screen", await p.evaluate(() => { const r = document.getElementById("core-stage").getBoundingClientRect(); return r.top <= 0 && r.height >= innerHeight - 1; }));
  // gestures still work: pull down for the sky
  await p.click(".bare-more"); await p.waitForTimeout(400);
  if (SHOTS) await p.screenshot({ path: SHOTS + "/bare-1-everything.png" });
  ok("Everything else brings back the full screen", !(await p.evaluate(() => document.documentElement.classList.contains("bare"))) && await shown(p, ".core-lensbtn"));
  ok("everything is in the Void look by default", await p.evaluate(() => document.documentElement.dataset.look === "void"));
  ok("every old feature is reachable there (lens, sky, week, panels, tabs)", await p.evaluate(() => ["core-lens", "sky-open", "replay"].every(a => document.querySelector(`[data-act="${a}"]`)) && document.querySelectorAll(".dock [data-panel]").length >= 3 && document.querySelectorAll(".tabs button, .tabs a").length >= 3));
  await p.evaluate(() => document.querySelector(".bare-less").scrollIntoView({ block: "center" })); await p.click(".bare-less"); await p.waitForTimeout(300);
  ok("Just the Core goes back", await p.evaluate(() => document.documentElement.classList.contains("bare")));
  await p.click(".core-begin"); await p.waitForTimeout(300);
  ok("Begin gives the first order", await p.evaluate(() => !document.getElementById("orders").hidden && /^\d+$/.test(document.querySelector(".ord-n").textContent)));
  await p.click('[data-ord="stop"]'); await p.waitForTimeout(300);
  ok("and × comes back to just the Core", await p.evaluate(() => document.documentElement.classList.contains("bare")));
  // Progress and More are one tap away, in the same design
  await p.click('.tabs [data-tab="progress"]'); await p.waitForTimeout(400);
  ok("Progress opens on big numbers", await p.evaluate(() => tab === "progress" && document.querySelectorAll(".ph-cell").length >= 3 && parseFloat(getComputedStyle(document.querySelector(".ph-hero b")).fontSize) >= 120));
  if (SHOTS) await p.screenshot({ path: SHOTS + "/bare-2-progress.png" });
  await p.click('.tabs [data-tab="more"]'); await p.waitForTimeout(400);
  ok("More is there too", await p.evaluate(() => tab === "more"));
  await p.click('.tabs [data-tab="home"]'); await p.waitForTimeout(400);
  // the setting
  await p.evaluate(() => { S.settings.ui = "full"; save(); render(); });
  ok("More → Look → Everything keeps the full screen", await p.evaluate(() => !document.documentElement.classList.contains("bare")));
  await p.evaluate(() => { tab = "more"; render(); });
  ok("the setting is in More", await p.evaluate(() => !!document.querySelector('[data-ui-set="bare"]')));
  // the Core alone is home: an old "Everything" setting switches once, and tapping Train again comes back to it
  await p.evaluate(() => localStorage.setItem("stoicreps.v1", JSON.stringify({ sets: [], runs: [], settings: { ui: "full", look: "void", lookV: 1 } })));
  await p.reload(); await p.waitForTimeout(800);
  ok("home is just the Core (an old Everything setting moves over once)", await p.evaluate(() => document.documentElement.classList.contains("bare") && S.settings.ui === "bare" && S.settings.uiV === 1));
  await p.evaluate(() => document.querySelector(".bare-more").click()); await p.waitForTimeout(300);
  await p.evaluate(() => document.querySelector('[data-tab="home"]').click()); await p.waitForTimeout(300);
  ok("tapping Train again goes back to just the Core", await p.evaluate(() => document.documentElement.classList.contains("bare")));

  ok("no page errors", !errs.length, errs.join(" / "));
  await b.close(); console.log(fails ? `${fails} FAILED` : "ALL PASSED"); process.exit(fails ? 1 : 0);
})();
