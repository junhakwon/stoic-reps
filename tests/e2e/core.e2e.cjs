// Browser test for the Living Core on the Train screen. Needs Playwright with Chromium.
// Run: sh tests/e2e/run.sh   (serves the app on localhost:8765 and runs every *.e2e.cjs here)
const { chromium, devices } = require("playwright");
const URL = process.env.APP_URL || "http://localhost:8765/index.html";
let fails = 0; const ok = (n, c, x = "") => { console.log(`${c ? "PASS" : "FAIL"}  ${n}${x ? "  " + x : ""}`); if (!c) fails++; };
const seed = () => {
  const day = 864e5, now = Date.now(), sets = [], runs = [];
  const add = (d, ex, reps, n, kg = 0) => { for (let i = 0; i < n; i++) sets.push({ t: now - d * day - 3600e3 + i * 60e3, ex, reps, kg, v: 0, gtg: false }); };
  for (let w = 11; w >= 0; w--) { const o = w * 7; add(o + 1, "pullup", 10, 3); add(o + 2, "pushup", 20, 3); if (w < 6) add(o + 3, "squat", 12, 3); }
  add(0, "pushup", 22, 4);
  runs.push({ t: now - 2 * day, dur: 1800, dist: 5000, sport: "run", hr: {}, trace: [], src: "hand" });
  localStorage.setItem("stoicreps.v1", JSON.stringify({ sets, runs, settings: { ui: "full", look: "gotham" } }));
};
(async () => {
  const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] });
  const p = await (await b.newContext({ ...devices["iPhone 13"] })).newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto(URL); await p.evaluate(seed); await p.reload(); await p.waitForTimeout(2000);
  await p.evaluate(() => { const s = document.getElementById("suit"); if (s) s.hidden = true; });

  ok("the Core loads on Train (WebGL)", await p.evaluate(() => coreOn() && !!coreMod && document.getElementById("core-canvas").style.display !== "none"));
  ok("app recovery comes from the tested model", await p.evaluate(() => JSON.stringify(recovery()) === JSON.stringify(CoreModel.recovery(coreEvents(), Date.now()))));
  const c = await p.evaluate(() => { const d = coreData(); return { ready: d.ready, chest: d.m.chest.state, core: d.m.core.state, devChest: d.m.chest.dev.score, devCore: d.m.core.dev.score }; });
  ok("trained-today chest is hot, untrained core is dormant", c.chest === "hot" && c.core === "dormant", JSON.stringify(c));
  ok("12 weeks of chest work shows as development", c.devChest > .7 && c.devCore === 0);
  const lite = await p.evaluate(() => { const q = coreMod.quality(); coreMod.quality(3); const r = coreMod.drawnRegions(); coreMod.quality(q); return r; });
  ok("lightest quality still draws every body part (legs too)", lite.every(n => n > 100), JSON.stringify(lite));
  ok("the stage describes the Core for screen readers", /ready/.test(await p.getAttribute("#core-stage", "aria-label")));

  await p.click(".core-lensbtn"); await p.waitForTimeout(500);
  const tags = await p.$$eval(".lens-tag", t => t.map(x => x.getBoundingClientRect()).map(r => [r.top, r.bottom, r.left, r.right]));
  ok("data lens shows a tag for each of the 8 muscle groups", tags.length === 8);
  let overlap = 0; for (let i = 0; i < tags.length; i++) for (let j = i + 1; j < tags.length; j++) { const a = tags[i], q = tags[j]; if (a[0] < q[1] - 2 && q[0] < a[1] - 2 && a[2] < q[3] - 2 && q[2] < a[3] - 2) overlap++; }
  ok("lens tags don't overlap", overlap === 0, `${overlap} overlapping pairs`);
  await p.click('.lens-tag[data-core-pick="chest"]', { force: true }); await p.waitForTimeout(1800);
  ok("tapping a tag dives into that muscle", await p.evaluate(() => coreMod.diving()) && /Chest/.test(await p.innerText(".dv-title")));
  await p.click('[data-act="dive-exit"]'); await p.waitForTimeout(1500);
  await p.click(".core-lensbtn"); await p.waitForTimeout(200);

  const box = await p.$eval("#core-stage", e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  await p.mouse.move(box.x + box.w * .3, box.y + box.h * .6); await p.mouse.down(); await p.mouse.move(box.x + box.w * .75, box.y + box.h * .6, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(300);
  ok("dragging across the Core turns it, it doesn't change screens", (await p.evaluate(() => tab)) === "home");

  await p.click('[data-panel="cardio"]'); await p.waitForTimeout(200);
  ok("Today drawer: Cardio area still opens", (await p.getAttribute("#panel", "data-p")) === "cardio");
  await p.click('[data-panel="quick"]').catch(() => p.click('[data-panel="lifts"]')); await p.waitForTimeout(200);
  ok("Today drawer: Quick area still opens", ["quick", "lifts"].includes(await p.getAttribute("#panel", "data-p")));

  await p.click('[data-tab="more"]'); await p.click('[data-core-set="0"]'); await p.click('[data-tab="home"]'); await p.waitForTimeout(300);
  ok("Core can be switched off: flat Train screen comes back", !(await p.$("#core-stage")) && !!(await p.$(".card.ready")));
  await p.click('[data-tab="more"]'); await p.click('[data-core-set="1"]'); await p.click('[data-tab="home"]'); await p.waitForTimeout(500);
  ok("…and on again", !!(await p.$("#core-stage")));

  const p2 = await (await b.newContext({ ...devices["iPhone 13"], reducedMotion: "reduce" })).newPage();
  await p2.goto(URL); await p2.evaluate(seed); await p2.reload(); await p2.waitForTimeout(600);
  ok("Reduce Motion: the calm flat screen with the same readiness", !(await p2.evaluate(() => coreOn())) && !!(await p2.$(".card.ready")));

  ok("no page errors", errs.length === 0, errs.join(" ; "));
  console.log(fails ? `${fails} FAILED` : "ALL PASSED");
  await b.close(); process.exit(fails ? 1 : 0);
})();
