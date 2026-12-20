// Living Core: the 3D scene on the Train screen. An original, abstract figure made of light particles floats in deep
// space. Each muscle group glows by its training heat, grows denser with 12 weeks of development, breathes, and pulses
// with the streak's heartbeat. Drag to turn, pinch to zoom, tap a muscle, double-tap to reset.
// The app (app.js) loads this module only when WebGL works and Reduce Motion is off, and feeds it data with update().
import * as T from "../vendor/three-core.min.js";

const REG = ["shoulders", "chest", "lats", "arms", "forearms", "core", "quads", "calves"];   // 0-7; 8 = the rest of the body
const NEUTRAL = 8;

// ---------- the figure: body parts as ellipsoids (c, r) and tapered capsules (a, b, r1, r2), about 2 units tall ----------
const S2 = (f) => [f(1), f(-1)];   // a part on both sides of the body
const PARTS = [
  { e: [0, 1.79, 0], r: [.105, .13, .115], reg: NEUTRAL, w: .7 },                                       // head
  { a: [0, 1.57, 0], b: [0, 1.67, 0], r1: .055, r2: .05, reg: NEUTRAL, w: .7 },                       // neck
  { e: [0, 1.555, -.035], r: [.17, .05, .07], reg: NEUTRAL, w: .7, br: .6 },                          // traps
  ...S2(s => ({ e: [s * .235, 1.485, 0], r: [.085, .09, .09], reg: 0, br: .5 })),                     // shoulders
  ...S2(s => ({ e: [s * .097, 1.395, .07], r: [.105, .075, .055], reg: 1, br: 1 })),                  // chest
  ...S2(s => ({ e: [s * .155, 1.265, -.06], r: [.072, .135, .06], reg: 2, br: 1 })),                  // lats
  { e: [0, 1.37, -.085], r: [.15, .12, .045], reg: NEUTRAL, w: .7, br: .9 },                           // upper back
  { a: [0, 1.02, .03], b: [0, 1.27, .04], r1: .13, r2: .14, reg: 5, br: .8 },                         // core
  { e: [0, .935, 0], r: [.16, .09, .1], reg: NEUTRAL, w: .7 },                                         // pelvis
  ...S2(s => ({ a: [s * .262, 1.44, 0], b: [s * .318, 1.16, 0], r1: .056, r2: .045, reg: 3, br: .3 })),     // upper arms
  ...S2(s => ({ a: [s * .322, 1.135, 0], b: [s * .372, .9, .04], r1: .046, r2: .032, reg: 4 })),           // forearms
  ...S2(s => ({ e: [s * .386, .84, .05], r: [.03, .05, .022], reg: NEUTRAL, w: .8 })),                     // hands
  ...S2(s => ({ a: [s * .1, .9, .01], b: [s * .12, .5, .02], r1: .088, r2: .06, reg: 6 })),              // thighs
  ...S2(s => ({ a: [s * .12, .47, -.012], b: [s * .13, .1, -.02], r1: .056, r2: .035, reg: 7 })),         // calves
  ...S2(s => ({ e: [s * .13, .04, .05], r: [.04, .03, .09], reg: NEUTRAL, w: .7 })),                       // feet
];
const HEART = new T.Vector3(.06, 1.38, .07);
const CENTER_Y = 1.0;

