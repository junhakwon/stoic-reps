// Living Core, phase 4: the Sky. Every workout of the last year is a star on a spiral galaxy (layout from
// CoreModel.skyLayout: newest week at the centre); training days in a week are joined into constellations, consistent
// weeks shine and join each other (CoreModel.constellations); records are supernovas. Faint galaxy dust follows the arm
// and a far starfield surrounds it all. This file only draws; core.js moves the camera.
const KINDS = { lift: 0, cardio: 1, wod: 2 };

const STAR_VS = `
uniform float uTime, uPx, uFade, uReveal, uSel;
attribute float aSize, aKind, aPr, aSeed, aWeek, aIdx;
uniform vec3 uLift, uCardio, uWod, uHot;
varying vec3 vCol; varying float vA;
void main() {
  float shown = smoothstep(aWeek - .5, aWeek + .5, uReveal);          // the sky fills from the newest week outward
  int k = int(aKind + .5);
  vec3 col = k == 1 ? uCardio : k == 2 ? uWod : uLift;
  float sel = abs(aIdx - uSel) < .5 ? 1. : 0.;
  vCol = mix(col, uHot, aPr * .6 + sel * .5);
  vA = uFade * shown * (.75 + .25 * sin(uTime * (1.3 + aSeed) + aSeed * 40.)) * (1. + sel);
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  gl_PointSize = uPx * (100. * aSize + sel * 70.) * shown / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const STAR_FS = `varying vec3 vCol; varying float vA;
void main() { vec2 q = gl_PointCoord - .5; float d = length(q);
  float core = (1. - smoothstep(.02, .2, d)), halo = (1. - smoothstep(0., .5, d)) * (1. - smoothstep(0., .5, d)) * .55;
  gl_FragColor = vec4((vCol * (core + halo) + vec3(core * .6)) * vA, 1.); }`;

// supernovas: a pulsing halo with slowly turning rays
const NOVA_VS = `
uniform float uTime, uPx, uFade, uReveal; attribute float aSize, aSeed, aWeek;
varying float vA; varying float vT;
void main() {
  float shown = smoothstep(aWeek - .5, aWeek + .5, uReveal);
  vA = uFade * shown; vT = uTime * .15 + aSeed * 6.;
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  gl_PointSize = uPx * (380. + 90. * sin(uTime * 1.7 + aSeed * 9.)) * aSize * shown / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const NOVA_FS = `uniform vec3 uHot, uEmber; varying float vA; varying float vT;
void main() { vec2 q = gl_PointCoord - .5; float d = length(q) * 2., a = atan(q.y, q.x);
  float rays = pow(abs(cos(a * 2. + vT)), 40.) + pow(abs(cos(a * 3. - vT * 1.3)), 60.) * .6;
  float v = rays * (1. - smoothstep(.1, 1., d)) * .8 + (1. - smoothstep(0., .6, d)) * .55;
  gl_FragColor = vec4(mix(uEmber, uHot, (1. - smoothstep(0., .6, d))) * v * vA, 1.); }`;

const LINE_VS = `uniform float uFade, uReveal; attribute float aStrong, aWeek; varying float vA;
void main() { vA = uFade * (aStrong > .5 ? .55 : .2) * smoothstep(aWeek - .5, aWeek + .5, uReveal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const LINE_FS = `uniform vec3 uCol; varying float vA; void main() { gl_FragColor = vec4(uCol * vA, 1.); }`;

const DUST_VS = `uniform float uTime, uPx, uFade; attribute float aSeed, aFar; varying float vA; varying float vFar;
void main() { vFar = aFar; vA = uFade * (aFar > .5 ? .5 : .22) * (.6 + .4 * sin(uTime * (.4 + aSeed) + aSeed * 30.));
  vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = uPx * (aFar > .5 ? 260. : 110.) * (.4 + aSeed) / -mv.z; gl_Position = projectionMatrix * mv; }`;
const DUST_FS = `uniform vec3 uArm, uStar; varying float vA; varying float vFar;
void main() { float d = length(gl_PointCoord - .5), a = (1. - smoothstep(0., .5, d)); gl_FragColor = vec4(mix(uArm, uStar, vFar) * a * a * vA, 1.); }`;

export function buildSky(T, stars, lines, pal, px) {
  const c = a => new T.Color(a[0], a[1], a[2]);
  const attr = (g, name, arr) => g.setAttribute(name, new T.Float32BufferAttribute(arr, 1));
  // stars
  const sg = new T.BufferGeometry();
  sg.setAttribute("position", new T.Float32BufferAttribute(stars.flatMap(s => [s.x, s.y, s.z]), 3));
  attr(sg, "aSize", stars.map(s => s.size)); attr(sg, "aKind", stars.map(s => KINDS[s.kind] ?? 0)); attr(sg, "aPr", stars.map(s => s.pr ? 1 : 0));
  attr(sg, "aSeed", stars.map(() => Math.random())); attr(sg, "aWeek", stars.map(s => s.week)); attr(sg, "aIdx", stars.map((s, i) => i));
  const common = { uTime: { value: 0 }, uPx: { value: px }, uFade: { value: 0 }, uReveal: { value: -1 } };
  const sm = new T.ShaderMaterial({ vertexShader: STAR_VS, fragmentShader: STAR_FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { ...common, uSel: { value: -1 }, uLift: { value: c(pal.calm) }, uCardio: { value: new T.Color(.3, .75, 1) }, uWod: { value: new T.Color(.66, .45, 1) }, uHot: { value: c(pal.hot) } } });
  const starPts = new T.Points(sg, sm); starPts.frustumCulled = false;
  // supernovas
  const prs = stars.filter(s => s.pr), ng = new T.BufferGeometry();
  ng.setAttribute("position", new T.Float32BufferAttribute(prs.flatMap(s => [s.x, s.y, s.z]), 3));
  attr(ng, "aSize", prs.map(s => s.size * .6)); attr(ng, "aSeed", prs.map(() => Math.random())); attr(ng, "aWeek", prs.map(s => s.week));
  const nm = new T.ShaderMaterial({ vertexShader: NOVA_VS, fragmentShader: NOVA_FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { uTime: common.uTime, uPx: common.uPx, uFade: common.uFade, uReveal: common.uReveal, uHot: { value: c(pal.hot) }, uEmber: { value: c(pal.ember) } } });
  const nova = new T.Points(ng, nm); nova.frustumCulled = false;
  // constellation lines
  const lg = new T.BufferGeometry(), lp = [], ls = [], lw = [];
  for (const l of lines) { const a = stars[l.a], b = stars[l.b]; lp.push(a.x, a.y, a.z, b.x, b.y, b.z); ls.push(l.strong ? 1 : 0, l.strong ? 1 : 0); const w = Math.max(a.week, b.week); lw.push(w, w); }
  lg.setAttribute("position", new T.Float32BufferAttribute(lp, 3)); attr(lg, "aStrong", ls); attr(lg, "aWeek", lw);
  const lm = new T.ShaderMaterial({ vertexShader: LINE_VS, fragmentShader: LINE_FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { uFade: common.uFade, uReveal: common.uReveal, uCol: { value: c(pal.calm) } } });
  const segs = new T.LineSegments(lg, lm); segs.frustumCulled = false;
  // galaxy dust along the arm, and a far starfield
  const dp = [], ds = [], df = [];
  for (let i = 0; i < 2600; i++) { const w = Math.random() * 56, th = w * .42 + (Math.random() - .5) * .5, r = 1.1 + w * .17 + (Math.random() - .5) * .5;
    dp.push(Math.cos(th) * r, (Math.random() - .5) * .35, Math.sin(th) * r); ds.push(Math.random()); df.push(0); }
  for (let i = 0; i < 1800; i++) { const u = Math.random() * 2 - 1, th = Math.random() * 6.283, r = 40 + Math.random() * 20, s = Math.sqrt(1 - u * u);
    dp.push(Math.cos(th) * s * r, u * r, Math.sin(th) * s * r); ds.push(Math.random()); df.push(1); }
  const dg = new T.BufferGeometry(); dg.setAttribute("position", new T.Float32BufferAttribute(dp, 3)); attr(dg, "aSeed", ds); attr(dg, "aFar", df);
  const dm = new T.ShaderMaterial({ vertexShader: DUST_VS, fragmentShader: DUST_FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { uTime: common.uTime, uPx: common.uPx, uFade: common.uFade, uArm: { value: c(pal.bg2).multiplyScalar(2.6) }, uStar: { value: c(pal.star) } } });
  const dust = new T.Points(dg, dm); dust.frustumCulled = false;
  const group = new T.Group(); group.add(dust); group.add(segs); group.add(nova); group.add(starPts);
  const maxWeek = stars.reduce((m, s) => Math.max(m, s.week), 0);
  return {
    group, stars, maxWeek,
    update(t, fade, reveal, sel) { common.uTime.value = t; common.uFade.value = fade; common.uReveal.value = reveal; sm.uniforms.uSel.value = sel; },
    setPx(v) { common.uPx.value = v; },
    dispose() { for (const g of [sg, ng, lg, dg]) g.dispose(); for (const m of [sm, nm, lm, dm]) m.dispose(); },
  };
}
