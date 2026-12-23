// Moves: a light skeleton for the Living Core's particle figure and the sport routines it plays when left alone
// (fifty sports, from baseball and basketball to the high jump; core/sports.js holds most of them), stretches, pull-ups, squats. Pure math, no three.js: core.js turns the matrices
// into a shader uniform, and tests/moves.test.mjs checks the poses.
//
// Angles are radians in each bone's own frame, Euler order XYZ (z first). The figure faces +z; side A is +x.
//   arms / thighs:  rx < 0 swings forward and up, rz > 0 swings out to the side (side A; mirrored for B)
//   forearms:       rx < 0 bends the elbow forward, rz > 0 bends it up and out in the frontal plane (side A)
//   shins:          rx > 0 bends the knee (the foot goes back)
//   torso:          rx > 0 leans forward, ry > 0 turns toward side A, rz > 0 bends toward side B
//   root:           the whole body; it also takes an offset ("at") to lift, lower or shift it
//   ball:           a free object (soccer ball, thrown javelin, football, tennis ball): "ballAt" places it, its
//                   rotation spins it; or a move's hops fly it on real arcs
// Channels named "~prop" in a key set how much a prop shows (carried forward until the next key that sets it).

import { sportMoves, SPORT_PROPS } from "./sports.js";

export const BONES = [
  { n: "root", p: -1, at: [0, .93, 0] },
  { n: "torso", p: 0, at: [0, 1.0, 0] },
  { n: "head", p: 1, at: [0, 1.6, 0] },
  { n: "armA", p: 1, at: [.25, 1.47, 0] },
  { n: "armB", p: 1, at: [-.25, 1.47, 0] },
  { n: "foreA", p: 3, at: [.32, 1.15, 0] },
  { n: "foreB", p: 4, at: [-.32, 1.15, 0] },
  { n: "thighA", p: 0, at: [.1, .9, 0] },
  { n: "thighB", p: 0, at: [-.1, .9, 0] },
  { n: "shinA", p: 7, at: [.12, .485, 0] },
  { n: "shinB", p: 8, at: [-.12, .485, 0] },
  { n: "prop", p: 5, at: [.386, .84, .05] },   // whatever hand A holds (bat, club); its rotation is the wrist
  { n: "world", p: -1, at: [0, 0, 0] },       // fixed in space (the pull-up bar, the water)
  { n: "ball", p: -1, at: [0, 0, 0] },        // free: whatever flies (it is modelled around the origin)
  // the finer joints, driven from the ones above (see enrich): the upper spine, the neck, the shoulder girdle, wrists, ankles
  { n: "chest", p: 1, at: [0, 1.27, 0], jr: .2 },
  { n: "neck", p: 14, at: [0, 1.55, -.01], jr: .07 },
  { n: "clavA", p: 14, at: [.04, 1.48, .04], jr: .1 },
  { n: "clavB", p: 14, at: [-.04, 1.48, .04], jr: .1 },
  { n: "handA", p: 5, at: [.375, .885, .045], jr: .045 },
  { n: "handB", p: 6, at: [-.375, .885, .045], jr: .045 },
  { n: "footA", p: 9, at: [.125, .085, -.01], jr: .06 },
  { n: "footB", p: 10, at: [-.125, .085, -.01], jr: .06 },
  { n: "tool", p: -1, at: [0, 0, 0] },        // free: a two-handed tool (a hockey stick, a paddle, a cue), set from where both hands are
  // the hand: the four fingers bend at the knuckles and again halfway along, the thumb at its base (see grips)
  { n: "fingA", p: 18, at: [.386, .805, .05], jr: .018 },
  { n: "fingB", p: 19, at: [-.386, .805, .05], jr: .018 },
  { n: "tipA", p: 23, at: [.385, .768, .05], jr: .014 },
  { n: "tipB", p: 24, at: [-.385, .768, .05], jr: .014 },
  { n: "thumbA", p: 18, at: [.378, .835, .085], jr: .014 },
  { n: "thumbB", p: 19, at: [-.378, .835, .085], jr: .014 },
];
// the head hangs from the neck and the arms from the shoulder girdle
BONES[2].p = 15; BONES[3].p = 16; BONES[4].p = 17;
export const BONE = Object.fromEntries(BONES.map((b, i) => [b.n, i]));
export const HEEL = { A: [.125, .015, -.05], B: [-.125, .015, -.05] }, TOE = { A: [.135, .015, .15], B: [-.135, .015, .15] };
export const HAND_A = [.386, .84, .05], HAND_B = [-.386, .84, .05], FOOT_A = [.13, .04, .08], FOOT_B = [-.13, .04, .08];
// the props (core.js builds their particles); index = id in the shader
export const PROPS = ["", "bat", "club", "bar", "sball", "football", "racket", "javelin", "jfly", "gloves", "tball", "ffly", "water", "barbell", "bbsq", ...SPORT_PROPS];
export const PROP = Object.fromEntries(PROPS.map((n, i) => [n, i]));
// skin blending: each joint softens over this radius, so a bent elbow or knee stays one continuous shape
export const JOINT_R = .085;
export function joints() { return BONES.map((b, i) => ({ i, p: b.p, at: b.at, r: b.jr || JOINT_R })).filter(j => j.p >= 0 && !["prop"].includes(BONES[j.i].n)); }

// ---------- 4x4 matrices, column-major like WebGL ----------
const mul = (a, b) => { const o = new Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; } return o; };
const trans = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
function rotXYZ(x, y, z) {   // R = Rx * Ry * Rz (three.js "XYZ")
  const a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z);
  const ae = a * e, af = a * f, be = b * e, bf = b * f;
  return [c * e, af + be * d, bf - ae * d, 0, -c * f, ae - bf * d, be + af * d, 0, d, -b * c, a * c, 0, 0, 0, 0, 1];
}
export function apply(m, v) { return [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]]; }

// every bone's matrix for a pose ({ bone: [rx, ry, rz], at: [x, y, z] }); shiftY moves the pivots (the figure is drawn
// centred, CENTER_Y lower than these coordinates)
export function matrices(pose, shiftY = 0) {
  const out = new Array(BONES.length);
  const get = i => {   // parents first, whatever order the bones are listed in
    if (out[i]) return out[i];
    const b = BONES[i], r = pose[b.n] || [0, 0, 0], p = [b.at[0], b.at[1] - shiftY, b.at[2]];
    let m = mul(trans(p[0], p[1], p[2]), mul(rotXYZ(r[0], r[1], r[2]), trans(-p[0], -p[1], -p[2])));
    const off = b.n === "root" ? pose.at : pose[b.n + "At"];
    if (off) m = mul(trans(off[0], off[1], off[2]), m);
    return (out[i] = b.p < 0 ? m : mul(get(b.p), m));
  };
  BONES.forEach((_, i) => get(i));
  return out;
}

// ---------- the finer joints: what a real body does that the keys don't spell out ----------
// The keys move the big joints. enrich() adds the rest from them, the way a body does it:
//  - the spine bends along its length: a share of the torso's lean and turn goes to the upper spine (chest), so the back
//    curves instead of tipping as one slab (moves that keep a braced, neutral back, like lifts, set m.spine low)
//  - the neck takes part of the head's turn and nod
//  - the shoulder girdle follows the arm (scapulohumeral rhythm): raised overhead, the collarbone lifts; reaching forward,
//    the shoulder blade slides forward; swung back, it pulls back. The arm gives up the part the girdle takes
//  - ankles: a foot on the floor stays flat on it (it keeps the shin's heading), so the shin pivots over it; off the
//    floor the foot relaxes and its toes point (feet hang pointed in the air: pull-ups, swimming, jumps)
const sm = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
const DEFAULT_SPINE = .45;
function eulerXYZ(L) {   // [rx, ry, rz] of a 3x3 (row-major L[r][c]) for R = Rx Ry Rz
  const y = Math.asin(Math.max(-1, Math.min(1, L[0][2])));
  return [Math.atan2(-L[1][2], L[2][2]), y, Math.atan2(-L[0][1], L[0][0])];
}
export function enrich(p, m = {}, airK = 1) {
  const sp = m.spine ?? DEFAULT_SPINE, T = p.torso || [0, 0, 0];
  p.torso = T.map(v => v * (1 - sp)); p.chest = T.map(v => v * sp);
  const H = p.head || [0, 0, 0]; p.neck = H.map(v => v * .4); p.head = H.map(v => v * .6);
  for (const sd of ["A", "B"]) {
    const raw = p["arm" + sd]; if (!raw) continue;
    // (judged on the angles wrapped to ±π: a swimmer's arm winds round and round)
    const a = sd === "A" ? raw : mirror(raw), aw = a.map(v => Math.atan2(Math.sin(v), Math.cos(v)));
    // (all continuous through straight overhead, where forward and back meet at ±π)
    const soft = x => (x + Math.sqrt(x * x + .01)) / 2, side = soft(aw[2]), elev = Math.hypot(Math.sqrt(aw[0] * aw[0] + .01), side);
    const lift = .3 * sm((elev - .4) / 2.2), pro = -.2 * sm(-Math.sin(aw[0]) / .9) + .16 * sm(Math.sin(aw[0]) / .8);
    const clav = [0, pro, lift], arm = [a[0], a[1], a[2] - lift * side / elev];
    p["clav" + sd] = sd === "A" ? clav : mirror(clav); p["arm" + sd] = sd === "A" ? arm : mirror(arm);
  }
  feet(p, m, airK);
  return p;
}
const POINTED = [.38, 0, 0];   // a relaxed foot in the air: toes pointing
function feet(p, m, airK) {
  const pointed = POINTED.map(v => v * airK);   // (airK eases the pointing in and out at a move's ends, so it starts and ends at rest)
  if (m.air) { p.footA = pointed.slice(); p.footB = mirror(pointed); return; }
  const M = matrices(p);
  for (const sd of ["A", "B"]) {
    // (a planted foot keeps the body's heading; the shin's own heading flips once the shin tips past level)
    const Ms = M[BONE["shin" + sd]], fb = BONE["foot" + sd], ankle = apply(Ms, BONES[fb].at);
    const R = M[BONE.root], psi = Math.atan2(R[8], R[10]), cp = Math.cos(psi), sp = Math.sin(psi);
    const c = [[Ms[0], Ms[1], Ms[2]], [Ms[4], Ms[5], Ms[6]], [Ms[8], Ms[9], Ms[10]]], w = [[cp, 0, -sp], [0, 1, 0], [sp, 0, cp]];
    const L = [0, 1, 2].map(i => [0, 1, 2].map(j => c[i][0] * w[j][0] + c[i][1] * w[j][1] + c[i][2] * w[j][2]));
    const flat = eulerXYZ(L), pw = 1 - sm((ankle[1] - BONES[fb].at[1] - .02) / .3), air = sd === "A" ? pointed : mirror(pointed);
    const f = [0, 1, 2].map(k => air[k] + (flat[k] - air[k]) * pw);
    // the ankle's range: about 35° up, 50° down, a little roll and twist
    p["foot" + sd] = [Math.max(-.6, Math.min(.9, f[0])), Math.max(-.3, Math.min(.3, f[1])), Math.max(-.3, Math.min(.3, f[2]))];
  }
}

// ---------- poses ----------
// both sides at once: sym({ arm: [rx, ry, rz] }) gives armA as written and armB mirrored (ry and rz flipped)
const mirror = v => [v[0], -v[1], -v[2]];
function sym(o) { const r = {}; for (const k in o) { r[k + "A"] = o[k]; r[k + "B"] = mirror(o[k]); } return r; }
const P = (...parts) => Object.assign({}, ...parts);
const B = v => mirror(v);   // write a B-side bone as if it were side A

