// Living Core: the 3D scene on the Train screen. An original, abstract figure made of light particles floats in deep
// space. Each muscle group glows by its training heat, grows denser with 12 weeks of development, breathes, and pulses
// with the streak's heartbeat. Drag to turn, pinch to zoom, tap a muscle, double-tap to reset.
// The app (app.js) loads this module only when WebGL works and Reduce Motion is off, and feeds it data with update().
import * as T from "../vendor/three-core.min.js";
import { buildTunnel } from "./dive.js";
import { buildSky } from "./sky.js";
import { sportGear } from "./gear.js";
import { BONE, BONES, HAND_A, HAND_B, PROP, PROPS as PROP_NAMES, JOINT_R, joints, MOVES, matrices, poseAt, visAt, duration, RELAX, apply as boneApply } from "./moves.js";

const REG = ["shoulders", "chest", "lats", "arms", "forearms", "core", "quads", "calves"];   // 0-7; 8 = the rest of the body
const NEUTRAL = 8;

// ---------- the figure: anatomical muscles drawn in light, inside a faint skin ----------
// Muscles are spindles (sp: a tapered belly from origin a to insertion b, max radius r, cross-section fw x fd,
// thickest at "pk" along it) with their particles strung along fibre lines, or ellipsoids (e, r) for blocky ones
// like the abdominals. reg: the muscle group it lights for; bn: the bone it rides.
const S2 = (f) => [f(1), f(-1)];   // a part on both sides of the body
const fan = (n, o1, o2, ins, r, extra) => [...Array(n)].map((_, k) => { const t = n > 1 ? k / (n - 1) : .5;
  return { sp: [o1.map((x, i) => x + (o2[i] - x) * t), ins], r, ...extra }; });
const PARTS = [
  // shoulders: the deltoid's three heads, each a fan of fibres from the collarbone, the acromion and the shoulder
  // blade's spine, converging on the arm (a rounded cap with a seam between the heads)
  ...S2(s => fan(6, [s * .12, 1.545, .08], [s * .205, 1.562, .055], [s * .305, 1.315, .05], .021, { fd: .75, pk: .38, reg: 0, k: 6, bn: s > 0 ? "armA" : "armB" })).flat(),
  // the side head is multipennate: short fibres in chevrons off tendons hanging from the acromion, packed into a dome
  ...S2(s => fan(7, [s * .2, 1.565, .035], [s * .245, 1.55, -.025], [s * .315, 1.305, .008], .022, { fd: .85, pk: .36, reg: 0, k: 6, bn: s > 0 ? "armA" : "armB" })).flat(),
  ...S2(s => fan(3, [s * .25, 1.5, .045], [s * .265, 1.49, -.03], [s * .305, 1.38, .006], .02, { fd: .8, pk: .4, reg: 0, k: 6, bn: s > 0 ? "armA" : "armB" })).flat(),
  ...S2(s => fan(6, [s * .105, 1.515, -.095], [s * .215, 1.545, -.058], [s * .305, 1.32, -.03], .021, { fd: .75, pk: .4, reg: 0, k: 6, bn: s > 0 ? "armA" : "armB" })).flat(),
  // each head's belly, so the cap reads as three rounded lobes over the joint
  ...S2(s => ({ sp: [[s * .2, 1.5, .065], [s * .275, 1.38, .06]], r: .03, fd: .7, pk: .4, reg: 0, k: 8, bn: s > 0 ? "armA" : "armB" })),
  ...S2(s => ({ sp: [[s * .255, 1.5, .005], [s * .3, 1.38, .007]], r: .036, fd: .75, pk: .4, reg: 0, k: 8, bn: s > 0 ? "armA" : "armB" })),
  ...S2(s => ({ sp: [[s * .195, 1.49, -.07], [s * .27, 1.39, -.045]], r: .03, fd: .7, pk: .4, reg: 0, k: 8, bn: s > 0 ? "armA" : "armB" })),
  // under the rear head: teres minor, a small rotator-cuff band from the blade's edge to the back of the arm
  ...S2(s => ({ sp: [[s * .15, 1.41, -.1], [s * .245, 1.45, -.055]], r: .014, reg: 0, act: "shExt", bn: "torso" })),
  // the acromion: the bony point at the shoulder's top, under the skin
  ...S2(s => ({ e: [s * .215, 1.57, -.005], r: [.03, .01, .025], reg: NEUTRAL, w: .5, bn: "torso" })),
  // chest: the pectoralis major, a thick fan from the collarbone, the breastbone and the rib line converging under the
  // deltoid; a V of bare breastbone between the two (wide at the collarbone notch, closing lower down), a rounded
  // lower edge sweeping up into the armpit, and a tendon that twists at the arm (upper fibres insert lowest)
  ...S2(s => fan(6, [s * .045, 1.525, .09], [s * .175, 1.548, .07], [s * .262, 1.39, .058], .022, { fd: .55, pk: .42, reg: 1, br: 1, k: 6, act: "shFlex", bn: "torso" })).flat(),
  ...S2(s => fan(10, [s * .036, 1.49, .108], [s * .016, 1.3, .128], [s * .25, 1.415, .062], .027, { fd: .55, pk: .4, reg: 1, br: 1, k: 6, bn: "torso" })).flat(),
  ...S2(s => fan(4, [s * .03, 1.285, .13], [s * .135, 1.262, .132], [s * .24, 1.42, .064], .024, { fd: .5, pk: .38, reg: 1, br: 1, k: 6, bn: "torso" })).flat(),
  // the muscle's bulk: full bellies under the fibres so the chest reads as a thick, rounded plate
  ...S2(s => ({ sp: [[s * .06, 1.43, .085], [s * .19, 1.44, .06]], r: .045, fd: .5, pk: .35, reg: 1, br: 1, k: 8, bn: "torso" })),
  ...S2(s => ({ sp: [[s * .06, 1.33, .095], [s * .18, 1.35, .07]], r: .048, fd: .5, pk: .35, reg: 1, br: 1, k: 8, bn: "torso" })),
  // lats: a V of wide flat sheets from the spine (down to the sacrum) and the hip's crest, twisting up into the armpit;
  // the upper fibres run nearly flat across the shoulder blade's tip, the lower ones climb steeply from the hip
  ...S2(s => fan(9, [s * .02, .96, -.1], [s * .03, 1.34, -.115], [s * .205, 1.37, -.035], .03, { fd: .45, pk: .55, reg: 2, br: 1, k: 8, bn: "torso" })).flat(),
  ...S2(s => fan(3, [s * .07, .97, -.098], [s * .135, .99, -.065], [s * .21, 1.36, -.03], .026, { fd: .45, pk: .5, reg: 2, br: 1, k: 8, bn: "torso" })).flat(),
  ...S2(s => ({ sp: [[s * .12, 1.0, -.06], [s * .2, 1.33, -.04]], r: .04, fd: .6, pk: .55, reg: 2, br: 1, bn: "torso" })),
  // arms: biceps in front, the triceps' long and lateral heads behind
  ...S2(s => ({ sp: [[s * .265, 1.42, .045], [s * .322, 1.17, .05]], r: .037, pk: .58, reg: 3, br: .3, bn: s > 0 ? "armA" : "armB" })),
  ...S2(s => ({ sp: [[s * .245, 1.43, -.035], [s * .315, 1.16, -.045]], r: .04, pk: .4, reg: 3, br: .3, bn: s > 0 ? "armA" : "armB" })),
  ...S2(s => ({ sp: [[s * .295, 1.4, -.005], [s * .33, 1.2, -.03]], r: .029, pk: .45, reg: 3, br: .3, bn: s > 0 ? "armA" : "armB" })),
  // forearms: flexors on the inside, extensors on the back, brachioradialis on top, all tapering to the wrist
  ...S2(s => ({ sp: [[s * .315, 1.13, .03], [s * .37, .91, .055]], r: .031, pk: .28, reg: 4, bn: s > 0 ? "foreA" : "foreB" })),
  ...S2(s => ({ sp: [[s * .34, 1.135, -.02], [s * .378, .91, .015]], r: .028, pk: .28, reg: 4, bn: s > 0 ? "foreA" : "foreB" })),
  ...S2(s => ({ sp: [[s * .31, 1.21, .035], [s * .36, .95, .05]], r: .024, pk: .3, reg: 4, bn: s > 0 ? "foreA" : "foreB" })),
  // core: the six-pack in three rows, a lower block, the obliques down the sides, serratus fingers under the arm
  ...S2(s => [1.235, 1.145, 1.055].map(y => ({ e: [s * .043, y, .125], r: [.038, .038, .026], reg: 5, br: .8, bn: "torso" }))).flat(),
  ...S2(s => ({ sp: [[s * .04, 1.01, .125], [s * .03, .9, .11]], r: .033, fd: .7, reg: 5, br: .8, bn: "root" })),
  ...S2(s => ({ sp: [[s * .125, 1.24, .065], [s * .085, .95, .1]], r: .042, fd: .6, pk: .55, reg: 5, br: .8, bn: "torso" })),
  ...S2(s => [1.33, 1.28, 1.23].map(y => ({ sp: [[s * .155, y + .02, .02], [s * .115, y - .02, .085]], r: .016, reg: 5, br: .8, bn: "torso" }))).flat(),
  // legs: the quads' heads (the inner one a teardrop over the knee), adductors, hamstrings behind
  ...S2(s => ({ sp: [[s * .095, .88, .075], [s * .118, .52, .075]], r: .05, pk: .45, reg: 6, bn: s > 0 ? "thighA" : "thighB" })),
  ...S2(s => ({ sp: [[s * .155, .86, .01], [s * .15, .54, .03]], r: .056, fd: .85, pk: .45, reg: 6, bn: s > 0 ? "thighA" : "thighB" })),
  ...S2(s => ({ sp: [[s * .075, .72, .055], [s * .095, .52, .055]], r: .045, pk: .72, reg: 6, bn: s > 0 ? "thighA" : "thighB" })),
  ...S2(s => ({ sp: [[s * .035, .86, .02], [s * .09, .6, .0]], r: .04, pk: .35, reg: 6, bn: s > 0 ? "thighA" : "thighB" })),
  ...S2(s => ({ sp: [[s * .11, .85, -.065], [s * .125, .54, -.055]], r: .05, pk: .5, reg: 6, bn: s > 0 ? "thighA" : "thighB" })),
  // calves: the gastrocnemius' two heads, the soleus under them, tibialis down the shin
  ...S2(s => ({ sp: [[s * .095, .47, -.05], [s * .118, .21, -.04]], r: .045, pk: .32, reg: 7, bn: s > 0 ? "shinA" : "shinB" })),
  ...S2(s => ({ sp: [[s * .155, .47, -.04], [s * .14, .25, -.035]], r: .039, pk: .32, reg: 7, bn: s > 0 ? "shinA" : "shinB" })),
  ...S2(s => ({ sp: [[s * .127, .37, -.03], [s * .13, .11, -.03]], r: .034, pk: .45, reg: 7, bn: s > 0 ? "shinA" : "shinB" })),
  ...S2(s => ({ sp: [[s * .143, .45, .025], [s * .133, .12, .035]], r: .024, pk: .35, reg: 7, bn: s > 0 ? "shinA" : "shinB" })),
  // the back in depth: infraspinatus over the shoulder blade, teres major under it, rhomboids from the spine,
  // the erectors either side of it (core)
  ...S2(s => fan(4, [s * .085, 1.47, -.12], [s * .105, 1.35, -.114], [s * .232, 1.425, -.05], .02, { fd: .45, pk: .45, reg: 2, k: 7, bn: "torso" })).flat(),
  ...S2(s => ({ sp: [[s * .13, 1.36, -.1], [s * .24, 1.41, -.045]], r: .016, reg: 2, bn: "torso" })),
  ...S2(s => ({ sp: [[s * .17, 1.335, -.085], [s * .255, 1.4, -.03]], r: .022, reg: 2, bn: "torso" })),
  ...S2(s => fan(3, [s * .015, 1.52, -.112], [s * .015, 1.37, -.118], [s * .105, 1.44, -.118], .019, { fd: .4, reg: 2, bn: "torso" })).flat(),
  ...S2(s => ({ sp: [[s * .035, .93, -.1], [s * .04, 1.4, -.122]], r: .026, fd: .65, pk: .4, reg: 5, br: .5, bn: "torso" })),
  ...S2(s => ({ sp: [[s * .072, .95, -.092], [s * .088, 1.3, -.112]], r: .022, fd: .65, pk: .35, reg: 5, br: .5, bn: "torso" })),
  // arms: brachialis under the biceps, out to the side
  ...S2(s => ({ sp: [[s * .3, 1.3, .015], [s * .325, 1.14, .03]], r: .024, reg: 3, br: .3, bn: s > 0 ? "armA" : "armB" })),
  // hips and legs: sartorius crossing the thigh, the tensor at the hip, peroneus down the outer shin
  ...S2(s => ({ sp: [[s * .155, .95, .07], [s * .06, .5, .035]], r: .015, pk: .5, reg: 6, bn: s > 0 ? "thighA" : "thighB" })),
  ...S2(s => ({ sp: [[s * .155, .97, .045], [s * .175, .82, .025]], r: .024, reg: 6, bn: s > 0 ? "thighA" : "thighB" })),
  ...S2(s => ({ sp: [[s * .167, .45, -.005], [s * .158, .12, -.012]], r: .017, reg: 7, bn: s > 0 ? "shinA" : "shinB" })),
  // bones under the skin: the collarbones' S-curve and the kneecaps
  ...S2(s => ({ sp: [[s * .02, 1.53, .095], [s * .21, 1.565, .035]], r: .011, reg: NEUTRAL, w: .45, bn: "torso" })),
  ...S2(s => ({ e: [s * .118, .495, .082], r: [.03, .035, .016], reg: NEUTRAL, w: .9, bn: s > 0 ? "shinA" : "shinB" })),
  // the rest (not a tracked group, a soft neutral glow): traps, neck, glutes, the head, hands and feet
  // traps, a diamond in three parts: upper fibres down from the skull and neck to the collarbone's tip, middle ones
  // flat across to the shoulder blade's spine, lower ones climbing from mid-back to the spine's root
  ...S2(s => fan(4, [s * .01, 1.4, -.115], [s * .01, 1.2, -.1], [s * .09, 1.46, -.118], .017, { fd: .4, reg: NEUTRAL, w: .7, act: "trap", k: 7, bn: "torso" })).flat(),
  // glutes: gluteus medius fanning from the hip's crest down to the outer hip; gluteus maximus in thick diagonal
  // bundles from the sacrum and the crest's back down and out to the thigh's band, over a full rounded belly
  ...S2(s => fan(4, [s * .1, 1.03, -.075], [s * .165, 1.02, .0], [s * .178, .9, -.02], .022, { fd: .6, reg: NEUTRAL, w: 1.1, k: 7, bn: "root" })).flat(),
  ...S2(s => fan(6, [s * .012, .8, -.118], [s * .03, .98, -.125], [s * .172, .79, -.06], .024, { fd: .55, reg: NEUTRAL, w: 1.25, k: 7, bn: "root" })).flat(),
  ...S2(s => fan(3, [s * .06, 1.0, -.118], [s * .12, 1.02, -.09], [s * .178, .84, -.05], .022, { fd: .55, reg: NEUTRAL, w: 1.2, k: 7, bn: "root" })).flat(),
  ...S2(s => fan(4, [s * .012, 1.69, -.04], [s * .02, 1.56, -.085], [s * .205, 1.55, -.03], .024, { fd: .5, reg: NEUTRAL, w: .75, br: .6, act: "trap", k: 7, bn: "torso" })).flat(),
  ...S2(s => fan(4, [s * .01, 1.54, -.105], [s * .01, 1.42, -.117], [s * .2, 1.515, -.06], .02, { fd: .5, reg: NEUTRAL, w: .7, br: .6, act: "trap", k: 7, bn: "torso" })).flat(),
  ...S2(s => ({ sp: [[s * .04, 1.69, .02], [s * .025, 1.53, .085]], r: .022, reg: NEUTRAL, w: .7, bn: "head" })),
  ...S2(s => ({ e: [s * .085, .89, -.08], r: [.08, .09, .062], reg: NEUTRAL, w: 1, bn: "root" })),
  { e: [0, 1.79, 0], r: [.095, .12, .105], reg: NEUTRAL, w: .45, bn: "head" },
  ...S2(s => ({ e: [s * .386, .84, .05], r: [.028, .05, .02], reg: NEUTRAL, w: .6, bn: s > 0 ? "foreA" : "foreB" })),
  ...S2(s => ({ e: [s * .13, .04, .05], r: [.038, .028, .085], reg: NEUTRAL, w: .6, bn: s > 0 ? "shinA" : "shinB" })),
];
// veins: [t along the limb, angle around it (0 = out to the side, + toward the front)] paths, lying on the skin
const VEINS = [
  { limb: "fore", path: [[.02, 1.4], [.3, 1.2], [.6, .9], [.92, .7]] },          // cephalic, up the thumb side
  { limb: "fore", path: [[.05, 2.1], [.35, 2.0], [.65, 2.25], [.95, 2.4]] },     // basilic, up the inside
  { limb: "fore", path: [[.3, 1.2], [.45, 1.6], [.6, 2.05]] },                   // a branch across the front
  { limb: "arm", path: [[.35, 1.25], [.6, 1.45], [.95, 1.6]] },                   // over the biceps
];
// tendons and landmarks: thin bright lines that draw the anatomy's seams (the linea alba and the abs' inscriptions,
// collarbones, the groin's V, the kneecap tendons, the Achilles, the IT band down the outer thigh)
const LINES = [
  { a: [0, 1.33, .132], b: [0, .93, .118], bn: "torso" },
  ...[1.19, 1.1, 1.01].map(y => ({ a: [-.082, y, .132], b: [.082, y, .132], bn: y > 1.02 ? "torso" : "root" })),
  ...S2(s => ({ a: [s * .085, 1.29, .128], b: [s * .075, .95, .118], bn: "torso" })),
  ...S2(s => ({ a: [s * .025, 1.535, .085], b: [s * .205, 1.56, .03], bn: "torso" })),
  ...S2(s => ({ a: [s * .17, 1.0, .07], b: [s * .055, .87, .112], bn: "root" })),
  ...S2(s => ({ a: [s * .112, .505, .08], b: [s * .122, .41, .07], bn: s > 0 ? "shinA" : "shinB" })),
  ...S2(s => ({ a: [s * .13, .21, -.052], b: [s * .13, .065, -.035], bn: s > 0 ? "shinA" : "shinB" })),
  ...S2(s => ({ a: [s * .19, .84, -.005], b: [s * .165, .52, .01], bn: s > 0 ? "thighA" : "thighB" })),
  // chest and shoulders: the breastbone, the seam between the pec's upper and main heads, the armpit's front fold,
  // the seams between the deltoid's heads
  { a: [0, 1.5, .112], b: [0, 1.3, .13], bn: "torso" },
  ...S2(s => ({ a: [s * .045, 1.52, .1], b: [s * .016, 1.3, .132], bn: "torso" })),
  ...S2(s => ({ a: [s * .13, 1.53, .088], b: [s * .24, 1.405, .068], bn: "torso" })),
  ...S2(s => ({ a: [s * .19, 1.345, .088], b: [s * .25, 1.405, .06], bn: "torso" })),
  ...S2(s => ({ a: [s * .21, 1.55, .05], b: [s * .3, 1.33, .045], bn: s > 0 ? "armA" : "armB" })),
  ...S2(s => ({ a: [s * .215, 1.545, -.05], b: [s * .3, 1.33, -.018], bn: s > 0 ? "armA" : "armB" })),
  // the deltoid's V into the arm, its rear border, the side head's tendon chevrons
  ...S2(s => ({ a: [s * .29, 1.34, .05], b: [s * .315, 1.29, .01], bn: s > 0 ? "armA" : "armB" })),
  ...S2(s => ({ a: [s * .29, 1.345, -.035], b: [s * .315, 1.29, .01], bn: s > 0 ? "armA" : "armB" })),
  ...S2(s => ({ a: [s * .17, 1.5, -.085], b: [s * .28, 1.35, -.045], bn: s > 0 ? "armA" : "armB" })),
  ...S2(s => ({ a: [s * .245, 1.56, .012], b: [s * .29, 1.42, .012], bn: s > 0 ? "armA" : "armB" })),
  // the back: the spine's groove, the shoulder blades' spines
  { a: [0, 1.52, -.12], b: [0, .97, -.102], bn: "torso" },
  ...S2(s => ({ a: [s * .075, 1.47, -.118], b: [s * .235, 1.52, -.055], bn: "torso" })),
  // the glutes: the cleft, the fold under each cheek, the border between maximus and medius, the dimples over the sacrum
  { a: [0, .97, -.115], b: [0, .79, -.1], bn: "root" },
  ...S2(s => ({ a: [s * .015, .79, -.112], b: [s * .08, .77, -.125], bn: "root" })),
  ...S2(s => ({ a: [s * .08, .77, -.125], b: [s * .145, .785, -.1], bn: "root" })),
  ...S2(s => ({ a: [s * .12, 1.01, -.095], b: [s * .172, .86, -.058], bn: "root" })),
  ...S2(s => ({ a: [s * .04, .995, -.118], b: [s * .05, .985, -.118], bn: "root" })),
  // the shoulder blade's inner border, the traps' lower edge, the lats' outer edge, the erectors' outer grooves
  ...S2(s => ({ a: [s * .085, 1.48, -.122], b: [s * .105, 1.34, -.117], bn: "torso" })),
  ...S2(s => ({ a: [s * .012, 1.2, -.104], b: [s * .09, 1.455, -.122], bn: "torso" })),
  ...S2(s => ({ a: [s * .21, 1.36, -.045], b: [s * .175, 1.16, -.07], bn: "torso" })),
  ...S2(s => ({ a: [s * .175, 1.16, -.07], b: [s * .14, 1.0, -.075], bn: "torso" })),
  ...S2(s => ({ a: [s * .1, .97, -.095], b: [s * .11, 1.24, -.108], bn: "torso" })),
  // the chest's lower edge, the deltoid's front border, the biceps' outer edge
  ...S2(s => ({ a: [s * .018, 1.3, .135], b: [s * .08, 1.268, .142], bn: "torso" })),
  ...S2(s => ({ a: [s * .08, 1.268, .142], b: [s * .155, 1.275, .132], bn: "torso" })),
  ...S2(s => ({ a: [s * .155, 1.275, .132], b: [s * .215, 1.31, .11], bn: "torso" })),
  ...S2(s => ({ a: [s * .215, 1.31, .11], b: [s * .245, 1.37, .075], bn: "torso" })),
  ...S2(s => ({ a: [s * .2, 1.5, .075], b: [s * .3, 1.3, .06], bn: s > 0 ? "armA" : "armB" })),
  ...S2(s => ({ a: [s * .31, 1.39, .02], b: [s * .336, 1.19, .03], bn: s > 0 ? "armA" : "armB" })),
  // the thigh: rectus femoris between the vastus heads, the hamstrings' split; the calf's two heads
  ...S2(s => ({ a: [s * .135, .82, .09], b: [s * .128, .58, .085], bn: s > 0 ? "thighA" : "thighB" })),
  ...S2(s => ({ a: [s * .068, .78, .075], b: [s * .09, .57, .08], bn: s > 0 ? "thighA" : "thighB" })),
  ...S2(s => ({ a: [s * .12, .83, -.088], b: [s * .122, .56, -.078], bn: s > 0 ? "thighA" : "thighB" })),
  ...S2(s => ({ a: [s * .126, .46, -.087], b: [s * .128, .29, -.074], bn: s > 0 ? "shinA" : "shinB" })),
].map(l => ({ ...l, r1: .0045, r2: .0045, line: true, n: Math.round(160 * Math.hypot(l.b[0] - l.a[0], l.b[1] - l.a[1], l.b[2] - l.a[2]) / .2) }));
// the skin: a faint shell over the whole body. Its points brighten where the surface turns away from you (a rim
// light), which draws the figure's outline from any angle. Torso: a lofted oval (y, half-width, half-depth, z centre).
const TORSO_SKIN = [[.86, .158, .104, -.01], [.92, .163, .11, 0], [.98, .152, .105, .006], [1.06, .14, .1, .012], [1.15, .152, .112, .015],
  [1.25, .175, .123, .014], [1.35, .198, .13, .01], [1.43, .22, .126, .002], [1.49, .232, .112, -.01], [1.53, .205, .096, -.015], [1.57, .145, .08, -.015], [1.6, .075, .062, -.01]];
