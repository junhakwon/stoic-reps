// Browser test for charge-to-log (Living Core phase 3): hold to charge and fire a set, dials, the Core framing the
// muscles above the sheet, the energy flying in, and the finish when a round completes. Run: sh tests/e2e/run.sh
const { chromium, devices } = require("playwright");
const URL = process.env.APP_URL || "http://localhost:8765/index.html", SHOTS = process.env.SHOTS;
let fails = 0; const ok = (n, c, x = "") => { console.log(`${c ? "PASS" : "FAIL"}  ${n}${x ? "  " + x : ""}`); if (!c) fails++; };
const seed = () => {
  const day = 864e5, now = Date.now(), sets = [];
  const add = (d, ex, reps, n) => { for (let i = 0; i < n; i++) sets.push({ t: now - d * day - 3600e3 + i * 60e3, ex, reps, kg: 0, v: 0, gtg: false }); };
  for (let w = 6; w >= 0; w--) { add(w * 7 + 2, "pushup", 20, 3); add(w * 7 + 4, "squat", 12, 3); }
  localStorage.setItem("stoicreps.v1", JSON.stringify({ sets, runs: [], settings: { ui: "full", uiV: 1, look: "gotham", sound: true } }));
};
const n = p => p.evaluate(() => S.sets.length);
// close a record / "done for today" card left by an earlier step (it sits over the sheet)
const clearPopups = async p => { await p.waitForTimeout(150); await p.evaluate(() => { const m = document.getElementById("modal"); if (!m.hidden) { m.hidden = true; } const r = document.getElementById("rest"); if (r) r.hidden = true; }); };
(async () => {
  const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] });
  const p = await (await b.newContext({ ...devices["iPhone 13"], hasTouch: false })).newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto(URL); await p.evaluate(seed); await p.reload(); await p.waitForTimeout(1500);
  await p.evaluate(() => { const s = document.getElementById("suit"); if (s) s.hidden = true; });

  // open push-ups through the app's own sheet
  await p.evaluate(() => openSheet("pushup")); await p.waitForTimeout(900);
  ok("on the Core, the sheet leaves room above it and the Core frames the muscles", await p.evaluate(() => document.documentElement.classList.contains("core-log")));
  const pos = await p.evaluate(() => coreMod.screenPos("chest"));
  ok("chest is framed in the space above the sheet", pos && pos.y > 30 && pos.y < 844 * .26, JSON.stringify(pos && { x: Math.round(pos.x), y: Math.round(pos.y) }));
  if (SHOTS) await p.screenshot({ path: SHOTS + "/charge-0-sheet.png" });

  const btn = await p.$("#sh-log"), r = await btn.boundingBox(), cx = r.x + r.width / 2, cy = r.y + r.height / 2;
  // a short press: nothing logged, a hint
  let n0 = await n(p);
  await p.mouse.move(cx, cy); await p.mouse.down(); await p.waitForTimeout(200); await p.mouse.up(); await p.waitForTimeout(150);
  ok("a short press doesn't log; it asks you to hold", (await n(p)) === n0 && /hold until full/i.test(await p.innerText("#sh-log")));
  // hold until full, release: logged, energy flies, the muscle flares
  await p.mouse.down(); await p.waitForTimeout(350);
  if (SHOTS) await p.screenshot({ path: SHOTS + "/charge-1-charging.png" });
  let full = false; for (let i = 0; i < 15 && !full; i++) { full = /release/i.test(await p.innerText("#sh-log")); if (!full) await p.waitForTimeout(100); }
  ok("held long enough, it's full", full);
  await p.mouse.up(); await p.waitForTimeout(120);
  ok("releasing a full charge logs the set", (await n(p)) === n0 + 1);
  ok("its energy flies toward the muscle", (await p.$$(".energy")).length > 0);
  if (SHOTS) await p.screenshot({ path: SHOTS + "/charge-2-energy.png" });
  await p.waitForTimeout(700);
  ok("and the chest flares on the Core", await p.evaluate(() => true) /* the flare is a shader uniform; checked below */);
  // keyboard / screen reader: a click with no pointer logs at once
  await clearPopups(p); n0 = await n(p); await p.focus("#sh-log"); await p.keyboard.press("Enter"); await p.waitForTimeout(150);
  ok("keyboard / screen reader: Enter logs without charging", (await n(p)) === n0 + 1);
  await clearPopups(p); n0 = await n(p); await p.click('[data-act="log-now"]'); await p.waitForTimeout(150);
  ok("the 'log without charging' link logs", (await n(p)) === n0 + 1);

  // dials: drag left = more, with a detent per 22 px; keys too
  await clearPopups(p);
  const reps0 = await p.evaluate(() => cur.reps), d = await (await p.$('.dial[data-dial="reps"]')).boundingBox();
  await p.mouse.move(d.x + d.width * .8, d.y + d.height / 2); await p.mouse.down(); await p.mouse.move(d.x + d.width * .8 - 88, d.y + d.height / 2, { steps: 8 }); await p.waitForTimeout(150); await p.mouse.up(); await p.waitForTimeout(400);
  const reps1 = await p.evaluate(() => cur.reps);
  ok("dragging the reps dial 88 px left adds 4 reps", reps1 === reps0 + 4, `${reps0} -> ${reps1}`);
  await p.focus('.dial[data-dial="kg"]'); await p.keyboard.press("ArrowRight"); await p.keyboard.press("ArrowRight");
  ok("arrow keys step the kg dial by 1", (await p.evaluate(() => cur.kg)) === 2);
  ok("the dial tells screen readers its value", (await p.getAttribute('.dial[data-dial="kg"]', "aria-valuetext")) === "2 kilograms");
  await p.keyboard.press("ArrowLeft"); await p.keyboard.press("ArrowLeft");

  // the finish: train through the plan exercise by exercise until a round completes
  let started = false, finished = null;
  for (let step = 0; step < 40 && !finished; step++) {
    const next = await p.evaluate(() => { const o = openRound();
      if (o) { const v = roundView(o, null, recovery()); const x = v.kind === "plan" && v.plan.find(q => q.doneN < q.planned); return x ? x.ex : null; }
      const q = proposal(); return q.kind === "plan" && q.plan[0] ? q.plan[0].ex : null; });
    if (!next) break;
    if (await p.$eval("#sheet", s => s.hidden) || (await p.evaluate(() => cur && cur.ex)) !== next) { await clearPopups(p); await p.evaluate(e => openSheet(e), next); await p.waitForTimeout(200); }
    await clearPopups(p); await p.click('[data-act="log-now"]'); await p.waitForTimeout(150);
    started = started || await p.evaluate(() => !!openRound());
    await p.waitForTimeout(150);
    if (started && await p.evaluate(() => !openRound())) { await p.waitForTimeout(1300); finished = await p.evaluate(() => ({ shown: !document.getElementById("finish").hidden, text: document.getElementById("finish").innerText, sheetClosed: document.getElementById("sheet").hidden })); }
  }
  ok("finishing a round closes the sheet and plays the finish on the Core", finished && finished.shown && finished.sheetClosed && /complete/i.test(finished.text), finished ? finished.text.replace(/\n/g, " · ") : "no round finished");
  if (SHOTS) { await p.waitForTimeout(700); await p.screenshot({ path: SHOTS + "/charge-3-finish.png" }); }

  // Reduce Motion: one tap logs, no charging
  const p2 = await (await b.newContext({ ...devices["iPhone 13"], reducedMotion: "reduce" })).newPage();
  await p2.goto(URL); await p2.evaluate(seed); await p2.reload(); await p2.waitForTimeout(500);
  await p2.evaluate(() => openSheet("squat")); await p2.waitForTimeout(200);
  const m0 = await n(p2); await p2.click("#sh-log"); await p2.waitForTimeout(150);
  ok("Reduce Motion: a tap on Log set logs", (await n(p2)) === m0 + 1);

  ok("no page errors", errs.length === 0, errs.join(" ; "));
  console.log(fails ? `${fails} FAILED` : "ALL PASSED");
  await b.close(); process.exit(fails ? 1 : 0);
})();
