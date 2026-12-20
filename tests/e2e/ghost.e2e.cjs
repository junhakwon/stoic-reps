// Browser test for the ghost (every set races your last session). Run: sh tests/e2e/run.sh
const { chromium, devices } = require("playwright");
const URL = process.env.APP_URL || "http://localhost:8765/index.html", SHOTS = process.env.SHOTS;
let fails = 0; const ok = (n, c, x = "") => { console.log(`${c ? "PASS" : "FAIL"}  ${n}${x ? "  " + x : ""}`); if (!c) fails++; };
const seed = () => {   // pull-ups only; last session 3 days ago: 9, 9, 8, the first one timed by the camera (a rep every 2 s)
  const day = 864e5, now = Date.now(), sets = [];
  for (let d = 15; d >= 3; d -= 3) for (let i = 0; i < 3; i++) {
    const s = { t: now - d * day - 5e6 + i * 6e4, ex: "pullup", reps: d === 3 ? [9, 9, 8][i] : 9, kg: 0, v: 0, gtg: false };
    if (d === 3 && i === 0) s.rt = Array.from({ length: 9 }, (_, k) => 1500 + k * 2000);
    sets.push(s);
  }
  localStorage.setItem("stoicreps.v1", JSON.stringify({ sets, runs: [], wods: [], settings: { look: "gotham", rest: { bw: 30, wt: 30 }, voice: false, core: false } }));
};
(async () => {
  const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"] });
  const p = await (await b.newContext({ ...devices["iPhone 13"] })).newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto(URL); await p.evaluate(seed); await p.reload(); await p.waitForTimeout(1200);
  await p.click(".flat-begin"); await p.waitForTimeout(300);
  const o = await p.evaluate(() => ({ ex: ord.q[0].ex, reps: ord.q[0].reps }));
  ok("the first order is pull-ups", o.ex === "pullup", JSON.stringify(o));
  ok("your ghost is there: last session's first set", /Ghost · 9/i.test(await p.innerText(".gh")) && /racing/.test(await p.innerText(".gh")), (await p.innerText(".gh")).replace(/\n/g, " | "));
  await p.waitForTimeout(6200);
  const pr = await p.evaluate(() => +getComputedStyle(document.querySelector(".gh-them")).getPropertyValue("--p"));
  ok("it races at the pace you went then (3 reps in 6 s)", Math.abs(pr - 3 / Math.max(9, o.reps)) < .02, pr.toFixed(3));
  if (SHOTS) await p.screenshot({ path: SHOTS + "/ghost-0-race.png" });
  await p.click(".ord-go"); await p.waitForTimeout(300);
  const v = await p.innerText(".gh-verdict").catch(() => "");
  const want = o.reps > 9 ? `You beat your ghost by ${o.reps - 9}` : o.reps === 9 ? "Dead even" : "Your ghost wins";
  ok("after the set, the verdict", v.startsWith(want), v);
  for (let k = 0; k < o.reps - 7; k++) await p.click('[data-ord="fix"][data-d="-1"]');
  ok("fixing the set changes the verdict", /ghost wins by 2/.test(await p.innerText(".gh-verdict")), await p.innerText(".gh-verdict"));
  if (SHOTS) await p.screenshot({ path: SHOTS + "/ghost-1-verdict.png" });
  await p.click('[data-ord="skip-rest"]'); await p.waitForTimeout(300);
  ok("set 2 races set 2 (untimed: the ghost waits at its number)", /Ghost · 9/i.test(await p.innerText(".gh")) && !/racing/.test(await p.innerText(".gh")));
  ok("no page errors", !errs.length, errs.join(" / "));
  await b.close(); console.log(fails ? `${fails} FAILED` : "ALL PASSED"); process.exit(fails ? 1 : 0);
})();
