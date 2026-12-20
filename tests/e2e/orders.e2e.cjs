// Browser test for Orders (the app decides, you obey). Run: sh tests/e2e/run.sh
const { chromium, devices } = require("playwright");
const URL = process.env.APP_URL || "http://localhost:8765/index.html", SHOTS = process.env.SHOTS;
let fails = 0; const ok = (n, c, x = "") => { console.log(`${c ? "PASS" : "FAIL"}  ${n}${x ? "  " + x : ""}`); if (!c) fails++; };
const seed = () => {   // a few weeks of pull-ups, push-ups and squats, nothing in the last 3 days; short rests for the test
  const day = 864e5, now = Date.now(), sets = [];
  for (let d = 24; d >= 3; d -= 3) for (const ex of ["pullup", "pushup", "squat"]) for (let i = 0; i < 3; i++) sets.push({ t: now - d * day - 5e6 + i * 6e4, ex, reps: ex === "pullup" ? 9 : 15, kg: 0, v: 0, gtg: false });
  localStorage.setItem("stoicreps.v1", JSON.stringify({ sets, runs: [], wods: [], settings: { look: "gotham", rest: { bw: 2, wt: 2 }, voice: false } }));
};
(async () => {
  const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] });
  const p = await (await b.newContext({ ...devices["iPhone 13"] })).newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto(URL); await p.evaluate(seed); await p.reload(); await p.waitForTimeout(1800);
  await p.evaluate(() => { const s = document.getElementById("suit"); if (s) s.hidden = true; });
  if (SHOTS) await p.screenshot({ path: SHOTS + "/orders-0-core.png" });
  ok("the Core has one big Begin, saying what's first", /Begin/i.test(await p.innerText(".core-begin")), (await p.innerText(".core-begin")).replace(/\n/g, " | "));

  await p.click(".core-begin"); await p.waitForTimeout(400);
  ok("Begin takes over the screen with one order", await p.evaluate(() => !document.getElementById("orders").hidden && document.documentElement.classList.contains("ordering")));
  const first = await p.evaluate(() => ({ n: document.querySelector(".ord-n").textContent, unit: document.querySelector(".ord-unit").textContent, q: ord.q.length }));
  ok("the order is a number and an exercise, from the plan", /^\d+$/.test(first.n) && first.q >= 6, JSON.stringify(first));
  if (SHOTS) await p.screenshot({ path: SHOTS + "/orders-1-go.png" });
  const n0 = await p.evaluate(() => S.sets.length);
  await p.click(".ord-go"); await p.waitForTimeout(300);
  ok("tapping anywhere logs the ordered set", await p.evaluate(n => S.sets.length === n + 1 && S.sets[S.sets.length - 1].reps === +ord.q[0].reps, n0));
  ok("then it rests, with the next order shown", await p.evaluate(() => ord.phase === "rest" && /Next/.test(document.querySelector(".ord-next").textContent)));
  if (SHOTS) await p.screenshot({ path: SHOTS + "/orders-2-rest.png" });
  await p.click('[data-ord="fix"][data-d="-1"]'); await p.click('[data-ord="fix"][data-d="-1"]');
  ok("− fixes the set just logged (did fewer than ordered)", await p.evaluate(() => S.sets[S.sets.length - 1].reps === ord.q[0].reps - 2));
  await p.waitForTimeout(2600);
  ok("when the rest runs out, the next order comes by itself", await p.evaluate(() => ord.phase === "go" && ord.i === 1));
  // obey to the end of the round (skip rests)
  for (let k = 0; k < 20; k++) {
    const ph = await p.evaluate(() => ord && ord.phase); if (ph === "round" || ph === "end" || !ph) break;
    if (ph === "go") { const kind = await p.evaluate(() => ord.q[ord.i].kind); if (kind === "run" || kind === "walk") { await p.click('[data-ord="skip"]'); continue; } await p.click(".ord-go"); }
    else await p.click('[data-ord="skip-rest"]');
    await p.waitForTimeout(120);
  }
  ok("obeying every order finishes the round", await p.evaluate(() => ord.phase === "round" && /Round done/i.test(document.querySelector("#orders").innerText)));
  ok("and the workout card agrees: the round is done", await p.evaluate(() => rounds().length === 1 && !openRound()));
  if (SHOTS) await p.screenshot({ path: SHOTS + "/orders-3-round.png" });
  await p.click('[data-ord="another"]').catch(() => {}); await p.waitForTimeout(300);
  const nxt = await p.evaluate(() => ord && { phase: ord.phase, ex: ord.q.map(x => x.ex || x.kind) });
  ok("Another round decides the next one", nxt && (nxt.phase === "go" || nxt.phase === "end"), JSON.stringify(nxt));
  if (nxt && nxt.phase === "go") { await p.click('[data-ord="skip"]'); await p.waitForTimeout(100); }
  await p.click('[data-ord="stop"]'); await p.waitForTimeout(400);
  ok("× goes back, the sets kept", await p.evaluate(() => document.getElementById("orders").hidden && !document.documentElement.classList.contains("ordering") && S.sets.length > 27));
  ok("no record cards or toasts popped up over the orders", await p.evaluate(() => document.getElementById("modal").hidden));
  // flat home has it too
  await p.evaluate(() => { S.settings.core = false; save(); render(); });
  ok("without the Core, Begin is the first button on Train", await p.evaluate(() => !!document.querySelector(".flat-begin")));
  ok("no page errors", !errs.length, errs.join(" / "));
  await b.close(); console.log(fails ? `${fails} FAILED` : "ALL PASSED"); process.exit(fails ? 1 : 0);
})();
