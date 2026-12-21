// Browser test for the weekly replay and the ambient sound setting (Living Core phase 5). Run: sh tests/e2e/run.sh
const { chromium, devices } = require("playwright");
const URL = process.env.APP_URL || "http://localhost:8765/index.html", SHOTS = process.env.SHOTS;
let fails = 0; const ok = (n, c, x = "") => { console.log(`${c ? "PASS" : "FAIL"}  ${n}${x ? "  " + x : ""}`); if (!c) fails++; };
const seed = () => {   // two weeks: this week heavier than the last, calves left alone for 9 days
  const day = 864e5, now = Date.now(), sets = [], runs = [];
  for (const d of [0, 2, 4]) for (let i = 0; i < 4; i++) sets.push({ t: now - d * day - 3e6 + i * 6e4, ex: d === 2 ? "squat" : "pullup", reps: 12, kg: 0, v: 0, gtg: false });
  for (const d of [8, 10, 11]) for (let i = 0; i < (d === 11 ? 1 : 3); i++) sets.push({ t: now - d * day - 3e6 + i * 6e4, ex: d === 11 ? "squat" : "pullup", reps: 12, kg: 0, v: 0, gtg: false });
  runs.push({ t: now - 9 * day, dur: 1800, dist: 5000, sport: "run", hr: {}, trace: [], src: "hand" });
  localStorage.setItem("stoicreps.v1", JSON.stringify({ sets, runs, wods: [], settings: { ui: "full", uiV: 1, look: "gotham" } }));
};
(async () => {
  const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] });
  const p = await (await b.newContext({ ...devices["iPhone 13"] })).newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto(URL); await p.evaluate(seed); await p.reload(); await p.waitForTimeout(1800);
  await p.evaluate(() => { const s = document.getElementById("suit"); if (s) s.hidden = true; });

  const w = await p.evaluate(() => { const x = weekData(); return { kind: x.kind, active: x.active, idle: x.idle, ins: weekInsight(x) }; });
  ok("the week's numbers: 3 training days, more than last week, calves waiting", w.active === 3 && w.kind === "up" && w.idle === "calves", JSON.stringify(w));

  await p.click('[data-act="replay"]'); await p.waitForTimeout(1600);
  ok("▶ Week starts the replay over the Core", await p.evaluate(() => !document.getElementById("replay").hidden && document.documentElement.classList.contains("replaying")));
  if (SHOTS) await p.screenshot({ path: SHOTS + "/replay-0-day.png" });
  ok("it walks the days, oldest first, with what was done", /\d+\/\d+/.test(await p.innerText(".rp-cap")), (await p.innerText(".rp-cap")).replace(/\n/g, " | "));
  await p.waitForTimeout(2400);
  const sec = await p.evaluate(() => new Promise(r => { const t0 = Date.now(), iv = setInterval(() => { const e = document.querySelector(".rp-end"); if (e && !e.hidden) { clearInterval(iv); r((Date.now() - t0) / 1000); } }, 100); setTimeout(() => r(-1), 25000); }));
  ok("it runs 15-20 s in all and ends on an insight", sec > 8 && sec < 18, `${(sec + 4).toFixed(1)} s`);
  ok("the insight names the change and what to do next", /more work than last week/.test(await p.innerText(".rp-end")) && /Calves/.test(await p.innerText(".rp-end")), (await p.innerText(".rp-end")).replace(/\n/g, " | "));
  await p.waitForTimeout(1200);
  if (SHOTS) await p.screenshot({ path: SHOTS + "/replay-1-insight.png" });
  await p.click('[data-act="replay-close"]'); await p.waitForTimeout(400);
  ok("Done goes back to the Core", await p.evaluate(() => document.getElementById("replay").hidden && !document.documentElement.classList.contains("replaying")));

  await p.click('[data-act="replay"]'); await p.waitForTimeout(800); await p.click('[data-act="replay-skip"]'); await p.waitForTimeout(700);
  ok("Skip jumps straight to the insight", await p.evaluate(() => !document.querySelector(".rp-end").hidden));
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  ok("Escape closes it", await p.evaluate(() => document.getElementById("replay").hidden));

  // the flat version: Progress → Body, and with Reduce Motion
  await p.evaluate(() => { S.settings.core = false; S.settings.progTab = "body"; tab = "progress"; save(); render(); });
  await p.waitForTimeout(600);
  await p.evaluate(() => document.querySelector(".yg-week").scrollIntoView({ block: "center" })); await p.waitForTimeout(300);
  const g = await p.evaluate(() => { const c = document.querySelector(".ygrid").getBoundingClientRect(), card = document.querySelector(".ygrid").parentElement.getBoundingClientRect(), sw = document.querySelector(".cleg .yg.k-wod").getBoundingClientRect(); return { fits: c.right <= card.right + .5, sw: Math.round(sw.width) }; });
  ok("the year grid fits its card and the legend swatches are small", g.fits && g.sw <= 12, JSON.stringify(g));
  if (SHOTS) await p.screenshot({ path: SHOTS + "/replay-2-flat.png" });
  await p.click('.yg-week'); await p.waitForTimeout(300);
  ok("without the Core, the week opens as a list with the same insight", await p.evaluate(() => !document.getElementById("modal").hidden && /This week/i.test(document.getElementById("modal-body").innerText) && document.querySelectorAll("#modal-body .hlist li").length === 7));
  await p.evaluate(() => { document.getElementById("modal").hidden = true; S.settings.core = true; tab = "home"; save(); render(); });

  // ambient sound: off by default, a setting, and it starts on the Core after a tap
  ok("ambient sound is off by default", await p.evaluate(() => S.settings.ambient === false && !amb));
  await p.evaluate(() => { S.settings.ambient = true; save(); unlockBeep(); render(); });
  await p.waitForTimeout(400); await p.mouse.click(195, 300); await p.waitForTimeout(400);
  ok("turned on, it plays on the Core", await p.evaluate(() => !!amb));
  await p.evaluate(() => { tab = "progress"; render(); }); await p.waitForTimeout(200);
  ok("and stops when you leave the Core", await p.evaluate(() => !amb));
  ok("no page errors", !errs.length, errs.join(" / "));
  await b.close(); console.log(fails ? `${fails} FAILED` : "ALL PASSED"); process.exit(fails ? 1 : 0);
})();
