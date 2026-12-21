// Living Core: the 3D scene on the Train screen. An original, abstract figure made of light particles floats in deep
// space. Each muscle group glows by its training heat, grows denser with 12 weeks of development, breathes, and pulses
// with the streak's heartbeat. Drag to turn, pinch to zoom, tap a muscle, double-tap to reset.
// The app (app.js) loads this module only when WebGL works and Reduce Motion is off, and feeds it data with update().
import * as T from "../vendor/three-core.min.js";
import { buildTunnel } from "./dive.js";
import { buildSky } from "./sky.js";
import { BONE, BONES, HAND_A, MOVES, matrices, poseAt, propAt, duration, apply as boneApply } from "./moves.js";

const REG = ["shoulders", "chest", "lats", "arms", "forearms", "core", "quads", "calves"];   // 0-7; 8 = the rest of the body
const NEUTRAL = 8;

// ---------- the figure: body parts as ellipsoids (c, r) and tapered capsules (a, b, r1, r2), about 2 units tall ----------
const S2 = (f) => [f(1), f(-1)];   // a part on both sides of the body
const PARTS = [
  { e: [0, 1.79, 0], r: [.105, .13, .115], reg: NEUTRAL, w: .7, bn: "head" },                                       // head
  { a: [0, 1.57, 0], b: [0, 1.67, 0], r1: .055, r2: .05, reg: NEUTRAL, w: .7, bn: "head" },                       // neck
  { e: [0, 1.555, -.035], r: [.17, .05, .07], reg: NEUTRAL, w: .7, br: .6, bn: "torso" },                          // traps
  ...S2(s => ({ e: [s * .235, 1.485, 0], r: [.085, .09, .09], reg: 0, br: .5, bn: (s > 0 ? "armA" : "armB") })),                     // shoulders
  ...S2(s => ({ e: [s * .097, 1.395, .07], r: [.105, .075, .055], reg: 1, br: 1, bn: "torso" })),                  // chest
  ...S2(s => ({ e: [s * .155, 1.265, -.06], r: [.072, .135, .06], reg: 2, br: 1, bn: "torso" })),                  // lats
  { e: [0, 1.37, -.085], r: [.15, .12, .045], reg: NEUTRAL, w: .7, br: .9, bn: "torso" },                           // upper back
  { a: [0, 1.02, .03], b: [0, 1.27, .04], r1: .13, r2: .14, reg: 5, br: .8, bn: "torso" },                         // core
  { e: [0, .935, 0], r: [.16, .09, .1], reg: NEUTRAL, w: .7, bn: "root" },                                         // pelvis
  ...S2(s => ({ a: [s * .262, 1.44, 0], b: [s * .318, 1.16, 0], r1: .056, r2: .045, reg: 3, br: .3, bn: (s > 0 ? "armA" : "armB") })),     // upper arms
  ...S2(s => ({ a: [s * .322, 1.135, 0], b: [s * .372, .9, .04], r1: .046, r2: .032, reg: 4, bn: (s > 0 ? "foreA" : "foreB") })),           // forearms
  ...S2(s => ({ e: [s * .386, .84, .05], r: [.03, .05, .022], reg: NEUTRAL, w: .8, bn: (s > 0 ? "foreA" : "foreB") })),                     // hands
  ...S2(s => ({ a: [s * .1, .9, .01], b: [s * .12, .5, .02], r1: .088, r2: .06, reg: 6, bn: (s > 0 ? "thighA" : "thighB") })),              // thighs
  ...S2(s => ({ a: [s * .12, .47, -.012], b: [s * .13, .1, -.02], r1: .056, r2: .035, reg: 7, bn: (s > 0 ? "shinA" : "shinB") })),         // calves
  ...S2(s => ({ e: [s * .13, .04, .05], r: [.04, .03, .09], reg: NEUTRAL, w: .7, bn: (s > 0 ? "shinA" : "shinB") })),                       // feet
];
// things the figure holds or hangs from during its idle moves (core/moves.js): 1 bat, 2 golf club, 3 pull-up bar
const H = HAND_A, at = (dx, dy, dz) => [H[0] + dx, H[1] + dy, H[2] + dz];
const PROPS = [
  { a: at(0, 0, -.07), b: at(0, 0, .8), r1: .017, r2: .036, prop: 1, bn: "prop", n: 700 },
  { a: at(0, .05, 0), b: at(0, -.86, .02), r1: .015, r2: .012, prop: 2, bn: "prop", n: 480 },
  { e: at(0, -.9, .06), r: [.025, .03, .06], prop: 2, bn: "prop", n: 160 },
  { a: [-.62, 2.1, .04], b: [.62, 2.1, .04], r1: .022, r2: .022, prop: 3, bn: "world", n: 650 },
];
const HEART = new T.Vector3(.06, 1.38, .07);
const CENTER_Y = 1.0;

