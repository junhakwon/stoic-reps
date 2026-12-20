// Living Core, phase 2: the time tunnel inside a muscle. Each past session that worked it is a ring of light you fly
// through; the further back in time, the deeper. Ring size = volume, brightness = intensity, colour = what it was
// (strength / cardio / workout of the day); records blaze with sparks streaming off them. Faint dust spirals along the
// walls so you feel the motion. Rings come from CoreModel.rings (core/model.js); this file only draws them.
export const KIND = { set: 0, run: 1, walk: 1, hike: 1, ride: 1, swim: 1, soccer: 1, activity: 1, wod: 2 };

const VS = `
uniform float uTime, uPx, uCamZ, uFade, uSel;
attribute float aRing, aBright, aKind, aPr, aSeed, aBurst;
uniform vec3 uSet, uRun, uWod, uHot;
varying vec3 vCol; varying float vA;
void main() {
  vec3 p = position;
  float dir = mod(aRing, 2.) < 1. ? 1. : -1.;
  float a = uTime * .05 * dir * (.6 + aBright);                   // each ring turns slowly, neighbours the other way
  p.xy = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xy;
  float burst = 0.;
  if (aBurst > .5) {                                              // a record's sparks stream outward and fade
    burst = fract(uTime * .45 + aSeed);
    p.xy *= 1. + burst * .9; p.z += (aSeed - .5) * burst * .5;
  }
  float dz = uCamZ - p.z;                                         // distance ahead of the camera
  float vis = smoothstep(.12, .9, dz) * (1. - smoothstep(9., 17., dz)) * uFade;
  int k = int(aKind + .5);
  vec3 col = k == 1 ? uRun : k == 2 ? uWod : uSet;
  col = mix(col, uHot, aPr * .75);
  float sel = abs(aRing - uSel) < .5 ? 1. : 0.;
  vA = vis * (.45 + .9 * aBright + aPr * .7 + sel * .7) * (aBurst > .5 ? (1. - burst) * 1.4 : 1.) * (.7 + .3 * sin(uTime * 3. + aSeed * 50.));
  vCol = col + uHot * sel * .4;
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_PointSize = uPx * (13. + 14. * aBright + aPr * 12. + sel * 10. + (aBurst > .5 ? 8. : 0.)) / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const FS = `
varying vec3 vCol; varying float vA;
void main() { float d = length(gl_PointCoord - .5); float a = (1. - smoothstep(0., .5, d)); a *= a; gl_FragColor = vec4(vCol * a * vA, 1.); }`;

const WALL_VS = `
uniform float uTime, uPx, uCamZ, uFade; attribute float aSeed; varying float vA;
void main() {
  vec3 p = position; float a = uTime * .03 + p.z * .08;
  p.xy = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xy;
  float dz = uCamZ - p.z;
  vA = uFade * smoothstep(.0, 1.5, dz) * (1. - smoothstep(8., 14., dz)) * (.25 + .5 * fract(aSeed * 17.3));
  vec4 mv = modelViewMatrix * vec4(p, 1.);
  gl_PointSize = uPx * (5. + 6. * fract(aSeed * 7.1)) / -mv.z;
  gl_Position = projectionMatrix * mv;
}`;
const WALL_FS = `uniform vec3 uCol; varying float vA;
void main() { float d = length(gl_PointCoord - .5); float a = (1. - smoothstep(0., .5, d)); gl_FragColor = vec4(uCol * a * a * vA, 1.); }`;

// rings: [{ z, r, bright, pr, kind }]; pal: CoreModel.palette colours
export function buildTunnel(T, rings, pal, px) {
  const pos = [], ring = [], bright = [], kind = [], pr = [], seed = [], burst = [];
  rings.forEach((g, i) => {
    const n = Math.round(150 + 330 * g.bright + (g.pr ? 120 : 0)), kd = KIND[g.kind] ?? 0, band = .05 + .07 * g.r;   // bigger sessions: thicker bands
    const add = (b) => {
      const a = Math.random() * 6.2832, rr = g.r * (1 + (Math.random() - .5) * band * 2);
      pos.push(Math.cos(a) * rr, Math.sin(a) * rr, g.z + (Math.random() - .5) * .05);
      ring.push(i); bright.push(g.bright); kind.push(kd); pr.push(g.pr ? 1 : 0); seed.push(Math.random()); burst.push(b);
    };
    for (let k = 0; k < n; k++) add(0);
    if (g.pr) for (let k = 0; k < 90; k++) add(1);
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
  for (const [n, a] of [["aRing", ring], ["aBright", bright], ["aKind", kind], ["aPr", pr], ["aSeed", seed], ["aBurst", burst]]) geo.setAttribute(n, new T.Float32BufferAttribute(a, 1));
  const c = a => new T.Color(a[0], a[1], a[2]);
  const mat = new T.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPx: { value: px }, uCamZ: { value: 2 }, uFade: { value: 0 }, uSel: { value: -1 },
      uSet: { value: c(pal.calm) }, uRun: { value: new T.Color(.25, .7, 1) }, uWod: { value: new T.Color(.62, .42, 1) }, uHot: { value: c(pal.hot) } } });
  const pts = new T.Points(geo, mat); pts.frustumCulled = false;
  // the walls: dust on a cylinder all along the tunnel
  const minZ = rings.length ? Math.min(...rings.map(g => g.z)) : -10, wpos = [], wseed = [];
  for (let i = 0; i < 1600; i++) { const a = Math.random() * 6.2832, r = 1.5 + Math.random() * .9; wpos.push(Math.cos(a) * r, Math.sin(a) * r, 3 - Math.random() * (3 - minZ + 6)); wseed.push(Math.random()); }
  const wgeo = new T.BufferGeometry(); wgeo.setAttribute("position", new T.Float32BufferAttribute(wpos, 3)); wgeo.setAttribute("aSeed", new T.Float32BufferAttribute(wseed, 1));
  const wmat = new T.ShaderMaterial({ vertexShader: WALL_VS, fragmentShader: WALL_FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPx: { value: px }, uCamZ: { value: 2 }, uFade: { value: 0 }, uCol: { value: c(pal.star) } } });
  const walls = new T.Points(wgeo, wmat); walls.frustumCulled = false;
  const group = new T.Group(); group.add(walls); group.add(pts);
  return {
    group, rings, minZ,
    update(t, camZ, fade, sel) { for (const m of [mat, wmat]) { m.uniforms.uTime.value = t; m.uniforms.uCamZ.value = camZ; m.uniforms.uFade.value = fade; } mat.uniforms.uSel.value = sel; },
    setPx(px) { mat.uniforms.uPx.value = px; wmat.uniforms.uPx.value = px; },
    dispose() { geo.dispose(); wgeo.dispose(); mat.dispose(); wmat.dispose(); },
  };
}
