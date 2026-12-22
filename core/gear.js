// The gear of the sports in core/sports.js, modelled on the real things (core.js passes in its modelling helpers and
// turns these parts into particles). Tints: see PROP_GEO in core.js. Hand-held gear is modelled where hand A holds it at
// rest (at(dx, dy, dz) is a point near hand A: the arm hangs, so "down the racket" is -y); thrown and hit things round
// the origin of the "ball" bone; two-handed tools in the "tool" bone's frame (origin at hand A's grip, +x from hand B
// toward hand A, +z the body's front); fixtures in the world.
export function sportGear(g) {
  const { lathe, chain, off3, S2, at, atB, tennisSeam } = g;
  const parts = [], ball = (prop, r, n, o) => ({ e: [0, 0, 0], r: [r, r, r], prop, bn: "ball", n, ...o });
  const oval = (c, Ry, Rz, k = 48) => [...Array(k + 1)].map((_, i) => { const t = i / k * 6.2832; return off3(c, [0, Ry * Math.cos(t), Rz * Math.sin(t)]); });
  // a strung head in the y-z plane round c (a racket's), its frame and the string bed
  const strung = (c, Ry, Rz, fr, gap, o, tint) => {
    const out = chain(oval(c, Ry, Rz), fr, { tint, ...o }, 560), ri = .93;
    for (let z = -Rz * ri + gap / 2; z < Rz * ri; z += gap) { const h = Ry * ri * Math.sqrt(Math.max(0, 1 - (z / (Rz * ri)) ** 2)); out.push({ a: off3(c, [0, -h, z]), b: off3(c, [0, h, z]), r1: .0007, r2: .0007, n: Math.round(h * 400), alpha: .55, ...o }); }
    for (let y = -Ry * ri + gap / 2; y < Ry * ri; y += gap) { const h = Rz * ri * Math.sqrt(Math.max(0, 1 - (y / (Ry * ri)) ** 2)); out.push({ a: off3(c, [0, y, -h]), b: off3(c, [0, y, h]), r1: .0007, r2: .0007, n: Math.round(h * 400), alpha: .55, ...o }); }
    return out;
  };

  // a size-7 basketball: 24 cm, pebbled orange with its eight black channels (the two great circles and the two curved seams)
  const bbSeam = d => Math.abs(d.x) < .045 || Math.abs(d.y) < .045 || Math.abs(Math.hypot(d.x, d.y) - .62) < .04 ? 9 : 10;
  parts.push(ball("bball", .12, 1300, { pat: bbSeam }));
  // a volleyball: 21 cm, eighteen panels in six groups of three strips, blue, yellow and white
  const vbPanel = d => { const a = [Math.abs(d.x), Math.abs(d.y), Math.abs(d.z)], k = a.indexOf(Math.max(...a)), u = [d.y, d.z, d.x][k];
    if (Math.abs(Math.abs(u) - .3) < .035) return 9; return [[12, 8, 12], [8, 3, 8], [3, 12, 3]][k][u < -.3 ? 0 : u > .3 ? 2 : 1]; };
  parts.push(ball("vball", .105, 1200, { pat: vbPanel }));
  // a badminton racket: a slim grip, a thin steel shaft, a small oval head; the shuttle: a cork nose and a feather skirt
  { const o = { prop: "brack", bn: "prop" };
    parts.push(lathe(at(0, .07, 0), at(0, -.14, 0), [[0, .014], [.05, .013], [1, .012]], { n: 150, tint: 3, ...o }));
    parts.push({ a: at(0, -.14, 0), b: at(0, -.38, 0), r1: .0045, r2: .0035, n: 90, tint: 4, ...o });
    parts.push(...strung(at(0, -.5, 0), .12, .095, .006, .014, o, 1)); }
  parts.push(lathe([0, 0, .03], [0, 0, .005], [[0, 0], [.15, .011], [.6, .0125], [1, .0125]], { prop: "shuttle", bn: "ball", n: 90, tint: 3 }));
  parts.push(lathe([0, 0, .005], [0, 0, -.065], [[0, .013], [1, .033]], { prop: "shuttle", bn: "ball", n: 260, tint: 3, alpha: .7 }));
  for (let k = 0; k < 16; k++) { const a = k / 16 * 6.2832; parts.push({ a: [Math.cos(a) * .013, Math.sin(a) * .013, .005], b: [Math.cos(a) * .033, Math.sin(a) * .033, -.065], r1: .0008, r2: .0008, n: 10, prop: "shuttle", bn: "ball", tint: 3 }); }
  // a table-tennis bat: a flared wooden handle, a round blade, red rubber one side and black the other; its 40 mm ball; the table
  { const o = { prop: "paddle", bn: "prop" };
    parts.push(lathe(at(0, .05, 0), at(0, -.06, 0), [[0, .014], [.5, .012], [1, .016]], { n: 90, tint: 7, ...o }));
    parts.push({ disk: at(.006, -.135, 0), R: [.078, .074], n: 260, tint: 13, ...o }, { disk: at(-.006, -.135, 0), R: [.078, .074], n: 220, tint: 9, ...o },
      { ring: at(0, -.135, 0), R: [.079, .075], n: 120, tint: 7, ...o }); }
  parts.push(ball("pball", .02, 70, { tint: 3 }));
  { const o = { prop: "tttable", bn: "world" }, y = .76, z0 = .5, L = 2.74, W = .7625;
    parts.push({ rect: [0, y, z0 + L / 2], R: [W, L / 2], n: 2400, tint: 8, alpha: .55, ...o });
    parts.push(...chain([[-W, y, z0], [W, y, z0], [W, y, z0 + L], [-W, y, z0 + L], [-W, y, z0]], .006, { tint: 3, ...o }, 260));
    parts.push({ a: [0, y + .002, z0], b: [0, y + .002, z0 + L], r1: .002, r2: .002, n: 120, tint: 3, ...o });
    parts.push({ rect: [0, y + .076, z0 + L / 2], R: [W + .15, .076], plane: "xy", n: 500, tint: 3, alpha: .35, ...o });
    for (const x of [-W + .1, W - .1]) for (const z of [z0 + .2, z0 + L - .2]) parts.push({ a: [x, 0, z], b: [x, y, z], r1: .02, r2: .02, n: 70, tint: 9, ...o }); }
  // a cricket ball: 7.2 cm, red leather, its raised seam
  parts.push(ball("cball", .036, 160, { tint: 13 }));
  for (const x of [-.004, .004]) parts.push({ ring: [x, 0, 0], R: [.0365, .0365], n: 50, prop: "cball", bn: "ball", tint: 3 });
  // an ice-hockey stick (the tool frame): a black shaft through both hands, taped knob, the curved blade on the ice; the puck
  { const o = { prop: "hstick", bn: "tool" };
    parts.push({ a: [-.72, 0, 0], b: [1.05, 0, 0], r1: .014, r2: .013, n: 580, tint: 7, ...o });
    parts.push(lathe([-.76, 0, 0], [-.62, 0, 0], [[0, .018], [.2, .017], [1, .016]], { n: 60, tint: 3, ...o }));
    parts.push(...chain([[1.03, 0, -.01], [1.07, -.005, .06], [1.09, -.008, .14], [1.08, -.008, .22], [1.06, -.006, .27]], .012, { tint: 7, ...o }, 500));
    parts.push(...chain([[1.07, -.005, .06], [1.09, -.008, .14], [1.08, -.008, .2]], .0125, { tint: 3, ...o }, 300)); }
  parts.push(lathe([0, -.0127, 0], [0, .0127, 0], [[0, .036], [.15, .038], [.85, .038], [1, .036]], { prop: "puck", bn: "ball", n: 220, tint: 9 }));
  for (const y of [-.0125, .0125]) parts.push({ ring: [0, y, 0], R: [.037, .037], plane: "xz", n: 60, prop: "puck", bn: "ball", tint: 4 });
  // a rugby ball: 28 cm, rounder than a gridiron ball, white with the coloured bands of a match ball
  { const L = .14, R = .095, rad = t => R * Math.pow(Math.sin(Math.PI * t), .62);
    parts.push(lathe([0, 0, -L], [0, 0, L], [...Array(21)].map((_, i) => [i / 20, rad(i / 20)]), { prop: "rugby", bn: "ball", n: 820, tint: 3 }));
    for (const z of [-.07, .07]) parts.push({ ring: [0, 0, z], R: [rad(.5 + z / (2 * L)) + .001, rad(.5 + z / (2 * L)) + .001], plane: "xy", n: 90, prop: "rugby", bn: "ball", tint: 13 }); }
  // a handball: 19 cm, tacky, blue and white panels
  parts.push(ball("hball", .095, 900, { pat: d => (Math.atan2(d.z, d.x) * 3 / Math.PI + 6 + d.y * 2) % 2 < 1 ? 8 : 3 }));
  // a lacrosse stick (the tool frame): an aluminium shaft, the open head beyond hand A with its mesh pocket; the rubber ball
  { const o = { prop: "lstick", bn: "tool" };
    parts.push({ a: [-.52, 0, 0], b: [.5, 0, 0], r1: .013, r2: .013, n: 330, tint: 4, ...o });
    parts.push(...chain([...Array(33)].map((_, i) => { const t = i / 32 * 6.2832, w = .085 * (1 - .35 * Math.max(0, -Math.cos(t))); return [.68 + .16 * Math.cos(t), w * Math.sin(t), .0]; }), .007, { tint: 3, ...o }, 520));
    parts.push({ rect: [.68, 0, -.02], R: [.13, .06], plane: "xy", n: 260, tint: 3, alpha: .35, ...o }); }
  parts.push(ball("lball", .032, 110, { tint: 3 }));
  // a softball: 30 cm round, optic yellow with red stitching; the fielder's mitt on hand B
  parts.push(ball("sftball", .048, 260, { tint: 6 }), ...chain(tennisSeam(.049), .0016, { prop: "sftball", bn: "ball", tint: 13 }, 700));
  { const o = { prop: "mitt", bn: "handB", tint: 5 };
    parts.push({ e: atB(-.01, -.07, .02), r: [.045, .11, .085], n: 420, ...o }, { e: atB(.02, -.035, .085), r: [.03, .05, .03], n: 120, ...o },
      { ring: atB(0, .01, .015), R: [.05, .05], plane: "xz", n: 60, ...o }); }
  // a squash racket: a long, narrow teardrop head with no open throat; the small black ball
  { const o = { prop: "sqrack", bn: "prop" };
    parts.push(lathe(at(0, .07, 0), at(0, -.16, 0), [[0, .017], [.04, .016], [1, .014]], { n: 170, tint: 3, ...o }));
    parts.push(lathe(at(0, -.16, 0), at(0, -.31, 0), [[0, .008], [1, .006]], { n: 60, tint: 9, ...o }));
    parts.push(...strung(at(0, -.48, 0), .17, .1, .006, .015, o, 9)); }
  parts.push(ball("sqball", .02, 70, { tint: 9 }));
  // a road bike: two 68 cm wheels (rim, tyre, spokes), the diamond frame, saddle, drop bars, the chainring
  { const o = { prop: "bike", bn: "world" }, R = [0, .34, -.72], F = [0, .34, .38], BB = [0, .29, -.03], ST = [0, .8, -.24], HT = [0, .84, .27], HB = [0, .7, .31];
    for (const c of [R, F]) {
      parts.push({ ring: c, R: [.34, .34], n: 420, tint: 9, ...o }, { ring: c, R: [.31, .31], n: 300, tint: 4, ...o });
      for (let k = 0; k < 18; k++) { const a = k / 18 * 6.2832; parts.push({ a: c, b: off3(c, [0, .31 * Math.cos(a), .31 * Math.sin(a)]), r1: .0012, r2: .0012, n: 22, alpha: .6, tint: 4, ...o }); }
    }
    parts.push(...chain([R, BB, ST, R], .013, { tint: 1, ...o }, 360), ...chain([BB, HB], .018, { tint: 1, ...o }, 360), ...chain([ST, HT], .014, { tint: 1, ...o }, 360), ...chain([HB, HT, [0, .93, .3]], .02, { tint: 1, ...o }, 360));
    parts.push(...chain([HB, F], .011, { tint: 1, ...o }, 360), ...chain([[0, .93, .3], [0, .94, .4]], .012, { tint: 9, ...o }, 300));
    for (const sx of [1, -1]) parts.push(...chain([[0, .94, .4], [.21 * sx, .94, .4], [.21 * sx, .94, .48], [.21 * sx, .88, .5], [.21 * sx, .82, .45], [.21 * sx, .82, .38]], .012, { tint: 3, ...o }, 300));
    parts.push({ e: [0, .865, -.28], r: [.05, .022, .13], n: 140, tint: 9, ...o }, { a: ST, b: [0, .855, -.27], r1: .012, r2: .012, n: 30, tint: 4, ...o });
    parts.push({ disk: [.04, BB[1], BB[2]], R: [.105, .105], n: 160, alpha: .7, tint: 4, ...o }); }
  // a rowing machine: the monorail, the flywheel housing, the footplates, a sliding seat (it rides the hips) and the handle
  { const o = { prop: "erg", bn: "world" };
    parts.push({ a: [0, .22, -1.0], b: [0, .22, 1.0], r1: .03, r2: .03, n: 360, tint: 4, ...o }, { a: [0, .22, 1.0], b: [0, .45, 1.15], r1: .03, r2: .03, n: 80, tint: 4, ...o });
    parts.push({ e: [0, .48, 1.2], r: [.2, .26, .09], n: 500, tint: 9, ...o }, { ring: [0, .48, 1.11], R: [.2, .26], n: 160, tint: 4, plane: "xy", ...o });
    for (const x of [-.11, .11]) parts.push({ rect: [x, .3, .75], R: [.055, .13], plane: "xy", n: 120, tint: 4, ...o });
    parts.push({ e: [0, .3, -1.0], r: [.25, .02, .05], n: 60, tint: 4, ...o });
    parts.push({ e: [0, .785, -.04], r: [.15, .028, .15], prop: "erg", bn: "root", n: 200, tint: 4 });
    parts.push(...chain([[.05, 0, 0], [-.5, 0, 0]], .016, { prop: "erg", bn: "tool", tint: 9 }, 300), { a: [-.13, 0, 0], b: [-.31, 0, 0], r1: .018, r2: .018, n: 80, prop: "erg", bn: "tool", tint: 4 }); }
  // skis (with their bindings) under the boots, and the poles in the fists, angled down and back
  for (const sd of ["A", "B"]) { const x = sd === "A" ? .13 : -.13, o = { prop: "skis", bn: "foot" + sd };
    parts.push({ rect: [x, -.008, .07], R: [.036, .8], n: 520, tint: 13, ...o }, ...chain([[x, -.008, .86], [x, .01, .93], [x, .045, .98]], .03, { tint: 13, ...o }, 300));
    parts.push({ e: [x, .02, -.02], r: [.05, .03, .16], n: 120, tint: 9, ...o }, { e: [x, .06, .0], r: [.055, .08, .13], n: 160, tint: 3, ...o });
    const h = sd === "A" ? at : atB, d = [0, -.12, -.98], tip = h(d[0] * 1.15, d[1] * 1.15, d[2] * 1.15), oh = { prop: "skis", bn: "hand" + sd };
    parts.push({ a: h(0, .06, 0), b: tip, r1: .009, r2: .006, n: 260, tint: 4, ...oh }, { ring: h(d[0], d[1] * 1.05, d[2] * 1.05), R: [.05, .05], plane: "xy", n: 40, tint: 9, ...oh }, { a: h(0, .07, 0), b: h(0, -.08, -.01), r1: .016, r2: .016, n: 50, tint: 9, ...oh }); }
  // a surfboard: a 6'2" shortboard across the stance, its stringer, three fins
  { const o = { prop: "surf", bn: "world" };
    parts.push({ e: [0, .035, 0], r: [.95, .03, .25], n: 1500, tint: 3, ...o }, { a: [-.93, .066, 0], b: [.93, .066, 0], r1: .002, r2: .002, n: 120, tint: 7, ...o });
    for (const [x, z] of [[-.8, 0], [-.72, .12], [-.72, -.12]]) parts.push({ e: [x, -.04, z], r: [.05, .05, .006], n: 30, tint: 9, ...o }); }
  // a skateboard (round the ball bone): the maple deck with kicked tails, the trucks, four urethane wheels
  { const o = { prop: "skate", bn: "ball" };
    parts.push({ rect: [0, .1, 0], R: [.3, .1], n: 420, tint: 7, ...o });
    for (const sx of [1, -1]) parts.push({ e: [.36 * sx, .125, 0], r: [.07, .012, .1], n: 140, tint: 7, ...o }, { a: [.25 * sx, .09, -.08], b: [.25 * sx, .09, .08], r1: .01, r2: .01, n: 40, tint: 4, ...o },
      ...[-.085, .085].map(z => ({ e: [.25 * sx, .028, z], r: [.028, .028, .02], n: 50, tint: 3, ...o }))); }
  // a sea kayak on the water: the long hull, the cockpit rim; the double-bladed paddle (both hands)
  { const o = { prop: "kayak", bn: "world" };
    parts.push({ e: [0, .12, .1], r: [.3, .16, 2.3], n: 2200, tint: 13, ...o }, { ring: [0, .27, -.02], R: [.26, .42], plane: "xz", n: 200, tint: 9, ...o });
    parts.push({ rect: [0, .1, .5], R: [2.2, 2.6], n: 2600, alpha: .3, tint: 2, ...o });
    const p2 = { prop: "kpaddle", bn: "tool" };
    parts.push({ a: [-1.35, 0, 0], b: [.75, 0, 0], r1: .014, r2: .014, n: 620, tint: 4, ...p2 });
    for (const [x, tw] of [[.82, 1], [-1.42, -1]]) parts.push({ e: [x, 0, 0], r: [.22, .085 * (tw > 0 ? 1 : .3), .085 * (tw > 0 ? .3 : 1)], n: 360, tint: 6, ...p2 }); }
  // ice skates: a steel blade under each boot
  for (const sd of ["A", "B"]) { const x = sd === "A" ? .13 : -.13, o = { prop: "blades", bn: "foot" + sd };
    parts.push({ rect: [x, -.035, .05], R: [.2, .02], plane: "yz", n: 220, tint: 4, ...o }, { e: [x, .06, .02], r: [.055, .08, .14], n: 160, tint: 3, ...o }); }
  // a curling stone: polished granite with its running band, the handle on top; the broom in the other hand
  { const o = { prop: "stone", bn: "ball" };
    parts.push(lathe([0, -.06, 0], [0, .06, 0], [[0, .07], [.12, .13], [.35, .145], [.65, .145], [.88, .13], [1, .07]].map(([t, r]) => [t, r]), { n: 900, tint: 4, ...o }));
    for (const y of [-.06, .06]) parts.push({ disk: [0, y, 0], R: [.07, .07], plane: "xz", n: 80, tint: 4, ...o });
    parts.push(...chain([[0, .065, -.07], [0, .11, -.04], [0, .115, .08]], .013, { tint: 13, ...o }, 400)); }
  { const o = { prop: "broom", bn: "handB" };
    parts.push({ a: atB(0, .12, 0), b: atB(0, -1.05, .05), r1: .012, r2: .012, n: 320, tint: 4, ...o }, { e: atB(0, -1.08, .1), r: [.045, .02, .12], n: 120, tint: 13, ...o }); }
  // a bowling ball: 21.6 cm, a swirled reactive shell, three finger holes
  parts.push(ball("bowl", .108, 1200, { pat: d => Math.sin(d.x * 7 + Math.sin(d.y * 5) * 2 + d.z * 3) > .2 ? 8 : 2 }));
  for (const [x, y] of [[-.03, .02], [.03, .02], [0, -.04]]) parts.push({ e: [x, y, .1], r: [.012, .012, .008], prop: "bowl", bn: "ball", n: 16, tint: 9 });
  // a martial-arts belt round the waist, its knot and two tails (it rides the hips)
  { const o = { prop: "belt", bn: "root", tint: 13 };
    for (const y of [.965, .985]) parts.push({ ring: [0, y, -.005], R: [.17, .125], plane: "xz", n: 170, ...o });
    parts.push({ e: [0, .975, .125], r: [.025, .02, .015], n: 30, ...o }, { a: [.01, .965, .13], b: [.04, .8, .14], r1: .008, r2: .008, n: 40, ...o }, { a: [-.01, .965, .13], b: [-.035, .82, .14], r1: .008, r2: .008, n: 40, ...o }); }
  // a foil: the grip, the bell guard, a 90 cm square blade tapering to the button
  { const o = { prop: "foil", bn: "prop" };
    parts.push({ a: at(0, .07, 0), b: at(0, -.03, 0), r1: .011, r2: .012, n: 50, tint: 9, ...o }, { e: at(0, -.045, 0), r: [.058, .018, .058], n: 160, tint: 4, ...o });
    parts.push({ a: at(0, -.05, 0), b: at(0, -.95, 0), r1: .0042, r2: .0016, n: 330, tint: 4, ...o }, { e: at(0, -.955, 0), r: [.0045, .006, .0045], n: 8, tint: 3, ...o }); }
  // a recurve bow: braced in the bow hand (its limbs along that hand's x, the string toward the archer) ...
  { const o = { prop: "bow", bn: "handB" }, B2 = (x, y) => atB(x, y, 0);
    parts.push({ a: B2(-.2, 0), b: B2(.2, 0), r1: .018, r2: .018, n: 120, tint: 4, ...o }, { a: B2(-.05, 0), b: B2(.05, 0), r1: .02, r2: .02, n: 30, tint: 5, ...o });
    for (const s of [1, -1]) parts.push(...chain([B2(.2 * s, 0), B2(.45 * s, .1), B2(.64 * s, .17), B2(.72 * s, .13)], .009, { tint: 4, ...o }, 380));
    parts.push({ a: B2(.72, .135), b: B2(-.72, .135), r1: .0012, r2: .0012, n: 160, tint: 3, ...o }); }
  // ... and at full draw (the tool frame: origin at the draw hand, the bow hand 1.1 m along -x): limbs flexed toward the
  // archer, the string pulled back to the anchor in a V; the arrow on the string and its flight
  { const o = { prop: "bowd", bn: "tool" }, d = 1.1;
    parts.push({ a: [-d, -.2, 0], b: [-d, .2, 0], r1: .018, r2: .018, n: 120, tint: 4, ...o });
    for (const s of [1, -1]) { parts.push(...chain([[-d, .2 * s, 0], [-d + .12, .42 * s, 0], [-d + .28, .6 * s, 0], [-d + .25, .68 * s, 0]], .009, { tint: 4, ...o }, 380));
      parts.push({ a: [-d + .25, .67 * s, 0], b: [0, 0, 0], r1: .0012, r2: .0012, n: 160, tint: 3, ...o }); } }
  const arrow = (o, P) => [{ a: P(.04), b: P(-.72), r1: .0035, r2: .0035, n: 200, tint: 4, ...o }, { a: P(-.72), b: P(-.76), r1: .005, r2: 0, n: 14, tint: 4, ...o },
    ...[0, 2.09, 4.19].map(a => ({ e: P(-.0).map((v, i) => v + [0, .012 * Math.cos(a), .012 * Math.sin(a)][i]).map((v, i) => i === 0 ? v - .02 : v), r: [.035, .003, .003].map((r, i) => i === 0 ? r : .008 * (i === 1 ? Math.abs(Math.cos(a)) + .2 : Math.abs(Math.sin(a)) + .2)), n: 24, tint: 13, ...o }))];
  parts.push(...arrow({ prop: "arrow", bn: "tool" }, x => [x - .35 * 0, 0, 0]));
  parts.push(...arrow({ prop: "afly", bn: "ball" }, x => [0, 0, -x - .36]).map(p => p.e ? { ...p, r: [p.r[1], p.r[2], p.r[0]] } : p));
  // a steel dart: the point, the knurled barrel, the shaft and its four flights (in the hand, and flying)
  const dartP = (o, P) => [{ a: P(-.09), b: P(-.055), r1: .0012, r2: .0015, n: 12, tint: 4, ...o }, { a: P(-.055), b: P(0), r1: .0035, r2: .0035, n: 40, tint: 4, ...o },
    { a: P(0), b: P(.05), r1: .002, r2: .002, n: 16, tint: 9, ...o }, { e: P(.065), r: [.016, .016, .016], n: 30, tint: 13, ...o }];
  parts.push(...dartP({ prop: "dart", bn: "prop" }, y => at(0, -y - .0, 0)));
  parts.push(...dartP({ prop: "dfly", bn: "ball" }, z => [0, 0, -z]).map(p => p.e ? { ...p, r: [.016, .016, .006] } : p));
  // a dartboard on the wall: sisal face, the treble and double rings in red and green, the bull
  { const o = { prop: "dboard", bn: "world", plane: "xy" }, c = [0, 1.73, 2.37];
    parts.push({ disk: c, R: [.225, .225], n: 900, tint: 9, alpha: .7, ...o }, { disk: off3(c, [0, 0, -.002]), R: [.17, .17], n: 600, tint: 3, alpha: .3, ...o });
    for (const [r, t] of [[.166, 13], [.158, 11], [.105, 11], [.099, 13], [.016, 11]]) parts.push({ ring: off3(c, [0, 0, -.004]), R: [r, r], n: Math.round(r * 900), tint: t, ...o });
    parts.push({ disk: off3(c, [0, 0, -.005]), R: [.007, .007], n: 12, tint: 13, ...o }, { ring: c, R: [.228, .228], n: 200, tint: 4, ...o }); }
  // a pool cue (the tool frame: the butt past the back hand, the tip past the bridge), the cue ball, the table
  { const o = { prop: "cue", bn: "tool" };
    parts.push(lathe([.4, 0, 0], [-.93, 0, 0], [[0, .016], [.3, .014], [.45, .012], [1, .0065]], { n: 520, tint: 7, ...o }), { a: [.4, 0, 0], b: [.15, 0, 0], r1: .0165, r2: .0155, n: 90, tint: 9, ...o },
      { a: [-.93, 0, 0], b: [-.945, 0, 0], r1: .0065, r2: .0065, n: 10, tint: 2, ...o }); }
  parts.push(ball("cueball", .028, 120, { tint: 3 }));
  { const o = { prop: "ptable", bn: "world" }, y = .8, z0 = .45, L = 2.54, W = .64;
    parts.push({ rect: [0, y, z0 + L / 2], R: [W, L / 2], n: 3200, tint: 11, alpha: .45, ...o });
    parts.push(...chain([[-W - .04, y + .03, z0 - .04], [W + .04, y + .03, z0 - .04], [W + .04, y + .03, z0 + L + .04], [-W - .04, y + .03, z0 + L + .04], [-W - .04, y + .03, z0 - .04]], .035, { tint: 5, ...o }, 260));
    for (const x of [-W, W]) for (const z of [z0, z0 + L / 2, z0 + L]) parts.push({ ring: [x, y + .01, z], R: [.05, .05], plane: "xz", n: 40, tint: 4, ...o });
    for (const x of [-W + .08, W - .08]) for (const z of [z0 + .1, z0 + L - .1]) parts.push({ a: [x, 0, z], b: [x, y, z], r1: .045, r2: .04, n: 90, tint: 5, ...o }); }
  // the diving: a springboard over the pool
  parts.push({ rect: [0, -.03, -.65], R: [.25, 1.2], n: 700, tint: 3, alpha: .7, prop: "board", bn: "world" }, { a: [0, -.05, -1.6], b: [0, -1.6, -1.6], r1: .06, r2: .06, n: 120, tint: 4, prop: "board", bn: "world" });
  parts.push({ rect: [0, -1.6, 1.2], R: [3, 3], n: 3000, alpha: .3, tint: 2, prop: "pool", bn: "world" });
  // a bouldering wall: the panel and its coloured holds (where the climb's hands and feet go)
  { const o = { prop: "wall", bn: "world" };
    parts.push({ rect: [0, 1.55, .34], R: [1.1, 1.55], plane: "xy", n: 2600, tint: 4, alpha: .3, ...o });
    for (const [x, y, t] of [[.32, 1.95, 13], [.3, 2.62, 12], [-.3, 1.72, 11], [-.28, 2.3, 8], [.13, .4, 10], [.13, 1.1, 13], [-.13, .75, 12], [-.6, 2.0, 11], [.65, 1.4, 10], [-.5, 2.9, 13]])
      parts.push({ e: [x, y, .3], r: [.045, .035, .035], n: 50, tint: t, ...o }); }
  // a men's shot: 7.26 kg of steel, 12 cm across
  parts.push(ball("shot", .06, 260, { tint: 4 }));
  // a discus: the rubber-and-steel plate with its rim, under the palm (and flying flat)
  { const o = { prop: "disc", bn: "prop" };
    parts.push({ disk: at(-.05, -.08, 0), R: [.11, .11], n: 260, tint: 4, ...o }, { ring: at(-.05, -.08, 0), R: [.11, .11], n: 90, tint: 3, ...o }, { e: at(-.05, -.08, 0), r: [.022, .04, .04], n: 40, tint: 3, ...o }); }
  parts.push({ disk: [0, 0, 0], R: [.11, .11], plane: "xz", n: 260, tint: 4, prop: "discfly", bn: "ball" }, { ring: [0, 0, 0], R: [.11, .11], plane: "xz", n: 90, tint: 3, prop: "discfly", bn: "ball" });
  // a hammer: the grip, 1.2 m of steel wire, the 7.26 kg head
  { const o = { prop: "hammer", bn: "ball" };
    parts.push(...chain([[-.06, 0, 0], [.06, 0, 0], [0, 0, .07], [-.06, 0, 0]], .006, { tint: 13, ...o }, 400), { a: [0, 0, .07], b: [0, 0, 1.15], r1: .0018, r2: .0018, n: 180, tint: 4, ...o },
      { e: [0, 0, 1.21], r: [.055, .055, .055], n: 220, tint: 4, ...o }); }
  // high jump: the crossbar on its standards, the landing mat
  { const o = { prop: "hjbar", bn: "world" };
    parts.push({ a: [-1.4, 1.75, 1.0], b: [1.4, 1.75, 1.0], r1: .015, r2: .015, n: 420, tint: 3, ...o });
    for (let k = -6; k < 6; k += 2) parts.push({ a: [k * .2333, 1.75, 1.0], b: [(k + 1) * .2333, 1.75, 1.0], r1: .016, r2: .016, n: 40, tint: 13, ...o });
    for (const x of [-1.45, 1.45]) parts.push({ a: [x, 0, 1.0], b: [x, 2.1, 1.0], r1: .02, r2: .02, n: 160, tint: 4, ...o }); }
  { const o = { prop: "mat", bn: "world" };
    parts.push({ rect: [0, .45, 2.3], R: [1.6, 1.15], n: 2400, tint: 8, alpha: .45, ...o }, { rect: [0, .225, 1.15], R: [1.6, .225], plane: "xy", n: 700, tint: 8, alpha: .45, ...o }); }
  // long jump: the take-off board and the sand pit
  parts.push({ rect: [0, .004, 2.3], R: [1.4, 1.2], n: 2200, tint: 12, alpha: .4, prop: "sand", bn: "world" }, { rect: [0, .006, .22], R: [.6, .1], n: 200, tint: 3, prop: "sand", bn: "world" });
  // a hurdle (round the ball bone, which slides it toward the runner): striped top bar, uprights, feet
  { const o = { prop: "hurdle", bn: "ball" };
    // (84 cm, the women's 100 m hurdle: below the figure's hips, as a real barrier is for the one running it)
    parts.push({ rect: [0, .805, 0], R: [.6, .035], plane: "xy", n: 360, tint: 3, ...o });
    for (const x of [-.4, 0, .4]) parts.push({ rect: [x, .805, -.002], R: [.1, .036], plane: "xy", n: 60, tint: 9, ...o });
    for (const x of [-.6, .6]) parts.push({ a: [x, 0, 0], b: [x, .835, 0], r1: .015, r2: .015, n: 110, tint: 4, ...o }, { a: [x, .015, .05], b: [x, .015, -.7], r1: .015, r2: .015, n: 70, tint: 4, ...o }); }
  // a flying disc: 175 g, 27 cm, its domed top and rolled rim
  { const o = { prop: "frisbee", bn: "ball" };
    parts.push({ e: [0, .006, 0], r: [.135, .02, .135], n: 520, tint: 3, ...o }, { ring: [0, 0, 0], R: [.137, .137], plane: "xz", n: 160, tint: 3, ...o }); }
  return parts;
}
