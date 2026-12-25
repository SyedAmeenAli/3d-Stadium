// Everything around the bowl, placed from the satellite view.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { at, rng, ribbon, TOTAL, SZ } from './geo.js';
import * as T from './tex.js';
import { GEN } from './gen.js';
import { box } from './stadium.js';
export const G = 1100;
const M = (o) => new THREE.MeshStandardMaterial({ roughness: 0.92, ...o });
export function buildWorld(q) {
  const root = new THREE.Group(), night = [], px = q ? 4096 : 2048, k = px / G, [c, g] = T.cv(px, px), [mc, mg] = T.cv(G, G);
  const both = (fn) => { fn(g, k); fn(mg, 1); };
  const tr = (x, s) => { x.setTransform(s, 0, 0, s, (G / 2) * s, (G / 2) * s); };
  g.fillStyle = '#3d4a26'; g.fillRect(0, 0, px, px); T.speckle(g, px, px, q ? 9000 : 4000, ['#2f3d1d', '#55602f', '#6b6a3a', '#33441f', '#7a6d46'], 3 * k, 14 * k, 11, .2);
  mg.fillStyle = '#fff'; mg.fillRect(0, 0, G, G); tr(g, k); tr(mg, 1); g.lineJoin = g.lineCap = mg.lineJoin = mg.lineCap = 'round';
  const line = (pts, w, col, clr = 5) => { for (const [x, ww, cc] of [[g, w, col], [mg, w + clr, '#000']]) { x.strokeStyle = cc; x.lineWidth = ww; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.stroke(); } };
  const poly = (pts, col, mask = true) => { for (const [x, cc] of mask ? [[g, col], [mg, '#000']] : [[g, col]]) { x.fillStyle = cc; x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.closePath(); x.fill(); } };
  const rect = (cx, cz, w, h, a, col, mask = true) => { const C = Math.cos(a), N = Math.sin(a); poly([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [cx + (u * w * C) / 2 - (v * h * N) / 2, cz + (u * w * N) / 2 + (v * h * C) / 2]), col, mask); };
  const ring = (d, col) => { const p = []; for (let i = 0; i < 160; i++) { const w = at((i / 160) * TOTAL, d); p.push([w.x, w.z]); } poly(p, col); };
  const DIRT = '#a8926e', ROAD = '#6d6a66', APR = '#a59c8c';
  // forecourts and roads
  poly([[95, -120], [190, -150], [215, -40], [180, 70], [120, 95], [90, 60]], '#9b9180'); poly([[-120, 60], [-250, 85], [-240, 120], [-130, 130], [-60, 170], [-20, 150]], '#a39476');
  poly([[-105, 160], [-20, 140], [20, 160], [-10, 220], [-110, 325], [-165, 280]], DIRT); poly([[205, -10], [240, -45], [300, 0], [250, 50], [225, 60]], '#a98d68'); poly([[390, -115], [455, -130], [505, -65], [465, -10], [400, -50]], DIRT);
  poly([[-440, -215], [-380, -330], [-320, -240], [-330, -170], [-385, -125]], '#b9ae96');
  ring(46, APR); ring(38, '#b3aa9a');
  line([[-6, -260], [-50, -165], [-91, -118], [-146, -49], [-165, -25], [-228, -30], [-310, -95], [-420, -180], [-550, -230]], 9, ROAD); line([[-165, -25], [-118, 0]], 12, ROAD);
  line([[40, -540], [215, -485], [350, -375], [485, -255], [600, -150]], 34, '#77736d', 14); g.setLineDash([]); line([[40, -540], [215, -485], [350, -375], [485, -255], [600, -150]], 1.6, '#5e7a37', 0);
  g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = .5; g.setLineDash([5, 7]); for (const o of [-8, 8]) { g.beginPath(); [[40, -540], [215, -485], [350, -375], [485, -255], [600, -150]].forEach(([x, z], i) => (i ? g.lineTo(x + o * .65, z - o * .75) : g.moveTo(x + o * .65, z - o * .75))); g.stroke(); } g.setLineDash([]);
  line([[370, -260], [323, -188], [210, -60], [95, 79], [-20, 235], [-105, 336], [-160, 420]], 9, ROAD); line([[-105, 336], [-260, 155], [-300, 90]], 5, '#8f8063'); line([[200, -160], [160, -200], [185, -330], [240, -390]], 8, ROAD); line([[590, -60], [470, 0], [380, 70], [300, 200], [260, 420]], 7, ROAD);
  // plaza + car park, both rotated ~35 degrees
  rect(188, -325, 95, 78, .6, '#b98f86'); g.save(); g.translate(188, -325); g.rotate(.6); g.strokeStyle = 'rgba(255,240,230,.4)'; g.lineWidth = .7; for (let i = -45; i <= 45; i += 9) { g.beginPath(); g.moveTo(i, -38); g.lineTo(i, 38); g.moveTo(-46, i * .8); g.lineTo(46, i * .8); g.stroke(); } g.restore();
  rect(275, -385, 175, 105, .65, '#8f887c'); g.save(); g.translate(275, -385); g.rotate(.65); for (let i = -80; i < 80; i += 20) { g.fillStyle = '#4e5f32'; g.fillRect(i, -48, 5, 96); g.fillStyle = 'rgba(255,255,255,.55)'; for (let j = -46; j < 46; j += 3) g.fillRect(i + 7, j, 5, .3); } g.restore();
  // blue hockey pitches
  const hockey = (x, z) => { rect(x, z, 76, 122, -.12, '#b5543c'); rect(x, z, 62, 104, -.12, '#1c3f9e', false); g.save(); g.translate(x, z); g.rotate(-.12); g.strokeStyle = '#fff'; g.lineWidth = .5; g.strokeRect(-27.5, -45.7, 55, 91.4); for (const v of [0, -22.9, 22.9]) { g.beginPath(); g.moveTo(-27.5, v); g.lineTo(27.5, v); g.stroke(); } for (const s of [-1, 1]) { g.beginPath(); g.arc(0, s * 45.7, 14.6, s > 0 ? Math.PI : 0, s > 0 ? Math.PI * 2 : Math.PI); g.stroke(); } g.restore(); }; hockey(-310, 39); hockey(-413, 127);
  // warm-up track
  for (const [x, rr, col] of [[g, 0, 1], [mg, 5, 0]]) for (const [r, cc] of [[46, '#b2624c'], [36, '#a98a5c']]) { x.fillStyle = col ? cc : '#000'; x.beginPath(); x.arc(-171, 146 + 42, r + rr, 0, Math.PI); x.arc(-171, 146 - 42, r + rr, Math.PI, Math.PI * 2); x.fill(); if (!col) break; }
  g.fillStyle = 'rgba(96,130,52,.6)'; g.fillRect(-198, 100, 54, 92); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = .35; for (let i = 0; i < 6; i++) { const r = 37.5 + i * 1.5; g.beginPath(); g.arc(-171, 188, r, 0, Math.PI); g.arc(-171, 104, r, Math.PI, Math.PI * 2); g.closePath(); g.stroke(); }
  for (const [x, z] of [[-311, 40]]) void x; rect(223, 41, 34, 38, .6, '#3f8f7c'); g.save(); g.translate(223, 41); g.rotate(.6); g.strokeStyle = '#fff'; g.lineWidth = .3; g.strokeRect(-12, -5.5, 24, 11); g.restore();
  // aquatics deck, indoor arena forecourt, IIIT quad
  rect(242, -218, 96, 132, 0, '#c9c0ae'); for (const x of [g, mg]) { x.fillStyle = x === g ? '#c4b9a4' : '#000'; x.beginPath(); x.arc(107, -211, 60, 0, 7); x.fill(); x.fillStyle = x === g ? '#b0a48e' : '#000'; x.beginPath(); x.arc(193, 134, 72, 0, 7); x.fill(); }
  g.fillStyle = '#4c5d2d'; g.beginPath(); g.arc(193, 134, 50, 0, 7); g.fill(); rect(440, 60, 200, 170, -.7, '#a69a84'); rect(330, 60, 120, 80, .5, '#b09b7b');
  for (let i = 0; i < 14; i++) rect(410 + (i % 4) * 42, 280 + ((i / 4) | 0) * 50, 40, 44, .3, '#93907f'); for (let i = 0; i < 24; i++) rect(100 + (i % 4) * 26, 300 + ((i / 4) | 0) * 26, 22, 18, .3, '#a39b8b');
  poly([[370, -560], [560, -560], [560, -215]], '#9c978b');
  // trees, with contact shadows painted into the ground
  const R = rng(77), mask = mg.getImageData(0, 0, G, G).data, trees = []; const want = q ? 8200 : 3000; let tries = 0;
  while (trees.length < want && tries++ < want * 6) { const x = (R() - .5) * (G - 8), z = (R() - .5) * (G - 8); if (mask[((((z + G / 2) | 0) * G + ((x + G / 2) | 0)) * 4)] < 200) continue; const forest = x < 60 || z > 150 ? 1 : .55; if (R() > forest) continue; const cl = Math.sin(x * .021 + 2) * Math.cos(z * .017) + .55; if (R() > .5 + cl * .6) continue; trees.push([x, z, 2.3 + R() * R() * 3.4, R()]); }
  for (let i = 0; i < 90; i++) { const p = at(R() * TOTAL, 40 + R() * 5); if (Math.abs(p.z) < 30) continue; trees.push([p.x, p.z, 1.8 + R() * 1.8, R()]); }
  g.fillStyle = '#141d0b'; for (const [x, z, r] of trees) { g.globalAlpha = .34; g.beginPath(); g.ellipse(x + r * .8, z - r * .35, r * 1.5, r * 1.1, -.4, 0, 7); g.fill(); } g.globalAlpha = 1;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(G, G).rotateX(-Math.PI / 2), M({ map: T.tex(c, { an: 16 }) })); ground.receiveShadow = true; ground.renderOrder = 1; /* last, so whatever stands on it is not painted twice */ root.add(ground);
  const far = new THREE.Mesh(new THREE.RingGeometry(G * .49, 5200, 72).rotateX(-Math.PI / 2), M({ color: 0x55613a })); far.position.y = -.6; far.renderOrder = 1; root.add(far);
  // one lumpy crown per tree, about 100 triangles; the leaf texture carries the detail
  const blob = (seed) => { const mk = (det, r, x, y, z) => { let g = new THREE.IcosahedronGeometry(1, det); g.deleteAttribute('normal'); const u = g.attributes.uv.clone(); g = mergeVertices(g.deleteAttribute('uv'), 1e-3); const p = g.attributes.position, uv = [], co = []; for (let i = 0; i < p.count; i++) { const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), h = 1 + .2 * Math.sin(X * 5.1 + seed) * Math.cos(Z * 4.3 + seed * 2) + .12 * Math.sin(Y * 6 + seed); p.setXYZ(i, X * h * r + x, Y * h * r * .86 + y, Z * h * r + z); uv.push(X * 1.3 + Y * .7, Z * 1.3 - Y * .7); const v = .34 + .66 * THREE.MathUtils.smoothstep(Y, -.75, .7); co.push(v, v, v); } g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(co, 3)); g.computeVertexNormals(); return g; }; return mergeGeometries([mk(1, 1, 0, 1, 0), mk(0, .62, Math.cos(seed) * .85, .72, Math.sin(seed) * .85)]); };
  const [lc, lg] = T.cv(256, 256); lg.fillStyle = '#b9b9b9'; lg.fillRect(0, 0, 256, 256); T.speckle(lg, 256, 256, 1500, ['#ffffff', '#4e4e4e', '#8a8a8a', '#f4f4e0', '#333333'], 2, 7, 6, .75);
  const tm = M({ vertexColors: true, roughness: 1, map: T.tex(lc, { rep: true, an: 2 }) }), GREEN = ['#4f7030', '#66823a', '#7d9043', '#3d5c2a', '#8c924c', '#587a35'].map((h) => new THREE.Color(h)), d = new THREE.Object3D(), PINK = new THREE.Color('#b8627c');
  const treeG = new THREE.Group(); const crowns = [blob(3), blob(16), blob(29)], cells = new Map(); // grouped by area so off-screen trees are skipped
  for (const t of trees) { const key = Math.floor((t[0] + G / 2) / 157) * 7 + Math.floor((t[1] + G / 2) / 157); (cells.get(key) || cells.set(key, []).get(key)).push(t); }
  let ci = 0; for (const set of cells.values()) { const im = new THREE.InstancedMesh(crowns[ci++ % 3], tm, set.length); set.forEach(([x, z, r, h], i) => { d.position.set(x, r * .1, z); d.scale.set(r, r * (.95 + h * .5), r); d.rotation.set(0, h * 40, 0); d.updateMatrix(); im.setMatrixAt(i, d.matrix); im.setColorAt(i, h > .992 ? PINK : GREEN[(h * 997 | 0) % 6]); }); im.computeBoundingSphere(); treeG.add(im); } root.add(treeG);
  // Deccan boulders, and the mushroom rock the road is named after
  const rock = new THREE.IcosahedronGeometry(1, 2), rp = rock.attributes.position; for (let i = 0; i < rp.count; i++) { const h = 1 + .1 * Math.sin(rp.getX(i) * 3.1 + 1) + .08 * Math.cos(rp.getZ(i) * 4.3); rp.setXYZ(i, rp.getX(i) * h, rp.getY(i) * h, rp.getZ(i) * h); } rock.computeVertexNormals();
  const rk = new THREE.InstancedMesh(rock, M({ color: 0xc2ab8f }), 74); for (let i = 0; i < 74; i++) { const a = i < 2 ? 0 : R() * 6.3, cx = i < 2 ? -205 : [-250, -330, -90, 60][i % 4] + Math.cos(a) * R() * 34, cz = i < 2 ? -120 : [-150, -40, 250, 320][i % 4] + Math.sin(a) * R() * 34, s = 1.4 + R() * 3.4; d.position.set(cx, i === 1 ? 7 : s * .3, cz); d.scale.set(i === 0 ? 2.6 : i === 1 ? 6.6 : s, i === 0 ? 5 : i === 1 ? 3.4 : s * .7, i === 0 ? 2.6 : i === 1 ? 6 : s * 1.1); d.rotation.set(0, a, 0); d.updateMatrix(); rk.setMatrixAt(i, d.matrix); } root.add(rk);
  // indoor arena: faceted radial roof
  const seg = 24, pos = [], col = []; const tri = (a, b, e, s) => { pos.push(...a, ...b, ...e); for (let i = 0; i < 3; i++) col.push(s, s * .985, s * .95); }; for (let i = 0; i < seg; i++) { const a = (i / seg) * 6.2832, b = ((i + 1) / seg) * 6.2832, P = (r, y, t) => [Math.cos(t) * r, y, Math.sin(t) * r], m = (a + b) / 2, s = i % 2 ? .93 : .74; tri(P(44, 12, a), P(5, 21, m), P(46, 14.5, m), s); tri(P(46, 14.5, m), P(5, 21, m), P(44, 12, b), s * .84); tri(P(5, 21, m), P(5, 21, m + 6.2832 / seg), [0, 22.4, 0], .9); tri(P(44, 12, a), P(5, 21, m - 6.2832 / seg), P(5, 21, m), s * .9); }
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ag.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); ag.computeVertexNormals(); const arena = new THREE.Mesh(ag, M({ vertexColors: true, side: THREE.DoubleSide, color: 0xeee6da })); arena.position.set(107, 0, -211); root.add(arena);
  const aw = new THREE.Mesh(new THREE.CylinderGeometry(40, 41, 12.4, 48, 1, true).translate(107, 6.2, -211), M({ color: 0xe9dfcc })); root.add(aw);
  // aquatics
  const wh = M({ color: 0xf0efe9 }), bl = [box(24, 1, 100, 214, 9, -220), box(24, 1, 100, 272, 9, -220), box(22, 8, 96, 212, 4, -220), box(22, 8, 96, 274, 4, -220)]; root.add(new THREE.Mesh(mergeGeometries(bl), wh));
  const water = M({ color: 0x2f9fb0, roughness: .15, metalness: .1, emissive: 0x0b5a66, emissiveIntensity: .35 }); night.push([water, .35, 1.4]); root.add(new THREE.Mesh(mergeGeometries([box(25, .3, 50, 243, .4, -222), box(25, .3, 21, 243, .4, -272), box(25, .3, 20, 243, .4, -178)]), water));
  // hockey stands
  root.add(new THREE.Mesh(mergeGeometries([box(11, 5, 26, -264, 2.5, 22), box(11, 5, 26, -262, 2.5, 78), box(9, 5, 60, -361, 2.5, 78)]), M({ color: 0xc87a62 })));
  // buildings
  const tt = T.towerTex(3), wallB = M({ map: tt, emissiveMap: T.litTex(8), emissive: 0xffffff, emissiveIntensity: 0 }); night.push([wallB, 0, 1.1]); const roofB = M({ color: 0xd8d2c6 }), wb = [], rb = [];
  const B = (x, z, w, h, l, a = 0) => { const s = new THREE.BoxGeometry(w, h, l), u = s.attributes.uv; for (let i = 0; i < u.count; i++) { const f = (i / 4) | 0; u.setXY(i, u.getX(i) * (f < 2 ? l : w) / 32, u.getY(i) * h / 52); } s.rotateY(-a).translate(x, h / 2, z); wb.push(s); rb.push(new THREE.BoxGeometry(w + .5, .6, l + .5).rotateY(-a).translate(x, h + .1, z)); };
  for (const [a, r, w, l] of [[0, 34, 62, 13], [Math.PI / 2, 34, 62, 13], [Math.PI, 34, 62, 13], [Math.PI * 1.5, 34, 62, 13]]) { const t = a + .1; B(193 + Math.cos(t) * 32, 134 + Math.sin(t) * 32, 52, 14, 12, t); for (const s of [-.38, 0, .38]) B(193 + Math.cos(t + s) * 63, 134 + Math.sin(t + s) * 63, 12, 14, 26, t + s); } void 0;
  for (let i = 0; i < 6; i++) B(355 - i * 17, -150 + i * 22, i % 2 ? 40 : 14, 15, i % 2 ? 13 : 34, .92); B(455, -240, 14, 16, 62, .92); B(430, -215, 46, 16, 14, .92); B(480, -225, 46, 16, 14, .92);
  for (let i = 0; i < 6; i++) B(425 + (i % 3) * 38, 25 + ((i / 3) | 0) * 45, 26, 20 + (i % 2) * 8, 26, -.7); for (let i = 0; i < 14; i++) B(410 + (i % 4) * 42, 280 + ((i / 4) | 0) * 50, 24, 19, 24, .3); for (let i = 0; i < 24; i++) B(100 + (i % 4) * 26, 300 + ((i / 4) | 0) * 26, 15, 8, 12, .3);
  B(-385, -235, 34, 14, 60, .1); B(-360, -200, 20, 12, 34, .1); for (let i = 0; i < 12; i++) B(430 + (i % 4) * 34, -520 + ((i / 4) | 0) * 48 + (i % 4) * 26, 26, 24 + (i * 7) % 20, 30, .65);
  // skyline: high-rises to the south-east, financial district beyond
  for (let i = 0; i < 15; i++) B(320 + i * 40, 1010 - i * 12 + (i % 3) * 26, 26, 72 + (i * 13) % 32, 26, .2); B(560, 720, 34, 96, 34, .2); B(605, 735, 30, 62, 30, .2);
  const RR = rng(41); for (let i = 0; i < 150; i++) { const a = RR() * 6.283, r = 900 + RR() * 1900, tall = Math.cos(a - 2.4) > .72; B(Math.cos(a) * r, Math.sin(a) * r, 24 + RR() * 24, tall ? 90 + RR() * 130 : 16 + RR() * 50, 24 + RR() * 24, RR() * 3); }
  const bm = new THREE.Mesh(mergeGeometries(wb), wallB), br = new THREE.Mesh(mergeGeometries(rb), roofB); root.add(bm, br);
  // parked coaches and cars on the east forecourt
  const cars = new THREE.InstancedMesh(mergeGeometries([box(1.8, .8, 4.2, 0, .7, 0), box(1.6, .6, 2.2, 0, 1.35, -.2)]), M({ roughness: .35, metalness: .2 }), 96), CC = ['#f2f2f0', '#c8ccd0', '#2b2f36', '#8d2027', '#26457c', '#e6e2d8'].map((h) => new THREE.Color(h)); for (let i = 0; i < 96; i++) { const row = i % 3; d.position.set(116 + row * 17, 0, -88 + ((i / 3) | 0) * 4.6 + (R() > .8 ? 2 : 0)); d.scale.setScalar(R() > .22 ? 1 : .001); d.rotation.set(0, Math.PI / 2, 0); d.updateMatrix(); cars.setMatrixAt(i, d.matrix); cars.setColorAt(i, CC[(R() * 6) | 0]); } root.add(cars);
  [arena, aw, bm].forEach((m) => { m.castShadow = true; m.receiveShadow = true; });
  // photographed tree line right behind the stands, for the views from inside the bowl
  const TH = 12.5, belt = new THREE.Mesh(ribbon(-SZ, TOTAL - SZ, [[43, -.5], [43, TH]], { uScale: 1 / (TH * 2.1), vScale: 1 / (TH + .5) }), new THREE.MeshBasicMaterial({ map: GEN.trees, alphaTest: .45, side: THREE.DoubleSide })); belt.material.userData.live = true; belt.visible = false; root.add(belt);
  return { root, night, treeG, belt };
}
export function buildSky() {
  // clouds baked once to a texture so the sky costs almost nothing per frame
  const [c, g] = T.cv(2048, 512), R = rng(12); g.clearRect(0, 0, 2048, 512);
  for (let i = 0; i < 46; i++) { const x = R() * 2048, y = 170 + R() * 230, w = 60 + R() * 210; for (let j = 0; j < 34; j++) { const px = x + (R() - .5) * w * 2, py = y + (R() - .5) * w * .22, r = 8 + R() * w * .28; for (const ox of [0, 2048, -2048]) { const gr = g.createRadialGradient(px + ox, py, 0, px + ox, py, r); gr.addColorStop(0, 'rgba(255,255,255,.085)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(px + ox - r, py - r, r * 2, r * 2); } } }
  const t = T.tex(c, { an: 1 }); t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
  const u = { cl: { value: t }, top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sun: { value: new THREE.Vector3(0, 1, 0) }, sc: { value: new THREE.Color() }, n: { value: 0 }, sky: { value: GEN.sky }, raw: { value: 0 } };
  const m = new THREE.Mesh(new THREE.SphereGeometry(4800, 40, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec3 d;uniform sampler2D cl;uniform vec3 top,mid,hor,sun,sc;uniform float n,raw;uniform sampler2D sky;
   float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
   void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,mid,smoothstep(0.,.22,y));c=mix(c,top,smoothstep(.15,.8,y));float s=max(dot(v,sun),0.);c+=sc*(pow(s,420.)*3.+pow(s,14.)*.22);
   float a=texture2D(cl,vec2(atan(v.z,v.x)/6.28318+.5,clamp(1.-(.95-asin(y)*1.05),0.,1.)*.9)).a*smoothstep(.02,.16,y);c=mix(c,mix(vec3(1.,.97,.93),vec3(.07,.09,.17),n),a*.85);
   vec2 q=vec2(atan(v.z,v.x)*cos(asin(y)*.7),asin(y))*190.,p=floor(q);c+=n*step(.992,h(p))*h(p+3.)*smoothstep(.13,.03,length(fract(q)-.5))*1.3*smoothstep(.1,.4,y);
   gl_FragColor=vec4(c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   if(n<.5){float el=asin(clamp(v.y,0.,1.))/1.0821,az=atan(v.z,v.x)/3.14159;vec2 su=vec2(az+.18,pow(clamp(el,0.,1.),.8));vec2 dx=dFdx(su),dy=dFdy(su);if(abs(dx.x)>.5)dx.x=0.;if(abs(dy.x)>.5)dy.x=0.;vec3 k=textureGrad(sky,su,dx,dy).rgb;float g=pow(s,260.)*.9+pow(s,9.)*.10;
    if(raw>.5)gl_FragColor.rgb=mix(vec3(dot(pow(k,vec3(2.2)),vec3(.3,.5,.2))),pow(k,vec3(2.2)),.38)*1.45+sc*(pow(s,420.)*3.+pow(s,14.)*.22);else gl_FragColor.rgb=k+(1.-k)*min(1.,g)*vec3(1.,.95,.84);}
   }` })); m.frustumCulled = false; m.renderOrder = 2; m.material.userData.sky = true; return { m, u };
}