// hips lead: a share of the pose's turn moves down into the hips (root), the shoulders keep the same total turn,
// so the hips open first and the chest follows (the kinetic chain of every swing and throw)
function hips(pose, r) { const t = pose.torso || [0, 0, 0], q = pose.root || [0, 0, 0]; return P(pose, { root: [q[0], q[1] + r, q[2]], torso: [t[0], t[1] - r, t[2]] }); }
const BAT = {
  stance: P(sym({ thigh: [-.15, 0, .2], shin: [.3, 0, 0] }), { at: [0, -.04, 0], torso: [.12, .35, 0], head: [0, -.35, 0],
    armA: [-.7, 0, .35], foreA: [-1.9, 0, 0], armB: B([-1.25, 0, -.55]), foreB: B([-1.3, 0, 0]), prop: [.2, 0, 0] }),
  load: P(sym({ thigh: [-.15, 0, .2], shin: [.3, 0, 0] }), { thighB: B([-.5, 0, .1]), shinB: B([.7, 0, 0]), at: [.04, -.02, 0], torso: [.12, .75, 0], head: [0, -.7, 0],
    armA: [-.8, 0, .45], foreA: [-2.0, 0, 0], armB: B([-1.3, 0, -.6]), foreB: B([-1.4, 0, 0]), prop: [.35, 0, 0] }),
  swing: P(sym({ thigh: [-.15, 0, .22], shin: [.3, 0, 0] }), { at: [-.06, -.06, 0], torso: [.15, -.7, 0], head: [0, .2, 0],
    armA: [-1.45, 0, -.25], foreA: [-.15, 0, 0], armB: B([-1.45, 0, -.25]), foreB: B([-.1, 0, 0]), prop: [1.45, 0, 0] }),
  follow: P(sym({ thigh: [-.1, 0, .18], shin: [.2, 0, 0] }), { shinA: [.9, 0, 0], at: [-.08, -.03, 0], root: [0, -.35, 0], torso: [.05, -1.25, 0], head: [0, .9, 0],
    armA: [-2.2, 0, -.6], foreA: [-1.1, 0, 0], armB: B([-2.0, 0, .3]), foreB: B([-1.5, 0, 0]), prop: [1.3, 0, 0] }),
};
BAT.load = hips(BAT.load, .3); BAT.swing = hips(BAT.swing, -.5);
const GOLF = {
  address: P(sym({ thigh: [-.3, 0, .1], shin: [.35, 0, 0] }), { at: [0, -.06, -.06], torso: [.55, 0, 0], head: [.35, 0, 0],
    armA: [-.55, 0, -.32], armB: B([-.55, 0, -.32]), prop: [.15, 0, 0] }),
  top: P(sym({ thigh: [-.3, 0, .1], shin: [.35, 0, 0] }), { shinB: B([.55, 0, 0]), at: [.02, -.06, -.06], torso: [.45, 1.25, 0], head: [.35, -1.0, 0],
    armA: [-2.2, 0, .1], foreA: [-.9, 0, 0], armB: B([-2.0, 0, -.4]), foreB: B([-.2, 0, 0]), prop: [-1.4, 0, 0] }),
  impact: P(sym({ thigh: [-.3, 0, .1], shin: [.35, 0, 0] }), { at: [-.02, -.06, -.06], torso: [.55, -.25, 0], head: [.35, .2, 0],
    armA: [-.6, 0, -.3], armB: B([-.6, 0, -.3]), prop: [.1, 0, 0] }),
  finish: P(sym({ thigh: [-.1, 0, .1], shin: [.15, 0, 0] }), { shinA: [.8, 0, 0], root: [0, -.45, 0], at: [-.05, 0, 0], torso: [.05, -1.35, 0], head: [0, 1.0, 0],
    armA: [-2.5, 0, -.4], foreA: [-1.5, 0, 0], armB: B([-2.6, 0, .2]), foreB: B([-1.2, 0, 0]), prop: [-1.0, 0, 0] }),
};
GOLF.top = hips(GOLF.top, .45); GOLF.impact = hips(GOLF.impact, -.3);
const REACH = P(sym({ arm: [-2.95, 0, .12] }), { at: [0, .03, 0], head: [-.25, 0, 0] });
const ST = {
  reach: REACH,
  bendB: P(sym({ arm: [-2.95, 0, .12] }), { torso: [0, 0, .38], armA: [-2.95, 0, .5] }),
  bendA: P(sym({ arm: [-2.95, 0, .12] }), { torso: [0, 0, -.38], armB: B([-2.95, 0, .5]) }),
  crossA: { armA: [-1.5, -.2, -1.05], armB: B([-1.3, 0, .1]), foreB: B([-1.75, 0, 0]), head: [0, -.35, 0] },
  crossB: { armB: B([-1.5, -.2, -1.05]), armA: [-1.3, 0, .1], foreA: [-1.75, 0, 0], head: [0, .35, 0] },
};
const LEG = {
  quadA: { thighA: [.2, 0, 0], shinA: [2.55, 0, 0], armA: [.55, 0, .12], foreA: [-.35, 0, 0], armB: B([0, 0, .9]), at: [-.03, 0, 0] },
  quadB: { thighB: B([.2, 0, 0]), shinB: B([2.55, 0, 0]), armB: B([.55, 0, .12]), foreB: B([-.35, 0, 0]), armA: [0, 0, .9], at: [.03, 0, 0] },
  fold: P(sym({ arm: [-.95, 0, -.08] }), { torso: [1.45, 0, 0], head: [.3, 0, 0], at: [0, 0, -.12] }),
  lungeA: P({ thighA: [-.1, 0, .85], shinA: [.25, 0, 0], thighB: B([0, 0, .15]), torso: [.25, 0, 0], at: [.28, -.24, 0] }, sym({ arm: [-1.2, 0, -.2], fore: [-.8, 0, 0] })),
  lungeB: P({ thighB: B([-.1, 0, .85]), shinB: B([.25, 0, 0]), thighA: [0, 0, .15], torso: [.25, 0, 0], at: [-.28, -.24, 0] }, sym({ arm: [-1.2, 0, -.2], fore: [-.8, 0, 0] })),
};
const PULL = {
  hang: P(sym({ arm: [-.05, 0, 2.85], thigh: [-.15, 0, 0], shin: [.45, 0, 0] })),
  top: P(sym({ arm: [-.05, 0, 1.0], fore: [0, 0, 2.36], thigh: [-.3, 0, 0], shin: [.7, 0, 0] }), { at: [0, .42, 0], head: [-.15, 0, 0] }),
};
const SQ = {
  down: P(sym({ thigh: [-1.4, 0, .12], shin: [1.5, 0, 0], arm: [-1.45, 0, -.05] }), { at: [0, -.33, -.36], torso: [.55, 0, 0], head: [-.4, 0, 0] }),
};
// barbell lifts (poses solved so the feet stay planted and the hands land on the bar; arms move only about x, so
// both hands stay level and one bar held in hand A reaches hand B)
const dlPose = (t, th, sh, dy, dz) => P(sym({ thigh: [th, 0, 0], shin: [sh, 0, 0], arm: [-t, 0, 0] }), { at: [0, dy, dz], torso: [t, 0, 0], head: [-t * .55, 0, 0] });
const DL = { floor: dlPose(1.239, -1.226, 1.208, -.279, -.397), knee: dlPose(.67, -1.139, 1.415, -.237, -.252), top: dlPose(.013, -.205, .402, -.001, .004) };
const BB_ARMS = P({ armA: [.246, 0, .237], foreA: [-3.419, .082, 0] }, { armB: B([.246, 0, .237]), foreB: B([-3.419, .082, 0]) });
const BSQ = {
  stand: P(BB_ARMS, sym({ thigh: [-.05, 0, .1], shin: [.1, 0, 0] }), { at: [0, -.01, 0], torso: [.08, 0, 0], head: [-.08, 0, 0] }),
  down: P(SQ.down, BB_ARMS, { torso: [.78, 0, 0], head: [-.62, 0, 0] }),
};
function deadliftKeys() {
  const k = [[0, P(R0, { "~barbell": 0 })], [1.3, P(DL.floor, { "~barbell": 1 })], [1.8, DL.floor]];
  let t = 1.8;
  for (let i = 0; i < 3; i++) { k.push([t + .75, DL.knee], [t + 1.45, DL.top], [t + 2.0, DL.top], [t + 2.65, DL.knee], [t + 3.25, DL.floor], [t + 3.7, DL.floor]); t += 3.7; }
  k.push([t + .5, P(DL.floor, { "~barbell": 0 })], [t + 1.7, R0]);
  return k;
}
function backSquatKeys() {
  const k = [[0, P(R0, { "~bbsq": 0 })], [1.2, P(BSQ.stand, { "~bbsq": 1 })], [1.6, BSQ.stand]];
  let t = 1.6;
  for (let i = 0; i < 3; i++) { k.push([t + 1.4, BSQ.down], [t + 1.8, BSQ.down], [t + 2.9, BSQ.stand], [t + 3.4, BSQ.stand]); t += 3.4; }
  k.push([t + .6, P(BSQ.stand, { "~bbsq": 0 })], [t + 1.8, R0]);
  return k;
}

// a whole pose mirrored: side A <-> side B (a run's left stride from its right)
export function mirrorPose(o) {
  const r = {};
  for (const k in o) {
    const v = o[k];
    if (k[0] === "~") r[k] = v;
    else if (k === "at" || k.endsWith("At")) r[k] = [-v[0], v[1], v[2]];
    else if (/A$/.test(k) && k !== "ballAt") r[k.slice(0, -1) + "B"] = mirror(v);
    else if (/B$/.test(k)) r[k.slice(0, -1) + "A"] = mirror(v);
    else r[k] = mirror(v);
  }
  return r;
}
const R0 = {};
// where a point of a bone is in a pose (to put a ball on a foot or a racket)
const where = (pose, bone, v) => apply(matrices(enrich({ ...pose }))[BONE[bone]], v);
const add = (a, b) => a.map((x, i) => x + b[i]);

// ---------- track: a sprint start, then strides ----------
const RUN_A = P({ thighA: [-1.25, 0, 0], shinA: [1.6, 0, 0], thighB: B([.55, 0, 0]), shinB: B([.3, 0, 0]),
  armA: [.75, 0, .08], foreA: [-1.25, 0, 0], armB: B([-.95, 0, -.05]), foreB: B([-1.55, 0, 0]),
  torso: [.2, -.12, 0], head: [-.12, .1, 0], at: [0, .06, 0] });
const RUN_B = mirrorPose(RUN_A);
// between strides: the front foot lands under the hip and the back leg folds, heel to the seat, and swings through
const RUN_MID_AB = P({ thighA: [-.45, 0, 0], shinA: [.3, 0, 0], thighB: B([-.3, 0, 0]), shinB: B([2.1, 0, 0]),
  armA: [.1, 0, .08], foreA: [-1.5, 0, 0], armB: B([-.15, 0, -.05]), foreB: B([-1.5, 0, 0]), torso: [.2, 0, 0], head: [-.12, 0, 0], at: [0, -.04, 0] });