// limbs, neck and head: lofted through real contours, [t along the bone, half-width, half-depth, forward offset]
const LOFT = {
  arm: [[0, .075, .07, 0], [.2, .068, .068, 0], [.45, .057, .062, .008], [.75, .05, .054, .004], [1, .045, .042, 0]],
  fore: [[0, .044, .042, 0], [.2, .051, .046, 0], [.45, .043, .037, 0], [.75, .033, .027, 0], [1, .026, .02, 0]],
  thigh: [[0, .095, .1, 0], [.15, .1, .1, .004], [.4, .089, .09, .008], [.7, .073, .075, .006], [.9, .058, .06, 0], [1, .052, .055, 0]],
  shin: [[0, .052, .052, 0], [.15, .056, .062, -.012], [.3, .057, .066, -.018], [.55, .044, .048, -.01], [.8, .032, .033, 0], [1, .03, .034, .002]],
  neck: [[0, .07, .058, -.01], [.35, .055, .054, 0], [1, .05, .052, .008]],
  head: [[0, .03, .035, .045], [.08, .062, .07, .03], [.25, .078, .095, .012], [.55, .09, .107, 0], [.8, .078, .094, -.005], [.95, .046, .055, -.008], [1, .012, .015, -.008]],
};
const FEATURES = [
  { ring: [0, .985, .112], R: [.009, .011], plane: "xy", line: true, bn: "root", n: 40 },
  ...S2(s => ({ ring: [s * .118, 1.338, .14], R: [.008, .008], plane: "xy", line: true, bn: "torso", n: 30 })),
  ...S2(s => ({ a: [s * .012, 1.835, .106], b: [s * .062, 1.84, .088], r1: .003, r2: .003, line: true, bn: "head", n: 40 })),
  { a: [0, 1.818, .108], b: [0, 1.772, .128], r1: .006, r2: .009, line: true, bn: "head", n: 60 },
  ...S2(s => ({ a: [s * .004, 1.772, .128], b: [s * .016, 1.768, .114], r1: .004, r2: .004, line: true, bn: "head", n: 16 })),
  { a: [-.024, 1.737, .108], b: [.024, 1.737, .108], r1: .003, r2: .003, line: true, bn: "head", n: 30 },
  ...S2(s => ({ e: [s * .091, 1.79, -.008], r: [.011, .03, .02], skin: true, bn: "head", n: 90 })),
];
const LIMB_AT = { arm: s => ({ a: [s * .25, 1.47, 0], b: [s * .32, 1.15, 0], loft: LOFT.arm, bn: s > 0 ? "armA" : "armB" }),
  fore: s => ({ a: [s * .32, 1.15, .005], b: [s * .375, .9, .04], loft: LOFT.fore, bn: s > 0 ? "foreA" : "foreB" }) };
