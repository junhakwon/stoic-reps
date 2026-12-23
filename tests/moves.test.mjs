// Unit tests for the figure's skeleton and idle moves (core/moves.js). Run: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { BONES, BONE, HAND_A, MOVES, PROP, matrices, poseAt, visAt, duration, apply, mirrorPose } from "../core/moves.js";
const body = Ms => Ms.filter((_, i) => i !== BONE.ball && i !== BONE.tool);   // the ball flies free; the body is what must come home

const near = (a, b, e = 1e-6) => a.every((x, i) => Math.abs(x - b[i]) < e);
const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

test("rest pose leaves every bone where it is", () => {
  for (const m of matrices({}, 1)) assert.ok(near(m, ID));
});
test("every move starts and ends at rest, and its keys run forward", () => {
  for (const m of MOVES) {
    for (const t of [0, duration(m)]) for (const M of body(matrices(poseAt(m, t), 1))) assert.ok(near(M, ID, 1e-6), `${m.name} at ${t}`);
    for (let i = 1; i < m.keys.length; i++) assert.ok(m.keys[i][0] > m.keys[i - 1][0], m.name);
  }
});
test("poses are finite all the way through", () => {
  for (const m of MOVES) for (let t = 0; t <= duration(m); t += .1) for (const M of matrices(poseAt(m, t), 1)) assert.ok(M.every(Number.isFinite), m.name);
});
test("a child bone follows its parent (forearm moves with the upper arm)", () => {
  const M = matrices({ armA: [0, 0, Math.PI / 2] });
  const elbow = apply(M[BONE.armA], [.32, 1.15, 0]), hand = apply(M[BONE.foreA], HAND_A);
  assert.ok(elbow[1] > 1.4 && hand[0] > elbow[0], `${elbow} ${hand}`);   // arm out to the side: elbow at shoulder height, hand further out
});
test("pull-up: at the top the hands are on the bar (y 2.1) and the body is lifted", () => {
  const m = MOVES.find(x => x.name === "pullup"), p = poseAt(m, 2.75), M = matrices(p);
  const hand = apply(M[BONE.foreA], HAND_A);
  assert.ok(Math.abs(hand[1] - 2.1) < .1, String(hand)); assert.ok(p.at[1] > .3);
});
test("stretches are mirrored: reaching overhead puts both hands up, one each side", () => {
  const m = MOVES.find(x => x.name === "armstretch"), M = matrices(poseAt(m, 1.5));
  const a = apply(M[BONE.foreA], HAND_A), b = apply(M[BONE.foreB], [-HAND_A[0], HAND_A[1], HAND_A[2]]);
  assert.ok(a[1] > 1.9 && Math.abs(a[1] - b[1]) < 1e-9 && Math.abs(a[0] + b[0]) < 1e-9);
});
test("props show only during their move and fade in and out", () => {
  const bat = MOVES.find(x => x.name === "baseball"), sq = MOVES.find(x => x.name === "squat");
  assert.equal(visAt(bat, 0)[PROP.bat], 0); assert.equal(visAt(bat, 2)[PROP.bat], 1); assert.equal(visAt(bat, duration(bat))[PROP.bat], 0);
  assert.ok(visAt(sq, 2).every(v => v === 0));
  assert.equal(BONES[BONE.world].p, -1);
});
test("a thrown javelin leaves the hand: held before the release, flying after", () => {
  const j = MOVES.find(x => x.name === "javelin"), rt = j.throw.t0;
  assert.ok(visAt(j, rt - .1)[PROP.javelin] > .9 && visAt(j, rt - .1)[PROP.jfly] < .1);
  assert.ok(visAt(j, rt + .3)[PROP.javelin] < .1 && visAt(j, rt + .3)[PROP.jfly] > .9);
  const a = poseAt(j, rt + .2).ballAt, b = poseAt(j, rt + 1).ballAt; assert.ok(b[2] > a[2] + 1, "it flies forward");
});
test("a thrown ball or javelin leaves from the hand itself and flies a real projectile's arc", () => {
  for (const name of ["javelin", "football"]) {
    const m = MOVES.find(x => x.name === name), T = m.throw, M = matrices(poseAt(m, T.t0));
    const hand = apply(M[BONE.prop], HAND_A.map((v, i) => v + T.grip[i])), b0 = poseAt(m, T.t0).ballAt;
    assert.ok(Math.hypot(...b0.map((v, i) => v - hand[i])) < 1e-9, `${name} starts in the hand`);
    const y = s => poseAt(m, T.t0 + s).ballAt[1], acc = (y(.3) - 2 * y(.2) + y(.1)) / .01;
    assert.ok(Math.abs(acc + 9.81) < .01, `${name} falls under gravity (${acc})`);
  }
});
test("the soccer ball is on the foot at each touch and flies on an arc between", () => {
  const m = MOVES.find(x => x.name === "soccer"), [t0, from, t1, to, h] = m.hops[1];
  const mid = poseAt(m, (t0 + t1) / 2).ballAt;
  assert.ok(Math.abs(poseAt(m, t0).ballAt[1] - from[1]) < 1e-9 && mid[1] > Math.max(from[1], to[1]) + h * .9);
});
test("motion is smooth: no joint jumps between frames, and holds stay still", () => {
  for (const m of MOVES) {
    let prev = null;
    for (let t = 0; t <= duration(m); t += 1 / 60) {
      const p = poseAt(m, t);
      if (prev) for (const n in p) if (n !== "ballAt" && n !== "ball" && n !== "tool" && n !== "toolAt" && prev[n]) for (let c = 0; c < 3; c++) assert.ok(Math.abs(p[n][c] - prev[n][c]) < .4, `${m.name} ${n} jumps at ${t.toFixed(2)}`);
      prev = p;
    }
  }
  const sq = MOVES.find(x => x.name === "squat"), a = poseAt(sq, 1.37), b = poseAt(sq, 1.43);   // held at the bottom (its edges soften into the moves around it)
  assert.ok(Math.abs(a.thighA[0] - b.thighA[0]) < 2e-3);
});
test("a mirrored pose swaps the sides", () => {
  const p = mirrorPose({ armA: [-1, .2, .3], thighB: [-.5, 0, .1], torso: [.1, .4, .2], at: [.2, 0, 0] });
  assert.deepEqual(p.armB, [-1, -.2, -.3]); assert.deepEqual(p.thighA, [-.5, -0, -.1]); assert.deepEqual(p.torso, [.1, -.4, -.2]); assert.deepEqual(p.at, [-.2, 0, 0]);
});
test("scaling a pose by 0 is the rest pose", () => {
  for (const m of MOVES) for (const M of body(matrices(poseAt(m, duration(m) / 2, 0)))) assert.ok(near(M, ID, 1e-9));
});
test("fifty sports: every one a move of its own, none lost", async () => {
  const names = MOVES.map(m => m.name), exercises = ["armstretch", "legstretch", "pullup", "squat", "deadlift", "backsquat"];
  assert.equal(new Set(names).size, names.length);
  for (const n of ["baseball", "golf", "track", "swimming", "javelin", "boxing", "soccer", "football", "tennis", "basketball"]) assert.ok(names.includes(n), n);
  assert.ok(names.filter(n => !exercises.includes(n)).length >= 50);
});
test("every sport's gear is modelled", async () => {
  const { SPORT_PROPS } = await import("../core/sports.js"), { sportGear } = await import("../core/gear.js");
  const chain = (pts, r, o) => pts.slice(1).map((b, i) => ({ a: pts[i], b, r1: r, r2: r, n: 3, ...o }));
  const g = sportGear({ lathe: (a, b, prof, o) => ({ a, b, loft: prof, ...o }), chain, off3: (c, d) => c.map((v, i) => v + d[i]), S2: f => [f(1), f(-1)], at: (...d) => d, atB: (...d) => d, tennisSeam: () => [[0, 0, 0], [1, 0, 0]] });
  const have = new Set(g.map(p => p.prop));
  for (const p of SPORT_PROPS) assert.ok(have.has(p), p);
  for (const p of g) assert.ok(PROP[p.prop] > 0 && BONE[p.bn] >= 0 && p.n > 0, `${p.prop} ${p.bn}`);
});
test("basketball: the dribble meets the floor and the hand, the shot leaves from the shooting hand", () => {
  const m = MOVES.find(x => x.name === "basketball"), T = m.throw;
  const floorHits = m.hops.filter(h => Array.isArray(h[3]) && h[3][1] < .13);
  assert.ok(floorHits.length >= 6);
  for (const h of floorHits) assert.ok(Math.abs(poseAt(m, h[2]).ballAt[1] - .12) < 1e-6);
  const M = matrices(poseAt(m, T.t0)), hand = apply(M[BONE.handA], T.pt).map((v, i) => v + T.off[i]);
  assert.ok(Math.hypot(...poseAt(m, T.t0).ballAt.map((v, i) => v - hand[i])) < 1e-9);
  assert.ok(poseAt(m, T.t0 + .5).ballAt[1] > poseAt(m, T.t0).ballAt[1] + .5, "it goes up toward the rim");
});
test("a two-handed tool runs through both hands (the hockey stick's shaft)", () => {
  const m = MOVES.find(x => x.name === "ice hockey");
  for (const t of [1.5, 3.1]) {
    const M = matrices(poseAt(m, t)), a = apply(M[BONE.handA], HAND_A), b = apply(M[BONE.handB], [-HAND_A[0], HAND_A[1], HAND_A[2]]);
    const o = apply(M[BONE.tool], [0, 0, 0]), back = apply(M[BONE.tool], [-Math.hypot(...a.map((v, i) => v - b[i])), 0, 0]);
    assert.ok(Math.hypot(...o.map((v, i) => v - a[i])) < 1e-9 && Math.hypot(...back.map((v, i) => v - b[i])) < 1e-6);
    assert.ok(apply(M[BONE.tool], [1.08, 0, .14])[1] < .12, "the blade is down at the ice");
  }
});
test("planted feet stay put: a squat's and a deadlift's feet don't skate across the floor", () => {
  for (const n of ["squat", "deadlift", "backsquat"]) {
    const m = MOVES.find(x => x.name === n), lo = [9, 9], hi = [-9, -9];
    for (let t = 1; t < duration(m) - 1; t += 1 / 30) {
      const a = apply(matrices(poseAt(m, t))[BONE.shinA], BONES[BONE.footA].at);
      [0, 2].forEach((c, i) => { lo[i] = Math.min(lo[i], a[c]); hi[i] = Math.max(hi[i], a[c]); });
    }
    assert.ok(hi[0] - lo[0] < .035 && hi[1] - lo[1] < .035, `${n} foot wanders ${(hi[0] - lo[0]).toFixed(3)} ${(hi[1] - lo[1]).toFixed(3)}`);
  }
});
test("hands: a fist round the bat, the javelin hand opens as it lets go, relaxed hands at rest", () => {
  const find = n => MOVES.find(x => x.name === n), bat = poseAt(find("baseball"), 3), jav = find("javelin");
  assert.ok(bat.fingA[2] < -1 && bat.fingB[2] > 1);
  assert.ok(poseAt(jav, 4.3).fingA[2] < -1 && Math.abs(poseAt(jav, 4.8).fingA[2]) < .05);
  assert.ok(Math.abs(poseAt(find("squat"), 0).fingA[2]) < 1e-9);   // (the relaxed curl itself is the figure's, added on top)
});

