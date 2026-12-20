// Unit tests for core/model.js (the Living Core's load, recovery, development, heat, heartbeat and palette).
// Run: node --test tests/   (Node 18+, no dependencies)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ctx = {}; vm.createContext(ctx);
vm.runInContext(readFileSync(new URL("../core/model.js", import.meta.url), "utf8"), ctx);
const M = ctx.CoreModel;
const H = 36e5, DAY = 864e5, NOW = Date.UTC(2026, 11, 20, 12);
const ev = (hoursAgo, ms, load = 1) => ({ t: NOW - hoursAgo * H, ms, load });

test("recovery: nothing logged means fully recovered", () => {
  const r = M.recovery([], NOW);
  for (const m of M.MUSCLES) assert.equal(r[m], 100);
});

test("recovery: one working set right now takes 1/8 off that muscle only", () => {
  const r = M.recovery([ev(0, ["chest"])], NOW);
  assert.equal(r.chest, 88);   // 1 - 1/8 = 87.5%, rounded
  assert.equal(r.quads, 100);
});

test("recovery: fatigue fades by about two thirds every 30 hours", () => {
  const r = M.recovery([ev(30, ["lats"], 8)], NOW);   // 8 units = empty, 30 h later e^-1 of it is left
  assert.equal(r.lats, Math.round(100 * (1 - Math.exp(-1))));
});

test("recovery: load older than 10 days, or in the future, doesn't count", () => {
  const r = M.recovery([ev(241, ["quads"], 8), ev(-5, ["calves"], 8)], NOW);
  assert.equal(r.quads, 100); assert.equal(r.calves, 100);
});

test("recovery: never below 0, and every muscle an event names is hit", () => {
  const r = M.recovery([ev(1, ["arms", "forearms"], 50)], NOW);
  assert.equal(r.arms, 0); assert.equal(r.forearms, 0);
});

test("development: twelve steady weeks of two 3-set sessions is full development", () => {
  const es = []; for (let w = 0; w < 12; w++) for (const d of [1, 4]) es.push({ t: NOW - (w * 7 + d) * DAY, ms: ["chest"], load: 3 });
  const d = M.development(es, NOW);
  assert.equal(d.chest.weeks, 12); assert.equal(d.chest.sessions, 24); assert.equal(d.chest.score, 1);
  assert.equal(d.quads.score, 0);
});

test("development: consistency counts more than volume", () => {
  const spread = [], cram = [];
  for (let w = 0; w < 12; w++) spread.push({ t: NOW - (w * 7 + 1) * DAY, ms: ["lats"], load: 1 });   // a little every week
  cram.push({ t: NOW - 2 * DAY, ms: ["lats"], load: 12 });                                         // the same load in one week
  assert.ok(M.development(spread, NOW).lats.score > M.development(cram, NOW).lats.score);
});

test("development: work older than 12 weeks has left the window", () => {
  const d = M.development([{ t: NOW - 85 * DAY, ms: ["core"], load: 30 }], NOW);
  assert.equal(d.core.score, 0); assert.equal(d.core.weeks, 0);
});

test("heat: hot after training, cooling embers, calm this week, dormant when neglected", () => {
  assert.equal(M.heat(30, 0).state, "hot");
  assert.equal(M.heat(80, 1).state, "ember");
  assert.equal(M.heat(100, 2).state, "active");
  assert.equal(M.heat(100, 10).state, "dormant");
  assert.equal(M.heat(100, null).state, "dormant");
  assert.equal(M.heat(0, 0).fatigue, 1);
});

test("heartbeat: a streak beats strong and calmer as it grows; no streak is faint but never stops", () => {
  const none = M.heartbeat({ n: 0 }), one = M.heartbeat({ n: 1 }), long = M.heartbeat({ n: 60 });
  assert.equal(none.alive, false); assert.ok(none.strength > 0 && none.strength < one.strength);
  assert.ok(long.bpm < one.bpm); assert.ok(long.strength <= 1);
  assert.equal(M.heartbeat({ n: 500 }).bpm, M.heartbeat({ n: 60 }).bpm);   // it settles, it doesn't keep slowing
});

test("beatAt: a lub-dub between 0 and 1 that peaks early in each beat", () => {
  for (let t = 0; t < 3; t += .01) { const b = M.beatAt(t, 60); assert.ok(b >= 0 && b <= 1); }
  assert.ok(M.beatAt(.06, 60) > .9); assert.ok(M.beatAt(.6, 60) < .01);
});

test("palette: valid colours for every hour and look; night is bluer than dusk", () => {
  for (const look of ["gotham", "marble", "classic", "unknown"]) for (let h = 0; h < 24; h += .5) {
    const p = M.palette(h, look);
    for (const k of ["bg", "bg2", "calm", "ember", "hot", "dormant", "star"]) {
      assert.equal(p[k].length, 3); for (const x of p[k]) assert.ok(x >= 0 && x <= 1.2, `${look} ${h} ${k}`);
    }
  }
  assert.ok(M.palette(2, "gotham").tint[2] > M.palette(18.5, "gotham").tint[2]);
});