function buildFigure(total) {
  // share the particles by each part's volume (muscles a bit denser than the rest)
  const vol = PARTS.map(p => p.e ? 4.19 * p.r[0] * p.r[1] * p.r[2] : 3.14 * ((p.r1 + p.r2) / 2) ** 2 * Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]));
  const wt = PARTS.map((p, i) => Math.pow(vol[i], .72) * (p.w || 1.25)), sum = wt.reduce((a, b) => a + b, 0);
  const pos = [], dir = [], reg = [], tier = [], seed = [], breath = [], dens = [], anchors = REG.map(() => []);
  // how crowded each part is (particles per volume, relative to the median): crowded parts get dimmer points so heat,
  // not part size, decides how bright a region looks
  const per = PARTS.map((p, i) => Math.round(total * wt[i] / sum) / vol[i]), med = [...per].sort((a, b) => a - b)[per.length >> 1];
  const v = new T.Vector3(), d = new T.Vector3(), ax = new T.Vector3(), q = new T.Vector3(), w2 = new T.Vector3();
  PARTS.forEach((p, i) => {
    const n = Math.round(total * wt[i] / sum);
    if (p.reg < NEUTRAL) anchors[p.reg].push(new T.Vector3(...(p.e || p.a.map((x, k) => (x + p.b[k]) / 2))).setY((p.e ? p.e[1] : (p.a[1] + p.b[1]) / 2) - CENTER_Y));
    for (let k = 0; k < n; k++) {
      const shell = Math.random() < .78, s = shell ? .84 + .16 * Math.random() : Math.cbrt(Math.random()) * .84;
      d.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1); if (d.lengthSq() < 1e-4) d.set(0, 1, 0); d.normalize();
      if (p.e) {
        v.set(p.e[0] + d.x * p.r[0] * s, p.e[1] + d.y * p.r[1] * s, p.e[2] + d.z * p.r[2] * s);
        q.set(d.x / p.r[0], d.y / p.r[1], d.z / p.r[2]).normalize();
      } else {
        const t = Math.random(), r = p.r1 + (p.r2 - p.r1) * t;
        ax.set(p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]).normalize();
        q.copy(d).addScaledVector(ax, -d.dot(ax)); if (q.lengthSq() < 1e-4) q.set(1, 0, 0); q.normalize();
        w2.set(p.a[0] + (p.b[0] - p.a[0]) * t, p.a[1] + (p.b[1] - p.a[1]) * t, p.a[2] + (p.b[2] - p.a[2]) * t);
        v.copy(w2).addScaledVector(q, r * s);
      }
      pos.push(v.x, v.y - CENTER_Y, v.z); dir.push(q.x, q.y, q.z); reg.push(p.reg);
      tier.push(Math.random()); seed.push(Math.random()); breath.push(p.br || 0); dens.push(Math.min(1.3, Math.max(.15, Math.pow(med / per[i], .9))));
    }
  });
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("aDir", new T.Float32BufferAttribute(dir, 3));
  g.setAttribute("aReg", new T.Float32BufferAttribute(reg, 1));
  g.setAttribute("aTier", new T.Float32BufferAttribute(tier, 1));
  g.setAttribute("aSeed", new T.Float32BufferAttribute(seed, 1));
  g.setAttribute("aBreath", new T.Float32BufferAttribute(breath, 1));
  g.setAttribute("aDens", new T.Float32BufferAttribute(dens, 1));
  return { geo: g, anchors, count: pos.length / 3 };
}

