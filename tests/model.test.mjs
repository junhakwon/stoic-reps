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

// ---------- phase 2: records, sessions, rings ----------
const set = (dAgo, ex, reps, kg = 0, v = 0) => ({ t: NOW - dAgo * DAY, ex, reps, kg, v });

test("prFlags: bodyweight records beat your best ever, before-the-app bests included", () => {
  const sets = [set(5, "pullup", 10), set(4, "pullup", 12), set(3, "pullup", 11), set(2, "pullup", 18), set(1, "pullup", 18)];
  assert.deepEqual([...M.prFlags(sets, { baseline: { pullup: 17 } })], [false, false, false, true, false]);
});

test("prFlags: added weight is a record when no earlier set had at least that weight and those reps", () => {
  const sets = [set(4, "pullup", 6, 5), set(3, "pullup", 5, 5), set(2, "pullup", 6, 6), set(1, "pullup", 7, 5)];
  assert.deepEqual([...M.prFlags(sets)], [true, false, true, true]);
});

test("prFlags: variations keep their own records; holds compare seconds; order of input doesn't matter", () => {
  const opts = { quickVar: ["pullup", "lsit"], isHold: ex => ex === "lsit" };
  const sets = [set(1, "lsit", 15, 0, 0), set(3, "pullup", 8, 0, 1), set(4, "pullup", 9, 0, 0), set(2, "lsit", 12, 0, 0)];
  assert.deepEqual([...M.prFlags(sets, opts)], [true, true, true, true]);   // L-sit pull-ups (v 1) have their own record
});

test("sessionsOf: one session per day for that muscle, newest first, with load, intensity and records", () => {
  const dayOf = t => Math.floor(t / DAY);
  const es = [ev(1, ["chest"], 1), { ...ev(2, ["chest", "arms"], 1), int: .9, pr: true, kind: "set" }, ev(50, ["chest"], 1.2), ev(3, ["quads"], 2)];
  const s = M.sessionsOf(es, "chest", dayOf);
  assert.equal(s.length, 2);
  assert.ok(s[0].t > s[1].t);
  assert.equal(s[0].load, 2); assert.equal(s[0].pr, true); assert.equal(s[0].int, .9); assert.equal(s[0].items.length, 2);
  assert.equal(M.sessionsOf(es, "calves", dayOf).length, 0);
});

test("rings: further back in time is deeper; more volume is wider; intensity is brighter; records blaze", () => {
  const r = M.rings([{ t: NOW - DAY, load: 6, int: 1, pr: true, kind: "set" }, { t: NOW - 10 * DAY, load: 1.5, int: .2, pr: false, kind: "run" }], NOW);
  assert.ok(r[0].z > r[1].z); assert.ok(r[0].r > r[1].r); assert.ok(r[0].bright > r[1].bright);
  assert.equal(r[0].pr, true); assert.equal(r[1].kind, "run");
  assert.ok(Math.abs(r[1].z + 10 * .55) < 1e-9);
});

// ---------- phase 4: the Sky ----------
const dk = d => { const x = new Date(NOW - d * DAY); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const item = (d, kind = "lift", pr = false) => ({ day: dk(d), t: NOW - d * DAY, kind, load: 3, pr });

test("skyLayout: newest weeks at the centre, older ones further out; the same data gives the same sky", () => {
  const s = M.skyLayout([item(0), item(30), item(200)], NOW);
  const r = x => Math.hypot(x.x, x.z);
  assert.ok(r(s[0]) < r(s[1]) && r(s[1]) < r(s[2]));
  assert.equal(s[1].week, Math.floor(30 / 7));
  assert.deepEqual(JSON.stringify(M.skyLayout([item(30)], NOW)[0]), JSON.stringify(s[1]));
});

test("skyLayout: records are bigger stars; kinds sit side by side on the same day", () => {
  const [a, b, c] = M.skyLayout([item(3, "lift", true), item(3, "lift"), item(3, "cardio")], NOW);
  assert.ok(a.size > b.size); assert.equal(a.pr, true);
  assert.ok(Math.abs(Math.hypot(b.x, b.z) - Math.hypot(c.x, c.z)) > .01);
});

test("constellations: training days in a week are linked; 3+ days make a strong week; strong weeks in a row join", () => {
  // this week: 3 training days (strong); last week: 3 (strong); three weeks ago: 2 (weak)
  const base = Math.floor((new Date(NOW).getDay() + 6) % 7);   // days since Monday
  const days = [0, 1, 2].map(k => base - k).filter(d => d >= 0);
  const items = [...[0, 1, 2].map(k => item(base + 1 + k)), ...[0, 1, 2].map(k => item(base + 8 + k)), item(base + 15), item(base + 16)];
  const stars = M.skyLayout(items, NOW), c = M.constellations(stars);
  assert.equal(c.strongWeeks, 2);
  assert.equal(c.lines.filter(l => !l.bridge && l.strong).length, 4);   // 2 links in each strong week
  assert.equal(c.lines.filter(l => !l.strong).length, 1);               // the weak week's single link
  assert.equal(c.lines.filter(l => l.bridge).length, 1);                // the two strong weeks joined
  void days;
});

const dayOfUTC = t => new Date(t).toISOString().slice(0, 10);
test("weekReplay: 7 days oldest first, loads per muscle, and the change against the week before", () => {
  const evs = [ev(1, ["lats", "arms"], 2), ev(30, ["quads"], 3), ev(24 * 9, ["quads"], 2.5)];
  const w = M.weekReplay(evs, NOW, dayOfUTC);
  assert.equal(w.days.length, 7); assert.equal(w.days[6].day, dayOfUTC(NOW)); assert.equal(w.days[0].day, dayOfUTC(NOW - 6 * DAY));
  assert.equal(w.days[6].ms.lats, 2); assert.equal(w.days[5].ms.quads, 3);
  assert.equal(w.load, 5); assert.equal(w.prevLoad, 2.5); assert.equal(w.active, 2); assert.equal(w.prevActive, 1);
  assert.equal(w.top, "quads"); assert.equal(w.kind, "up"); assert.equal(Math.round(w.change * 100), 100);
});
test("weekReplay: the insight it ends on", () => {
  assert.equal(M.weekReplay([], NOW, dayOfUTC).kind, "rest");
  assert.equal(M.weekReplay([ev(2, ["chest"])], NOW, dayOfUTC).kind, "first");
  assert.equal(M.weekReplay([ev(2, ["chest"])], NOW, dayOfUTC, 2).kind, "records");
  assert.equal(M.weekReplay([ev(2, ["chest"], 1), ev(24 * 8, ["chest"], 1.05)], NOW, dayOfUTC).kind, "steady");
  assert.equal(M.weekReplay([ev(2, ["chest"], 1), ev(24 * 8, ["chest"], 2)], NOW, dayOfUTC).kind, "down");
  const w = M.weekReplay([ev(2, ["chest"]), ev(24 * 8, ["calves"]), ev(24 * 6, ["quads"])], NOW, dayOfUTC);
  assert.equal(w.idle, "calves"); assert.equal(w.idleDays, 8);
});
