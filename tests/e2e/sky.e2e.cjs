// Browser test for the Sky (Living Core phase 4) and the flat "Your year" grid. Run: sh tests/e2e/run.sh
const { chromium, devices } = require("playwright");
const URL = process.env.APP_URL || "http://localhost:8765/index.html", SHOTS = process.env.SHOTS;
let fails = 0; const ok = (n, c, x = "") => { console.log(`${c ? "PASS" : "FAIL"}  ${n}${x ? "  " + x : ""}`); if (!c) fails++; };
const seed = () => {   // a year: strength 3-4 days a week (some weeks only 2), runs most weeks, a WOD now and then, a few records
  const day = 864e5, now = Date.now(), sets = [], runs = [], wods = [];
  for (let d = 360; d >= 0; d--) {
    const w = Math.floor(d / 7), dow = d % 7;
    if ((dow === 1 || dow === 3 || (dow === 5 && w % 3)) ) for (let i = 0; i < 3; i++) sets.push({ t: now - d * day - 5e6 + i * 6e4, ex: dow === 3 ? "squat" : "pullup", reps: 8 + Math.floor((360 - d) / 40), kg: 0, v: 0, gtg: false });
    if (dow === 4 && w % 4 !== 2) runs.push({ t: now - d * day - 9e6, dur: 1800, dist: 5000, sport: "run", hr: {}, trace: [], src: "hand" });
    if (dow === 6 && w % 5 === 0) wods.push({ t: now - d * day - 3e6, t0: now - d * day - 4e6, id: "starter", fmt: "rft", res: 600, vol: {}, load: { quads: 2, chest: 1.5 } });
  }
  localStorage.setItem("stoicreps.v1", JSON.stringify({ sets, runs, wods, settings: { ui: "full", uiV: 1, look: "gotham" } }));
};
(async () => {
  const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] });
  const p = await (await b.newContext({ ...devices["iPhone 13"] })).newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto(URL); await p.evaluate(seed); await p.reload(); await p.waitForTimeout(1800);
  await p.evaluate(() => { const s = document.getElementById("suit"); if (s) s.hidden = true; });

  const d = await p.evaluate(() => { const x = skyData(); return { stars: x.stars.length, lines: x.cons.lines.length, strong: x.cons.strongWeeks, records: x.records, weeks: x.cons.weeks }; });
  ok("a star for every workout of the year, constellations for the weeks", d.stars > 150 && d.lines > 100 && d.strong > 30 && d.records > 3, JSON.stringify(d));

  await p.click('[data-act="sky-open"]'); await p.waitForTimeout(600);
  if (SHOTS) await p.screenshot({ path: SHOTS + "/sky-0-lookingup.png" });
  await p.waitForTimeout(2600);
  ok("✦ Sky looks up into the sky", await p.evaluate(() => coreMod.inSky() && document.documentElement.classList.contains("skying")));
  ok("the header sums up the year", /workouts on \d+ days/.test(await p.innerText(".sky-ui .dv-title")));
  if (SHOTS) await p.screenshot({ path: SHOTS + "/sky-1-weeks.png" });

  await p.click('[data-sky-zoom="year"]'); await p.waitForTimeout(2200);
  if (SHOTS) await p.screenshot({ path: SHOTS + "/sky-2-year.png" });
  ok("Year zooms out to the whole galaxy", (await p.getAttribute('[data-sky-zoom="year"]', "class")).includes("on"));

  await p.click('[data-sky-zoom="weeks"]'); await p.waitForTimeout(1500);
  const tagged = await p.evaluate(() => { const t = [...document.querySelectorAll(".sky-tag")].find(e => e.style.visibility === "visible"); if (t) t.click(); return !!t; });
  await p.waitForTimeout(300);
  ok("tapping a star (or its label) shows that day's numbers", tagged && /Pull-ups|Squats|Run|WOD/.test(await p.innerText("#sky-card")), (await p.innerText("#sky-card")).replace(/\n+/g, " | ").slice(0, 80));
  if (SHOTS) await p.screenshot({ path: SHOTS + "/sky-3-star.png" });

  await p.click('[data-act="sky-exit"]'); await p.waitForTimeout(1300);
  ok("‹ Core comes back down to the figure", !(await p.evaluate(() => coreMod.inSky())) && !!(await p.$("#core-stage")) && !(await p.evaluate(() => document.documentElement.classList.contains("skying"))));

  // pull down on the Core with a finger (synthetic touches)
  const pulled = await p.evaluate(async () => {
    const st = document.getElementById("core-stage"), r = st.getBoundingClientRect(), x = r.left + r.width * .3, y = r.top + 60;
    const t = y2 => new Touch({ identifier: 1, target: st, clientX: x, clientY: y2 });
    st.dispatchEvent(new TouchEvent("touchstart", { touches: [t(y)], bubbles: true }));
    for (let k = 1; k <= 6; k++) st.dispatchEvent(new TouchEvent("touchmove", { touches: [t(y + k * 25)], bubbles: true }));
    const hint = getComputedStyle(st).getPropertyValue("--pull");
    st.dispatchEvent(new TouchEvent("touchend", { touches: [], changedTouches: [t(y + 150)], bubbles: true }));
    await new Promise(r => setTimeout(r, 400)); return { hint, sky: coreMod.inSky() };
  });
  ok("pulling down on the Core shows the hint and looks up", pulled.hint.trim() === "1.00" && pulled.sky, JSON.stringify(pulled));
  await p.waitForTimeout(1500); await p.click('[data-act="sky-exit"]'); await p.waitForTimeout(1300);

  // Reduce Motion: the year as a flat grid on Progress → Body
  const p2 = await (await b.newContext({ ...devices["iPhone 13"], reducedMotion: "reduce" })).newPage();
  await p2.goto(URL); await p2.evaluate(seed); await p2.reload(); await p2.waitForTimeout(500);
  await p2.click('[data-tab="progress"]'); await p2.click('[data-ptab="body"]'); await p2.waitForTimeout(200);
  const g = await p2.evaluate(() => ({ cells: document.querySelectorAll(".ygrid .yg").length, trained: document.querySelectorAll(".ygrid .yg.k-lift, .ygrid .yg.k-cardio, .ygrid .yg.k-wod, .ygrid .yg.k-mix").length, pr: document.querySelectorAll(".ygrid .yg.pr").length }));
  ok("Your year: a week per column, a day per row, coloured by what you did, records ringed", g.cells === 371 && g.trained > 150 && g.pr > 3, JSON.stringify(g));
  if (SHOTS) { const el = await p2.$(".ygrid"); await el.screenshot({ path: SHOTS + "/sky-4-yeargrid.png" }); }

  ok("no page errors", errs.length === 0, errs.join(" ; "));
  console.log(fails ? `${fails} FAILED` : "ALL PASSED");
  await b.close(); process.exit(fails ? 1 : 0);
})();
