import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { blockById, rowD, rowY, WROWS, ROW_D, at } from './geo.js';
import { GEN } from './gen.js';
import { box } from './stadium.js';
// glazed lounges set into the west wall. World space: pitch is +x.
const wd = rowD(WROWS - 1) + ROW_D, X0 = -(57 + wd), FY = rowY(WROWS - 1) + 1.45, H = 3.5, DEPTH = 7.4;
export const LOUNGES = ['W3', 'W4', 'W5'].map((k, i) => { const b = blockById[k], a = at(b.s0, 0).z, c = at(b.s1, 0).z; return { id: i + 1, name: 'Lounge ' + (i + 1), zc: (a + c) / 2, w: Math.abs(a - c) }; });
export const CHAIRS = [];
LOUNGES.forEach((L) => { for (let r = 0; r < 2; r++) for (let c = 0; c < 8; c++) CHAIRS.push({ L, r, c, x: X0 - 1.5 - r * 1.75, y: FY + r * .34, z: L.zc + 5.6 - c * 1.6 - (c > 3 ? .2 : -.2) }); });
export function buildLounge() {
  const root = new THREE.Group(), night = [], M = (o) => new THREE.MeshStandardMaterial({ roughness: .8, ...o });
  const add = (g, m, sh = true) => { const o = new THREE.Mesh(g, m); o.receiveShadow = sh; root.add(o); return o; };
  const z0 = Math.min(...LOUNGES.map((l) => l.zc - l.w / 2)), z1 = Math.max(...LOUNGES.map((l) => l.zc + l.w / 2)), W = z1 - z0, zm = (z0 + z1) / 2;
  const wd_ = GEN.walnut, grain = (g) => { const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, (Math.abs(n.getX(i)) > .5 ? p.getZ(i) : p.getX(i)) / 2.2, p.getY(i) / 2.2); return g; }; const wood = M({ map: wd_, color: new THREE.Color(1.05, 1.2, 1.25), roughness: .5, emissive: 0xffd9a8, emissiveMap: wd_, emissiveIntensity: .5 }); night.push([wood, .5, .6]);
  const carpet = M({ color: 0x171d42, roughness: 1, emissive: 0x171d42, emissiveIntensity: .2 }), ceil = M({ color: 0xf5eee2, emissive: 0xffe2b8, emissiveIntensity: .35 }); night.push([ceil, .35, .6]);
  add(box(DEPTH, .2, W, X0 - DEPTH / 2, FY - .1, zm), carpet); add(box(DEPTH - 2.4, .34, W, X0 - 2.4 - (DEPTH - 2.4) / 2, FY + .17, zm), carpet);
  add(grain(box(.2, H + .4, W, X0 - DEPTH, FY + H / 2, zm)), wood); add(box(DEPTH, .25, W, X0 - DEPTH / 2, FY + H + .12, zm), ceil);
  const parts = []; for (const L of LOUNGES) { for (const s of [-1, 1]) parts.push(box(DEPTH, H, .16, X0 - DEPTH / 2, FY + H / 2, L.zc + s * (L.w / 2 - .02))); } add(grain(mergeGeometries(parts)), wood);
  // back bar + warm shelf light
  const bar = [], sh = []; for (const L of LOUNGES) { bar.push(box(.9, 1.1, 6, X0 - DEPTH + 1.1, FY + .88, L.zc)); sh.push(box(.06, .07, 9, X0 - DEPTH + .16, FY + 2.55, L.zc), box(.06, .07, 9, X0 - DEPTH + .16, FY + 1.95, L.zc)); }
  add(mergeGeometries(bar), M({ color: 0x2a1a12, roughness: .3 })); const lit = M({ color: 0xffffff, emissive: 0xffc27a, emissiveIntensity: 2.4 }); night.push([lit, 2.4, 4]); add(mergeGeometries(sh), lit);
  const dl = []; for (const L of LOUNGES) for (let i = 0; i < 6; i++) for (const x of [1.4, 4.2]) dl.push(new THREE.CylinderGeometry(.13, .13, .03, 14).translate(X0 - x, FY + H - .02, L.zc - 6.2 + i * 2.5)); add(mergeGeometries(dl), lit);
  // slab edge + mullions + rail
  add(mergeGeometries([box(.5, .7, W, X0 + .1, FY - .32, zm), box(.5, .55, W, X0 + .1, FY + H + .25, zm)]), M({ color: 0xf5efe4, emissive: 0xf5e6cc, emissiveIntensity: .16 }));
  const mu = []; for (const L of LOUNGES) for (let i = 0; i <= 4; i++) mu.push(box(i % 4 ? .012 : .06, H, i % 4 ? .012 : .07, X0 + .1, FY + H / 2, L.zc - L.w / 2 + (L.w * i) / 4)); mu.push(box(.02, .02, W, X0 + .1, FY + .92, zm)); add(mergeGeometries(mu), M({ color: 0x7d868f, metalness: .7, roughness: .3 }));
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xbfd8e6, transparent: true, opacity: .13, roughness: .04, metalness: .1, depthWrite: false }); const gm = add(box(.03, H, W, X0 + .1, FY + H / 2, zm), glass, false); gm.renderOrder = 3;
  // leather armchairs, local +z faces pitch
  const rb = (w, h, d, x, y, z, r = .07) => new RoundedBoxGeometry(w, h, d, 3, r).translate(x, y, z), tilt = (g, a, y, z) => g.translate(0, -y, -z).rotateX(a).translate(0, y, z);
  const seatG = mergeGeometries([rb(.62, .2, .66, 0, .46, .06, .08), tilt(rb(.62, .74, .18, 0, .88, -.3, .08), -.2, .5, -.3), tilt(rb(.44, .24, .14, 0, 1.3, -.31, .06), -.2, .5, -.3), rb(.17, .24, .74, -.4, .6, .02, .07), rb(.17, .24, .74, .4, .6, .02, .07), tilt(rb(.56, .03, .02, 0, .86, -.2, .009), -.2, .5, -.3), tilt(rb(.56, .03, .02, 0, 1.06, -.2, .009), -.2, .5, -.3)]);
  const baseG = mergeGeometries([new THREE.CylinderGeometry(.06, .06, .36, 10).translate(0, .2, 0), new THREE.CylinderGeometry(.3, .32, .04, 20).translate(0, .03, 0)]);
  const lea = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .42, clearcoat: .35, clearcoatRoughness: .45, bumpMap: GEN.leather, bumpScale: 2.5 }), hot = (lea.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n plHot = step(.5, vColor.r);'); }), chairs = new THREE.InstancedMesh(seatG, lea, CHAIRS.length), bases = new THREE.InstancedMesh(baseG, M({ color: 0x9aa2aa, metalness: .9, roughness: .25 }), CHAIRS.length);
  const m = new THREE.Matrix4(), c = new THREE.Color(), DARK = new THREE.Color('#1d1614'), TAKEN = new THREE.Color('#5c1117'), PICK = new THREE.Color('#ff9412');
  CHAIRS.forEach((k, i) => { k.i = i; k.taken = [2, 5, 6, 12, 19, 24, 25, 30, 37, 44].includes(i); m.makeRotationY(Math.PI / 2).setPosition(k.x, k.y, k.z); chairs.setMatrixAt(i, m); bases.setMatrixAt(i, m); chairs.setColorAt(i, k.taken ? TAKEN : DARK); });
  chairs.computeBoundingSphere(); root.add(chairs, bases); const paint = (i, mode) => { chairs.setColorAt(i, mode ? PICK : CHAIRS[i].taken ? TAKEN : c.copy(DARK)); chairs.instanceColor.needsUpdate = true; };

  return { near(v) { chairs.visible = bases.visible = v; }, root, chairs, paint, night, glass: gm, env: [lea, glass], X0, FY, H };
}
