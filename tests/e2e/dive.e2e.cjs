// Browser test for the dive (Living Core phase 2): tap a muscle, fly into its time tunnel, travel, open a ring, fly back.
// Run: sh tests/e2e/run.sh
const { chromium, devices } = require("playwright");
const URL = process.env.APP_URL || "http://localhost:8765/index.html", SHOTS = process.env.SHOTS;
let fails = 0; const ok = (n, c, x = "") => { console.log(`${c ? "PASS" : "FAIL"}  ${n}${x ? "  " + x : ""}`); if (!c) fails++; };
const seed = () => {
  const day = 864e5, now = Date.now(), sets = [];
  const add = (d, ex, reps, n, kg = 0) => { for (let i = 0; i < n; i++) sets.push({ t: now - d * day - 3600e3 + i * 60e3, ex, reps, kg, v: 0, gtg: false }); };
  for (let w = 20; w >= 0; w--) { add(w * 7 + 2, "pushup", 18 + (20 - w) % 6, 3); if (w % 3 === 0) add(w * 7 + 5, "pushup", 12, 3, 5 + (20 - w) / 3); }
  add(0, "pushup", 30, 3);   // a record today
  localStorage.setItem("stoicreps.v1", JSON.stringify({ sets, runs: [], settings: { ui: "full", uiV: 1, look: "gotham" } }));
};
(async () => {
  const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] });
  const p = await (await b.newContext({ ...devices["iPhone 13"] })).newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto(URL); await p.evaluate(seed); await p.reload(); await p.waitForTimeout(1800);
  await p.evaluate(() => { const s = document.getElementById("suit"); if (s) s.hidden = true; });

  const h = await p.evaluate(() => { const x = muscleHistory("chest"); return { n: x.sessions.length, pr: x.sessions.filter(s => s.pr).length, first: x.labels[0] }; });
  ok("chest history: one session per training day, newest first", h.n === 29 && /★/.test(h.first), JSON.stringify(h));

  await p.click(".core-lensbtn"); await p.waitForTimeout(400);
  await p.click('.lens-tag[data-core-pick="chest"]', { force: true });
  await p.waitForTimeout(400); if (SHOTS) await p.screenshot({ path: SHOTS + "/dive-0-flying.png" });
  await p.waitForTimeout(1600);
  ok("tapping a muscle flies into its tunnel", await p.evaluate(() => coreMod.diving() && document.documentElement.classList.contains("diving") && !document.getElementById("dive-ui").hidden));
  ok("the header names the muscle with its numbers", /Chest/.test(await p.innerText(".dv-title")) && /recovered/.test(await p.innerText(".dv-title")));
  ok("the nearest ring is today's record", /★/.test(await p.innerText("#dv-when")) && /record/.test(await p.innerText("#dv-when")), (await p.innerText("#dv-when")).replace(/\n/g, " "));
  if (SHOTS) await p.screenshot({ path: SHOTS + "/dive-1-tunnel.png" });

  const when0 = await p.innerText("#dv-when");
  await p.mouse.move(195, 600); await p.mouse.down(); await p.mouse.move(195, 250, { steps: 10 }); await p.mouse.up(); await p.waitForTimeout(900);
  const when1 = await p.innerText("#dv-when");
  ok("dragging up travels back in time", when1 !== when0, `${when0.replace(/\n/g, " ")} -> ${when1.replace(/\n/g, " ")}`);
  if (SHOTS) await p.screenshot({ path: SHOTS + "/dive-2-back.png" });
  await p.click('[data-act="dive-older"]'); await p.waitForTimeout(700);
  ok("Older moves to an older ring", (await p.innerText("#dv-when")) !== when1);
  await p.click('[data-act="dive-newer"]'); await p.waitForTimeout(700);

  const tag = (await p.$$('.ring-tag[data-dive-ring]'))[0]; await p.evaluate(() => { const t = [...document.querySelectorAll(".ring-tag")].find(e => e.style.visibility === "visible"); t.click(); }); await p.waitForTimeout(300);
  ok("tapping a ring shows that session's exact numbers", /Push-ups/.test(await p.innerText(".dv-card")) && /Load/.test(await p.innerText(".dv-card")), (await p.innerText(".dv-card")).replace(/\n+/g, " | ").slice(0, 90));
  if (SHOTS) await p.screenshot({ path: SHOTS + "/dive-3-ring.png" });

  await p.click('[data-act="dive-list"]'); await p.waitForTimeout(200);
  ok("List shows the same history as a list", (await p.$$(".hlist li")).length === h.n);
  await p.click("[data-close-modal]");

  await p.click('[data-act="dive-exit"]');
  await p.waitForFunction(() => !coreMod.diving() && document.getElementById("dive-ui").hidden, null, { timeout: 5000 }).catch(() => {});   // the flight back (slow on a software renderer)
  ok("‹ Core flies back to the figure", !(await p.evaluate(() => coreMod.diving())) && (await p.evaluate(() => document.getElementById("dive-ui").hidden)) && !!(await p.$("#core-stage")));

  const p2 = await (await b.newContext({ ...devices["iPhone 13"], reducedMotion: "reduce" })).newPage();
  await p2.goto(URL); await p2.evaluate(seed); await p2.reload(); await p2.waitForTimeout(500);
  await p2.click('[data-tab="progress"]'); await p2.waitForTimeout(200);
  const row = await p2.$('[data-muscle="chest"]'); if (row) { await row.click(); await p2.waitForTimeout(200); }
  ok("Reduce Motion: tapping a muscle opens its history as a list", (await p2.$$(".hlist li")).length === h.n);

  ok("no page errors", errs.length === 0, errs.join(" ; "));
  console.log(fails ? `${fails} FAILED` : "ALL PASSED");
  await b.close(); process.exit(fails ? 1 : 0);
})();
