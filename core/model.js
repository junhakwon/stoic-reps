// Living Core: the pure model behind the 3D Core. No DOM, no app state: plain data in, plain data out, so it runs
// in the app (as window.CoreModel) and in Node tests (tests/model.test.mjs).
//
// An "event" is anything that loaded muscles: { t (ms), ms: ["chest", ...], load (units; a working set = 1) }.
// The app builds events from sets, runs/swims/soccer and workouts of the day (see coreEvents in app.js).
"use strict";
(function (root) {
  const MUSCLES = ["shoulders", "chest", "lats", "arms", "forearms", "core", "quads", "calves"];
  const REC_TAU = 30, REC_FULL = 8;   // fatigue fades by about two thirds every 30 hours; 8 units = 0% recovered
  const DAY = 864e5, WEEK = 7 * DAY;

  // recovery: how fresh each muscle is now, 0-100%. Only the last 10 days count (older load has faded to ~0).
  function recovery(events, now) {
    const F = {}; for (const m of MUSCLES) F[m] = 0;
    for (const e of events) {
      const h = (now - e.t) / 36e5; if (h < 0 || h > 240) continue;
      const f = e.load * Math.exp(-h / REC_TAU);
      for (const m of e.ms) if (m in F) F[m] += f;
    }
    const out = {}; for (const m of MUSCLES) out[m] = Math.round(100 * Math.max(0, 1 - F[m] / REC_FULL));
    return out;
  }

  // development over the last 12 weeks, per muscle, 0-1: consistency (weeks with any work on it) counts 60%,
  // volume (load units, against about 6 a week: two sessions of three sets) counts 40%. It grows over weeks and months,
  // and fades only as old weeks leave the window, so a missed week dents it gently.
  function development(events, now, weeks = 12) {
    const from = now - weeks * WEEK, out = {};
    for (const m of MUSCLES) out[m] = { weeks: 0, volume: 0, sessions: 0, score: 0 };
    const wk = {}, days = {};
    for (const e of events) {
      if (e.t < from || e.t > now) continue;
      const w = Math.floor((now - e.t) / WEEK), d = Math.floor((now - e.t) / DAY);
      for (const m of e.ms) {
        if (!(m in out)) continue;
        out[m].volume += e.load;
        (wk[m] = wk[m] || new Set()).add(w);
        (days[m] = days[m] || new Set()).add(d);
      }
    }
    for (const m of MUSCLES) {
      const o = out[m]; o.weeks = wk[m] ? wk[m].size : 0; o.sessions = days[m] ? days[m].size : 0;
      o.volume = Math.round(o.volume * 10) / 10;
      o.score = Math.round(100 * (.6 * Math.min(1, o.weeks / weeks) + .4 * Math.min(1, o.volume / (6 * weeks)))) / 100;
    }
    return out;
  }

  // how a muscle glows: hot right after training (fatigue), cooling like embers as it recovers, a calm glow while it's
  // been trained this week, dim and dormant when neglected. daysSince: days since it was last trained (null = never).
  function heat(rec, daysSince) {
    const fatigue = Math.max(0, Math.min(1, 1 - rec / 100));
    const active = daysSince === null ? 0 : daysSince <= 1 ? 1 : daysSince === 2 ? .8 : daysSince === 3 ? .6 : daysSince <= 6 ? .35 : 0;
    const state = fatigue >= .45 ? "hot" : fatigue >= .12 ? "ember" : active > 0 ? "active" : "dormant";
    return { fatigue: Math.round(fatigue * 100) / 100, active, state };
  }

  // the heartbeat: the streak is the pulse. A living streak beats strong and calmer as it grows (an athlete's resting
  // heart); without a streak it beats faint and slow, never stopping.
  function heartbeat(streak) {
    const n = Math.max(0, streak.n || 0);
    if (!n) return { bpm: 46, strength: .22, alive: false };
    return { bpm: Math.round(72 - Math.min(n, 60) * .3), strength: Math.round(100 * Math.min(1, .55 + n / 120)) / 100, alive: true };
  }

  // the pulse envelope at time t (seconds): a lub-dub, 0-1
  function beatAt(t, bpm) {
    const p = (t * bpm / 60) % 1, b = x => Math.exp(-Math.pow(x / .045, 2));
    return Math.min(1, b(p - .06) + .6 * b(p - .22));
  }

  // colours of the space: the look sets the family, the hour shifts it (deep blue at night, rose at dawn,
  // clear teal by day, amber-magenta at dusk). Colours are [r, g, b] in 0-1.
  const LOOK = {
    void: { bg: [.008, .008, .012], bg2: [.04, .04, .05], calm: [.78, .84, .96], ember: [1, .42, .26], hot: [1, .97, .92], dormant: [.2, .2, .23], star: [.9, .9, .95] },
    gotham: { bg: [.02, .015, .07], bg2: [.07, .03, .17], calm: [.15, .88, 1], ember: [1, .18, .48], hot: [1, .93, .98], dormant: [.24, .25, .45], star: [.75, .7, 1] },
    marble: { bg: [.05, .035, .025], bg2: [.16, .10, .05], calm: [.95, .78, .45], ember: [1, .45, .15], hot: [1, .97, .86], dormant: [.33, .28, .22], star: [1, .9, .75] },
    classic: { bg: [.04, .045, .055], bg2: [.10, .09, .08], calm: [.85, .64, .26], ember: [1, .42, .2], hot: [1, .96, .88], dormant: [.3, .3, .32], star: [.9, .88, .82] },
  };
  const TIMES = [   // hour, tint, how much of it, background lift
    [0, [.35, .45, 1], .28, 0], [5, [.4, .45, 1], .25, 0], [7, [1, .55, .6], .22, .04], [10, [.55, 1, .95], .16, .07],
    [16, [.6, 1, .9], .14, .06], [18.5, [1, .55, .3], .24, .04], [21, [.6, .4, 1], .22, .01], [24, [.35, .45, 1], .28, 0]];
  const mix = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
  function palette(hour, look) {
    const L = LOOK[look] || LOOK.gotham;
    let i = 0; while (i < TIMES.length - 2 && hour >= TIMES[i + 1][0]) i++;
    const [h0, t0, a0, l0] = TIMES[i], [h1, t1, a1, l1] = TIMES[i + 1], k = (hour - h0) / (h1 - h0 || 1);
    const tint = mix(t0, t1, k), amt = a0 + (a1 - a0) * k, lift = l0 + (l1 - l0) * k;
    const tinted = c => mix(c, c.map((x, j) => x * tint[j] * 1.2), amt);
    return { bg: tinted(L.bg).map(x => Math.min(1, x + lift * .5)), bg2: tinted(L.bg2).map(x => Math.min(1, x + lift)),
      calm: tinted(L.calm), ember: L.ember, hot: L.hot, dormant: tinted(L.dormant), star: tinted(L.star), tint, amt };
  }

  // records, replayed through your history in time order with the same rules the app uses when you log a set:
  //  - a hold (L-sit): longer than your longest hold of that level
  //  - bodyweight: more reps than ever at that variation (pull-up type / L-sit level; before-the-app bests count for the standard one)
  //  - added weight: no earlier set of that exercise and variation with at least that weight and at least those reps
  // opts: { baseline: { ex: reps }, quickVar: [ex whose v is a type with its own records], isHold: ex => bool }
  // Returns an array of booleans in the order of `sets`.
  function prFlags(sets, opts = {}) {
    const base = opts.baseline || {}, qv = opts.quickVar || [], isHold = opts.isHold || (() => false);
    const best = new Map(), prior = new Map(), out = new Array(sets.length).fill(false);
    const order = sets.map((s, i) => i).sort((a, b) => sets[a].t - sets[b].t);
    const bestBw = (ex, v) => { const k = ex + "|" + v; if (!best.has(k)) best.set(k, v ? 0 : (base[ex] || 0)); return best.get(k); };
    for (const i of order) {
      const s = sets[i], v = s.v || 0, kg = s.kg || 0, pv = qv.includes(s.ex) ? v : 0, k = s.ex + "|" + v;
      const p = prior.get(k) || [];
      if (isHold(s.ex)) out[i] = s.reps > bestBw(s.ex, pv);
      else if (!kg && v === pv && s.reps > bestBw(s.ex, pv)) out[i] = true;
      else if (kg > 0 && !p.some(x => x.kg >= kg && x.reps >= s.reps)) out[i] = true;
      if (!kg) best.set(k, Math.max(bestBw(s.ex, v), s.reps));
      p.push({ kg, reps: s.reps }); prior.set(k, p);
    }
    return out;
  }

  // one muscle's history as sessions, one per day, newest first. Events here also carry
  // { int (0-1 intensity), pr (bool), kind ("set" | "run" | "wod" | ...) }. dayOf(t) names the day (local date).
  function sessionsOf(events, muscle, dayOf) {
    const by = new Map();
    for (const e of events) {
      if (!e.ms.includes(muscle)) continue;
      const d = dayOf(e.t); let s = by.get(d);
      if (!s) by.set(d, s = { day: d, t: e.t, load: 0, int: 0, pr: false, kinds: {}, items: [] });
      s.t = Math.min(s.t, e.t); s.load += e.load; s.int = Math.max(s.int, e.int || 0); s.pr = s.pr || !!e.pr;
      const k = e.kind || "set"; s.kinds[k] = (s.kinds[k] || 0) + e.load; s.items.push(e);
    }
    return [...by.values()].map(s => ({ ...s, load: Math.round(s.load * 10) / 10, kind: Object.entries(s.kinds).sort((a, b) => b[1] - a[1])[0][0] }))
      .sort((a, b) => b.t - a.t);
  }

  // the time tunnel: a ring per session, further away the longer ago (spacing units a day); size by volume against
  // the biggest session shown, brightness by intensity; records blaze
  function rings(sessions, now, spacing = .55) {
    const maxL = Math.max(1, ...sessions.map(s => s.load));
    return sessions.map(s => {
      const daysAgo = Math.max(0, (now - s.t) / DAY);
      return { z: -daysAgo * spacing, r: .32 + .6 * Math.sqrt(s.load / maxL), bright: .3 + .7 * Math.min(1, s.int), pr: s.pr, kind: s.kind, daysAgo };
    });
  }

  // ---------- the Sky (phase 4): every workout is a star ----------
  // items: [{ day: "YYYY-MM-DD", t, kind: "lift" | "cardio" | "wod", load, pr }]. Stars sit on a spiral galaxy: the newest
  // week at the centre, each week further back one step further out along the arm; inside a week, the days of the week
  // spread along the arm. Same data in, same sky out (positions are seeded by the day, not random).
  const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 10000) / 10000; };
  const KIND_OFF = { lift: 0, cardio: .07, wod: -.07 };
  function skyLayout(items, now, opts = {}) {
    const step = opts.step || .42, grow = opts.grow || .17;   // radians and radius per week
    const today = new Date(now); today.setHours(12, 0, 0, 0);
    return items.map(it => {
      const [y, m, d] = it.day.split("-").map(Number), at = new Date(y, m - 1, d, 12);
      const daysAgo = Math.max(0, Math.round((today - at) / DAY)), w = Math.floor(daysAgo / 7), dow = (at.getDay() + 6) % 7;   // Monday 0
      const th = w * step + (3 - dow) * .055, r = 1.1 + w * grow + (KIND_OFF[it.kind] || 0) + (hash(it.day + it.kind) - .5) * .08;
      return { x: Math.cos(th) * r, y: (hash(it.day) - .5) * .3, z: Math.sin(th) * r, week: w, dow, daysAgo,
        size: Math.min(1.6, .55 + .25 * Math.sqrt(it.load || 1)) + (it.pr ? .6 : 0), kind: it.kind, pr: !!it.pr };
    });
  }
  // constellation lines: within a week, from one training day to the next; a consistent week (3+ training days) is a
  // strong constellation, and two consistent weeks in a row are joined. Returns [{ a, b (indexes into stars), strong }].
  function constellations(stars) {
    const byWeek = new Map(), lines = [];
    stars.forEach((s, i) => { if (!byWeek.has(s.week)) byWeek.set(s.week, []); byWeek.get(s.week).push(i); });
    const strong = new Set(), firstOf = new Map(), lastOf = new Map();
    for (const [w, idx] of byWeek) {
      const days = new Map(); for (const i of idx) { const k = stars[i].daysAgo; if (!days.has(k) || stars[i].pr) days.set(k, i); }   // one star per day carries the line
      const order = [...days.entries()].sort((a, b) => b[0] - a[0]).map(e => e[1]);   // oldest day first
      if (order.length >= 3) strong.add(w);
      for (let k = 1; k < order.length; k++) lines.push({ a: order[k - 1], b: order[k], strong: order.length >= 3 });
      firstOf.set(w, order[0]); lastOf.set(w, order[order.length - 1]);
    }
    for (const w of strong) if (strong.has(w + 1)) lines.push({ a: lastOf.get(w + 1), b: firstOf.get(w), strong: true, bridge: true });   // the older week's last day to this week's first
    return { lines, strongWeeks: strong.size, weeks: byWeek.size };
  }

  // the weekly replay: the last 7 days (oldest first) with the load per muscle, compared with the 7 days before, and one
  // insight to end on. events: [{ t, ms, load }]; dayOf(t) -> "YYYY-MM-DD"; records: records set this week (from prFlags)
  function weekReplay(events, now, dayOf, records = 0) {
    const DAY = 864e5, days = [], prevKeys = new Set();
    for (let k = 6; k >= 0; k--) days.push({ day: dayOf(now - k * DAY), load: 0, ms: {} });
    for (let k = 7; k < 14; k++) prevKeys.add(dayOf(now - k * DAY));
    const idx = new Map(days.map((d, i) => [d.day, i])), per = {}, last = {};
    let load = 0, prevLoad = 0; const prevDays = new Set();
    for (const e of events) {
      if (e.t > now) continue;
      for (const m of e.ms) last[m] = Math.max(last[m] || 0, e.t);
      const k = dayOf(e.t), i = idx.get(k);
      if (i !== undefined) { const d = days[i]; for (const m of e.ms) { d.ms[m] = (d.ms[m] || 0) + e.load; per[m] = (per[m] || 0) + e.load; } d.load += e.load; load += e.load; }
      else if (prevKeys.has(k)) { prevLoad += e.load; prevDays.add(k); }
    }
    const active = days.filter(d => d.load > 0).length;
    let top = null; for (const m of MUSCLES) if (per[m] > 0 && (!top || per[m] > per[top])) top = m;
    let idle = null, idleDays = 0;   // the trained muscle that's waited longest (only once it's been 5+ days)
    for (const m of MUSCLES) if (last[m]) { const dd = Math.floor((now - last[m]) / DAY); if (dd >= 5 && dd > idleDays) { idle = m; idleDays = dd; } }
    const change = prevLoad > 0 ? load / prevLoad - 1 : null;
    const kind = !active ? "rest" : records > 0 ? "records" : change === null ? "first" : change >= .15 ? "up" : change <= -.15 ? "down" : "steady";
    return { days, load, prevLoad, active, prevActive: prevDays.size, top, idle, idleDays, records, change, kind };
  }

  root.CoreModel = { MUSCLES, REC_TAU, REC_FULL, recovery, development, heat, heartbeat, beatAt, palette, prFlags, sessionsOf, rings, skyLayout, constellations, weekReplay };
})(typeof window !== "undefined" ? window : globalThis);
