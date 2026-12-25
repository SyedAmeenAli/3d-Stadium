// Moulded polypropylene bucket seat. Local frame: +z faces the pitch, y=0 is the concrete tread.
import * as THREE from 'three';
const V3 = THREE.Vector3;
// centre line, front lip -> pan -> crease -> back -> rolled top   [z, y]
const LINE = [[.232, .365], [.243, .395], [.228, .425], [.17, .430], [.08, .414], [-.03, .402], [-.115, .408], [-.168, .445], [-.196, .52], [-.218, .62], [-.240, .72], [-.260, .80], [-.276, .842], [-.296, .858], [-.318, .850]];
const curve = new THREE.CatmullRomCurve3(LINE.map(([z, y]) => new V3(0, y, z)), false, 'centripetal');
const sm = THREE.MathUtils.smoothstep;
const half = (t) => { // plan outline: rounded lip corners, gentle waist at the crease, rounded shoulders
  const a = Math.max(0, (.13 - t) / .13), b = Math.max(0, (t - .80) / .20);
  return .236 * (1 - .10 * a * a * a) * (1 - .24 * Math.pow(b, 2.6)) * (1 - .035 * Math.exp(-Math.pow((t - .47) / .1, 2)));
};
const point = (t, u, off, out, nrm) => {
  const p = curve.getPoint(t), g = curve.getTangent(t), ny = -g.z, nz = g.y, w = half(t), a = Math.abs(u);
  // sides sweep up out of the pan and forward out of the back, then roll over at the rim
  const sweep = (.062 * sm(t, .06, .3) * (1 - .45 * sm(t, .72, 1))) * Math.pow(a, 3.4), dish = -.012 * (1 - a * a) * sm(t, .5, .62) * (1 - sm(t, .85, .97));
  const roll = a > .93 ? -.016 * Math.pow((a - .93) / .07, 2) : 0, h = sweep + dish + roll + off;
  out.set(u * w + (off < 0 ? Math.sign(u) * 0 : 0), p.y + ny * h, p.z + nz * h); return out;
};
export function seat(nu, nv, { back = true, frame = true } = {}) {
  const P = [], U = [], I = [], K = [], q = new V3();
  const ts = Array.from({ length: nu + 1 }, (_, i) => i / nu), us = Array.from({ length: nv + 1 }, (_, j) => { const x = (j / nv) * 2 - 1; return Math.sign(x) * Math.pow(Math.abs(x), .78); });
  const sheet = (off, flip, kind) => { const b = P.length / 3; for (const t of ts) for (const u of us) { point(t, u, off, q); P.push(q.x, q.y, q.z); U.push(u * .5 + .5, t); K.push(kind); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = b + i * (nv + 1) + j, c = a + nv + 1; flip ? I.push(a, c, a + 1, a + 1, c, c + 1) : I.push(a, a + 1, c, a + 1, c + 1, c); } return b; };
  const f = sheet(0, false, 0); let r = -1; if (back) { r = sheet(-.011, true, 1);
    const w = nv + 1, rim = []; for (let j = 0; j <= nv; j++) rim.push(j); for (let i = 1; i <= nu; i++) rim.push(i * w + nv); for (let j = nv - 1; j >= 0; j--) rim.push(nu * w + j); for (let i = nu - 1; i > 0; i--) rim.push(i * w);
    for (let k = 0; k < rim.length; k++) { const a = rim[k], c = rim[(k + 1) % rim.length]; I.push(f + a, r + a, f + c, f + c, r + a, r + c); } }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  if (frame) { // galvanised bracket bolted to the riser
    const parts = [new THREE.BoxGeometry(.045, .035, .36).translate(-.13, .372, -.14), new THREE.BoxGeometry(.045, .035, .36).translate(.13, .372, -.14), new THREE.BoxGeometry(.40, .05, .05).translate(0, .345, -.2), new THREE.BoxGeometry(.05, .20, .10).translate(-.13, .29, -.31), new THREE.BoxGeometry(.05, .20, .10).translate(.13, .29, -.31)];
    for (const p of parts) { const b = P.length / 3, pp = p.attributes.position; for (let i = 0; i < pp.count; i++) { P.push(pp.getX(i), pp.getY(i), pp.getZ(i)); U.push(.5, .5); K.push(2); } for (const i of p.index.array) I.push(b + i); }
    const n0 = g.attributes.normal.array; g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); const N = []; for (const v of n0) N.push(v); for (const p of parts) for (const v of p.attributes.normal.array) N.push(v); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  }
  g.setAttribute('kind', new THREE.Float32BufferAttribute(K, 1)); return g;
}
export const HI = () => seat(26, 14), MID = () => seat(12, 6), LOW = () => seat(5, 2, { back: false, frame: false });
