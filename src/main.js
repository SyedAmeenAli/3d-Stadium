import * as THREE from 'three';
import { at, STANDS, BLOCKS, blockById, SEATS, seatPos, rowD, rowY, LOUNGE_PRICE, S, SZ } from './geo.js';
import { buildStadium } from './stadium.js';
import { buildSeats } from './seats.js';
import { loadGen } from './gen.js';
import { buildLounge, CHAIRS, LOUNGES } from './lounge.js';
import { buildWorld, buildSky } from './world.js';
import { CAM, pl, dress, glowMat, useSet, bakeDepth, setGrade, stepGrade, aim, motionBlur, fillSet, setSeat, mode } from './plates.js';

const $ = (s) => document.querySelector(s), body = document.body, V = (x, y, z) => new THREE.Vector3(x, y, z);
const inr = (n) => '₹' + n.toLocaleString('en-IN'), lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
const coarse = matchMedia('(pointer: coarse)').matches, small = Math.min(innerWidth, innerHeight) < 700, HQ = !(coarse || small);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const wait = () => new Promise((r) => setTimeout(r, 0));

/* Night: floodlights only reach the bowl, so everything outside it falls dark. Keyed off a negative fogNear. */
THREE.ShaderChunk.opaque_fragment = `#if defined( STANDARD ) && defined( USE_FOG )
 if (fogNear < 0.0) { vec3 wp = cameraPosition - vViewPosition * mat3(viewMatrix); float nr = length(wp.xz / vec2(98.0, 136.0)); float nm = 1.0 - .88 * smoothstep(.86, 1.6, nr); outgoingLight = (outgoingLight - totalEmissiveRadiance) * nm + totalEmissiveRadiance; }
#endif
` + THREE.ShaderChunk.opaque_fragment;
/* one sun, two shadow maps: the wide one covers the ground, the fine one the block in focus */
{ const c = THREE.ShaderChunk.lights_fragment_begin, a = c.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), z = c.indexOf('#pragma unroll_loop_end', a), end = c.indexOf('#endif', z) + 6;
THREE.ShaderChunk.lights_fragment_begin = c.slice(0, a) + `#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
  getDirectionalLightInfo( directionalLights[ 0 ], directLight );
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1
  if ( receiveShadow ) { vec3 fc = vDirectionalShadowCoord[ 1 ].xyz / vDirectionalShadowCoord[ 1 ].w; vec2 fe = abs( fc.xy - .5 ); float s0 = 1.; bool fine = max( fe.x, fe.y ) < .49 && fc.z > 0. && fc.z < 1.;
    if ( fine ) s0 = getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, 1., directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] );
    s0 = min( s0, getShadow( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, 1., directionalLightShadows[ 0 ].shadowBias - ( fine ? .0012 : 0. ), directionalLightShadows[ 0 ].shadowRadius, vDirectionalShadowCoord[ 0 ] ) );
    directLight.color *= s0; }
  #endif
  RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif` + c.slice(end); }

