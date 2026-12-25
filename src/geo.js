// Stadium outline, measured from satellite imagery (metres). +x east, +z south.
import * as THREE from 'three';
export const HX = 57, SZ = 60.5, EB = 38, REF = 10;
const N = 2000, A = HX + REF, B = EB + REF;
const cum = new Float64Array(N + 1);
for (let i = 1; i <= N; i++) {
  const a = ((i - 0.5) / N) * Math.PI, h = Math.PI / N;
  cum[i] = cum[i - 1] + Math.hypot(A * Math.sin(a), B * Math.cos(a)) * h;
}
export const LE = cum[N], LS = SZ * 2, TOTAL = LE * 2 + LS * 2;
const angAt = (l) => {
  let lo = 0, hi = N;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= l) lo = m; else hi = m; }
  return ((lo + (l - cum[lo]) / (cum[hi] - cum[lo])) / N) * Math.PI;
};
// s=0 is the middle of the east side; s grows south, west, north.
export const S = { E0: -SZ, E1: SZ, S1: SZ + LE, W1: SZ + LE + LS, N1: SZ + LE * 2 + LS };
export function at(s, d) {
  s = ((s + SZ) % TOTAL + TOTAL) % TOTAL - SZ;
  if (s <= SZ) return { x: HX + d, z: s, nx: 1, nz: 0 };
  if (s <= S.S1) { const a = angAt(s - SZ), c = Math.cos(a), n = Math.sin(a); return { x: (HX + d) * c, z: SZ + (EB + d) * n, nx: c, nz: n }; }
  if (s <= S.W1) return { x: -(HX + d), z: SZ - (s - S.S1), nx: -1, nz: 0 };
  const a = angAt(s - S.W1), c = -Math.cos(a), n = -Math.sin(a);
  return { x: (HX + d) * c, z: -SZ + (EB + d) * n, nx: c, nz: n };
}
/** Sweep a (d,y) profile along the outline from s0 to s1. Hard edges across the profile, smooth along it. */
export function ribbon(s0, s1, prof, { ds = 2.4, uScale = 1, vScale = 1, ao = null, caps = false } = {}) {
  const n = Math.max(1, Math.ceil((s1 - s0) / ds)), m = prof.length - 1;
  const pos = [], nor = [], uv = [], col = [], idx = [];
  const f = Array.from({ length: n + 1 }, (_, i) => s0 + ((s1 - s0) * i) / n);
  let v = 0;
  for (let k = 0; k < m; k++) {
    const [d0, y0] = prof[k], [d1, y1] = prof[k + 1], L = Math.hypot(d1 - d0, y1 - y0) || 1e-6;
    const nd = -(y1 - y0) / L, ny = (d1 - d0) / L, base = pos.length / 3;
    for (const s of f) for (const [d, y, vv] of [[d0, y0, v], [d1, y1, v + L]]) {
      const p = at(s, d);
      pos.push(p.x, y, p.z); nor.push(p.nx * nd, ny, p.nz * nd); uv.push(s * uScale, vv * vScale);
      const c = ao ? ao(d, y, s) : 1; col.push(c, c, c);
    }
    for (let i = 0; i < n; i++) { const a = base + i * 2, b = a + 1, c = a + 3, d = a + 2; idx.push(a, d, b, d, c, b); }
    v += L;
  }
  if (caps) for (const [s, flip] of [[s0, 1], [s1, 0]]) {
    const pts = prof.map((q) => new THREE.Vector2(q[0], q[1])), p = at(s, 0), sg = flip ? -1 : 1, b = pos.length / 3;
    for (const q of prof) { const w = at(s, q[0]); pos.push(w.x, q[1], w.z); nor.push(-p.nz * sg, 0, p.nx * sg); uv.push(q[0] * uScale, q[1] * vScale); col.push(.8, .8, .8); }
    for (const t of THREE.ShapeUtils.triangulateShape(pts, [])) idx.push(b + t[0], b + t[1], b + t[2], b + t[0], b + t[2], b + t[1]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const ROW_D = 0.8, ROW_H = 0.42, D0 = 1.2, Y0 = 1.6, ROWS = 18, WROWS = 10, SEATS = 28;
export const rowD = (r) => D0 + r * ROW_D, rowY = (r) => Y0 + r * ROW_H;

/* ---- blocks ---- */
export const STANDS = {
  N: { id: 'N', name: 'North curve', te: 'ఉత్తరం', price: 299, gate: 'Gate 1', s: [S.W1, S.N1] },
  E: { id: 'E', name: 'East stand', te: 'తూర్పు', price: 499, gate: 'Gate 2', s: [S.E0, S.E1] },
  S: { id: 'S', name: 'South curve', te: 'దక్షిణం', price: 299, gate: 'Gate 3', s: [S.E1, S.S1] },
  W: { id: 'W', name: 'West block', te: 'పడమర', price: 999, gate: 'Gate 4', s: [S.S1, S.W1] },
};
export const LOUNGE_PRICE = 4999, NOTCH = 9;
export const BLOCKS = [];
const add = (st, s0, s1, n, start, dir = 1) => {
  const w = (s1 - s0) / n;
  for (let i = 0; i < n; i++) {
    const num = start + dir * i, id = st + num, west = st === 'W', club = west && num >= 3 && num <= 5;
    const mid = Math.abs(num - (n + 1) / 2) / n;
    const price = club ? 1499 : west ? 999 : st === 'E' ? (num === 3 || num === 4 ? 599 : 499) : mid < 0.2 ? 349 : 299;
    BLOCKS.push({ id, stand: st, num, s0: s0 + w * i, s1: s0 + w * (i + 1), rows: west ? WROWS : ROWS, club, price });
  }
};
add('E', S.E0, -NOTCH, 3, 1); add('E', NOTCH, S.E1, 3, 4);
add('S', S.E1, S.S1, 11, 1); add('W', S.S1, S.W1, 7, 1); add('N', S.W1, S.N1, 11, 1);
export const blockById = Object.fromEntries(BLOCKS.map((b, i) => ((b.i = i), [b.id, b])));
export const AISLE = 1.3;
export function seatPos(b, r, c) {
  const a = b.s0 + AISLE / 2 + 0.28, w = b.s1 - b.s0 - AISLE - 0.56, s = a + (w * c) / (SEATS - 1);
  const p = at(s, rowD(r) + 0.45); p.y = rowY(r); p.s = s; return p;
}