const RUN_MID_BA = mirrorPose(RUN_MID_AB);
const lean = (pose, k) => P(pose, { torso: [pose.torso[0] + k, pose.torso[1], 0], head: [pose.head[0] - k * .7, pose.head[1], 0] });
const TRACK = {
  set: P({ at: [0, -.42, -.05], torso: [1.25, 0, 0], head: [-.55, 0, 0], thighA: [-1.75, 0, .05], shinA: [2.05, 0, 0], thighB: B([-.85, 0, .05]), shinB: B([2.0, 0, 0]) },
    sym({ arm: [-1.3, 0, .1] })),
  up: P({ at: [0, -.32, -.08], torso: [1.05, 0, 0], head: [-.5, 0, 0], thighA: [-1.45, 0, .05], shinA: [1.6, 0, 0], thighB: B([-.55, 0, .05]), shinB: B([1.45, 0, 0]) },
    sym({ arm: [-1.15, 0, .1] })),
};
function trackKeys() {
  const k = [[0, R0], [1.1, TRACK.set], [2.1, TRACK.set], [2.6, TRACK.up], [3.1, TRACK.up]];
  let t = 3.3, gap = .3;
  for (let i = 0; i < 16; i++) {
    const drive = Math.max(0, .5 - i * .06); k.push([t, lean(i % 2 ? RUN_B : RUN_A, drive)]);
    gap = i < 6 ? Math.max(.19, gap - .022) : i > 11 ? gap + .04 : gap;
    if (i < 15) k.push([t + gap / 2, lean(i % 2 ? RUN_MID_BA : RUN_MID_AB, drive)]);
    t += gap;
  }
  k.push([t + .25, P(sym({ thigh: [-.2, 0, 0], shin: [.35, 0, 0], arm: [-.2, 0, .1], fore: [-.8, 0, 0] }), { torso: [.15, 0, 0], at: [0, -.03, 0] })], [t + 1.3, R0]);
  return k;
}