const canvas = $('#scene');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { body.classList.add('nogl'); throw e; }
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; 
const maxDpr = Math.min(devicePixelRatio || 1, HQ ? 2 : 1.75); let dpr = maxDpr; renderer.setPixelRatio(dpr);
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, 1, 1, 6000), shot = new THREE.PerspectiveCamera(60, 1, .12, 6000);
scene.fog = new THREE.Fog(0xe2dccf, 500, 3600);
const sun = new THREE.DirectionalLight(0xffffff, 3), hemi = new THREE.HemisphereLight(0xffffff, 0x887755, 1); sun.castShadow = true; sun.shadow.mapSize.setScalar(HQ ? 4096 : 2048);
Object.assign(sun.shadow.camera, { left: -165, right: 165, top: 165, bottom: -165, near: 10, far: 700 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .12; scene.add(sun, sun.target, hemi);
/* second, very sharp sun shadow that follows the block you are in */
const sun2 = new THREE.DirectionalLight(0xffffff, 1e-6); sun2.castShadow = true; sun2.shadow.mapSize.setScalar(HQ ? 3072 : 1536); Object.assign(sun2.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 5, far: 160 }); sun2.shadow.bias = -.0006; sun2.shadow.normalBias = .012; sun2.shadow.radius = 1.6; sun2.shadow.autoUpdate = false; sun.shadow.autoUpdate = false; scene.add(sun2, sun2.target);
const sunDir = V(0, 1, 0), sunAt = { az: 145, el: 40 };
function focusSun(c, r = 17) { const k = sun2.shadow.camera; k.left = k.bottom = -r; k.right = k.top = r; k.updateProjectionMatrix(); sun2.target.position.copy(c); sun2.position.copy(c).addScaledVector(sunDir, 80); sun2.updateMatrixWorld(); sun2.target.updateMatrixWorld(); sun2.shadow.needsUpdate = true; dirty = true; }
function aimSun(both = true) { const a = sunAt.az * Math.PI / 180, e = sunAt.el * Math.PI / 180; sunDir.set(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); sun.position.copy(sunDir).multiplyScalar(360); sun.updateMatrixWorld(); sky?.u.sun.value.copy(sunDir); sun.shadow.needsUpdate = true; dirty = true; if (both) focusSun(sun2.target.position.clone(), sun2.shadow.camera.right); }

let st, seats, lounge, world, sky, night = false, ready = false, dirty = true;
/* ------------------------------------------------ camera */
const cur = { p: V(0, 0, 0), t: V(0, 0, 0), f: 40 }, orbit = { a: 0, va: 0, y: 0, x: 0 }, par = { x: 0, y: 0, tx: 0, ty: 0 };
let flight = null;
const aspect = () => innerWidth / innerHeight, wide = () => clamp(1.55 / aspect(), 1, 2.6);
const T2 = (f) => Math.tan(f * Math.PI / 360), vfov = (t) => Math.atan(t) * 360 / Math.PI, pose = (id) => ({ p: V(...CAM[id].p), t: V(...CAM[id].t), f: CAM[id].f });
// widest lens that keeps the window inside the photo
const lens = (id, most = .955) => { const c = CAM[id], t = T2(c.f) * most; return vfov(Math.min(t, t * c.a / aspect())); };
const homePose = () => { const h = pose('home'), a = aspect(); if (a < 1) { h.f = 47; h.p.sub(h.t).multiplyScalar(1.12).add(h.t); h.t.add(V(8, 0, -6)); } else h.f = lens('home', .97); return h; };
const standPose = (id) => { const h = pose(id); h.f = lens(id); return h; };
const blockPose = (b) => { const s = (b.s0 + b.s1) / 2, k = clamp(1.4 / aspect(), 1, 2), w = b.stand === 'W', e = at(s, -13 * k + (w ? 3 : 0)), t = at(s, w ? 5.4 : 7.6); return { p: V(e.x, (w ? 9 : 12) + (k - 1) * 3, e.z), t: V(t.x, w ? 4.1 : 5.2, t.z), f: 42 }; };
const seatPose = (b, r, c) => { const p = seatPos(b, r, c), sd = innerWidth > 820 ? Math.min(1.28, .8 * aspect()) : 0, dn = sd ? 0 : .95, x = -p.nz * sd, z = p.nx * sd; return { p: V(p.x - p.nx * 3.3 + x, p.y + 2.3 - dn, p.z - p.nz * 3.3 + z), t: V(p.x + p.nx * .3 + x, p.y + .62 - dn, p.z + p.nz * .3 + z), f: 40 }; };
const eye = (b, r, c) => { const p = seatPos(b, r, c); return { p: V(p.x - p.nx * .1, p.y + 1.22, p.z - p.nz * .1), t: V(p.x * .04, aspect() < 1 ? -9 : 0, p.z * .12), f: aspect() < 1 ? 74 : Math.min(62, vfov(1 / aspect())) }; }; // stays inside the photo taken from there
const loungePose = () => { const h = pose('lounge'); h.f = lens('lounge'); if (lounge.zf !== undefined) { h.p.z = h.t.z = lounge.zf; } return h; };
const chairEye = (k) => ({ p: V(k.x + .2, k.y + 1.3, k.z), t: V(0, -1, k.z * .15), f: aspect() < 1 ? 78 : 64 });
const ease = (t) => 1 - Math.pow(1 - Math.pow(t, 1.55), 3.3); // leaves quickly, lands softly
const zoom = { v: 0, to: 0, out: 0, f: V(0, 0, 0), fto: V(0, 0, 0), hold: 0, x: 0, y: 0 }, pan = { v: 0, to: 0, vel: 0 }, eff = { p: V(0, 0, 0), t: V(0, 0, 0), f: 40 };
let roll = 0, clock = 0;
function fly(to, { dur = 1300, via = null, bank = .5 } = {}) {
  const from = { p: eff.p.clone(), t: eff.t.clone(), f: eff.f, roll }; if (flight) flight.done(false);
  const D = from.p.distanceTo(to.p), drop = Math.abs(from.p.y - to.p.y), a = from.t.clone().sub(from.p), b = to.t.clone().sub(to.p), turn = Math.sign(a.x * b.z - a.z * b.x) * Math.min(1, Math.abs(Math.atan2(a.x * b.z - a.z * b.x, a.x * b.x + a.z * b.z)));
  if (!via) via = drop > 60 ? V(lerp(from.p.x, to.p.x, .78), Math.max(from.p.y, to.p.y) * .5, lerp(from.p.z, to.p.z, .78)) : from.p.clone().lerp(to.p, .5).add(V(0, clamp(D * .05, 0, 5), 0));
  orbit.a = orbit.x = orbit.y = orbit.va = 0; par.x = par.y = 0; zoom.v = zoom.to = zoom.out = 0; pan.v = pan.to = pan.vel = 0; cur.p.copy(from.p); cur.t.copy(from.t); cur.f = from.f;
  return new Promise((res) => { flight = { from, to, via, t: 0, dur: calm.matches ? 1 : dur, kick: clamp(D * .06, 0, 11), bank: turn * bank * clamp(D / 120, .12, 1) * .22, done: (ok) => { flight = null; zoom.hold = performance.now() + 260; res(ok); } }; dirty = true; });
}
const tmp = V(0, 0, 0), tm2 = V(0, 0, 0), UP = THREE.Object3D.DEFAULT_UP;
const alive = () => !calm.matches && !document.hidden && $('#sheet').hidden && performance.now() - last.input < 40000;
const along = (id) => (id === 'E' ? V(0, 0, 1) : id === 'W' ? V(0, 0, -1) : id === 'N' ? V(1, 0, 0) : V(-1, 0, 0)); // screen right, per stand
function placeCam(dt) {
  const v = state.v, still = !flight && !calm.matches; clock += dt / 1000;
  if (flight) {
    const f = flight; f.t = Math.min(1, f.t + dt / f.dur); const e = ease(f.t), a = f.from.p, b = f.to.p, q = 1 - e, bump = Math.sin(Math.PI * Math.min(1, f.t * 1.15));
    cur.p.set(q * q * a.x + 2 * q * e * f.via.x + e * e * b.x, q * q * a.y + 2 * q * e * f.via.y + e * e * b.y, q * q * a.z + 2 * q * e * f.via.z + e * e * b.z);
    cur.t.lerpVectors(f.from.t, f.to.t, ease(Math.min(1, f.t * 1.12))); cur.f = lerp(f.from.f, f.to.f, e) + Math.max(0, bump) * f.kick; roll = lerp(f.from.roll, 0, e) + Math.max(0, bump) * f.bank; dirty = true; if (f.t >= 1) { roll = 0; cur.f = f.to.f; f.done(true); }
  }
  const go_ = (o, k, to, ms) => { const d = to - o[k]; if (Math.abs(d) < 1e-4) { o[k] = to; return; } o[k] += d * (1 - Math.exp(-dt / ms)); dirty = true; };
  if (!flight) { if (!coarse && !calm.matches) { go_(par, 'x', par.tx, 230); go_(par, 'y', par.ty, 230); } go_(zoom, 'v', zoom.to, 170); if (zoom.v > .001) { tmp.copy(zoom.fto).sub(zoom.f); if (tmp.lengthSq() > 1e-3) { zoom.f.addScaledVector(tmp, 1 - Math.exp(-dt / 260)); dirty = true; } }
    if (!drag.on) { if (Math.abs(orbit.va) > 1e-5) { orbit.a += orbit.va * dt; orbit.va *= Math.exp(-dt / 260); dirty = true; } if (v === 'home') { const lim = clamp(orbit.a, -.42, .42); if (lim !== orbit.a) go_(orbit, 'a', lim, 200); } if (Math.abs(pan.vel) > 1e-4) { pan.to += pan.vel * dt; pan.vel *= Math.exp(-dt / 220); } } pan.to = clamp(pan.to, -46, 46); go_(pan, 'v', pan.to, 90); }
  const p = eff.p.copy(cur.p), t = eff.t.copy(cur.t); eff.f = cur.f; const life = still && alive() ? 1 : 0; idleK += (life - idleK) * (1 - Math.exp(-dt / 900)); if (idleK < .002 || flight) idleK = flight ? 0 : idleK;
  if (life && ['home', 'stand', 'block', 'lounge', 'seat', 'view'].includes(v)) dirty = true;
  if (!flight) {
    if (v === 'home') { tmp.copy(p).sub(t); tmp.applyAxisAngle(UP, orbit.a + par.x * .035 + Math.sin(clock * .21) * .03 * idleK); tmp.multiplyScalar(1 - .012 * idleK * (1 - Math.cos(clock * .27))); p.copy(t).add(tmp); p.y -= par.y * 7; }
    if (v === 'stand') { const r = along(state.stand); t.addScaledVector(r, pan.v + par.x * 3.4 * (1 + zoom.v * 2)); p.addScaledVector(r, par.x * .75 + Math.sin(clock * .33) * .4 * idleK + pan.v * .12); p.y += -par.y * .4; t.y -= par.y * 1.1; }
    if (v === 'block' || v === 'lounge' || v === 'seat') { const k = v === 'block' ? 1.15 : v === 'lounge' ? .34 : .16; tmp.copy(t).sub(p).normalize(); tm2.crossVectors(tmp, UP).normalize(); p.addScaledVector(tm2, (par.x + Math.sin(clock * .4) * .18 * idleK) * k); p.y -= par.y * k * .55; }
    if (zoom.v > .0005) { const z = zoom.v; if (v === 'view') eff.f *= 1 - .58 * z; else { tmp.copy(zoom.f).sub(p).multiplyScalar(z * (v === 'home' ? .56 : v === 'stand' ? .5 : v === 'block' ? .58 : .42)); p.add(tmp); t.add(tmp); if (last.hot) last.moved = true; } }
  }
  cam.position.copy(p); cam.up.copy(UP); cam.lookAt(t); if (roll) cam.rotateZ(roll);
  if (v === 'view') { cam.rotation.order = 'YXZ'; cam.rotation.y += orbit.x + Math.sin(clock * .3) * .006 * idleK - par.x * .03; cam.rotation.x = clamp(cam.rotation.x + orbit.y - par.y * .02, -.9, .7); }
  lounge.near(p.distanceTo(tmp.set(lounge.X0, 9, 0)) < 46);
  world.belt.visible = p.y < 26 && (v === 'block' || v === 'seat' || v === 'view');
  cam.fov = eff.f; cam.near = cam.position.y > 60 ? 4 : .12; cam.updateProjectionMatrix();
}
let idleK = 0;
function ease1(k, to, ms, dt) { const d = to - mode[k]; if (Math.abs(d) < .004) { mode[k] = to; return; } mode[k] += d * (calm.matches ? 1 : 1 - Math.exp(-dt / ms)); dirty = true; }
function draw() { { const dt = Math.min(50, then - drawn); ease1('view', state.v === 'view' ? 1 : 0, 230, dt); ease1('seat', state.v === 'seat' ? 1 : 0, state.v === 'seat' ? 260 : 120, dt); }  if (stepGrade(then - drawn > 200 ? 200 : then - drawn)) dirty = true; drawn = then; aim(cam, canvas.width, canvas.height, photo.v); pl.plW.value.set(night ? 0 : state.v === 'home' ? .34 : .16, clock * .016, flight ? 1 : 0); st.flameM.uniforms.t.value = clock; renderer.render(scene, cam); stats.frames++;
  if (flight && HQ && had) motionBlur(renderer, cam, vpWas, Math.max(6, eff.p.distanceTo(eff.t) * .8), dtAdd); vpWas.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); had = true; }