const FIG_VS = `
uniform float uTime, uBeat, uBeatStr, uPx, uSize, uSel, uSelAmt, uBreathAmt, uGlow;
uniform float uHeat[9], uAct[9], uDev[9];
uniform vec3 uHeart, uCalm, uEmber, uHot, uDormant;
attribute vec3 aDir; attribute float aReg, aTier, aSeed, aBreath, aDens;
varying vec3 vCol; varying float vA;
void main() {
  int r = int(aReg + .5);
  float heat = uHeat[r], act = uAct[r], dev = uDev[r];
  // development: half the points always show; the rest appear as the muscle develops
  float show = step(aTier, .5 + .5 * dev);
  vec3 p = position;
  float br = sin(uTime * 1.05) * .5 + .5;
  p += aDir * aBreath * br * .018 * uBreathAmt;                       // breathing: the torso swells and settles
  p += aDir * .006 * sin(uTime * (1. + aSeed) + aSeed * 40.);          // a faint living shimmer
  float d = distance(p, uHeart);
  float wave = exp(-pow((d - uBeat * .9) * 7., 2.)) * uBeatStr * (1. - uBeat);   // the pulse travels out from the heart
  p += aDir * wave * .012;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  float sel = r == int(uSel + .5) ? uSelAmt : 0.;
  float hot = smoothstep(.05, .85, heat);
  vec3 base = mix(uDormant, uCalm, act);
  // hot = embers (the look's ember colour); only the hottest points and a few sparks turn white
  float spark = step(.93, fract(aSeed * 91.7)) * hot;
  vec3 col = mix(base, mix(uEmber, uHot, smoothstep(.75, 1., heat) * .28 + spark * .75), hot);
  col += uHot * (wave * .7 + sel * .35);
  float tw = .7 + .3 * sin(uTime * 2.3 + aSeed * 60.);
  vA = show * (.3 + .38 * act + .5 * hot + .15 * dev + wave * .5 + sel * .3 + spark * .4) * tw;
  vCol = col;
  float sz = 1.15 + dev * .6 + hot * .7 + wave * 1.6 + sel * .7 + spark * 1.2;
  // the glow pass: the same points, larger and faint, added together into a soft luminous haze (crowded parts fainter)
  if (uGlow > .5) { sz *= 2.6; vA *= .016 * aDens * (.7 + .5 * hot); }
  gl_PointSize = show * uPx * uSize * sz / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const FIG_FS = `
varying vec3 vCol; varying float vA;
void main() {
  float d = length(gl_PointCoord - .5);
  float a = smoothstep(.5, .0, d); a *= a;
  gl_FragColor = vec4(vCol * a * vA, 1.);
}`;

const BG_VS = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, .9999, 1.); }`;
const BG_FS = `
uniform vec3 uBg, uBg2, uAura, uRing; uniform vec2 uCenter, uHeartPx, uRes; uniform float uAuraAmt, uBeat, uBeatStr, uTime;
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 px = vUv * uRes;
  vec3 c = mix(uBg, uBg2, smoothstep(1.1, -.1, vUv.y));
  float neb = n(vUv * 3. + uTime * .01) * .6 + n(vUv * 7. - uTime * .015) * .4;
  c += uBg2 * neb * .22;
  float ad = distance(px, uCenter) / uRes.y;
  c += uAura * uAuraAmt * .55 * exp(-ad * ad * 12.);                                   // the glow around the figure
  float hd = distance(px, uHeartPx) / uRes.y;
  float ring = exp(-pow((hd - uBeat * .32) * 38., 2.)) * (1. - uBeat) * uBeatStr; // the heartbeat ripple
  c += uRing * ring * .35;
  c *= 1. - .45 * smoothstep(.35, 1.2, length(vUv - .5) * 1.6);               // vignette
  gl_FragColor = vec4(c, 1.);
}`;

const DUST_VS = `
uniform float uTime, uPx; attribute float aSeed, aKind; uniform float uStreak;
varying float vA; varying float vK;
void main() {
  vec3 p = position;
  if (aKind > .5) {   // the orbit ring: one bright ember per streak day, the rest faint
    float ang = atan(p.z, p.x) + uTime * (.05 + aSeed * .02);
    float r = length(p.xz);
    p = vec3(cos(ang) * r, p.y + sin(uTime * .6 + aSeed * 9.) * .01, sin(ang) * r);
    vA = aSeed < uStreak ? .95 : .12;
  } else {
    p += vec3(sin(uTime * .05 + aSeed * 20.), cos(uTime * .04 + aSeed * 13.), 0.) * .15;
    vA = (.25 + .5 * fract(aSeed * 13.7)) * (.6 + .4 * sin(uTime * (.5 + aSeed) + aSeed * 50.));
  }
  vK = aKind;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_PointSize = uPx * (aKind > .5 ? (aSeed < uStreak ? 14. : 6.) : 6. + 10. * fract(aSeed * 7.3)) / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const DUST_FS = `
