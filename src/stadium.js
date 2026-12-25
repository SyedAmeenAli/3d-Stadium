import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { at, ribbon, S, SZ, NOTCH, ROWS, WROWS, D0, Y0, ROW_D, ROW_H, rowD, rowY, BLOCKS, AISLE, TOTAL, blockById } from './geo.js';
import * as T from './tex.js';
import { GEN, grassDetail } from './gen.js';
const M = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
export const box = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const beam = (d0, y0, d1, y1, t) => { const L = Math.hypot(d1 - d0, y1 - y0); return new THREE.BoxGeometry(L, t, t).rotateZ(Math.atan2(y1 - y0, d1 - d0)).translate((d0 + d1) / 2, (y0 + y1) / 2, 0); };
import AOT from './gen/ao.json';
const stepAO = (d, y) => { const r = Math.floor((d - D0) / ROW_D + 1e-4), f = (d - D0) / ROW_D - r, t = AOT.tread, x = Math.min(4.999, Math.max(0, f * 5)), i = x | 0; return .35 + 1.5 * (t[i] + (t[i + 1] - t[i]) * (x - i)); };
export const deepAO = (d) => 1 - 0.5 * THREE.MathUtils.smoothstep(d, 0, 17);
const ROOF_TOP = [[2, 16.3], [13, 15.7], [32, 11.3]];