const vpWas = new THREE.Matrix4(); let had = false;
let drawn = 0; const photo = { v: 1 };
/* ------------------------------------------------ scroll in and out */
function focusAt(x, y) { nd.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2); ray.setFromCamera(nd, cam); const o = ray.ray.origin, d = ray.ray.direction, v = state.v; let k = eff.t.distanceTo(o); if (v === 'home') { k = d.y < -.05 ? (o.y - 8) / -d.y : k; } else { const h = ray.intersectObjects(st.blockPick)[0]; if (h) k = h.distance; } return o.clone().addScaledVector(d, k); }
const nearest = (list, f, at_) => { let b = null, m = 1e9; for (const i of list) { const d = at_(i).distanceTo(f); if (d < m) { m = d; b = i; } } return b; };
const STANDP = { E: V(70, 8, 0), W: V(-70, 8, 0), N: V(0, 8, -108), S: V(0, 8, 108) };
function scroll(d, x, y) { // d > 0 goes in
  last.input = performance.now(); if (!ready || flight || performance.now() < zoom.hold) return; const v = state.v; if (v === 'done' || v === 'load') return;
  if (d > 0) { const f = focusAt(x, y); if (v === 'home') { f.x = clamp(f.x, -95, 95); f.z = clamp(f.z, -130, 130); } if (zoom.v < .02) zoom.f.copy(f); zoom.fto.copy(f); zoom.out = 0; if (v === 'seat') { sit(); return; } zoom.to = Math.min(1, zoom.to + d);
    if (zoom.to >= 1) { const h = probe(x, y); if (v === 'home') openStand(h?.k === 'stand' ? h.i : nearest(['E', 'W', 'N', 'S'], zoom.f, (i) => STANDP[i])); else if (v === 'stand') { const b = h?.k === 'block' ? BLOCKS[h.i] : nearest(BLOCKS.filter((k) => k.stand === state.stand), zoom.f, blockMid); openBlock(b.i); } } }
  else if (zoom.to > 0) { zoom.to = Math.max(0, zoom.to + d); zoom.out = 0; }
  else if (v !== 'home') { zoom.out -= d; if (zoom.out > .3) { zoom.out = 0; back(); } }
}
addEventListener('wheel', (e) => { if (e.target.closest?.('#sheet')) return; e.preventDefault(); const px = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1) * (e.ctrlKey ? 4 : 1); if (Math.abs(px) > .5) scroll(-clamp(px, -160, 160) / 620, e.clientX, e.clientY); }, { passive: false });
/* ------------------------------------------------ day and night */
const nightAim = () => { sunAt.az = (SUNS[state.stand] || SUNS.home).az; sunAt.el = state.stand ? 27 : 62; }; // floodlights shine in from across the pitch, under the roof
const blockSun = () => { const h = blockPose(curBlock()); sunAt.az = Math.atan2(h.p.z - h.t.z, h.p.x - h.t.x) * 180 / Math.PI + (night ? 0 : 30); sunAt.el = night ? 25 : 27; }; const inBlock = () => state.block >= 0 && state.chair < 0 && ['block', 'seat', 'view'].includes(state.v);
const SUNS = { home: { az: 142, el: 41 }, E: { az: 158, el: 36 }, N: { az: 118, el: 37 }, S: { az: 232, el: 37 }, W: { az: 38, el: 35 } }; // degrees from +x (east) towards +z (south)
let pmrem, envRT, envScene;
function bakeEnv() { // light the scene from its own sky
  pmrem ||= new THREE.PMREMGenerator(renderer); if (!envScene) { envScene = new THREE.Scene(); const m = new THREE.Mesh(sky.m.geometry, sky.m.material); m.frustumCulled = false; const g = new THREE.Mesh(new THREE.CircleGeometry(4000, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff })); g.position.y = -400; g.name = 'g'; envScene.add(m, g); }
  const keep = pl.plP.value.map((q) => q.w), kA = pl.plA.value, kW = pl.plW.value.x; pl.plP.value.forEach((q) => { q.w = 0; }); pl.plA.value = pl.plW.value.x = 0; sky.u.raw.value = 1; envScene.getObjectByName('g').material.color.set(night ? 0x2a2a26 : 0x9c8a66); const rt = pmrem.fromScene(envScene, .02, 1, 6000); envRT?.dispose(); envRT = rt; pl.plP.value.forEach((q, i) => { q.w = keep[i]; }); pl.plA.value = kA; pl.plW.value.x = kW; sky.u.raw.value = 0; scene.environment = rt.texture; for (const m of lounge.env) m.envMap = rt.texture;
}
const more = () => fillSet(() => new Promise((res) => { const t0 = performance.now(), t = () => (flight || (performance.now() - last.input < 500 && performance.now() - t0 < 15000) ? setTimeout(t, 120) : res()); t(); }), () => { dirty = true; });
const setPhoto = (v) => { photo.v = v; }; setPhoto.key = 'photo';
const grade = () => setGrade(state.v === 'view' ? 'v' + (state.chair >= 0 ? 'W' : state.stand || 'W') : state.v === 'lounge' ? 'lounge' : state.stand || (state.v === 'home' || state.v === 'load' || state.v === 'done' ? 'home' : 'W'), 1, night);
function setNight(n) {
  night = n; const u = sky.u, A = (c, h) => c.set(h);
  if (n) { sun.color.set(0xeaf2ff); sun.intensity = 4.4; nightAim(); hemi.color.set(0xcfdcff); hemi.groundColor.set(0x8d7f70); hemi.intensity = 1.5; A(u.top.value, '#050b22'); A(u.mid.value, '#0c1a42'); A(u.hor.value, '#33406c'); A(u.sc.value, '#000'); scene.fog.color.set('#121b3c'); scene.fog.near = -1; scene.fog.far = 3400; renderer.toneMappingExposure = .92; }
  else { sun.color.set(0xffdcae); sun.intensity = 6.2; Object.assign(sunAt, SUNS[state.stand] || SUNS.home); hemi.color.set(0xeceef0); hemi.groundColor.set(0xb09a7c); hemi.intensity = .6; A(u.top.value, '#2f6fbd'); A(u.mid.value, '#7fb2df'); A(u.hor.value, '#dfe3e2'); A(u.sc.value, '#ffdca0'); scene.fog.color.set('#cbd5da'); scene.fog.near = 420; scene.fog.far = 3800; renderer.toneMappingExposure = .66; }
  u.n.value = n ? 1 : 0; if (inBlock()) blockSun(); aimSun(); bakeEnv();
  for (const [m, d, k] of [...st.night, ...world.night, ...lounge.night]) if (d !== null) m.emissiveIntensity = n ? k : d;
  st.flameM.uniforms.k.value = n ? 1.25 : 1; grade(); if (ready) { photo.v = 0; useSet(n, HQ).then(() => { if (night === n) { tween(() => photo.v, setPhoto, 1, 650); more().then(ticketView); setTimeout(ticketView, 700); } }); } else useSet(n, HQ); st.glowM.opacity = n ? .95 : 0; scene.environmentIntensity = n ? .8 : .95;
  world.belt.material.color.set(n ? 0x1d2418 : 0xe8e4d2); for (const m of lounge.env) m.envMapIntensity = n ? .3 : .42; for (const id in st.roofs) st.roofs[id].color.set(n ? 0x4c4c60 : 0xffffff);
  dirty = true; body.classList.toggle('night', n); const b = $('#lights'); b.setAttribute('aria-pressed', n);
}
/* ------------------------------------------------ photo from a seat, drawn by the same scene */
const ticketView = () => { if (state.v === 'seat' && !flight && !$('#ticket').hidden) snap(eye(curBlock(), ...rc(state.seat)), $('#t-view')); }; // keep the little view on the ticket in step with the lights
function snap(pose, cv, fov = 62) {
  const fit = Math.min(1, canvas.width / cv.width, canvas.height / cv.height), w = Math.floor(cv.width * fit), h = Math.floor(cv.height * fit), r = renderer.getPixelRatio();
  const kb = state.block >= 0 && seats.blocks[state.block].u, kr = kb && [kb.uReveal.value, kb.uSel.value, kb.uPop.value]; if (kb) { kb.uReveal.value = 0; kb.uSel.value = -1; } shot.fov = fov; shot.aspect = w / h; shot.position.copy(pose.p); shot.lookAt(pose.t); shot.updateProjectionMatrix(); const cw = pl.plW.value.x; pl.plW.value.x = 0; const mv = mode.view, ms = mode.seat; mode.view = 1; mode.seat = 0; aim(shot, w, h, photo.v);
  renderer.setViewport(0, 0, w / r, h / r); renderer.setScissor(0, 0, w / r, h / r); renderer.setScissorTest(true); renderer.render(scene, shot);
  cv.getContext('2d').drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, cv.width, cv.height);
  if (kb) { kb.uReveal.value = kr[0]; kb.uSel.value = kr[1]; } renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight); pl.plW.value.x = cw; mode.view = mv; mode.seat = ms; aim(cam, canvas.width, canvas.height, photo.v); renderer.render(scene, cam);
}
/* ------------------------------------------------ state */
const state = { v: 'load', stand: null, block: -1, seat: -1, chair: -1, from: null, hover: null };
const go = (v, o = {}) => { tipHide(); hoverSet(null); Object.assign(state, o, { v }); body.dataset.view = v; trail(); grade(); dirty = true; };
const curBlock = () => BLOCKS[state.block], rc = (i) => [Math.floor(i / SEATS), i % SEATS];
const anim = []; const tween = (get, set, to, ms) => { const from = get(), o = { t: 0, ms: calm.matches ? 1 : ms, from, to, set }; for (let i = anim.length; i--;) if (anim[i].key === set.key) anim.splice(i, 1); o.key = set.key; anim.push(o); dirty = true; };
const spring = (key, u, to) => { const f = (t) => { u.value = to * (1 - Math.exp(-6.2 * t) * Math.cos(11 * t)); }; f.key = key; tween(() => 0, f, 1, 900); anim[anim.length - 1].lin = true; };
const uni = (key, u, to, ms) => { const f = (v) => { u.value = v; }; f.key = key; tween(() => u.value, f, to, ms); };
function focusBlock(bi) { seats.blocks.forEach((k, i) => { uni('r' + i, k.u.uReveal, i === bi ? 1 : 0, i === bi ? 1100 : 350); uni('d' + i, k.u.uDim, bi >= 0 && i !== bi ? 1 : 0, 500); k.u.uSel.value = -1; k.u.uHover.value = -1; uni('cl' + i, k.u.uClear, 0, 500); k.u.uPop.value = 0; }); }
function home() { go('home', { stand: null, block: -1, seat: -1, chair: -1 }); ticketClose(); focusBlock(-1); fly(homePose(), { dur: 1750 }).then((ok) => ok && seats.detail(-1)); }
function openStand(id) { go('stand', { stand: id, block: -1, seat: -1 }); ticketClose(); focusBlock(-1); const lo = cam.position.y < 60; hot(id, 1); fly(standPose(id), { dur: lo ? 1300 : 1500 }).then((ok) => { hot(id, 0, 700); if (ok) seats.detail(-1); }); }
// the stand you chose stays lit until you land in front of it
function hot(id, k, ms = 160) { uni('roof' + id, st.roofs[id].userData.uHi, k, ms); seats.blocks.forEach((b, i) => { if (b.b.stand === id) glow(i, k, ms); }); }
function glow(i, k, ms) { uni('g' + i, seats.blocks[i].u.uGlow, k, ms); uni('s' + i, st.sheets[i].material.k, k, ms); }
const blockMid = (b) => { const p = at((b.s0 + b.s1) / 2, rowD(b.rows / 2)); return V(p.x, rowY(b.rows / 2) + .5, p.z); };
function openBlock(bi) { const b = BLOCKS[bi]; seats.detail(bi); go('block', { stand: b.stand, block: bi, seat: -1, chair: -1 }); blockSun(); aimSun(false); setTimeout(() => { if (state.block === bi) focusSun(blockMid(b)); }, 90); /* two shadow maps, two frames */ ticketClose(); focusBlock(bi); glow(bi, 1, 90); fly(blockPose(b), { dur: cam.position.y > 60 ? 1800 : 1150 }).then(() => glow(bi, 0, 500)); }
// which seat the close-up photo was taken of (E3, row 9, seat 14), and where the chosen one is
const twin = (() => { const b = blockById.E3, p = seatPos(b, 8, 13), q = seatPos(b, 8, 14); p.gap = q.z - p.z; return p; })();
async function openSeat(i) {
  const b = curBlock(), [r, c] = rc(i); go('seat', { seat: i, chair: -1 }); seats.detail(state.block, true); setSeat(r, c, b.i, twin); const u = seats.blocks[state.block].u; u.uSel.value = i; u.uPop.value = 0; uni('cl' + state.block, u.uClear, 1, 620); spring('pop', u.uPop, 1); fillTicket();
  if (await fly(seatPose(b, r, c), { dur: 950 })) { snap(eye(b, r, c), $('#t-view')); ticketOpen(); }
}
function sit() { ticketClose(); const lg = state.chair >= 0, p = lg ? chairEye(CHAIRS[state.chair]) : eye(curBlock(), ...rc(state.seat)); go('view'); seats.detail(state.block, false); viewBar(); if (state.block >= 0) { const u = seats.blocks[state.block].u; uni('r' + state.block, u.uReveal, 0, 700); u.uSel.value = -1; } // the real seats come back for the real view
  fly(p, { dur: lg ? 1500 : 1350, bank: 1 }); }