function buildFigure(total) {
  // share the particles by each part's volume (muscles a bit denser than the rest)
  const vol = PARTS.map(p => p.e ? 4.19 * p.r[0] * p.r[1] * p.r[2] : 3.14 * ((p.r1 + p.r2) / 2) ** 2 * Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]));
  const wt = PARTS.map((p, i) => Math.pow(vol[i], .72) * (p.w || 1.25)), sum = wt.reduce((a, b) => a + b, 0);
  let pos = [], dir = [], reg = [], tier = [], seed = [], breath = [], dens = [], bone = [], prop = []; const anchors = REG.map(() => []);
  // how crowded each part is (particles per volume, relative to the median): crowded parts get dimmer points so heat,
  // not part size, decides how bright a region looks
  const per = PARTS.map((p, i) => Math.round(total * wt[i] / sum) / vol[i]), med = [...per].sort((a, b) => a - b)[per.length >> 1];
  const v = new T.Vector3(), d = new T.Vector3(), ax = new T.Vector3(), q = new T.Vector3(), w2 = new T.Vector3();
  [...PARTS, ...PROPS].forEach((p, i) => {
    const n = p.prop ? p.n : Math.round(total * wt[i] / sum), dn = p.prop ? .7 : Math.min(1.3, Math.max(.15, Math.pow(med / per[i], .9)));
    if (p.reg < NEUTRAL) { const a = new T.Vector3(...(p.e || p.a.map((x, k) => (x + p.b[k]) / 2))).setY((p.e ? p.e[1] : (p.a[1] + p.b[1]) / 2) - CENTER_Y); a.bone = BONE[p.bn]; anchors[p.reg].push(a); }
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
      pos.push(v.x, v.y - CENTER_Y, v.z); dir.push(q.x, q.y, q.z); reg.push(p.prop ? NEUTRAL : p.reg); bone.push(BONE[p.bn]); prop.push(p.prop || 0);
      tier.push(p.prop ? 0 : Math.random()); seed.push(Math.random()); breath.push(p.br || 0); dens.push(dn);
    }
  });
  // shuffle the particles: the lighter quality levels draw only the first part of the buffer, and in build order that
  // cut whole body parts (the legs come last) instead of thinning the whole figure evenly
  const pn = pos.length / 3, ord = [...Array(pn).keys()];
  for (let i = pn - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ord[i], ord[j]] = [ord[j], ord[i]]; }
  const mix = (a, k) => { const o = new Array(a.length); ord.forEach((src, i) => { for (let c = 0; c < k; c++) o[i * k + c] = a[src * k + c]; }); return o; };
  [pos, dir] = [mix(pos, 3), mix(dir, 3)]; [reg, tier, seed, breath, dens, bone, prop] = [reg, tier, seed, breath, dens, bone, prop].map(a => mix(a, 1));
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("aDir", new T.Float32BufferAttribute(dir, 3));
  g.setAttribute("aReg", new T.Float32BufferAttribute(reg, 1));
  g.setAttribute("aTier", new T.Float32BufferAttribute(tier, 1));
  g.setAttribute("aSeed", new T.Float32BufferAttribute(seed, 1));
  g.setAttribute("aBreath", new T.Float32BufferAttribute(breath, 1));
  g.setAttribute("aDens", new T.Float32BufferAttribute(dens, 1));
  g.setAttribute("aBone", new T.Float32BufferAttribute(bone, 1));
  g.setAttribute("aProp", new T.Float32BufferAttribute(prop, 1));
  return { geo: g, anchors, count: pos.length / 3 };
}

const FIG_VS = `
uniform float uTime, uBeat, uBeatStr, uPx, uSize, uSel, uSelAmt, uBreathAmt, uGlow, uFade;
uniform float uHeat[9], uAct[9], uDev[9], uFlash[9], uProp, uPropAmt;
uniform mat4 uBone[13];
uniform vec3 uHeart, uCalm, uEmber, uHot, uDormant;
attribute vec3 aDir; attribute float aReg, aTier, aSeed, aBreath, aDens, aBone, aProp;
varying vec3 vCol; varying float vA;
void main() {
  int r = int(aReg + .5);
  float heat = uHeat[r], act = uAct[r], dev = uDev[r];
  // development: half the points always show; the rest appear as the muscle develops
  float show = step(aTier, .5 + .5 * dev);
  // props (bat, club, bar) show only during their move
  if (aProp > .5) show = abs(aProp - uProp) < .5 ? step(.02, uPropAmt) : 0.;
  // the skeleton: each particle rides its bone (the idle moves)
  mat4 B = uBone[int(aBone + .5)];
  vec3 p = (B * vec4(position, 1.)).xyz, nd = normalize(mat3(B) * aDir);
  float br = sin(uTime * 1.05) * .5 + .5;
  p += nd * aBreath * br * .018 * uBreathAmt;                       // breathing: the torso swells and settles
  p += nd * .006 * sin(uTime * (1. + aSeed) + aSeed * 40.);          // a faint living shimmer
  float d = distance(p, uHeart);
  float wx = (d - uBeat * .9) * 7.; float wave = exp(-wx * wx) * uBeatStr * (1. - uBeat);   // the pulse travels out from the heart
  p += nd * wave * .012;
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
  float fl = uFlash[r];   // a set just fired into this muscle: it flares, then settles
  col = mix(col, uHot, fl * .55); vA += fl * .55 * show;
  float sz = 1.15 + dev * .6 + hot * .7 + wave * 1.6 + sel * .7 + spark * 1.2 + fl * 1.6;
  // the glow pass: the same points, larger and faint, added together into a soft luminous haze (crowded parts fainter)
  if (uGlow > .5) { sz *= 2.6; vA *= .016 * aDens * (.7 + .5 * hot); }
  if (aProp > .5) vA *= uPropAmt;
  vA *= uFade;
  gl_PointSize = show * uPx * uSize * sz / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const FIG_FS = `
varying vec3 vCol; varying float vA;
void main() {
  float d = length(gl_PointCoord - .5);
  float a = (1. - smoothstep(0., .5, d)); a *= a;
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
  float rx = (hd - uBeat * .32) * 38.; float ring = exp(-rx * rx) * (1. - uBeat) * uBeatStr; // the heartbeat ripple
  c += uRing * ring * .35;
  c *= 1. - .45 * smoothstep(.35, 1.2, length(vUv - .5) * 1.6);               // vignette
  gl_FragColor = vec4(c, 1.);
}`;

const DUST_VS = `
uniform float uTime, uPx, uFade; attribute float aSeed, aKind; uniform float uStreak;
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
  vK = aKind; vA *= uFade;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_PointSize = uPx * (aKind > .5 ? (aSeed < uStreak ? 14. : 6.) : 6. + 10. * fract(aSeed * 7.3)) / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