const VEIN_PARTS = VEINS.flatMap(vn => S2(s => ({ ...LIMB_AT[vn.limb](s), vein: vn.path, side: s, n: 150 })));
const SKIN = [
  { torso: TORSO_SKIN, n: 2900 },
  { a: [0, 1.655, 0], b: [0, 1.935, 0], loft: LOFT.head, bn: "head", n: 900 },
  { a: [0, 1.54, -.01], b: [0, 1.7, .005], loft: LOFT.neck, bn: "head", n: 260 },
  ...S2(s => ({ a: [s * .25, 1.47, 0], b: [s * .32, 1.15, 0], loft: LOFT.arm, bn: s > 0 ? "armA" : "armB", n: 480 })),
  ...S2(s => ({ a: [s * .32, 1.15, .005], b: [s * .375, .9, .04], loft: LOFT.fore, bn: s > 0 ? "foreA" : "foreB", n: 380 })),
  // the hand hangs palm-in: a palm, four fingers in a row front to back, the thumb in front
  ...S2(s => ({ e: [s * .384, .842, .05], r: [.016, .042, .04], bn: s > 0 ? "foreA" : "foreB", n: 150 })),
  // (each finger in two: the near half bends at the knuckle, the far half again at the middle joint; the thumb at its base)
  ...S2(s => [.022, .041, .059, .077].map((z, k) => { const a = [s * .386, .805, z], b = [s * (.384 - .004 * k), [.735, .722, .728, .745][k], z + .002], m = [s * .385, .768, z + .001];
    return [{ a, b: m, r1: .0085, r2: .0078, bn: s > 0 ? "fingA" : "fingB", n: 25 }, { a: m, b, r1: .0078, r2: .007, bn: s > 0 ? "tipA" : "tipB", n: 22 }]; }).flat()).flat(),
  ...S2(s => ({ a: [s * .378, .835, .085], b: [s * .37, .79, .108], r1: .01, r2: .008, bn: s > 0 ? "thumbA" : "thumbB", n: 45 })),
  ...S2(s => ({ a: [s * .1, .92, .005], b: [s * .12, .49, .01], loft: LOFT.thigh, bn: s > 0 ? "thighA" : "thighB", n: 720 })),
  ...S2(s => ({ a: [s * .12, .49, -.005], b: [s * .13, .075, -.005], loft: LOFT.shin, bn: s > 0 ? "shinA" : "shinB", n: 520 })),
  // the foot: the heel, the arch running forward, the ball of the foot and five toes
  ...S2(s => ({ e: [s * .13, .038, -.012], r: [.032, .032, .038], bn: s > 0 ? "shinA" : "shinB", n: 90 })),
  ...S2(s => ({ a: [s * .13, .045, 0], b: [s * .14, .03, .12], r1: .036, r2: .034, bn: s > 0 ? "shinA" : "shinB", n: 160 })),
  ...S2(s => [0, 1, 2, 3, 4].map(k => ({ e: [s * (.112 + k * .013), .018, .158 - k * .008], r: [k ? .0065 : .009, .008, .013], bn: s > 0 ? "shinA" : "shinB", n: 22 }))).flat(),
];
// things the figure holds, hits or hangs from during its idle moves (core/moves.js). Hand-held ones ride the "prop"
// bone (hand A, the wrist); thrown and kicked ones ride the free "ball" bone, modelled around the origin.
const H = HAND_A, at = (dx, dy, dz) => [H[0] + dx, H[1] + dy, H[2] + dz], atB = (dx, dy, dz) => [HAND_B[0] + dx, HAND_B[1] + dy, HAND_B[2] + dz];
// ---------- the sports' gear, modelled on the real things ----------
// tints (a prop's colour): 0 the figure's light, 1 ember red, 2 calm blue, 3 white, 4 steel, 5 leather brown,
// 6 optic yellow, 7 ash wood, 8 bumper-plate blue, 9 near-black, 10 basketball orange, 11 green, 12 gold, 13 red
const off3 = (c, d) => c.map((v, i) => v + d[i]), dist3 = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
// a solid of revolution along a->b with radius profile [[t, r], ...], and a run of thin tubes through points
const lathe = (a, b, prof, o) => ({ a, b, loft: prof.map(([t, r]) => [t, r, r, 0]), ...o });
const chain = (pts, r, o, per = 600) => pts.slice(1).map((b, i) => ({ a: pts[i], b, r1: r, r2: r, n: Math.max(3, Math.round(per * dist3(pts[i], b))), ...o }));
// an American football: 28 cm tip to tip, 17 cm across, pointed prolate leather, four seams, white laces over one of them
function football(c, prop, bn) {
  const L = .14, R = .085, o = { prop, bn }, rad = t => R * Math.pow(Math.sin(Math.PI * t), .8);
  const parts = [lathe(off3(c, [0, 0, -L]), off3(c, [0, 0, L]), [...Array(21)].map((_, i) => [i / 20, rad(i / 20)]), { n: 760, tint: 5, ...o })];
  for (const ang of [.785, 2.356, 3.927, 5.498]) parts.push(...chain([...Array(13)].map((_, i) => { const t = .05 + .9 * i / 12, r = rad(t) + .0012; return off3(c, [r * Math.cos(ang), r * Math.sin(ang), -L + 2 * L * t]); }), .0013, { tint: 9, ...o }, 420));
  parts.push({ a: off3(c, [0, R + .002, -.052]), b: off3(c, [0, R + .002, .052]), r1: .0022, r2: .0022, n: 70, tint: 3, ...o });
  for (let k = 0; k < 8; k++) { const z = -.042 + k * .012, y = rad(.5 + z / (2 * L)) + .002; parts.push({ a: off3(c, [-.014, y - .002, z]), b: off3(c, [.014, y - .002, z]), r1: .002, r2: .002, n: 20, tint: 3, ...o }); }
  return parts;
}
// a javelin: 2.6 m, the grip's cord binding at the balance point, the shaft swelling there and tapering to the tail,
// a steel point at the front
function javelin(c, prop, bn) {
  const o = { prop, bn }, Z = z => off3(c, [0, 0, z]);
  return [
    lathe(Z(-1.55), Z(.8), [[0, .003], [.07, .006], [.35, .011], [.62, .0145], [.72, .0145], [.9, .0115], [1, .0095]], { n: 760, tint: 4, ...o }),
    lathe(Z(.8), Z(1.05), [[0, .0095], [.2, .0085], [1, 0]], { n: 90, tint: 3, ...o }),
    lathe(Z(-.08), Z(.08), [[0, .0165], [.1, .0175], [.9, .0175], [1, .0165]], { n: 150, tint: 1, ...o }),
  ];
}
// an Olympic barbell along x about c: a 28 mm bar, collar flanges, 50 mm sleeves, a red 25 kg and a blue 20 kg bumper
// plate (45 cm across, with steel hubs) on each side and a spring clip outside them
function barbell(c, prop, bn) {
  const o = { prop, bn }, X = x => off3(c, [x, 0, 0]), parts = [{ a: X(-.655), b: X(.655), r1: .014, r2: .014, n: 420, tint: 4, ...o }];
  for (const s of [1, -1]) {
    parts.push(lathe(X(s * .655), X(s * .69), [[0, .026], [.3, .038], [.7, .038], [1, .026]], { n: 60, tint: 4, ...o }));
    parts.push({ a: X(s * .69), b: X(s * 1.1), r1: .025, r2: .025, n: 180, tint: 4, ...o });
    let x0 = .695;
    for (const [th, tint] of [[.068, 1], [.058, 8]]) {
      parts.push(lathe(X(s * x0), X(s * (x0 + th)), [[0, .225], [1, .225]], { n: 240, tint, ...o }));
      for (const xf of [x0, x0 + th]) parts.push({ disk: X(s * xf), R: [.222, .222], n: 230, alpha: .75, tint, ...o }, { ring: X(s * xf), R: [.055, .055], n: 34, tint: 4, ...o });
      x0 += th + .002;
    }
    parts.push(lathe(X(s * (x0 + .004)), X(s * (x0 + .032)), [[0, .034], [1, .034]], { n: 50, tint: 4, ...o }));
  }
  return parts;
}
// a tennis ball's seam: the classic two-lobed curve round the sphere
const tennisSeam = r => [...Array(41)].map((_, i) => { const t = i / 40 * 6.2832, a = .75, b = .25, x = a * Math.cos(t) + b * Math.cos(3 * t), y = a * Math.sin(t) - b * Math.sin(3 * t), z = 2 * Math.sqrt(a * b) * Math.sin(2 * t), n = Math.hypot(x, y, z); return [x / n * r, y / n * r, z / n * r]; });
// a soccer ball's panels: the 12 black pentagons sit at an icosahedron's corners, the rest is white
const ICO = (() => { const f = 1.618034, v = []; for (const a of [-1, 1]) for (const b of [-1, f]) { const bb = b < 0 ? -f : f; v.push([0, a, bb], [a, bb, 0], [bb, 0, a]); } return v.map(p => { const n = Math.hypot(...p); return p.map(x => x / n); }); })();
const soccerPanel = d => ICO.some(p => p[0] * d.x + p[1] * d.y + p[2] * d.z > .975) ? 9 : 3;
// a tennis racket in its y-z plane: the grip with its butt cap, the open throat, a thick oval frame, the string bed
function racket() {
  const o = { prop: "racket", bn: "prop" }, cy = -.47, Rz = .125, Ry = .165, P0 = (y, z) => at(0, y, z);
  const parts = [lathe(at(0, .07, 0), at(0, -.2, 0), [[0, .02], [.04, .019], [.1, .0165], [1, .0165]], { n: 230, tint: 3, ...o })];
  for (const z of [.07, -.07]) parts.push({ a: P0(-.2, 0), b: P0(cy + Ry * Math.sqrt(1 - (z / Rz) ** 2), z), r1: .009, r2: .008, n: 70, tint: 1, ...o });
  parts.push(...chain([...Array(49)].map((_, i) => { const t = i / 48 * 6.2832; return P0(cy + Ry * Math.cos(t), Rz * Math.sin(t)); }), .0085, { tint: 1, ...o }, 560));
  const ri = .94;
  for (let z = -.099; z <= .1; z += .0165) { const h = Ry * ri * Math.sqrt(Math.max(0, 1 - (z / (Rz * ri)) ** 2)); parts.push({ a: P0(cy - h, z), b: P0(cy + h, z), r1: .0008, r2: .0008, n: Math.round(h * 2 * 200), alpha: .6, ...o }); }
  for (let y = -.148; y <= .149; y += .0165) { const h = Rz * ri * Math.sqrt(Math.max(0, 1 - (y / (Ry * ri)) ** 2)); parts.push({ a: P0(cy + y, -h), b: P0(cy + y, h), r1: .0008, r2: .0008, n: Math.round(h * 2 * 200), alpha: .6, ...o }); }
  return parts;
}
const PROP_GEO = [
  // a wooden baseball bat: knob, slim handle, the taper, the barrel, a rounded end
  lathe(at(0, 0, -.07), at(0, 0, .8), [[0, 0], [.004, .027], [.018, .027], [.032, .0135], [.33, .0145], [.5, .021], [.65, .03], [.8, .033], [.97, .033], [.99, .028], [1, 0]], { prop: "bat", bn: "prop", n: 820, tint: 7 }),
  // a golf iron: rubber grip, tapering steel shaft, the hosel, a bladed head with its sole
  lathe(at(0, .05, 0), at(0, -.22, .005), [[0, .0125], [1, .0095]], { prop: "club", bn: "prop", n: 170, tint: 9 }),
  lathe(at(0, -.22, .005), at(0, -.86, .02), [[0, .0075], [1, .0055]], { prop: "club", bn: "prop", n: 320, tint: 4 }),
  lathe(at(0, -.86, .02), at(0, -.905, .03), [[0, .006], [1, .009]], { prop: "club", bn: "prop", n: 40, tint: 4 }),
  { e: at(0, -.9, .075), r: [.012, .027, .05], prop: "club", bn: "prop", n: 230, tint: 4 },
  { e: at(.003, -.922, .075), r: [.017, .008, .048], prop: "club", bn: "prop", n: 90, tint: 4 },
  // a steel pull-up bar with its mounts
  { a: [-.62, 2.1, .04], b: [.62, 2.1, .04], r1: .016, r2: .016, prop: "bar", bn: "world", n: 520, tint: 4 },
  ...[.62, -.62].map(x => ({ a: [x, 2.1, .04], b: [x, 2.4, .04], r1: .014, r2: .014, prop: "bar", bn: "world", n: 110, tint: 4 })),
  // a size-5 soccer ball: 22 cm, white with black pentagons
  { e: [0, 0, 0], r: [.11, .11, .11], prop: "sball", bn: "ball", n: 1400, pat: soccerPanel },
  ...football(at(-.055, -.045, .05), "football", "prop"),
  ...racket(),
  ...javelin(at(0, 0, 0), "javelin", "prop"),
  ...javelin([0, 0, 0], "jfly", "ball"),
  // boxing gloves: a padded mitt bigger than the fist, a blunt striking roll over the knuckles, the thumb sewn to the
  // mitt's front, a laced cuff up the wrist with a strap round it (the hand hangs palm-in, so the palm side faces in)
  ...S2(s => {
    const g = (dx, dy, dz) => (s > 0 ? at : atB)(s * dx, dy, dz), bn = s > 0 ? "handA" : "handB", o = { prop: "gloves", bn, tint: 1 };
    return [
      { e: g(.004, -.05, .014), r: [.064, .088, .074], n: 460, ...o },
      { e: g(.006, -.112, .014), r: [.06, .042, .07], n: 200, ...o },
      { e: g(.012, -.03, .02), r: [.05, .05, .07], n: 120, ...o },
      { e: g(-.016, -.058, .086), r: [.032, .058, .028], n: 140, ...o },
      { a: g(0, .005, .012), b: g(0, .12, .006), r1: .058, r2: .049, n: 280, ...o },
      { ring: g(0, .06, .01), R: [.062, .062], plane: "xz", n: 110, ...o },
      { ring: g(0, .115, .006), R: [.052, .052], plane: "xz", n: 70, ...o },
    ];
  }).flat(),
  // a tennis ball: 6.7 cm, optic yellow felt, its white seam
  { e: [0, 0, 0], r: [.0335, .0335, .0335], prop: "tball", bn: "ball", n: 260, tint: 6 },
  ...chain(tennisSeam(.0345), .0012, { prop: "tball", bn: "ball", tint: 3 }, 700),
  ...football([0, 0, 0], "ffly", "ball"),
  // the deadlift's and the clean's bar runs from hand to hand (the "tool" bone, set from both grips each frame, so it
  // sits in both palms however the arms move); the back squat's rests on the upper back
  ...barbell([0, 0, 0], "barbell", "tool"),
  ...barbell([0, 1.5, -.12], "bbsq", "chest"),
  { disk: [0, 1.03, -.05], R: [.8, 1.5], plane: "xz", prop: "water", bn: "world", n: 1600, alpha: .3, tint: 2 },
];
PROP_GEO.push(...sportGear({ lathe, chain, off3, dist3, S2, at, atB, football, barbell, racket, tennisSeam }));
const HEART = new T.Vector3(.06, 1.38, .07);
const CENTER_Y = 1.0;

