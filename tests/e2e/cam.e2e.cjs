// Browser test for camera counting, with a real exercise video as the camera (needs ffmpeg once to make it):
//   CAM_VIDEO=/path/squat.y4m sh tests/e2e/run.sh      (skipped without CAM_VIDEO)
// The video used in development: "Squat - exercise demonstration video" on Wikimedia Commons (two squats, filmed from behind),
// converted with: ffmpeg -i in.webm -vf scale=640:360,fps=30 -pix_fmt yuv420p squat.y4m
const { chromium, devices } = require("playwright");
const URL = process.env.APP_URL || "http://localhost:8765/index.html", SHOTS = process.env.SHOTS, VID = process.env.CAM_VIDEO;
if (!VID) { console.log("SKIP  no CAM_VIDEO\nALL PASSED"); process.exit(0); }
let fails = 0; const ok = (n, c, x = "") => { console.log(`${c ? "PASS" : "FAIL"}  ${n}${x ? "  " + x : ""}`); if (!c) fails++; };
const seed = () => {   // squats are due: they'll be the first order
  const day = 864e5, now = Date.now(), sets = [];
  for (let d = 24; d >= 4; d -= 4) for (let i = 0; i < 3; i++) sets.push({ t: now - d * day - 5e6 + i * 6e4, ex: "squat", reps: 10, kg: 0, v: 0, gtg: false });
  localStorage.setItem("stoicreps.v1", JSON.stringify({ sets, runs: [], wods: [], settings: { look: "gotham", rest: { bw: 2, wt: 2 }, voice: false, core: false } }));
};
(async () => {
  const b = await chromium.launch({ args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${VID}`] });
  const ctx = await b.newContext({ ...devices["iPhone 13"], permissions: ["camera"] }), p = await ctx.newPage();
  const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto(URL); await p.evaluate(seed); await p.reload(); await p.waitForTimeout(1200);
  await p.click(".flat-begin"); await p.waitForTimeout(300);
  ok("the first order is squats", await p.evaluate(() => ord.q[0].ex === "squat"));
  await p.click('[data-ord="cam"]');
  const t0 = Date.now(); let ready = false;
  while (Date.now() - t0 < 60000) { ready = await p.evaluate(() => !!(cam && cam.ready)); if (ready || await p.evaluate(() => !cam)) break; await p.waitForTimeout(500); }
  ok("the camera and the pose model start", ready, `${((Date.now() - t0) / 1000).toFixed(1)} s`);
  // the video loops two squats every 7 s: watch for about 15 s
  const seen = []; for (let k = 0; k < 30; k++) { await p.waitForTimeout(500); seen.push(await p.evaluate(() => cam && cam.c ? cam.c.n : -1)); if (k === 12 && SHOTS) await p.screenshot({ path: SHOTS + "/cam-0-counting.png" }); }
  const n = Math.max(...seen);
  ok("it counts the squats in the video (2 per 7 s loop)", n >= 3 && n <= 6, `counted ${n} in 15 s: ${seen.join(",")}`);
  ok("the order's number counts down", await p.evaluate(n => document.querySelector(".ord-n").textContent === String(ord.q[0].reps - cam.c.n) || !cam.c, n));
  await p.click(".ord-go"); await p.waitForTimeout(300);
  const last = await p.evaluate(() => S.sets[S.sets.length - 1]);
  ok("tapping logs what the camera counted, not the order", last.ex === "squat" && last.reps >= 3 && last.reps <= 7, JSON.stringify({ reps: last.reps }));
  ok("the camera's rep times are kept on the set (for the ghost)", Array.isArray(last.rt) && last.rt.length === last.reps && last.rt.every((x, i) => i === 0 || x >= last.rt[i - 1]), JSON.stringify(last.rt));
  ok("the camera stays on through the rest", await p.evaluate(() => !!cam && cam.paused));
  await p.click('[data-cam="off"]'); await p.waitForTimeout(300);
  ok("Off turns it off", await p.evaluate(() => !cam && !document.querySelector(".cam-video")));
  ok("no page errors", !errs.length, errs.join(" / "));
  await b.close(); console.log(fails ? `${fails} FAILED` : "ALL PASSED"); process.exit(fails ? 1 : 0);
})();