// ---------- swimming: a dive into freestyle ----------
function swimKeys() {
  const k = [], PR = Math.PI / 2, C = 1.35;   // C: one arm's full stroke
  const prone = (o) => P({ root: [PR, 0, 0], at: [0, .1, -.1], head: [-.35, 0, 0] }, o);
  k.push([0, R0], [.8, P(sym({ arm: [-2.95, 0, -.08], thigh: [-.25, 0, 0], shin: [.4, 0, 0] }), { torso: [.35, 0, 0], at: [0, -.12, 0] })]);
  k.push([1.6, prone(P(sym({ arm: [-3.05, 0, -.05] }), { "~water": 1 }))]);
  const start = 2.1, n = 4;
  for (let q = 0; q <= n * 4; q++) {   // quarter strokes
    const t = start + q * C / 4, thA = -Math.PI + q * PR, thB = -Math.PI + Math.max(0, q - 2) * PR;
    const elbow = th => { const c = ((th % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); return c > Math.PI * 1.1 && c < Math.PI * 1.9 ? -.75 : c > .2 && c < Math.PI - .2 ? -1.25 : -.15; };
    const roll = Math.sin(q * PR) * .5, kick = q % 2 ? .28 : -.28, breathe = q % 8 === 5 ? .95 : q % 8 === 6 ? .6 : 0;
    k.push([t, prone({ armA: [thA, 0, .05], armB: B([thB, 0, .05]), foreA: [elbow(thA), 0, 0], foreB: B([elbow(thB), 0, 0]),
      torso: [0, roll, 0], head: [-.35, breathe, 0], thighA: [kick, 0, 0], thighB: B([-kick, 0, 0]), shinA: [.25 + Math.max(0, kick), 0, 0], shinB: B([.25 + Math.max(0, -kick), 0, 0]) })]);
  }
  const end = start + n * C + .5, aEnd = -Math.PI + n * 4 * PR, bEnd = -Math.PI + (n * 4 - 2) * PR, turn = v => 2 * Math.PI * Math.round(v / (2 * Math.PI));
  k.push([end, prone({ armA: [aEnd, 0, -.05], armB: B([bEnd, 0, -.05]), head: [-.35, 0, 0] })]);
  // stand back up: each arm finishes on the nearest whole turn, so nothing spins round an extra time
  k.push([end + 1.1, P(sym({ thigh: [-.1, 0, 0], shin: [.2, 0, 0] }), { armA: [turn(aEnd), 0, .1], armB: B([turn(bEnd), 0, .1]), at: [0, .02, 0], "~water": 0 })]);
  k.push([end + 1.9, { armA: [turn(aEnd), 0, 0], armB: B([turn(bEnd), 0, 0]) }]);
  return k;
}

// ---------- javelin: run-up, withdrawal, crossover, throw ----------
const CARRY = { armA: [-.15, 0, 1.55], foreA: [0, 0, 1.45], prop: [-.1, 0, 0] };
const JAV = {
  runA: P(RUN_A, CARRY, { "~javelin": 1 }), runB: P(RUN_B, CARRY),
  draw: P({ torso: [-.05, 1.15, 0], head: [0, -1.0, 0], armA: [.35, 0, 1.45], foreA: [0, 0, .15], prop: [-.25, 0, 0], armB: B([-1.4, 0, .25]), foreB: B([-.4, 0, 0]),
    thighA: [-.4, 0, 0], shinA: [.5, 0, 0], thighB: B([.3, 0, 0]), shinB: B([.3, 0, 0]), at: [0, -.02, -.1] }),
  cross: P({ torso: [-.12, 1.1, 0], head: [0, -1.0, 0], armA: [.4, 0, 1.45], foreA: [0, 0, .15], prop: [-.3, 0, 0], armB: B([-1.4, 0, .3]), foreB: B([-.4, 0, 0]),
    thighA: [.35, 0, 0], shinA: [.6, 0, 0], thighB: B([-.6, 0, 0]), shinB: B([.25, 0, 0]), at: [0, -.06, .05] }),
  block: P({ torso: [-.25, .7, 0], head: [-.1, -.6, 0], armA: [.2, 0, 1.6], foreA: [0, 0, .3], prop: [-.35, 0, 0], armB: B([-.8, 0, .9]), foreB: B([-.9, 0, 0]),
    thighA: [.5, 0, 0], shinA: [.9, 0, 0], thighB: B([-.55, 0, 0]), shinB: B([0, 0, 0]), at: [0, -.1, .1] }),
  release: P({ torso: [.35, -.35, 0], head: [-.1, .2, 0], armA: [-2.55, 0, .3], foreA: [-.35, 0, 0], prop: [-.4, 0, 0], armB: B([-.2, 0, .5]), foreB: B([-1.4, 0, 0]),
    thighA: [-.1, 0, 0], shinA: [1.1, 0, 0], thighB: B([-.5, 0, 0]), shinB: B([.05, 0, 0]), at: [0, -.04, .2] }),
  follow: P({ torso: [.75, -.6, 0], head: [-.4, .4, 0], armA: [-1.0, 0, -.7], foreA: [-.4, 0, 0], prop: [0, 0, 0], armB: B([.3, 0, .4]), foreB: B([-1.2, 0, 0]),
    thighA: [-.9, 0, 0], shinA: [1.3, 0, 0], thighB: B([-.3, 0, 0]), shinB: B([.35, 0, 0]), at: [0, -.12, .32] }),
};
for (const [k, r] of [["draw", .55], ["cross", .55], ["block", .4], ["release", -.2], ["follow", -.35]]) JAV[k] = hips(JAV[k], r);
function javelinMove() {
  const keys = [[0, R0], [.9, P(CARRY, { "~javelin": 1 })], [1.4, P(CARRY, { "~javelin": 1 })]];
  let t = 1.6; for (let i = 0; i < 6; i++) { keys.push([t, i % 2 ? JAV.runB : JAV.runA]); t += .3; }
  keys.push([t + .25, JAV.draw], [t + .55, JAV.cross], [t + .8, JAV.block]);
  const rt = t + 1.08; keys.push([rt, P(JAV.release, { "~javelin": 1, "~jfly": 0 })], [rt + .02, P(JAV.release, { "~javelin": 0, "~jfly": 1 })]);
  keys.push([rt + .45, JAV.follow], [rt + 1.35, P(JAV.follow, { "~jfly": 0 })], [rt + 2.2, JAV.follow], [rt + 3.3, R0]);
  // the javelin doesn't swing with the arm: a thrower keeps it pointing down the runway, tip a little up on the run, then
  // raised to the release angle (the angle it flies at) from the withdrawal on, while the arm pulls through along it
  const ss = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const aim = t => { const a = .17 + (.45 - .17) * ss((t - (rt - 1.4)) / .6); return [0, Math.sin(a), Math.cos(a)]; };
  const aimW = t => ss(t / .9) * (1 - ss((t - rt) / .6));   // eased in as it's picked up, out after it's let go
  // it leaves the hand along its own line (the angle the wrist held it at) at 16 m/s, and its nose follows the arc down
  return { keys, aim, aimW, throw: { t0: rt, grip: [0, 0, 0], v: dirV(16, .45, 0), spin: 0 } };
}

// ---------- boxing: guard, jabs, crosses, hooks, a slip ----------
const GUARD = P({ thighB: B([-.42, 0, .14]), shinB: B([.4, 0, 0]), thighA: [.18, 0, .12], shinA: [.38, 0, 0] }, { at: [0, -.07, 0], torso: [.12, .4, 0], head: [.1, -.4, 0],
  armA: [-.5, 0, -.15], foreA: [-2.4, 0, 0], armB: B([-.8, 0, -.15]), foreB: B([-2.1, 0, 0]) });
const bob = (pose, y) => P(pose, { at: [pose.at[0], pose.at[1] + y, pose.at[2]] });
const BOX = {
  guard: GUARD, low: bob(GUARD, -.03),
  jab: P(GUARD, { torso: [.1, .65, 0], head: [.1, -.6, 0], armB: B([-1.52, 0, -.12]), foreB: B([-.05, 0, 0]), at: [0, -.07, .05] }),
  cross: P(GUARD, { root: [0, -.35, 0], torso: [.14, -.2, 0], head: [.1, .45, 0], armA: [-1.52, 0, -.22], foreA: [-.05, 0, 0], thighA: [.05, 0, -.05], shinA: [.55, 0, 0], at: [0, -.09, .08] }),
  hook: P(GUARD, { root: [0, -.2, 0], torso: [.1, -.2, 0], head: [.1, .35, 0], armB: B([-1.35, 0, .95]), foreB: B([-1.55, 0, 0]), at: [0, -.08, .03] }),
  upper: P(GUARD, { torso: [-.05, -.35, 0], head: [0, .3, 0], armA: [-.75, 0, -.1], foreA: [-2.0, 0, 0], at: [0, -.02, .04] }),
  dip: P(GUARD, { torso: [.35, .2, .3], head: [-.15, -.2, 0], at: [-.06, -.2, 0], thighA: [-.45, 0, .12], shinA: [.8, 0, 0], thighB: B([-.45, 0, .12]), shinB: B([.8, 0, 0]) }),
};
const boxSeq = ["guard", .7, "low", 1.0, "guard", 1.25, "jab", 1.4, "guard", 1.58, "jab", 1.72, "cross", 1.88, "guard", 2.15, "low", 2.4, "hook", 2.6, "guard", 2.85,
  "dip", 3.2, "guard", 3.5, "cross", 3.64, "hook", 3.86, "upper", 4.1, "guard", 4.38, "low", 4.65, "jab", 4.8, "guard", 4.95, "jab", 5.08, "cross", 5.24, "guard", 5.55];

// ---------- soccer: keepy-uppy, a knee, then a shot ----------
const SOC = {
  stand: P(sym({ thigh: [-.15, 0, 0], shin: [.3, 0, 0], arm: [-.25, 0, .35], fore: [-.6, 0, 0] }), { at: [0, -.04, 0], torso: [.15, 0, 0], head: [.45, 0, 0] }),
  touch: P(sym({ arm: [-.3, 0, .45], fore: [-.6, 0, 0] }), { thighA: [-.8, 0, 0], shinA: [.55, 0, 0], thighB: B([-.12, 0, 0]), shinB: B([.25, 0, 0]), at: [0, -.03, 0], torso: [.2, 0, 0], head: [.5, 0, 0] }),
  knee: P(sym({ arm: [-.3, 0, .5], fore: [-.6, 0, 0] }), { thighB: B([-1.45, 0, 0]), shinB: B([1.7, 0, 0]), thighA: [-.1, 0, 0], shinA: [.2, 0, 0], torso: [.12, 0, 0], head: [.6, 0, 0] }),
  back: P({ thighA: [.55, 0, 0], shinA: [1.7, 0, 0], thighB: B([-.35, 0, 0]), shinB: B([.4, 0, 0]), armA: [-.3, 0, .2], armB: B([-.2, 0, .9]), torso: [.1, .35, 0], head: [.5, -.2, 0], at: [-.04, -.06, -.1] }),
  strike: P({ thighA: [-1.05, 0, -.1], shinA: [.15, 0, 0], thighB: B([-.25, 0, 0]), shinB: B([.35, 0, 0]), armA: [-.1, 0, .6], armB: B([-.6, 0, .9]), torso: [-.15, -.35, 0], head: [.3, .2, 0], at: [-.03, -.04, .05] }),
  after: P({ thighA: [-1.3, 0, -.1], shinA: [.45, 0, 0], thighB: B([-.1, 0, 0]), shinB: B([.2, 0, 0]), armA: [-.2, 0, .5], armB: B([-.4, 0, .7]), torso: [-.2, -.45, 0], head: [-.1, .3, 0], at: [0, .02, .14] }),
};
SOC.back = hips(SOC.back, .2); SOC.strike = hips(SOC.strike, -.2); SOC.after = hips(SOC.after, -.25);
function soccerMove() {
  const foot = pose => add(where(pose, "shinA", FOOT_A), [0, .13, .06]), kneeB = add(where(SOC.knee, "thighB", [-.12, .485, 0]), [0, .14, .06]);
  const touch = foot(SOC.touch), ground = [.13, .11, .45];
  const keys = [[0, R0], [.8, SOC.stand]], hops = [];
  let t = 1.4;
  keys.push([t - .25, SOC.stand]); keys.push([t, SOC.touch]); hops.push([.8, ground, t, touch, .05]);
  for (let i = 0; i < 3; i++) { keys.push([t + .25, SOC.stand], [t + .7, SOC.stand], [t + .95, SOC.touch]); hops.push([t, touch, t + .95, touch, .75]); t += .95; }
  keys.push([t + .25, SOC.stand], [t + .7, SOC.knee]); hops.push([t, touch, t + .95, kneeB, .55]); t += .95;
  keys.push([t + .3, SOC.stand]); hops.push([t, kneeB, t + .85, ground, .5]); t += .85;
  keys.push([t + .35, SOC.stand], [t + .75, SOC.back], [t + .92, SOC.strike], [t + 1.15, SOC.after], [t + 2.2, P(SOC.after, { "~sball": 0 })], [t + 3.0, R0]);
  hops.push([t, ground, t + .92, ground, 0], [t + .92, ground, t + 2.0, [.5, .9, 6.5], .9]);
  keys[1][1] = P(SOC.stand, { "~sball": 1 });
  return { keys, hops, ballSpin: [[.8, [0, 0, 0]], [t + 2, [-40, 0, 0]]] };
}

// ---------- football: a quarterback's drop-back and throw ----------
const QB = {
  hold: P(sym({ thigh: [-.25, 0, .1], shin: [.45, 0, 0] }), { at: [0, -.06, 0], torso: [.25, 0, 0], head: [.1, 0, 0],
    armA: [-.85, 0, -.3], foreA: [-1.45, 0, 0], armB: B([-.85, 0, -.35]), foreB: B([-1.35, 0, 0]), prop: [0, 0, 0] }),
  drop: s => P({ at: [0, -.03, -.18 * s], torso: [.1, .3, 0], head: [0, -.3, 0], armA: [-.8, 0, -.25], foreA: [-1.5, 0, 0], armB: B([-.8, 0, -.3]), foreB: B([-1.4, 0, 0]) },
    s % 2 ? { thighA: [.35, 0, 0], shinA: [.5, 0, 0], thighB: B([-.4, 0, 0]), shinB: B([.4, 0, 0]) } : { thighB: B([.35, 0, 0]), shinB: B([.5, 0, 0]), thighA: [-.4, 0, 0], shinA: [.4, 0, 0] }),
  set: P({ at: [0, -.03, -.55], torso: [0, .85, 0], head: [0, -.85, 0], armA: [-.1, 0, 1.45], foreA: [0, 0, 1.55], prop: [-.3, 0, 0], armB: B([-1.35, 0, .2]), foreB: B([-.3, 0, 0]),
    thighA: [.2, 0, .15], shinA: [.35, 0, 0], thighB: B([-.3, 0, .1]), shinB: B([.2, 0, 0]) }),
  throw: P({ at: [0, -.05, -.4], torso: [.3, -.5, 0], head: [0, .4, 0], armA: [-2.45, 0, .35], foreA: [-.3, 0, 0], prop: [-.2, 0, 0], armB: B([-.3, 0, .3]), foreB: B([-1.3, 0, 0]),
    thighA: [.15, 0, 0], shinA: [.7, 0, 0], thighB: B([-.45, 0, 0]), shinB: B([.15, 0, 0]) }),
  follow: P({ at: [0, -.08, -.34], torso: [.55, -.7, 0], head: [-.25, .5, 0], armA: [-.8, 0, -.6], foreA: [-.3, 0, 0], armB: B([.1, 0, .35]), foreB: B([-1.1, 0, 0]),
    thighA: [-.2, 0, 0], shinA: [1.0, 0, 0], thighB: B([-.35, 0, 0]), shinB: B([.25, 0, 0]) }),
};
QB.set = hips(QB.set, .45); QB.throw = hips(QB.throw, -.3); QB.follow = hips(QB.follow, -.4);
function footballMove() {
  const keys = [[0, R0], [.9, P(QB.hold, { "~football": 1 })], [1.5, QB.hold], [1.8, QB.drop(1)], [2.1, QB.drop(2)], [2.4, QB.drop(3)], [2.75, QB.set], [3.5, QB.set]];
  const rt = 3.85; keys.push([rt, P(QB.throw, { "~football": 1, "~ffly": 0 })], [rt + .02, P(QB.throw, { "~football": 0, "~ffly": 1 })], [rt + .4, QB.follow],
    [rt + .95, P(QB.follow, { "~ffly": 0 })], [rt + 2.1, QB.follow], [rt + 3.1, R0]);
  // a real pass: out of the hand at 12 m/s, 17° up, a tight spiral (7 turns a second), nose following its path
  return { keys, throw: { t0: rt, grip: [-.055, -.045, .05], v: dirV(12, .3, .015), spin: 44 } };
}

// ---------- tennis: forehand, backhand, serve ----------
const TEN = {
  ready: P(sym({ thigh: [-.35, 0, .12], shin: [.6, 0, 0] }), { at: [0, -.1, 0], torso: [.3, 0, 0], head: [-.15, 0, 0],
    armA: [-.75, 0, -.25], foreA: [-.9, 0, 0], armB: B([-.75, 0, -.4]), foreB: B([-1.05, 0, 0]), prop: [-1.0, 0, 0] }),
  fhBack: P(sym({ thigh: [-.3, 0, .15], shin: [.5, 0, 0] }), { at: [.04, -.08, 0], torso: [.15, 1.15, 0], head: [0, -1.0, 0],
    armA: [-.35, 0, 1.0], foreA: [-.6, 0, 0], prop: [-1.1, 0, 0], armB: B([-1.35, 0, -.5]), foreB: B([-.4, 0, 0]) }),
  fhHit: P(sym({ thigh: [-.3, 0, .15], shin: [.45, 0, 0] }), { at: [0, -.07, .05], torso: [.15, .05, 0], head: [0, 0, 0],
    armA: [-1.3, 0, .55], foreA: [-.3, 0, 0], prop: [-1.35, 0, 0], armB: B([-.9, 0, .4]), foreB: B([-.6, 0, 0]) }),
  fhFollow: P(sym({ thigh: [-.25, 0, .15], shin: [.4, 0, 0] }), { shinA: [.8, 0, 0], at: [-.03, -.06, .07], torso: [.1, -1.0, 0], head: [0, .8, 0],
    armA: [-2.1, 0, -.95], foreA: [-1.5, 0, 0], prop: [-1.0, 0, 0], armB: B([-.6, 0, .3]), foreB: B([-1.2, 0, 0]) }),
  bhBack: P(sym({ thigh: [-.3, 0, .15], shin: [.5, 0, 0] }), { at: [-.04, -.08, 0], torso: [.2, -1.2, 0], head: [0, 1.0, 0],
    armA: [-1.0, 0, -1.15], foreA: [-.5, 0, 0], prop: [-1.2, 0, 0], armB: B([-1.05, 0, -.55]), foreB: B([-1.3, 0, 0]) }),
  bhHit: P(sym({ thigh: [-.3, 0, .15], shin: [.45, 0, 0] }), { at: [0, -.07, .05], torso: [.15, -.25, 0], head: [0, .2, 0],
    armA: [-1.4, 0, -.15], foreA: [-.05, 0, 0], prop: [-1.4, 0, 0], armB: B([-.4, 0, .5]), foreB: B([-.5, 0, 0]) }),
  bhFollow: P(sym({ thigh: [-.25, 0, .15], shin: [.4, 0, 0] }), { at: [.03, -.05, .07], torso: [.1, .45, 0], head: [0, -.4, 0],
    armA: [-2.4, 0, .85], foreA: [-.2, 0, 0], prop: [-.8, 0, 0], armB: B([-.1, 0, .8]), foreB: B([-.4, 0, 0]) }),
  stance: P(sym({ thigh: [-.1, 0, .12], shin: [.15, 0, 0] }), { torso: [.05, .7, 0], head: [0, -.7, 0], armA: [-.6, 0, -.1], foreA: [-.6, 0, 0], prop: [-1.0, 0, 0],
    armB: B([-.6, 0, -.3]), foreB: B([-.8, 0, 0]) }),
  trophy: P(sym({ thigh: [-.35, 0, .12], shin: [.75, 0, 0] }), { at: [0, -.13, 0], torso: [-.3, .85, 0], head: [-.45, -.6, 0], armA: [-.2, 0, 1.55], foreA: [0, 0, 2.0], prop: [1.0, 0, 0],
    armB: B([-2.95, 0, .15]), foreB: B([0, 0, 0]) }),
  hit: P(sym({ thigh: [0, 0, .08], shin: [.05, 0, 0] }), { at: [0, .1, .12], torso: [.15, -.1, 0], head: [-.55, 0, 0], armA: [-3.0, 0, .15], foreA: [-.05, 0, 0], prop: [-.2, 0, 0],
    armB: B([-1.0, 0, -.2]), foreB: B([-1.1, 0, 0]) }),
  finish: P(sym({ thigh: [-.3, 0, .1], shin: [.5, 0, 0] }), { shinA: [1.1, 0, 0], at: [-.02, -.08, .25], torso: [.55, -.6, 0], head: [-.3, .5, 0], armA: [-.8, 0, -1.0], foreA: [-.4, 0, 0], prop: [-.6, 0, 0],
    armB: B([-.4, 0, .4]), foreB: B([-1.2, 0, 0]) }),
};
TEN.fhBack = hips(TEN.fhBack, .45); TEN.fhFollow = hips(TEN.fhFollow, -.4); TEN.bhBack = hips(TEN.bhBack, -.45); TEN.bhFollow = hips(TEN.bhFollow, .25); TEN.trophy = hips(TEN.trophy, .4); TEN.finish = hips(TEN.finish, -.3);
function tennisMove() {
  const keys = [[0, R0], [.8, TEN.ready], [1.05, bob(TEN.ready, .05)], [1.25, TEN.ready], [1.8, TEN.fhBack], [2.15, TEN.fhHit], [2.45, TEN.fhFollow], [3.1, TEN.ready],
    [3.3, bob(TEN.ready, .05)], [3.5, TEN.ready], [4.05, TEN.bhBack], [4.4, TEN.bhHit], [4.7, TEN.bhFollow], [5.4, TEN.ready], [6.0, P(TEN.stance, { "~tball": 0 })],
    [6.4, P(TEN.stance, { "~tball": 1 })], [7.3, TEN.trophy], [7.7, TEN.hit], [8.05, TEN.finish], [8.9, P(TEN.finish, { "~tball": 0 })], [9.9, R0]];
  const handB = where(TEN.stance, "foreB", add(HAND_B, [.02, 0, .06])), head = where(TEN.hit, "prop", add(HAND_A, [0, -.47, 0]));
  return { keys, hops: [[6.4, handB, 7.1, add(head, [0, .25, 0]), 0], [7.1, add(head, [0, .25, 0]), 7.7, head, 0], [7.7, head, 8.7, add(head, [.3, -1.9, 6]), .15]] };
}

// a move: keyframes [time (s), pose]; it starts and ends at rest. props: held the whole time (fading in and out);
// "~name" channels time the others. hops: [t0, from, t1, to, height] flights for the ball bone. face: the angle it
// reads best from (the figure turns there); dist: how far back the camera sits for it.
export const MOVES = [
  { name: "baseball", props: ["bat"], face: .15, keys: [[0, R0], [.9, BAT.stance], [1.8, BAT.stance], [2.4, BAT.load], [2.62, BAT.swing], [2.9, BAT.follow], [3.9, BAT.follow], [5, R0]] },
  { name: "golf", props: ["club"], face: -.15, keys: [[0, R0], [1, GOLF.address], [1.8, GOLF.address], [3, GOLF.top], [3.4, GOLF.top], [3.72, GOLF.impact], [4.05, GOLF.finish], [5.1, GOLF.finish], [6.2, R0]] },
  { name: "armstretch", face: 0, keys: [[0, R0], [1.1, ST.reach], [2, ST.reach], [3, ST.bendB], [4, ST.bendB], [5, ST.bendA], [6, ST.bendA], [7, ST.reach], [8, R0], [8.8, ST.crossA], [10, ST.crossA], [10.8, ST.crossB], [12, ST.crossB], [13, R0]] },
  { name: "legstretch", face: .7, keys: [[0, R0], [1.1, LEG.quadA], [2.8, LEG.quadA], [3.6, R0], [4.4, LEG.quadB], [6.1, LEG.quadB], [7.1, R0], [8.3, LEG.fold], [10, LEG.fold], [11.2, R0], [12.2, LEG.lungeA], [13.4, LEG.lungeA], [14.6, LEG.lungeB], [15.8, LEG.lungeB], [17, R0]] },
  { name: "pullup", air: true, props: ["bar"], face: .1, keys: [[0, R0], [1, PULL.hang], [1.6, PULL.hang], [2.5, PULL.top], [2.9, PULL.top], [3.8, PULL.hang], [4.1, PULL.hang], [5, PULL.top], [5.4, PULL.top], [6.3, PULL.hang], [6.6, PULL.hang], [7.5, PULL.top], [7.9, PULL.top], [8.9, PULL.hang], [9.3, PULL.hang], [10.3, R0]] },
  { name: "squat", spine: .15, face: .55, keys: [[0, R0], [1.2, SQ.down], [1.6, SQ.down], [2.6, R0], [3.8, SQ.down], [4.2, SQ.down], [5.2, R0], [6.4, SQ.down], [6.8, SQ.down], [7.8, R0]] },
  { name: "deadlift", spine: .08, stiff: true, face: 1.05, tool: { mid: true }, keys: deadliftKeys() },
  { name: "backsquat", spine: .1, stiff: true, face: .7, keys: backSquatKeys() },
  { name: "track", fist: .4, face: 1.15, keys: trackKeys() },
  { name: "swimming", air: true, water: true, face: .6, dist: 6.2, keys: swimKeys() },
  { name: "javelin", face: 1.0, dist: 6, ...javelinMove() },
  { name: "boxing", props: ["gloves"], face: .3, keys: (() => { const k = [[0, R0]]; for (let i = 0; i < boxSeq.length; i += 2) k.push([boxSeq[i + 1] * 1.25, BOX[boxSeq[i]]]); k.push([7.9, R0]); return k; })() },
  { name: "soccer", face: .55, ...soccerMove() },
  { name: "football", face: 1.3, dist: 5.6, ...footballMove() },
  { name: "tennis", props: ["racket"], face: .25, ...tennisMove() },
  ...sportMoves({ P, sym, B, hips, R0, add, where, mirrorPose, bob, lean, HAND_A, HAND_B, FOOT_A, FOOT_B, HEEL, TOE, BONE, dirV, matrices, enrich, apply,
    RUN_A, RUN_B, RUN_MID_AB, RUN_MID_BA, GUARD, BOX }),
];
export const duration = m => m.keys[m.keys.length - 1][0];

// ---------- smooth motion: monotone cubic splines through the keys ----------
// (Fritsch-Carlson: it flows through each key without stopping, never overshoots, and a held pose stays still)
function tangents(T, v) {
  const n = v.length, s = [], d = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) s.push((v[i + 1] - v[i]) / (T[i + 1] - T[i]));
  for (let i = 1; i < n - 1; i++) {
    const h0 = T[i] - T[i - 1], h1 = T[i + 1] - T[i], flat = 1e-4;
    if (Math.abs(s[i - 1]) < flat || Math.abs(s[i]) < flat) continue;   // a held pose stays held
    if (s[i - 1] * s[i] < 0) {   // a turnaround: carry a little momentum through it instead of stopping dead
      d[i] = (.5) * (h1 * s[i - 1] + h0 * s[i]) / (h0 + h1); continue;
    }
    const w1 = 2 * h1 + h0, w2 = h1 + 2 * h0;
    d[i] = (w1 + w2) / (w1 / s[i - 1] + w2 / s[i]);
  }
  return d;   // the ends stay 0: a move starts and finishes at rest, still
}
const seg = (T, t) => { let i = 0; while (i < T.length - 2 && t >= T[i + 1]) i++; return i; };
function herm(T, v, d, i, t) {
  const h = T[i + 1] - T[i], x = Math.max(0, Math.min(1, (t - T[i]) / h)), x2 = x * x, x3 = x2 * x;
  return (2 * x3 - 3 * x2 + 1) * v[i] + (x3 - 2 * x2 + x) * h * d[i] + (-2 * x3 + 3 * x2) * v[i + 1] + (x3 - x2) * h * d[i + 1];
}
function compile(m) {
  if (m._c) return m._c;
  const T = m.keys.map(k => k[0]), names = new Set(), ch = {}, vis = {};
  for (const [, p] of m.keys) for (const n in p) names.add(n);
  for (const n of names) {
    if (n[0] === "~") { let last = 0; vis[n.slice(1)] = m.keys.map(([, p]) => (last = p[n] !== undefined ? p[n] : last)); continue; }
    ch[n] = [0, 1, 2].map(c => { const v = m.keys.map(([, p]) => (p[n] || [0, 0, 0])[c]); return { v, d: tangents(T, v) }; });
  }
  if (m.ballSpin) { const t = m.ballSpin.map(k => k[0]); m._spin = [0, 1, 2].map(c => { const v = m.ballSpin.map(k => k[1][c]); return { t, v, d: tangents(t, v) }; }); }
  return (m._c = { T, ch, vis });
}
// follow-through: hands, feet, the head and whatever is held trail their parents by a beat
// (a kinetic chain: hips lead, then the trunk, the upper arms, the forearms, the hands and what they hold)
const LAG = { torso: .02, armA: .035, armB: .035, foreA: .07, foreB: .07, prop: .1, head: .1, shinA: .05, shinB: .05 };
// the body is never quite still: breathing, a weight that drifts, a head that looks about, hands that settle;
// smooth sums of sines (amplitude in radians, frequencies in Hz that never line up), strongest when the move is still
const ALIVE = {
  torso: [[.029, .368, .432], [.036, .176, .272], [.021, .208, .112]],
  head: [[.046, .304, .496], [.065, .144, .224], [.033, .192, .336]],
  armA: [[.052, .224, .368], [.026, .16, .304], [.039, .272, .176]], armB: [[.052, .24, .336], [.026, .192, .288], [.039, .256, .208]],
  foreA: [[.065, .288, .416], [0, 0, 0], [0, 0, 0]], foreB: [[.065, .32, .384], [0, 0, 0], [0, 0, 0]],
  root: [[0, 0, 0], [.039, .112, .192], [.016, .16, .24]],
};
const PH = n => [...n].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 1000 / 159;
function alive(amp, f1, f2, t, ph) { return amp * (.6 * Math.sin(2 * Math.PI * f1 * t + ph) + .4 * Math.sin(2 * Math.PI * f2 * t + 2.3 * ph + 1.1)); }
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// a launch velocity: speed (m/s), angle up from level, a slight turn to the side (both radians), heading +z
function dirV(sp, up, side) { return [sp * Math.cos(up) * Math.sin(side), sp * Math.sin(up), sp * Math.cos(up) * Math.cos(side)]; }
// a throw: from wherever the hand really is at the release (the pose there, follow-through and all), then a real
// projectile: x = x0 + v t + g t^2 / 2, stopping where it would reach the ground; its long axis (+z) follows its path
// and it spins about that axis
const G = 9.81;
function throwAt(m, t) {
  const T = m.throw, bn = T.bone || "prop";
  const x0 = T._x0 || (T._x0 = add(apply(matrices(poseAt(m, T.t0, 1, true, !LEG_BONE.test(bn)))[BONE[bn]], T.pt || add(HAND_A, T.grip)), T.off || [0, 0, 0])), v = T.v;
  const land = T._land || (T._land = (v[1] + Math.sqrt(v[1] * v[1] + 2 * G * (x0[1] - .05))) / G);
  const s = Math.max(0, Math.min(land, t - T.t0)), vy = v[1] - G * s, sp = Math.hypot(v[0], vy, v[2]);
  const pos = [x0[0] + v[0] * s, x0[1] + v[1] * s - G * s * s / 2, x0[2] + v[2] * s];
  const y = Math.asin(v[0] / sp), x = Math.atan2(-vy, v[2]);
  return { pos, rot: [x, y, (T.spin || 0) * s] };
}
// a hop's end can be a point on a bone ({ bone, pt, off }: pt in rest coordinates, then off added in the world): it's
// where that point really is at that moment of the move (the smoothed pose, not the key), worked out once
const LEG_BONE = /^(thigh|shin|foot)/;
function spot(m, e, t) {
  if (Array.isArray(e)) return e;
  const c = e._c || (e._c = {}), k = t.toFixed(4);
  // (the foot lock only moves the legs, so a point on anything else is found without it)
  return c[k] || (c[k] = add(apply(matrices(poseAt(m, t, 1, true, !LEG_BONE.test(e.bone)))[BONE[e.bone]], e.pt), e.off || [0, 0, 0]));
}
// a two-handed tool rides the "tool" bone: its origin at hand A's grip, its x axis from hand B's grip to hand A's,
// its z axis toward the body's front (rolled about x by tool.roll); tool.mid puts the origin halfway between the grips
// (a barbell, built about its centre)
function toolAt(m, p) {
  const M = matrices(p), T = m.tool, a = apply(M[BONE.handA], T.a || HAND_A), b = apply(M[BONE.handB], T.b || HAND_B);
  const n = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); }, x = n(a.map((v, i) => v - b[i]));
  const f = [M[0][8], M[0][9], M[0][10]], d = f[0] * x[0] + f[1] * x[1] + f[2] * x[2];
  let z = n(f.map((v, i) => v - d * x[i])), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
  if (T.roll) { const c = Math.cos(T.roll), s = Math.sin(T.roll), y2 = y.map((v, i) => c * v + s * z[i]); z = z.map((v, i) => c * v - s * y[i]); y = y2; }
  p.tool = eulerXYZ([0, 1, 2].map(r => [x[r], y[r], z[r]])); p.toolAt = T.mid ? a.map((v, i) => (v + b[i]) / 2) : a;
}
// where the ball is: on a hop it flies a real arc (straight across, a parabola up and down)
function ballAt(m, t) {
  const H = m.hops; if (!H) return null;
  let h = H[0]; for (const x of H) if (t >= x[0]) h = x;
  const [t0, a0, t1, b0, ht] = h, k = Math.max(0, Math.min(1, (t - t0) / (t1 - t0))), a = spot(m, a0, t0), b = spot(m, b0, t1);
  const lift = Math.max(a[1], b[1]) + ht - (a[1] + b[1]) / 2;   // the arc tops out ht above the higher end
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + (ht ? 4 * lift * k * (1 - k) : 0), a[2] + (b[2] - a[2]) * k];
}
// the pose of move m at time t (s), scaled by amt (0 = rest, 1 = the full move)
// fluid motion: each channel is the spline averaged over a short window of time around t (a Gaussian blur in time),
// so keys melt into one another instead of easing in and out of each one; the body's core moves with more weight
// (a wider window) than the hands. The window closes at the very start and end, so a move still starts and ends at rest.
// (21 taps over ±2.4 sigma: fine enough that the blur leaves no steps of its own in the acceleration)
const TAPS = [...Array(21)].map((_, k, a) => -2.4 + 4.8 * k / (a.length - 1)), TAPW = (() => { const w = TAPS.map(x => Math.exp(-x * x / 2)), s = w.reduce((a, b) => a + b); return w.map(x => x / s); })();
const SIG_K = 1.3;   // overall width of the blur
const SIGMA = { at: .1, root: .1, torso: .09, head: .08, thighA: .07, thighB: .07, shinA: .06, shinB: .06, armA: .065, armB: .065, foreA: .055, foreB: .055, prop: .05 };
// (points that touch the ground first, each with how far its surface sits below it: heels and toes, the hands, knees,
// elbows, the seat and the head)
const GROUND_PTS = [["footA", HEEL.A, .015], ["footA", TOE.A, .015], ["footB", HEEL.B, .015], ["footB", TOE.B, .015],
  ["handA", [.386, .80, .05], .03], ["handB", [-.386, .80, .05], .03], ["shinA", [.12, .485, .03], .055], ["shinB", [-.12, .485, .03], .055],
  ["foreA", [.32, 1.15, 0], .045], ["foreB", [-.32, 1.15, 0], .045], ["root", [0, .86, -.05], .1], ["head", [0, 1.72, 0], .11]];
