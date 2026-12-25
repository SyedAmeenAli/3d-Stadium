// Photo plates: each photo was made from an exact camera of this scene, so it can be thrown back onto the 3D from that camera.
// Every pixel picks the photo that saw it best; where none did (or we are too close) the live 3D shows, graded to match.
import * as THREE from 'three';
import CAMS from './gen/cams.json'; import GRADE from './gen/grade.json';
import home from './gen/plates/home.webp'; import E from './gen/plates/E.webp'; import N from './gen/plates/N.webp'; import S from './gen/plates/S.webp'; import W from './gen/plates/W.webp'; import lounge from './gen/plates/lounge.webp';
import vE from './gen/plates/vE.webp'; import vN from './gen/plates/vN.webp'; import vS from './gen/plates/vS.webp'; import vW from './gen/plates/vW.webp'; import seat from './gen/plates/seat.webp';
import nvE from './gen/plates/vE-n.webp'; import nvN from './gen/plates/vN-n.webp'; import nvS from './gen/plates/vS-n.webp'; import nvW from './gen/plates/vW-n.webp'; import nseat from './gen/plates/seat-n.webp';
import GRADE_N from './gen/grade-n.json'; import nh from './gen/plates/home-n.webp'; import nE from './gen/plates/E-n.webp'; import nN from './gen/plates/N-n.webp'; import nS from './gen/plates/S-n.webp'; import nW from './gen/plates/W-n.webp'; import nl from './gen/plates/lounge-n.webp';
// first six are needed at once; the seat views and the seat close-up are unpacked right after the page is ready
export const IDS = ['home', 'E', 'N', 'S', 'W', 'lounge', 'vE', 'vN', 'vS', 'vW', 'seat']; const FIRST = 6, SEAT = 10, SLOTS = 6;
const DAY = { home, E, N, S, W, lounge, vE, vN, vS, vW, seat }, NIGHT = { home: nh, E: nE, N: nN, S: nS, W: nW, lounge: nl, vE: nvE, vN: nvN, vS: nvS, vW: nvW, seat: nseat }, K = IDS.length;
const kind = (i) => (i === 0 ? 0 : i === SEAT ? 3 : i >= FIRST ? 2 : 1);
export const CAM = CAMS;
const cams = IDS.map((id) => { const c = CAMS[id], k = new THREE.PerspectiveCamera(c.f, 1.5, id === 'home' ? 60 : id === 'lounge' ? 1 : id === 'seat' || id[0] === 'v' ? .3 : 3, 5200); k.position.fromArray(c.p); k.lookAt(...c.t); k.updateMatrixWorld(); return k; });
const V4 = () => new THREE.Vector4();
const four = (f) => Array.from({ length: SLOTS }, f), VP = cams.map((c) => new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
export const pl = { // the shader only ever looks at the few photos that matter for this frame
  plT: { value: null }, plD: { value: null }, plM: { value: four(() => new THREE.Matrix4()) },
  plP: { value: four(V4) }, // xyz camera, w = on/off
  plN: { value: four(V4) }, // near, far, lens, eye is at this camera
  plL: { value: four(V4) }, // layer, kind: 0 whole stadium, 1 stand, 2 view from a seat, 3 seat close-up
  plSa: { value: new THREE.Vector4(0, 0, -1, 0) }, plSb: { value: V4() }, // chosen seat: column, row, block, sitting down; the seat in the photo it stands for: place, spacing
  plC: { value: new THREE.Matrix4() }, plV: { value: V4() }, plH: { value: 0 }, plG: { value: Array.from({ length: 10 }, () => new THREE.Vector3()) }, plA: { value: 0 }, plW: { value: new THREE.Vector3() }, // drifting cloud shade: strength, time
};
const GLSL = `
precision highp sampler2DArray;
uniform sampler2DArray plT; uniform highp sampler2D plD; uniform mat4 plM[${SLOTS}]; uniform vec4 plP[${SLOTS}], plN[${SLOTS}], plL[${SLOTS}], plSa;  uniform mat4 plC; uniform vec4 plV; uniform float plH, plA; uniform vec3 plG[10]; uniform vec3 plW;
float plLive = 0., plHot = 0., plSky = 0., plRail = 0., plPick = 0.; vec4 plCan = vec4(0.);
float plSeen(int i, vec2 uv, float d, float tol){ int l = int(plL[i].x); vec2 cell = vec2(float(l % 4), float(l / 4)), px = vec2(1./1024., 1./683.); float n = plN[i].x, f = plN[i].y, s = 0.;
  bool quick = plW.z > .5; // mid-flight one look is enough
  for (int k = 0; k < 4; k++) { if (quick && k > 0) break; vec2 q = clamp(uv + (quick ? vec2(0.) : vec2(float(k & 1), float(k >> 1)) - .5) * px, px, 1. - px); float z = textureLod(plD, (cell + q) / vec2(4., 3.), 0.).r; float t = n * f / (f - z * (f - n)); s += step(d, t * 1.012 + tol); } return quick ? s : s * .25; }
vec4 plBest(){ // rgb + how much of the pixel a photo covers
  vec2 q = gl_FragCoord.xy * plV.zw * 2. - 1.; float dc = 1. / gl_FragCoord.w; vec3 w = (plC * vec4(q * plV.xy * dc, -dc, 1.)).xyz, eye = plC[3].xyz, a = normalize(w - eye); float far = length(w - eye); vec3 nn = cross(dFdx(w), dFdy(w)); nn /= max(length(nn), 1e-9); float cv = max(abs(dot(nn, a)), .06); vec4 acc = vec4(0.); float top = 0., ground = smoothstep(.96, .99, abs(nn.y)) * step(w.y, 1.2) * plSa.w; // from a seat, grass and track stay live unless the photo was taken right here: lines stay straight
  for (int i = 0; i < ${SLOTS}; i++) { if (plP[i].w < .004) break; float kd = plL[i].y;
    if (kd > 2.5) { if (plLive > 1.5 || plCan.w < .5) continue; vec3 q3 = plCan.xyz; vec4 c = plM[i] * vec4(q3, 1.); if (c.w < .5) continue; vec2 uv = c.xy / c.w * .5 + .5, e = min(uv, 1. - uv); float g = plP[i].w * smoothstep(0., .03, min(e.x * 1.5, e.y)); if (g < .004) continue;
      float blur = length(q3 - plP[i].xyz) * plN[i].z * plH / (far * 512.); g *= (1. - smoothstep(3.2, 5., blur)) * plSeen(i, uv, c.w, .14); if (g < .004) continue;
      vec3 t = textureLod(plT, vec3(uv, plL[i].x), max(0., -log2(blur) - .35)).rgb; g *= mix(1. - smoothstep(.16, .30, t.r - t.b), smoothstep(.10, .24, t.r - t.b), plPick); float s = g * g * 40.; acc += vec4(t, 1.) * s; top = max(top, g); continue; }
    if (plRail * plSa.w > .5) continue; float open = 1. - min(plLive, 1.); if (open < .004) continue; vec4 c = plM[i] * vec4(w, 1.); if (c.w < .5) continue; vec2 uv = c.xy / c.w * .5 + .5; vec2 e = min(uv, 1. - uv); float ed = smoothstep(0., .035, min(e.x * 1.5, e.y)); if (ed <= 0.) continue;
    vec3 r = w - plP[i].xyz; float dp = length(r), at = plN[i].w, ang = dot(r / dp, a), blur = dp * plN[i].z * plH / (far * 512.);
    if (kd > 1.5) ed = mix(ed, smoothstep(0., .30, min(e.x * 1.5, e.y)), ground); float g = plP[i].w * open * ed * (1. - smoothstep(1.5, 2.6, blur)) * mix(kd < .5 ? smoothstep(.52, .92, ang) : smoothstep(.30, .86, ang), 1., at) * mix(1., at, plSky); if (g < .004) continue;
    float sm = blur * cv / max(abs(dot(nn, r / dp)), .01); g *= mix(1. - max(ground * (kd > 1.5 ? smoothstep(1.15, 1.9, sm) : 1.), kd > 1.5 ? smoothstep(2.4, 4.6, sm) : smoothstep(4., 8.5, sm)), 1., at); if (g < .004) continue; // seen too edge-on by that camera: it would smear
    if (at < .98) g *= mix(plSeen(i, uv, c.w, .25), 1., at); if (g < .004) continue;
    float s = g * g * (.25 + ang * ang * ang * ang) / (.35 + blur * .5); s *= s; s /= 1. + mix(.22 * sm * sm, 0., at); vec3 t = textureLod(plT, vec3(uv, plL[i].x), max(0., -log2(blur) - .35)).rgb; acc += vec4(t, 1.) * s; top = max(top, g); }
  return acc.a > 1e-7 ? vec4(acc.rgb / max(acc.a, 1e-7), smoothstep(.04, .62, top)) : vec4(0.); }
vec3 plGrade(vec3 c){ if (plA < .001) return c; c = clamp(c, 0., 1.); vec3 g = plG[0] + plG[1]*c.r + plG[2]*c.g + plG[3]*c.b + plG[4]*c.r*c.r + plG[5]*c.g*c.g + plG[6]*c.b*c.b + plG[7]*c.r*c.g + plG[8]*c.g*c.b + plG[9]*c.r*c.b; return mix(c, clamp(g, 0., 1.), plA); }
vec3 plWarm(vec3 c){ float v = max(c.r, max(c.g, c.b)), m = min(c.r, min(c.g, c.b)); return vec3(1., .47, .05) * min(1.12, v * 1.12 + .08) + m * vec3(.0, .34, .42); }
`;
const CLOUD = `
float plH2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float plN2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(plH2(i), plH2(i+vec2(1,0)), f.x), mix(plH2(i+vec2(0,1)), plH2(i+vec2(1,1)), f.x), f.y); }
float plCloud(){ if (plW.x < .004) return 1.; float dc = 1. / gl_FragCoord.w; if (dc > 1500.) return 1.; vec2 q = gl_FragCoord.xy * plV.zw * 2. - 1.; vec2 w = (plC * vec4(q * plV.xy * dc, -dc, 1.)).xz * .0062 + vec2(plW.y, plW.y * .37); return 1. - plW.x * smoothstep(.52, .74, plN2(w) * .68 + plN2(w * 2.7 + 7.) * .32); }`;
const EARLY = `
  plP0 = plBest(); if (plP0.a > .992) { gl_FragColor = vec4(mix(plP0.rgb, plWarm(plP0.rgb), plHot) * plCloud(), 1.); return; }
`;
const END2 = `{ vec3 lv = plGrade(gl_FragColor.rgb); vec4 ph = plP0; ph.rgb = mix(ph.rgb, plWarm(ph.rgb), plHot); gl_FragColor.rgb = mix(lv, ph.rgb, ph.a) * plCloud(); }`;
const END = `{ vec3 lv = plGrade(gl_FragColor.rgb); vec4 ph = plBest(); ph.rgb = mix(ph.rgb, plWarm(ph.rgb), plHot); gl_FragColor.rgb = mix(lv, ph.rgb, ph.a) * plCloud(); }`;
/** Let photos show on everything under root. Materials flagged userData.live only get the grade. */
export function dress(root) {
  root.traverse((o) => { for (const m of [].concat(o.material || [])) { if (m.userData.dressed || m.isSpriteMaterial || m.userData.plain) continue; m.userData.dressed = true; const old = m.onBeforeCompile, key = m.customProgramCacheKey.call(m) + (m.userData.live ? '|live' : m.userData.rail ? '|rail' : m.userData.sky ? '|sky' : '|photo');
    m.onBeforeCompile = (sh, r) => { old.call(m, sh, r); Object.assign(sh.uniforms, pl); let f = sh.fragmentShader; const live = m.userData.live ? 'plLive = 2.;' : m.userData.rail ? 'plRail = 1.;' : m.userData.sky ? 'plSky = 1.;' : '', end = m.userData.sky ? END.replace('plGrade(gl_FragColor.rgb)', 'gl_FragColor.rgb') : END;
      if (m.isShaderMaterial) { f = GLSL + CLOUD + f; const i = f.lastIndexOf('}'); f = f.slice(0, i) + live + end + '\n}'; } else { const quick = !m.transparent && !m.userData.live && !m.userData.sky && f.includes('#include <alphatest_fragment>'); f = f.replace('#include <common>', '#include <common>\n' + GLSL + CLOUD + 'vec4 plP0 = vec4(0.);\n').replace('#include <dithering_fragment>', '#include <dithering_fragment>\n' + live + (quick ? END2 : END)); if (quick) f = f.replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\n' + live + EARLY); } sh.fragmentShader = f; };
    m.customProgramCacheKey = () => key; m.needsUpdate = true; } });
}
/** A sheet over one block that turns only the coloured seats in the photo orange. */
export function glowMat() {
  const u = { k: { value: 0 } }; const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, uniforms: { ...u }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: GLSL + `varying vec2 v; uniform float k; void main(){ vec4 p = plBest(); float hi = max(p.r, max(p.g, p.b)), lo = min(p.r, min(p.g, p.b)); float seat = smoothstep(.16, .34, (hi - lo) / max(hi, .02)); gl_FragColor = vec4(plWarm(p.rgb), k * p.a * mix(.16, 1., seat)); }` });
  m.userData.plain = true; m.customProgramCacheKey = () => 'plglow'; m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, pl, u); }; m.k = u.k; return m;
}
const sets = {}; let isN = false;
/** Night photos are only unpacked when the floodlights first come on. */
export async function useSet(n, hq) { isN = n; const t = await (sets[n] ||= loadPlates(hq, n)); if (isN === n) pl.plT.value = t; }
/** Unpack the seat photos one by one while nothing is moving. calmNow() resolves when it is a good moment. */
export async function fillSet(calmNow, done) { const n = isN, t = await sets[n]; if (t.more) return t.more; return (t.more = (async () => { for (let k = K - 1; k >= FIRST; k--) { const im = new Image(); im.src = (n ? NIGHT : DAY)[IDS[k]]; await im.decode(); await calmNow(); t.put(im, k); t.addLayerUpdate(k); t.needsUpdate = true; t.have[k] = 1; done(); await new Promise((r) => setTimeout(r, 60)); } })()); }
async function loadPlates(hq, n) { const SRC = n ? NIGHT : DAY;
  const w = hq ? 1536 : 1024, h = hq ? 1024 : 683, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d', { willReadFrequently: true }), data = new Uint8Array(w * h * 4 * K);
  const put = (i, k) => { g.setTransform(1, 0, 0, -1, 0, h); g.drawImage(i, 0, 0, w, h); data.set(g.getImageData(0, 0, w, h).data, k * w * h * 4); };
  (await Promise.all(IDS.slice(0, FIRST).map(async (id) => { const i = new Image(); i.src = SRC[id]; await i.decode(); return i; }))).forEach(put);
  const t = new THREE.DataArrayTexture(data, w, h, K); t.format = THREE.RGBAFormat; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.put = put; t.have = IDS.map((_, k) => +(k < FIRST)); return t;
}
/** What each photo camera can see, so nothing gets painted with what stood in front of it. */
export function bakeDepth(r, scene, hide) {
  const w = 1024, h = 683, rt = new THREE.WebGLRenderTarget(w * 4, h * 3, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false }); rt.depthTexture = new THREE.DepthTexture(w * 4, h * 3, THREE.UnsignedIntType); rt.depthTexture.minFilter = rt.depthTexture.magFilter = THREE.NearestFilter;
  const was = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; }); const old = scene.overrideMaterial, mat = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }), au = r.shadowMap.enabled; scene.overrideMaterial = mat; const bg = scene.environment; scene.environment = null;
  r.setRenderTarget(rt); r.setScissorTest(false); r.clear(); const ac = r.autoClear; r.autoClear = false;
  cams.forEach((c, i) => { rt.viewport.set((i % 4) * w, ((i / 4) | 0) * h, w, h); r.setRenderTarget(rt); r.render(scene, c); });
  r.autoClear = ac; r.setRenderTarget(null); scene.overrideMaterial = old; scene.environment = bg; hide.forEach((o, i) => { o.visible = was[i]; }); r.shadowMap.enabled = au; pl.plD.value = rt.depthTexture;
}
let gA = 'home', cur = GRADE.home.map((v) => new THREE.Vector3(...v)), to = cur, amt = 1; const tmp = new THREE.Vector3();
export function setGrade(id, on, n) { gA = id; to = (n ? GRADE_N : GRADE)[id].map((v) => new THREE.Vector3(...v)); amt = on; }
export function stepGrade(dt, snap) { const k = snap ? 1 : 1 - Math.exp(-dt / 260); let d = Math.abs(amt - pl.plA.value); pl.plA.value += (amt - pl.plA.value) * k; pl.plG.value.forEach((v, i) => { d = Math.max(d, tmp.copy(to[i]).sub(v).length()); v.addScaledVector(tmp, k); }); return d > .003; }
const fw = new THREE.Vector3(), fk = new THREE.Vector3();
/** Lay the close-up photo over the chosen seat: every seat in its block then borrows the photo seat that sits the same number of rows and columns away. */
export function setSeat(r, c, block, twin) { pl.plSa.value.set(c, r, block, pl.plSa.value.w); pl.plSb.value.set(twin.x, twin.y, twin.z, twin.gap); }
/** Point the shader at whichever camera is about to draw. mode.view / mode.seat: 0..1 */
export const mode = { view: 0, seat: 0 };
export function aim(c, pxW, pxH, gain = 1, only = null) {
  c.updateMatrixWorld(); pl.plC.value.copy(c.matrixWorld); const t = Math.tan(c.fov * Math.PI / 360), have = pl.plT.value?.have; pl.plV.value.set(t * c.aspect, t, 1 / pxW, 1 / pxH); pl.plH.value = pxH / 2 / t; c.getWorldDirection(fw); pl.plSa.value.w = mode.view; // thin things (fence, masts) are drawn live from a seat
  let list = cams.map((k, i) => { const d = k.position.distanceTo(c.position), q = kind(i), s = i === 0 ? 30 : i === 5 ? .7 : q === 2 ? 1.2 : 4, near = i === 5 ? 1 - THREE.MathUtils.smoothstep(d, 14, 30) : q === 2 ? mode.view : q === 3 ? mode.seat : 1, at = q === 3 || (q === 2 && mode.view < .98) ? 0 : 1 - THREE.MathUtils.smoothstep(d, s * .12, s);
    return { i, k, q, d, at, w: (only && !only.includes(IDS[i])) || !have?.[i] || (q !== 3 && fw.dot(k.getWorldDirection(fk)) < -.8) ? 0 : gain * near }; });
  const own = list.find((o) => o.at > .98 && o.w > .98 && o.q < 3); if (own) list = list.filter((o) => o === own || (o.q === 3 && o.w > .004));
  if (mode.view > .98) { const v = list.filter((o) => o.q === 2).sort((a, b) => a.d - b.d); list = list.filter((o) => o.q === 1 && o.i < 5 || o.q === 3 || v.indexOf(o) >= 0 && v.indexOf(o) < 2); } // sitting down: the two nearest seat views and the four stands
  list = list.filter((o) => o.w > .004).sort((a, b) => b.q - a.q || a.d - b.d).slice(0, SLOTS);
  for (let j = 0; j < SLOTS; j++) { const o = list[j], P = pl.plP.value[j]; if (!o) { P.w = 0; continue; } const k = o.k; P.set(k.position.x, k.position.y, k.position.z, o.w); pl.plN.value[j].set(k.near, k.far, Math.tan(k.fov * Math.PI / 360), o.at); pl.plL.value[j].set(o.i, o.q, 0, 0); pl.plM.value[j].copy(VP[o.i]); }
}

