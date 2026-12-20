// Counting reps from the camera: MediaPipe's pose landmarks (33 points, x/y 0-1, visibility) in, reps out. Pure, no DOM;
// tested in tests/reps.test.mjs. Each exercise follows one joint angle on the side the camera sees better: you start
// extended (a high angle), bend through the bottom (below `low`) and come back (above `high`): one rep. Coming back from
// only part of the way down (below `partial`, never below `low`) is a no-rep: it isn't counted, and you're told.
(function (root) {
  const I = { nose: 0, ls: 11, rs: 12, le: 13, re: 14, lw: 15, rw: 16, lh: 23, rh: 24, lk: 25, rk: 26, la: 27, ra: 28 };
  const side = (a, b, c) => [[`l${a}`, `l${b}`, `l${c}`], [`r${a}`, `r${b}`, `r${c}`]];
  const SPEC = {
    pushup:    { j: side("s", "e", "w"), low: 100, high: 150, partial: 135, cue: "Chest lower" },
    squat:     { j: side("h", "k", "a"), low: 110, high: 155, partial: 140, cue: "Deeper" },
    lunge:     { j: side("h", "k", "a"), low: 115, high: 155, partial: 140, cue: "Knee lower" },
    pullup:    { j: side("s", "e", "w"), low: 85, high: 145, partial: 120, atBottom: true, cue: "Chin higher" },   // counted at the top
    kneeraise: { j: side("s", "h", "k"), low: 115, high: 155, partial: 140, atBottom: true, cue: "Knees higher" },
    legraise:  { j: side("s", "h", "k"), low: 120, high: 155, partial: 140, atBottom: true, cue: "Legs higher" },
  };
  function angle(a, b, c) {
    const x1 = a.x - b.x, y1 = a.y - b.y, x2 = c.x - b.x, y2 = c.y - b.y, d = Math.hypot(x1, y1) * Math.hypot(x2, y2) || 1;
    return Math.acos(Math.max(-1, Math.min(1, (x1 * x2 + y1 * y2) / d))) * 180 / Math.PI;
  }
  function counter(ex) {
    const sp = SPEC[ex]; if (!sp) return null;
    let st = "wait", sm = null, min = 180, n = 0; const times = [];
    return {
      get n() { return n; }, get times() { return times.slice(); }, spec: sp,
      push(lm, t) {
        if (!lm) return { seen: false, ev: null, n };
        // the better-seen side
        const vis = s => Math.min(...s.map(k => (lm[I[k]] && lm[I[k]].visibility != null ? lm[I[k]].visibility : 1)));
        const s = vis(sp.j[0]) >= vis(sp.j[1]) ? sp.j[0] : sp.j[1];
        if (vis(s) < .5) return { seen: false, ev: null, n };
        const a = angle(lm[I[s[0]]], lm[I[s[1]]], lm[I[s[2]]]);
        sm = sm == null ? a : sm + (a - sm) * .55;   // a little smoothing against jitter
        let ev = null;
        if (st === "wait") { if (sm > sp.high) st = "top"; }   // ready once you're extended
        else if (st === "top") { if (sm < sp.partial) { st = "down"; min = sm; } }
        else if (st === "down") {
          min = Math.min(min, sm);
          if (sp.atBottom && min < sp.low && !this._hit) { this._hit = true; n++; times.push(t); ev = "rep"; }
          if (sm > sp.high) {
            if (min < sp.low) { if (!sp.atBottom) { n++; times.push(t); ev = "rep"; } }
            else ev = "norep";
            st = "top"; this._hit = false;
          }
        }
        return { seen: true, angle: sm, ev, n };
      },
    };
  }
  root.Reps = { SPEC, counter, angle, I };
})(typeof window !== "undefined" ? window : globalThis);