export function poseAt(m, t, amt = 1, noBall = false, raw = false) {
  const { T, ch } = compile(m), p = {}, end = T[T.length - 1];
  // (both ramps are smootherstep curves, so neither puts a kink into the motion where it starts or stops)
  const ss = x => { x = Math.max(0, Math.min(1, x)); return x * x * x * (x * (6 * x - 15) + 10); };
  const lagK = ss((end - t) / (1));   // the trail closes up as the move comes home
  const edge = ss(Math.min(t, end - t) / (.8));
  for (const n in ch) {
    const t0 = t - (LAG[n] || 0) * lagK, sg = (SIGMA[n] || .06) * SIG_K * edge, acc = [0, 0, 0];
    for (let k = 0; k < TAPS.length; k++) {
      const tt = Math.max(0, Math.min(end, t0 + TAPS[k] * sg)), i = seg(T, tt), w = TAPW[k];
      for (let c = 0; c < 3; c++) acc[c] += w * herm(T, ch[n][c].v, ch[n][c].d, i, tt);
    }
    p[n] = acc;
  }
  // (always on but gentle; the keyed motion carries it, and in a hold it is all that moves)
  const lifeK = edge * .75 * (m.calm ?? 1);
  if (lifeK > 0) {
    // (while the arms are posed as mirror images they drift as mirror images, so a symmetric stretch stays symmetric)
    if (!m._symK) m._symK = m.keys.map(([, k]) => +["arm", "fore"].every(b => { const a = k[b + "A"] || [0, 0, 0], q = k[b + "B"] || [0, 0, 0]; return Math.abs(a[0] - q[0]) + Math.abs(a[1] + q[1]) + Math.abs(a[2] + q[2]) < 1e-6; }));
    const si = seg(T, t), sk = m._symK, su = T[si + 1] > T[si] ? ss((t - T[si]) / (T[si + 1] - T[si])) : 0;
    const tw = sk[si] + ((sk[si + 1] ?? sk[si]) - sk[si]) * su, base = m.name || "";
    const nz = (n, c) => { const A = ALIVE[n][c]; return A[0] ? lifeK * alive(A[0], A[1], A[2], t, PH(n + base) + c * 1.7) : 0; };
    for (const n in ALIVE) {
      const v = p[n] || [0, 0, 0], tn = /^(arm|fore)B$/.test(n) ? n.slice(0, -1) + "A" : null;
      // (and the trunk then only breathes: a sideways sway or twist would break the mirror)
      const side = (n === "torso" || n === "root") ? 1 - tw : 1;
      p[n] = v.map((x, c) => x + (c && !tn ? side : 1) * (tn ? tw * (c ? -1 : 1) * nz(tn, c) + (1 - tw) * nz(n, c) : nz(n, c)));
    }
  }

  if (edge > 0) {
    // soft joint limits: an elbow is never locked quite straight, nor a standing knee
    const smin = (x, c, k) => c - ((c - x) + Math.sqrt((c - x) * (c - x) + k * k)) / 2;
    for (const n of ["foreA", "foreB"]) if (p[n]) { const x = p[n][0]; p[n][0] = x + edge * (smin(x, -.14, .12) - x); }
    for (const n of ["shinA", "shinB"]) if (p[n] && !m.air) { const x = p[n][0]; p[n][0] = x + edge * (-smin(-x, -.06, .08) - x); }
    // the eyes stay level: the head takes back part of a sideways lean of the trunk
    if (!m.air && p.head && p.torso) p.head[2] -= edge * .35 * (p.torso[2] + (p.root ? p.root[2] : 0));
  }
  enrich(p, m, ss(Math.min(t, end - t) / .8));
  // the ground: if a foot would sink through the floor, the whole body rises by that much (moves in the air skip it)
  if (!m.air) {
    // (the lowest of each foot's heel and toe; a soft minimum of the two feet, so the hand-over doesn't jolt)
    const M = matrices(p), lowF = sd => Math.min(apply(M[BONE["foot" + sd]], HEEL[sd])[1], apply(M[BONE["foot" + sd]], TOE[sd])[1]) + FOOT_A[1] - HEEL.A[1];
    const fa = lowF("A"), fb = lowF("B"), k = .008;
    const low = Math.min(fa, fb) - k * Math.log(Math.exp(-Math.abs(fa - fb) / k) + 1) + k * Math.LN2, dip = FOOT_A[1] - low;
    // (eased in over the first 2.4 cm, so a foot settles onto the floor instead of striking it)
    const K = .012, lift = dip <= 0 ? 0 : dip < 2 * K ? dip * dip / (4 * K) : dip - K;
    if (lift > 0) { const a = p.at || [0, 0, 0]; p.at = [a[0], a[1] + lift, a[2]]; }
  }
  // the ground for moves in the air (a handstand, a hang, a jump, the bike) and for any move a hand, knee or head would
  // push into: whatever part is lowest never goes through the floor (moves on or in water skip it)
  if (!m.water) {
    const M = matrices(p); let low = 9;
    for (const [b, v, r] of GROUND_PTS) { if (!m.air && /^foot/.test(b)) continue; const y = apply(M[BONE[b]], v)[1] - r; if (y < low) low = y; }
    const K = .012, dip = -low, lift = dip <= 0 ? 0 : dip < 2 * K ? dip * dip / (4 * K) : dip - K;
    if (lift > 0) { const a = p.at || [0, 0, 0]; p.at = [a[0], a[1] + lift, a[2]]; }
  }
  // standing on a board (m.deck: the deck's top above the board's origin and its half length and width): a foot over
  // the deck stands on it, so the body rises by the deck's height, and a foot off it (the pushing foot) still reaches
  // the ground. How "over" a foot is fades across the deck's edge, so stepping on and off doesn't jolt
  let deckB = null;
  if (m.deck && !noBall) {
    const D = m.deck, b = deckB = D.follow ? boardAt(m, t, p) : ballAt(m, t) || [0, 0, 0], top = b[1] + D.h, M = matrices(p), R = M[BONE.root];
    const F = ["A", "B"].map(sd => {
      const Fm = M[BONE["foot" + sd]], h = apply(Fm, HEEL[sd]), q = apply(Fm, TOE[sd]), cx = (h[0] + q[0]) / 2 - b[0], cz = (h[2] + q[2]) / 2 - b[2];
      const w = sm((D.x - Math.abs(cx)) / .05) * sm((D.z - Math.abs(cz)) / .05);
      return { sd, w, d: top - (Math.min(h[1], q[1]) - HEEL.A[1]) };
    });
    let need = Math.max(0, ...F.map(f => f.w * f.d));
    // (a board that follows the rider: while the back foot is off the deck, pushing, the body settles, down as well as
    // up, until the front foot stands on the deck, and the pushing knee bends to keep its foot on the ground)
    if (D.follow) need += (F[0].d - need) * (1 - F[1].w);
    need *= edge;   // (none at the move's ends, which start and end at rest)
    if (Math.abs(need) > 1e-4) {
      const keep = {}; for (const f of F) if (f.w < .999) keep[f.sd] = { an: ankleOf(R, f.sd, p["thigh" + f.sd] || [0, 0, 0], p["shin" + f.sd] || [0, 0, 0]), w: f.w };
      const a = p.at || [0, 0, 0]; p.at = [a[0], a[1] + need, a[2]];
      const R2 = matrices(p)[BONE.root];
      for (const sd in keep) { const { an, w } = keep[sd]; reachAnkle(p, R2, sd, [an[0], Math.max(an[1] + need * (D.follow ? 1 : w), BONES[FOOT_ROW[sd]].at[1]), an[2]]); }
      // (with a board that follows, a foot off the deck moves with the body, as posed, but never goes through the floor:
      // the push poses reach it down onto the ground, the recovery lifts it clear)
      // (the ankles again, for the legs as they now are: a foot that reached the ground sets down flat on it. A foot on
      // the deck keeps the angle it had, flat on the deck, which would otherwise read as raised off the floor. Blended by
      // how far over the deck each foot is, and done on every frame, so nothing switches between one frame and the next)
      if (D.follow) {
        const was = { A: p.footA.slice(), B: p.footB.slice() };
        feet(p, m, ss(Math.min(t, end - t) / .8));
        for (const f of F) p["foot" + f.sd] = p["foot" + f.sd].map((v, c) => v + (was[f.sd][c] - v) * f.w);
      }
    }
  }
  // planted feet stay put: a foot on the floor is pinned where it landed and the leg reaches for it
  // (not on skis, skates or a board, where a foot is meant to glide, nor in the air)
  if (!m.air && !m.glide && !raw && edge > 0) { m._t = t; lockFeet(m, p, edge); feet(p, m, ss(Math.min(t, end - t) / .8)); floorFeet(p); }
  if (m.aim) aimProp(m, t, p);
  if (m.tool) toolAt(m, p);
  if (!noBall) {
    // the ball: on its hops, riding a hand while held, then thrown (a throw takes over from its release on)
    const b = deckB || ballAt(m, t); if (b) p.ballAt = b;
    if (m._spin) { const S = m._spin, i = seg(S[0].t, t); p.ball = S.map(c => herm(c.t, c.v, c.d, i, Math.max(c.t[0], Math.min(c.t[c.t.length - 1], t)))); }
    if (m.hold) for (const [t0, t1, bone, pt, off] of m.hold) if (t >= t0 && t <= t1) p.ballAt = add(apply(matrices(p)[BONE[bone]], pt), off || [0, 0, 0]);
    if (m.throw && (!(m.hops || m.hold) || t >= m.throw.t0)) { const f = throwAt(m, t); p.ballAt = f.pos; if (!m._spin || m.throw.spin != null) p.ball = f.rot; }
  }
  if (!raw) grips(m, t, p);
  if (amt !== 1) for (const n in p) if (n !== "ballAt" && n !== "toolAt") p[n] = p[n].map(v => (n === "at" ? v : wrap(v)) * amt);
  return p;
}
// ---------- foot lock ----------
// A foot whose sole is on the floor shouldn't skate. Each move is sampled once: wherever a foot is down, that stretch
// of contact gets one spot on the floor (the mean of where the ankle wanders while down, so the corrections stay
// small). While the foot is down, the leg (hip and knee) is bent to put the ankle on that spot; the pinning eases in as
// the sole settles and out as it lifts, and lets go if the body has moved too far for the leg to follow.
const FOOT_ROW = { A: BONE.footA, B: BONE.footB };
function legM(R, sd, th, sh) {
  const a = BONES[BONE["thigh" + sd]].at, b = BONES[BONE["shin" + sd]].at;
  const T = mul(R, mul(trans(a[0], a[1], a[2]), mul(rotXYZ(th[0], th[1], th[2]), trans(-a[0], -a[1], -a[2]))));
  const S = mul(T, mul(trans(b[0], b[1], b[2]), mul(rotXYZ(sh[0], sh[1], sh[2]), trans(-b[0], -b[1], -b[2]))));
  return S;
}
const ankleOf = (R, sd, th, sh) => apply(legM(R, sd, th, sh), BONES[FOOT_ROW[sd]].at);
// how planted a foot is (1 = sole flat on the floor), from how high the lower of its heel and toe is
function downness(M, sd) {
  const F = M[FOOT_ROW[sd]], y = Math.min(apply(F, HEEL[sd])[1], apply(F, TOE[sd])[1]) - HEEL.A[1];
  return 1 - sm((y - .008) / .06);
}
// (built as the move plays, a little ahead of the time asked for, so no single frame pays for the whole move)
const LOCK_DT = 1 / 60, LOCK_SG = .07 / LOCK_DT, LOCK_R = Math.ceil(3 * LOCK_SG);
const LOCK_G = [...Array(2 * LOCK_R + 1)].map((_, k) => Math.exp(-((k - LOCK_R) ** 2) / (2 * LOCK_SG * LOCK_SG)));
function plants(m, t) {
  const end = duration(m), dt = LOCK_DT, P = m._plants || (m._plants = { dt, n: Math.floor(end / dt + 1e-9) + 2, S: [],
    A: { V: [], wr: [], lr: [], x: [], z: [], w: [], lift: [] }, B: { V: [], wr: [], lr: [], x: [], z: [], w: [], lift: [] } });
  const n = P.n, S = P.S, need = Math.min(n - 1, Math.floor(Math.max(0, t) / dt) + 3), R = LOCK_R;
  if (P.A.x.length > need) return P;
  while (S.length < Math.min(n, need + R + 2)) {
    const M = matrices(poseAt(m, Math.min(end, S.length * dt), 1, true, true));
    S.push(["A", "B"].map(sd => [downness(M, sd), apply(M[BONE["shin" + sd]], BONES[FOOT_ROW[sd]].at)]));
  }
  ["A", "B"].forEach((sd, j) => {
    const o = P[sd];
    // (how fast the ankle is carried along the floor: a foot dragged that fast is really taking a step)
    while (o.V.length < S.length && (o.V.length + 1 < S.length || S.length === n)) {
      const i = o.V.length, a = S[Math.max(0, i - 1)][j][1], b = S[Math.min(n - 1, i + 1)][j][1];
      o.V.push(Math.hypot(b[0] - a[0], b[2] - a[2]) / (2 * dt)); o.wr.push(S[i][j][0]); o.lr.push(.045 * sm((o.V[i] - .3) / .7) * S[i][j][0]);
    }
    // where the foot is pinned, as a sticky follower of the ankle: free, it keeps up with the ankle; planted, it stays
    // where it is; and if the body pulls too far away for the leg, or drags the foot along fast, it lets go and follows
    while (o.x.length <= need) {
      const i = o.x.length;
      if (!i) { o.ax = S[0][j][1][0]; o.az = S[0][j][1][2]; }
      else for (let k = 1; k <= 4; k++) {
        const u = k / 4, P0 = S[i - 1][j], P1 = S[i][j], w = P0[0] + (P1[0] - P0[0]) * u;
        const rx = P0[1][0] + (P1[1][0] - P0[1][0]) * u, rz = P0[1][2] + (P1[1][2] - P0[1][2]) * u, d = Math.hypot(rx - o.ax, rz - o.az);
        const v = o.V[i - 1] + (o.V[i] - o.V[i - 1]) * u;
        const rate = 40 * (1 - w) * (1 - w) + 40 * sm((d - .1) / .15) + 40 * sm((v - .4) / .6), f = 1 - Math.exp(-rate * dt / 4);
        o.ax += (rx - o.ax) * f; o.az += (rz - o.az) * f;
      }
      o.x.push(o.ax); o.z.push(o.az);
      // (the grip itself eases on and off over a fraction of a second, so a lifting foot is let go gently)
      let gw = 0, gl = 0, gs = 0;
      for (let k = -R; k <= R; k++) { const g = LOCK_G[k + R], q = Math.max(0, Math.min(n - 1, i + k)); gw += g * o.wr[q]; gl += g * o.lr[q]; gs += g; }
      o.w.push(gw / gs); o.lift.push(gl / gs);
    }
  });
  return P;
}
// a sampled track at any time, smoothly (Catmull-Rom through the samples)
function track(W, P, t) {
  const n = P.n, x = t / P.dt, i = Math.max(0, Math.min(n - 2, Math.floor(x))), u = Math.max(0, Math.min(1, x - i));
  const p0 = W[Math.max(0, i - 1)], p1 = W[i], p2 = W[i + 1], p3 = W[Math.min(n - 1, i + 2)];
  return .5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (-p0 + 3 * p1 - 3 * p2 + p3) * u * u * u);
}
// a planted foot never tips its toe or heel through the floor (where the ankle's range stops it lying flat, the foot
// turns at the ankle until its lowest point rests on the floor): two Newton steps on the foot's pitch
function floorFeet(p) {
  for (const sd of ["A", "B"]) {
    const n = "foot" + sd; if (!p[n]) continue;
    let first = -1;
    for (let it = 0; it < 2; it++) {
      const ends = q => { const F = matrices(q)[BONE[n]]; return [apply(F, HEEL[sd])[1], apply(F, TOE[sd])[1]]; };
      const e0 = ends(p), lo = e0[0] < e0[1] ? 0 : 1;
      if (first >= 0 && lo !== first) break;   // (once the other end is the lower, the foot is as flat as it can go)
      first = lo;
      const need = Math.min(HEEL.A[1] - e0[lo], e0[1 - lo] - e0[lo]);   // (never past flat)
      if (need <= .001) break;
      const h = .02, d = (ends({ ...p, [n]: [p[n][0] + h, p[n][1], p[n][2]] })[lo] - e0[lo]) / h;
      if (Math.abs(d) < .06) break;
      p[n] = [p[n][0] + Math.max(-.3, Math.min(.3, need / d)), p[n][1], p[n][2]];
    }
  }
}
function lockFeet(m, p, edge) {
  const t = m._t, P = plants(m, t), M = matrices(p), R = M[BONE.root];
  for (const sd of ["A", "B"]) {
    const o = P[sd], th = (p["thigh" + sd] || [0, 0, 0]).slice(), sh = (p["shin" + sd] || [0, 0, 0]).slice();
    const an = ankleOf(R, sd, th, sh), w = edge * sm((track(o.w, P, t) - .05) / .6);
    const c = { x: track(o.x, P, t), z: track(o.z, P, t) };
    if (!(w > 1e-4)) continue;
    const goal = [an[0] + (c.x - an[0]) * w, an[1] + edge * track(o.lift, P, t), an[2] + (c.z - an[2]) * w];
    // (kept within the leg's reach, softly: a pin the leg can't reach would lock the knee straight)
    const ha = BONES[BONE["thigh" + sd]].at, hip = apply(R, ha), fa = BONES[FOOT_ROW[sd]].at, L = Math.hypot(ha[0] - fa[0], ha[1] - fa[1], ha[2] - fa[2]);
    const dRaw = Math.hypot(an[0] - hip[0], an[1] - hip[1], an[2] - hip[2]), dGoal = Math.hypot(goal[0] - hip[0], goal[1] - hip[1], goal[2] - hip[2]);
    const over = dGoal - Math.max(.95 * L, dRaw), dOk = over > 0 ? dGoal - over * over / (over + .03) : dGoal;
    for (let k = 0; k < 3; k++) goal[k] = hip[k] + (goal[k] - hip[k]) * dOk / dGoal;
    // damped Gauss-Newton on the hip's swing (forward, sideways) and the knee's bend
    const get = q => ankleOf(R, sd, [q[0], th[1], q[1]], [q[2], sh[1], sh[2]]);
    let q = [th[0], th[2], sh[0]];
    for (let it = 0; it < 4; it++) {
      const f = get(q), e = [goal[0] - f[0], goal[1] - f[1], goal[2] - f[2]];
      if (Math.hypot(...e) < 2e-4) break;
      const J = [0, 1, 2].map(j => { const d = q.slice(); d[j] += 1e-4; const g = get(d); return [(g[0] - f[0]) / 1e-4, (g[1] - f[1]) / 1e-4, (g[2] - f[2]) / 1e-4]; });
      // solve (JᵀJ + λI) dq = Jᵀe
      const A = [0, 1, 2].map(i => [0, 1, 2].map(j => J[i][0] * J[j][0] + J[i][1] * J[j][1] + J[i][2] * J[j][2] + (i === j ? 4e-3 : 0)));
      const bv = [0, 1, 2].map(i => J[i][0] * e[0] + J[i][1] * e[1] + J[i][2] * e[2]);
      const dq = solve3(A, bv), big = Math.max(...dq.map(Math.abs)), sc = big > .25 ? .25 / big : 1; q = q.map((v, i) => v + dq[i] * sc);
      q[2] = Math.max(.02, q[2]);   // a knee doesn't bend backwards
    }
    // (never more than a modest change to the leg: past that, the pin gives way rather than wrench the knee)
    const dev = Math.max(Math.abs(q[0] - th[0]), Math.abs(q[1] - th[2]), Math.abs(q[2] - sh[0])), give = dev > .5 ? .5 / dev : 1;
    q = [th[0] + (q[0] - th[0]) * give, th[2] + (q[1] - th[2]) * give, sh[0] + (q[2] - sh[0]) * give];
    p["thigh" + sd] = [q[0], th[1], q[1]]; p["shin" + sd] = [q[2], sh[1], sh[2]];
  }
}
// a board that stays under the rider (m.deck.follow): along the floor it keeps the front foot (A) over its front
// truck, follow.front ahead of the deck's centre; its height keeps the deck just under the lower foot (so it stays on
// the ground while the other foot pushes off it, and in an ollie it rises with both feet), never lower than the floor, nor so low that a tail tipped down by the pop
// (the board's turn about z, m.ballSpin) would go through it. Worked out from the pose before the body is set on it.
function boardAt(m, t, p) {
  const D = m.deck, M = matrices(p), mid = sd => { const F = M[BONE["foot" + sd]], h = apply(F, HEEL[sd]), q = apply(F, TOE[sd]);
    return [(h[0] + q[0]) / 2, Math.min(h[1], q[1]) - HEEL.A[1], (h[2] + q[2]) / 2]; };
  const a = mid("A"), b = mid("B"), x = a[0] - D.follow.front, z = a[2], k0 = .01;
  const sole = (a[1] + b[1] - Math.sqrt((a[1] - b[1]) ** 2 + k0 * k0)) / 2;   // (a soft minimum, so the hand-over doesn't jolt)
  let tilt = 0; if (m._spin) { const S = m._spin[2], i = seg(S.t, t); tilt = Math.abs(herm(S.t, S.v, S.d, i, Math.max(S.t[0], Math.min(S.t[S.t.length - 1], t)))); }
  const clear = D.tail * Math.sin(tilt), y = sole - D.h, k = .015;
  return [x, (clear + y + Math.sqrt((clear - y) ** 2 + k * k)) / 2 - k / 2, z];
}
// the leg reaches for an ankle position: damped Gauss-Newton on the hip's swing (forward, sideways) and the knee
function reachAnkle(p, R, sd, goal) {
  const th = (p["thigh" + sd] || [0, 0, 0]).slice(), sh = (p["shin" + sd] || [0, 0, 0]).slice();
  const get = q => ankleOf(R, sd, [q[0], th[1], q[1]], [q[2], sh[1], sh[2]]);
  { // (kept softly within the leg's reach, so an out-of-reach goal never snaps the knee straight)
    const ha = BONES[BONE["thigh" + sd]].at, hip = apply(R, ha), fa = BONES[FOOT_ROW[sd]].at, L = Math.hypot(ha[0] - fa[0], ha[1] - fa[1], ha[2] - fa[2]);
    const an = get([th[0], th[2], sh[0]]), dRaw = Math.hypot(an[0] - hip[0], an[1] - hip[1], an[2] - hip[2]), dGoal = Math.hypot(goal[0] - hip[0], goal[1] - hip[1], goal[2] - hip[2]);
    const over = dGoal - Math.max(.95 * L, dRaw), dOk = over > 0 ? dGoal - over * over / (over + .03) : dGoal;
    for (let k = 0; k < 3; k++) goal[k] = hip[k] + (goal[k] - hip[k]) * dOk / dGoal;
  }
  let q = [th[0], th[2], sh[0]];
  for (let it = 0; it < 10; it++) {
    const f = get(q), e = [goal[0] - f[0], goal[1] - f[1], goal[2] - f[2]];
    if (Math.hypot(...e) < 2e-4) break;
    const J = [0, 1, 2].map(j => { const d = q.slice(); d[j] += 1e-4; const g = get(d); return [(g[0] - f[0]) / 1e-4, (g[1] - f[1]) / 1e-4, (g[2] - f[2]) / 1e-4]; });
    const A = [0, 1, 2].map(i => [0, 1, 2].map(j => J[i][0] * J[j][0] + J[i][1] * J[j][1] + J[i][2] * J[j][2] + (i === j ? 4e-3 : 0)));
    const bv = [0, 1, 2].map(i => J[i][0] * e[0] + J[i][1] * e[1] + J[i][2] * e[2]);
    const dq = solve3(A, bv), big = Math.max(...dq.map(Math.abs)), sc = big > .25 ? .25 / big : 1; q = q.map((v, i) => v + dq[i] * sc);
    q[2] = Math.max(.02, q[2]);
  }
  p["thigh" + sd] = [q[0], th[1], q[1]]; p["shin" + sd] = [q[2], sh[1], sh[2]];
}
function solve3(A, b) {
  const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const D = det(A); if (Math.abs(D) < 1e-12) return [0, 0, 0];
  return [0, 1, 2].map(k => det(A.map((row, i) => row.map((v, j) => j === k ? b[i] : v))) / D);
}
// a held prop that keeps its own line in space (the javelin): turn the wrist so the prop's long axis (+z) points along
// m.aim(t), whatever the forearm is doing; blended in by m.aimW(t). Of the two wrist turns that point it
// there, the one nearer the keyed wrist is used (a pole has no up, so the other twist doesn't show)
function aimProp(m, t, p) {
  const w = m.aimW(t);
  if (!(w > 0)) return;
  const M = matrices(p)[BONE.foreA], d = m.aim(t), u = [0, 4, 8].map(c => M[c] * d[0] + M[c + 1] * d[1] + M[c + 2] * d[2]);
  const k = p.prop || [0, 0, 0], y = Math.asin(Math.max(-1, Math.min(1, u[0]))), x = Math.atan2(-u[1], u[2]);
  const alt = [wrap(x + Math.PI), Math.PI - y], near = (a, b) => Math.abs(wrap(a - b));
  const [ax, ay] = near(x, k[0]) + near(y, k[1]) <= near(alt[0], k[0]) + near(alt[1], k[1]) ? [x, y] : alt;
  p.prop = [k[0] + wrap(ax - k[0]) * w, k[1] + wrap(ay - k[1]) * w, k[2] * (1 - w)];
}
// how much each prop shows at time t (index = PROP id): held props fade in over the first .6 s and out over the last
// ---------- grips ----------
// how closed each hand is (0 relaxed, 1 a fist round a handle): whatever it holds, while it shows (so a hand closes
// as a bat appears and opens as it goes), a ball cupped while it is held (and let go with an opening hand at the
// throw), and fists for the moves that fight or sprint (m.fist). The relaxed curl itself is added by the figure.
const GRIP_A = { bat: 1, club: 1, racket: 1, brack: 1, paddle: 1, sqrack: 1, foil: 1, javelin: 1, barbell: 1, bbsq: 1, bar: 1, gloves: 1, dart: .7, disc: .55,
  skis: 1, kpaddle: 1, hstick: 1, lstick: 1, cue: .9, erg: 1, bike: .8, wall: .75, bowd: .6, stone: .6 };
