// Unit tests for core/reps.js (camera rep counting). Run: node --test tests/*.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const ctx = {}; vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../core/reps.js", import.meta.url), "utf8"), ctx);
const R = ctx.Reps;
// a body where the followed joint (both sides) is bent to `deg`
function pose(ex, deg, vis = 1) {
  const lm = Array.from({ length: 33 }, () => ({ x: .5, y: .5, visibility: vis }));
  for (const [a, b, c] of R.SPEC[ex].j) {
    lm[R.I[b]] = { x: .5, y: .5, visibility: vis }; lm[R.I[a]] = { x: .5, y: .3, visibility: vis };
    const r = deg * Math.PI / 180; lm[R.I[c]] = { x: .5 + .2 * Math.sin(r), y: .5 - .2 * Math.cos(r), visibility: vis };
  }
  return lm;
}
function run(ex, degs) { const c = R.counter(ex), evs = []; degs.forEach((d, i) => { for (let k = 0; k < 4; k++) { const r = c.push(pose(ex, d), i * 400 + k * 100); if (r.ev) evs.push(r.ev); } }); return { n: c.n, evs, times: c.times }; }

test("the angle helper", () => { assert.ok(Math.abs(R.angle({ x: 0, y: 1 }, { x: 0, y: 0 }, { x: 1, y: 0 }) - 90) < 1e-9); });
test("push-ups: full reps count, a half rep doesn't", () => {
  const r = run("pushup", [170, 160, 120, 90, 80, 120, 165, 170, 120, 90, 165, 170, 125, 165, 170]);
  assert.equal(r.n, 2); assert.deepEqual([...r.evs], ["rep", "rep", "norep"]);
});
test("squats count on the way back up", () => {
  const r = run("squat", [175, 130, 95, 130, 170, 130, 100, 170]);
  assert.equal(r.n, 2); assert.equal(r.times.length, 2);
});
test("pull-ups count at the top, once per rep", () => {
  const r = run("pullup", [170, 120, 70, 60, 70, 150, 170, 110, 75, 160]);
  assert.equal(r.n, 2); assert.deepEqual([...r.evs], ["rep", "rep"]);
});
test("nothing counts before you're in position, or while you're out of view", () => {
  const c = R.counter("squat");
  for (const d of [100, 90, 100]) c.push(pose("squat", d), 0);   // starts at the bottom: waits for you to stand
  assert.equal(c.n, 0);
  assert.equal(c.push(pose("squat", 170, .2), 0).seen, false);
});
test("exercises the camera can't judge get no counter", () => { assert.equal(R.counter("lsit"), null); });