// the finish: a workout's energy spirals in from all around and pours into the heart
const CINE_VS = `
uniform float uP, uPx; uniform vec3 uHeart; attribute float aSeed, aAng, aRad;
varying float vA;
void main() {
  float p = clamp(uP * (1. + aSeed * .35) - aSeed * .35, 0., 1.);
  float e = p * p * (3. - 2. * p);
  float ang = aAng + e * (5. + aSeed * 4.);
  float r = aRad * (1. - e);
  vec3 q = uHeart + vec3(cos(ang) * r, sin(ang * .7 + aSeed * 6.) * r * .6, sin(ang) * r);
  vA = sin(3.1416 * p) * (.5 + .5 * aSeed) * step(.001, uP) * (1. - step(.999, uP));
  vec4 mv = modelViewMatrix * vec4(q, 1.);
  gl_PointSize = uPx * (14. + 22. * (1. - e)) / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const CINE_FS = `uniform vec3 uEmber, uHot; varying float vA;
void main() { float d = length(gl_PointCoord - .5); float a = (1. - smoothstep(0., .5, d)); gl_FragColor = vec4(mix(uEmber, uHot, a) * a * a * vA, 1.); }`;
const DUST_FS = `
uniform vec3 uStar, uEmber; varying float vA; varying float vK;
void main() { float d = length(gl_PointCoord - .5); float a = (1. - smoothstep(0., .5, d)); a *= a;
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
let restAnchors, cine, cineMat, cineT = -1, glow, glowMat, R, scene, cam, fig, figMat, bgMat, dust, dustMat, group, anchors, figCount;
let stage = null, lensEl = null, running = false, visible = false, raf = 0, last = 0, t0 = performance.now();
let state = null, sel = -1, selAmt = 0, lensOn = false, labels = [], onPick = () => {}, onBeat = () => {};
const view = { rot: .35, vrot: 0, tilt: .06, dist: 5, distTo: 5, idleAt: 0, hold: false };
const Q = { level: 0, px: Math.min(2, devicePixelRatio || 1), ema: 16, slowFor: 0, fastFor: 0, ups: 0 };   // quality: 0 best .. 3 lightest
const RING = 120;
// the dive: mode "core" (the figure) -> "in" (flying into a muscle) -> "dive" (the time tunnel) -> "out" (flying back)
let mode = "core", fly = null, tun = null, diveEl = null;
const dv = { camZ: 3, vz: 0, fade: 0, sel: -1, labels: [], labEl: null, onRing: () => {}, onTime: () => {}, onExit: () => {}, shownRing: -2, enterAt: 0 };

export function init(canvas, opts = {}) {
  onPick = opts.onPick || onPick; onBeat = opts.onBeat || onBeat;
  R = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
  R.setPixelRatio(Q.px);
  scene = new T.Scene();
  cam = new T.PerspectiveCamera(34, 1, .05, 60);
  group = new T.Group(); scene.add(group);
  const f = buildFigure(24000); restAnchors = f.anchors; anchors = restAnchors.map(a => a.map(v => v.clone())); figCount = f.count;
  const arr = n => new Array(9).fill(n);
  // max blending (each pixel keeps its brightest particle) so dense, hot regions keep their colour instead of adding up to white
  figMat = new T.ShaderMaterial({ vertexShader: FIG_VS, fragmentShader: FIG_FS, transparent: true, depthWrite: false, blending: 5 /* Custom */, blendEquation: 104 /* Max */,
    uniforms: { uTime: { value: 0 }, uBeat: { value: 0 }, uBeatStr: { value: .3 }, uPx: { value: Q.px }, uSize: { value: 15 }, uSel: { value: -1 }, uSelAmt: { value: 0 },
      uBreathAmt: { value: 1 }, uGlow: { value: 0 }, uFade: { value: 1 }, uHeat: { value: arr(0) }, uAct: { value: arr(.3) }, uDev: { value: arr(.5) }, uFlash: { value: arr(0) }, uProp: { value: 0 }, uPropAmt: { value: 0 }, uBone: { value: BONES.map(() => new T.Matrix4()) }, uHeart: { value: HEART.clone().setY(HEART.y - CENTER_Y) },
      uCalm: { value: new T.Color() }, uEmber: { value: new T.Color() }, uHot: { value: new T.Color() }, uDormant: { value: new T.Color() } } });
  fig = new T.Points(f.geo, figMat); fig.frustumCulled = false; fig.renderOrder = 2; group.add(fig);
  // the haze: same particles and uniforms, additive
  glowMat = figMat.clone(); glowMat.uniforms = figMat.uniforms; glowMat.blending = T.AdditiveBlending; glowMat.uniforms = Object.assign({}, figMat.uniforms, { uGlow: { value: 1 } });
  glow = new T.Points(f.geo, glowMat); glow.frustumCulled = false; glow.renderOrder = 1; group.add(glow);
  dustMat = new T.ShaderMaterial({ vertexShader: DUST_VS, fragmentShader: DUST_FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPx: { value: Q.px }, uFade: { value: 1 }, uStreak: { value: 0 }, uStar: { value: new T.Color() }, uEmber: { value: new T.Color() } } });
  dust = new T.Points(buildDust(1600, RING), dustMat); dust.frustumCulled = false; group.add(dust);
  { const n = 1800, seed = [], ang = [], rad = [], pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { seed.push(Math.random()); ang.push(Math.random() * 6.2832); rad.push(2.2 + Math.random() * 3); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new T.Float32BufferAttribute(seed, 1)); g.setAttribute("aAng", new T.Float32BufferAttribute(ang, 1)); g.setAttribute("aRad", new T.Float32BufferAttribute(rad, 1));
    cineMat = new T.ShaderMaterial({ vertexShader: CINE_VS, fragmentShader: CINE_FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { uP: { value: 0 }, uPx: { value: Q.px }, uHeart: figMat.uniforms.uHeart, uEmber: figMat.uniforms.uEmber, uHot: figMat.uniforms.uHot } });
    cine = new T.Points(g, cineMat); cine.frustumCulled = false; cine.visible = false; group.add(cine); }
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
export function quality(l) { if (l !== undefined) { Q.level = l; applyQ(); } return Q.level; }
export function drawnRegions() { const a = fig.geometry.getAttribute("aReg").array, n = fig.geometry.drawRange.count, c = Array(9).fill(0); for (let i = 0; i < Math.min(n, a.length); i++) c[a[i]]++; return c; }
export function diving() { return mode !== "core"; }

// while logging: turn the figure to show these muscles and frame them at height y (px from the top); null to let go
let focus = null, focusOff = 0;
export function setFocus(ms, y) {
  if (!ms || !ms.length) { focus = null; view.distTo = 5; view.idleAt = performance.now(); return; }
  const back = ms[0] === "lats";   // lats are on the back: turn around
  focus = { regs: ms.map(m => REG.indexOf(m)).filter(i => i >= 0), y, rot: back ? Math.PI : 0 };
  view.vrot = 0; view.distTo = 3.7; start();
}
// a set fired: those muscles flare (power 0-1.5) and settle over a second or so
export function pulse(ms, power = 1) { for (const m of ms) { const i = REG.indexOf(m); if (i >= 0) figMat.uniforms.uFlash.value[i] = Math.min(1.6, figMat.uniforms.uFlash.value[i] + power); } start(); }
// where a muscle is on screen now (the side facing you), for the energy that flies to it
export function screenPos(m) {
  const i = REG.indexOf(m); if (i < 0 || !cam) return null; group.updateMatrixWorld();
  let best = null; for (const v of anchors[i]) { const p = project(v); if (!best || p.z < best.z) best = p; } return best;
}
// a workout is done: its energy spirals into the heart (about 2.6 s)
export function finish() { cineT = performance.now(); cine.visible = true; for (let i = 0; i < 8; i++) figMat.uniforms.uFlash.value[i] = Math.max(figMat.uniforms.uFlash.value[i], .6); start(); }

// fly into muscle m and through its time tunnel. rings: CoreModel.rings(...); opts: { labels: [text per ring], el (the
// overlay that takes the gestures), labelsEl, onRing(i), onTime(i), onExit() }
export function dive(m, rings, opts) {
  if (mode !== "core") return;
  const i = REG.indexOf(m); if (i < 0) return;
  Object.assign(dv, { labels: opts.labels || [], labEl: opts.labelsEl, onRing: opts.onRing || dv.onRing, onTime: opts.onTime || dv.onTime, onExit: opts.onExit || dv.onExit, sel: -1, vz: 0, shownRing: -2 });
  diveEl = opts.el;
  if (tun) { scene.remove(tun.group); tun.dispose(); }
  tun = buildTunnel(T, rings, state.pal, Q.px); tun.group.visible = false; scene.add(tun.group);
  group.updateMatrixWorld();
  let best = null; for (const v of anchors[i]) { const w = v.clone().applyMatrix4(group.matrixWorld); if (!best || w.z > best.z) best = w; }   // the side facing us
  const rect = stage ? stage.getBoundingClientRect() : { top: 0, height: innerHeight };
  fly = { start: performance.now(), dur: 950, from: new T.Vector3(0, 0, view.dist), to: best, off0: innerHeight / 2 - (rect.top + rect.height * .5) };
  mode = "in"; sel = i; start();
}
export function exitDive() {
  if (mode !== "dive" && mode !== "in") return;
  mode = "out"; fly = Object.assign(fly || {}, { start: performance.now(), dur: 1100 });
}
const NOW_DZ = .7, PARK = 1.05;   // a ring counts as "now" once it's at least NOW_DZ ahead; we park PARK in front of it
export function jump(dir) {   // to the next older (+1) or newer (-1) ring than the one you're at
  if (!tun || mode !== "dive") return;
  const cur = tun.rings.map(g => g.z).filter(z => dv.camZ - z > NOW_DZ).sort((a, b) => b - a)[0];
  const zs = tun.rings.map(g => g.z), base = cur === undefined ? dv.camZ - NOW_DZ : cur;
  const next = dir > 0 ? zs.filter(z => z < base - .01).sort((a, b) => b - a)[0] : zs.filter(z => z > base + .01).sort((a, b) => a - b)[0];
  if (next !== undefined) { dv.goto = Math.min(1.5, next + PARK); dv.vz = 0; }
}
export function selectRing(i) { dv.sel = i; }

// ---------- the Sky (phase 4): look up from the Core into a galaxy of every workout ----------
// opts: { el (overlay taking gestures), labelsEl, labels: { starIndex: text }, onStar(i), onExit() }
const sk = { obj: null, fade: 0, reveal: -1, yaw: .6, pitch: .95, dist: 7, distTo: 7, vyaw: 0, sel: -1, el: null, labEl: null, labels: {}, onStar: () => {}, onExit: () => {}, hold: false, t0: 0 };
export function openSky(stars, lines, opts) {
  if (mode !== "core") return;
  if (sk.obj) { scene.remove(sk.obj.group); sk.obj.dispose(); }
  sk.obj = buildSky(T, stars, lines, state.pal, Q.px); sk.obj.group.visible = false; scene.add(sk.obj.group);
  Object.assign(sk, { el: opts.el, labEl: opts.labelsEl, labels: opts.labels || {}, onStar: opts.onStar || sk.onStar, onExit: opts.onExit || sk.onExit, sel: -1, fade: 0, reveal: -1, yaw: .6, pitch: .95, dist: 16, distTo: 7, vyaw: 0 });
  fly = { start: performance.now(), dur: 1000 }; mode = "toSky"; start();
}
export function closeSky() { if (mode !== "sky") return; fly = { start: performance.now(), dur: 900 }; mode = "fromSky"; }
export function inSky() { return mode === "sky" || mode === "toSky"; }
export function skyZoom(level) { sk.distTo = level === "year" ? 30 : 7; if (level === "year") sk.pitch = 1.25; }
export function skySelect(i) { sk.sel = i; }

function start() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
function stop() { running = false; cancelAnimationFrame(raf); }
function size() {
  // the phone's width, not innerWidth: a moment of wide content (a slide-in) must not leave the canvas too wide for good
  if (!R) return; const w = Math.min(innerWidth, document.documentElement.clientWidth || innerWidth), h = innerHeight;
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
  if (mode === "toSky" || mode === "sky" || mode === "fromSky") return skyFrame(now, dt);
  if (mode !== "core") return diveFrame(now, dt);
  const rect = stage && stage.isConnected ? stage.getBoundingClientRect() : null;
  if (!focus && cineT < 0 && (!rect || rect.bottom < 0)) return;   // the Core is scrolled away: draw nothing (saves battery)
  { const f = figMat.uniforms.uFlash.value; for (let i = 0; i < 9; i++) f[i] *= Math.pow(.25, dt); }
  if (cineT >= 0) { const k = (now - cineT) / 2600; cineMat.uniforms.uP.value = Math.min(1, k); if (k >= 1) { cineT = -1; cine.visible = false; cineMat.uniforms.uP.value = 0; } }
  const t = (now - t0) / 1000, u = figMat.uniforms;
  // turning: inertia, then a slow drift after a few seconds alone
  if (focus) { let d = focus.rot - view.rot; d = Math.atan2(Math.sin(d), Math.cos(d)); view.rot += d * Math.min(1, dt * 4); }
  else if (!view.hold) { view.rot += view.vrot * dt; view.vrot *= Math.pow(.06, dt); if (now - view.idleAt > 4000 && !lensOn && sel < 0) view.rot += .07 * dt; }   // the idle drift stops while you read the lens or a muscle
  moveFrame(now, dt);
  view.dist += (view.distTo - view.dist) * Math.min(1, dt * 6);
  group.rotation.set(view.tilt, view.rot, 0);
  group.position.y = Math.sin(t * .5) * .025;   // it floats
  // the camera frames the figure in the middle of the Core area as it scrolls; while logging, it frames the focused muscles
  const h = innerHeight, cy = rect ? rect.top + rect.height * .5 : h / 2;
  cam.position.set(0, 0, view.dist); cam.lookAt(0, 0, 0);
  if (focus) {
    cam.clearViewOffset(); cam.updateProjectionMatrix(); group.rotation.set(view.tilt, view.rot, 0); group.updateMatrixWorld();
    let y0 = 0, n = 0; for (const i of focus.regs) for (const v of anchors[i]) { y0 += project(v).y; n++; }
    focusOff += ((n ? y0 / n - focus.y : 0) - focusOff) * Math.min(1, dt * 6);
    cam.setViewOffset(innerWidth, h, 0, focusOff, innerWidth, h);
  } else { focusOff = h / 2 - cy; cam.setViewOffset(innerWidth, h, 0, focusOff, innerWidth, h); }
  cam.updateProjectionMatrix();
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

// ---------- idle moves: left alone, the figure plays a sport or stretches (core/moves.js) ----------
const act = { m: null, t: 0, amt: 0, next: 0, order: [], atRest: false };
const HEART0 = HEART.clone().setY(HEART.y - CENTER_Y);
let movesOn = true;
export function setMoves(on) { movesOn = !!on; }
export function playMove(name, at = 0) { const m = MOVES.find(x => x.name === name); if (m) { act.m = m; act.t = at; act.amt = 1; act.hold = at > 0; } start(); }
export function moveNow() { return act.m ? { name: act.m.name, t: act.t, amt: act.amt } : null; }
function moveFrame(now, dt) {
  const busy = !movesOn || !!focus || lensOn || sel >= 0 || view.hold || P.size > 0 || cineT >= 0;
  if (busy) act.next = Math.max(act.next, now + 6000);
  if (!act.m && !busy && now > act.next && now - view.idleAt > 5000) {
    if (!act.order.length) act.order = MOVES.map((_, i) => i).sort(() => Math.random() - .5);
    act.m = MOVES[act.order.pop()]; act.t = 0; act.hold = false;
  }
  if (!act.m && act.atRest) return;
  act.amt += ((act.m && !busy ? 1 : 0) - act.amt) * Math.min(1, dt * (busy ? 7 : 3));
  if (act.m) {
    if (!act.hold) act.t += dt;
    if (act.t >= duration(act.m) || (busy && act.amt < .02)) { act.m = null; act.amt = 0; act.next = now + 7000 + Math.random() * 6000; }
  }
  const pose = act.m ? poseAt(act.m, act.t, act.amt) : {}, M = matrices(pose, CENTER_Y), u = figMat.uniforms;
  M.forEach((m, i) => u.uBone.value[i].fromArray(m));
  u.uProp.value = act.m ? act.m.prop : 0; u.uPropAmt.value = act.m ? propAt(act.m, act.t) * act.amt : 0;
  // the muscles' anchor points ride along, so tags, taps and the energy that flies to a muscle land where it is now
  restAnchors.forEach((a, i) => a.forEach((v, k) => anchors[i][k].set(...boneApply(M[v.bone], [v.x, v.y, v.z]))));
  u.uHeart.value.set(...boneApply(M[BONE.torso], [HEART0.x, HEART0.y, HEART0.z]));
  // turn toward the angle the move reads best from
  if (act.m && !view.hold) { let d = act.m.face - view.rot; d = Math.atan2(Math.sin(d), Math.cos(d)); view.rot += d * Math.min(1, dt * .9) * act.amt; }
  act.atRest = !act.m;
}

// ---------- the dive, frame by frame ----------
const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const look = new T.Vector3();
function figFade(f) { figMat.uniforms.uFade.value = f; dustMat.uniforms.uFade.value = f; }
function flyCam(k) {   // k 0..1 along the path from the normal view into the muscle
  const e = ease(Math.min(1, k)), near = fly.to.clone().add(fly.from.clone().sub(fly.to).normalize().multiplyScalar(.12));
  cam.position.lerpVectors(fly.from, near, e); look.set(0, 0, 0).lerp(fly.to, e); cam.lookAt(look);
  const off = fly.off0 * (1 - e); cam.setViewOffset(innerWidth, innerHeight, 0, off, innerWidth, innerHeight); cam.updateProjectionMatrix();
}
function diveFrame(now, dt) {
  const t = (now - t0) / 1000;
  figMat.uniforms.uTime.value = t; dustMat.uniforms.uTime.value = t; bgMat.uniforms.uTime.value = t;
  bgMat.uniforms.uBeatStr.value = 0;
  if (mode === "in") {
    const k = (now - fly.start) / fly.dur;
    group.visible = true; flyCam(k); figFade(1 - Math.max(0, Math.min(1, (k - .45) / .5))); bgMat.uniforms.uAuraAmt.value *= .96;
    if (k >= 1) { mode = "dive"; dv.camZ = 3.4; dv.goto = 1.25; dv.enterAt = now; group.visible = false; tun.group.visible = true; }
  } else if (mode === "dive") {
    // travel: inertia from drags, or glide to a ring (Older / Newer)
    if (dv.goto !== undefined) { dv.camZ += (dv.goto - dv.camZ) * Math.min(1, dt * (now - dv.enterAt < 900 ? 3 : 5)); if (Math.abs(dv.goto - dv.camZ) < .005) dv.goto = undefined; }
    else if (!dv.hold) { dv.camZ += dv.vz * dt; dv.vz *= Math.pow(.08, dt); }
    dv.camZ = Math.max(tun.minZ + .6, Math.min(1.5, dv.camZ));
    dv.fade = Math.min(1, dv.fade + dt * 2);
    cam.clearViewOffset(); cam.position.set(Math.sin(t * .3) * .03, Math.cos(t * .23) * .03, dv.camZ); cam.lookAt(0, 0, dv.camZ - 1); cam.updateProjectionMatrix();
    tun.update(t, dv.camZ, dv.fade, dv.sel);
    drawRingLabels();
  } else if (mode === "out") {
    const k = (now - fly.start) / fly.dur;
    if (k < .32) { dv.fade = Math.max(0, 1 - k / .32); dv.camZ += dt * 4; cam.position.z = dv.camZ; tun.update(t, dv.camZ, dv.fade, dv.sel); }
    else { tun.group.visible = false; group.visible = true; const b = (k - .32) / .68; flyCam(1 - b); figFade(Math.min(1, b * 1.6)); }
    if (dv.labEl) dv.labEl.innerHTML = "";
    if (k >= 1) { mode = "core"; figFade(1); sel = -1; view.idleAt = now; if (tun) { scene.remove(tun.group); tun.dispose(); tun = null; } update(state); dv.onExit(); }
  }
  R.render(scene, cam);
}
function skyCam() {
  const cp = Math.cos(sk.pitch);
  cam.clearViewOffset(); cam.position.set(Math.sin(sk.yaw) * cp * sk.dist, Math.sin(sk.pitch) * sk.dist, Math.cos(sk.yaw) * cp * sk.dist);
  cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
}
function skyFrame(now, dt) {
  const t = (now - t0) / 1000, k = fly ? (now - fly.start) / fly.dur : 1;
  figMat.uniforms.uTime.value = t; dustMat.uniforms.uTime.value = t; bgMat.uniforms.uTime.value = t; bgMat.uniforms.uBeatStr.value = 0;
  if (mode === "toSky" && k < .45) {   // looking up: the figure sinks out of view and fades
    const e = ease(k / .45); group.visible = true; group.position.y = -e * 2.4; figFade(1 - e); bgMat.uniforms.uAuraAmt.value *= .95;
    R.render(scene, cam); return;
  }
  if (mode === "toSky") { group.visible = false; sk.obj.group.visible = true; sk.fade = Math.min(1, (k - .45) / .55); if (k >= 1) { mode = "sky"; sk.t0 = now; } }
  if (mode === "fromSky") {
    if (k < .5) { sk.fade = 1 - k / .5; sk.distTo = 18; }
    else { sk.obj.group.visible = false; group.visible = true; const e = ease((k - .5) / .5); group.position.y = -(1 - e) * 2.4; figFade(e);
      if (sk.labEl) sk.labEl.innerHTML = "";
      if (k >= 1) { mode = "core"; group.position.y = 0; figFade(1); view.idleAt = now; scene.remove(sk.obj.group); sk.obj.dispose(); sk.obj = null; update(state); sk.onExit(); }
      cam.position.set(0, 0, view.dist); cam.lookAt(0, 0, 0); cam.setViewOffset(innerWidth, innerHeight, 0, focusOff, innerWidth, innerHeight); cam.updateProjectionMatrix();
      R.render(scene, cam); return; }
  }
  // the constellations draw themselves outward from the newest week, about 22 weeks a second
  if (mode === "sky") sk.reveal = Math.min(sk.obj.maxWeek + 1, -1 + (now - sk.t0) / 1000 * 22);
  if (!sk.hold) { sk.yaw += sk.vyaw * dt; sk.vyaw *= Math.pow(.08, dt); sk.yaw += .02 * dt; }
  sk.dist += (sk.distTo - sk.dist) * Math.min(1, dt * 4);
  skyCam(); sk.obj.update(t, sk.fade, sk.reveal, sk.sel); sk.obj.setPx(Q.px);
  R.render(scene, cam);
  if (mode === "sky") drawSkyLabels();
}
function drawSkyLabels() {
  if (!sk.labEl) return;
  const keys = Object.keys(sk.labels);
  if (sk.labEl.childElementCount !== keys.length) sk.labEl.innerHTML = keys.map(i => `<button class="sky-tag" data-sky-star="${i}">${sk.labels[i]}</button>`).join("");
  const tags = sk.labEl.children, placed = [];
  keys.forEach((i, n) => {
    const s = sk.obj.stars[i], el = tags[n]; tmp.set(s.x, s.y, s.z).project(cam);
    const x = (tmp.x * .5 + .5) * innerWidth, y = (-tmp.y * .5 + .5) * innerHeight, on = tmp.z < 1 && s.week <= sk.reveal && x > 20 && x < innerWidth - 20 && y > 110 && y < innerHeight - 130;
    const clash = placed.some(p => Math.abs(p.x - x) < 90 && Math.abs(p.y - y) < 26);   // no two tags on top of each other
    const show = on && !clash; if (show) placed.push({ x, y });
    el.style.visibility = show ? "visible" : "hidden"; el.style.transform = `translate(${x.toFixed(1)}px, ${(y - 14).toFixed(1)}px) translate(-50%, -100%)`;
  });
}
function pickStar(x, y) {
  let best = null;
  sk.obj.stars.forEach((s, i) => { if (s.week > sk.reveal) return; tmp.set(s.x, s.y, s.z).project(cam); if (tmp.z > 1) return;
    const d = Math.hypot((tmp.x * .5 + .5) * innerWidth - x, (-tmp.y * .5 + .5) * innerHeight - y); if (d < 28 && (!best || d < best.d)) best = { i, d }; });
  sk.sel = best ? best.i : -1; sk.onStar(sk.sel);
}

// labels on the next few rings ahead, and which ring is "now" (the first one in front of you)
function ringScreen(g) {
  tmp.set(0, 0, g.z).project(cam); const cx = (tmp.x * .5 + .5) * innerWidth, cy = (-tmp.y * .5 + .5) * innerHeight;
  tmp.set(0, g.r, g.z).project(cam); const ty = (-tmp.y * .5 + .5) * innerHeight, rad = Math.abs(cy - ty);
  // where its tag goes: the ring's lower right, kept between the date banner and the buttons
  const tx = Math.max(80, Math.min(innerWidth - 80, cx + rad * .82)), tyy = Math.max(200, Math.min(innerHeight - 190, cy + rad * .57));
  return { cx, cy, rad, top: ty, tx, ty: tyy };
}
function drawRingLabels() {
  const ahead = tun.rings.map((g, i) => ({ g, i, dz: dv.camZ - g.z })).filter(x => x.dz > NOW_DZ && x.dz < 9).sort((a, b) => a.dz - b.dz);
  const first = ahead[0] ? ahead[0].i : -1;
  if (first !== dv.shownRing) { dv.shownRing = first; dv.onTime(first); }
  if (!dv.labEl) return;
  const show = ahead.slice(0, 4);
  while (dv.labEl.childElementCount < 4) { const b = document.createElement("button"); b.className = "ring-tag"; dv.labEl.appendChild(b); }
  // tag positions, then spaced (top to bottom) so no two overlap
  const sps = show.map(x => ringScreen(x.g)), order = sps.map((p, k) => k).sort((a, b) => sps[a].ty - sps[b].ty);
  let lastY = -1e9; for (const k of order) { sps[k].ty = Math.max(sps[k].ty, lastY + 38); lastY = sps[k].ty; }
  [...dv.labEl.children].forEach((el, k) => {
    const x = show[k]; if (!x) { el.style.opacity = 0; el.style.visibility = "hidden"; el.tabIndex = -1; return; }
    const sp = sps[k], o = Math.max(0, Math.min(1, (x.dz - .7) * 2)) * (1 - Math.max(0, (x.dz - 6) / 3));
    if (el.dataset.ring !== String(x.i)) { el.dataset.ring = x.i; el.textContent = dv.labels[x.i] || ""; el.setAttribute("data-dive-ring", x.i); }
    el.style.opacity = o.toFixed(2); el.style.visibility = o > .05 ? "visible" : "hidden"; el.tabIndex = o > .05 ? 0 : -1;
    el.style.transform = `translate(${sp.tx.toFixed(1)}px, ${sp.ty.toFixed(1)}px) translate(-50%, -50%) scale(${(.75 + .25 * o).toFixed(2)})`;
    el.classList.toggle("sel", x.i === dv.sel);
  });
}
function pickRing(x, y) {
  let best = null;
  tun.rings.forEach((g, i) => { const dz = dv.camZ - g.z; if (dz < .7 || dz > 9) return;
    const sp = ringScreen(g), d = Math.abs(Math.hypot(x - sp.cx, y - sp.cy) - sp.rad);
    if (d < 34 && (!best || dz < best.dz)) best = { i, dz }; });
  dv.sel = best ? best.i : -1; dv.onRing(dv.sel);
}

// ---------- quality: if frames run slow for a while, draw fewer pixels, then fewer particles ----------
function governor(ms) {
  Q.ema += (ms - Q.ema) * .05;
  // (Low Power Mode caps iPhones at 30 fps, about 33 ms: that alone is not slow, so only drop below about 26 fps)
  if (Q.ema > 38 && Q.level < 3) { Q.slowFor += ms; Q.fastFor = 0; if (Q.slowFor > 1500) { Q.level++; Q.slowFor = 0; applyQ(); } } else Q.slowFor = 0;
  // and back up once it's been smooth for a while (a slow moment at launch shouldn't leave it blurry for good); at most twice
  if (Q.ema < 14 && Q.level > 0 && Q.ups < 2) { Q.fastFor = (Q.fastFor || 0) + ms; if (Q.fastFor > 8000) { Q.level--; Q.ups++; Q.fastFor = 0; Q.ema = 16; applyQ(); } } else Q.fastFor = 0;
}
function applyQ() {
  Q.px = [Math.min(2, devicePixelRatio || 1), 1.5, 1.2, 1][Q.level];
  if (sk.obj) sk.obj.setPx(Q.px);
  R.setPixelRatio(Q.px); size(); figMat.uniforms.uPx.value = Q.px; dustMat.uniforms.uPx.value = Q.px; cineMat.uniforms.uPx.value = Q.px;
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
const SK = new Map(); let skPinch = 0, skDist0 = 0, skDown = 0, skMoved = 0, skLastX = 0, skLastT = 0;
const DV = new Map(); let dvPinch = 0, dvDown = 0, dvMoved = 0, dvTap = 0, dvLastY = 0, dvLastT = 0;
const P = new Map(); let pinch0 = 0, dist0 = 0, downAt = 0, moved = 0, lastTap = 0, lastX = 0, lastT = 0;
function bindGestures() {
  const inStage = e => stage && stage.contains(e.target) && !e.target.closest("button, a, input");
  const inDive = e => mode === "dive" && diveEl && diveEl.contains(e.target) && !e.target.closest("button, a, input, .dv-card");
  const inSkyEl = e => mode === "sky" && sk.el && sk.el.contains(e.target) && !e.target.closest("button, a, input, .dv-card");
  addEventListener("pointerdown", e => {
    if (inSkyEl(e)) { SK.set(e.pointerId, { x: e.clientX, y: e.clientY }); sk.hold = true; sk.vyaw = 0; skDown = performance.now(); skMoved = 0; skLastX = e.clientX; skLastT = skDown;
      if (SK.size === 2) { const [a, b] = [...SK.values()]; skPinch = Math.hypot(a.x - b.x, a.y - b.y); skDist0 = sk.distTo; } return; }
    if (inDive(e)) { DV.set(e.pointerId, { x: e.clientX, y: e.clientY }); dv.hold = true; dv.vz = 0; dv.goto = undefined; dvDown = performance.now(); dvMoved = 0; dvLastY = e.clientY; dvLastT = dvDown;
      if (DV.size === 2) { const [a, b] = [...DV.values()]; dvPinch = Math.hypot(a.x - b.x, a.y - b.y); } return; }
    if (!visible || !inStage(e)) return;
    P.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (P.size === 1) { downAt = performance.now(); moved = 0; lastX = e.clientX; lastT = downAt; view.hold = true; view.vrot = 0; }
    if (P.size === 2) { const [a, b] = [...P.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); dist0 = view.distTo; }
  });
  addEventListener("pointermove", e => {
    const sq = SK.get(e.pointerId);
    if (sq) {
      const dx = e.clientX - sq.x, dy = e.clientY - sq.y; skMoved += Math.abs(dx) + Math.abs(dy); sq.x = e.clientX; sq.y = e.clientY;
      if (SK.size === 2) { const [a, b] = [...SK.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (skPinch) sk.distTo = Math.max(3, Math.min(38, skDist0 * skPinch / d)); return; }
      sk.yaw -= dx * .006; sk.pitch = Math.max(.3, Math.min(1.45, sk.pitch + dy * .004));
      const now = performance.now(); if (now > skLastT) { sk.vyaw = -(e.clientX - skLastX) * .006 / ((now - skLastT) / 1000); skLastX = e.clientX; skLastT = now; }
      return;
    }
    const q = DV.get(e.pointerId);
    if (q) {
      const dy = e.clientY - q.y; dvMoved += Math.abs(dy) + Math.abs(e.clientX - q.x); q.x = e.clientX; q.y = e.clientY;
      if (DV.size === 2) { const [a, b] = [...DV.values()]; if (dvPinch && Math.hypot(a.x - b.x, a.y - b.y) < dvPinch * .7) { DV.clear(); dv.hold = false; exitDive(); } return; }
      dv.camZ += dy * .012;   // drag up: back in time
      const now = performance.now(); if (now > dvLastT) { dv.vz = (e.clientY - dvLastY) * .012 / ((now - dvLastT) / 1000); dvLastY = e.clientY; dvLastT = now; }
      return;
    }
    const p = P.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x; moved += Math.abs(dx) + Math.abs(e.clientY - p.y); p.x = e.clientX; p.y = e.clientY;
    if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) view.distTo = Math.max(2.1, Math.min(6.5, dist0 * pinch0 / d)); return; }
    view.rot += dx * .011;
    const now = performance.now(); if (now > lastT) { view.vrot = (e.clientX - lastX) * .011 / ((now - lastT) / 1000); lastX = e.clientX; lastT = now; }
    view.idleAt = now;
  });
  const up = e => {
    if (SK.has(e.pointerId)) {
      SK.delete(e.pointerId); if (SK.size) return; sk.hold = false; if (performance.now() - skLastT > 80) sk.vyaw = 0;
      if (skMoved < 10 && performance.now() - skDown < 350 && e.type === "pointerup") pickStar(e.clientX, e.clientY);
      return;
    }
    if (DV.has(e.pointerId)) {
      DV.delete(e.pointerId); if (DV.size) return; dv.hold = false;
      if (performance.now() - dvLastT > 80) dv.vz = 0;
      if (dvMoved < 10 && performance.now() - dvDown < 350 && e.type === "pointerup") {
        const now = performance.now(); if (now - dvTap < 320) { dvTap = 0; exitDive(); return; }
        dvTap = now; pickRing(e.clientX, e.clientY);
      }
      return;
    }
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
  addEventListener("wheel", e => { if (mode === "dive") { dv.goto = undefined; dv.camZ -= e.deltaY * -.004; } if (mode === "sky") sk.distTo = Math.max(3, Math.min(38, sk.distTo * (1 + e.deltaY * .001))); }, { passive: true });
}
function tap(x, y) {
  let best = null;
  anchors.forEach((a, i) => a.forEach(v => { const p = project(v), d = Math.hypot(p.x - x, p.y - y) + p.z * 6; if (!best || d < best.d) best = { d, i }; }));
  const pick = best && best.d < 70 ? REG[best.i] : null;
  sel = pick ? REG.indexOf(pick) : -1;
  onPick(pick);
}
