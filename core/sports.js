// More sports for the figure's idle moves (core/moves.js passes in its pose helpers; core/gear.js models their gear).
// Same conventions as moves.js: keys are [time (s), pose], every move starts and ends at rest (R0).
export const SPORT_PROPS = ["bball", "vball", "brack", "shuttle", "paddle", "pball", "tttable", "cball", "hstick", "puck", "rugby", "hball", "lstick", "lball",
  "sftball", "mitt", "sqrack", "sqball", "bike", "erg", "skis", "surf", "skate", "kayak", "kpaddle", "blades", "stone", "broom", "bowl",
  "belt", "foil", "bow", "bowd", "arrow", "afly", "dart", "dfly", "dboard", "cue", "cueball", "ptable", "pool", "board",
  "wall", "shot", "disc", "discfly", "hammer", "hjbar", "mat", "sand", "hurdle", "frisbee"];

export function sportMoves(h) {
  const { P, sym, B, hips, R0, add, HAND_A, HAND_B, dirV, lean, RUN_A, RUN_B, RUN_MID_AB, RUN_MID_BA, mirrorPose, matrices, enrich, apply, BONE, HEEL, TOE } = h;
  const on = (bone, pt, off) => ({ bone, pt, off });
  const out = [];
  const PALM = add(HAND_A, [-.075, -.06, .03]);   // a ball held in hand A's palm (rest coordinates: the palm faces in)
  const vis = (o, k) => o.map(([t, p], i) => [t, k[i] ? P(p, k[i]) : p]);
  const TAU = 2 * Math.PI;
  // a held pose eases off a touch (a share k of the way back toward standing), so a hold settles instead of freezing
  const settle = (pose, k) => { const o = {}; for (const n in pose) o[n] = Array.isArray(pose[n]) ? pose[n].map(v => v * (1 - k)) : pose[n]; return o; };
  // a leg reaching for a point: the hip and knee angles (in the leg's own side plane) that put its ankle at target
  // (y, z) with the hip at (y, z); the knee bends forward, as knees do
  const L1 = .4155, L2 = .4;
  function legTo(hip, tgt) {
    const dy = tgt[0] - hip[0], dz = tgt[1] - hip[1], D = Math.min(L1 + L2 - 1e-4, Math.hypot(dy, dz));
    const phi = Math.atan2(-dz, -dy), a = Math.acos((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D)), k = Math.PI - Math.acos((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2));
    return { thigh: phi - a, shin: k };
  }
  const legs = (at, a, b) => { const hip = [.9 + at[1], at[2]], A = legTo(hip, a), Bb = legTo(hip, b);
    return { thighA: [A.thigh, 0, 0], shinA: [A.shin, 0, 0], thighB: [Bb.thigh, 0, 0], shinB: [Bb.shin, 0, 0] }; };
  const WALK_A = P({ thighA: [-.42, 0, 0], shinA: [.2, 0, 0], thighB: B([.3, 0, 0]), shinB: B([.35, 0, 0]), armA: [.3, 0, .05], armB: B([-.35, 0, .05]), foreB: B([-.3, 0, 0]), at: [0, -.03, 0] });
  const WALK_B = mirrorPose(WALK_A);
  // set a pose down on the floor: the body rises or sinks until its lowest hand or foot just touches it
  const floorAt = (pose, y0 = .03) => {
    const M = matrices(enrich({ ...pose }, { air: true }, 0)), pts = [apply(M[BONE.handA], HAND_A), apply(M[BONE.handB], HAND_B)];
    for (const sd of ["A", "B"]) pts.push(apply(M[BONE["foot" + sd]], HEEL[sd]), apply(M[BONE["foot" + sd]], TOE[sd]));
    const low = Math.min(...pts.map(p => p[1])), a = pose.at || [0, 0, 0];
    return P(pose, { at: [a[0], a[1] + y0 - low, a[2]] });
  };
  const stride = (i, o = {}) => P(i % 2 ? RUN_B : RUN_A, o), mid = (i, o = {}) => P(i % 2 ? RUN_MID_BA : RUN_MID_AB, o);

  // ---------- basketball: dribbling with crossovers, then a jump shot ----------
  {
    const legs = sym({ thigh: [-.5, 0, .1], shin: [.8, 0, 0] }), base = { at: [0, -.12, 0], torso: [.32, 0, 0], head: [-.25, 0, 0] };
    const guardB = { armB: B([-.65, 0, .35]), foreB: B([-1.25, 0, 0]) }, guardA = { armA: [-.65, 0, .35], foreA: [-1.25, 0, 0] };
    const upA = P(legs, base, guardB, { armA: [-.55, 0, .28], foreA: [-.95, 0, 0] }), downA = P(legs, base, guardB, { armA: [-.38, 0, .22], foreA: [-.25, 0, 0], at: [0, -.15, 0] });
    const upB = P(legs, base, guardA, { armB: B([-.55, 0, .28]), foreB: B([-.95, 0, 0]) }), downB = P(legs, base, guardA, { armB: B([-.38, 0, .22]), foreB: B([-.25, 0, 0]), at: [0, -.15, 0] });
    const cross = P(legs, base, { armA: [-.45, 0, .05], foreA: [-.6, 0, 0], armB: B([-.45, 0, .05]), foreB: B([-.6, 0, 0]), at: [0, -.16, 0], torso: [.36, 0, 0] });
    const SET = P(sym({ thigh: [-.75, 0, .08], shin: [1.15, 0, 0] }), { at: [0, -.22, 0], torso: [.18, .15, 0], head: [-.2, -.1, 0],
      armA: [-1.55, 0, .12], foreA: [-1.55, 0, 0], armB: B([-1.45, 0, .45]), foreB: B([-1.55, 0, .25]) });
    const RISE = P(sym({ thigh: [-.25, 0, .06], shin: [.4, 0, 0] }), { at: [0, .08, 0], torso: [.05, .1, 0], head: [-.15, -.05, 0],
      armA: [-2.35, 0, .12], foreA: [-1.25, 0, 0], armB: B([-2.1, 0, .45]), foreB: B([-1.3, 0, .2]) });
    const SHOT = P(sym({ thigh: [-.12, 0, .05], shin: [.3, 0, 0] }), { at: [0, .3, .03], torso: [0, .05, 0], head: [-.2, 0, 0],
      armA: [-2.8, 0, .1], foreA: [-.2, 0, 0], armB: B([-2.3, 0, .55]), foreB: B([-.9, 0, .2]) });
    const HANG = P(SHOT, { armA: [-2.6, 0, .1], foreA: [-.45, 0, 0], at: [0, .22, .05] });
    const LAND = P(sym({ thigh: [-.55, 0, .08], shin: [.9, 0, 0] }), { at: [0, -.14, .08], torso: [.25, 0, 0], head: [-.25, 0, 0],
      armA: [-1.9, 0, .15], foreA: [-.6, 0, 0], armB: B([-.6, 0, .3]), foreB: B([-.9, 0, 0]) });
    const keys = [[0, R0], [.7, upA]], hops = [];
    const PER = .52, handA = d => on("handA", HAND_A, [0, -.135, d]), handB = d => on("handB", HAND_B, [0, -.135, d]);
    const floorA = [.33, .12, .46], floorB = [-.33, .12, .46], mid = [0, .12, .5];
    // each bounce: the hand meets the ball at the top (tc), rides it down and lets go (tr), it hits the floor (tf), comes back
    let t = .9, hand = "A";
    const plan = ["A", "A", "A", "X", "B", "B", "X", "A"];
    let prevEnd = null;
    for (const s of plan) {
      const up = s === "A" ? upA : s === "B" ? upB : null;
      const tc = t, tr = t + .12, tf = tr + .17, next = t + PER;
      const h0 = hand === "A" ? handA : handB;
      if (s === "X") {   // a crossover: pushed low and across, the other hand takes it
        keys.push([tc, hand === "A" ? upA : upB], [tr + .05, cross]);
        const other = hand === "A" ? "B" : "A", h1 = other === "A" ? handA : handB;
        hops.push([tc, prevEnd || h0(.02), tr, h0(.06), 0], [tr, h0(.06), tf, mid, 0], [tf, mid, next, h1(.03), 0]);
        prevEnd = h1(.03); hand = other;
      } else {
        keys.push([tc, up], [tr + .06, s === "A" ? downA : downB]);
        hops.push([tc, prevEnd || h0(.02), tr, h0(.06), 0], [tr, h0(.06), tf, s === "A" ? floorA : floorB, 0], [tf, s === "A" ? floorA : floorB, next, h0(.03), 0]);
        prevEnd = h0(.03);
      }
      t = next;
    }
    // the gather: both hands bring it up to the set point, a dip, the jump, released near the top
    keys.push([t, upA], [t + .35, SET], [t + .6, SET], [t + .85, RISE]);
    const rt = t + 1.05;
    keys.push([rt, SHOT], [rt + .3, HANG], [rt + .62, LAND], [rt + 1.6, P(LAND, { at: [0, -.08, .08] })], [rt + 2.6, R0]);
    hops.push([t, prevEnd, t + .35, on("handA", HAND_A, [-.1, .06, .07]), 0]);
    const hold = [[0, .9, "handA", HAND_A, [0, -.12, .02]], [t + .35, rt, "handA", HAND_A, [-.1, .06, .07]]];
    // (the first touch comes from the hold's point)
    hops[0][1] = on("handA", HAND_A, [0, -.12, .02]);
    out.push({ name: "basketball", face: .75, dist: 5.6, keys: keys.map(([k, p], i) => [k, i === 1 ? P(p, { "~bball": 1 }) : p]).concat(),
      hops, hold, throw: { t0: rt, bone: "handA", pt: HAND_A, off: [-.1, .06, .07], v: dirV(7.3, .93, -.02) },
      ballSpin: [[0, [0, 0, 0]], [rt, [0, 0, 0]], [rt + 1.6, [-25, 0, 0]]] });
    const k = out[out.length - 1].keys; k[k.length - 3] = [k[k.length - 3][0], P(k[k.length - 3][1], { "~bball": 1 })]; k[k.length - 2] = [k[k.length - 2][0], P(k[k.length - 2][1], { "~bball": 0 })];
  }

  // ---------- volleyball: a forearm pass, then the approach and a jump spike ----------
  {
    const READY = P(sym({ thigh: [-.6, 0, .15], shin: [.9, 0, 0], arm: [-.5, 0, .15], fore: [-.8, 0, 0] }), { at: [0, -.16, 0], torso: [.35, 0, 0], head: [-.3, 0, 0] });
    const BUMP = P(sym({ thigh: [-.75, 0, .15], shin: [1.05, 0, 0], arm: [-1.0, 0, -.14], fore: [-.05, 0, 0] }), { at: [0, -.22, .05], torso: [.42, 0, 0], head: [-.35, 0, 0] });
    const STEP = P(RUN_B, { at: [0, -.04, .1], torso: [.3, 0, 0] }), STEP2 = P(RUN_A, { at: [0, -.02, .2], torso: [.35, 0, 0] });
    const LOAD = P(sym({ thigh: [-.95, 0, .1], shin: [1.4, 0, 0], arm: [.95, 0, .15], fore: [-.2, 0, 0] }), { at: [0, -.33, .3], torso: [.7, 0, 0], head: [-.55, 0, 0] });
    const JUMP = P(sym({ thigh: [-.3, 0, .08], shin: [.55, 0, 0] }), { at: [0, .45, .35], torso: [-.1, .35, 0], head: [-.3, -.25, 0],
      armA: [-2.5, 0, .45], foreA: [-1.7, 0, 0], armB: B([-2.75, 0, .1]), foreB: B([-.2, 0, 0]) });
    const HIT = P(sym({ thigh: [-.55, 0, .08], shin: [.95, 0, 0] }), { at: [0, .55, .4], torso: [.35, -.35, 0], head: [-.35, .2, 0],
      armA: [-2.95, 0, .12], foreA: [-.08, 0, 0], armB: B([-1.2, 0, .1]), foreB: B([-.8, 0, 0]) });
    const LAND = P(sym({ thigh: [-.75, 0, .12], shin: [1.15, 0, 0] }), { at: [0, -.22, .45], torso: [.5, -.1, 0], head: [-.4, 0, 0],
      armA: [-.4, 0, .2], foreA: [-.5, 0, 0], armB: B([-.6, 0, .3]), foreB: B([-.8, 0, 0]) });
    const tb = 1.75, th = 3.9;
    const keys = vis([[0, R0], [.8, READY], [1.3, P(READY, { at: [0, -.13, 0], torso: [.3, 0, 0] })], [tb, BUMP], [2.35, READY], [2.75, STEP], [3.05, STEP2], [3.35, LOAD], [3.68, JUMP], [th, HIT], [4.3, LAND],
      [5.3, P(LAND, { at: [0, -.12, .45] })], [6.4, R0]], [{ "~vball": 0 }, null, { "~vball": 1 }, null, null, null, null, null, null, null, null, null, { "~vball": 0 }]);
    const plat = on("foreA", [.3, .97, .08], [-.12, .02, .03]), hit = on("handA", HAND_A, [0, .11, .04]);
    out.push({ name: "volleyball", face: .8, dist: 6, keys,
      hops: [[1.0, [.3, 2.6, 6], tb, plat, .9], [tb, plat, th, hit, .7], [th, hit, th + .32, [.05, .105, 4.2], 0], [th + .32, [.05, .105, 4.2], th + 1.4, [0, .105, 7.5], .5]],
      ballSpin: [[0, [0, 0, 0]], [th, [3, 0, 0]], [th + 1.4, [30, 0, 0]]] });
  }

  // ---------- badminton: a split step, back to the shuttle, a jump smash ----------
  {
    const RDY = P(sym({ thigh: [-.4, 0, .15], shin: [.65, 0, 0] }), { at: [0, -.11, 0], torso: [.25, 0, 0], head: [-.2, 0, 0],
      armA: [-.9, 0, .25], foreA: [-1.0, 0, 0], prop: [-1.2, 0, 0], armB: B([-.7, 0, .3]), foreB: B([-.9, 0, 0]) });
    const BACK = hips(P(sym({ thigh: [-.35, 0, .12], shin: [.7, 0, 0] }), { at: [0, -.1, -.25], torso: [-.25, .9, 0], head: [-.4, -.7, 0],
      armA: [-.2, 0, 1.55], foreA: [0, 0, 2.0], prop: [1.0, 0, 0], armB: B([-2.75, 0, .2]), foreB: B([-.1, 0, 0]) }), .4);
    const SMASH = hips(P({ at: [0, .3, -.15], torso: [.35, -.3, 0], head: [-.45, .2, 0], armA: [-3.0, 0, .1], foreA: [-.05, 0, 0], prop: [-.5, 0, 0],
      armB: B([-1.0, 0, -.2]), foreB: B([-1.1, 0, 0]), thighA: [-.6, 0, .05], shinA: [1.0, 0, 0], thighB: B([.3, 0, .05]), shinB: B([.6, 0, 0]) }), -.3);
    const FOL = hips(P({ at: [0, -.13, 0], torso: [.6, -.5, 0], head: [-.4, .35, 0], armA: [-.6, 0, -.7], foreA: [-.5, 0, 0], prop: [-.4, 0, 0],
      armB: B([.2, 0, .3]), foreB: B([-1.1, 0, 0]), thighA: [-.65, 0, .1], shinA: [.85, 0, 0], thighB: B([-.1, 0, .05]), shinB: B([.45, 0, 0]) }), -.35);
    const ht = 3.3, head = on("prop", add(HAND_A, [0, -.5, 0]));
    const keys = vis([[0, R0], [.8, RDY], [1.15, P(RDY, { at: [0, -.02, 0] })], [1.35, P(RDY, { at: [0, -.15, 0] })], [1.85, P(BACK, { at: [0, -.1, -.1] })], [2.7, BACK],
      [3.05, P(BACK, { at: [0, .15, -.2] })], [ht, SMASH], [3.65, FOL], [4.6, settle(FOL, .18)], [5.2, RDY], [6.2, R0]],
      [{ "~shuttle": 0 }, null, { "~shuttle": 1 }, null, null, null, null, null, null, null, { "~shuttle": 0 }]);
    out.push({ name: "badminton", props: ["brack"], face: .9, dist: 5.6, keys,
      hops: [[1.2, [-.2, 2.5, 6.5], ht, head, 2.0], [ht, head, ht + .4, [-.1, .03, 5.2], 0]], ballSpin: [[0, [-.7, 0, 0]], [ht, [-1.4, 0, 0]], [ht + .1, [.6, 0, 0]]] });
  }

  // ---------- table tennis: a forehand topspin rally at the table ----------
  {
    const RDY = P(sym({ thigh: [-.5, 0, .2], shin: [.8, 0, 0] }), { at: [0, -.14, 0], torso: [.45, 0, 0], head: [-.35, 0, 0],
      armA: [-.45, 0, .35], foreA: [-1.35, 0, 0], prop: [-.3, 0, 0], armB: B([-.5, 0, .3]), foreB: B([-1.3, 0, 0]) });
    const BK = P(RDY, { torso: [.45, .55, 0], head: [-.35, -.4, 0], armA: [-.1, 0, .6], foreA: [-.75, 0, 0], prop: [-.15, 0, 0], at: [.05, -.17, 0] });
    const HT = P(RDY, { torso: [.42, -.1, 0], head: [-.35, .05, 0], armA: [-.85, 0, .4], foreA: [-1.3, 0, 0], prop: [-.5, 0, 0], at: [-.01, -.14, .03] });
    const FL = P(RDY, { torso: [.36, -.45, 0], head: [-.3, .3, 0], armA: [-1.6, 0, .12], foreA: [-1.9, 0, 0], prop: [-.7, 0, 0], at: [-.04, -.12, .03] });
    const keys = [[0, R0], [.8, P(RDY, { "~pball": 0 })], [1.2, P(RDY, { "~pball": 1 })]], hops = [], paddle = on("prop", add(HAND_A, [.01, -.13, 0]));
    hops.push([1.0, [.15, .95, 3.9], 1.35, [.3, .78, 1.0], .22], [1.35, [.3, .78, 1.0], 1.7, paddle, .12]);
    let th = 1.7;
    for (let i = 0; i < 4; i++) {
      keys.push([th - .3, BK], [th, HT], [th + .15, FL], [th + .55, RDY]);
      const far = [.1 - .12 * i, .78, 2.75], opp = [-.1 + .1 * i, .95, 3.9], near = [.3, .78, .95];
      hops.push([th, paddle, th + .3, far, .2], [th + .3, far, th + .55, opp, .12]);
      if (i < 3) hops.push([th + .55, opp, th + .8, near, .22], [th + .8, near, th + 1.0, paddle, .12]);
      th += 1.0;
    }
    keys.push([th + .2, P(RDY, { "~pball": 0 })], [th + 1.1, R0]);
    out.push({ name: "table tennis", props: ["paddle", "tttable"], face: .7, keys, hops });
  }

  // ---------- cricket: a fast bowler's run-up, bound, delivery and follow-through ----------
  {
    const DEL = hips(P({ torso: [-.2, 1.1, 0], head: [0, -1.0, 0], armB: B([-2.7, 0, .2]), foreB: B([-.2, 0, 0]), armA: [.8, 0, .2], foreA: [-.15, 0, 0],
      thighB: B([-.65, 0, 0]), shinB: B([.35, 0, 0]), thighA: [.2, 0, 0], shinA: [.45, 0, 0], at: [0, -.04, .1] }), .5);
    const FF = hips(P({ torso: [.1, .6, 0], head: [-.1, -.55, 0], armA: [2.2, 0, .15], foreA: [0, 0, 0], armB: B([-1.5, 0, .6]), foreB: B([-1.2, 0, 0]),
      thighB: B([-.45, 0, 0]), shinB: B([.05, 0, 0]), thighA: [.45, 0, 0], shinA: [.85, 0, 0], at: [0, -.07, .25] }), .25);
    const REL = hips(P({ torso: [.45, -.2, 0], head: [-.25, .2, 0], armA: [3.3, 0, .1], foreA: [0, 0, 0], armB: B([-.2, 0, .5]), foreB: B([-1.0, 0, 0]),
      thighB: B([-.4, 0, 0]), shinB: B([.05, 0, 0]), thighA: [.25, 0, 0], shinA: [1.1, 0, 0], at: [0, -.07, .35] }), -.2);
    const FOL = hips(P({ torso: [1.0, -.6, 0], head: [-.6, .4, 0], armA: [5.6, 0, -.6], foreA: [-.3, 0, 0], armB: B([.6, 0, .3]), foreB: B([-.6, 0, 0]),
      thighA: [-1.0, 0, 0], shinA: [1.0, 0, 0], thighB: B([-.2, 0, 0]), shinB: B([.3, 0, 0]), at: [0, -.15, .55] }), -.4);
    const keys = [[0, R0], [.8, P(RDY0(), {})]];
    function RDY0() { return P(sym({ arm: [-.3, 0, .05], fore: [-1.2, 0, 0] }), { torso: [.1, 0, 0] }); }
    let t = 1.2;
    for (let i = 0; i < 6; i++) { keys.push([t, lean(i % 2 ? RUN_B : RUN_A, .1)]); if (i < 5) keys.push([t + .14, lean(i % 2 ? RUN_MID_BA : RUN_MID_AB, .1)]); t += .28; }
    const BOUND = P({ at: [0, .28, .05], torso: [-.05, .7, 0], head: [-.1, -.6, 0], armA: [-2.4, 0, .1], foreA: [-1.0, 0, 0], armB: B([-2.5, 0, .1]), foreB: B([-.8, 0, 0]),
      thighA: [.2, 0, 0], shinA: [.9, 0, 0], thighB: B([-1.0, 0, 0]), shinB: B([1.2, 0, 0]) });
    // (the bowling arm windmills on round from the bound: up, back, over the top and down across, one full turn)
    keys.push([t + .15, P(BOUND, { armA: [-.4, 0, .3], foreA: [-1.5, 0, 0] })], [t + .45, DEL], [t + .62, FF]);
    const rt = t + .74;
    keys.push([rt, REL], [rt + .25, FOL], [rt + 1.3, P(FOL, { at: [0, -.1, .6] })], [rt + 2.4, { armA: [TAU, 0, 0] }]);
    out.push({ name: "cricket", face: 1.15, dist: 5.8, keys: vis(keys, { 1: { "~cball": 1 }, [keys.length - 2]: { "~cball": 0 } }),
      hold: [[0, rt, "handA", PALM]], throw: { t0: rt, bone: "handA", pt: PALM, v: dirV(19, -.1, 0) }, ballSpin: [[0, [0, 0, 0]], [rt, [0, 0, 0]], [rt + 1, [-60, 0, 0]]] });
  }

  // ---------- ice hockey: a slap shot ----------
  {
    // (arms solved so the shaft runs from the top hand at the hip, through the lower hand, to the blade on the ice)
    const LEGS = sym({ thigh: [-.55, 0, .25], shin: [.85, 0, 0] });
    const ST = P(LEGS, { at: [0, -.2, 0], torso: [.65, .25, 0], head: [-.55, -.2, 0], armA: [-.9, .61, -.26], foreA: [0, 0, 0], armB: [.39, 1.32, -.32], foreB: [-1.96, 0, 0] });
    const WIND = P(LEGS, { at: [.05, -.12, 0], root: [0, .4, 0], torso: [.35, .5, 0], head: [-.3, -.7, 0], armA: [.14, .06, .75], foreA: [-2.34, 0, 0], armB: [.1, 1.18, .76], foreB: [-2.08, 0, 0] });
    const IMP = P(LEGS, { at: [-.03, -.22, .05], root: [0, -.15, 0], torso: [.75, .25, 0], head: [-.65, 0, 0], armA: [-.91, 1.48, -.3], foreA: [0, 0, 0], armB: [-.05, 1.2, .2], foreB: [-1.91, 0, 0] });
    const FOL = { thighA: [-.2, 0, .2], shinA: [.4, 0, 0], thighB: B([-.7, 0, .2]), shinB: B([1.0, 0, 0]), at: [-.06, -.12, .1], root: [0, -.4, 0], torso: [.3, -.2, 0], head: [-.3, .4, 0],
      armA: [-1.29, .18, -.41], foreA: [-.85, 0, 0], armB: [-1.51, 1.49, .81], foreB: [-1.56, 0, 0] };
    const ti = 3.1, blade = on("tool", [1.06, 0, .12]);
    const keys = vis([[0, R0], [.9, ST], [1.4, P(ST, { at: [-.04, -.2, 0], torso: [.65, .4, 0] })], [1.8, P(ST, { at: [.04, -.2, 0], torso: [.65, .1, 0] })], [2.1, ST], [2.75, WIND], [ti, IMP], [ti + .3, FOL], [ti + 1.3, FOL], [ti + 2.3, R0]],
      { 1: { "~puck": 1 }, 7: { "~puck": 1 }, 8: { "~puck": 0 } });
    out.push({ name: "ice hockey", props: ["hstick"], tool: {}, face: .9, dist: 5.6, keys,
      hold: [[0, ti, "tool", [1.06, -.03, .12]]], hops: [[ti, blade, ti + .5, [-.4, .5, 11], 0]] });
  }

  // ---------- rugby: running with the ball, then a spin pass off the hip ----------
  {
    const carry = { armA: [-.75, 0, -.3], foreA: [-1.25, 0, 0], armB: B([-.75, 0, -.3]), foreB: B([-1.25, 0, 0]) };
    const WIND = hips(P(sym({ thigh: [-.35, 0, .15], shin: [.5, 0, 0] }), { at: [.05, -.1, 0], torso: [.25, .7, 0], head: [-.15, -.9, 0],
      armA: [-.5, 0, .25], foreA: [-1.0, 0, 0], armB: B([-1.15, 0, -.65]), foreB: B([-.8, 0, 0]) }), .3);
    const PASS = hips(P(sym({ thigh: [-.35, 0, .15], shin: [.5, 0, 0] }), { at: [-.1, -.1, .05], torso: [.2, -.65, 0], head: [-.1, -.8, 0],
      armA: [-1.35, 0, -.7], foreA: [-.35, 0, 0], armB: B([-1.1, 0, .6]), foreB: B([-.2, 0, 0]) }), -.3);
    const keys = [[0, R0], [.8, P(carry, { "~rugby": 1 })]];
    let t = 1.2; for (let i = 0; i < 6; i++) { keys.push([t, lean(P(i % 2 ? RUN_B : RUN_A, carry), .05)]); t += .3; }
    keys.push([t + .3, WIND]); const rt = t + .55; keys.push([rt, PASS], [rt + .3, P(PASS, { armA: [-1.5, 0, -.9], armB: B([-1.25, 0, .8]) })], [rt + 1.0, P(PASS, { "~rugby": 1 })], [rt + 1.5, P(PASS, { "~rugby": 0 })], [rt + 2.5, R0]);
    const grip = add(HAND_A, [-.12, -.02, .05]);
    out.push({ name: "rugby", face: .5, dist: 5.8, keys, hold: [[0, rt, "handA", grip]], throw: { t0: rt, bone: "handA", pt: grip, v: dirV(10, .14, -1.05), spin: 25 } });
  }

  // ---------- handball: three steps, a jump, the shot ----------
  {
    const COCK = hips(P({ at: [0, .38, .1], torso: [-.1, .85, 0], head: [-.1, -.8, 0], armA: [-.15, 0, 1.45], foreA: [0, 0, 1.6], armB: B([-1.6, 0, .3]), foreB: B([-.5, 0, 0]),
      thighA: [.15, 0, 0], shinA: [.7, 0, 0], thighB: B([-1.2, 0, 0]), shinB: B([1.1, 0, 0]) }), .35);
    const THROW = hips(P({ at: [0, .3, .2], torso: [.45, -.45, 0], head: [-.25, .3, 0], armA: [-2.5, 0, .35], foreA: [-.25, 0, 0], armB: B([-.3, 0, .4]), foreB: B([-1.2, 0, 0]),
      thighA: [-.3, 0, 0], shinA: [.9, 0, 0], thighB: B([-1.0, 0, 0]), shinB: B([.9, 0, 0]) }), -.3);
    const LAND = P(sym({ thigh: [-.6, 0, .12], shin: [.9, 0, 0] }), { at: [0, -.17, .3], torso: [.5, -.3, 0], head: [-.3, .2, 0], armA: [-.8, 0, -.4], foreA: [-.4, 0, 0], armB: B([-.4, 0, .3]), foreB: B([-1.0, 0, 0]) });
    const hb = add(HAND_A, [-.07, -.08, .03]);
    const keys = [[0, R0], [.8, P(sym({ thigh: [-.3, 0, .1], shin: [.5, 0, 0] }), { at: [0, -.08, 0], torso: [.25, 0, 0], armA: [-.7, 0, .1], foreA: [-1.0, 0, 0], armB: B([-.5, 0, .2]), foreB: B([-1.1, 0, 0]), "~hball": 1 })]];
    let t = 1.3; for (let i = 0; i < 3; i++) { keys.push([t, P(i % 2 ? RUN_B : RUN_A, { armA: [-1.0, 0, .3], foreA: [-1.2, 0, 0], at: [0, .04, .1 * i] })]); t += .3; }
    keys.push([t + .25, COCK]); const rt = t + .5;
    keys.push([rt, THROW], [rt + .35, LAND], [rt + 1.3, P(LAND, { "~hball": 1 })], [rt + 1.7, P(LAND, { "~hball": 0 })], [rt + 2.6, R0]);
    out.push({ name: "handball", face: 1.0, dist: 5.8, keys, hold: [[0, rt, "handA", hb]], throw: { t0: rt, bone: "handA", pt: hb, v: dirV(19, -.08, .05) },
      ballSpin: [[0, [0, 0, 0]], [rt, [0, 0, 0]], [rt + 1, [-30, 0, 0]]] });
  }

  // ---------- lacrosse: cradling, then an overhand shot ----------
  {
    const CR = P(sym({ thigh: [-.3, 0, .12], shin: [.45, 0, 0] }), { at: [0, -.07, 0], torso: [.2, .5, 0], head: [-.1, -.5, 0],
      armA: [-1.25, 0, .65], foreA: [-1.6, 0, 0], armB: B([-.7, 0, -.25]), foreB: B([-1.4, 0, 0]) });
    const CR2 = P(CR, { armA: [-1.4, 0, .5], foreA: [-1.75, 0, 0], torso: [.2, .4, 0] });
    const SHOT = hips(P(sym({ thigh: [-.3, 0, .12], shin: [.45, 0, 0] }), { thighB: B([-.6, 0, .1]), shinB: B([.3, 0, 0]), at: [0, -.08, .15], torso: [.35, -.4, 0], head: [-.15, .3, 0],
      armA: [-2.2, 0, .2], foreA: [-.55, 0, 0], armB: B([-.3, 0, -.15]), foreB: B([-1.95, 0, 0]) }), -.25);
    const FOL = hips(P(SHOT, { torso: [.55, -.65, 0], armA: [-1.5, 0, -.3], foreA: [-.3, 0, 0], at: [0, -.1, .25] }), -.15);
    const pocket = [.66, 0, .03], rt = 3.3;
    const keys = vis([[0, R0], [.9, CR], [1.3, CR2], [1.7, CR], [2.1, CR2], [2.5, CR], [2.95, hips(P(CR, { torso: [.15, .9, 0], at: [.04, -.08, -.05] }), .3)], [rt, SHOT], [rt + .3, FOL], [rt + 1.3, FOL], [rt + 2.3, R0]],
      { 1: { "~lball": 1 }, 8: { "~lball": 1 }, 9: { "~lball": 0 } });
    out.push({ name: "lacrosse", props: ["lstick"], tool: {}, face: .8, dist: 5.8, keys, hold: [[0, rt, "tool", pocket]], throw: { t0: rt, bone: "tool", pt: pocket, v: dirV(16, .12, -.05) } });
  }

  // ---------- softball: the windmill pitch ----------
  {
    const SET = P(sym({ thigh: [-.15, 0, .1], shin: [.25, 0, 0], arm: [-.6, 0, -.3], fore: [-1.5, 0, 0] }), { torso: [.1, 0, 0], at: [0, -.03, 0] });
    const UP = P(sym({ thigh: [-.15, 0, .1], shin: [.25, 0, 0] }), { armA: [-1.6, 0, .1], foreA: [-.1, 0, 0], armB: B([-1.3, 0, .2]), foreB: B([-.5, 0, 0]),
      thighB: B([-.8, 0, .1]), shinB: B([.5, 0, 0]), at: [0, -.04, .12], torso: [0, .4, 0], head: [0, -.35, 0] });
    const TOP = P(UP, { armA: [-3.14, 0, .1], foreA: [0, 0, 0], torso: [-.05, .6, 0], head: [0, -.55, 0], thighB: B([-.55, 0, .1]), shinB: B([.15, 0, 0]), at: [0, -.12, .33], armB: B([-1.25, 0, .4]), foreB: B([-.4, 0, 0]) });
    const BACK = P(TOP, { armA: [-4.75, 0, .15], torso: [0, .45, 0] });
    const REL = P(TOP, { armA: [-6.45, 0, .05], foreA: [-.15, 0, 0], torso: [.15, -.1, 0], head: [-.05, 0, 0], armB: B([-.4, 0, .3]), foreB: B([-1.4, 0, 0]), at: [0, -.13, .45],
      thighA: [.35, 0, 0], shinA: [.5, 0, 0], thighB: B([-.45, 0, .05]), shinB: B([.15, 0, 0]) });
    const FOL = P(REL, { armA: [-7.4, 0, 0], foreA: [-.9, 0, 0], torso: [.25, -.25, 0], thighA: [-.55, 0, 0], shinA: [.8, 0, 0], at: [0, -.09, .55] });
    const rt = 2.72;
    const keys = vis([[0, R0], [.9, SET], [1.6, SET], [1.95, UP], [2.2, TOP], [2.46, BACK], [rt, REL], [2.98, FOL], [3.9, FOL], [4.4, P(FOL, {})], [5.4, { armA: [-TAU, 0, 0] }]],
      { 1: { "~sftball": 1 }, 8: { "~sftball": 1 }, 9: { "~sftball": 0 } });
    out.push({ name: "softball", props: ["mitt"], face: 1.1, dist: 5.6, keys, hold: [[0, rt, "handA", PALM]], throw: { t0: rt, bone: "handA", pt: PALM, v: dirV(19, .06, 0) },
      ballSpin: [[0, [0, 0, 0]], [rt, [0, 0, 0]], [rt + 1, [-50, 0, 0]]] });
  }

  // ---------- squash: lunges to the front corners, a forehand and a backhand drive ----------
  {
    const T0 = P(sym({ thigh: [-.4, 0, .15], shin: [.65, 0, 0] }), { at: [0, -.1, 0], torso: [.3, 0, 0], head: [-.2, 0, 0],
      armA: [-.8, 0, .45], foreA: [-1.4, 0, 0], prop: [-.9, 0, 0], armB: B([-.6, 0, .3]), foreB: B([-1.2, 0, 0]) });
    const lungeA = { thighA: [-1.1, 0, .2], shinA: [1.2, 0, 0], thighB: B([.5, 0, .1]), shinB: B([.9, 0, 0]), at: [.1, -.35, .25] };
    const lungeB = { thighB: B([-1.1, 0, .2]), shinB: B([1.2, 0, 0]), thighA: [.5, 0, .1], shinA: [.9, 0, 0], at: [-.1, -.35, .25] };
    const FB = hips(P(lungeA, { torso: [.5, .6, 0], head: [-.3, -.5, 0], armA: [-.5, 0, 1.1], foreA: [-1.6, 0, 0], prop: [.4, 0, 0], armB: B([-.9, 0, .4]), foreB: B([-.8, 0, 0]) }), .2);
    const FH = P(FB, { torso: [.55, -.05, 0], head: [-.35, 0, 0], armA: [-1.0, 0, .5], foreA: [-.3, 0, 0], prop: [-1.5, 0, 0] });
    const FF = P(FB, { torso: [.45, -.5, 0], head: [-.3, .3, 0], armA: [-2.0, 0, -.4], foreA: [-1.3, 0, 0], prop: [-1.0, 0, 0] });
    const BB = hips(P(lungeB, { torso: [.5, -.6, 0], head: [-.3, .5, 0], armA: [-1.2, 0, -1.1], foreA: [-1.6, 0, 0], prop: [.2, 0, 0], armB: B([-.6, 0, .2]), foreB: B([-1.2, 0, 0]) }), -.2);
    const BH = P(BB, { torso: [.55, 0, 0], head: [-.35, 0, 0], armA: [-1.3, 0, .2], foreA: [-.2, 0, 0], prop: [-1.4, 0, 0] });
    const BF = P(BB, { torso: [.45, .45, 0], head: [-.3, -.3, 0], armA: [-2.2, 0, .9], foreA: [-.4, 0, 0], prop: [-.8, 0, 0], armB: B([-.2, 0, .7]), foreB: B([-.6, 0, 0]) });
    const f = 2.3, b = 4.6, head = on("prop", add(HAND_A, [0, -.48, 0]));
    const keys = vis([[0, R0], [.8, T0], [1.4, T0], [1.95, FB], [f, FH], [f + .2, FF], [3.2, T0], [3.6, T0], [4.25, BB], [b, BH], [b + .2, BF], [5.6, T0], [6.1, P(T0, {})], [7.0, R0]],
      { 1: { "~sqball": 0 }, 2: { "~sqball": 1 }, 11: { "~sqball": 1 }, 12: { "~sqball": 0 } });
    out.push({ name: "squash", props: ["sqrack"], face: .5, keys,
      hops: [[1.4, [.6, .9, 4.5], 1.9, [.7, .02, 1.3], .3], [1.9, [.7, .02, 1.3], f, head, .15], [f, head, f + .5, [.2, 1.0, 4.6], .1], [f + .5, [.2, 1.0, 4.6], 4.0, [-.6, .02, 1.5], .6],
        [4.0, [-.6, .02, 1.5], b, head, .2], [b, head, b + .5, [-.1, .8, 4.6], .1], [b + .5, [-.1, .8, 4.6], 5.8, [.1, .02, 2.5], .4]] });
  }

  // ---------- cycling: riding a road bike, pedalling in the saddle, then out of it ----------
  {
    const at = [0, .02, -.28], up = { at, torso: [.95, 0, 0], head: [-.75, 0, 0], armA: [-1.02, .61, -.6], foreA: [-1.03, 0, 0], armB: [-1.02, -.61, .6], foreB: [-1.03, 0, 0] };
    const pedal = (th, at2) => { const p = q => [.3 + .17 * Math.cos(q) + .075, -.02 + .17 * Math.sin(q) - .07]; return legs(at2, p(th), p(th + Math.PI)); };
    const keys = [[0, R0], [1.0, P(up, legs(at, [.5, -.02], [.3, -.15]))]], RPS = 1.3, t0 = 1.4, N = 6;
    for (let i = 0; i <= N * 8; i++) {
      const th = i / 8 * TAU, t = t0 + i / 8 / RPS, dance = i > 4 * 8 ? Math.min(1, (i - 32) / 4) : 0;   // the last revolutions out of the saddle, rocking the bike
      const at2 = [Math.sin(th) * .05 * dance, at[1] + .12 * dance, at[2] + .12 * dance];
      keys.push([t, P(up, pedal(th, at2), { torso: [.95 - .25 * dance, 0, -.08 * Math.sin(th) * dance], at: at2 })]);
    }
    const te = t0 + N / RPS;
    keys.push([te + 1.1, P(up, legs(at, [.5, -.02], [.3, -.15]))], [te + 2.3, R0]);
    out.push({ name: "cycling", air: true, props: ["bike"], face: 1.25, dist: 5.6, keys });
  }

  // ---------- rowing: strokes on a rowing machine (legs, then back, then arms; and back again) ----------
  {
    const foot = [.28, .72];
    const pose = (z, tor, arms) => P(legs([0, -.52, z], foot, foot), { at: [0, -.52, z], torso: [tor, 0, 0], head: [-tor * .75, 0, 0] }, arms);
    const CATCH = pose(.12, .45, { armA: [-.75, .25, -.42], foreA: [-.6, 0, 0], armB: [-.75, -.25, .42], foreB: [-.6, 0, 0] });
    const LEGS = pose(-.3, .4, { armA: [-.8, .25, -.42], foreA: [-.4, 0, 0], armB: [-.8, -.25, .42], foreB: [-.4, 0, 0] });
    const SWING = pose(-.45, -.25, { armA: [-.85, .2, -.4], foreA: [-.4, 0, 0], armB: [-.85, -.2, .4], foreB: [-.4, 0, 0] });
    const FIN = pose(-.45, -.35, { armA: [-.28, 0, -.3], foreA: [-1.5, 0, 0], armB: [-.28, 0, .3], foreB: [-1.5, 0, 0] });
    const SIT = P(pose(-.1, .1, sym({ arm: [-.6, 0, -.2], fore: [-.6, 0, 0] })));
    const keys = [[0, R0], [1.2, SIT], [1.9, CATCH]]; let t = 1.9;
    for (let i = 0; i < 4; i++) { keys.push([t + .32, LEGS], [t + .55, SWING], [t + .78, FIN], [t + 1.15, SWING], [t + 1.55, LEGS], [t + 2.2, CATCH]); t += 2.2; }
    keys.push([t + .8, SIT], [t + 2.0, R0]);
    out.push({ name: "rowing", air: true, props: ["erg"], tool: {}, face: 1.3, dist: 5.6, keys });
  }

  // ---------- skiing: carved turns down the fall line, a pole plant into each ----------
  {
    const turn = s => P(sym({ thigh: [-.7, 0, .05], shin: [1.0, 0, 0], fore: [-.6, 0, 0] }), { at: [.1 * s, -.22, 0], root: [0, -.25 * s, .3 * s], torso: [.55, .2 * s, -.35 * s], head: [-.4, .1 * s, .1 * s],
      armA: [-.55, 0, .35], armB: B([-.55, 0, .35]) }, s > 0 ? { armB: B([-.95, 0, .3]), foreB: B([-.4, 0, 0]) } : { armA: [-.95, 0, .3], foreA: [-.4, 0, 0] });
    const MID = P(sym({ thigh: [-.55, 0, .05], shin: [.8, 0, 0], arm: [-.55, 0, .35], fore: [-.6, 0, 0] }), { at: [0, -.14, 0], torso: [.5, 0, 0], head: [-.4, 0, 0] });
    const keys = [[0, R0], [1.0, MID]]; let t = 1.0;
    for (let i = 0; i < 6; i++) { keys.push([t + .45, P(MID, { at: [0, -.08, 0] })], [t + 1.0, turn(i % 2 ? -1 : 1)], [t + 1.3, turn(i % 2 ? -1 : 1)]); t += 1.3; }
    keys.push([t + .6, MID], [t + 1.7, R0]);
    out.push({ name: "skiing", glide: true, props: ["skis"], face: .35, keys });
  }

  // ---------- surfing: riding the face, pumping, a bottom turn, a snap off the top ----------
  {
    const st = { thighA: [-.25, 0, .55], shinA: [.65, 0, 0], thighB: B([-.25, 0, .55]), shinB: B([.65, 0, 0]) };
    const RIDE = P(st, { at: [0, -.2, 0], torso: [.35, .7, 0], head: [-.2, -.75, 0], armA: [-.4, 0, .9], foreA: [-.4, 0, 0], armB: B([-.6, 0, .8]), foreB: B([-.4, 0, 0]) });
    const PUMP = P(RIDE, { at: [0, -.08, 0], thighA: [-.15, 0, .5], shinA: [.35, 0, 0], thighB: B([-.15, 0, .5]), shinB: B([.35, 0, 0]), torso: [.2, .7, 0] });
    const BOT = P(RIDE, { at: [-.08, -.32, 0], root: [0, 0, .2], torso: [.5, .9, -.3], head: [-.35, -.9, 0], armA: [-.2, 0, 1.3], foreA: [-.2, 0, 0], armB: B([-1.2, 0, .2]), foreB: B([-.3, 0, 0]),
      thighA: [-.55, 0, .5], shinA: [1.2, 0, 0], thighB: B([-.3, 0, .55]), shinB: B([.9, 0, 0]) });
    const TOP = P(RIDE, { at: [.06, -.22, 0], root: [0, -.5, -.15], torso: [.4, .1, .2], head: [-.2, .2, 0], armA: [-1.3, 0, .3], foreA: [-.5, 0, 0], armB: B([-.3, 0, 1.1]), foreB: B([-.3, 0, 0]) });
    const keys = [[0, R0], [1.2, RIDE], [1.6, PUMP], [2.0, RIDE], [2.4, PUMP], [2.8, RIDE], [3.6, BOT], [4.1, BOT], [4.7, TOP], [5.1, TOP], [5.8, RIDE], [6.2, PUMP], [6.6, RIDE], [7.8, R0]];
    out.push({ name: "surfing", glide: true, props: ["surf"], face: .1, keys });
  }

  // ---------- skateboarding: stepping on, three pushes, riding, then an ollie ----------
  // Regular stance: the board runs along x, the front foot (A) over the front truck, the back foot (B) at the tail. The
  // board follows the feet (moves.js boardAt), and every pose on it is set so the front foot stays on one spot, so the
  // board stays put under the rider while the body turns and the back foot pushes.
  {
    const FRONT = [.24, .05];
    const footMid = (pose, sd) => { const M = matrices(enrich({ ...pose }, {}, 0)), F = M[BONE["foot" + sd]], h = apply(F, HEEL[sd]), q = apply(F, TOE[sd]); return [(h[0] + q[0]) / 2, (h[2] + q[2]) / 2]; };
    const plant = pose => { const [fx, fz] = footMid(pose, "A"), a = pose.at || [0, 0, 0]; return P(pose, { at: [a[0] + FRONT[0] - fx, a[1], a[2] + FRONT[1] - fz] }); };
    // riding: hips square to the toe side, feet about shoulder width over the trucks, knees soft, shoulders opened a
    // little toward the nose and the eyes looking ahead down the board; arms loose and out for balance
    const RIDE = plant(P(sym({ thigh: [-.18, 0, .19], shin: [.38, 0, 0] }), { at: [0, -.02, 0], torso: [.15, .55, 0], head: [-.3, .7, 0],
      armA: [-.25, 0, .55], foreA: [-.35, 0, 0], armB: B([-.15, 0, .5]), foreB: B([-.4, 0, 0]) }));
    const ON = plant(P(R0, { thighA: [-.05, 0, .14], shinA: [.15, 0, 0], torso: [.1, .3, 0], head: [-.2, .4, 0] }));   // the front foot steps onto the board
    // pushing: the body turns to face the way the board goes (root about y), the front leg on the board bends, and the
    // back foot reaches down beside the board, sweeps back along it, then lifts and comes forward for the next push
    // (set low: the floor only ever lifts the body, so it's the pushing foot that sets how high the hips ride, and the
    // front shin stays within the ankle's bend so the front foot sits flat on the deck)
    const turned = o => plant(P({ root: [0, 1.45, 0], at: [0, -.3, 0], thighA: [-.9, 0, -.05], shinA: [1.45, 0, 0], torso: [.4, 0, 0], head: [-.2, 0, 0],
      armA: [.2, 0, .18], foreA: [-.45, 0, 0], armB: B([-.3, 0, .18]), foreB: B([-.5, 0, 0]) }, o));
    const PLANT = turned({ thighB: B([-.25, 0, .26]), shinB: B([.12, 0, 0]), armA: [-.3, 0, .18], armB: B([.25, 0, .18]) });
    const SWEEP = turned({ thighB: B([.3, 0, .24]), shinB: B([.04, 0, 0]) });
    const LIFT = turned({ thighB: B([-.2, 0, .22]), shinB: B([1.65, 0, 0]) });
    // the ollie: crouch, the back foot snaps the tail down while the front knee comes up (the board's nose rises),
    // the front foot levels it at the top with both knees tucked, and the landing soaks up through the knees
    const CROUCH = plant(P(RIDE, sym({ thigh: [-.85, 0, .19], shin: [1.45, 0, 0] }), { at: [0, -.3, 0], torso: [.45, .55, 0], armA: [.25, 0, .45], armB: B([.3, 0, .4]) }));
    const POP = plant(P(RIDE, { thighA: [-1.05, 0, .17], shinA: [1.65, 0, 0], thighB: B([-.3, 0, .2]), shinB: B([.45, 0, 0]), at: [0, -.06, 0], torso: [.3, .55, 0],
      armA: [-1.0, 0, .6], foreA: [-.4, 0, 0], armB: B([-.8, 0, .6]), foreB: B([-.4, 0, 0]) }));
    const AIR = plant(P(POP, sym({ thigh: [-1.05, 0, .19], shin: [1.85, 0, 0] }), { thighA: [-.9, 0, .17], shinA: [1.55, 0, 0], at: [0, .42, 0] }));
    const LEVEL = plant(P(RIDE, sym({ thigh: [-.5, 0, .19], shin: [.95, 0, 0] }), { at: [0, .08, 0], armA: [-.6, 0, .6], armB: B([-.5, 0, .6]) }));
    const LAND = plant(P(CROUCH, { at: [0, -.24, 0] }));
    const keys = [[0, R0], [.9, ON], [1.5, RIDE], [2.1, PLANT]]; let t = 2.1;
    for (let i = 0; i < 3; i++) { keys.push([t + .4, SWEEP], [t + .7, LIFT], [t + 1.0, i < 2 ? PLANT : RIDE]); t += 1.0; }
    const to = t + 1.9;
    keys.push([t + .9, RIDE], [to - .6, CROUCH], [to - .35, CROUCH], [to, POP], [to + .2, AIR], [to + .42, LEVEL], [to + .62, LAND], [to + 1.4, RIDE], [to + 2.6, R0]);
    out.push({ name: "skateboarding", glide: true, props: ["skate"], face: .2, keys,
      deck: { h: .115, x: .42, z: .15, tail: .43, follow: { front: .2 } },
      ballSpin: [[0, [0, 0, 0]], [to - .08, [0, 0, 0]], [to + .04, [0, 0, .34]], [to + .2, [0, 0, .05]], [to + .42, [0, 0, 0]]] });
  }

  // ---------- kayaking: paddling, a stroke each side, the trunk turning to drive it ----------
  {
    const SEAT = { at: [0, -.72, 0], thighA: [-1.4, 0, .12], shinA: [.15, 0, 0], thighB: B([-1.4, 0, .12]), shinB: B([.15, 0, 0]) };
    const catchA = P(SEAT, { torso: [.2, -.55, 0], head: [-.1, .5, 0], armA: [-1.35, 0, .25], foreA: [-.15, 0, 0], armB: B([-1.6, 0, .45]), foreB: B([-1.45, 0, 0]) });
    const pullA = P(SEAT, { torso: [.1, .45, 0], head: [-.05, -.4, 0], armA: [-.55, 0, .35], foreA: [-.9, 0, 0], armB: B([-1.75, 0, .2]), foreB: B([-.45, 0, 0]) });
    const catchB = mirrorPose(catchA), pullB = mirrorPose(pullA);
    const keys = [[0, R0], [1.2, P(SEAT, sym({ arm: [-1.2, 0, .3], fore: [-.8, 0, 0] }), { torso: [.15, 0, 0] })], [1.7, catchA]]; let t = 1.7;
    for (let i = 0; i < 4; i++) { keys.push([t + .4, pullA], [t + .7, catchB], [t + 1.1, pullB], [t + 1.4, catchA]); t += 1.4; }
    keys.push([t + .6, P(SEAT, sym({ arm: [-1.2, 0, .3], fore: [-.8, 0, 0] }), { torso: [.15, 0, 0] })], [t + 2.0, R0]);
    out.push({ name: "kayaking", air: true, water: true, props: ["kayak", "kpaddle"], tool: {}, face: .25, dist: 5.6, keys });
  }

  // ---------- speed skating: the low crouch, long side pushes, one arm swinging ----------
  {
    const push = s => P(s > 0 ? { thighB: B([-1.35, 0, .05]), shinB: B([1.7, 0, 0]), thighA: [-.45, 0, .75], shinA: [.35, 0, 0] } : { thighA: [-1.35, 0, .05], shinA: [1.7, 0, 0], thighB: B([-.45, 0, .75]), shinB: B([.35, 0, 0]) },
      { at: [-.12 * s, -.36, 0], torso: [1.2, -.12 * s, .1 * s], head: [-.95, 0, 0], armB: B([.45, 0, .22]), foreB: B([-1.9, 0, 0]),
        armA: s > 0 ? [.95, 0, .12] : [-1.0, 0, -.35], foreA: s > 0 ? [-.2, 0, 0] : [-.6, 0, 0] });
    const GLIDE = P(sym({ thigh: [-1.25, 0, .05], shin: [1.65, 0, 0] }), { at: [0, -.36, 0], torso: [1.2, 0, 0], head: [-.95, 0, 0], armB: B([.45, 0, .22]), foreB: B([-1.9, 0, 0]), armA: [.1, 0, 0], foreA: [-.3, 0, 0] });
    const keys = [[0, R0], [1.2, GLIDE]]; let t = 1.6;
    for (let i = 0; i < 8; i++) { keys.push([t, push(i % 2 ? -1 : 1)], [t + .35, GLIDE]); t += .7; }
    keys.push([t + .7, P(GLIDE, { torso: [.6, 0, 0], at: [0, -.15, 0] })], [t + 1.9, R0]);
    out.push({ name: "speed skating", glide: true, props: ["blades"], face: .95, keys });
  }

  // ---------- figure skating: a spiral, then a scratch spin that speeds up as the arms come in ----------
  {
    const SPIRAL = P({ thighA: [0, 0, .02], shinA: [.1, 0, 0], thighB: B([1.35, 0, .05]), shinB: B([0, 0, 0]), at: [0, -.02, -.05], torso: [1.1, 0, 0], head: [-.9, 0, 0], armA: [-.3, 0, 1.45], armB: B([-.3, 0, 1.45]) });
    const ENTRY = P({ thighA: [-.25, 0, .02], shinA: [.5, 0, 0], thighB: B([-.6, 0, .4]), shinB: B([.6, 0, 0]), at: [0, -.08, 0], torso: [.15, .5, 0], armA: [-.4, 0, 1.3], armB: B([-.6, 0, 1.0]) });
    const spinPose = (k, ry) => P({ thighA: [-.05, 0, .02], shinA: [.1, 0, 0], thighB: B([-.25 - .2 * (1 - k), 0, -.25 * k]), shinB: B([.55 + .3 * (1 - k), 0, 0]), root: [0, ry, 0], at: [0, .02, 0],
      armA: [-1.5 - 1.45 * k, 0, 1.3 * (1 - k) + .05], foreA: [-.4 * (1 - k), 0, 0], armB: B([-1.5 - 1.45 * k, 0, 1.3 * (1 - k) + .05]), foreB: B([-.4 * (1 - k), 0, 0]), head: [-.1 * k, 0, 0] });
    const keys = [[0, R0], [1.2, SPIRAL], [2.6, SPIRAL], [3.4, ENTRY]];
    let ang = 0, w = 0, t = 3.4;
    while (t < 7.4) { const k = Math.min(1, (t - 3.4) / 2.6), wt = 4 + 14 * k * k; ang += wt * .1; t += .1; keys.push([t, spinPose(k, ang)]); }
    while (t < 8.4) { const k = 1 - (t - 7.4), wt = 18 * k; ang += wt * .1; t += .1; keys.push([t, spinPose(Math.max(0, k), ang)]); }
    const fin = Math.ceil(ang / TAU) * TAU;
    keys.push([t + .6, P(spinPose(0, fin), { armA: [-.5, 0, 1.4], armB: B([-.5, 0, 1.4]), thighB: B([.4, 0, .2]), shinB: B([.1, 0, 0]) })], [t + 1.9, { root: [0, fin, 0] }]);
    out.push({ name: "figure skating", glide: true, props: ["blades"], face: .3, keys });
  }

  // ---------- curling: the slide from the hack, the stone let go with a turn, and it slides on ----------
  {
    const HACK = P({ thighA: [-1.6, 0, .1], shinA: [2.2, 0, 0], thighB: B([-1.0, 0, .05]), shinB: B([1.9, 0, 0]), at: [0, -.5, -.35], torso: [.7, 0, 0], head: [-.6, 0, 0],
      armA: [-.75, 0, .1], foreA: [-.2, 0, 0], armB: B([-.4, 0, .6]), foreB: B([-.4, 0, 0]) });
    const BACK = P(HACK, { at: [0, -.4, -.45], armA: [.2, 0, .1], torso: [.75, 0, 0] });
    const SLIDE = P({ thighA: [-1.8, 0, .1], shinA: [2.3, 0, 0], thighB: B([.75, 0, .05]), shinB: B([.9, 0, 0]), at: [0, -.6, .0], torso: [.95, 0, 0], head: [-.8, 0, 0],
      armA: [-1.05, 0, .05], foreA: [-.1, 0, 0], armB: B([-.5, 0, .9]), foreB: B([-.3, 0, 0]) });
    const rt = 3.9, grip = on("handA", HAND_A, [0, -.11, .06]);
    const keys = [[0, R0], [1.2, HACK], [1.8, P(HACK, { at: [0, -.47, -.38], torso: [.62, 0, 0], head: [-.5, 0, 0] })], [2.4, BACK], [3.0, P(SLIDE, { at: [0, -.58, -.2] })], [rt, SLIDE], [4.5, P(SLIDE, { at: [0, -.6, .08], armA: [-1.3, 0, .05] })],
      [5.6, P(SLIDE, { at: [0, -.6, .1], armA: [-1.3, 0, .05] })], [6.8, P(HACK, { at: [0, -.3, .05], "~stone": 1 })], [7.4, P(R0, { "~stone": 0 })], [8.4, R0]];
    keys[1][1] = P(keys[1][1], { "~stone": 1 });
    out.push({ name: "curling", glide: true, props: ["broom"], face: .4, dist: 5.8, keys, hold: [[0, rt, "handA", HAND_A, [0, -.11, .06]]],
      hops: [[rt, grip, rt + 3.2, [.25, .06, 6.5], 0]], ballSpin: [[0, [0, 0, 0]], [rt, [0, 0, 0]], [rt + 3.2, [0, 2.2, 0]]] });
  }

  // ---------- ten-pin bowling: the four-step approach, the swing, the slide and release, the ball rolling away ----------
  {
    const HOLD = P(sym({ thigh: [-.15, 0, 0], shin: [.25, 0, 0] }), { at: [0, -.04, 0], torso: [.2, 0, 0], head: [-.15, 0, 0], armA: [-.55, 0, -.25], foreA: [-1.3, 0, 0], armB: B([-.55, 0, -.3]), foreB: B([-1.4, 0, 0]) });
    const S1 = P(WALK_A, { armA: [-1.0, 0, -.05], foreA: [-.3, 0, 0], armB: B([-.6, 0, -.2]), foreB: B([-1.2, 0, 0]), at: [0, -.05, .08] });
    const S2 = P(WALK_B, { armA: [-.1, 0, .05], foreA: [-.1, 0, 0], armB: B([-.6, 0, .5]), foreB: B([-.6, 0, 0]), at: [0, -.07, .18], torso: [.25, 0, 0] });
    const S3 = P(WALK_A, { armA: [1.2, 0, .05], foreA: [-.1, 0, 0], armB: B([-.8, 0, .7]), foreB: B([-.4, 0, 0]), at: [0, -.1, .3], torso: [.4, 0, 0] });
    const SLIDE = P({ thighB: B([-1.25, 0, 0]), shinB: B([1.45, 0, 0]), thighA: [.65, 0, -.35], shinA: [.35, 0, 0], at: [-.05, -.42, .32], torso: [.75, 0, 0], head: [-.55, 0, 0],
      armA: [-.25, 0, -.05], foreA: [-.05, 0, 0], armB: B([-.4, 0, 1.15]), foreB: B([-.2, 0, 0]) });
    const FOL = P(SLIDE, { armA: [-2.2, 0, -.1], foreA: [-.6, 0, 0], at: [-.05, -.4, .36], torso: [.65, 0, 0] });
    const rt = 3.55, bpt = add(HAND_A, [-.1, -.08, .04]);
    const keys = [[0, R0], [1.0, P(HOLD, { "~bowl": 1 })], [1.6, P(HOLD, { torso: [.28, 0, 0], at: [0, -.06, 0], head: [-.25, 0, 0] })], [2.0, S1], [2.45, S2], [2.9, S3], [rt, SLIDE], [3.9, FOL], [5.2, settle(FOL, .15)], [5.9, P(settle(FOL, .3), { "~bowl": 1 })], [6.4, P(settle(FOL, .35), { "~bowl": 0 })], [7.6, R0]];
    out.push({ name: "bowling", face: .4, dist: 5.8, keys, hold: [[0, rt, "handA", bpt]],
      hops: [[rt, on("handA", bpt), rt + .15, [.2, .108, 1.05], 0], [rt + .15, [.2, .108, 1.05], rt + 2.8, [.05, .108, 9], 0]],
      ballSpin: [[0, [0, 0, 0]], [rt, [0, 0, 0]], [rt + 2.8, [70, 0, -4]]] });
  }

  // ---------- karate: a kata's opening, down block, reverse punch, front kick, a final punch with a kiai ----------
  {
    const YOI = P(sym({ thigh: [0, 0, .12], arm: [-.3, 0, .15], fore: [-1.3, 0, 0] }), { at: [0, -.01, 0] });
    const front = (o = {}) => P({ thighB: B([-.8, 0, .08]), shinB: B([.85, 0, 0]), thighA: [.45, 0, .08], shinA: [.08, 0, 0], at: [0, -.17, .18] }, o);
    const chamberA = { armA: [.5, 0, .12], foreA: [-2.1, 0, 0] }, chamberB = { armB: B([.5, 0, .12]), foreB: B([-2.1, 0, 0]) };
    const DOWN = front(P(chamberA, { armB: B([-.45, 0, .55]), foreB: B([-.15, 0, 0]), torso: [.05, .3, 0], head: [0, -.3, 0] }));
    const PUNCH = front(P(chamberB, { armA: [-1.55, 0, -.1], foreA: [-.04, 0, 0], torso: [.02, -.4, 0], head: [0, .35, 0] }));
    const GUARD2 = P(sym({ thigh: [-.25, 0, .1], shin: [.35, 0, 0] }), { at: [0, -.06, 0], armA: [-.9, 0, -.1], foreA: [-1.6, 0, 0], armB: B([-.8, 0, -.1]), foreB: B([-1.7, 0, 0]) });
    const CHAMBER = P(GUARD2, { thighA: [-1.7, 0, 0], shinA: [2.0, 0, 0], thighB: B([-.25, 0, .05]), shinB: B([.4, 0, 0]), torso: [-.1, 0, 0] });
    const KICK = P(CHAMBER, { thighA: [-1.6, 0, 0], shinA: [.1, 0, 0], torso: [-.2, 0, 0], at: [0, -.04, .03] });
    const FIN = front(P(chamberB, { armA: [-1.6, 0, -.12], foreA: [-.03, 0, 0], torso: [.05, -.45, 0], head: [-.05, .4, 0], at: [0, -.2, .2] }));
    const keys = [[0, R0], [1.0, YOI], [1.7, YOI], [2.2, P(DOWN, { armB: B([-1.5, 0, -.6]), foreB: B([-1.9, 0, 0]) })], [2.45, DOWN], [3.2, DOWN], [3.5, PUNCH], [4.2, PUNCH],
      [4.6, GUARD2], [4.95, CHAMBER], [5.15, KICK], [5.4, CHAMBER], [5.75, GUARD2], [6.1, front(chamberA)], [6.3, FIN], [7.3, FIN], [7.9, YOI], [8.9, R0]];
    out.push({ name: "karate", fist: .85, props: ["belt"], face: .55, keys });
  }

  // ---------- taekwondo: bouncing in stance, a roundhouse kick each side, a fast front kick ----------
  {
    const ST = P({ thighA: [.25, 0, .12], shinA: [.3, 0, 0], thighB: B([-.35, 0, .12]), shinB: B([.4, 0, 0]), at: [0, -.07, 0], torso: [.08, .55, 0], head: [0, -.5, 0],
      armA: [-.6, 0, -.1], foreA: [-1.8, 0, 0], armB: B([-.75, 0, -.1]), foreB: B([-1.7, 0, 0]) });
    const up = P(ST, { at: [0, -.02, 0] });
    const RCH = P(ST, { root: [0, -.9, 0], torso: [-.1, .3, -.25], thighA: [-1.45, 0, .9], shinA: [2.1, 0, 0], thighB: B([-.15, 0, .05]), shinB: B([.25, 0, 0]), armA: [.5, 0, .25], foreA: [-.6, 0, 0] });
    const RK = P(RCH, { root: [0, -1.2, 0], torso: [-.25, .3, -.55], thighA: [-1.25, 0, 1.25], shinA: [.15, 0, 0], at: [0, -.04, 0] });
    const RCHb = mirrorPose(RCH), RKb = mirrorPose(RK), STb = mirrorPose(ST);
    const FK = P(ST, { thighB: B([-1.75, 0, 0]), shinB: B([.15, 0, 0]), thighA: [-.15, 0, .05], shinA: [.3, 0, 0], torso: [-.25, .3, 0], at: [0, .02, .05] });
    const keys = [[0, R0], [.9, ST], [1.15, up], [1.4, ST], [1.65, up], [1.9, ST], [2.2, RCH], [2.38, RK], [2.6, RCH], [2.95, ST], [3.2, up], [3.45, STb], [3.7, P(STb, { at: [0, -.02, 0] })], [3.95, STb],
      [4.25, RCHb], [4.43, RKb], [4.65, RCHb], [5.0, STb], [5.3, ST], [5.55, P(ST, { thighB: B([-1.6, 0, 0]), shinB: B([1.9, 0, 0]) })], [5.72, FK], [5.9, P(ST, { thighB: B([-1.5, 0, 0]), shinB: B([1.8, 0, 0]) })], [6.25, ST], [7.3, R0]];
    out.push({ name: "taekwondo", fist: .85, props: ["belt"], face: .4, keys });
  }

  // ---------- judo: grip, a step in, the turn under, and a shoulder throw (seoi-nage), then back to the grip ----------
  {
    const GRIP = P(sym({ thigh: [-.3, 0, .12], shin: [.45, 0, 0] }), { at: [0, -.08, 0], torso: [.2, 0, 0], head: [-.1, 0, 0], armA: [-1.15, 0, .05], foreA: [-.9, 0, 0], armB: B([-1.25, 0, -.1]), foreB: B([-.5, 0, 0]) });
    const PULL = P(GRIP, { thighB: B([-.5, 0, .05]), shinB: B([.6, 0, 0]), at: [-.04, -.1, .12], torso: [.1, .35, 0], armB: B([-1.5, 0, .6]), foreB: B([-.4, 0, 0]), armA: [-1.6, 0, -.3], foreA: [-1.4, 0, 0] });
    const IN = P(sym({ thigh: [-.75, 0, .12], shin: [1.25, 0, 0] }), { root: [0, Math.PI, 0], at: [0, -.3, .3], torso: [.35, 0, 0], head: [.1, 0, 0],
      armA: [-1.8, 0, -.5], foreA: [-1.7, 0, 0], armB: B([-1.1, 0, .2]), foreB: B([-.6, 0, 0]) });
    const THROW = P(sym({ thigh: [-.25, 0, .12], shin: [.45, 0, 0] }), { root: [0, Math.PI, 0], at: [0, -.12, .3], torso: [1.35, .35, 0], head: [-.7, .3, 0],
      armA: [-.4, 0, -.4], foreA: [-1.6, 0, 0], armB: B([.3, 0, .3]), foreB: B([-.5, 0, 0]) });
    const keys = [[0, R0], [1.0, GRIP], [1.4, P(GRIP, { at: [.04, -.08, .04] })], [1.8, P(GRIP, { at: [-.04, -.08, -.03] })], [2.2, GRIP], [2.55, PULL], [2.95, IN], [3.15, IN], [3.6, THROW], [4.4, THROW],
      [5.0, P(IN, { torso: [.2, 0, 0], at: [0, -.15, .3] })], [5.7, GRIP], [6.7, R0]];
    out.push({ name: "judo", fist: .55, props: ["belt"], face: .5, keys });
  }

  // ---------- wrestling: the stance, a level change, a double-leg shot, a sprawl, back up ----------
  {
    const ST = P(sym({ thigh: [-.85, 0, .2], shin: [1.15, 0, 0], arm: [-.9, 0, -.1], fore: [-1.3, 0, 0] }), { thighB: B([-1.0, 0, .15]), at: [0, -.3, 0], torso: [.85, 0, 0], head: [-.75, 0, 0] });
    const SHOT = P({ thighB: B([-1.45, 0, .1]), shinB: B([1.4, 0, 0]), thighA: [.15, 0, .1], shinA: [1.55, 0, 0], at: [0, -.55, .45], torso: [.75, 0, 0], head: [-.7, 0, 0] }, sym({ arm: [-1.55, 0, -.05], fore: [-.35, 0, 0] }));
    const DRIVE = P(SHOT, { thighA: [-.95, 0, .12], shinA: [1.5, 0, 0], at: [0, -.42, .6], torso: [.65, 0, 0] });
    const SPRAWL = P(sym({ thigh: [.45, 0, .45], shin: [.05, 0, 0], arm: [-1.3, 0, -.1], fore: [-1.2, 0, 0] }), { root: [1.05, 0, 0], at: [0, -.62, .05], torso: [-.2, 0, 0], head: [-.55, 0, 0] });
    const keys = [[0, R0], [1.0, ST], [1.4, P(ST, { at: [.05, -.3, 0] })], [1.8, P(ST, { at: [-.05, -.3, 0] })], [2.2, ST], [2.55, P(ST, { at: [0, -.42, .05], torso: [.7, 0, 0] })], [2.85, SHOT], [3.2, DRIVE], [3.6, ST],
      [4.3, ST], [4.65, SPRAWL], [5.4, SPRAWL], [6.0, ST], [7.1, R0]];
    out.push({ name: "wrestling", fist: .3, face: 1.0, keys });
  }

  // ---------- fencing: en garde, an advance, a lunge, the recovery ----------
  {
    const EG = P({ thighA: [-.5, 0, .1], shinA: [.75, 0, 0], thighB: B([-.25, .9, .45]), shinB: B([.6, 0, 0]), at: [0, -.13, 0], root: [0, -.5, 0], torso: [.05, -.45, 0], head: [0, .8, 0],
      armA: [-1.15, 0, .05], foreA: [-.45, 0, 0], prop: [-.25, 0, 0], armB: B([-.35, 0, 1.35]), foreB: B([0, 0, 1.6]) });
    const ADV = P(EG, { thighA: [-.75, 0, .1], shinA: [.6, 0, 0], at: [0, -.1, .1] }), ADV2 = P(EG, { at: [0, -.13, .2] });
    const LUNGE = P(EG, { thighA: [-1.35, 0, .05], shinA: [1.25, 0, 0], thighB: B([.55, .9, .3]), shinB: B([.05, 0, 0]), at: [0, -.33, .65], torso: [.2, -.45, 0], head: [-.15, .8, 0],
      armA: [-1.55, 0, -.02], foreA: [0, 0, 0], prop: [-.1, 0, 0], armB: B([.55, 0, .65]), foreB: B([-.05, 0, 0]) });
    const keys = [[0, R0], [1.0, EG], [1.6, P(EG, { at: [0, -.15, 0] })], [1.85, ADV], [2.1, ADV2], [2.5, ADV2], [2.75, P(ADV2, { armA: [-1.4, 0, 0], foreA: [-.15, 0, 0] })], [3.0, LUNGE], [3.6, P(LUNGE, { at: [0, -.31, .63], torso: [.14, -.45, 0] })], [4.1, ADV2], [4.6, EG], [5.2, settle(EG, .1)], [6.2, R0]];
    out.push({ name: "fencing", props: ["foil"], face: 1.15, keys });
  }

  // ---------- archery: the stance, the bow raised, the draw to the anchor, the hold, the release ----------
  {
    const base = sym({ thigh: [0, 0, .14] }), head = { head: [0, -1.25, 0] };
    const SET = P(base, head, { armB: B([-.5, 0, .4]), foreB: B([-.2, 0, 0]), armA: [-.7, 0, -.2], foreA: [-1.3, 0, 0] });
    const RAISE = P(base, head, { armB: B([0, 0, 1.5]), foreB: B([0, 0, 0]), armA: [-.7, 0, .9], foreA: [0, 0, 1.6] });
    const ANCHOR = P(base, head, { armB: B([0, 0, 1.52]), foreB: B([0, 0, 0]), armA: [-.25, 0, 1.45], foreA: [0, 0, 2.9] });
    const LOOSE = P(ANCHOR, { armA: [.1, 0, 1.5], foreA: [0, 0, 2.2] });
    const rt = 4.6, nock = [-.02, 0, 0];
    const keys = [[0, R0], [1.0, P(SET, { "~bow": 1, "~bowd": 0, "~arrow": 0 })], [1.8, P(SET, { torso: [-.04, 0, 0], head: [-.08, -1.25, 0] })], [2.5, RAISE], [3.1, P(ANCHOR, { "~bow": 1, "~bowd": 0, "~arrow": 1 })], [3.15, P(ANCHOR, { "~bow": 0, "~bowd": 1 })],
      [rt, P(ANCHOR, { "~arrow": 1, "~afly": 0 })], [rt + .02, P(ANCHOR, { "~arrow": 0, "~afly": 1 })], [rt + .2, LOOSE], [rt + .7, P(LOOSE, { "~afly": 0 })], [rt + 1.4, P(LOOSE, { "~bowd": 1, "~bow": 0 })],
      [rt + 1.45, P(LOOSE, { "~bowd": 0, "~bow": 1 })], [rt + 2.1, SET], [rt + 3.2, P(R0, { "~bow": 0 })]];
    out.push({ name: "archery", tool: {}, face: .1, dist: 5.6, keys, throw: { t0: rt, bone: "tool", pt: [-.6, 0, 0], v: [-30, .4, 0], spin: 0 } });
  }

  // ---------- darts: the stance at the oche, three throws ----------
  {
    const AIM = P({ thighA: [-.05, 0, .1], thighB: B([.15, 0, .15]), at: [0, 0, 0], torso: [.12, -.35, 0], head: [-.05, .35, 0], armA: [-1.45, 0, .05], foreA: [-1.35, 0, 0], prop: [1.2, 0, 0], armB: B([-.1, 0, .3]), foreB: B([-.4, 0, 0]) });
    const COCK = P(AIM, { foreA: [-1.85, 0, 0], prop: [1.4, 0, 0] }), REL = P(AIM, { foreA: [-.2, 0, 0], prop: [.2, 0, 0] });
    const keys = [[0, R0], [1.0, P(AIM, { "~dart": 1 })], [1.6, AIM]], hops = [], board = [[.04, 1.76, 2.35], [-.03, 1.71, 2.35], [.0, 1.73, 2.35]];
    let t = 1.6;
    for (let i = 0; i < 3; i++) {
      const rt = t + .55; keys.push([t + .35, COCK], [rt, P(REL, { "~dart": 1, "~dfly": i ? 1 : 0 })], [rt + .02, P(REL, { "~dart": 0, "~dfly": 1 })], [rt + .4, AIM], [rt + .9, P(AIM, { "~dart": i < 2 ? 1 : 0 })]);
      hops.push([rt, on("prop", add(HAND_A, [0, -.02, .02])), rt + .32, board[i], .12], [rt + .32, board[i], rt + 1.6, board[i], 0]);
      t = rt + 1.1;
    }
    keys.push([t + .5, P(R0, { "~dfly": 0 })]);
    out.push({ name: "darts", props: ["dboard"], face: .9, dist: 5.4, keys, hops });
  }

  // ---------- billiards: down on the shot, practice strokes, the stroke and the cue ball rolling off ----------
  {
    const BASE = { at: [0, -.1, -.05], torso: [1.15, 0, 0], head: [-.95, 0, 0], thighB: B([-.55, 0, .1]), shinB: B([.65, 0, 0]), thighA: [.15, 0, .15], shinA: [.1, 0, 0], armB: [-1.62, -.6, .6], foreB: [-.61, 0, 0] };
    const MID = P(BASE, { armA: [.36, -1.04, -.16], foreA: [-2.17, 0, 0] }), FWD = P(BASE, { armA: [-.68, -.69, -.55], foreA: [-2.19, 0, 0] }), BK = P(BASE, { armA: [.77, -.9, .06], foreA: [-1.71, 0, 0] });
    const UP = P(sym({ thigh: [-.2, 0, .1], shin: [.3, 0, 0] }), { torso: [.3, 0, 0], armA: [-.4, 0, .1], foreA: [-.8, 0, 0], armB: B([-.6, 0, .3]), foreB: B([-1.0, 0, 0]) });
    const rt = 5.0, ball = [-.08, .828, 1.1];
    const keys = [[0, R0], [1.0, P(UP, { "~cueball": 1 })], [2.0, MID], [2.5, BK], [2.9, FWD], [3.3, MID], [3.7, BK], [4.1, MID], [4.6, BK], [rt, FWD], [rt + .4, FWD], [rt + 1.6, FWD], [rt + 2.3, P(UP, { "~cueball": 1 })], [rt + 2.8, P(UP, { "~cueball": 0 })], [rt + 3.6, R0]];
    out.push({ name: "billiards", props: ["cue", "ptable"], tool: {}, face: .9, dist: 5.6, keys,
      hops: [[0, ball, rt, ball, 0], [rt, ball, rt + 1.6, [-.2, .828, 2.9], 0]], ballSpin: [[0, [0, 0, 0]], [rt, [0, 0, 0]], [rt + 1.6, [64, 0, 0]]] });
  }

  // ---------- Muay Thai: the stance, a teep, a round kick with the shin, an elbow, knees in the clinch ----------
  {
    const ST = P({ thighA: [.15, 0, .12], shinA: [.35, 0, 0], thighB: B([-.3, 0, .12]), shinB: B([.4, 0, 0]), at: [0, -.07, 0], torso: [-.05, .35, 0], head: [.1, -.3, 0],
      armA: [-.6, 0, -.15], foreA: [-2.1, 0, 0], armB: B([-.75, 0, -.15]), foreB: B([-2.05, 0, 0]) });
    const TEEP = P(ST, { thighB: B([-1.45, 0, 0]), shinB: B([.25, 0, 0]), torso: [-.3, .2, 0], at: [0, -.02, -.05] });
    const RK = P(ST, { root: [0, -1.0, 0], torso: [-.25, .35, -.5], thighA: [-1.15, 0, 1.35], shinA: [.2, 0, 0], thighB: B([-.1, 0, .05]), shinB: B([.15, 0, 0]), armA: [.65, 0, .3], foreA: [-.4, 0, 0], at: [0, -.01, 0] });
    const ELB = P(ST, { root: [0, .25, 0], torso: [.1, .35, 0], armB: B([-1.35, 0, 1.15]), foreB: B([-2.5, 0, 0]), head: [.1, -.5, 0] });
    const CL = P(ST, { torso: [.15, 0, 0], head: [.15, 0, 0], armA: [-1.65, 0, .1], foreA: [-1.7, 0, 0], armB: B([-1.65, 0, .1]), foreB: B([-1.7, 0, 0]) });
    const KNEE = P(CL, { thighA: [-1.75, 0, 0], shinA: [2.2, 0, 0], thighB: B([-.05, 0, .05]), shinB: B([.1, 0, 0]), torso: [-.2, 0, 0], at: [0, .03, .05] });
    const keys = [[0, R0], [.9, ST], [1.3, P(ST, { at: [0, -.03, 0] })], [1.6, ST], [1.9, TEEP], [2.3, ST], [2.75, P(ST, { at: [0, -.1, 0] })], [3.05, RK], [3.4, P(RK, { root: [0, -1.4, 0] })], [3.85, ST],
      [4.3, ELB], [4.7, ST], [5.1, CL], [5.4, KNEE], [5.7, CL], [6.0, KNEE], [6.3, CL], [6.8, ST], [7.8, R0]];
    out.push({ name: "muay thai", props: ["gloves"], face: .5, keys });
  }

  // ---------- diving: the hurdle off a springboard, a forward somersault in pike, a clean entry ----------
  {
    const PR = Math.PI;
    const STAND = P(sym({ arm: [0, 0, .05] }), { at: [0, 0, -.2] });
    const HURDLE = P({ thighA: [-1.5, 0, 0], shinA: [1.6, 0, 0], at: [0, .35, .1], armA: [-2.9, 0, .1], armB: B([-2.9, 0, .1]) });
    const PRESS = P(sym({ thigh: [-.6, 0, .05], shin: [1.0, 0, 0], arm: [.5, 0, .1] }), { at: [0, -.22, .35], torso: [.25, 0, 0] });
    const TAKE = P(sym({ arm: [-2.95, 0, .05] }), { at: [0, .6, .55], torso: [.1, 0, 0] });
    const PIKE = P(sym({ thigh: [-2.4, 0, .05], shin: [0, 0, 0], arm: [-1.3, 0, .1], fore: [0, 0, 0] }), { root: [1.6, 0, 0], at: [0, .7, .9], torso: [.3, 0, 0], head: [.3, 0, 0] });
    const OPEN = P(sym({ thigh: [-.4, 0, 0], arm: [-2.9, 0, .05] }), { root: [PR + .9, 0, 0], at: [0, .05, 1.2] });
    const ENTRY = P(sym({ arm: [-3.05, 0, .02] }), { root: [PR + 1.45, 0, 0], at: [0, -1.4, 1.35] });
    const DOWN = P(sym({ arm: [-3.05, 0, .02] }), { root: [PR + 1.55, 0, 0], at: [0, -3.4, 1.4] });
    const UPR = P(sym({ arm: [-.3, 0, .2] }), { root: [2 * PR, 0, 0], at: [0, -2.6, .4] });
    const keys = [[0, R0], [1.0, P(STAND, { "~board": 1, "~pool": 1 })], [1.7, STAND], [2.1, HURDLE], [2.5, PRESS], [2.75, TAKE], [3.1, PIKE], [3.45, OPEN], [3.75, ENTRY], [4.0, DOWN], [4.7, UPR],
      [6.0, P(STAND, { root: [2 * PR, 0, 0], at: [0, 0, -.2], "~board": 1, "~pool": 1 })], [7.0, { root: [2 * PR, 0, 0], "~board": 0, "~pool": 0 }]];
    out.push({ name: "diving", air: true, water: true, face: 1.3, dist: 6.2, keys });
  }

  // ---------- gymnastics: a cartwheel one way and back the other ----------
  {
    const arms = sym({ arm: [0, 0, 2.75] });
    const wheel = (q, x) => {   // q: quarter turns (0 = standing, 2 = upside down, 4 = standing again)
      const r = q * Math.PI / 2, open = Math.sin(Math.PI * Math.min(1, q / 4)), lead = q < 2;
      return floorAt(P(arms, { root: [0, 0, r], at: [x, 0, 0], thighA: [0, 0, .12 + .55 * open + (lead ? 0 : .15)], thighB: B([0, 0, .12 + .55 * open + (lead ? .15 : 0)]),
        shinA: [.05, 0, 0], shinB: B([.05, 0, 0]), torso: [0, 0, 0] }), .02);
    };
    const SET = P(arms, { thighB: B([-.5, 0, .2]), shinB: B([.4, 0, 0]), at: [0, -.04, 0] });
    const keys = [[0, R0], [1.0, P(sym({ arm: [0, 0, 2.75] }))], [1.5, SET]];
    let t = 1.9; const span = 1.7;
    for (let i = 0; i <= 8; i++) keys.push([t + i * .14, wheel(i / 2, -span * i / 8)]);
    t += 8 * .14 + .5; keys.push([t, P(arms, { root: [0, 0, 2 * Math.PI], at: [-span, 0, 0] })]);
    t += .5; keys.push([t, P(arms, { root: [0, 0, 2 * Math.PI], at: [-span, -.04, 0], thighA: [-.5, 0, .2], shinA: [.4, 0, 0] })]);
    t += .4; for (let i = 0; i <= 8; i++) { const w = wheel(i / 2, 0), r = 2 * Math.PI - i * Math.PI / 4; keys.push([t + i * .14, floorAt(P(mirrorPose(w), { root: [0, 0, r], at: [-span + span * i / 8, 0, 0] }), .02)]); }
    t += 8 * .14 + .6; keys.push([t, P(arms, { at: [0, 0, 0] })], [t + 1.2, R0]);
    out.push({ name: "gymnastics", air: true, face: .05, dist: 5.8, keys });
  }

  // ---------- climbing: up the wall hold by hold, then back down ----------
  {
    const wallZ = .3, pose = (hgt, A, Bb, fa, fb) => P({ at: [0, hgt, .02], torso: [-.08, 0, 0], head: [-.4, 0, 0] }, A, Bb, legs([0, hgt, .02], [fa + .07, wallZ - .12], [fb + .07, wallZ - .12]));
    const P1 = pose(.05, { armA: [-1.15, -.45, .98], foreA: [-1.34, 0, 0] }, { armB: [-.59, .37, -.78], foreB: [-1.95, 0, 0] }, .4, .04);
    const P2 = pose(.35, { armA: [-.37, -.36, .75], foreA: [-2.01, 0, 0] }, { armB: [-1.09, .62, -1.19], foreB: [-1.17, 0, 0] }, .4, .75);
    const P3 = pose(.65, { armA: [-1.23, -.6, 1.07], foreA: [-1.07, 0, 0] }, { armB: [-.23, .49, -1.24], foreB: [-1.94, 0, 0] }, 1.1, .75);
    const reach = (p, o) => P(p, o);
    const keys = [[0, R0], [1.0, P1], [1.6, P1], [2.0, reach(P1, { thighB: [-1.4, 0, -.1], shinB: [2.0, 0, 0] })], [2.6, P2], [3.2, P2], [3.6, reach(P2, { armA: [-2.4, -.3, .5], foreA: [-.8, 0, 0] })], [4.2, P3], [5.2, P3],
      [5.8, P2], [6.6, P1], [7.4, P(R0, { at: [0, 0, 0] })], [8.0, R0]];
    out.push({ name: "climbing", air: true, props: ["wall"], face: .55, dist: 5.6, keys });
  }

  // ---------- weightlifting: the clean and jerk ----------
  {
    const dl = (t, th, sh, dy, dz) => P(sym({ thigh: [th, 0, 0], shin: [sh, 0, 0], arm: [-t, 0, 0] }), { at: [0, dy, dz], torso: [t, 0, 0], head: [-t * .55, 0, 0] });
    const FLOOR = dl(1.239, -1.226, 1.208, -.279, -.397), KNEE = dl(.67, -1.139, 1.415, -.237, -.252);
    const EXT = P(sym({ thigh: [.05, 0, 0], shin: [.12, 0, 0], arm: [.1, 0, 0], fore: [-.15, 0, 0] }), { at: [0, .06, .02], torso: [-.18, 0, 0], head: [.1, 0, 0] });
    const RACK = sym({ arm: [-1.3, 0, .05], fore: [-2.55, 0, 0] });
    const CATCH = P(sym({ thigh: [-1.75, 0, .18], shin: [2.05, 0, 0] }), RACK, { at: [0, -.5, -.18], torso: [.3, 0, 0], head: [-.25, 0, 0] });
    const STAND = P(sym({ thigh: [0, 0, .1] }), RACK, { at: [0, -.01, 0], torso: [-.04, 0, 0] });
    const DIP = P(STAND, sym({ thigh: [-.45, 0, .1], shin: [.65, 0, 0] }), { at: [0, -.12, -.02] });
    const SPLIT = P(sym({ arm: [-3.0, 0, .04], fore: [0, 0, 0] }), { thighA: [-.8, 0, .05], shinA: [.9, 0, 0], thighB: B([.55, 0, .05]), shinB: B([.7, 0, 0]), at: [0, -.24, -.02], torso: [-.05, 0, 0], head: [-.1, 0, 0] });
    const OVER = P(sym({ arm: [-3.0, 0, .04], fore: [0, 0, 0], thigh: [0, 0, .1] }), { at: [0, -.01, 0] });
    const keys = [[0, P(R0, { "~barbell": 0 })], [1.3, P(FLOOR, { "~barbell": 1 })], [2.0, FLOOR], [2.55, KNEE], [2.85, EXT], [3.15, CATCH], [3.6, CATCH], [4.7, STAND], [5.4, STAND], [5.75, DIP], [5.95, P(STAND, { at: [0, .04, 0] })],
      [6.2, SPLIT], [6.8, SPLIT], [7.4, P(OVER, { at: [0, -.03, 0] })], [8.4, OVER], [9.2, STAND], [9.9, EXT], [10.6, KNEE], [11.2, FLOOR], [11.7, P(FLOOR, { "~barbell": 0 })], [12.9, R0]];
    out.push({ name: "weightlifting", spine: .1, stiff: true, face: .7, tool: { mid: true }, keys });
  }

  // ---------- shot put: the shot at the neck, the crouch and drive, the put, the reverse ----------
  {
    const NECK = { armA: [-.3, 0, 1.3], foreA: [0, 0, 2.75] };
    const ST = hips(P(NECK, sym({ thigh: [-.2, 0, .15], shin: [.3, 0, 0] }), { torso: [.1, 1.1, 0], head: [0, -1.0, 0], armB: B([-1.4, 0, .4]), foreB: B([-.3, 0, 0]) }), .5);
    const CR = hips(P(NECK, { thighA: [-.9, 0, .1], shinA: [1.3, 0, 0], thighB: B([-.3, 0, .2]), shinB: B([.4, 0, 0]), at: [0, -.28, -.15], torso: [.65, 1.25, 0], head: [-.4, -1.1, 0],
      armB: B([-1.1, 0, .2]), foreB: B([-.2, 0, 0]) }), .6);
    const DRV = hips(P(NECK, { thighA: [-.7, 0, .1], shinA: [1.0, 0, 0], thighB: B([-.6, 0, .2]), shinB: B([.3, 0, 0]), at: [0, -.2, .15], torso: [.25, .9, 0], head: [-.1, -.8, 0],
      armB: B([-.9, 0, .9]), foreB: B([-.6, 0, 0]) }), .4);
    const PUT = hips(P({ thighA: [-.1, 0, .1], shinA: [.2, 0, 0], thighB: B([-.1, 0, .2]), shinB: B([.1, 0, 0]), at: [0, .04, .3], torso: [-.15, -.45, 0], head: [-.25, .4, 0],
      armA: [-2.45, 0, .25], foreA: [-.05, 0, 0], armB: B([-.2, 0, .8]), foreB: B([-1.0, 0, 0]) }), -.35);
    const REV = hips(P(PUT, { thighA: [-.7, 0, .1], shinA: [.9, 0, 0], thighB: B([.4, 0, .2]), shinB: B([.3, 0, 0]), at: [0, -.12, .4], torso: [.6, -.7, 0], head: [-.4, .5, 0],
      armA: [-1.0, 0, -.5], foreA: [-.3, 0, 0] }), -.4);
    const rt = 3.25, sp = add(HAND_A, [-.06, -.06, .03]);
    const keys = [[0, R0], [1.0, P(ST, { "~shot": 1 })], [1.8, ST], [2.4, CR], [2.75, CR], [3.0, DRV], [rt, PUT], [3.6, REV], [4.6, P(REV, { "~shot": 1 })], [5.0, P(REV, { "~shot": 0 })], [6.0, R0]];
    out.push({ name: "shot put", face: .9, dist: 5.6, keys, hold: [[0, rt, "handA", sp]], throw: { t0: rt, bone: "handA", pt: sp, v: dirV(12.5, .7, -.05) }, ballSpin: [[0, [0, 0, 0]], [rt, [0, 0, 0]], [rt + 2, [-6, 0, 0]]] });
  }

  // ---------- discus: the wind, a turn and a half across the ring, the sling, the release ----------
  {
    const ARM = { armA: [-.15, 0, 1.4], foreA: [0, 0, .1] };
    const legsW = sym({ thigh: [-.35, 0, .18], shin: [.55, 0, 0] });
    const pose = (ry, tor, o = {}) => P(legsW, ARM, { root: [0, ry, 0], torso: [.15, tor, 0], head: [0, -tor * .6, 0], at: [0, -.1, 0], armB: B([-1.2, 0, .7]), foreB: B([-.6, 0, 0]) }, o);
    const keys = [[0, R0], [1.0, P(pose(0, 0), { "~disc": 1 })], [1.5, pose(0, .9)], [1.95, pose(0, -.6)], [2.45, pose(0, 1.2)]];
    // the turn: the feet lead, the discus trails far behind at arm's length; the release comes as the hips square up
    let t = 2.45; const n = 10;
    for (let i = 1; i <= n; i++) { const ry = -i / n * 3 * Math.PI, tor = 1.2 - .2 * Math.sin(i / n * Math.PI); keys.push([t + i * .12, pose(ry, tor, { at: [0, -.12 + .05 * Math.sin(i * 1.3), .04 * i] })]); }
    t += n * .12;
    const rt = t + .28, REL = pose(-3 * Math.PI, -.5, { at: [0, -.04, .45], armA: [-.5, 0, 1.4], torso: [.05, -.5, 0], thighA: [-.15, 0, .15], shinA: [.3, 0, 0], thighB: B([-.25, 0, .18]), shinB: B([.25, 0, 0]) });
    const FOL = pose(-3 * Math.PI - .6, -1.0, { at: [0, -.14, .5], armA: [-.9, 0, .6], torso: [.35, -1.0, 0], thighA: [-.7, 0, .1], shinA: [.9, 0, 0] });
    keys.push([rt, P(REL, { "~disc": 1, "~discfly": 0 })], [rt + .02, P(REL, { "~disc": 0, "~discfly": 1 })], [rt + .35, FOL], [rt + 1.3, P(FOL, { "~discfly": 0 })], [rt + 2.2, P(pose(-4 * Math.PI, 0), { at: [0, -.04, .3] })],
      [rt + 3.2, { root: [0, -4 * Math.PI, 0] }]);
    out.push({ name: "discus", face: .4, dist: 5.8, keys, throw: { t0: rt, grip: [-.04, -.06, 0], v: dirV(17, .62, -.15), spin: 0 } });
  }

  // ---------- hammer throw: the winds over the head, three accelerating turns, the release over the shoulder ----------
  {
    const HOLD = sym({ arm: [-1.35, 0, -.42], fore: [-.15, 0, 0] });
    const BASE = P(HOLD, sym({ thigh: [-.45, 0, .2], shin: [.65, 0, 0] }), { at: [0, -.14, 0], torso: [.1, 0, -.05] });
    const pose = (ry, tor, lean, o = {}) => P(BASE, { root: [0, ry, 0], torso: [.1 - lean * .3, tor, 0], head: [-.1, -tor * .4, 0] }, o);
    const keys = [[0, R0], [1.0, P(BASE, { "~hammer": 1 })], [1.6, P(BASE, { armA: [-2.7, 0, -.4], armB: B([-2.7, 0, -.4]), torso: [0, .9, 0] })], [2.1, pose(0, -.9, .5)],
      [2.6, P(BASE, { armA: [-2.7, 0, -.4], armB: B([-2.7, 0, -.4]), torso: [0, .9, 0] })], [3.1, pose(0, -.9, .5)]];
    const spin = [[0, [0, 0, 0]], [1.0, [-.25, 0, 0]], [1.6, [-1.2, 1.5, 0]], [2.1, [-.25, -1.0, 0]], [2.6, [-1.2, 1.5, 0]], [3.1, [-.25, -1.0, 0]]];
    let t = 3.1, a = 0; const turns = 3;
    for (let i = 1; i <= turns * 4; i++) { const dt = .3 - .015 * i; t += dt; a = -i * Math.PI / 2; keys.push([t, pose(a, -.9, .6, { at: [0, -.17 + .04 * (i % 2), .05 * i] })]); spin.push([t, [-.25 - .15 * Math.cos(i * Math.PI / 2), a - 1.0, 0]]); }
    const rt = t + .17, REL = pose(a - .6, -.2, .2, { armA: [-2.3, 0, -.3], armB: B([-2.3, 0, -.3]), at: [0, .02, .65], torso: [-.35, -.2, 0], thighA: [-.1, 0, .2], shinA: [.2, 0, 0], thighB: B([-.1, 0, .2]), shinB: B([.2, 0, 0]) });
    keys.push([rt, P(REL, { "~hammer": 1 })], [rt + .45, P(pose(a - 1.4, -.4, .1), { at: [0, -.1, .7] })], [rt + 1.5, P(pose(a - 1.4, -.4, .1), { at: [0, -.1, .7], "~hammer": 1 })], [rt + 1.9, P(pose(a - 1.6, 0, 0), { "~hammer": 0 })],
      [rt + 3.0, { root: [0, -4 * Math.PI, 0] }]);
    spin.push([rt, [-.5, a - .6 - 1.0, 0]]);
    const grip = on("handA", add(HAND_A, [-.07, -.04, .02]));
    out.push({ name: "hammer", face: .45, dist: 6, keys, ballSpin: spin, hold: [[0, rt, "handA", add(HAND_A, [-.07, -.04, .02])]],
      throw: { t0: rt, bone: "handA", pt: add(HAND_A, [-.07, -.04, .02]), v: dirV(16, .7, -.3), spin: 0 } });
  }

  // ---------- high jump: the curved run-up, the take-off, the Fosbury flop over the bar, onto the mat ----------
  {
    const H = Math.PI / 2;
    const TAKE = P({ thighA: [-1.65, 0, 0], shinA: [1.7, 0, 0], thighB: B([.15, 0, 0]), shinB: B([.2, 0, 0]), at: [0, .1, .25], torso: [-.15, 0, .2], armA: [-2.0, 0, .3], foreA: [-.9, 0, 0], armB: B([-2.0, 0, .3]), foreB: B([-.9, 0, 0]) });
    const RISE = P(TAKE, { root: [0, -1.6, 0], at: [0, .55, .55], thighA: [-.8, 0, 0], shinA: [1.0, 0, 0], armA: [-2.6, 0, .2] });
    const OVER = P(sym({ thigh: [.45, 0, .2], shin: [1.6, 0, 0], arm: [.2, 0, .4], fore: [-.2, 0, 0] }), { root: [-H, 0, H], at: [0, .95, 1.0], torso: [-.5, 0, 0], head: [.45, 0, 0] });
    const KICK = P(sym({ thigh: [-1.3, 0, .1], shin: [.2, 0, 0], arm: [-.4, 0, .5] }), { root: [-H, 0, H], at: [-.1, .55, 1.3], torso: [.4, 0, 0], head: [.5, 0, 0] });
    const LAND = P(sym({ thigh: [-1.4, 0, .15], shin: [.6, 0, 0], arm: [-.2, 0, .9] }), { root: [-H, 0, H], at: [-.15, -.28, 1.55], torso: [.5, 0, 0], head: [.6, 0, 0] });
    const SIT = P(sym({ thigh: [-1.5, 0, .1], shin: [1.4, 0, 0], arm: [-.5, 0, .3], fore: [-.6, 0, 0] }), { at: [0, -.15, 1.55], torso: [.3, 0, 0] });
    const keys = [[0, R0], [1.0, P(R0, { "~hjbar": 1 })]];
    let t = 1.2; for (let i = 0; i < 6; i++) { keys.push([t, stride(i, { at: [0, .04, -1.2 + .2 * i], torso: [.15, 0, .15 + .02 * i] })], [t + .14, mid(i, { at: [0, -.02, -1.1 + .2 * i], torso: [.15, 0, .15] })]); t += .28; }
    keys.push([t + .1, TAKE], [t + .4, RISE], [t + .75, OVER], [t + 1.0, KICK], [t + 1.35, LAND], [t + 2.2, LAND], [t + 3.0, SIT], [t + 3.8, P(SIT, { "~hjbar": 1 })], [t + 5.0, P(R0, { "~hjbar": 0 })]);
    out.push({ name: "high jump", air: true, props: ["mat"], face: 1.0, dist: 6.2, keys });
  }

  // ---------- long jump: the run-up, the take-off from the board, a hitch kick in the air, the landing in the sand ----------
  {
    const TAKE = P({ thighA: [-1.5, 0, 0], shinA: [1.6, 0, 0], thighB: B([.35, 0, 0]), shinB: B([.25, 0, 0]), at: [0, .1, .2], torso: [.05, 0, 0], armA: [.6, 0, .1], foreA: [-.5, 0, 0], armB: B([-2.2, 0, .2]), foreB: B([-.5, 0, 0]) });
    const HITCH1 = P({ thighA: [.5, 0, 0], shinA: [1.0, 0, 0], thighB: B([-1.2, 0, 0]), shinB: B([.9, 0, 0]), at: [0, .6, .55], torso: [-.1, 0, 0], armA: [-2.6, 0, .4], armB: B([.5, 0, .6]) });
    const HITCH2 = P({ thighA: [-1.3, 0, 0], shinA: [.9, 0, 0], thighB: B([.5, 0, 0]), shinB: B([1.0, 0, 0]), at: [0, .6, .9], torso: [0, 0, 0], armA: [.6, 0, .6], armB: B([-2.6, 0, .4]) });
    const REACH = P(sym({ thigh: [-1.75, 0, .08], shin: [.15, 0, 0], arm: [-1.3, 0, .1], fore: [-.2, 0, 0] }), { at: [0, .2, 1.3], torso: [.6, 0, 0], head: [-.3, 0, 0] });
    const SAND = P(sym({ thigh: [-1.5, 0, .15], shin: [1.4, 0, 0], arm: [-1.0, 0, .3], fore: [-.4, 0, 0] }), { at: [0, -.45, 1.6], torso: [.7, 0, 0], head: [-.4, 0, 0] });
    const keys = [[0, R0], [1.0, P(R0, { "~sand": 1 })]];
    let t = 1.3; for (let i = 0; i < 8; i++) { keys.push([t, lean(stride(i), .1)]); if (i < 7) keys.push([t + .13, lean(mid(i), .1)]); t += .26; }
    keys.push([t + .1, TAKE], [t + .45, HITCH1], [t + .75, HITCH2], [t + 1.05, REACH], [t + 1.3, SAND], [t + 2.4, SAND], [t + 3.3, P(sym({ thigh: [-.3, 0, .1], shin: [.4, 0, 0] }), { at: [0, -.05, 1.6], "~sand": 1 })],
      [t + 4.8, P(R0, { "~sand": 0 })]);
    out.push({ name: "long jump", fist: .3, props: [], face: .8, dist: 6, keys });
  }

  // ---------- hurdles: sprinting, three strides between barriers, the lead leg over and the trail leg round ----------
  {
    const OVER = lean(P({ thighA: [-1.65, 0, 0], shinA: [.15, 0, 0], thighB: B([.15, .3, 1.05]), shinB: B([1.85, 0, 0]), at: [0, .22, 0], torso: [.55, .15, 0], head: [-.45, 0, 0],
      armB: B([-1.6, 0, .15]), foreB: B([-.15, 0, 0]), armA: [.45, 0, .35], foreA: [-1.2, 0, 0] }), 0);
    // (in the air the hips are lifted well clear and the pose is held while the barrier passes under: the lead foot
    // meets it first, the trail knee last, so the whole crossing, not just its middle, has to be over the bar)
    OVER.at = [0, .3, 0];
    const SNAP = P(OVER, { thighA: [-.6, 0, 0], shinA: [.3, 0, 0], thighB: B([-.6, .2, .7]), shinB: B([1.9, 0, 0]), at: [0, .1, 0], torso: [.35, 0, 0] });
    const keys = [[0, R0], [1.0, P(lean(RUN_A, .3), { "~hurdle": 1 })]], hops = [];
    let t = 1.2, i = 0;
    for (let k = 0; k < 4; k++) {
      for (let s2 = 0; s2 < 3; s2++, i++) { keys.push([t, lean(stride(i), .15)], [t + .13, lean(mid(i), .15)]); t += .26; }
      const tc = t + .25;   // the barrier is under the hips
      keys.push([t + .02, P(OVER, {})], [t + .42, P(OVER, {})], [t + .66, SNAP]); hops.push([tc - .55, [0, 0, 3.2], tc + .55, [0, 0, -3.2], 0]); t += .72; i = 0;
    }
    keys.push([t + .3, lean(stride(1), .1)], [t + .8, P(sym({ thigh: [-.2, 0, 0], shin: [.35, 0, 0], arm: [-.2, 0, .1], fore: [-.8, 0, 0] }), { torso: [.15, 0, 0], at: [0, -.03, 0], "~hurdle": 0 })], [t + 1.8, R0]);
    out.push({ name: "hurdles", fist: .4, face: 1.2, keys, hops: [[0, [0, 0, 3.2], 1.0, [0, 0, 3.2], 0], ...hops] });
  }

  // ---------- ultimate: a backhand huck, the disc wound across the body, the step out, the flick of the release ----------
  {
    const WIND = hips(P({ thighB: B([-.6, 0, .35]), shinB: B([.6, 0, 0]), thighA: [-.2, 0, .1], shinA: [.35, 0, 0], at: [-.12, -.12, 0], torso: [.35, -1.2, 0], head: [0, 1.0, 0],
      armA: [-1.2, 0, -1.25], foreA: [-.6, 0, 0], armB: B([-.3, 0, .6]), foreB: B([-.5, 0, 0]) }), -.4);
    const REL = hips(P({ thighB: B([-.6, 0, .35]), shinB: B([.6, 0, 0]), thighA: [-.1, 0, .1], shinA: [.25, 0, 0], at: [-.1, -.1, .02], torso: [.25, .2, 0], head: [0, -.1, 0],
      armA: [-1.45, 0, .5], foreA: [-.05, 0, 0], armB: B([.3, 0, .5]), foreB: B([-.4, 0, 0]) }), .1);
    const FOL = hips(P(REL, { torso: [.2, .8, 0], head: [0, -.6, 0], armA: [-1.3, 0, 1.25], foreA: [-.1, 0, 0] }), .2);
    const READY = P(sym({ thigh: [-.25, 0, .12], shin: [.4, 0, 0] }), { at: [0, -.07, 0], torso: [.2, 0, 0], armA: [-.8, 0, -.2], foreA: [-1.0, 0, 0], armB: B([-.5, 0, .3]), foreB: B([-.8, 0, 0]) });
    const rt = 3.0, grip = [0, -.03, .13];
    const keys = [[0, R0], [1.0, P(READY, { "~frisbee": 1 })], [1.6, settle(READY, .12)], [2.1, P(WIND, { torso: [.35, -.9, 0] })], [2.5, WIND], [2.75, WIND], [rt, REL], [3.3, FOL], [4.3, P(settle(FOL, .18), { "~frisbee": 1 })], [4.7, P(settle(FOL, .2), { "~frisbee": 0 })], [5.7, R0]];
    out.push({ name: "ultimate", face: .25, dist: 5.8, keys, hold: [[0, rt, "handA", HAND_A, grip]], throw: { t0: rt, bone: "handA", pt: HAND_A, off: grip, v: dirV(13, .14, .25), spin: 0 } });
  }

  return out;
}
