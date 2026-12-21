// Moves: a light skeleton for the Living Core's particle figure and the sport moves it does when left alone
// (a baseball swing, a golf swing, stretches, pull-ups, squats). Pure math, no three.js: core.js turns the matrices
// into a shader uniform, and tests/moves.test.mjs checks the poses.
//
// Angles are radians in each bone's own frame, Euler order XYZ (z first). The figure faces +z; side A is +x.
//   arms / thighs:  rx < 0 swings forward and up, rz > 0 swings out to the side (side A; mirrored for B)
//   forearms:       rx < 0 bends the elbow forward, rz > 0 bends it up and out in the frontal plane (side A)
//   shins:          rx > 0 bends the knee (the foot goes back)
//   torso:          rx > 0 leans forward, ry > 0 turns toward side A, rz > 0 bends toward side B
//   root:           the whole body; it also takes an offset ("at") to lift, lower or shift it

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
  { n: "world", p: -1, at: [0, 0, 0] },       // fixed in space (the pull-up bar)
];
export const BONE = Object.fromEntries(BONES.map((b, i) => [b.n, i]));
export const HAND_A = [.386, .84, .05];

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
  const out = [];
  BONES.forEach((b, i) => {
    const r = pose[b.n] || [0, 0, 0], p = [b.at[0], b.at[1] - shiftY, b.at[2]];
    let m = mul(trans(p[0], p[1], p[2]), mul(rotXYZ(r[0], r[1], r[2]), trans(-p[0], -p[1], -p[2])));
    if (b.n === "root" && pose.at) m = mul(trans(pose.at[0], pose.at[1], pose.at[2]), m);
    out.push(b.p < 0 ? m : mul(out[b.p], m));
  });
  return out;
}

// ---------- poses ----------
// both sides at once: sym({ arm: [rx, ry, rz] }) gives armA as written and armB mirrored (ry and rz flipped)
const mirror = v => [v[0], -v[1], -v[2]];
function sym(o) { const r = {}; for (const k in o) { r[k + "A"] = o[k]; r[k + "B"] = mirror(o[k]); } return r; }
const P = (...parts) => Object.assign({}, ...parts);
const B = v => mirror(v);   // write a B-side bone as if it were side A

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

// a move: keyframes [time (s), pose]; it starts and ends at rest. prop: 0 none, 1 bat, 2 club, 3 bar. face: the best
// angle to watch it from (the figure turns there while it plays)
const R0 = {};
export const MOVES = [
  { name: "baseball", prop: 1, face: .15, keys: [[0, R0], [.9, BAT.stance], [1.8, BAT.stance], [2.4, BAT.load], [2.62, BAT.swing], [2.9, BAT.follow], [3.9, BAT.follow], [5, R0]] },
  { name: "golf", prop: 2, face: -.15, keys: [[0, R0], [1, GOLF.address], [1.8, GOLF.address], [3, GOLF.top], [3.4, GOLF.top], [3.72, GOLF.impact], [4.05, GOLF.finish], [5.1, GOLF.finish], [6.2, R0]] },
  { name: "armstretch", prop: 0, face: 0, keys: [[0, R0], [1.1, ST.reach], [2, ST.reach], [3, ST.bendB], [4, ST.bendB], [5, ST.bendA], [6, ST.bendA], [7, ST.reach], [8, R0], [8.8, ST.crossA], [10, ST.crossA], [10.8, ST.crossB], [12, ST.crossB], [13, R0]] },
  { name: "legstretch", prop: 0, face: .7, keys: [[0, R0], [1.1, LEG.quadA], [2.8, LEG.quadA], [3.6, R0], [4.4, LEG.quadB], [6.1, LEG.quadB], [7.1, R0], [8.3, LEG.fold], [10, LEG.fold], [11.2, R0], [12.2, LEG.lungeA], [13.4, LEG.lungeA], [14.6, LEG.lungeB], [15.8, LEG.lungeB], [17, R0]] },
  { name: "pullup", prop: 3, face: .1, keys: [[0, R0], [1, PULL.hang], [1.6, PULL.hang], [2.5, PULL.top], [2.9, PULL.top], [3.8, PULL.hang], [4.1, PULL.hang], [5, PULL.top], [5.4, PULL.top], [6.3, PULL.hang], [6.6, PULL.hang], [7.5, PULL.top], [7.9, PULL.top], [8.9, PULL.hang], [9.3, PULL.hang], [10.3, R0]] },
  { name: "squat", prop: 0, face: .55, keys: [[0, R0], [1.2, SQ.down], [1.6, SQ.down], [2.6, R0], [3.8, SQ.down], [4.2, SQ.down], [5.2, R0], [6.4, SQ.down], [6.8, SQ.down], [7.8, R0]] },
];
export const duration = m => m.keys[m.keys.length - 1][0];

const smooth = x => x * x * (3 - 2 * x);
function lerpPose(a, b, k) {
  const o = {}, keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const n of keys) { const x = a[n] || [0, 0, 0], y = b[n] || [0, 0, 0]; o[n] = [0, 1, 2].map(i => x[i] + (y[i] - x[i]) * k); }
  return o;
}
// the pose of move m at time t (s), scaled by amt (0 = rest, 1 = the full move)
export function poseAt(m, t, amt = 1) {
  const K = m.keys; let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++;
  const [t0, a] = K[i], [t1, b] = K[i + 1], k = smooth(Math.max(0, Math.min(1, (t - t0) / (t1 - t0))));
  const p = lerpPose(a, b, k);
  if (amt !== 1) for (const n in p) p[n] = p[n].map(v => v * amt);
  return p;
}
// how much the prop shows at time t: fades in over the first second and out over the last
export function propAt(m, t) { const d = duration(m); return m.prop ? Math.max(0, Math.min(1, t / .6, (d - t) / .6)) : 0; }