uniform vec3 uStar, uEmber; varying float vA; varying float vK;
void main() { float d = length(gl_PointCoord - .5); float a = smoothstep(.5, .0, d); a *= a;
  gl_FragColor = vec4(mix(uStar, uEmber, vK) * a * vA, 1.); }`;

function buildDust(n, ring) {
  const pos = [], seed = [], kind = [];
  for (let i = 0; i < n; i++) {   // space dust in a shell around the figure
    const u = Math.random() * 2 - 1, th = Math.random() * 6.283, r = 2.5 + Math.random() * 7, s = Math.sqrt(1 - u * u);
    pos.push(Math.cos(th) * s * r, u * r * .7, Math.sin(th) * s * r); seed.push(Math.random()); kind.push(0);
  }
  for (let i = 0; i < ring; i++) {   // the streak ring at the waist; seed i/ring so day k lights up particle k
    const th = (i / ring) * 6.283, r = .78 + (Math.random() - .5) * .05;
    pos.push(Math.cos(th) * r, -.02 + (Math.random() - .5) * .03, Math.sin(th) * r); seed.push(i / ring); kind.push(1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("aSeed", new T.Float32BufferAttribute(seed, 1));
  g.setAttribute("aKind", new T.Float32BufferAttribute(kind, 1));
  return g;
}

// ---------- the scene ----------
let glow, glowMat, R, scene, cam, fig, figMat, bgMat, dust, dustMat, group, anchors, figCount;
let stage = null, lensEl = null, running = false, visible = false, raf = 0, last = 0, t0 = performance.now();
let state = null, sel = -1, selAmt = 0, lensOn = false, labels = [], onPick = () => {}, onBeat = () => {};
const view = { rot: .35, vrot: 0, tilt: .06, dist: 5, distTo: 5, idleAt: 0, hold: false };
const Q = { level: 0, px: Math.min(2, devicePixelRatio || 1), ema: 16, slowFor: 0 };   // quality: 0 best .. 3 lightest
const RING = 120;

export function init(canvas, opts = {}) {
  onPick = opts.onPick || onPick; onBeat = opts.onBeat || onBeat;
  R = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
  R.setPixelRatio(Q.px);
  scene = new T.Scene();
  cam = new T.PerspectiveCamera(34, 1, .05, 60);
  group = new T.Group(); scene.add(group);
  const f = buildFigure(24000); anchors = f.anchors; figCount = f.count;
  const arr = n => new Array(9).fill(n);
  // max blending (each pixel keeps its brightest particle) so dense, hot regions keep their colour instead of adding up to white
  figMat = new T.ShaderMaterial({ vertexShader: FIG_VS, fragmentShader: FIG_FS, transparent: true, depthWrite: false, blending: 5 /* Custom */, blendEquation: 104 /* Max */,
    uniforms: { uTime: { value: 0 }, uBeat: { value: 0 }, uBeatStr: { value: .3 }, uPx: { value: Q.px }, uSize: { value: 15 }, uSel: { value: -1 }, uSelAmt: { value: 0 },
      uBreathAmt: { value: 1 }, uGlow: { value: 0 }, uHeat: { value: arr(0) }, uAct: { value: arr(.3) }, uDev: { value: arr(.5) }, uHeart: { value: HEART.clone().setY(HEART.y - CENTER_Y) },
      uCalm: { value: new T.Color() }, uEmber: { value: new T.Color() }, uHot: { value: new T.Color() }, uDormant: { value: new T.Color() } } });
  fig = new T.Points(f.geo, figMat); fig.frustumCulled = false; fig.renderOrder = 2; group.add(fig);
  // the haze: same particles and uniforms, additive
  glowMat = figMat.clone(); glowMat.uniforms = figMat.uniforms; glowMat.blending = T.AdditiveBlending; glowMat.uniforms = Object.assign({}, figMat.uniforms, { uGlow: { value: 1 } });
  glow = new T.Points(f.geo, glowMat); glow.frustumCulled = false; glow.renderOrder = 1; group.add(glow);
  dustMat = new T.ShaderMaterial({ vertexShader: DUST_VS, fragmentShader: DUST_FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPx: { value: Q.px }, uStreak: { value: 0 }, uStar: { value: new T.Color() }, uEmber: { value: new T.Color() } } });
  dust = new T.Points(buildDust(1600, RING), dustMat); dust.frustumCulled = false; group.add(dust);
  bgMat = new T.ShaderMaterial({ vertexShader: BG_VS, fragmentShader: BG_FS, depthWrite: false, depthTest: false,
    uniforms: { uBg: { value: new T.Color() }, uBg2: { value: new T.Color() }, uAura: { value: new T.Color() }, uRing: { value: new T.Color() }, uCenter: { value: new T.Vector2() },
      uHeartPx: { value: new T.Vector2() }, uRes: { value: new T.Vector2(1, 1) }, uAuraAmt: { value: .5 }, uBeat: { value: 0 }, uBeatStr: { value: .3 }, uTime: { value: 0 } } });
  const bg = new T.Mesh(new T.PlaneGeometry(2, 2), bgMat); bg.frustumCulled = false; bg.renderOrder = -1; scene.add(bg);
  bindGestures();
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); else if (visible) start(); });
  addEventListener("resize", size);
  size();
}

// state from the app: { heat: {m: 0-1}, act: {m}, dev: {m}, heart: {bpm, strength}, pal, ready, streak, reduce }
export function update(s) {
  state = s; const u = figMat.uniforms;
  REG.forEach((m, i) => { u.uHeat.value[i] = s.heat[m]; u.uAct.value[i] = s.act[m]; u.uDev.value[i] = s.dev[m]; });
  u.uHeat.value[NEUTRAL] = 0; u.uAct.value[NEUTRAL] = .45; u.uDev.value[NEUTRAL] = .6;
  const P = s.pal, col = (c, a) => c.setRGB(a[0], a[1], a[2]);
  col(u.uCalm.value, P.calm); col(u.uEmber.value, P.ember); col(u.uHot.value, P.hot); col(u.uDormant.value, P.dormant);
  col(bgMat.uniforms.uBg.value, P.bg); col(bgMat.uniforms.uBg2.value, P.bg2); col(dustMat.uniforms.uStar.value, P.star); col(dustMat.uniforms.uEmber.value, P.ember);
  const fat = REG.reduce((t, m) => t + s.heat[m], 0) / REG.length;
  bgMat.uniforms.uAura.value.setRGB(...P.calm.map((x, i) => x + (P.ember[i] - x) * Math.min(1, fat * 2)));
  bgMat.uniforms.uAuraAmt.value = .18 + .32 * (s.ready / 100);
  bgMat.uniforms.uRing.value.setRGB(...P.ember);
  dustMat.uniforms.uStreak.value = Math.min(RING, s.streak) / RING;
}

export function setStage(el, lens) { stage = el; lensEl = lens; if (lensOn) drawLens(); }
export function setLens(on, items) { lensOn = on; labels = items || labels; if (lensEl) lensEl.innerHTML = ""; if (on) drawLens(); }
export function select(m) { sel = REG.indexOf(m); }
export function show() { visible = true; R.domElement.style.display = ""; size(); start(); }
export function hide() { visible = false; R.domElement.style.display = "none"; stop(); }
export function reset() { view.rot = .35; view.vrot = 0; view.tilt = .06; view.distTo = 5; sel = -1; }
export function quality() { return Q.level; }

function start() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
function stop() { running = false; cancelAnimationFrame(raf); }
function size() {
  if (!R) return; const w = innerWidth, h = innerHeight;
  R.setSize(w, h, false); R.domElement.style.width = w + "px"; R.domElement.style.height = h + "px";
  cam.aspect = w / h; cam.updateProjectionMatrix(); bgMat.uniforms.uRes.value.set(w, h);
}

// ---------- every frame ----------
const tmp = new T.Vector3();
function frame(now) {
  if (!running) return;
  raf = requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  governor(dt * 1000);
  const rect = stage && stage.isConnected ? stage.getBoundingClientRect() : null;
  if (!rect || rect.bottom < 0) return;   // the Core is scrolled away: draw nothing (saves battery)
  const t = (now - t0) / 1000, u = figMat.uniforms;
  // turning: inertia, then a slow drift after a few seconds alone
  if (!view.hold) { view.rot += view.vrot * dt; view.vrot *= Math.pow(.06, dt); if (now - view.idleAt > 4000 && !lensOn && sel < 0) view.rot += .07 * dt; }   // the idle drift stops while you read the lens or a muscle
  view.dist += (view.distTo - view.dist) * Math.min(1, dt * 6);
  group.rotation.set(view.tilt, view.rot, 0);
  group.position.y = Math.sin(t * .5) * .025;   // it floats
  // the camera frames the figure in the middle of the Core area as it scrolls
  const cy = rect.top + rect.height * .5, h = innerHeight;
  cam.position.set(0, 0, view.dist); cam.lookAt(0, 0, 0);
  cam.setViewOffset(innerWidth, h, 0, h / 2 - cy, innerWidth, h); cam.updateProjectionMatrix();
  // heartbeat
  const hb = state ? state.heart : { bpm: 50, strength: .3 }, beatT = (t * hb.bpm / 60) % 1, prevBeat = u.uBeat.value;
  u.uBeat.value = beatT; u.uBeatStr.value = hb.strength * (state && state.reduce ? .3 : 1); bgMat.uniforms.uBeat.value = beatT; bgMat.uniforms.uBeatStr.value = u.uBeatStr.value;
  if (beatT < prevBeat) onBeat(hb, view.hold);
  u.uTime.value = t; dustMat.uniforms.uTime.value = t; bgMat.uniforms.uTime.value = t;
  selAmt += ((sel >= 0 ? 1 : 0) - selAmt) * Math.min(1, dt * 5); u.uSel.value = sel; u.uSelAmt.value = selAmt;
  // the aura and the heartbeat ripple sit on the figure and the heart on screen
  bgMat.uniforms.uCenter.value.set(innerWidth / 2, h - cy);
  group.updateMatrixWorld(); tmp.copy(u.uHeart.value).applyMatrix4(group.matrixWorld).project(cam);
  bgMat.uniforms.uHeartPx.value.set((tmp.x * .5 + .5) * innerWidth, (tmp.y * .5 + .5) * h);
  R.render(scene, cam);
  if (lensOn) drawLens();
}

// ---------- quality: if frames run slow for a while, draw fewer pixels, then fewer particles ----------
function governor(ms) {
  Q.ema += (ms - Q.ema) * .05;
  if (Q.ema > 22 && Q.level < 3) { Q.slowFor += ms; if (Q.slowFor > 1500) { Q.level++; Q.slowFor = 0; applyQ(); } } else Q.slowFor = 0;
}
function applyQ() {
  Q.px = [Math.min(2, devicePixelRatio || 1), 1.5, 1.2, 1][Q.level];
  R.setPixelRatio(Q.px); size(); figMat.uniforms.uPx.value = Q.px; dustMat.uniforms.uPx.value = Q.px;
  fig.geometry.setDrawRange(0, Math.round(figCount * [1, 1, .75, .55][Q.level]));
  glow.visible = Q.level < 3;   // the lightest setting drops the haze
}

// ---------- the data lens: exact numbers pinned to each muscle ----------
function project(v) { tmp.copy(v).applyMatrix4(group.matrixWorld).project(cam); return { x: (tmp.x * .5 + .5) * innerWidth, y: (-tmp.y * .5 + .5) * innerHeight, z: tmp.z }; }
function drawLens() {
  if (!lensEl || !stage) return;
  const sr = stage.getBoundingClientRect();
  if (!lensEl.childElementCount) lensEl.innerHTML = labels.map(l => `<button class="lens-tag" data-core-pick="${l.m}" aria-label="${l.aria}"><b>${l.name}</b><span>${l.text}</span></button>`).join("");
  const tags = lensEl.children, H = 40, top = 96, bottom = sr.height - 8;
  // each tag goes beside its muscle (the side nearer the camera), out to that side of the screen; then tags on the same
  // side are spaced so none overlap
  const pos = labels.map((l, i) => {
    const a = anchors[REG.indexOf(l.m)]; let best = null;
    for (const v of a) { const p = project(v); if (!best || p.z < best.z) best = p; }
    return { i, right: best.x > innerWidth / 2, x: best.x, y: best.y - sr.top };
  });
  for (const side of [false, true]) {
    const g = pos.filter(p => p.right === side).sort((a, b) => a.y - b.y);
    let y = top; for (const p of g) { p.y = Math.max(p.y, y); y = p.y + H; }
    let over = g.length ? g[g.length - 1].y - (bottom - H / 2) : 0;   // pushed past the bottom: shift the column up
    if (over > 0) for (const p of g) p.y = Math.max(top, p.y - over);
  }
  for (const p of pos) {
    const el = tags[p.i]; if (!el) continue;
    const x = p.right ? Math.min(innerWidth - 8, Math.max(p.x + 22, innerWidth * .62)) : Math.max(8, Math.min(p.x - 22, innerWidth * .38));
    el.style.transform = `translate(${x}px, ${p.y}px) translate(${p.right ? "0" : "-100%"}, -50%)`;
  }
}

// ---------- gestures: drag to turn (with inertia), pinch to zoom, tap a muscle, double-tap to reset ----------
const P = new Map(); let pinch0 = 0, dist0 = 0, downAt = 0, moved = 0, lastTap = 0, lastX = 0, lastT = 0;
function bindGestures() {
  const inStage = e => stage && stage.contains(e.target) && !e.target.closest("button, a, input");
  addEventListener("pointerdown", e => {
    if (!visible || !inStage(e)) return;
    P.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (P.size === 1) { downAt = performance.now(); moved = 0; lastX = e.clientX; lastT = downAt; view.hold = true; view.vrot = 0; }
    if (P.size === 2) { const [a, b] = [...P.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); dist0 = view.distTo; }
  });
  addEventListener("pointermove", e => {
    const p = P.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x; moved += Math.abs(dx) + Math.abs(e.clientY - p.y); p.x = e.clientX; p.y = e.clientY;
    if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) view.distTo = Math.max(2.1, Math.min(6.5, dist0 * pinch0 / d)); return; }
    view.rot += dx * .011;
    const now = performance.now(); if (now > lastT) { view.vrot = (e.clientX - lastX) * .011 / ((now - lastT) / 1000); lastX = e.clientX; lastT = now; }
    view.idleAt = now;
  });
  const up = e => {
    if (!P.has(e.pointerId)) return; P.delete(e.pointerId);
    if (P.size) return;
    view.hold = false; view.idleAt = performance.now();
    if (performance.now() - lastT > 80) view.vrot = 0;   // let go after stopping: no spin
    if (moved < 10 && performance.now() - downAt < 350 && e.type === "pointerup") {
      const now = performance.now();
      if (now - lastTap < 320) { reset(); onPick(null); lastTap = 0; return; }
      lastTap = now; tap(e.clientX, e.clientY);
    }
  };
  addEventListener("pointerup", up); addEventListener("pointercancel", up);
}
function tap(x, y) {
  let best = null;
  anchors.forEach((a, i) => a.forEach(v => { const p = project(v), d = Math.hypot(p.x - x, p.y - y) + p.z * 6; if (!best || d < best.d) best = { d, i }; }));
  const pick = best && best.d < 70 ? REG[best.i] : null;
  sel = pick ? REG.indexOf(pick) : -1;
  onPick(pick);
}