// the arms and calves are slender: give their muscles more points so they read as solid, not hollow
PARTS.forEach(p => { if (p.reg === 3 || p.reg === 4) p.w = 2.3; else if (p.reg === 7) p.w = 1.9; });
// each muscle's job: which joint action shortens it. While a move plays, a muscle doing its action shortens and bulges;
// one pulled the other way lengthens and thins (biceps and triceps, quads and hamstrings, pecs and lats work in pairs)
const ACTS = ["elbowFlex", "elbowExt", "kneeFlex", "kneeExt", "calf", "glute", "shFlex", "shAbd", "shExt", "pec", "lat", "trap", "obl"];
const actIndex = (name, sideA) => name === "abs" ? 27 : name === "erec" ? 28 : 1 + 2 * ACTS.indexOf(name) + (sideA ? 0 : 1);
function actOf(p) {
  if (p.act) return [p.act, 1];
  const c = p.sp ? p.sp[0].map((x, i) => (x + p.sp[1][i]) / 2) : p.e || null; if (!c) return null;
  const ax = Math.abs(c[0]), z = c[2], bn = p.bn || "";
  if (p.reg === 0) return z > .03 ? ["shFlex", 1] : z < -.03 ? ["shExt", 1] : ["shAbd", 1];
  if (p.reg === 1) return ["pec", 1];
  if (p.reg === 2) return ["lat", 1];
  if (p.reg === 3) return z > .01 ? ["elbowFlex", 1] : ["elbowExt", 1];
  if (p.reg === 4) return ["elbowFlex", .5];
  if (p.reg === 5) return z < 0 ? ["erec", 1] : ax < .065 ? ["abs", 1] : c[1] > 1.2 && ax > .13 ? ["shFlex", .5] : ["obl", 1];
  if (p.reg === 6) return z < -.02 ? ["kneeFlex", 1] : ax < .07 && z < .04 ? null : ["kneeExt", 1];
  if (p.reg === 7) return z < -.01 ? ["calf", 1] : null;
  if (p.reg === NEUTRAL && bn === "root" && !p.skin) return ["glute", 1];
  if (p.reg === NEUTRAL && bn === "torso" && z < -.03 && c[1] > 1.35) return ["trap", 1];
  return null;
}
const JNT = joints(), smooth01 = x => x * x * (3 - 2 * x);
// how a point on bone bn shares itself out over the finer joints: [bone, second bone, the second's weight], or null for
// the ordinary blend at the joint. The spine bends over its whole length (the lower back into the chest), the shoulder's
// top rides the collarbone, the neck blends into head and chest, and the hand and foot hinge at the wrist and ankle
function region(v, bn) {
  const y = v.y, ax = Math.abs(v.x), sd = v.x >= 0 ? "A" : "B";
  if (bn === "torso") {
    if (y < 1.1) return null;
    if (ax > .1 && y > 1.33) { const wc = smooth01(Math.min(1, (ax - .1) / .1)) * smooth01(Math.min(1, (y - 1.33) / .12)); if (wc > .02) return [BONE.chest, BONE["clav" + sd], wc]; }
    return [BONE.torso, BONE.chest, smooth01(Math.min(1, (y - 1.1) / .35))];
  }
  if (bn === "head") {
    if (y >= 1.72) return null;
    if (y >= 1.6) return [BONE.head, BONE.neck, 1 - smooth01((y - 1.6) / .12)];
    return [BONE.neck, BONE.chest, .5 * (1 - smooth01(Math.max(0, Math.min(1, (y - 1.46) / .14))))];
  }
  if (/^fore/.test(bn) && y < .93) return [BONE["hand" + bn.slice(-1)], BONE[bn], 1 - smooth01(Math.min(1, (.93 - y) / .06))];
  if (/^shin/.test(bn) && y < .14) return [BONE["foot" + bn.slice(-1)], BONE[bn], smooth01(Math.max(0, (y - .06) / .08))];
  return null;
}
function buildFigure(total) {
  const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  // share the muscles' particles by volume (a spindle is about half a cylinder)
  const vol = PARTS.map(p => p.e ? 4.19 * p.r[0] * p.r[1] * p.r[2] : .5 * 3.14 * p.r * p.r * (p.fw || 1) * (p.fd || 1) * len(p.sp[0], p.sp[1]));
  const wt = PARTS.map((p, i) => Math.pow(vol[i], .72) * (p.w || 1.25)), sum = wt.reduce((a, b) => a + b, 0);
  let pos = [], dir = [], reg = [], tier = [], seed = [], breath = [], dens = [], bone = [], bone2 = [], wgt = [], prop = [], skin = [], ao = [], flex = [], fibs = []; const anchors = REG.map(() => []);
  // how crowded each part is (particles per volume, relative to the median): crowded parts get dimmer points so heat,
  // not part size, decides how bright a region looks
  const per = PARTS.map((p, i) => Math.round(total * wt[i] / sum) / vol[i]), med = [...per].sort((a, b) => a - b)[per.length >> 1];
  const fib = new T.Vector3(), v = new T.Vector3(), d = new T.Vector3(), ax = new T.Vector3(), q = new T.Vector3(), w2 = new T.Vector3(), U = new T.Vector3(), W = new T.Vector3();
  const all = [...PARTS.map((p, i) => ({ p, n: Math.round(total * wt[i] / sum), dn: Math.min(1.3, Math.max(.15, Math.pow(med / per[i], .9))) })),
    ...SKIN.map(p => ({ p: { ...p, skin: true }, n: Math.round(p.n * 1.4), dn: 1 })), ...LINES.map(p => ({ p, n: p.n, dn: 1 })),
    ...VEIN_PARTS.map(p => ({ p, n: p.n, dn: 1 })), ...FEATURES.map(p => ({ p, n: p.n, dn: 1 })), ...PROP_GEO.map(p => ({ p, n: p.n, dn: p.alpha || 1 }))];
  for (const { p, n, dn } of all) {
    if (p.reg < NEUTRAL) { const c = p.e || p.sp[0].map((x, k) => (x + p.sp[1][k]) / 2), a = new T.Vector3(c[0], c[1] - CENTER_Y, c[2]); const rg = region({ x: c[0], y: c[1], z: c[2] }, p.bn); a.bone = rg ? (rg[2] > .5 ? rg[1] : rg[0]) : BONE[p.bn]; anchors[p.reg].push(a); }
    // a spindle's frame: its axis, and two directions across it (u faces out of the body where it can)
    let L = 0, strands = null;
    if (p.sp) {
      const [a, b] = p.sp; L = len(a, b); ax.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      U.set((a[0] + b[0]) / 2, 0, (a[2] + b[2]) / 2 + .02); if (U.lengthSq() < 1e-6) U.set(0, 0, 1); U.addScaledVector(ax, -U.dot(ax)).normalize();
      W.crossVectors(ax, U).normalize();
      strands = [...Array(p.k || 14)].map(() => ({ ph: Math.random() * 6.2832, rr: .9 + .1 * Math.random() }));
    }
    for (let k = 0; k < n; k++) {
      const shell = Math.random() < .78, s = shell ? .84 + .16 * Math.random() : Math.cbrt(Math.random()) * .84;
      d.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1); if (d.lengthSq() < 1e-4) d.set(0, 1, 0); d.normalize();
      let bn = p.bn, rrv = 1, bw = 0; fib.set(0, 0, 0);
      if (p.torso) {   // the torso's skin, lofted through its outline
        const T0 = p.torso, y = T0[0][0] + Math.random() * (T0[T0.length - 1][0] - T0[0][0]), th = Math.random() * 6.2832;
        let m = 0; while (m < T0.length - 2 && y > T0[m + 1][0]) m++;
        const f = (y - T0[m][0]) / (T0[m + 1][0] - T0[m][0]), L2 = (c) => T0[m][c] + (T0[m + 1][c] - T0[m][c]) * f;
        v.set(Math.cos(th) * L2(1), y, L2(3) + Math.sin(th) * L2(2)); q.set(Math.cos(th) / L2(1), 0, Math.sin(th) / L2(2)).normalize();
        bn = y > 1.02 ? "torso" : "root";
      } else if (p.loft) {   // a lofted limb: elliptical sections through its contour, denser where it is wider
        const Lp = p.loft, A = p.a, Bv = p.b; ax.set(Bv[0] - A[0], Bv[1] - A[1], Bv[2] - A[2]); const LL = ax.length(); ax.normalize();
        U.set(0, 0, 1).cross(ax); if (U.lengthSq() < 1e-6) U.set(1, 0, 0); U.normalize(); W.crossVectors(ax, U).normalize(); if (W.z < 0) W.negate();
        const at = t => { let m = 0; while (m < Lp.length - 2 && t > Lp[m + 1][0]) m++; const f = (t - Lp[m][0]) / (Lp[m + 1][0] - Lp[m][0]); return [1, 2, 3].map(c => Lp[m][c] + (Lp[m + 1][c] - Lp[m][c]) * f); };
        const rmax = Math.max(...Lp.map(x => Math.max(x[1], x[2])));
        let t, sec, th;
        if (p.vein) {   // along the vein's path, wandering a little, just above the skin
          const P0 = p.vein, u = Math.random() * (P0.length - 1), k = Math.min(P0.length - 2, Math.floor(u)), f = u - k;
          t = P0[k][0] + (P0[k + 1][0] - P0[k][0]) * f; sec = at(t).map((x, i) => i < 2 ? x + .003 : x);
          const ang = P0[k][1] + (P0[k + 1][1] - P0[k][1]) * f + .06 * Math.sin(t * 40 + P0.length);
          th = p.side > 0 ? -ang : Math.PI + ang;   // measured from the outside, toward the front, mirrored on side B
          if (W.z < 0) th = -th;
        } else { do { t = Math.random(); sec = at(t); } while (Math.random() > (sec[0] + sec[1]) / (2 * rmax)); th = Math.random() * 6.2832; }
        const c = Math.cos(th), sn = Math.sin(th);
        v.set(A[0], A[1], A[2]).addScaledVector(ax, t * LL).addScaledVector(U, c * sec[0]).addScaledVector(W, sn * sec[1] + sec[2]);
        q.copy(U).multiplyScalar(c / sec[0]).addScaledVector(W, sn / sec[1]).normalize();
      } else if (p.sp) {   // a muscle belly: most points on its fibres, the rest filling it
        const [a, b] = p.sp, pk = p.pk || .5, prof = t => Math.pow(Math.sin(Math.PI * (t < pk ? .5 * t / pk : .5 + .5 * (t - pk) / (1 - pk))), .65);
        let t; do t = Math.random(); while (Math.random() > prof(t) * .9 + .1);
        let ph, rr;
        if (Math.random() < .8) { const st = strands[(Math.random() * strands.length) | 0]; ph = st.ph + (Math.random() - .5) * .05; rr = st.rr; }
        else { ph = Math.random() * 6.2832; rr = Math.random() < .8 ? .88 + .12 * Math.random() : Math.sqrt(Math.random()) * .88; }
        rrv = rr; bw = rr * prof(t); fib.copy(ax).multiplyScalar((t - pk) * L); const r = p.r * prof(t), cu = Math.cos(ph) * r * (p.fw || 1), cw = Math.sin(ph) * r * (p.fd || 1);
        v.set(a[0] + ax.x * t * L, a[1] + ax.y * t * L, a[2] + ax.z * t * L).addScaledVector(U, cu * rr).addScaledVector(W, cw * rr);
        q.copy(U).multiplyScalar(Math.cos(ph)).addScaledVector(W, Math.sin(ph)).normalize();
      } else if (p.ring || p.disk) {   // a racket's frame (an oval in its y-z plane) or a flat oval: its strings, the water
        const th = Math.random() * 6.2832, c = p.ring || p.disk, k2 = p.ring ? 1 + (Math.random() - .5) * .08 : Math.sqrt(Math.random());
        const u = Math.cos(th) * p.R[0] * k2, w = Math.sin(th) * p.R[1] * k2;
        if (p.plane === "xy") { v.set(c[0] + u, c[1] + w, c[2]); q.set(0, 0, 1); }
        else if (p.plane === "xz") { v.set(c[0] + u, c[1] + (Math.random() - .5) * .01, c[2] + w); q.set(0, 1, 0); }
        else { v.set(c[0] + (Math.random() - .5) * .012, c[1] + w, c[2] + u); q.set(0, Math.sin(th), Math.cos(th)); }
      } else if (p.rect) {   // a flat rectangle (a table, a mat, a wall): half-sizes R across its plane (xz unless said)
        const c = p.rect, u = (Math.random() * 2 - 1) * p.R[0], w = (Math.random() * 2 - 1) * p.R[1];
        if (p.plane === "xy") { v.set(c[0] + u, c[1] + w, c[2]); q.set(0, 0, 1); }
        else if (p.plane === "yz") { v.set(c[0], c[1] + w, c[2] + u); q.set(1, 0, 0); }
        else { v.set(c[0] + u, c[1], c[2] + w); q.set(0, 1, 0); }
      } else if (p.e) {
        const ss = p.skin ? 1 : s;
        v.set(p.e[0] + d.x * p.r[0] * ss, p.e[1] + d.y * p.r[1] * ss, p.e[2] + d.z * p.r[2] * ss);
        q.set(d.x / p.r[0], d.y / p.r[1], d.z / p.r[2]).normalize();
      } else {
        const t = Math.random(), r = p.r1 + (p.r2 - p.r1) * t;
        ax.set(p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]).normalize();
        q.copy(d).addScaledVector(ax, -d.dot(ax)); if (q.lengthSq() < 1e-4) q.set(1, 0, 0); q.normalize();
        w2.set(p.a[0] + (p.b[0] - p.a[0]) * t, p.a[1] + (p.b[1] - p.a[1]) * t, p.a[2] + (p.b[2] - p.a[2]) * t);
        v.copy(w2).addScaledVector(q, r * (p.skin ? 1 : s));
        if (p.line) { const cx = /^(thigh|shin)/.test(p.bn) ? Math.sign(w2.x) * .12 : /^arm/.test(p.bn) ? Math.sign(w2.x) * .27 : 0; q.set(w2.x - cx, 0, w2.z).normalize(); }   // a line faces out of the body
      }
      // a second bone near a joint (elbow, knee, hip, shoulder, neck, waist): the particle follows both, so a bent
      // limb stays one continuous shape instead of two pieces with a gap
      // (the spine, neck, shoulder girdle, wrists and ankles share their load over a stretch of the body instead)
      let b1 = BONE[bn], b2 = b1, w = 0;
      const rg = p.prop ? null : region(v, bn);
      if (rg) [b1, b2, w] = rg;
      else if (!p.prop) for (const j of JNT) {
        const other = j.i === b1 ? j.p : j.p === b1 ? j.i : -1; if (other < 0) continue;
        const dd = Math.hypot(v.x - j.at[0], v.y - j.at[1], v.z - j.at[2]); if (dd >= j.r) continue;
        const ww = .5 * (1 - smooth01(dd / j.r)); if (ww > w) { w = ww; b2 = other; }
      }
      pos.push(v.x, v.y - CENTER_Y, v.z); dir.push(q.x, q.y, q.z); reg.push(p.prop || p.skin || p.line || p.vein ? NEUTRAL : p.reg); bone.push(b1); bone2.push(b2); wgt.push(w); prop.push(p.prop ? PROP[p.prop] : 0); skin.push(p.skin ? 1 : p.line ? 2 : p.vein ? 3 : 0);
      // ambient occlusion (baked): surfaces that face into the body (inner arms and thighs, the flanks under the arms)
      // and points filling a muscle's inside sit in shadow, so the outer bellies stand out
      let o = 1;
      if (!p.prop && !p.skin && !p.line && !p.vein) {
        const side = Math.sign(v.x) || 1;
        if (/^(arm|fore|thigh|shin)/.test(bn)) o -= .55 * Math.max(0, -q.x * side);
        else if (Math.abs(v.x) > .12 && v.y > 1.02 && v.y < 1.46) o -= .5 * Math.max(0, q.x * side);
        if (rrv < .85) o *= .55;
      }
      ao.push(o);
      // the muscle's action channel + how strongly this point follows it (packed: channel + weight), and its offset from
      // the belly's centre along the fibres (it slides toward the centre as the muscle shortens, away as it stretches)
      let drv = 0; const sA = v.x >= 0;
      if (!p.skin && !p.prop && !p.line && !p.vein) {
        const a = actOf(p);
        if (a) { drv = actIndex(a[0], sA); bw = (p.sp ? bw : .8) * a[1]; if (p.e) fib.set(v.x - p.e[0], v.y - p.e[1], v.z - p.e[2]).multiplyScalar(.6); }
      } else if (p.loft && p.skin || p.vein) {   // the skin (and its veins) swell over a working muscle (and only swell)
        if (/^arm/.test(p.bn)) { drv = actIndex("elbowFlex", sA); bw = .5; } else if (/^fore/.test(p.bn)) { drv = actIndex("elbowFlex", sA); bw = .3; }
        else if (/^thigh/.test(p.bn)) { drv = actIndex("kneeFlex", sA); bw = .4; } else if (/^shin/.test(p.bn)) { drv = actIndex("calf", sA); bw = .3; }
      }
      flex.push(drv + Math.min(.99, bw)); fibs.push(fib.x, fib.y, fib.z);
      tier.push(p.prop || p.skin || p.line || p.vein ? 0 : Math.random()); seed.push(Math.random()); breath.push(p.prop ? (p.pat ? p.pat(d) : p.tint || 0) : (p.br || 0)); dens.push(dn);   // a prop's breath slot holds its tint
    }
  }
  // shuffle the particles: the lighter quality levels draw only the first part of the buffer, and in build order that
  // cut whole body parts (the legs come last) instead of thinning the whole figure evenly
  // The sports' gear goes in a buffer of its own, grouped by prop, so only the gear in play is drawn at all
  const pn = pos.length / 3, body = [...Array(pn).keys()].filter(i => !prop[i]);
  for (let i = body.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [body[i], body[j]] = [body[j], body[i]]; }
  const gear = [...Array(pn).keys()].filter(i => prop[i]).sort((a, b) => prop[a] - prop[b]), ranges = {};
  gear.forEach((src, i) => { const r = ranges[prop[src]] || (ranges[prop[src]] = [i, 0]); r[1]++; });
  // packed in pairs (WebGL allows only 16 attributes): density + baked shadow, second bone + its weight
  const densAO = dens.map((d, i) => Math.floor(d * 1000) + Math.min(.999, ao[i])), joint = bone2.map((b, i) => b + Math.min(.999, wgt[i]));
  const SRC = { position: pos, aDir: dir, aFib: fibs, aReg: reg, aTier: tier, aSeed: seed, aBreath: breath, aDensAO: densAO, aBone: bone, aJoint: joint, aProp: prop, aSkin: skin, aFlex: flex };
  const pack = ord => Object.fromEntries(FIG_ATTRS.map(([n, k]) => { const a = SRC[n], o = new Float32Array(ord.length * k); ord.forEach((src, i) => { for (let c = 0; c < k; c++) o[i * k + c] = a[src * k + c]; }); return [n, o]; }));
  return { geo: pack(body), gear: pack(gear), ranges, anchors: anchors.map(a => a.map(v => ({ x: v.x, y: v.y, z: v.z, bone: v.bone }))), count: body.length };
}
// the particle attributes, [name, components]
const FIG_ATTRS = [["position", 3], ["aDir", 3], ["aFib", 3], ["aReg", 1], ["aTier", 1], ["aSeed", 1], ["aBreath", 1], ["aDensAO", 1], ["aBone", 1], ["aJoint", 1], ["aProp", 1], ["aSkin", 1], ["aFlex", 1]];
function build(d) {
  const g = new T.BufferGeometry();
  for (const [n, k] of FIG_ATTRS) g.setAttribute(n, new T.BufferAttribute(d[n], k));
  return g;
}
// ---------- the figure, kept on the device ----------
// Sampling ~110k particles takes a noticeable moment on a phone, so the finished buffers are kept in Cache Storage
// under a fingerprint of everything that shapes them (the parts, skin, gear, bones and the sampling code itself):
// any change to those makes a new fingerprint, and the figure is simply built afresh once and kept again.
const FIG_CACHE = "unbothered-figure";
function figKey(total) {
  const src = JSON.stringify([total, PARTS, SKIN, LINES, VEIN_PARTS, FEATURES, PROP_GEO, BONES, CENTER_Y, JOINT_R], (k, v) => typeof v === "function" ? v.toString() : v)
    + buildFigure.toString() + region.toString() + actOf.toString();
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;   // cyrb53
  for (let i = 0; i < src.length; i++) { const c = src.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909); h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return "fig-" + (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
// one file: a little JSON header (ranges, anchors, count, each array's length), then the arrays back to back
function figPack(f) {
  const arrs = [...FIG_ATTRS.map(([n]) => f.geo[n]), ...FIG_ATTRS.map(([n]) => f.gear[n])];
  const head = new TextEncoder().encode(JSON.stringify({ ranges: f.ranges, anchors: f.anchors, count: f.count, lens: arrs.map(a => a.length) }));
  const hl = (head.length + 3) & ~3, out = new Uint8Array(8 + hl + arrs.reduce((t, a) => t + a.byteLength, 0));
  new DataView(out.buffer).setUint32(0, 0x46494731); new DataView(out.buffer).setUint32(4, head.length); out.set(head, 8);
  let o = 8 + hl; for (const a of arrs) { out.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), o); o += a.byteLength; }
  return out.buffer;
}
function figUnpack(buf) {
  const dv = new DataView(buf); if (dv.getUint32(0) !== 0x46494731) throw new Error("not a figure");
  const hlen = dv.getUint32(4), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hlen)));
  let o = 8 + ((hlen + 3) & ~3); const arrs = head.lens.map(n => { const a = new Float32Array(buf, o, n); o += n * 4; return a; });
  if (o !== buf.byteLength) throw new Error("figure file is the wrong size");
  const pick = k => Object.fromEntries(FIG_ATTRS.map(([n], i) => [n, arrs[k * FIG_ATTRS.length + i]]));
  return { geo: pick(0), gear: pick(1), ranges: head.ranges, anchors: head.anchors, count: head.count };
}
async function loadFigure(total) {
  const key = figKey(total), url = new URL("./__figure/" + key, location.href).href;
  let c = null; try { c = await caches.open(FIG_CACHE); } catch (e) {}
  if (c) try { const hit = await c.match(url); if (hit) return figUnpack(await hit.arrayBuffer()); } catch (e) {}
  const f = buildFigure(total);
  // (kept for next time once the figure is up; older fingerprints are dropped)
  if (c) setTimeout(async () => { try { for (const k of await c.keys()) if (k.url !== url) await c.delete(k); await c.put(url, new Response(figPack(f), { headers: { "content-type": "application/octet-stream" } })); } catch (e) {} }, 1500);
  return f;
}