export function buildStadium(q, logoImg) {
  const root = new THREE.Group(), night = [], roofs = {}, proxies = [], blockPick = [];
  const mesh = (g, m, cast = true, rec = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = rec; root.add(o); return o; };
  // field
  const f = mesh(fieldGeo(), grassDetail(M({ map: T.field(q), roughness: 0.95 })), false); f.position.y = 0.05; f.renderOrder = 1;
  // bowl
  const conc = M({ map: GEN.concrete, color: new THREE.Color(.62, .62, .62), vertexColors: true });
  const steps = (rows, end) => { const p = [[0, 0], [0, Y0]]; for (let r = 0; r < rows; r++) { p.push([D0 + r * ROW_D, rowY(r)]); if (r < rows - 1) p.push([D0 + r * ROW_D + ROW_D, rowY(r)]); p[p.length - 1]; } return p.concat(end); };
  const prof = (rows, end) => { const p = [[0, 0], [0, Y0], [D0 - ROW_D * 0 , Y0]]; for (let r = 0; r < rows; r++) { for (const f of [.2, .4, .6, .8]) p.push([rowD(r) + ROW_D * f, rowY(r)]); p.push([rowD(r) + ROW_D, rowY(r)]); p.push([rowD(r) + ROW_D, rowY(r) + (r < rows - 1 ? ROW_H : 0)]); } return p.concat(end); };
  const top = rowY(ROWS - 1), bk = rowD(ROWS - 1) + ROW_D;
  const std = prof(ROWS, [[bk, top + 1.15], [bk + 0.25, top + 1.15], [bk + 0.25, top], [19.5, top], [19.5, 0]]);
  const ao = (d, y) => (d < 0.01 ? 0.72 : d < bk + .1 && d >= D0 ? deepAO(d) * Math.min(1, stepAO(d, y)) : deepAO(d));
  const o = { ds: 2.4, uScale: 1 / 6, vScale: 1 / 6, ao, caps: true };
  mesh(ribbon(S.E0, -NOTCH, std, { ...o, caps: true }), conc); mesh(ribbon(NOTCH, S.E1, std, o), conc);
  mesh(ribbon(S.E1, S.S1, std, o), conc); mesh(ribbon(S.W1, S.N1, std, o), conc);
  const wy = rowY(WROWS - 1), wd = rowD(WROWS - 1) + ROW_D;
  mesh(ribbon(S.S1, S.W1, prof(WROWS, [[wd, wy + 1.35], [19.5, wy + 1.35], [19.5, 0]]), o), conc);
  // west wall: windows either side of the glazed lounges
  const wall = M({ map: T.wallTex(false), emissiveMap: T.wallTex(true), emissive: 0xffffff, emissiveIntensity: 0, vertexColors: true }); night.push([wall, 0, 1.5]);
  const L0 = blockById.W3.s0, L1 = blockById.W5.s1;
  const wo = { uScale: 1 / 6, vScale: 1 / 4, ao: () => 0.8 };
  mesh(ribbon(S.S1, L0, [[wd + .02, wy], [wd + .02, 14.6]], wo), wall); mesh(ribbon(L1, S.W1, [[wd + .02, wy], [wd + .02, 14.6]], wo), wall);
  mesh(ribbon(L0, L1, [[wd + .02, 11], [wd + .02, 15]], wo), wall);
  mesh(ribbon(S.S1, S.W1, [[19.5, wy], [19.5, 14.4]].reverse(), { ...wo, ao: () => 1 }), wall);
  for (const s of [S.S1, S.W1]) { const p = at(s, 14.6), w = mesh(box(9.8, 14, 0.4), M({ color: 0xe2cfb4 })); w.position.set(p.x, 7.4, p.z); }
  // outer ambulatory wall
  const fac = M({ map: T.facadeTex(), roughness: 0.9 });
  for (const [a, b] of [[S.E0, -NOTCH], [NOTCH, S.N1]]) mesh(ribbon(a, b, [[19.6, 9.4], [19.6, 0]], { uScale: 1 / 7, vScale: 1 / 9.4 }), fac);
  // aisles
  const yel = M({ color: 0xe2a91c, vertexColors: true }), stair = [];
  for (const b of BLOCKS) { const p = prof(b.rows, []).slice(2).map(([d, y]) => [d - 0.02, y + 0.03]); stair.push(ribbon(b.s0 - AISLE / 2 + .05, b.s0 + AISLE / 2 - .05, p, { ds: 9, ao: (d) => deepAO(d) })); }
  mesh(mergeGeometries(stair), yel, false);
  // roof
  const roofT = T.roofTex(), sof = M({ map: T.soffitTex(), color: 0xffffff }), fasc = M({ color: 0x9c4a34 });
  const segs = { N: [[S.W1, S.N1]], S: [[S.E1, S.S1]], W: [[S.S1, S.W1]], E: [[S.E0, -NOTCH], [NOTCH, S.E1]] };
  const soffs = [], fa = [];
  for (const id in segs) {
    const m = M({ map: roofT, roughness: 0.7, metalness: 0.05, emissive: 0xffa61a, emissiveIntensity: 0 });
    m.onBeforeCompile = (sh) => { sh.uniforms.uHi = m.userData.uHi = { value: m.userData.hi || 0 }; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHi;').replace('#include <map_fragment>', '#include <map_fragment>\n float lum = dot(diffuseColor.rgb, vec3(.333)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0,.40,.015)*(lum*1.7+.35), uHi); plHot = uHi;'); };
    const gs = [];
    for (const [a, b] of segs[id]) {
      gs.push(ribbon(a, b, ROOF_TOP, { uScale: 1 / 13.8, vScale: 1 / 30.4, caps: false }));
      soffs.push(ribbon(a, b, [[32, 10.9], [13, 15.3], [2, 15.6]], { uScale: 1 / 8, vScale: 1 / 8 }));
      fa.push(ribbon(a, b, [[2, 15.0], [2, 16.32]]), ribbon(a, b, [[32, 11.32], [32, 10.6]]));
      const cap = ribbon(a, b, [[2, 15.6], [2, 16.3], [13, 15.7], [32, 11.3], [32, 10.9], [13, 15.3], [2, 15.6]].slice(0, 6), { ds: 999, caps: true });
      if (id === 'E') { const n = cap.index.count - 24; const g2 = cap.clone(); g2.setIndex(Array.from(cap.index.array).slice(n)); fa.push(g2); }
      const px = new THREE.Mesh(ribbon(a, b, [[-1, 1], [2, 16.4], [13, 15.8], [32, 11.4], [32, 0]], { ds: 8 })); px.visible = false; px.userData.stand = id; proxies.push(px); root.add(px);
    }
    const r = mesh(mergeGeometries(gs), m); roofs[id] = m; r.userData.stand = id;
  }
  mesh(mergeGeometries(soffs), sof, true); fasc.side = THREE.DoubleSide; mesh(mergeGeometries(fa), fasc);
  // roof ridge line
  const ridge = M({ color: 0xb9745c }); mesh(mergeGeometries([[S.E0, -NOTCH], [NOTCH, S.N1]].map(([a, b]) => ribbon(a, b, [[12.4, 15.76], [12.7, 16.0], [13.4, 15.95], [13.6, 15.6]]))), ridge, false);
  // frames: column, cantilever truss, yellow tension members
  const steel = [beam(17.5, 12.6, 2.4, 14.9, .28), beam(17.5, 13.9, 2.4, 15.35, .22)];
  for (let i = 0; i < 6; i++) { const a = 17.5 - i * 2.5, b = a - 1.25, c = a - 2.5, lo = (d) => 14.9 - (d - 2.4) * .152, hi = (d) => 15.35 - (d - 2.4) * .096; steel.push(beam(a, lo(a), b, hi(b), .13), beam(b, hi(b), c, lo(c), .13)); }
  const steelG = mergeGeometries(steel), colG = mergeGeometries([box(.7, 14, .6, 18.4, 7, 0), beam(19.4, 7.5, 27, 11.6, .5), box(1.2, .5, .9, 18.4, 12.9, 0)]);
  const yelG = mergeGeometries([beam(27.5, 0, 30.6, 10.8, .38), beam(27.5, 0, 24.6, 11.8, .3), beam(20.5, 0.2, 24.6, 11.8, .22)]);
  const nF = 92, stepS = TOTAL / nF, list = [];
  for (let i = 0; i < nF; i++) { const s = -SZ + (i + .5) * stepS; if (Math.abs(s) < NOTCH + .8) continue; list.push(at(s, 0)); }
  for (const s of [-NOTCH - .5, NOTCH + .5]) list.push(at(s, 0));
  const mat4 = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3();
  const inst = (g, m, cast = true) => { const im = new THREE.InstancedMesh(g, m, list.length); list.forEach((p, i) => { X.set(p.nx, 0, p.nz); Z.crossVectors(X, Y); mat4.makeBasis(X, Y, Z).setPosition(p.x, 0, p.z); im.setMatrixAt(i, mat4); }); im.castShadow = cast; im.receiveShadow = true; root.add(im); };
  inst(steelG, M({ color: 0x5b342a, roughness: .6 })); inst(colG, M({ color: 0xf0e7d7 })); inst(yelG, M({ color: 0xf0b21d, roughness: .5 }));
  // lamps under the roof edge
  const lampM = M({ color: 0xffffff, emissive: 0xfff1d6, emissiveIntensity: 0 }); night.push([lampM, 0, 5]); inst(box(.9, .12, .5, 6, 14.2, 0), lampM, false);
  // fence, ad boards
  const fence = M({ map: T.fenceTex(), alphaTest: .4, side: THREE.DoubleSide }); fence.userData.rail = true; mesh(mergeGeometries([[S.E0, -7], [7, S.N1]].map(([a, b]) => ribbon(a, b, [[.1, Y0], [.1, Y0 + 1]], { uScale: 1 / 2, vScale: 1 }))), fence, false);
  const bt = T.boardTex(), brd = M({ map: bt, roughness: .5, emissiveMap: bt, emissive: 0xffffff, emissiveIntensity: 0 }); brd.userData.live = true; night.push([brd, 0, .55]);
  // text must read left-to-right from the pitch, so flip u
  const flip = (g) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i), u.getY(i)); return g; };
  mesh(mergeGeometries([[S.E0, -7], [7, S.N1]].map(([a, b]) => flip(ribbon(a, b, [[-.05, .25], [-.05, 1.35]], { uScale: 1 / 32, vScale: 1 / 1.1 })))), brd, false);
  const pitchB = []; const pb = (x, z, w, ry) => { const g = new THREE.PlaneGeometry(w, .9).rotateY(ry).translate(x, .5, z), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setX(i, u.getX(i) * w / 26); pitchB.push(g); };
  pb(0, 55.45, 66, 0); pb(0, -55.45, 66, Math.PI);
  pb(36.2, 0, 104, -Math.PI / 2); pb(0, 55.4, 66, Math.PI); pb(0, -55.4, 66, 0); pb(36.25, 0, 104, Math.PI / 2); mesh(mergeGeometries(pitchB), brd, true);
  // goals
  const white = M({ color: 0xffffff, roughness: .4 }), gg = [];
  const netT = (() => { const [c, g] = T.cv(128, 128); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; for (let i = 0; i <= 128; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } return T.tex(c, { rep: true }); })();
  const net = new THREE.MeshBasicMaterial({ map: netT, transparent: true, opacity: .55, side: THREE.DoubleSide, depthWrite: false }); night.push([net, null]);
  for (const k of [-1, 1]) {
    gg.push(box(.12, 2.44, .12, -3.72, 1.22, k * 52.5), box(.12, 2.44, .12, 3.72, 1.22, k * 52.5), box(7.56, .12, .12, 0, 2.5, k * 52.5));
    const n = (w, h, fn) => { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * w, u.getY(i) * h); fn(g); const me = new THREE.Mesh(g, net); root.add(me); };
    n(7.4, 2.5, (g) => g.translate(0, 1.25, k * 54.5)); n(2, 2.5, (g) => g.rotateY(Math.PI / 2).translate(-3.72, 1.25, k * 53.5)); n(2, 2.5, (g) => g.rotateY(Math.PI / 2).translate(3.72, 1.25, k * 53.5)); n(7.4, 2, (g) => g.rotateX(Math.PI / 2).translate(0, 2.48, k * 53.5));
    for (const x of [-34, 34]) gg.push(box(.05, 1.5, .05, x, .75, k * 52.5));
  }
  mesh(mergeGeometries(gg), white);
  // dugouts, west touchline
  const dug = [], red = M({ color: 0xc0202e }), glass = new THREE.MeshStandardMaterial({ color: 0xcfe4ee, transparent: true, opacity: .32, roughness: .1, metalness: .2, side: THREE.DoubleSide }), gl = [];
  for (const [z, w] of [[-15, 11], [0, 4], [15, 11]]) { for (let i = 0; i < w - 1; i++) dug.push(box(.5, .12, .5, -39.6, .5, z - w / 2 + 1 + i), box(.1, .6, .5, -39.9, .8, z - w / 2 + 1 + i)); gl.push(box(.06, 2.1, w, -40.4, 1.1, z), box(1.6, .06, w, -39.7, 2.15, z), box(1.5, 2, .06, -39.7, 1.1, z - w / 2), box(1.5, 2, .06, -39.7, 1.1, z + w / 2)); }
  mesh(mergeGeometries(dug), red); mesh(mergeGeometries(gl), glass, false, false);
  // ceremonial stair + torch tower in the east opening
  const cream = M({ color: 0xf1e6d2 }), st = [], cp = [];
  for (let i = 0; i < 22; i++) { st.push(box(.75, .4 * (i + 1), 16.4, HXs(i), .2 * (i + 1), 0)); cp.push(box(.76, .06, 5, HXs(i), .4 * (i + 1) + .03, 0)); }
  mesh(mergeGeometries(st), cream); mesh(mergeGeometries(cp), M({ color: 0xb7222c }), false);
  const tw = [box(7, 9, 16.4, 57 + 19, 4.5, 0)]; for (const [a, b] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) tw.push(box(1, 10, 1, 76 + a, 13.6, b)); tw.push(box(6.4, .8, 2.4, 76, 16.2, 0), box(2.4, .8, 6.4, 76, 16.2, 0), box(4.8, .6, 4.8, 76, 18.8, 0));
  mesh(mergeGeometries(tw), cream);
  const bowl = mesh(new THREE.CylinderGeometry(2.1, 1, 1.5, 24, 1).translate(76, 19.8, 0), M({ color: 0xc98f3a, metalness: .7, roughness: .35 }));
  // fire: two octaves of noise climbing a tapered column, on a card that always faces you
  const flameM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { k: { value: 0 }, t: { value: 0 } },
    vertexShader: 'varying vec2 v;void main(){v=uv;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);vec3 up=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);vec3 r=normalize(cross(up,-c.xyz));gl_Position=projectionMatrix*vec4(c.xyz+r*position.x+up*position.y,1.);}',
    fragmentShader: `varying vec2 v;uniform float k,t;float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
    void main(){vec2 p=v;float y=p.y;p.x+=(n(vec2(y*2.6-t*1.5,t*.6))-.5)*.5*y;float q=n(vec2(p.x*7.,y*4.2-t*3.1))*.62+n(vec2(p.x*15.+4.,y*9.-t*5.2))*.38;float w=.34*pow(1.-y,.62)*smoothstep(-.05,.16,y);float d=1.-abs(p.x-.5)/max(w,.001);float a=smoothstep(.0,.62,d-(q-.32)*(.55+y*1.9));float c=clamp(a*1.25-y*.55,0.,1.);vec3 col=mix(vec3(.95,.20,.02),vec3(1.,.56,.08),smoothstep(.1,.5,c));col=mix(col,vec3(1.,.93,.62),smoothstep(.5,.95,c));a*=smoothstep(1.,.72,y);gl_FragColor=vec4(col*a*k,a*.86);}` }); flameM.userData.plain = true;
  const flame = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 8.4).translate(0, 4.2, 0), flameM); flame.frustumCulled = false; flame.position.set(76, 20.3, 0); flame.renderOrder = 4; root.add(flame);
  // scoreboard, south end
  const sp = at(S.E1 + 40, 15.2), sc = new THREE.Mesh(new THREE.BoxGeometry(9, 4.5, .5), [0, 0, 0, 0, 1, 0].map((k) => k ? Object.assign(new THREE.MeshBasicMaterial({ map: T.screenTex(logoImg) }), { userData: { live: true } }) : M({ color: 0x1b2027 })));
  sc.position.set(sp.x, 11.7, sp.z); sc.lookAt(0, 9, 0); root.add(sc);
  // floodlight masts
  const mast = [], lamps = [], glows = [], gm = new THREE.SpriteMaterial({ map: T.glow(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  for (const [x, z] of [[92, -78], [-97, -76], [92, 80], [-97, 78]]) {
    const ry = Math.atan2(-x, -z), pl = (g) => g.rotateY(ry).translate(x, 0, z);
    mast.push(new THREE.CylinderGeometry(.35, .9, 44, 10).translate(0, 22, 0).applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z)), pl(box(7, .2, .2, 0, 43.4, .3)), pl(box(.25, 9, .25, -3, 47, .1)), pl(box(.25, 9, .25, 3, 47, .1)));
    for (let r = 0; r < 6; r++) { mast.push(pl(box(7, .14, .5, 0, 43.4 + r * 1.55, .1))); for (let c = 0; c < 6; c++) lamps.push(pl(new THREE.CylinderGeometry(.42, .3, .35, 10).rotateX(Math.PI / 2 + .35).translate(-2.9 + c * 1.16, 43.9 + r * 1.55, .55))); }
    const sg = new THREE.Sprite(gm); sg.position.set(x * .985, 47.4, z * .985); sg.scale.setScalar(46); glows.push(sg); root.add(sg);
  }
  const mm = M({ color: 0xaab2b8, metalness: .4, roughness: .5 }); mesh(mergeGeometries(mast), mm); const lm = M({ color: 0xdfe6ec, emissive: 0xeaf4ff, emissiveIntensity: 0, roughness: .3 }); mm.userData.rail = lm.userData.rail = 'mast'; night.push([lm, 0, 9]); mesh(mergeGeometries(lamps), lm, false);
  // west porch
  mesh(mergeGeometries([box(13, .6, 26, -57 - 38, 5.6, 0), box(12, 8.6, 34, -57 - 25, 4.3, 0)]), M({ color: 0xece2d0 })); mesh(box(14, .25, 27, -57 - 38, 6.05, 0), M({ color: 0x3f63a8 }));
  const pc = []; for (let z = -12; z <= 12; z += 6) pc.push(box(.6, 5.4, .6, -57 - 43, 2.7, z)); mesh(mergeGeometries(pc), cream);
  // block pick surfaces
  for (const b of BLOCKS) { const e = b.rows - 1; const m = new THREE.Mesh(ribbon(b.s0 + .3, b.s1 - .3, [[.6, Y0 + .7], [rowD(e) + .8, rowY(e) + 1]], { ds: 4 })); m.visible = false; m.userData.block = b; root.add(m); blockPick.push(m); }
  return { root, night, roofs, proxies, blockPick, flame, flameM, glowM: gm };
}
const HXs = (i) => 57 - 1.2 + i * .75;

// the field texture covers 120 x 206 m; trim it to the oval so no corner shows outside the stands
function fieldGeo() {
  const n = 160, p = [0, 0, 0], u = [.5, .5], no = [0, 1, 0], ix = [];
  for (let i = 0; i <= n; i++) { const w = at(-SZ + (i / n) * TOTAL * .999999, 2); p.push(w.x, 0, w.z); u.push(w.x / 120 + .5, .5 - w.z / 206); no.push(0, 1, 0); if (i) ix.push(0, i + 1, i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(no, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g;
}