const GRIP_B = { bowd: 1, bat: 1, club: 1, barbell: 1, bbsq: 1, bar: 1, gloves: 1, bow: 1, broom: 1, skis: 1, kpaddle: 1, hstick: 1, lstick: 1, cue: .6, erg: 1, bike: .8, wall: .75, mitt: .4 };
// how closed each hand's hold on its props is at t (visAt's rule, for just the gripped props)
function gripRaw(m, t) {
  const { T, vis } = compile(m), d = duration(m), env = Math.max(0, Math.min(1, t / .6, (d - t) / .6)), h = [0, 0];
  const take = (n, v) => { if (GRIP_A[n]) h[0] = Math.max(h[0], GRIP_A[n] * v); if (GRIP_B[n]) h[1] = Math.max(h[1], GRIP_B[n] * v); };
  for (const n of m.props || []) if (!(n in vis)) take(n, env);
  const i = seg(T, t), x = Math.max(0, Math.min(1, (t - T[i]) / (T[i + 1] - T[i])));
  for (const n in vis) if (GRIP_A[n] || GRIP_B[n]) { const v = vis[n]; take(n, Math.min(env * 4, v[i] + (v[i + 1] - v[i]) * x)); }
  return h;
}
export const RELAX = { fing: [0, 0, -.24], tip: [0, 0, -.34], thumb: [.14, 0, -.1] }, FIST = { fing: [0, 0, -1.45], tip: [0, 0, -1.35], thumb: [.75, 0, -.4] };
function grips(m, t, p) {
  // (a prop that blinks out at a release still lets the hand open over a beat: the grip is averaged over 0.3 s)
  const end = duration(m), fe = m.fist ? m.fist * sm(Math.min(t, end - t) / .6) : 0, g = [fe, fe, 0, 0];
  for (let k = -15; k <= 15; k++) { const w = (16 - Math.abs(k)) / 256, h = gripRaw(m, Math.max(0, Math.min(end, t + k * .01))); g[2] += w * h[0]; g[3] += w * h[1]; }
  const ends = sm(Math.min(t, end - t) / .6); g[0] = Math.max(g[0], g[2] * ends); g[1] = Math.max(g[1], g[3] * ends);
  const ramp = x => sm(x / .12);
  if (m.hold) for (const [t0, t1, bone] of m.hold) { const s = bone === "handB" ? 1 : bone === "handA" ? 0 : -1; if (s >= 0) g[s] = Math.max(g[s], .45 * ends * ramp(t - t0 + .12) * ramp(t1 - t)); }
  ["A", "B"].forEach((sd, s) => {
    for (const k of ["fing", "tip", "thumb"]) {
      const v = RELAX[k].map((r, c) => (FIST[k][c] - r) * g[s]);
      p[k + sd] = sd === "A" ? v : mirror(v);
    }
  });
}
export function visAt(m, t) {
  const out = new Array(PROPS.length).fill(0), { T, vis } = compile(m), d = duration(m), env = Math.max(0, Math.min(1, t / .6, (d - t) / .6));
  for (const n of m.props || []) out[PROP[n]] = env;
  const i = seg(T, t), x = Math.max(0, Math.min(1, (t - T[i]) / (T[i + 1] - T[i])));
  for (const n in vis) { const v = vis[n]; out[PROP[n]] = Math.min(env * 4, v[i] + (v[i + 1] - v[i]) * x); }
  return out;
}
