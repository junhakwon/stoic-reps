// Unit tests for the figure's skeleton and idle moves (core/moves.js). Run: node --test tests/
import test from "node:test";
import assert from "node:assert/strict";
import { BONES, BONE, HAND_A, MOVES, matrices, poseAt, propAt, duration, apply } from "../core/moves.js";

const near = (a, b, e = 1e-6) => a.every((x, i) => Math.abs(x - b[i]) < e);
const ID = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

test("rest pose leaves every bone where it is", () => {
  for (const m of matrices({}, 1)) assert.ok(near(m, ID));
});
test("every move starts and ends at rest, and its keys run forward", () => {
  for (const m of MOVES) {
    for (const t of [0, duration(m)]) for (const M of matrices(poseAt(m, t), 1)) assert.ok(near(M, ID, 1e-9), `${m.name} at ${t}`);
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
  const m = MOVES.find(x => x.name === "pullup"), p = poseAt(m, 2.7), M = matrices(p);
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
  assert.equal(propAt(bat, 0), 0); assert.equal(propAt(bat, 2), 1); assert.equal(propAt(bat, duration(bat)), 0); assert.equal(propAt(sq, 2), 0);
  assert.equal(BONES[BONE.world].p, -1);
});
test("scaling a pose by 0 is the rest pose", () => {
  for (const m of MOVES) for (const M of matrices(poseAt(m, duration(m) / 2, 0))) assert.ok(near(M, ID, 1e-9));
});