/* ---- camera motion blur, only while flying: smear the finished frame along the path the camera took */
let mb = null;
export function motionBlur(r, c, vpWas, dist, ms, shutter = 10) {
  const w = r.domElement.width, h = r.domElement.height;
  if (!mb) { const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false, uniforms: { t: { value: null }, a: { value: new THREE.Matrix4() }, b: { value: new THREE.Matrix4() }, d: { value: 60 }, k: { value: 1 }, e: { value: new THREE.Vector3() }, asp: { value: 1 } },
    vertexShader: 'in vec3 position;out vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `precision highp float;in vec2 v;out vec4 o;uniform sampler2D t;uniform mat4 a,b;uniform float d,k,asp;uniform vec3 e;
    void main(){vec4 q=a*vec4(v*2.-1.,.5,1.);vec3 r=normalize(q.xyz/q.w-e);vec4 p=b*vec4(e+r*d,1.);vec2 m=p.w>0.?(v-(p.xy/p.w*.5+.5))*k:vec2(0.);float l=length(m*vec2(asp,1.));m*=min(1.,.075/max(l,1e-5));if(l<.0012){o=vec4(textureLod(t,v,0.).rgb,1.);return;}
    float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;vec3 s=vec3(0.);for(int i=0;i<7;i++)s+=textureLod(t,clamp(v+m*((float(i)+.5+j)/7.-.5),.001,.999),0.).rgb;o=vec4(s/7.,1.);}` });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const q = new THREE.Mesh(g, m); q.frustumCulled = false; mb = { m, s: new THREE.Scene().add(q), c: new THREE.Camera(), t: null }; }
  if (!mb.t || mb.t.image.width !== w || mb.t.image.height !== h) { mb.t?.dispose(); mb.t = new THREE.FramebufferTexture(w, h); mb.t.minFilter = mb.t.magFilter = THREE.LinearFilter; mb.m.uniforms.t.value = mb.t; }
  r.copyFramebufferToTexture(mb.t); const u = mb.m.uniforms; u.a.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).invert(); u.b.value.copy(vpWas); u.d.value = dist; u.k.value = Math.min(2, shutter / Math.max(4, ms)); u.e.value.copy(c.position); u.asp.value = w / h;
  const ac = r.autoClear; r.autoClear = false; r.render(mb.s, mb.c); r.autoClear = ac;
}