test("hurdles: the legs clear every barrier", async () => {
  const M = await import("../core/moves.js");
  const m = M.MOVES.find(x => x.name === "hurdles"), D = M.duration(m), BAR = .84;
  const segs = [["thighA", [.1, .9, 0], [.12, .485, 0]], ["thighB", [-.1, .9, 0], [-.12, .485, 0]], ["shinA", [.12, .485, 0], [.125, .085, -.01]], ["shinB", [-.12, .485, 0], [-.125, .085, -.01]],
    ["footA", [.125, .06, -.05], [.135, .03, .15]], ["footB", [-.125, .06, -.05], [-.135, .03, .15]]];
  let worst = 9;
  for (let t = 0; t < D; t += 1 / 120) {
    const W = M.matrices(M.poseAt(m, t)), ball = M.apply(W[M.BONE.ball], [0, 0, 0]);
    if (Math.abs(ball[2]) > 1.2) continue;
    for (const [b, a, c] of segs) for (let k = 0; k <= 8; k++) {
      const v = M.apply(W[M.BONE[b]], a.map((x, i) => x + (c[i] - x) * k / 8));
      if (Math.abs(v[2] - ball[2]) < .04 && Math.abs(v[0] - ball[0]) < .6) worst = Math.min(worst, v[1] - .045 - (ball[1] + BAR));
    }
  }
  assert.ok(worst > .03, `closest leg point ${worst.toFixed(3)} m over the bar`);
});

