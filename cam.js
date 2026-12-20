// ---------- Camera counts: prop the phone up, and it counts your reps ----------
// MediaPipe's pose model (vendor/mediapipe, run on the phone: no frame ever leaves it) finds your joints; core/reps.js turns
// them into reps, and only full-range reps count. The order's number counts down as you go, each rep is said aloud, and
// the set logs itself a few seconds after you stop. The camera stays on through rests, so a whole round needs no touch.
// Uses app.js and orders.js globals; loaded after them.
var cam = null;   // { stream, video, canvas, lm, ready, on, o, c (counter), last, status, raf }
const CAM_DONE_AFTER = 2500, CAM_STOPPED_AFTER = 12000;
const camAvailable = o => !!(o && (o.kind === "set" || o.kind === "groove") && Reps.SPEC[o.ex] && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

async function camStart(o) {
  if (!ord) return;
  ord.cam = true;
  if (!cam) {
    cam = { on: true, status: "Starting the camera…" };
    const v = document.createElement("video"); v.className = "cam-video"; v.playsInline = true; v.muted = true; v.setAttribute("playsinline", "");
    const cv = document.createElement("canvas"); cv.className = "cam-bones";
    document.body.append(v, cv); cam.video = v; cam.canvas = cv;
    document.documentElement.classList.add("camming");
    camBadge(); ordDraw();
    try {
      cam.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 640 }, height: { ideal: 480 } }, audio: false });
      v.srcObject = cam.stream; await v.play();
    } catch (e) { camFail("The camera isn't available. Tap when you're done instead."); return; }
    try {
      cam.status = "Loading the counter…"; camBadge();
      const vision = await import("./vendor/mediapipe/vision_bundle.mjs");
      const fs = await vision.FilesetResolver.forVisionTasks(new URL("vendor/mediapipe/wasm", location.href).href);
      const opts = d => ({ baseOptions: { modelAssetPath: new URL("vendor/mediapipe/pose_landmarker_lite.task", location.href).href, delegate: d }, runningMode: "VIDEO", numPoses: 1 });
      try { cam.lm = await vision.PoseLandmarker.createFromOptions(fs, opts("GPU")); } catch (e) { cam.lm = await vision.PoseLandmarker.createFromOptions(fs, opts("CPU")); }
    } catch (e) { camFail("The rep counter couldn't load. Tap when you're done instead."); return; }
    if (!cam) return;
    cam.ready = true; cam.readyAt = Date.now(); cam.raf = requestAnimationFrame(camLoop);
  }
  camArm(o);
}
function camFail(msg) { if (!cam) return; cam.status = msg; cam.failed = true; camBadge(); if (ord) ord.cam = false; setTimeout(() => { if (cam && cam.failed) camStop(); }, 4000); }
// a new order: a fresh counter for it
function camArm(o) {
  if (!cam || !o || !camAvailable(o)) { if (cam) { cam.o = null; cam.c = null; camBadge(); } return; }
  cam.o = o; cam.c = Reps.counter(o.ex); cam.last = 0; cam.first = 0; cam.paused = false; cam.status = "Step back until your whole body is in view";
  camBadge(); camShow();
}
function camPause() { if (cam) { cam.paused = true; cam.c = null; camBadge(); } }
function camStop() {
  if (!cam) return; const c = cam; cam = null; cancelAnimationFrame(c.raf);
  try { c.stream && c.stream.getTracks().forEach(t => t.stop()); } catch (e) {}
  try { c.lm && c.lm.close(); } catch (e) {}
  c.video && c.video.remove(); c.canvas && c.canvas.remove();
  document.documentElement.classList.remove("camming"); if (ord) ord.cam = false;
  const b = $("#cam-badge"); if (b) b.remove();
  if (ord) ordDraw();
}
let camT = 0;
function camLoop(now) {
  if (!cam) return; cam.raf = requestAnimationFrame(camLoop);
  if (!cam.ready || cam.video.readyState < 2 || now - camT < 33) return;   // about 30 a second is plenty
  camT = now;
  let res; try { res = cam.lm.detectForVideo(cam.video, now); } catch (e) { return; }
  const lm = res && res.landmarks && res.landmarks[0];
  camBones(lm);
  if (!cam.c || cam.paused || !ord || ord.phase !== "go") return;
  const r = cam.c.push(lm, Date.now());
  const st = !r.seen ? "Step back until your whole body is in view" : cam.c.n ? "" : "Counting. Go.";
  if (st !== cam.status) { cam.status = st; camBadge(); }
  if (r.ev === "rep") {
    if (!cam.first) cam.first = Date.now(); cam.last = Date.now();
    haptic(); sfx("tick"); beep(1, 990);
    const left = cam.o.reps - r.n; ordSay(left > 0 ? String(r.n) : left === 0 ? "Done." : String(r.n));
    camShow();
    if (typeof ghostTick === "function") ghostTick(r.n);
  } else if (r.ev === "norep") { ordSay(cam.c.spec.cue); cam.status = `No rep · ${cam.c.spec.cue.toLowerCase()}`; camBadge(); beep(1, 220); }
  // the set ends itself: a moment after the target, or after a long stop short of it
  const n = cam.c.n, quiet = Date.now() - (cam.last || Date.now());
  if (n && ((n >= cam.o.reps && quiet > CAM_DONE_AFTER) || quiet > CAM_STOPPED_AFTER)) camFinish();
}
function camFinish() {
  if (!cam || !cam.c || !ord || ord.phase !== "go") return;
  const n = cam.c.n, times = cam.c.times; cam.c = null;
  if (typeof ghostSave === "function") ghostSave(times);
  ordDone(n);
}
// the order's number counts down as you go
function camShow() {
  if (!cam || !cam.c) return;
  const el = document.querySelector(".ord-n"), left = cam.o.reps - cam.c.n;
  if (el) { el.textContent = left > 0 ? left : left === 0 ? "✓" : "+" + -left; el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }
  const k = document.querySelector(".ord-kick"); if (k) k.textContent = `${EX[cam.o.ex].name} · ${cam.c.n} done`;
}
function camBadge() {
  let b = $("#cam-badge");
  if (!cam) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement("div"); b.id = "cam-badge"; b.className = "cam-badge"; b.setAttribute("role", "status"); b.setAttribute("aria-live", "polite"); document.body.append(b); }
  b.innerHTML = `<span class="cam-dot${cam.ready && !cam.paused ? " live" : ""}"></span>${esc(cam.paused ? "Camera on · resting" : cam.status || "Counting")}<button data-cam="off" aria-label="Turn the camera off">Off</button>`;
}
// the skeleton, faint, so you can see it sees you
const BONES = [[11, 13], [13, 15], [12, 14], [14, 16], [11, 12], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
function camBones(lm) {
  const cv = cam.canvas, w = innerWidth, h = innerHeight, px = Math.min(2, devicePixelRatio || 1);
  if (cv.width !== w * px) { cv.width = w * px; cv.height = h * px; }
  const g = cv.getContext("2d"); g.setTransform(px, 0, 0, px, 0, 0); g.clearRect(0, 0, w, h);
  if (!lm) return;
  // the video fills the screen (cover) and is mirrored: map landmark x/y the same way
  const vw = cam.video.videoWidth || 640, vh = cam.video.videoHeight || 480, s = Math.max(w / vw, h / vh), ox = (w - vw * s) / 2, oy = (h - vh * s) / 2;
  const P = p => [w - (ox + p.x * vw * s), oy + p.y * vh * s];
  g.lineWidth = 3; g.lineCap = "round"; g.strokeStyle = "rgba(255,255,255,.55)";
  for (const [a, b] of BONES) { if ((lm[a].visibility || 0) < .5 || (lm[b].visibility || 0) < .5) continue; const [x1, y1] = P(lm[a]), [x2, y2] = P(lm[b]); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
}
document.addEventListener("click", e => { const b = e.target.closest && e.target.closest('[data-cam="off"]'); if (b) { e.preventDefault(); e.stopPropagation(); camStop(); } }, true);
