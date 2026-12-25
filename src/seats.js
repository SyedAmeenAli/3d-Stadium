import * as THREE from 'three';
import { BLOCKS, SEATS, seatPos, rng, S, SZ } from './geo.js';
import { HI, MID, LOW } from './seatgeo.js';
import AO from './gen/ao.json';
const withAO = (g, b64) => { const s = atob(b64), a = new Float32Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i) / 255; g.setAttribute('ao', new THREE.BufferAttribute(a, 1)); return g; };
const lin = (h) => new THREE.Color(h);
export function buildSeats() {
  const root = new THREE.Group(), lo = withAO(LOW(), AO.LOW), hi = withAO(HI(), AO.HI), mid = withAO(MID(), AO.MID), X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(), m = new THREE.Matrix4();
  const PAL = { gen: ['#c4101f', '#1d49b8'], west: ['#0d5a37', '#f0b000'], club: ['#f2ae00', '#f2ae00'] };
  const shared = { uAvail: { value: lin('#b9bdd2') }, uPick: { value: lin('#ff7a00') }, uTime: { value: 0 } };
  const blocks = BLOCKS.map((b, bi) => {
    const R = rng(7000 + bi * 91), n = b.rows * SEATS, mat = new THREE.MeshStandardMaterial({ roughness: .36, envMapIntensity: 1, side: THREE.DoubleSide });
    const pal = PAL[b.club ? 'club' : b.stand === 'W' ? 'west' : 'gen'];
    const u = { uIdx: { value: bi }, uReveal: { value: 0 }, uHover: { value: -1 }, uSel: { value: -1 }, uGlow: { value: 0 }, uDim: { value: 0 }, uClear: { value: 0 }, uPop: { value: 0 }, uFine: { value: 0 }, uA: { value: lin(pal[0]) }, uB: { value: lin(pal[1]) }, ...shared };
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        uniform vec4 plSa, plSb; uniform float uIdx; varying vec4 vCan; attribute float ao, kind; attribute vec3 seat; varying float vAo, vKind, vDeep, vSeed, vKeep; varying vec2 vSt; varying vec3 vCol;
        uniform float uReveal,uGlow,uDim,uClear,uPop; uniform int uHover,uSel; uniform vec3 uA,uB,uAvail,uPick;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        vAo = ao; vKind = kind; vSt = uv; vSeed = fract(seat.z * 57.31); vDeep = seat.y;
        float taken = step(.5, seat.x);
        vec3 base = mix(uA, uB, step(.5, seat.z)); base *= .86 + .28 * vSeed;
        float w = uReveal * 1.45 - seat.y, k = smoothstep(0., .16, w), flash = smoothstep(0., .10, w) * (1. - smoothstep(.12, .42, w));
        vec3 free = uAvail * (.93 + .1 * vSeed), sc = mix(base, mix(free, uA * .55, taken * (1. - uClear)), k);
        sc = mix(sc, uPick, flash);
        sc = mix(sc, uPick * (.8 + .3 * vSeed), uGlow * .9);
        sc *= 1. - uDim * .22;
        if (gl_InstanceID == uHover) sc = mix(sc, taken > .5 ? base : uPick, .95);
        if (gl_InstanceID == uSel) { sc = uPick; transformed *= 1. + uPop * .05; transformed.y += uPop * .07; }
        transformed.y += flash * .09; vKeep = clamp(max(k, flash) + (gl_InstanceID == uHover || gl_InstanceID == uSel ? 1. : 0.), 0., 1.) + (gl_InstanceID == uHover && gl_InstanceID != uSel ? 1. : 0.);
        { float r0 = float(gl_InstanceID / 28) - plSa.y, c0 = float(gl_InstanceID % 28) - plSa.x; vCan = abs(plSa.z - uIdx) < .5 ? vec4(plSb.xyz + vec3(r0 * .8 - transformed.z, r0 * .42 + transformed.y, c0 * plSb.w + transformed.x), gl_InstanceID == uSel ? 2. : 1.) : vec4(0., 0., 0., -1.); }
        vCol = sc;`);
      sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying float vAo, vKind, vDeep, vSeed, vKeep; varying vec2 vSt; varying vec3 vCol; varying vec4 vCan; uniform float uFine;
        vec3 bounce(float a, vec3 c){ vec3 x = 2.0404*c-.3324, y = -4.7951*c+.6417, z = 2.7552*c+.6903; return max(vec3(a), ((x*a+y)*a+z)*a); }
        float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
        float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }`)
        .replace('#include <map_fragment>', `
        plLive = vKeep; plCan = vCan; plPick = step(1.5, vCan.w); vec3 pc = vCol; float metal = 0., rough0 = .36;
        if (vKind > 1.5) { pc = vec3(.30,.31,.32); metal = .55; rough0 = .45; }
        else if (uFine > .001) {
          vec2 q = vSt * vec2(4.6, 9.) + vSeed * 37.; float n = vn(q*2.) * .6 + vn(q*7.) * .4, d = vn(q*.8+9.);
          pc *= 1. - uFine * .16 * n; pc = mix(pc, vec3(.62,.55,.46), uFine * .13 * smoothstep(.55,.95,d) * smoothstep(.5,.1,vSt.y)); rough0 += uFine * (.22 * n - .06);
          vec2 e = (vSt - vec2(.5,.875)) * vec2(1., 1.55); vec2 bx = abs(e) - vec2(.115,.030); float r = length(max(bx,0.)) - .012; // number plate
          if (vKind < .5) { float p = 1. - smoothstep(0., .006, r); pc = mix(pc, vec3(.80,.81,.80), p * uFine); float t = step(.38, h21(floor(vSt*vec2(74.,64.)+vSeed*90.))) * step(abs(e.x), .07) * step(abs(e.y), .022); pc = mix(pc, vec3(.05), t * p * uFine); }
          vec2 s = vec2((vSt.x-.5), (vSt.y-.305)*2.); float sl = max(abs(s.x)-.055, abs(s.y)-.008); if (vKind < .5) pc *= mix(1., .12, (1.-smoothstep(0.,.006,sl))*uFine); // drain slot
        }
        diffuseColor.rgb = pc;`)
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        { float ch = max(vCol.r, max(vCol.g, vCol.b)) - min(vCol.r, min(vCol.g, vCol.b)), l = dot(gl_FragColor.rgb, vec3(.3, .59, .11)); gl_FragColor.rgb = mix(gl_FragColor.rgb, l * vec3(1.03, 1., .965), .8 * min(vKeep, 1.) * (1. - smoothstep(.08, .22, ch))); } // white plastic stays white in the shade`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough0;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;')
        .replace('#include <aomap_fragment>', `
        float sky = mix(1., .50, smoothstep(.2, 1., vDeep)); vec3 ab = bounce(clamp(vAo * 1.12, 0., 1.), diffuseColor.rgb);
        reflectedLight.indirectDiffuse *= ab * sky; reflectedLight.indirectSpecular *= clamp(vAo * 1.5 - .12, 0., 1.) * sky;
        reflectedLight.directDiffuse *= mix(mix(.45, 1., vAo), 1., uFine); reflectedLight.directSpecular *= mix(.55, 1., uFine);`);
    };
    mat.customProgramCacheKey = () => 'seat4';
    const im = new THREE.InstancedMesh(lo, mat, n), taken = new Uint8Array(n), at3 = new Float32Array(n * 3);
    const dens = .16 + R() * .3; let run = 0;
    for (let r = 0; r < b.rows; r++) for (let c = 0; c < SEATS; c++) {
      const i = r * SEATS + c, p = seatPos(b, r, c); Z.set(-p.nx, 0, -p.nz); X.crossVectors(Y, Z); m.makeBasis(X, Y, Z).setPosition(p.x, p.y, p.z); im.setMatrixAt(i, m);
      if (run > 0) { run--; taken[i] = 1; } else if (R() < dens * .42) { taken[i] = 1; run = (R() * 4) | 0; }
      const pat = b.stand === 'W' ? (r % 5 === 4 ? 1 : 0) : R() < .05 ? 1 : 0;
      at3.set([taken[i], r / (b.rows - 1), pat * .5 + R() * .49], i * 3);
    }
    const sa = new THREE.InstancedBufferAttribute(at3, 3); im.userData.sa = sa; im.receiveShadow = true; im.castShadow = false; im.computeBoundingSphere(); root.add(im);
    return { b, im, u, taken, free: n - taken.reduce((a, v) => a + v, 0) };
  });
  // per-block instance data has to live on the geometry, so every block owns a light copy that shares all vertex buffers
  const copy = (g, sa) => { const c = new THREE.BufferGeometry(); for (const k in g.attributes) c.setAttribute(k, g.attributes[k]); c.setIndex(g.index); c.setAttribute('seat', sa); g.boundingSphere || g.computeBoundingSphere(); c.boundingSphere = g.boundingSphere; return c; };
  blocks.forEach((k) => { const sa = k.im.userData.sa; k.lod = [copy(lo, sa), copy(mid, sa), copy(hi, sa)]; k.im.geometry = k.lod[0]; });
  const pg = new THREE.BoxGeometry(.5, .52, .5).translate(0, .6, -.04), proxy = new THREE.Mesh(pg);
  return {
    root, blocks, shared,
    detail(bi, near = false) { blocks.forEach((k, i) => { const d = bi < 0 ? 9 : Math.abs(i - bi), l = d === 0 ? (near ? 2 : 1) : d === 1 ? 1 : 0; k.im.geometry = k.lod[l]; k.im.castShadow = l > 0; k.u.uFine.value = l > 0 ? 1 : 0; }); },
    pick(bi, ray) {
      const k = blocks[bi], out = []; let best = null; proxy.matrixAutoUpdate = false;
      for (let i = 0; i < k.im.count; i++) { k.im.getMatrixAt(i, m); proxy.matrixWorld.copy(m); proxy.raycast(ray, out); for (const h of out) if (!best || h.distance < best.d) best = { d: h.distance, i }; out.length = 0; }
      return best ? best.i : -1;
    },
  };
}