function openLounge() { ticketClose(); if (state.block < 0) state.block = blockById.W4.i; go('lounge', { chair: -1 }); lounge.zf = LOUNGES[1].zc; focusBlock(-1); seats.detail(blockById.W4.i); focusSun(V(lounge.X0 + 2, lounge.FY, lounge.zf)); const far = cam.position.x > -20 || Math.abs(cam.position.z) > 40, lz = lounge.zf; // rush low over the seats, across the pitch and up to the glass
  fly(loungePose(), { dur: far ? 2300 : 1300, via: far ? V(cam.position.x > 0 ? -14 : -30, 3.4, lerp(cam.position.z, lz, .55)) : null }); }
function openChair(i) { lounge.paint(i, 1); state.chair = i; sit(); }
function back() {
  if (!$('#sheet').hidden) return sheet(false);
  const v = state.v; if (v === 'stand') home(); else if (v === 'block') openStand(state.stand); else if (v === 'seat') again(); else if (v === 'view') again(); else if (v === 'lounge') { state.seat >= 0 ? openSeat(state.seat) : home(); } else if (v === 'done') home();
}
function again() { if (state.chair >= 0) { lounge.paint(state.chair, 0); openLounge(); } else openBlock(state.block); }
/* ------------------------------------------------ hover + tip */
const tip = $('#tip'), live = $('#live'); let tipThumb = 0;
function tipShow(title, sub, price, x, y, thumb) {
  tip.querySelector('b').textContent = title; tip.querySelector('i').textContent = sub; const p = tip.querySelector('em'); p.textContent = price || ''; p.hidden = !price; tip.classList.toggle('photo', !!thumb); tip.classList.add('on');
  const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.transform = `translate(${clamp(x + 18, 10, innerWidth - w - 10)}px,${clamp(y - h - 14, 10, innerHeight - h - 10)}px)`;
}
const tipHide = () => { clearTimeout(tipThumb); tip.classList.remove('on'); };
function hoverSet(h) {
  const o = state.hover; if (o && h && o.k === h.k && o.i === h.i) return false; if (!o && !h) return false; state.hover = h; dirty = true;
  if (o) { if (o.k === 'stand') hot(o.i, 0, 260); if (o.k === 'block') glow(o.i, 0, 220); if (o.k === 'seat') seats.blocks[state.block].u.uHover.value = -1; if (o.k === 'chair' && o.i !== state.chair) lounge.paint(o.i, 0); }
  if (h) { if (h.k === 'stand') hot(h.i, 1, 180); if (h.k === 'block') glow(h.i, 1, 150); if (h.k === 'seat') seats.blocks[state.block].u.uHover.value = h.i; if (h.k === 'chair') lounge.paint(h.i, 1); }
  document.querySelectorAll('[data-stand]').forEach((e) => e.classList.toggle('hot', !!h && h.k === 'stand' && h.i === e.dataset.stand)); document.querySelectorAll('#map path').forEach((e) => e.classList.toggle('hot', !!h && h.k === 'block' && +e.dataset.b === h.i));
  canvas.style.cursor = h && !(h.k === 'seat' && h.taken) && !(h.k === 'chair' && h.taken) ? 'pointer' : state.v === 'home' || state.v === 'view' ? 'grab' : 'default'; return true;
}
const ray = new THREE.Raycaster(), nd = new THREE.Vector2();
function probe(x, y) {
  nd.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2); ray.setFromCamera(nd, cam); const v = state.v;
  if (v === 'home') { const h = ray.intersectObjects(st.proxies)[0]; return h ? { k: 'stand', i: h.object.userData.stand } : null; }
  if (v === 'stand') { const h = ray.intersectObjects(st.blockPick)[0]; return h ? { k: 'block', i: h.object.userData.block.i } : null; }
  if (v === 'block') { const i = seats.pick(state.block, ray); if (i >= 0) return { k: 'seat', i, taken: !!seats.blocks[state.block].taken[i] }; const h = ray.intersectObjects(st.blockPick)[0]; return h && h.object.userData.block.i !== state.block ? { k: 'block', i: h.object.userData.block.i } : null; }
  if (v === 'lounge') { const h = ray.intersectObject(lounge.chairs)[0]; return h ? { k: 'chair', i: h.instanceId, taken: CHAIRS[h.instanceId].taken } : null; }
  return null;
}
function describe(h, x, y, fresh) {
  if (!h) return tipHide();
  if (h.k === 'stand') { const s = STANDS[h.i], n = seats.blocks.filter((k) => k.b.stand === h.i).reduce((a, k) => a + k.free, 0); tipShow(s.name, n.toLocaleString('en-IN') + ' seats free', 'from ' + inr(s.price), x, y); }
  if (h.k === 'block') { const k = seats.blocks[h.i]; tipShow('Block ' + k.b.id, k.free + ' seats free', inr(k.b.price), x, y); }
  if (h.k === 'seat') {
    const [r, c] = rc(h.i), b = curBlock(); tipShow(h.taken ? 'Taken' : `Row ${r + 1}, seat ${c + 1}`, h.taken ? `Row ${r + 1}, seat ${c + 1}` : 'Block ' + b.id, h.taken ? '' : inr(b.price), x, y, !h.taken && tip.dataset.for === h.i + '-' + b.id);
    if (fresh) { live.textContent = `Row ${r + 1}, seat ${c + 1}, ${h.taken ? 'taken' : inr(b.price)}`; clearTimeout(tipThumb); if (!h.taken) tipThumb = setTimeout(() => { if (state.hover !== h || flight) return; snap(eye(b, r, c), $('#tip canvas')); tip.dataset.for = h.i + '-' + b.id; tipShow(`Row ${r + 1}, seat ${c + 1}`, 'Block ' + b.id, inr(b.price), last.x, last.y, true); }, 110); }
  }
  if (h.k === 'chair') { const k = CHAIRS[h.i]; tipShow(h.taken ? 'Taken' : `Seat ${k.r * 8 + k.c + 1}`, `${k.L.name}, ${k.r ? 'back' : 'front'} row`, h.taken ? '' : inr(LOUNGE_PRICE), x, y); }
}
const last = { x: 0, y: 0, moved: false, input: 0 }, touches = new Map(); let pinch = 0; const drag = { on: false, x: 0, y: 0, d: 0, t: 0 };
canvas.addEventListener('pointermove', (e) => {
  last.input = performance.now(); if (touches.has(e.pointerId)) { touches.set(e.pointerId, e); if (touches.size === 2) { const [a, b] = [...touches.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); if (pinch) scroll((d - pinch) / 210, (a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2); pinch = d; drag.d = 99; return; } }
  last.x = e.clientX; last.y = e.clientY; par.tx = (e.clientX / innerWidth) * 2 - 1; par.ty = (e.clientY / innerHeight) * 2 - 1;
  if (drag.on) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y, n = performance.now(); drag.d += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; if (state.v === 'home') { const k = -dx * .0032 * (Math.abs(orbit.a) > .42 ? .3 : 1); orbit.a += k; orbit.va = k / Math.max(8, n - drag.t); drag.t = n; dirty = true; } if (state.v === 'stand') { const k = -dx * T2(cam.fov) * 2 * 66 / innerHeight; pan.to += k; pan.vel = k / Math.max(8, n - drag.t); drag.t = n; dirty = true; } if (state.v === 'view') { const k = cam.fov / innerHeight * .0175; orbit.x += dx * k; orbit.y += dy * k; dirty = true; } if (drag.d > 6) { tipHide(); canvas.style.cursor = 'grabbing'; return; } }
  last.moved = last.hot = e.pointerType !== 'touch';
});
canvas.addEventListener('pointerdown', (e) => { drag.on = true; drag.d = 0; drag.x = e.clientX; drag.y = e.clientY; drag.t = performance.now(); orbit.va = pan.vel = 0; last.input = drag.t; if (e.pointerType === 'touch') { touches.set(e.pointerId, e); pinch = 0; } canvas.setPointerCapture(e.pointerId); });
const lift = (e) => { touches.delete(e.pointerId); pinch = 0; }; canvas.addEventListener('pointercancel', (e) => { drag.on = false; lift(e); });
canvas.addEventListener('pointerup', (e) => { lift(e); if (touches.size) return; drag.on = false; if (drag.d > 8 || flight || !ready) return; if (performance.now() - drag.t > 60) orbit.va = pan.vel = 0; const h = probe(e.clientX, e.clientY); if (h) act(h); });
canvas.addEventListener('pointerleave', () => { last.moved = last.hot = false; tipHide(); hoverSet(null); });
function act(h) { if (h.k === 'stand') openStand(h.i); else if (h.k === 'block') openBlock(h.i); else if (h.taken) { hoverSet(h); describe(h, last.x, last.y, true); } else if (h.k === 'seat') openSeat(h.i); else if (h.k === 'chair') openChair(h.i); }
addEventListener('keydown', (e) => { last.input = performance.now();
  if (ready && !e.target.closest?.('input,dialog') && (e.key === '+' || e.key === '=' || e.key === '-')) { scroll(e.key === '-' ? -.34 : .34, innerWidth / 2, innerHeight / 2); return; }
  if (!ready || e.target.closest?.('input,dialog')) return; if (e.key === 'Escape') { back(); return; }
  const D = { ArrowLeft: [0, 1], ArrowRight: [0, -1], ArrowUp: [1, 0], ArrowDown: [-1, 0] }[e.key];
  if (state.v === 'block' && D && !flight) { e.preventDefault(); const b = curBlock(), [r, c] = state.hover?.k === 'seat' ? rc(state.hover.i) : [4, 14], i = clamp(r + D[0], 0, b.rows - 1) * SEATS + clamp(c + D[1], 0, SEATS - 1), h = { k: 'seat', i, taken: !!seats.blocks[state.block].taken[i] }, p = seatPos(b, ...rc(i)), q = V(p.x, p.y + 1, p.z).project(cam); last.x = (q.x + 1) / 2 * innerWidth; last.y = (1 - q.y) / 2 * innerHeight; hoverSet(h); describe(h, last.x, last.y, true); }
  if (state.v === 'view' && D) { e.preventDefault(); orbit.x -= D[1] * -.06; orbit.y += D[0] * .05; dirty = true; }
  if (e.key === 'Enter' && state.v === 'block' && state.hover?.k === 'seat' && !state.hover.taken && !e.target.closest('button,path')) openSeat(state.hover.i);
});
/* ------------------------------------------------ ticket */
const tk = $('#ticket'); const set = (id, v) => { $(id).textContent = v; };
function bars(el, seed) { let x = 0, d = '', a = seed * 9301 + 49297; while (x < 96) { a = (a * 9301 + 49297) % 233280; const w = 1 + (a % 4), g = 1 + ((a >> 3) % 3); d += `M0 ${x}h40v${w}h-40z`; x += w + g; } el.innerHTML = `<path d="${d}"/>`; }
function fillTicket() {
  const b = curBlock(), [r, c] = rc(state.seat), s = STANDS[b.stand]; set('#t-stand', s.name); set('#t-block', 'Block ' + b.id); set('#t-row', r + 1); set('#t-seat', c + 1); set('#t-gate', s.gate.replace('Gate ', '')); set('#t-price', inr(b.price)); set('#t-up', `Upgrade to a lounge, +${inr(LOUNGE_PRICE - b.price)}`); set('#v-price', inr(LOUNGE_PRICE)); bars($('#t-bar'), state.block * 600 + state.seat); bars($('#v-bar'), 77);
}
function ticketOpen() { clearTimeout(tk.t); tk.inert = false; tk.hidden = false; tk.classList.remove('flip', 'done'); sides(); requestAnimationFrame(() => requestAnimationFrame(() => tk.classList.add('on'))); setTimeout(() => { if (state.v === 'seat') $('#t-ok').focus({ preventScroll: true }); }, 60); }
function ticketClose() { shade(0); if (tk.hidden) return; tk.classList.remove('on', 'flip'); sides(); clearTimeout(tk.t); tk.inert = true; tk.t = setTimeout(() => { tk.hidden = true; }, calm.matches ? 0 : 260); }
const shade = (on) => $('#shade').classList.toggle('on', !!on);
function sides() { const f = tk.classList.contains('flip'); $('.face.front').inert = f; $('.face.rear').inert = !f; }
$('#t-up').onclick = () => { const k = CHAIRS[3 + 16]; snap({ p: V(k.x - 2.6, k.y + 1.75, k.z + .8), t: V(-20, 1.5, 0) }, $('#v-view'), 66); tk.classList.add('flip'); shade(1); sides(); $('#v-go').focus({ preventScroll: true }); };
$('#v-keep').onclick = () => { tk.classList.remove('flip'); shade(0); sides(); $('#t-up').focus({ preventScroll: true }); };
$('#v-go').onclick = openLounge; $('#t-look').onclick = sit; $('#t-back').onclick = again; $('#t-ok').onclick = confirm; $('#b-ok').onclick = confirm; $('#b-back').onclick = again;
function viewBar() { const lg = state.chair >= 0, k = CHAIRS[state.chair]; if (lg) { set('#b-title', `Seat ${k.r * 8 + k.c + 1}`); set('#b-sub', `${k.L.name}, ${k.r ? 'back' : 'front'} row`); set('#b-price', inr(LOUNGE_PRICE)); } else { const [r, c] = rc(state.seat), b = curBlock(); set('#b-title', `Row ${r + 1}, seat ${c + 1}`); set('#b-sub', 'Block ' + b.id); set('#b-price', inr(b.price)); } }
// the card leans towards the pointer and catches the light
const lean = { x: 0, y: 0, on: null }; addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; last.input = performance.now(); par.tx = (e.clientX / innerWidth) * 2 - 1; par.ty = (e.clientY / innerHeight) * 2 - 1; });
function tiltCard(dt) { const c = state.v === 'seat' ? tk : state.v === 'done' ? $('#done') : null; if (!c || calm.matches) return; const s = Math.sin(clock * .8), tx = coarse ? s : par.tx, ty = coarse ? Math.cos(clock * .6) * .5 : par.ty, k = 1 - Math.exp(-dt / 140); lean.x += (tx - lean.x) * k; lean.y += (ty - lean.y) * k; c.style.setProperty('--ry', (lean.x * 9).toFixed(2) + 'deg'); c.style.setProperty('--rx', (-lean.y * 7).toFixed(2) + 'deg'); c.style.setProperty('--gx', (lean.x * .9 + .5).toFixed(3)); }
let zoomOn = false; function zoomBar() { const on = !flight && zoom.v > .02 && zoom.v < .995 && zoom.to > 0 && (state.v === 'home' || state.v === 'stand'); if (on !== zoomOn) $('#zoom').classList.toggle('on', (zoomOn = on)); if (on) $('#zoom').style.setProperty('--z', zoom.v.toFixed(3)); }
let final = null;
function confirm() {
  const lg = state.chair >= 0, k = CHAIRS[state.chair], b = curBlock(), [r, c] = rc(Math.max(0, state.seat));
  final = lg ? { a: k.L.name, s: 'West block, lounge level', f: [['Row', k.r ? 'Back' : 'Front'], ['Seat', k.r * 8 + k.c + 1], ['Gate', 4]], p: LOUNGE_PRICE, pose: chairEye(k), n: 9000 + state.chair, lg } : { a: 'Block ' + b.id, s: STANDS[b.stand].name, f: [['Row', r + 1], ['Seat', c + 1], ['Gate', STANDS[b.stand].gate.replace('Gate ', '')]], p: b.price, pose: eye(b, r, c), n: state.block * 600 + state.seat };
  ticketClose(); go('done'); const cv = $('#d-view'); snap(final.pose, cv); set('#d-a', final.a); set('#d-s', final.s); $('#d-f').innerHTML = final.f.map(([a, v]) => `<div><dt>${a}</dt><dd>${v}</dd></div>`).join(''); set('#d-p', inr(final.p)); bars($('#d-bar'), final.n); $('#done').hidden = false; $('#done').classList.toggle('lg', !!lg); $('#d-save').focus({ preventScroll: true });
  fly(homePose(), { dur: 2600, via: V(cur.p.x * .5 - 20, 90, cur.p.z * .5), bank: 1 }).then(() => { if (lg) lounge.paint(state.chair, 0); });
}
$('#d-new').onclick = home;
$('#d-save').onclick = () => {
  const c = document.createElement('canvas'); c.width = 1500; c.height = 600; const g = c.getContext('2d'), F = (w, s, st = 100) => { g.font = `${w} ${s}px "Anek Telugu"`; }; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(0, 0, 1500, 600, 36); g.fill(); g.save(); g.beginPath(); g.roundRect(0, 0, 640, 600, [36, 0, 0, 36]); g.clip(); const v = $('#d-view'), s = 600 / v.height; g.drawImage(v, 320 - v.width * s / 2, 0, v.width * s, 600); g.restore();
  g.fillStyle = '#1e2a78'; F(500, 30); g.fillText('Gachibowli Stadium, Hyderabad', 690, 84); F(800, 92); g.fillText(final.a, 686, 190); F(500, 34); g.fillText(final.s, 690, 240); final.f.forEach(([a, t], i) => { F(500, 28); g.fillText(a, 690 + i * 190, 340); F(800, 66); g.fillText(String(t), 688 + i * 190, 408); }); F(500, 25); g.fillText('Sample ticket from a concept site.', 690, 512); g.fillText('Not valid for entry.', 690, 544); F(800, 60); g.textAlign = 'center'; g.fillText(inr(final.p), 1362, 540); g.textAlign = 'left';
  g.setLineDash([4, 14]); g.lineWidth = 4; g.lineCap = 'round'; g.strokeStyle = '#1e2a78'; g.beginPath(); g.moveTo(1225, 24); g.lineTo(1225, 576); g.stroke(); const p = new Path2D($('#d-bar path').getAttribute('d')); g.translate(1290, 70); g.scale(3.6, 3.6); g.fill(p);
  c.toBlob((b) => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = `gachibowli-${final.a.replace(/\W+/g, '-').toLowerCase()}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); });
};
/* ------------------------------------------------ chrome */
function trail() {
  const n = $('#trail'), v = state.v, items = []; $('#done').hidden = v !== 'done'; if (v !== 'home' && v !== 'done') items.push(['Stadium', home]); if (state.stand && ['stand', 'block', 'seat', 'view'].includes(v) && state.chair < 0) items.push([STANDS[state.stand].name, () => openStand(state.stand)]); if (state.block >= 0 && ['block', 'seat', 'view'].includes(v) && state.chair < 0) items.push(['Block ' + curBlock().id, () => openBlock(state.block)]); if (v === 'lounge' || (v === 'view' && state.chair >= 0)) items.push(['Lounges', openLounge]); if (v === 'seat' || v === 'view') items.push([state.chair >= 0 ? 'Seat ' + (state.chair % 16 + 1) : 'Seat ' + (rc(state.seat)[1] + 1)]);
  n.replaceChildren(...items.map(([t, f], i) => { const b = document.createElement(i < items.length - 1 ? 'button' : 'span'); b.textContent = t; if (i < items.length - 1) b.onclick = f; else b.setAttribute('aria-current', 'step'); return b; }));
  document.querySelectorAll('#map path').forEach((e) => { const b = BLOCKS[+e.dataset.b]; e.classList.toggle('on', +e.dataset.b === state.block && v !== 'lounge'); e.classList.toggle('st', b.stand === state.stand); });
  set('#hint', { stand: 'Pick a block', block: coarse ? 'Tap a white seat' : 'White seats are free. Pick one to see its view.', lounge: 'Pick a leather seat', view: 'Drag to look around' }[v] || '');
}
function buildMap() {
  const f = (s, d) => { const p = at(s, d); return `${p.x.toFixed(1)} ${p.z.toFixed(1)}`; }; let h = '<rect x="-34" y="-52.5" width="68" height="105" rx="1"/>';
  for (const b of BLOCKS) { const a = b.s0 + .8, z = b.s1 - .8, e = b.rows * 1.45 + 6, n = 5, o = [], i_ = []; for (let i = 0; i <= n; i++) { const s = a + (z - a) * i / n; o.push(f(s, e)); i_.unshift(f(s, 1)); } h += `<path tabindex="0" role="button" aria-label="Block ${b.id}, ${inr(b.price)}" data-b="${b.i}" d="M${o.join('L')}L${i_.join('L')}Z"/>`; }
  const m = $('#map svg'); m.innerHTML = h; const pick = (e) => { const p = e.target.closest('path'); if (p) openBlock(+p.dataset.b); }; m.addEventListener('click', pick); m.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); pick(e); } });
}
if (coarse) $('#intro p').textContent = 'Tap a stand, or pinch to fly in.';
document.querySelectorAll('[data-stand]').forEach((e) => { const i = e.dataset.stand; e.onclick = () => (i === 'L' ? openLounge() : openStand(i)); const on = () => { if (ready && state.v === 'home') hoverSet(i === 'L' ? { k: 'stand', i: 'W' } : { k: 'stand', i }); }; e.onpointerenter = on; e.onfocus = on; e.onpointerleave = e.onblur = () => { if (state.v === 'home') hoverSet(null); }; });
$('#lights').onclick = () => setNight(!night); $('#brand').onclick = (e) => { e.preventDefault(); if (ready) home(); };
let opener = null; function sheet(on) { const s = $('#sheet'); if (on) { opener = document.activeElement; s.hidden = false; s.scrollTop = 0; requestAnimationFrame(() => s.classList.add('on')); $('#s-close').focus(); } else { s.classList.remove('on'); setTimeout(() => { s.hidden = true; }, calm.matches ? 0 : 320); opener?.focus(); } }
$('#about').onclick = () => sheet(true); $('#s-close').onclick = () => sheet(false); $('#s-pick').onclick = () => { sheet(false); if (state.v !== 'home') home(); };
/* ------------------------------------------------ loop: draws only when something changed */
let resized = false;
function size() { resized = true; renderer.setSize(innerWidth, innerHeight, false); cam.aspect = aspect(); dirty = true; if (!ready || flight) return; const v = state.v, p = v === 'home' ? homePose() : v === 'stand' ? standPose(state.stand) : v === 'block' ? blockPose(curBlock()) : v === 'lounge' ? loungePose() : null; if (p) { cur.p.copy(p.p); cur.t.copy(p.t); cur.f = p.f; } }
addEventListener('resize', size);
let then = 0, slow = 0, fast = 0, rest = 0; const stats = (window.__stats = { frames: 0, ms: [], get dpr() { return dpr; }, get move() { return moveDpr; }, info: renderer.info });
function setDpr(v) { v = clamp(v, .8, maxDpr); if (Math.abs(v - dpr) < .01) return; dpr = v; renderer.setPixelRatio(dpr); renderer.setSize(innerWidth, innerHeight, false); dirty = true; }
let moveDpr = maxDpr, lastDraw = 0;
// when only the idle drift is running, 60 a second is plenty
const calmFrame = (now) => { if (!resized && !flight && !anim.length && !drag.on && now - last.input > 400 && now - lastDraw < 14.5) return true; dtAdd = Math.min(50, now - lastDraw); lastDraw = now; resized = false; return false; }; let dtAdd = 16;
function frame(now) {
  requestAnimationFrame(frame); const raw = now - then; then = now; if (!ready) return; if (calmFrame(now)) return; const dt = dtAdd;
  for (let i = anim.length; i--;) { const a = anim[i]; a.t = Math.min(1, a.t + dt / a.ms); a.set(lerp(a.from, a.to, a.lin ? a.t : 1 - Math.pow(1 - a.t, 3))); dirty = true; if (a.t >= 1) anim.splice(i, 1); }
  placeCam(dt); tiltCard(dt); zoomBar();
  if (last.moved && !flight && !drag.on) { last.moved = false; const h = probe(last.x, last.y), fresh = hoverSet(h); describe(h || null, last.x, last.y, fresh); }
  // sharp when still, lighter while moving if the GPU needs it
  if (!dirty) { if (rest < 20 && ++rest === 14 && dpr < maxDpr) { setDpr(maxDpr); dirty = false; draw(); } return; }
  const cont = rest === 0; if (cont) setDpr(moveDpr); rest = 0; dirty = false; draw();
  if (cont && raw < 200) { stats.ms.push(raw); if (stats.ms.length > 600) stats.ms.shift(); if (raw > 21) { slow++; fast = 0; } else if (++fast > 30) { slow = 0; if (fast > 110 && raw < 11 && moveDpr < maxDpr) { moveDpr = Math.min(maxDpr, moveDpr * 1.1); fast = 31; } } if (slow > 9 && moveDpr > .85) { moveDpr = Math.max(.8, dpr * .82); slow = 0; } }
}
/* ------------------------------------------------ start */
(async () => {
  const bar = $('#load i'), step = async (p, t) => { (window.__marks ||= []).push([t, Math.round(performance.now())]); bar.style.transform = `scaleX(${p})`; set('#load p', t); await wait(); };
  await step(.08, 'Marking out the pitch'); await Promise.race([Promise.all([document.fonts.load('700 40px "Anek Telugu"', 'Gachibowli'), document.fonts.load('700 40px "Anek Telugu"', 'గచ్చిబౌలి')]), new Promise((r) => setTimeout(r, 2500))]).catch(() => {});
  const logo = $('#brand img'); await Promise.all([logo.decode().catch(() => {}), loadGen(), useSet(false, HQ)]);
  let li = logo; try { const t = document.createElement('canvas').getContext('2d'); t.drawImage(logo, 0, 0, 4, 4); t.getImageData(0, 0, 1, 1); } catch { li = null; }
  st = buildStadium(HQ, li); scene.add(st.root); await step(.35, 'Raising the roof'); seats = buildSeats(); scene.add(seats.root); await step(.55, 'Bolting down the seats'); lounge = buildLounge(); scene.add(lounge.root); await step(.65, 'Planting the trees'); world = buildWorld(HQ); scene.add(world.root); sky = buildSky(); scene.add(sky.m); await step(.85, 'Turning on the lights');
  for (const id in st.roofs) { const m = st.roofs[id]; m.userData.uHi = { value: 0 }; const f = m.onBeforeCompile; m.onBeforeCompile = (sh) => { const keep = m.userData.uHi; f(sh); sh.uniforms.uHi = m.userData.uHi = keep; }; }
  st.sheets = st.blockPick.map((m) => { const g = new THREE.Mesh(m.geometry, glowMat()); g.renderOrder = 1; g.onBeforeRender = () => {}; const k = g.material.k; let val = 0; Object.defineProperty(k, 'value', { get: () => val, set: (x) => { val = x; g.visible = x > .003; } }); g.visible = false; st.root.add(g); return g; });
  const rails = []; scene.traverse((o) => { if (o.material?.userData?.rail === true) rails.push(o); }); dress(scene); size(); buildMap(); const h = homePose(); go('home'); setNight(false);
  const a0 = V(0, 0, 0).copy(h.p).sub(h.t).applyAxisAngle(UP, .5).multiplyScalar(1.75); cur.p.copy(h.t).add(a0); cur.t.copy(h.t); cur.f = h.f; placeCam(0); seats.detail(blockById.E3.i, true); scene.traverse((o) => { if (o.material?.transparent) o.material.forceSinglePass = true; }); const compiled = renderer.compileAsync(scene, cam).catch(() => {}); /* the driver builds shaders side by side while we go on */ bakeDepth(renderer, scene, [...rails, sky.m, st.flame, ...st.sheets, ...st.root.children.filter((o) => o.isSprite), lounge.glass]); setGrade('home', 1); stepGrade(0, true);
  scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) { o.updateMatrixWorld(); o.matrixAutoUpdate = false; } });
  __marks.push(['env', Math.round(performance.now())]); await compiled; for (const t = performance.now(); performance.now() - t < 9000 && !renderer.info.programs.every((p) => p.isReady());) await new Promise((r) => setTimeout(r, 20)); __marks.push(['compiled', Math.round(performance.now())]); seats.detail(1, true); lounge.near(true); aim(cam, canvas.width, canvas.height); st.sheets[0].material.k.value = 1; world.belt.visible = true; renderer.render(scene, cam); world.belt.visible = false; st.sheets[0].material.k.value = 0; if (HQ) { vpWas.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); motionBlur(renderer, cam, vpWas, 60, 16); } seats.detail(-1); renderer.render(scene, cam); await step(1, 'Ready');
  ready = true; setTimeout(more, 400); body.classList.add('ready'); then = performance.now(); requestAnimationFrame(frame);
  const q = new URLSearchParams(location.hash.slice(1)); if (q.has('night')) setNight(true);
  const b = blockById[q.get('block')]; if (b) openBlock(b.i); else last.input = performance.now(), fly(h, { dur: 2300, via: cur.p.clone().lerp(h.p, .5).add(V(-30, 20, -40)), bank: 1 });
})();
window.__app = { state, openStand, openBlock, openSeat, openLounge, openChair, home, setNight, sit, confirm, cam, scene, cur, get seats() { return seats; }, get flight() { return flight; }, zoom, pan, eff, photo, pl, last, scroll, get renderer() { return renderer; }, aim, eye, seatPose, focusSun, get lounge() { return lounge; } };