const FIG_VS = `
#define NPROP4 ${Math.ceil(PROP_NAMES.length / 4)}
#define NBONE ${BONES.length}
uniform float uTime, uBeat, uBeatStr, uPx, uSize, uSel, uSelAmt, uBreathAmt, uGlow, uFade;
uniform float uHeat[9], uAct[9], uDev[9], uFlash[9];
uniform vec4 uFlex[8];   // the muscle actions' states, four to a vec4 (room in the uniform budget for the finger bones)
uniform vec4 uPropV[NPROP4];   // each prop's visibility, four to a vec4 (fifty sports' gear stays inside the uniform budget)
uniform mat4 uBone[NBONE];
uniform vec3 uHeart, uCalm, uEmber, uHot, uDormant;
attribute vec3 aDir, aFib; attribute float aReg, aTier, aSeed, aBreath, aDensAO, aBone, aJoint, aProp, aSkin, aFlex;
varying vec3 vCol; varying float vA;
// a prop's colour by its tint (see PROP_GEO)
vec3 propCol(float t) {
  return t < .5 ? mix(uCalm, uHot, .75) : t < 1.5 ? uEmber : t < 2.5 ? uCalm : t < 3.5 ? vec3(1.) : t < 4.5 ? vec3(.74, .8, .9)
    : t < 5.5 ? vec3(.72, .36, .15) : t < 6.5 ? vec3(.86, 1., .22) : t < 7.5 ? vec3(.92, .74, .48) : t < 8.5 ? vec3(.2, .45, 1.) : t < 9.5 ? vec3(.2, .21, .24)
    : t < 10.5 ? vec3(1., .45, .1) : t < 11.5 ? vec3(.25, .85, .35) : t < 12.5 ? vec3(1., .78, .15) : vec3(.95, .15, .2);
}
void main() {
  float aDens = floor(aDensAO) / 1000., aAO = fract(aDensAO), aBone2 = floor(aJoint), aW = fract(aJoint);
  int r = int(aReg + .5);
  float heat = uHeat[r], act = uAct[r], dev = uDev[r];
  // development: most points always show (the body reads whole); the rest appear as the muscle develops
  float show = step(aTier, .7 + .3 * dev);
  // props (bat, club, ball…) show only during their move
  int pi = int(aProp + .5), pq = pi / 4; vec4 pq4 = uPropV[pq];
  float pv = aProp > .5 ? dot(pq4, vec4(equal(vec4(float(pi - pq * 4)), vec4(0., 1., 2., 3.)))) : 1.;
  if (aProp > .5) show = step(.02, pv);
  // the skeleton: each particle rides its bone, or two near a joint (the idle moves)
  mat4 B = uBone[int(aBone + .5)], B2 = uBone[int(aBone2 + .5)];
  // the muscle at work: shortening, it slides toward its belly and bulges; stretched, it lengthens and thins
  int fi = int(aFlex), fq = fi / 4; float bulge = dot(uFlex[fq], vec4(equal(vec4(float(fi - fq * 4)), vec4(0., 1., 2., 3.)))) * fract(aFlex); if (aSkin > .5) bulge = max(bulge, 0.);
  vec3 pos0 = position + aDir * bulge * (bulge > 0. ? .017 : .008) - aFib * bulge * (bulge > 0. ? .17 : .11);
  vec4 p4 = mix(B * vec4(pos0, 1.), B2 * vec4(pos0, 1.), aW);
  vec3 p = p4.xyz, nd = normalize(mix(mat3(B) * aDir, mat3(B2) * aDir, aW));
  float br = sin(uTime * 1.05) * .5 + .5;
  float isProp = step(.5, aProp);
  p += nd * aBreath * br * .018 * uBreathAmt * (1. - isProp);
                       // breathing: the torso swells and settles
  p += nd * .006 * sin(uTime * (1. + aSeed) + aSeed * 40.);          // a faint living shimmer
  float d = distance(p, uHeart);
  float wx = (d - uBeat * .9) * 7.; float wave = exp(-wx * wx) * uBeatStr * (1. - uBeat);   // the pulse travels out from the heart
  p += nd * wave * .012;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  float sel = r == int(uSel + .5) ? uSelAmt : 0.;
  float hot = smoothstep(.05, .85, heat);
  vec3 base = mix(uDormant, uCalm, act);
  // hot = embers (the look's ember colour); only the hottest points and a few sparks turn white
  float spark = step(.93, fract(aSeed * 91.7)) * hot;
  vec3 col = mix(base, mix(uEmber, uHot, smoothstep(.75, 1., heat) * .28 + spark * .75), hot);
  col += uHot * (wave * .7 + sel * .35);
  float tw = .7 + .3 * sin(uTime * 2.3 + aSeed * 60.);
  vA = show * (.42 + .34 * act + .5 * hot + .15 * dev + wave * .5 + sel * .3 + spark * .4) * tw;
  vCol = col;
  float fl = uFlash[r];   // a set just fired into this muscle: it flares, then settles
  col = mix(col, uHot, fl * .55); vA += fl * .55 * show;
  float sz = 1.15 + dev * .6 + hot * .3 + wave * 1.6 + sel * .7 + spark * .8 + fl * 1.6;
  // the glow pass: the same points, larger and faint, added together into a soft luminous haze (crowded parts fainter)
  // rim light: points where the surface turns away from you glow, which outlines the body and each muscle
  vec3 nv = normalize(mat3(modelViewMatrix) * nd);
  float rim = smoothstep(.45, .95, 1. - abs(dot(nv, normalize(-mv.xyz))));
  // a key light from above and to one side (fixed to the view): each muscle is lit as its own bulge, bright where it
  // faces the light and dark where it turns under, so the seams between muscles read as shadow lines
  vec3 Lk = normalize(vec3(-.45, .8, .5));
  float lam = max(0., dot(nv, Lk)), lit = lam * lam * (3. - 2. * lam);
  float facing = dot(nv, normalize(-mv.xyz));
  vA *= 1.35 * ((.14 + 1.6 * pow(lit, 1.25)) + .5 * rim) * (.35 + .65 * smoothstep(-.35, .15, facing));
  vCol = mix(vCol * .4, vCol * 1.15 + .06, lit);
  sz *= .75 + .45 * lit;
  // a glossy highlight where the curve of a muscle catches the light, and the baked shadow where it turns inward
  float spec = pow(max(dot(nv, normalize(Lk + normalize(-mv.xyz))), 0.), 16.);
  vA = vA * aAO + .6 * spec * show * aAO; vCol = mix(vCol * (.7 + .3 * aAO), vec3(1.), .55 * spec); sz *= 1. + .45 * spec;
  // depth: points in front of the body's centre glow brighter and larger, points behind it fade, so each muscle's
  // curve and the body's volume read in 3D
  float cz = -(modelViewMatrix * vec4(0., 0., 0., 1.)).z, dz = clamp((cz + mv.z) / .16, -1., 1.);
  vA *= .78 + .42 * dz; sz *= .92 + .14 * dz;
  // (a hot muscle's points are many and overlap: each is a little fainter so they add up to glowing ember, with the
  // muscle's light and shadow still showing, rather than burning out to a flat white blob)
  vA *= 1. - .32 * hot;
  vA *= 1. + .5 * max(bulge, 0.) - .15 * max(-bulge, 0.);
  // veins: faint, cooler threads on the skin
  if (aSkin > 2.5) { float face = smoothstep(-.05, .35, dot(nv, normalize(-mv.xyz)));
    vCol = mix(uCalm, uDormant, .3); vA = (.32 + .45 * lit) * face * (.85 + .15 * tw); sz = .72; }
  // tendons and landmarks: thin, steady, bright lines
  else if (aSkin > 1.5) { float face = smoothstep(-.05, .35, dot(nv, normalize(-mv.xyz)));   // hidden when it faces away
    vCol = mix(uCalm, vec3(1.), .55); vA = (.35 + .5 * lit + .3 * rim) * (.85 + .15 * tw) * face; sz = .75; }
  // the skin: a faint shell, bright only at its edges (the outline)
  else if (aSkin > .5) {
    float edge = smoothstep(.6, .97, 1. - abs(dot(nv, normalize(-mv.xyz))));
    vCol = mix(uCalm, vec3(1.), .3 + .3 * edge); vA = (.025 + 1.15 * edge) * (.85 + .15 * tw); sz = .8 + .9 * edge;
  }
  // props: their own colour (white, ember or calm), steady and solid
  if (aProp > .5) { vCol = propCol(aBreath); vA = show * (.85 + spark * .3) * tw * pv * aDens; sz = 1.5 + spark; }
  if (uGlow > .5) { sz *= 2.6; vA *= .016 * aDens * (.7 + .5 * hot); }
  if (aProp < .5) sz *= .88;   // a dense figure: finer, fainter points add up to a sharper image
  vA *= uFade;
  gl_PointSize = show * uPx * uSize * sz / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const FIG_FS = `
varying vec3 vCol; varying float vA;
void main() {
  float d = length(gl_PointCoord - .5);
  float a = (1. - smoothstep(0., .5, d)); a *= a;
  gl_FragColor = vec4(vCol * a * vA, 1.);
}`;

const BG_VS = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, .9999, 1.); }`;
const BG_FS = `
uniform vec3 uBg, uBg2, uAura, uRing; uniform vec2 uCenter, uHeartPx, uRes; uniform float uAuraAmt, uBeat, uBeatStr, uTime;
varying vec2 vUv;
float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  vec2 px = vUv * uRes;
  vec3 c = mix(uBg, uBg2, smoothstep(1.1, -.1, vUv.y));
  float neb = n(vUv * 3. + uTime * .01) * .6 + n(vUv * 7. - uTime * .015) * .4;
  c += uBg2 * neb * .22;
  float ad = distance(px, uCenter) / uRes.y;
  c += uAura * uAuraAmt * .55 * exp(-ad * ad * 12.);                                   // the glow around the figure
  float hd = distance(px, uHeartPx) / uRes.y;
  float rx = (hd - uBeat * .32) * 38.; float ring = exp(-rx * rx) * (1. - uBeat) * uBeatStr; // the heartbeat ripple
  c += uRing * ring * .35;
  c *= 1. - .45 * smoothstep(.35, 1.2, length(vUv - .5) * 1.6);               // vignette
  gl_FragColor = vec4(c, 1.);
}`;