test("nothing sinks into the floor (water sports aside)", async () => {
  const M = await import("../core/moves.js");
  const P = [["footA", M.HEEL.A, .015], ["footA", M.TOE.A, .015], ["footB", M.HEEL.B, .015], ["footB", M.TOE.B, .015], ["handA", [.386, .80, .05], .04], ["handB", [-.386, .80, .05], .04],
    ["shinA", [.12, .485, 0], .06], ["shinB", [-.12, .485, 0], .06], ["head", [0, 1.75, 0], .1]];
  for (const m of M.MOVES) {
    if (m.water) continue;
    const D = M.duration(m); let worst = 9, wt = 0;
    for (let t = 0; t < D; t += 1 / 30) { const W = M.matrices(M.poseAt(m, t)); for (const [b, v, r] of P) { const y = M.apply(W[M.BONE[b]], v)[1] - r; if (y < worst) { worst = y; wt = t; } } }
    assert.ok(worst > -.03, `${m.name}: ${(worst * 100).toFixed(1)} cm into the floor at ${wt.toFixed(2)} s`);
  }
});

test("skateboarding: the rider stands on the deck, and the pushing foot reaches the ground", async () => {
  const M = await import("../core/moves.js");
  const m = M.MOVES.find(x => x.name === "skateboarding");
  const sole = (W, s) => { const F = W[M.BONE["foot" + s]]; return Math.min(M.apply(F, M.HEEL[s])[1], M.apply(F, M.TOE[s])[1]) - M.HEEL.A[1]; };
  // riding (after the pushes, before the ollie's crouch): both feet on the deck
  for (let t = 5.3; t < 6.0; t += .1) { const W = M.matrices(M.poseAt(m, t)); for (const s of ["A", "B"]) assert.ok(Math.abs(sole(W, s) - m.deck.h) < .02, `foot ${s} at ${t.toFixed(1)}: ${sole(W, s).toFixed(3)}`); }
  // each of the three pushes puts the back foot down on the ground beside the board
  for (const [t0, t1] of [[2.0, 2.7], [3.0, 3.7], [4.0, 4.7]]) { let low = 9; for (let t = t0; t < t1; t += .02) low = Math.min(low, sole(M.matrices(M.poseAt(m, t)), "B")); assert.ok(low < .02, `the push at ${t0} never reaches the ground (${low.toFixed(3)})`); }
  // the board stays under the rider all the way through, the ollie included: the front foot over the front truck, the
  // back foot within the deck's length, and in the air both feet within a few centimetres of the deck
  for (let t = 1.0; t < M.duration(m) - 1.0; t += .05) {
    const p = M.poseAt(m, t), W = M.matrices(p), b = p.ballAt, mid = s => { const F = W[M.BONE["foot" + s]], h = M.apply(F, M.HEEL[s]), q = M.apply(F, M.TOE[s]); return [(h[0] + q[0]) / 2 - b[0], (h[2] + q[2]) / 2 - b[2]]; };
    const A = mid("A"); assert.ok(Math.abs(A[0] - m.deck.follow.front) < .02 && Math.abs(A[1]) < .02, `front foot off the front truck at ${t.toFixed(2)}`);
    if (t > 7.15 && t < 7.35) for (const s of ["A", "B"]) { const top = b[1] + m.deck.h; assert.ok(sole(W, s) - top < .06 && sole(W, s) - top > -.03, `foot ${s} off the deck in the air at ${t.toFixed(2)}: ${(sole(W, s) - top).toFixed(3)}`); }
  }
});
test("the barbell runs from hand to hand", async () => {
  const M = await import("../core/moves.js");
  for (const n of ["deadlift", "weightlifting"]) {
    const m = M.MOVES.find(x => x.name === n);
    for (let t = 1.5; t < M.duration(m) - 1.5; t += .25) {
      const p = M.poseAt(m, t), W = M.matrices(p), a = M.apply(W[M.BONE.handA], M.HAND_A), b = M.apply(W[M.BONE.handB], M.HAND_B), c = M.apply(W[M.BONE.tool], [0, 0, 0]);
      assert.ok(Math.hypot(...c.map((v, i) => v - (a[i] + b[i]) / 2)) < 1e-6, `${n} at ${t}`);
    }
  }
});