// the floor: a faint pool of light where the figure stands, and soft contact shadows from its feet, hands, hips and
// chest. A shadow is darkest and tightest at the floor and spreads and fades as its caster rises (uSh: x, z, height, size)
const FLOOR_VS = `
varying vec2 vP;
void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const FLOOR_FS = `
uniform vec3 uCol; uniform float uAmt, uFade; uniform vec4 uSh[6];
varying vec2 vP;
void main() {
  float r2 = dot(vP, vP), pool = (exp(-r2 / .55) * .85 + exp(-r2 / 2.4) * .3) * (1. - smoothstep(2.6, 4., r2));
  float lit = 1.;
  for (int i = 0; i < 6; i++) {
    vec4 s = uSh[i]; float h = max(0., s.z), sz = s.w * (1. + h * 2.2), k = .92 * exp(-h * 2.6);
    vec2 d = vP - s.xy; lit *= 1. - k * exp(-dot(d, d) / (sz * sz));
  }
  gl_FragColor = vec4(uCol * pool * lit * uAmt * uFade, 1.);
}`;
const DUST_VS = `
uniform float uTime, uPx, uFade; attribute float aSeed, aKind; uniform float uStreak;
varying float vA; varying float vK;
void main() {
  vec3 p = position;
  if (aKind > .5) {   // the orbit ring: one bright ember per streak day, the rest faint
    float ang = atan(p.z, p.x) + uTime * (.05 + aSeed * .02);
    float r = length(p.xz);
    p = vec3(cos(ang) * r, p.y + sin(uTime * .6 + aSeed * 9.) * .01, sin(ang) * r);
    vA = aSeed < uStreak ? .95 : .12;
  } else {
    p += vec3(sin(uTime * .05 + aSeed * 20.), cos(uTime * .04 + aSeed * 13.), 0.) * .15;
    vA = (.25 + .5 * fract(aSeed * 13.7)) * (.6 + .4 * sin(uTime * (.5 + aSeed) + aSeed * 50.));
  }
  vK = aKind; vA *= uFade;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_PointSize = uPx * (aKind > .5 ? (aSeed < uStreak ? 14. : 6.) : 6. + 10. * fract(aSeed * 7.3)) / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
// the finish: a workout's energy spirals in from all around and pours into the heart
const CINE_VS = `
uniform float uP, uPx; uniform vec3 uHeart; attribute float aSeed, aAng, aRad;
varying float vA;
void main() {
  float p = clamp(uP * (1. + aSeed * .35) - aSeed * .35, 0., 1.);
  float e = p * p * (3. - 2. * p);
  float ang = aAng + e * (5. + aSeed * 4.);
  float r = aRad * (1. - e);
  vec3 q = uHeart + vec3(cos(ang) * r, sin(ang * .7 + aSeed * 6.) * r * .6, sin(ang) * r);
  vA = sin(3.1416 * p) * (.5 + .5 * aSeed) * step(.001, uP) * (1. - step(.999, uP));
  vec4 mv = modelViewMatrix * vec4(q, 1.);
  gl_PointSize = uPx * (14. + 22. * (1. - e)) / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const CINE_FS = `uniform vec3 uEmber, uHot; varying float vA;
void main() { float d = length(gl_PointCoord - .5); float a = (1. - smoothstep(0., .5, d)); gl_FragColor = vec4(mix(uEmber, uHot, a) * a * a * vA, 1.); }`;
const DUST_FS = `
uniform vec3 uStar, uEmber; varying float vA; varying float vK;
void main() { float d = length(gl_PointCoord - .5); float a = (1. - smoothstep(0., .5, d)); a *= a;
  gl_FragColor = vec4(mix(uStar, uEmber, vK) * a * vA, 1.); }`;

function buildDust(n, ring) {
  const pos = [], seed = [], kind = [];
  for (let i = 0; i < n; i++) {   // space dust in a shell around the figure
    const u = Math.random() * 2 - 1, th = Math.random() * 6.283, r = 2.5 + Math.random() * 7, s = Math.sqrt(1 - u * u);
    pos.push(Math.cos(th) * s * r, u * r * .7, Math.sin(th) * s * r); seed.push(Math.random()); kind.push(0);
  }
  for (let i = 0; i < ring; i++) {   // the streak ring at the waist; seed i/ring so day k lights up particle k
    const th = (i / ring) * 6.283, r = .78 + (Math.random() - .5) * .05;
    pos.push(Math.cos(th) * r, -.02 + (Math.random() - .5) * .03, Math.sin(th) * r); seed.push(i / ring); kind.push(1);
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  g.setAttribute("aSeed", new T.Float32BufferAttribute(seed, 1));
  g.setAttribute("aKind", new T.Float32BufferAttribute(kind, 1));
  return g;
}

// ---------- the scene ----------
let floor, floorMat;
let beginEl = null, beginAt = -9, beginTop = 0;
// what casts a shadow on the floor: [bone, point at rest, size]
const CASTERS = [["footA", [.13, .05, .05], .085], ["footB", [-.13, .05, .05], .085], ["handA", [.386, .84, .05], .055], ["handB", [-.386, .84, .05], .055], ["root", [0, .93, 0], .2], ["chest", [0, 1.32, 0], .19]];
let gearFig, gearGlow, gearRanges, restAnchors, cine, cineMat, cineT = -1, glow, glowMat, R, scene, cam, fig, figMat, bgMat, dust, dustMat, group, anchors, figCount;
let stage = null, lensEl = null, running = false, visible = false, raf = 0, last = 0, t0 = performance.now();
let state = null, sel = -1, selAmt = 0, lensOn = false, labels = [], onPick = () => {}, onBeat = () => {};
const view = { rot: .35, vrot: 0, tilt: .06, dist: 5, distTo: 5, idleAt: 0, hold: false };
const Q = { level: 0, px: Math.min(2, devicePixelRatio || 1), ema: 16, slowFor: 0, fastFor: 0, ups: 0 };   // quality: 0 best .. 3 lightest
const RING = 120;
// the dive: mode "core" (the figure) -> "in" (flying into a muscle) -> "dive" (the time tunnel) -> "out" (flying back)
let mode = "core", fly = null, tun = null, diveEl = null;
const dv = { camZ: 3, vz: 0, fade: 0, sel: -1, labels: [], labEl: null, onRing: () => {}, onTime: () => {}, onExit: () => {}, shownRing: -2, enterAt: 0 };

export async function init(canvas, opts = {}) {
  const f = await loadFigure(40000);
  onPick = opts.onPick || onPick; onBeat = opts.onBeat || onBeat;
  R = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: "high-performance" });
  R.setPixelRatio(Q.px);
  scene = new T.Scene();
  cam = new T.PerspectiveCamera(34, 1, .05, 60);
  group = new T.Group(); scene.add(group);
  restAnchors = f.anchors.map(a => a.map(v => Object.assign(new T.Vector3(v.x, v.y, v.z), { bone: v.bone }))); anchors = restAnchors.map(a => a.map(v => v.clone())); figCount = f.count;
  const arr = n => new Array(9).fill(n);
  // max blending (each pixel keeps its brightest particle) so dense, hot regions keep their colour instead of adding up to white
  figMat = new T.ShaderMaterial({ vertexShader: FIG_VS, fragmentShader: FIG_FS, transparent: true, depthWrite: false, blending: 5 /* Custom */, blendEquation: 104 /* Max */,
    uniforms: { uTime: { value: 0 }, uBeat: { value: 0 }, uBeatStr: { value: .3 }, uPx: { value: Q.px }, uSize: { value: 15 }, uSel: { value: -1 }, uSelAmt: { value: 0 },
      uBreathAmt: { value: 1 }, uGlow: { value: 0 }, uFade: { value: 1 }, uHeat: { value: arr(0) }, uAct: { value: arr(.3) }, uDev: { value: arr(.5) }, uFlash: { value: arr(0) }, uPropV: { value: new Float32Array(4 * Math.ceil(PROP_NAMES.length / 4)) }, uFlex: { value: new Float32Array(32) }, uBone: { value: BONES.map(() => new T.Matrix4()) }, uHeart: { value: HEART.clone().setY(HEART.y - CENTER_Y) },
      uCalm: { value: new T.Color() }, uEmber: { value: new T.Color() }, uHot: { value: new T.Color() }, uDormant: { value: new T.Color() } } });
  const figGeo = build(f.geo); fig = new T.Points(figGeo, figMat); fig.frustumCulled = false; fig.renderOrder = 2; group.add(fig);
  // the haze: same particles and uniforms, additive
  glowMat = figMat.clone(); glowMat.uniforms = figMat.uniforms; glowMat.blending = T.AdditiveBlending; glowMat.uniforms = Object.assign({}, figMat.uniforms, { uGlow: { value: 1 } });
  glow = new T.Points(figGeo, glowMat); glow.frustumCulled = false; glow.renderOrder = 1; group.add(glow);
  gearRanges = f.ranges; const gearGeo = build(f.gear); gearFig = new T.Points(gearGeo, figMat); gearGlow = new T.Points(gearGeo, glowMat);
  for (const o of [gearFig, gearGlow]) { o.frustumCulled = false; o.renderOrder = o === gearFig ? 2 : 1; o.visible = false; group.add(o); }
  dustMat = new T.ShaderMaterial({ vertexShader: DUST_VS, fragmentShader: DUST_FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPx: { value: Q.px }, uFade: { value: 1 }, uStreak: { value: 0 }, uStar: { value: new T.Color() }, uEmber: { value: new T.Color() } } });
  dust = new T.Points(buildDust(1600, RING), dustMat); dust.frustumCulled = false; group.add(dust);
  { const n = 1800, seed = [], ang = [], rad = [], pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { seed.push(Math.random()); ang.push(Math.random() * 6.2832); rad.push(2.2 + Math.random() * 3); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new T.Float32BufferAttribute(seed, 1)); g.setAttribute("aAng", new T.Float32BufferAttribute(ang, 1)); g.setAttribute("aRad", new T.Float32BufferAttribute(rad, 1));
    cineMat = new T.ShaderMaterial({ vertexShader: CINE_VS, fragmentShader: CINE_FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { uP: { value: 0 }, uPx: { value: Q.px }, uHeart: figMat.uniforms.uHeart, uEmber: figMat.uniforms.uEmber, uHot: figMat.uniforms.uHot } });
    cine = new T.Points(g, cineMat); cine.frustumCulled = false; cine.visible = false; group.add(cine); }
  bgMat = new T.ShaderMaterial({ vertexShader: BG_VS, fragmentShader: BG_FS, depthWrite: false, depthTest: false,
    uniforms: { uBg: { value: new T.Color() }, uBg2: { value: new T.Color() }, uAura: { value: new T.Color() }, uRing: { value: new T.Color() }, uCenter: { value: new T.Vector2() },
      uHeartPx: { value: new T.Vector2() }, uRes: { value: new T.Vector2(1, 1) }, uAuraAmt: { value: .5 }, uBeat: { value: 0 }, uBeatStr: { value: .3 }, uTime: { value: 0 } } });
  { const g = new T.PlaneGeometry(4, 4, 1, 1); g.rotateX(-Math.PI / 2);
    floorMat = new T.ShaderMaterial({ vertexShader: FLOOR_VS, fragmentShader: FLOOR_FS, transparent: true, depthWrite: false, depthTest: false, blending: T.AdditiveBlending,
      uniforms: { uCol: { value: new T.Color(.5, .55, .8) }, uAmt: { value: .16 }, uFade: figMat.uniforms.uFade, uSh: { value: new Float32Array(24).map((_, i) => i % 4 === 2 ? 9 : .01) } } });
    floor = new T.Mesh(g, floorMat); floor.position.y = -CENTER_Y; floor.frustumCulled = false; floor.renderOrder = 0; group.add(floor); }
  const bg = new T.Mesh(new T.PlaneGeometry(2, 2), bgMat); bg.frustumCulled = false; bg.renderOrder = -1; scene.add(bg);
  bindGestures();
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); else if (visible) start(); });
  addEventListener("resize", size);
  size();
}

// state from the app: { heat: {m: 0-1}, act: {m}, dev: {m}, heart: {bpm, strength}, pal, ready, streak, reduce }
export function update(s) {
  state = s; const u = figMat.uniforms;
  REG.forEach((m, i) => { u.uHeat.value[i] = s.heat[m]; u.uAct.value[i] = s.act[m]; u.uDev.value[i] = s.dev[m]; });
  u.uHeat.value[NEUTRAL] = 0; u.uAct.value[NEUTRAL] = .45; u.uDev.value[NEUTRAL] = .6;
  const P = s.pal, col = (c, a) => c.setRGB(a[0], a[1], a[2]);
  col(u.uCalm.value, P.calm); col(u.uEmber.value, P.ember); col(u.uHot.value, P.hot); col(u.uDormant.value, P.dormant);
  if (floorMat) col(floorMat.uniforms.uCol.value, P.calm);
  col(bgMat.uniforms.uBg.value, P.bg); col(bgMat.uniforms.uBg2.value, P.bg2); col(dustMat.uniforms.uStar.value, P.star); col(dustMat.uniforms.uEmber.value, P.ember);
  const fat = REG.reduce((t, m) => t + s.heat[m], 0) / REG.length;
  bgMat.uniforms.uAura.value.setRGB(...P.calm.map((x, i) => x + (P.ember[i] - x) * Math.min(1, fat * 2)));
  bgMat.uniforms.uAuraAmt.value = .18 + .32 * (s.ready / 100);
  bgMat.uniforms.uRing.value.setRGB(...P.ember);
  dustMat.uniforms.uStreak.value = Math.min(RING, s.streak) / RING;
}

export function setStage(el, lens) { stage = el; lensEl = lens; if (lensOn) drawLens(); }
export function setLens(on, items) { lensOn = on; labels = items || labels; if (lensEl) lensEl.innerHTML = ""; if (on) drawLens(); }
export function select(m) { sel = REG.indexOf(m); }
export function show() { visible = true; R.domElement.style.display = ""; size(); start(); }
export function hide() { visible = false; R.domElement.style.display = "none"; stop(); }
export function reset() { view.rot = .35; view.vrot = 0; view.tilt = .06; view.distTo = 5; sel = -1; }
export function viewRot() { return view.rot; }
export function setRot(r) { view.rot = r; view.vrot = 0; view.idleAt = performance.now(); }
export function quality(l) { if (l !== undefined) { Q.level = l; applyQ(); } return Q.level; }
export function drawnRegions() { const a = fig.geometry.getAttribute("aReg").array, n = fig.geometry.drawRange.count, c = Array(9).fill(0); for (let i = 0; i < Math.min(n, a.length); i++) c[a[i]]++; return c; }
export function diving() { return mode !== "core"; }

// while logging: turn the figure to show these muscles and frame them at height y (px from the top); null to let go
let focus = null, focusOff = 0;
export function setFocus(ms, y) {
  if (!ms || !ms.length) { if (focus) { view.distTo = 5; view.idleAt = performance.now(); } focus = null; return; }
  const back = ms[0] === "lats";   // lats are on the back: turn around
  focus = { regs: ms.map(m => REG.indexOf(m)).filter(i => i >= 0), y, rot: back ? Math.PI : 0 };
  view.vrot = 0; view.distTo = 3.7; start();
}
// a set fired: those muscles flare (power 0-1.5) and settle over a second or so
export function pulse(ms, power = 1) { for (const m of ms) { const i = REG.indexOf(m); if (i >= 0) figMat.uniforms.uFlash.value[i] = Math.min(1.6, figMat.uniforms.uFlash.value[i] + power); } start(); }
// where a muscle is on screen now (the side facing you), for the energy that flies to it
export function screenPos(m) {
  const i = REG.indexOf(m); if (i < 0 || !cam) return null; group.updateMatrixWorld();
  let best = null; for (const v of anchors[i]) { const p = project(v); if (!best || p.z < best.z) best = p; } return best;
}
// a workout is done: its energy spirals into the heart (about 2.6 s)
export function finish() { cineT = performance.now(); cine.visible = true; for (let i = 0; i < 8; i++) figMat.uniforms.uFlash.value[i] = Math.max(figMat.uniforms.uFlash.value[i], .6); start(); }

// fly into muscle m and through its time tunnel. rings: CoreModel.rings(...); opts: { labels: [text per ring], el (the
// overlay that takes the gestures), labelsEl, onRing(i), onTime(i), onExit() }
export function dive(m, rings, opts) {
  if (mode !== "core") return;
  const i = REG.indexOf(m); if (i < 0) return;
  Object.assign(dv, { labels: opts.labels || [], labEl: opts.labelsEl, onRing: opts.onRing || dv.onRing, onTime: opts.onTime || dv.onTime, onExit: opts.onExit || dv.onExit, sel: -1, vz: 0, shownRing: -2 });
  diveEl = opts.el;
  if (tun) { scene.remove(tun.group); tun.dispose(); }
  tun = buildTunnel(T, rings, state.pal, Q.px); tun.group.visible = false; scene.add(tun.group);
  group.updateMatrixWorld();
  let best = null; for (const v of anchors[i]) { const w = v.clone().applyMatrix4(group.matrixWorld); if (!best || w.z > best.z) best = w; }   // the side facing us
  const rect = stage ? stage.getBoundingClientRect() : { top: 0, height: innerHeight };
  fly = { start: performance.now(), dur: 950, from: new T.Vector3(0, 0, view.dist), to: best, off0: innerHeight / 2 - (rect.top + rect.height * .5) };
  mode = "in"; sel = i; start();
}
export function exitDive() {
  if (mode !== "dive" && mode !== "in") return;
  mode = "out"; fly = Object.assign(fly || {}, { start: performance.now(), dur: 1100 });
}
const NOW_DZ = .7, PARK = 1.05;   // a ring counts as "now" once it's at least NOW_DZ ahead; we park PARK in front of it
export function jump(dir) {   // to the next older (+1) or newer (-1) ring than the one you're at
  if (!tun || mode !== "dive") return;
  const cur = tun.rings.map(g => g.z).filter(z => dv.camZ - z > NOW_DZ).sort((a, b) => b - a)[0];
  const zs = tun.rings.map(g => g.z), base = cur === undefined ? dv.camZ - NOW_DZ : cur;
  const next = dir > 0 ? zs.filter(z => z < base - .01).sort((a, b) => b - a)[0] : zs.filter(z => z > base + .01).sort((a, b) => a - b)[0];
  if (next !== undefined) { dv.goto = Math.min(1.5, next + PARK); dv.vz = 0; }
}
export function selectRing(i) { dv.sel = i; }

// ---------- the Sky (phase 4): look up from the Core into a galaxy of every workout ----------
// opts: { el (overlay taking gestures), labelsEl, labels: { starIndex: text }, onStar(i), onExit() }
const sk = { obj: null, fade: 0, reveal: -1, yaw: .6, pitch: .95, dist: 7, distTo: 7, vyaw: 0, sel: -1, el: null, labEl: null, labels: {}, onStar: () => {}, onExit: () => {}, hold: false, t0: 0 };
export function openSky(stars, lines, opts) {
  if (mode !== "core") return;
  if (sk.obj) { scene.remove(sk.obj.group); sk.obj.dispose(); }
  sk.obj = buildSky(T, stars, lines, state.pal, Q.px); sk.obj.group.visible = false; scene.add(sk.obj.group);
  Object.assign(sk, { el: opts.el, labEl: opts.labelsEl, labels: opts.labels || {}, onStar: opts.onStar || sk.onStar, onExit: opts.onExit || sk.onExit, sel: -1, fade: 0, reveal: -1, yaw: .6, pitch: .95, dist: 16, distTo: 7, vyaw: 0 });
  fly = { start: performance.now(), dur: 1000 }; mode = "toSky"; start();
}
export function closeSky() { if (mode !== "sky") return; fly = { start: performance.now(), dur: 900 }; mode = "fromSky"; }
export function inSky() { return mode === "sky" || mode === "toSky"; }
export function skyZoom(level) { sk.distTo = level === "year" ? 30 : 7; if (level === "year") sk.pitch = 1.25; }
export function skySelect(i) { sk.sel = i; }

function start() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
function stop() { running = false; cancelAnimationFrame(raf); }
function size() {
  // the phone's width, not innerWidth: a moment of wide content (a slide-in) must not leave the canvas too wide for good
  if (!R) return; const w = Math.min(innerWidth, document.documentElement.clientWidth || innerWidth), h = innerHeight;
  R.setSize(w, h, false); R.domElement.style.width = w + "px"; R.domElement.style.height = h + "px";
  cam.aspect = w / h; cam.updateProjectionMatrix(); bgMat.uniforms.uRes.value.set(w, h);
}

// ---------- every frame ----------
const tmp = new T.Vector3();
function frame(now) {
  if (!running) return;
  raf = requestAnimationFrame(frame);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  governor(dt * 1000);
  if (mode === "toSky" || mode === "sky" || mode === "fromSky") return skyFrame(now, dt);
  if (mode !== "core") return diveFrame(now, dt);
  const rect = stage && stage.isConnected ? stage.getBoundingClientRect() : null;
  if (!focus && cineT < 0 && (!rect || rect.bottom < 0)) return;   // the Core is scrolled away: draw nothing (saves battery)
  { const f = figMat.uniforms.uFlash.value; for (let i = 0; i < 9; i++) f[i] *= Math.pow(.25, dt); }
  if (cineT >= 0) { const k = (now - cineT) / 2600; cineMat.uniforms.uP.value = Math.min(1, k); if (k >= 1) { cineT = -1; cine.visible = false; cineMat.uniforms.uP.value = 0; } }
  const t = (now - t0) / 1000, u = figMat.uniforms;
  // turning: inertia, then a slow drift after a few seconds alone
  if (focus) { let d = focus.rot - view.rot; d = Math.atan2(Math.sin(d), Math.cos(d)); view.rot += d * Math.min(1, dt * 4); }
  else if (!view.hold) { view.rot += view.vrot * dt; view.vrot *= Math.pow(.06, dt); if (now - view.idleAt > 4000 && !lensOn && sel < 0) view.rot += .07 * dt; }   // the idle drift stops while you read the lens or a muscle
  moveFrame(now, dt);
  view.dist += (view.distTo - view.dist) * Math.min(1, dt * 6);
  group.rotation.set(view.tilt, view.rot, 0);
  group.position.y = Math.sin(t * .5) * .025;   // it floats
  // the camera frames the figure in the middle of the Core area as it scrolls; while logging, it frames the focused muscles
  // (on the bare Train screen the stage is the whole screen with Begin over its foot: the figure stands a little higher,
  // so its feet and the floor under them stay in view above the button)
  const h = innerHeight; let cy = rect ? rect.top + rect.height * .5 : h / 2;
  if (document.documentElement.classList.contains("bare")) {
    // stand the feet just above the Begin button (measured, since screen heights differ), keeping the head on screen
    if (!beginEl || !beginEl.isConnected || t - beginAt > .5) { beginEl = document.querySelector(".core-begin"); beginAt = t; beginTop = beginEl && beginEl.offsetParent ? beginEl.getBoundingClientRect().top : 0; }
    const px = h / 2 / Math.tan(cam.fov * Math.PI / 360) / view.dist, feet = CENTER_Y * px, head = (1.82 - CENTER_Y) * px;
    if (beginTop > 0) cy = Math.max(head + 24, Math.min(h / 2, beginTop - 22 - feet));
  }
  cam.position.set(0, 0, view.dist); cam.lookAt(0, 0, 0);
  if (focus) {
    cam.clearViewOffset(); cam.updateProjectionMatrix(); group.rotation.set(view.tilt, view.rot, 0); group.updateMatrixWorld();
    let y0 = 0, n = 0; for (const i of focus.regs) for (const v of anchors[i]) { y0 += project(v).y; n++; }
    focusOff += ((n ? y0 / n - focus.y : 0) - focusOff) * Math.min(1, dt * 6);
    cam.setViewOffset(innerWidth, h, 0, focusOff, innerWidth, h);
  } else { focusOff = h / 2 - cy; cam.setViewOffset(innerWidth, h, 0, focusOff, innerWidth, h); }
  cam.updateProjectionMatrix();
  // heartbeat
  const hb = state ? state.heart : { bpm: 50, strength: .3 }, beatT = (t * hb.bpm / 60) % 1, prevBeat = u.uBeat.value;
  u.uBeat.value = beatT; u.uBeatStr.value = hb.strength * (state && state.reduce ? .3 : 1); bgMat.uniforms.uBeat.value = beatT; bgMat.uniforms.uBeatStr.value = u.uBeatStr.value;
  if (beatT < prevBeat) onBeat(hb, view.hold);
  u.uTime.value = t; dustMat.uniforms.uTime.value = t; bgMat.uniforms.uTime.value = t;
  selAmt += ((sel >= 0 ? 1 : 0) - selAmt) * Math.min(1, dt * 5); u.uSel.value = sel; u.uSelAmt.value = selAmt;
  // the aura and the heartbeat ripple sit on the figure and the heart on screen
  bgMat.uniforms.uCenter.value.set(innerWidth / 2, h - cy);
  group.updateMatrixWorld(); tmp.copy(u.uHeart.value).applyMatrix4(group.matrixWorld).project(cam);
  bgMat.uniforms.uHeartPx.value.set((tmp.x * .5 + .5) * innerWidth, (tmp.y * .5 + .5) * h);
  R.render(scene, cam);
  if (lensOn) drawLens();
}

// ---------- idle moves: left alone, the figure plays a sport or stretches (core/moves.js) ----------
const act = { m: null, t: 0, amt: 0, next: 0, order: [], atRest: false };
const HEART0 = HEART.clone().setY(HEART.y - CENTER_Y);
let movesOn = true;
export function setMoves(on) { movesOn = !!on; }
export function playMove(name, at = 0) { const m = MOVES.find(x => x.name === name); if (m) { act.m = m; act.t = at; act.amt = act.lin = 1; act.sp = null; act.hold = at > 0; act.free = false; } start(); }
export function movesPlayed() { return act.count || 0; }
export function moveNow() { return act.m ? { name: act.m.name, t: act.t, amt: act.amt } : null; }
// follow-through: mass lags. Each of these joints is a damped spring chasing where the move puts it, plus a share of its
// parents' turn (its inertia: k), so a hand trails the forearm's swing and flicks past when it stops, the head settles
// after the body turns, the chest lags the hips, the arms swing a beat behind the shoulders. [joint, parents, k, w, zeta]
const FOLLOW = [
  ["handA", ["foreA", "armA"], .5, 19, .42], ["handB", ["foreB", "armB"], .5, 19, .42],
  ["foreA", ["armA"], .16, 17, .55], ["foreB", ["armB"], .16, 17, .55],
  ["armA", ["chest", "torso"], .14, 15, .6], ["armB", ["chest", "torso"], .14, 15, .6],
  ["chest", ["torso", "root"], .22, 14, .62], ["head", ["neck", "chest", "torso"], .3, 12, .55],
];
function follow(pose, dt) {
  if (act.m && act.m.stiff) { act.sp = null; return; }   // two-handed lifts keep both hands on the bar
  const S = act.sp || (act.sp = {}), TAU = 6.283185307179586;
  const h = Math.min(dt, 1 / 120), n = Math.max(1, Math.ceil(dt / h - 1e-6)), hh = dt / n;
  let moving = 0;
  for (const [c, ps, k, w, z] of FOLLOW) {
    const tgt = pose[c] || [0, 0, 0], goal = [0, 1, 2].map(i => tgt[i] + k * ps.reduce((a, q) => a + (pose[q] ? pose[q][i] : 0), 0));
    const st = S[c] || (S[c] = { x: goal.slice(), v: [0, 0, 0] });
    for (let i = 0; i < 3; i++) {
      const d = goal[i] - st.x[i]; if (Math.abs(d) > Math.PI) st.x[i] += TAU * Math.round(d / TAU);   // a wrapped angle, not a real jump
      for (let s = 0; s < n; s++) { st.v[i] += hh * (w * w * (goal[i] - st.x[i]) - 2 * z * w * st.v[i]); st.x[i] += hh * st.v[i]; }
      moving = Math.max(moving, Math.abs(goal[i] - st.x[i]) + Math.abs(st.v[i]) * .05);
    }
    const off = st.x.map((x, i) => Math.max(-.6, Math.min(.6, x - goal[i])));
    pose[c] = tgt.map((v, i) => v + off[i]);
  }
  act.settling = moving > 1e-4;
}
function moveFrame(now, dt) {
  // a drag or a pinch doesn't stop a move: you can turn the figure and look at it while it plays
  const busy = !movesOn || !!focus || lensOn || sel >= 0 || cineT >= 0;
  if (act.m && (view.hold || P.size > 0)) act.free = true;   // once you turn it, it stays where you put it until the move ends
  if (busy) act.next = Math.max(act.next, now + 2500);
  if (!act.m && !busy && now > act.next && now - view.idleAt > 2500) {
    if (!act.order.length) act.order = MOVES.map((_, i) => i).sort(() => Math.random() - .5);
    act.m = MOVES[act.order.pop()]; act.t = 0; act.hold = false; act.free = false; act.count = (act.count || 0) + 1;
  }
  // between moves the figure breathes and shifts its weight a little, so it never freezes into a statue
  const idle = movesOn && !busy;
  if (!act.m && act.atRest && !idle) return;
  // how much of the move shows: a smootherstep ramp (in over .6 s, out over .35 s when something needs the figure),
  // so it eases on and off with no jolt in speed at either end
  act.lin = Math.max(0, Math.min(1, (act.lin ?? 0) + (act.m && !busy ? dt / .6 : -dt / .35)));
  act.amt = act.lin * act.lin * act.lin * (act.lin * (6 * act.lin - 15) + 10);
  if (act.m) {
    if (!act.hold) act.t += dt;
    if (act.t >= duration(act.m) || (busy && act.lin <= 0)) { act.m = null; act.amt = act.lin = 0; act.next = now + 2500; }   // a 2.5 s rest, then the next move
  }
  const pose = act.m ? poseAt(act.m, act.t, act.amt) : {};
  { // breathing (the chest rises and the head settles every 4.6 s) and a slow sway of the hips, fading out while a move plays
    const k = (idle ? 1 : 0) * (1 - act.amt), s = now / 1000, br = Math.sin(s * 1.366), sw = Math.sin(s * .71);
    act.idleK = (act.idleK ?? 0) + (k - (act.idleK ?? 0)) * Math.min(1, dt * 1.5);
    const q = act.idleK, add = (n, v) => { const r = pose[n] || [0, 0, 0]; pose[n] = [r[0] + v[0] * q, r[1] + v[1] * q, r[2] + v[2] * q]; };
    if (q > 1e-4) {
      add("torso", [-.018 * br, .012 * sw, .008 * sw]); add("head", [.014 * br, -.02 * sw, -.006 * sw]);
      add("root", [0, -.01 * sw, -.012 * sw]); add("at", [.006 * sw, .002 * br, 0]);
      add("armA", [.02 * br, 0, .015 * br]); add("armB", [.02 * br, 0, -.015 * br]);
    }
    // glances: every few seconds the head turns to look somewhere else and holds there, as a person standing does, mostly
    // to the sides, a little up or down, now and then back to the front; the turn leads and the chest follows a little later
    const g = act.gaze || (act.gaze = { at: 0, tgt: [0, 0], cur: [0, 0], vel: [0, 0], ch: [0, 0] });
    if (s > g.at) {
      const front = Math.random() < .35;
      g.tgt = front ? [0, 0] : [(Math.random() - .45) * .22, (Math.random() < .5 ? -1 : 1) * (.15 + Math.random() * .35)];
      g.at = s + 2.2 + Math.random() * 3.2;
    }
    // (a critically damped spring: a quick turn that settles without a snap or a wobble)
    const w = 9, h = Math.min(dt, .05);
    for (let i = 0; i < 2; i++) { const a = w * w * (g.tgt[i] - g.cur[i]) - 2 * w * g.vel[i]; g.vel[i] += a * h; g.cur[i] += g.vel[i] * h;
      g.ch[i] += (g.cur[i] - g.ch[i]) * Math.min(1, h * 1.8); }
    if (q > 1e-4) { add("head", [g.cur[0], g.cur[1] * .85, -g.cur[1] * .06]); add("torso", [0, g.ch[1] * .18, 0]); }
  }
  // the hands never hang dead straight: the fingers and thumb keep a relaxed curl, and a move's grip closes them from there
  for (const k in RELAX) for (const sd of ["A", "B"]) { const r = sd === "A" ? RELAX[k] : [RELAX[k][0], -RELAX[k][1], -RELAX[k][2]], q = pose[k + sd] || [0, 0, 0]; pose[k + sd] = [r[0] + q[0], r[1] + q[1], r[2] + q[2]]; }
  follow(pose, dt);
  const M = matrices(pose, CENTER_Y), u = figMat.uniforms;
  // the camera follows: a move that travels (a lunge, a slide, a run-up) stays in frame, the whole scene easing back
  // toward the hips (most of the way, a beat behind, so the travel still shows)
  { const at = pose.at || [0, 0, 0], k = Math.min(1, dt * 2.5);
    act.cx = (act.cx || 0) + (at[0] * .7 - (act.cx || 0)) * k; act.cz = (act.cz || 0) + (at[2] * .7 - (act.cz || 0)) * k;
    if (act.cx || act.cz) M.forEach(m => { m[12] -= act.cx; m[14] -= act.cz; }); }
  M.forEach((m, i) => u.uBone.value[i].fromArray(m));
  // the floor stays put under the camera's follow, and each caster's shadow lands straight below it
  if (floor) { floor.position.x = -(act.cx || 0); floor.position.z = -(act.cz || 0);
    const sh = floorMat.uniforms.uSh.value;
    CASTERS.forEach(([b, pt, sz], i) => { const w = boneApply(M[BONE[b]], [pt[0], pt[1] - CENTER_Y, pt[2]]); sh.set([w[0] - floor.position.x, w[2] - floor.position.z, w[1] + CENTER_Y - .03, sz], i * 4); }); }
  { // each action's state right now (-1 stretched .. 0 rest .. 1 shortened), from the joints' angles
    const F = u.uFlex.value, cl = (x, lo = -1) => Math.max(lo, Math.min(1, x)), g = (n, side) => { const r = pose[n] || [0, 0, 0]; return side ? r : [r[0], -r[1], -r[2]]; };
    const T0 = pose.torso || [0, 0, 0], set = (name, A, Bv) => { const i = ACTS.indexOf(name); F[1 + 2 * i] = A; F[2 + 2 * i] = Bv; };
    const side = sd => {
      const a = g(sd ? "armA" : "armB", sd), f = g(sd ? "foreA" : "foreB", sd), th = g(sd ? "thighA" : "thighB", sd), sh = g(sd ? "shinA" : "shinB", sd);
      const flex = cl(Math.hypot(...f) / 2.2, 0), knee = cl(Math.hypot(...sh) / 2.0, 0), hip = -th[0];
      const elev = cl(Math.hypot(Math.max(0, -a[0]), Math.max(0, a[2])) / 2.8, 0), back = cl(a[0] / .9, 0);
      return {
        elbowFlex: flex, elbowExt: -.8 * flex, kneeFlex: cl(.8 * knee - .6 * cl(hip / 1.5, 0)), kneeExt: -.6 * knee, calf: .45 * knee,
        glute: cl(-hip / .8), shFlex: cl(-a[0] / 1.8), shAbd: cl(a[2] / 1.5, -.5), shExt: cl(a[0] / 1 - .6 * elev),
        pec: cl(.3 * cl(-a[0] / 1.6, 0) - back - .6 * cl((a[2] - 1.2) / 1.5, 0)), lat: cl(.8 * back - elev), trap: cl(.8 * elev, 0),
        obl: cl((sd ? 1 : -1) * T0[1] / .8 + .3 * T0[0]),
      };
    };
    const A = side(true), Bs = side(false);
    for (const n of ACTS) set(n, A[n], Bs[n]);
    F[27] = cl(T0[0] / .9); F[28] = -F[27];
  }
  { const pv = act.m ? visAt(act.m, act.t) : null; let a = Infinity, b = -1;
    for (let i = 0; i < PROP_NAMES.length; i++) { const v = pv ? pv[i] * act.amt : 0; u.uPropV.value[i] = v; const r = gearRanges[i]; if (v > 0 && r) { a = Math.min(a, r[0]); b = Math.max(b, r[0] + r[1]); } }
    // draw only the span of gear in play (none at all between moves)
    gearFig.visible = b > a; gearGlow.visible = b > a && glow.visible; if (b > a) gearFig.geometry.setDrawRange(a, b - a); }
  // some moves need room (a swimmer lies flat, a javelin flies): the camera eases back for them
  if (act.m && act.m.dist && !view.hold && P.size < 2 && !act.free) { view.distTo = 5 + (act.m.dist - 5) * act.amt; act.zoomed = true; } else if (act.zoomed && !act.m) { view.distTo = 5; act.zoomed = false; }
  // the muscles' anchor points ride along, so tags, taps and the energy that flies to a muscle land where it is now
  restAnchors.forEach((a, i) => a.forEach((v, k) => anchors[i][k].set(...boneApply(M[v.bone], [v.x, v.y, v.z]))));
  u.uHeart.value.set(...boneApply(M[BONE.chest], [HEART0.x, HEART0.y, HEART0.z]));
  // turn toward the angle the move reads best from
  if (act.m && !view.hold && !act.free) { let d = act.m.face - view.rot; d = Math.atan2(Math.sin(d), Math.cos(d)); view.rot += d * Math.min(1, dt * .9) * act.amt; }
  act.atRest = !act.m && (act.idleK ?? 0) < 1e-4 && !act.settling;
}

// ---------- the dive, frame by frame ----------
const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const look = new T.Vector3();
function figFade(f) { figMat.uniforms.uFade.value = f; dustMat.uniforms.uFade.value = f; }
function flyCam(k) {   // k 0..1 along the path from the normal view into the muscle
  const e = ease(Math.min(1, k)), near = fly.to.clone().add(fly.from.clone().sub(fly.to).normalize().multiplyScalar(.12));
  cam.position.lerpVectors(fly.from, near, e); look.set(0, 0, 0).lerp(fly.to, e); cam.lookAt(look);
  const off = fly.off0 * (1 - e); cam.setViewOffset(innerWidth, innerHeight, 0, off, innerWidth, innerHeight); cam.updateProjectionMatrix();
}
function diveFrame(now, dt) {
  const t = (now - t0) / 1000;
  figMat.uniforms.uTime.value = t; dustMat.uniforms.uTime.value = t; bgMat.uniforms.uTime.value = t;
  bgMat.uniforms.uBeatStr.value = 0;
  if (mode === "in") {
    const k = (now - fly.start) / fly.dur;
    group.visible = true; flyCam(k); figFade(1 - Math.max(0, Math.min(1, (k - .45) / .5))); bgMat.uniforms.uAuraAmt.value *= .96;
    if (k >= 1) { mode = "dive"; dv.camZ = 3.4; dv.goto = 1.25; dv.enterAt = now; group.visible = false; tun.group.visible = true; }
  } else if (mode === "dive") {
    // travel: inertia from drags, or glide to a ring (Older / Newer)
    if (dv.goto !== undefined) { dv.camZ += (dv.goto - dv.camZ) * Math.min(1, dt * (now - dv.enterAt < 900 ? 3 : 5)); if (Math.abs(dv.goto - dv.camZ) < .005) dv.goto = undefined; }
    else if (!dv.hold) { dv.camZ += dv.vz * dt; dv.vz *= Math.pow(.08, dt); }
    dv.camZ = Math.max(tun.minZ + .6, Math.min(1.5, dv.camZ));
    dv.fade = Math.min(1, dv.fade + dt * 2);
    cam.clearViewOffset(); cam.position.set(Math.sin(t * .3) * .03, Math.cos(t * .23) * .03, dv.camZ); cam.lookAt(0, 0, dv.camZ - 1); cam.updateProjectionMatrix();
    tun.update(t, dv.camZ, dv.fade, dv.sel);
    drawRingLabels();
  } else if (mode === "out") {
    const k = (now - fly.start) / fly.dur;
    if (k < .32) { dv.fade = Math.max(0, 1 - k / .32); dv.camZ += dt * 4; cam.position.z = dv.camZ; tun.update(t, dv.camZ, dv.fade, dv.sel); }
    else { tun.group.visible = false; group.visible = true; const b = (k - .32) / .68; flyCam(1 - b); figFade(Math.min(1, b * 1.6)); }
    if (dv.labEl) dv.labEl.innerHTML = "";
    if (k >= 1) { mode = "core"; figFade(1); sel = -1; view.idleAt = now; if (tun) { scene.remove(tun.group); tun.dispose(); tun = null; } update(state); dv.onExit(); }
  }
  R.render(scene, cam);
}
function skyCam() {
  const cp = Math.cos(sk.pitch);
  cam.clearViewOffset(); cam.position.set(Math.sin(sk.yaw) * cp * sk.dist, Math.sin(sk.pitch) * sk.dist, Math.cos(sk.yaw) * cp * sk.dist);
  cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
}
function skyFrame(now, dt) {
  const t = (now - t0) / 1000, k = fly ? (now - fly.start) / fly.dur : 1;
  figMat.uniforms.uTime.value = t; dustMat.uniforms.uTime.value = t; bgMat.uniforms.uTime.value = t; bgMat.uniforms.uBeatStr.value = 0;
  if (mode === "toSky" && k < .45) {   // looking up: the figure sinks out of view and fades
    const e = ease(k / .45); group.visible = true; group.position.y = -e * 2.4; figFade(1 - e); bgMat.uniforms.uAuraAmt.value *= .95;
    R.render(scene, cam); return;
  }
  if (mode === "toSky") { group.visible = false; sk.obj.group.visible = true; sk.fade = Math.min(1, (k - .45) / .55); if (k >= 1) { mode = "sky"; sk.t0 = now; } }
  if (mode === "fromSky") {
    if (k < .5) { sk.fade = 1 - k / .5; sk.distTo = 18; }
    else { sk.obj.group.visible = false; group.visible = true; const e = ease((k - .5) / .5); group.position.y = -(1 - e) * 2.4; figFade(e);
      if (sk.labEl) sk.labEl.innerHTML = "";
      if (k >= 1) { mode = "core"; group.position.y = 0; figFade(1); view.idleAt = now; scene.remove(sk.obj.group); sk.obj.dispose(); sk.obj = null; update(state); sk.onExit(); }
      cam.position.set(0, 0, view.dist); cam.lookAt(0, 0, 0); cam.setViewOffset(innerWidth, innerHeight, 0, focusOff, innerWidth, innerHeight); cam.updateProjectionMatrix();
      R.render(scene, cam); return; }
  }
  // the constellations draw themselves outward from the newest week, about 22 weeks a second
  if (mode === "sky") sk.reveal = Math.min(sk.obj.maxWeek + 1, -1 + (now - sk.t0) / 1000 * 22);
  if (!sk.hold) { sk.yaw += sk.vyaw * dt; sk.vyaw *= Math.pow(.08, dt); sk.yaw += .02 * dt; }
  sk.dist += (sk.distTo - sk.dist) * Math.min(1, dt * 4);
  skyCam(); sk.obj.update(t, sk.fade, sk.reveal, sk.sel); sk.obj.setPx(Q.px);
  R.render(scene, cam);
  if (mode === "sky") drawSkyLabels();
}
function drawSkyLabels() {
  if (!sk.labEl) return;
  const keys = Object.keys(sk.labels);
  if (sk.labEl.childElementCount !== keys.length) sk.labEl.innerHTML = keys.map(i => `<button class="sky-tag" data-sky-star="${i}">${sk.labels[i]}</button>`).join("");
  const tags = sk.labEl.children, placed = [];
  keys.forEach((i, n) => {
    const s = sk.obj.stars[i], el = tags[n]; tmp.set(s.x, s.y, s.z).project(cam);
    const x = (tmp.x * .5 + .5) * innerWidth, y = (-tmp.y * .5 + .5) * innerHeight, on = tmp.z < 1 && s.week <= sk.reveal && x > 20 && x < innerWidth - 20 && y > 110 && y < innerHeight - 130;
    const clash = placed.some(p => Math.abs(p.x - x) < 90 && Math.abs(p.y - y) < 26);   // no two tags on top of each other
    const show = on && !clash; if (show) placed.push({ x, y });
    el.style.visibility = show ? "visible" : "hidden"; el.style.transform = `translate(${x.toFixed(1)}px, ${(y - 14).toFixed(1)}px) translate(-50%, -100%)`;
  });
}
function pickStar(x, y) {
  let best = null;
  sk.obj.stars.forEach((s, i) => { if (s.week > sk.reveal) return; tmp.set(s.x, s.y, s.z).project(cam); if (tmp.z > 1) return;
    const d = Math.hypot((tmp.x * .5 + .5) * innerWidth - x, (-tmp.y * .5 + .5) * innerHeight - y); if (d < 28 && (!best || d < best.d)) best = { i, d }; });
  sk.sel = best ? best.i : -1; sk.onStar(sk.sel);
}

// labels on the next few rings ahead, and which ring is "now" (the first one in front of you)
function ringScreen(g) {
  tmp.set(0, 0, g.z).project(cam); const cx = (tmp.x * .5 + .5) * innerWidth, cy = (-tmp.y * .5 + .5) * innerHeight;
  tmp.set(0, g.r, g.z).project(cam); const ty = (-tmp.y * .5 + .5) * innerHeight, rad = Math.abs(cy - ty);
  // where its tag goes: the ring's lower right, kept between the date banner and the buttons
  const tx = Math.max(80, Math.min(innerWidth - 80, cx + rad * .82)), tyy = Math.max(200, Math.min(innerHeight - 190, cy + rad * .57));
  return { cx, cy, rad, top: ty, tx, ty: tyy };
}
function drawRingLabels() {
  const ahead = tun.rings.map((g, i) => ({ g, i, dz: dv.camZ - g.z })).filter(x => x.dz > NOW_DZ && x.dz < 9).sort((a, b) => a.dz - b.dz);
  const first = ahead[0] ? ahead[0].i : -1;
  if (first !== dv.shownRing) { dv.shownRing = first; dv.onTime(first); }
  if (!dv.labEl) return;
  const show = ahead.slice(0, 4);
  while (dv.labEl.childElementCount < 4) { const b = document.createElement("button"); b.className = "ring-tag"; dv.labEl.appendChild(b); }
  // tag positions, then spaced (top to bottom) so no two overlap
  const sps = show.map(x => ringScreen(x.g)), order = sps.map((p, k) => k).sort((a, b) => sps[a].ty - sps[b].ty);
  let lastY = -1e9; for (const k of order) { sps[k].ty = Math.max(sps[k].ty, lastY + 38); lastY = sps[k].ty; }
  [...dv.labEl.children].forEach((el, k) => {
    const x = show[k]; if (!x) { el.style.opacity = 0; el.style.visibility = "hidden"; el.tabIndex = -1; return; }
    const sp = sps[k], o = Math.max(0, Math.min(1, (x.dz - .7) * 2)) * (1 - Math.max(0, (x.dz - 6) / 3));
    if (el.dataset.ring !== String(x.i)) { el.dataset.ring = x.i; el.textContent = dv.labels[x.i] || ""; el.setAttribute("data-dive-ring", x.i); }
    el.style.opacity = o.toFixed(2); el.style.visibility = o > .05 ? "visible" : "hidden"; el.tabIndex = o > .05 ? 0 : -1;
    el.style.transform = `translate(${sp.tx.toFixed(1)}px, ${sp.ty.toFixed(1)}px) translate(-50%, -50%) scale(${(.75 + .25 * o).toFixed(2)})`;
    el.classList.toggle("sel", x.i === dv.sel);
  });
}
function pickRing(x, y) {
  let best = null;
  tun.rings.forEach((g, i) => { const dz = dv.camZ - g.z; if (dz < .7 || dz > 9) return;
    const sp = ringScreen(g), d = Math.abs(Math.hypot(x - sp.cx, y - sp.cy) - sp.rad);
    if (d < 34 && (!best || dz < best.dz)) best = { i, dz }; });
  dv.sel = best ? best.i : -1; dv.onRing(dv.sel);
}

// ---------- quality: if frames run slow for a while, draw fewer pixels, then fewer particles ----------
function governor(ms) {
  Q.ema += (ms - Q.ema) * .05;
  // (Low Power Mode caps iPhones at 30 fps, about 33 ms: that alone is not slow, so only drop below about 26 fps)
  if (Q.ema > 38 && Q.level < 3) { Q.slowFor += ms; Q.fastFor = 0; if (Q.slowFor > 1500) { Q.level++; Q.slowFor = 0; applyQ(); } } else Q.slowFor = 0;
  // and back up once it's been smooth for a while (a slow moment at launch shouldn't leave it blurry for good); at most twice
  if (Q.ema < 14 && Q.level > 0 && Q.ups < 2) { Q.fastFor = (Q.fastFor || 0) + ms; if (Q.fastFor > 8000) { Q.level--; Q.ups++; Q.fastFor = 0; Q.ema = 16; applyQ(); } } else Q.fastFor = 0;
}
function applyQ() {
  Q.px = [Math.min(2, devicePixelRatio || 1), 1.5, 1.2, 1][Q.level];
  if (sk.obj) sk.obj.setPx(Q.px);
  R.setPixelRatio(Q.px); size(); figMat.uniforms.uPx.value = Q.px; dustMat.uniforms.uPx.value = Q.px; cineMat.uniforms.uPx.value = Q.px;
  fig.geometry.setDrawRange(0, Math.round(figCount * [1, 1, .75, .55][Q.level]));
  glow.visible = Q.level < 3;   // the lightest setting drops the haze
  if (floor) floor.visible = Q.level < 3;   // and the floor
}

// ---------- the data lens: exact numbers pinned to each muscle ----------
function project(v) { tmp.copy(v).applyMatrix4(group.matrixWorld).project(cam); return { x: (tmp.x * .5 + .5) * innerWidth, y: (-tmp.y * .5 + .5) * innerHeight, z: tmp.z }; }
function drawLens() {
  if (!lensEl || !stage) return;
  const sr = stage.getBoundingClientRect();
  if (!lensEl.childElementCount) lensEl.innerHTML = labels.map(l => `<button class="lens-tag" data-core-pick="${l.m}" aria-label="${l.aria}"><b>${l.name}</b><span>${l.text}</span></button>`).join("");
  const tags = lensEl.children, H = 40, top = 96, bottom = sr.height - 8;
  // each tag goes beside its muscle (the side nearer the camera), out to that side of the screen; then tags on the same
  // side are spaced so none overlap
  const pos = labels.map((l, i) => {
    const a = anchors[REG.indexOf(l.m)]; let best = null;
    for (const v of a) { const p = project(v); if (!best || p.z < best.z) best = p; }
    return { i, right: best.x > innerWidth / 2, x: best.x, y: best.y - sr.top };
  });
  // keep the two columns even: a side with too many sends the tags nearest the middle across
  for (;;) {
    const r = pos.filter(p => p.right), l = pos.filter(p => !p.right), big = r.length > l.length + 1 ? r : l.length > r.length + 1 ? l : null;
    if (!big) break;
    big.sort((a, b) => Math.abs(a.x - innerWidth / 2) - Math.abs(b.x - innerWidth / 2))[0].right = big !== r;
  }
  for (const side of [false, true]) {
    const g = pos.filter(p => p.right === side).sort((a, b) => a.y - b.y);
    let y = top; for (const p of g) { const h = Math.max(H, (tags[p.i] && tags[p.i].offsetHeight || 0) + 4); p.y = Math.max(p.y, y + h / 2 - H / 2); y = p.y + h; }
    let over = g.length ? g[g.length - 1].y - (bottom - H / 2) : 0;   // pushed past the bottom: shift the column up
    if (over > 0) for (const p of g) p.y = Math.max(top, p.y - over);
  }
  for (const p of pos) {
    const el = tags[p.i]; if (!el) continue;
    const x = p.right ? Math.min(innerWidth - 8, Math.max(p.x + 22, innerWidth * .62)) : Math.max(8, Math.min(p.x - 22, innerWidth * .38));
    el.style.transform = `translate(${x}px, ${p.y}px) translate(${p.right ? "0" : "-100%"}, -50%)`;
  }
}

// ---------- gestures: drag to turn (with inertia), pinch to zoom, tap a muscle, double-tap to reset ----------
const SK = new Map(); let skPinch = 0, skDist0 = 0, skDown = 0, skMoved = 0, skLastX = 0, skLastT = 0;
const DV = new Map(); let dvPinch = 0, dvDown = 0, dvMoved = 0, dvTap = 0, dvLastY = 0, dvLastT = 0;
const P = new Map(); let pinch0 = 0, dist0 = 0, downAt = 0, moved = 0, lastTap = 0, lastX = 0, lastT = 0;
function bindGestures() {
  const inStage = e => stage && stage.contains(e.target) && !e.target.closest("button, a, input");
  const inDive = e => mode === "dive" && diveEl && diveEl.contains(e.target) && !e.target.closest("button, a, input, .dv-card");
  const inSkyEl = e => mode === "sky" && sk.el && sk.el.contains(e.target) && !e.target.closest("button, a, input, .dv-card");
  addEventListener("pointerdown", e => {
    if (inSkyEl(e)) { SK.set(e.pointerId, { x: e.clientX, y: e.clientY }); sk.hold = true; sk.vyaw = 0; skDown = performance.now(); skMoved = 0; skLastX = e.clientX; skLastT = skDown;
      if (SK.size === 2) { const [a, b] = [...SK.values()]; skPinch = Math.hypot(a.x - b.x, a.y - b.y); skDist0 = sk.distTo; } return; }
    if (inDive(e)) { DV.set(e.pointerId, { x: e.clientX, y: e.clientY }); dv.hold = true; dv.vz = 0; dv.goto = undefined; dvDown = performance.now(); dvMoved = 0; dvLastY = e.clientY; dvLastT = dvDown;
      if (DV.size === 2) { const [a, b] = [...DV.values()]; dvPinch = Math.hypot(a.x - b.x, a.y - b.y); } return; }
    if (!visible || !inStage(e)) return;
    P.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (P.size === 1) { downAt = performance.now(); moved = 0; lastX = e.clientX; lastT = downAt; view.hold = true; view.vrot = 0; }
    if (P.size === 2) { const [a, b] = [...P.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); dist0 = view.distTo; }
  });
  addEventListener("pointermove", e => {
    const sq = SK.get(e.pointerId);
    if (sq) {
      const dx = e.clientX - sq.x, dy = e.clientY - sq.y; skMoved += Math.abs(dx) + Math.abs(dy); sq.x = e.clientX; sq.y = e.clientY;
      if (SK.size === 2) { const [a, b] = [...SK.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (skPinch) sk.distTo = Math.max(3, Math.min(38, skDist0 * skPinch / d)); return; }
      sk.yaw -= dx * .006; sk.pitch = Math.max(.3, Math.min(1.45, sk.pitch + dy * .004));
      const now = performance.now(); if (now > skLastT) { sk.vyaw = -(e.clientX - skLastX) * .006 / ((now - skLastT) / 1000); skLastX = e.clientX; skLastT = now; }
      return;
    }
    const q = DV.get(e.pointerId);
    if (q) {
      const dy = e.clientY - q.y; dvMoved += Math.abs(dy) + Math.abs(e.clientX - q.x); q.x = e.clientX; q.y = e.clientY;
      if (DV.size === 2) { const [a, b] = [...DV.values()]; if (dvPinch && Math.hypot(a.x - b.x, a.y - b.y) < dvPinch * .7) { DV.clear(); dv.hold = false; exitDive(); } return; }
      dv.camZ += dy * .012;   // drag up: back in time
      const now = performance.now(); if (now > dvLastT) { dv.vz = (e.clientY - dvLastY) * .012 / ((now - dvLastT) / 1000); dvLastY = e.clientY; dvLastT = now; }
      return;
    }
    const p = P.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x; moved += Math.abs(dx) + Math.abs(e.clientY - p.y); p.x = e.clientX; p.y = e.clientY;
    if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch0) view.distTo = Math.max(2.1, Math.min(6.5, dist0 * pinch0 / d)); return; }
    view.rot += dx * .011;
    const now = performance.now(); if (now > lastT) { view.vrot = (e.clientX - lastX) * .011 / ((now - lastT) / 1000); lastX = e.clientX; lastT = now; }
    view.idleAt = now;
  });
  const up = e => {
    if (SK.has(e.pointerId)) {
      SK.delete(e.pointerId); if (SK.size) return; sk.hold = false; if (performance.now() - skLastT > 80) sk.vyaw = 0;
      if (skMoved < 10 && performance.now() - skDown < 350 && e.type === "pointerup") pickStar(e.clientX, e.clientY);
      return;
    }
    if (DV.has(e.pointerId)) {
      DV.delete(e.pointerId); if (DV.size) return; dv.hold = false;
      if (performance.now() - dvLastT > 80) dv.vz = 0;
      if (dvMoved < 10 && performance.now() - dvDown < 350 && e.type === "pointerup") {
        const now = performance.now(); if (now - dvTap < 320) { dvTap = 0; exitDive(); return; }
        dvTap = now; pickRing(e.clientX, e.clientY);
      }
      return;
    }
    if (!P.has(e.pointerId)) return; P.delete(e.pointerId);
    if (P.size) return;
    view.hold = false; view.idleAt = performance.now();
    if (performance.now() - lastT > 80) view.vrot = 0;   // let go after stopping: no spin
    if (moved < 10 && performance.now() - downAt < 350 && e.type === "pointerup") {
      const now = performance.now();
      if (now - lastTap < 320) { reset(); onPick(null); lastTap = 0; return; }
      lastTap = now; tap(e.clientX, e.clientY);
    }
  };
  addEventListener("pointerup", up); addEventListener("pointercancel", up);
  addEventListener("wheel", e => { if (mode === "dive") { dv.goto = undefined; dv.camZ -= e.deltaY * -.004; } if (mode === "sky") sk.distTo = Math.max(3, Math.min(38, sk.distTo * (1 + e.deltaY * .001))); }, { passive: true });
}
function tap(x, y) {
  let best = null;
  anchors.forEach((a, i) => a.forEach(v => { const p = project(v), d = Math.hypot(p.x - x, p.y - y) + p.z * 6; if (!best || d < best.d) best = { d, i }; }));
  const pick = best && best.d < 70 ? REG[best.i] : null;
  sel = pick ? REG.indexOf(pick) : -1;
  onPick(pick);
}
