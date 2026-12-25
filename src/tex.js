import * as THREE from 'three';
import { rng } from './geo.js';
export const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
export function tex(c, { srgb = true, rep = false, an = 8 } = {}) {
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = an; return t;
}
export function speckle(g, w, h, n, cols, r0, r1, seed = 1, al = 0.25) {
  const R = rng(seed);
  for (let i = 0; i < n; i++) { g.globalAlpha = al * (0.4 + R() * 0.6); g.fillStyle = cols[(R() * cols.length) | 0]; const r = r0 + R() * (r1 - r0); g.beginPath(); g.ellipse(R() * w, R() * h, r, r * (0.5 + R() * 0.5), R() * 3, 0, 7); g.fill(); }
  g.globalAlpha = 1;
}
/* Field of play: 120 x 206 m, track + pitch, true dimensions */
export function field(q) {
  const m = q ? 16 : 10, W = 120 * m, H = 206 * m, [c, g] = cv(W, H);
  g.fillStyle = '#a4583f'; g.fillRect(0, 0, W, H);
  speckle(g, W, H, 2600, ['#b8674a', '#8e4a35', '#c07a58', '#9b6a48'], m * 0.4, m * 4, 3, 0.16);
  g.translate(W / 2, H / 2); g.scale(m, m);
  const oval = (r, st = 84.39 / 2) => { g.beginPath(); g.arc(0, st, r, 0, Math.PI); g.arc(0, -st, r, Math.PI, Math.PI * 2); g.closePath(); };
  // dirt shoulder outside the track
  oval(52); g.fillStyle = '#a9764f'; g.fill(); oval(47.6); g.fillStyle = '#8f3f31'; g.fill();
  oval(46.3); g.fillStyle = '#a8483a'; g.fill();
  const R = rng(9); g.save(); oval(46.3); g.clip();
  for (let i = 0; i < 1500; i++) { g.globalAlpha = 0.07; g.fillStyle = R() > 0.5 ? '#6e2a20' : '#d07a62'; g.fillRect((R() - 0.5) * 94, (R() - 0.5) * 180, 0.3 + R() * 1.6, 1 + R() * 14); }
  g.restore(); g.globalAlpha = 1;
  g.strokeStyle = 'rgba(255,246,240,.92)'; g.lineWidth = 0.07;
  for (let i = 0; i <= 8; i++) { oval(36.5 + 1.22 * i); g.stroke(); }
  g.lineWidth = 0.1; // finish + staggers
  for (const z of [42, 41.2, -42]) { g.beginPath(); g.moveTo(-46.26, z); g.lineTo(-36.5, z); g.stroke(); }
  for (let i = 0; i < 8; i++) { g.beginPath(); g.moveTo(36.5 + 1.22 * i, -30 + i * 3.6); g.lineTo(37.72 + 1.22 * i, -30 + i * 3.6); g.stroke(); }
  g.fillStyle = 'rgba(255,246,240,.95)'; g.font = '700 .95px "Anek Telugu"'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let i = 0; i < 8; i++) { g.save(); g.translate(-(37.11 + 1.22 * i), 44); g.fillText(i + 1, 0, 0); g.restore(); }
  oval(36.3); g.fillStyle = '#9c5240'; g.fill(); g.save(); g.clip();
  g.fillStyle = '#4f8a2e'; g.fillRect(-36.5, -56.5, 73, 113);
  const cols = ['#5a9a34', '#4a8729'], n = 14, h = 105 / n;
  for (let i = -1; i <= n; i++) { g.fillStyle = cols[(i + 2) % 2]; g.fillRect(-36.5, -52.5 + i * h, 73, h + 0.05); }
  for (let i = 0; i < 5200; i++) { g.globalAlpha = 0.09; g.fillStyle = ['#2f6417', '#8fc25a', '#b4b765', '#3e7a21'][(R() * 4) | 0]; const r = 0.15 + R() * 1.1; g.beginPath(); g.ellipse((R() - 0.5) * 73, (R() - 0.5) * 113, r, r * 0.6, R() * 3, 0, 7); g.fill(); }
  for (const z of [-50, 50]) { const gr = g.createRadialGradient(0, z, 0, 0, z, 6); gr.addColorStop(0, 'rgba(160,140,80,.42)'); gr.addColorStop(1, 'rgba(160,140,80,0)'); g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(-7, z - 6, 14, 12); }
  g.restore(); g.globalAlpha = 1;
  g.strokeStyle = 'rgba(255,255,255,.95)'; g.fillStyle = '#fff'; g.lineWidth = 0.14;
  g.strokeRect(-34, -52.5, 68, 105); g.beginPath(); g.moveTo(-34, 0); g.lineTo(34, 0); g.stroke();
  g.beginPath(); g.arc(0, 0, 9.15, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, 0.22, 0, 7); g.fill();
  for (const k of [-1, 1]) {
    g.strokeRect(-20.16, k > 0 ? 36 : -52.5, 40.32, 16.5); g.strokeRect(-9.16, k > 0 ? 47 : -52.5, 18.32, 5.5);
    g.beginPath(); g.arc(0, k * 41.5, 0.2, 0, 7); g.fill();
    const a = Math.acos(5.5 / 9.15); g.beginPath(); k > 0 ? g.arc(0, 41.5, 9.15, -Math.PI / 2 - a, -Math.PI / 2 + a) : g.arc(0, -41.5, 9.15, Math.PI / 2 - a, Math.PI / 2 + a); g.stroke();
    for (const x of [-34, 34]) { g.beginPath(); const s0 = x < 0 ? (k > 0 ? -Math.PI / 2 : 0) : k > 0 ? Math.PI : Math.PI / 2; g.arc(x, k * 52.5, 1, s0, s0 + Math.PI / 2); g.stroke(); }
  }
  return tex(c, { an: 16 });
}
export function roofTex() {
  const [c, g] = cv(1024, 1024); g.fillStyle = '#d99a80'; g.fillRect(0, 0, 1024, 1024);
  const R = rng(5);
  for (let i = 0; i < 128; i++) { const x = i * 8; g.fillStyle = 'rgba(120,52,36,.20)'; g.fillRect(x, 0, 2, 1024); g.fillStyle = 'rgba(255,226,206,.20)'; g.fillRect(x + 3, 0, 2, 1024); }
  for (let i = 0; i < 260; i++) { g.globalAlpha = 0.05 + R() * 0.1; g.fillStyle = ['#a9614a', '#eab79e', '#8d5241', '#c98770'][(R() * 4) | 0]; g.fillRect(R() * 1024, R() * 900, 6 + R() * 40, 80 + R() * 600); }
  g.globalAlpha = 1; g.fillStyle = 'rgba(110,50,36,.55)'; for (const x of [0, 512]) g.fillRect(x, 0, 4, 1024);
  g.fillStyle = 'rgba(110,50,36,.4)'; for (const y of [330, 660]) g.fillRect(0, y, 1024, 4);
  return tex(c, { rep: true, an: 16 });
}
export function soffitTex() {
  const [c, g] = cv(512, 512); g.fillStyle = '#7c4433'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 64; i++) { g.fillStyle = 'rgba(30,10,6,.35)'; g.fillRect(i * 8, 0, 3, 512); g.fillStyle = 'rgba(255,190,160,.08)'; g.fillRect(i * 8 + 4, 0, 2, 512); }
  g.fillStyle = '#4a2a22'; for (let y = 0; y < 512; y += 128) g.fillRect(0, y, 512, 9);
  return tex(c, { rep: true });
}
export function concrete() {
  const [c, g] = cv(512, 512); g.fillStyle = '#e6d9c2'; g.fillRect(0, 0, 512, 512);
  speckle(g, 512, 512, 900, ['#cdbda0', '#f4ead8', '#b9a98d', '#d9c9ab'], 2, 26, 8, 0.2); return tex(c, { rep: true });
}
/* beige west wall with paired windows, 6 m x 4 m tile */
export function wallTex(lit) {
  const [c, g] = cv(768, 512);
  g.fillStyle = lit ? '#000' : '#e2cfb4'; g.fillRect(0, 0, 768, 512);
  if (!lit) { speckle(g, 768, 512, 260, ['#d2bd9e', '#efe0c8'], 6, 40, 4, 0.16); g.fillStyle = '#f5efe4'; g.fillRect(0, 0, 768, 26); g.fillRect(0, 486, 768, 26); g.fillRect(0, 0, 16, 512); }
  for (const x of [110, 420]) for (const y of [150, 270]) {
    if (!lit) { g.fillStyle = '#f7f2e8'; g.fillRect(x - 10, y - 10, 250, 126); g.fillStyle = '#24344a'; g.fillRect(x, y, 230, 106); const gr = g.createLinearGradient(x, y, x + 200, y + 106); gr.addColorStop(0, 'rgba(190,214,236,.75)'); gr.addColorStop(.5, 'rgba(90,120,150,.2)'); gr.addColorStop(1, 'rgba(20,30,50,.1)'); g.fillStyle = gr; g.fillRect(x, y, 230, 106); g.fillStyle = '#f7f2e8'; g.fillRect(x + 111, y, 8, 106); }
    else { g.fillStyle = '#ffcf86'; g.fillRect(x, y, 111, 106); g.fillRect(x + 119, y, 111, 106); }
  }
  return tex(c, { rep: true });
}
export function boardTex() {
  const [c, g] = cv(4096, 128); const seg = 1024;
  const items = [['#1e2a78', '#fff', 'గచ్చిబౌలి స్టేడియం'], ['#ffffff', '#1e2a78', 'Gachibowli Stadium'], ['#0b8a46', '#fff', 'Sports for life'], ['#1e2a78', '#ffc23d', 'హైదరాబాద్']];
  items.forEach(([b, f, t], i) => { g.fillStyle = b; g.fillRect(i * seg, 0, seg, 128); g.fillStyle = f; g.font = '700 84px "Anek Telugu"'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, i * seg + seg / 2, 72); });
  return tex(c, { rep: true, an: 16 });
}
export function fenceTex() {
  const [c, g] = cv(256, 128); g.strokeStyle = '#1c2026'; g.lineWidth = 7; g.strokeRect(0, 6, 256, 116); g.lineWidth = 4;
  for (let x = 0; x <= 256; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); } return tex(c, { rep: true });
}
export function facadeTex() { // outer ambulatory wall
  const [c, g] = cv(512, 512); g.fillStyle = '#efe8db'; g.fillRect(0, 0, 512, 512); g.fillStyle = '#d8cdb9'; g.fillRect(0, 250, 512, 14); g.fillRect(0, 0, 512, 12);
  for (const x of [40, 296]) { g.fillStyle = '#39434d'; g.fillRect(x, 60, 176, 130); g.fillStyle = '#efe8db'; g.fillRect(x + 84, 60, 8, 130); g.fillStyle = '#4a4038'; g.fillRect(x + 20, 320, 136, 192); }
  return tex(c, { rep: true });
}
export function litTex(seed) { const [c, g] = cv(256, 512), R = rng(seed); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 512); for (let y = 8; y < 512; y += 16) for (let x = 6; x < 256; x += 25) if (R() > .62) { g.globalAlpha = .35 + R() * .65; g.fillStyle = R() > .3 ? '#ffd08a' : '#dfe9ff'; g.fillRect(x, y, 14, 8); } return tex(c, { rep: true }); }
export function towerTex(seed) {
  const [c, g] = cv(256, 512), R = rng(seed); g.fillStyle = '#eceae4'; g.fillRect(0, 0, 256, 512);
  for (let y = 8; y < 512; y += 16) for (let x = 6; x < 256; x += 25) { g.fillStyle = R() > .3 ? '#7d8a94' : '#aeb9c0'; g.fillRect(x, y, 14, 8); }
  g.fillStyle = 'rgba(200,190,170,.7)'; g.fillRect(118, 0, 16, 512); return tex(c, { rep: true });
}
export function glow() { const [c, g] = cv(128, 128), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.12, 'rgba(235,246,255,.75)'); r.addColorStop(.4, 'rgba(190,220,255,.16)'); r.addColorStop(1, 'rgba(160,200,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return tex(c); }
export function wood() {
  const [c, g] = cv(512, 256), R = rng(2); g.fillStyle = '#7a4c2c'; g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 420; i++) { g.globalAlpha = .12; g.fillStyle = R() > .5 ? '#3e2212' : '#b47a4a'; g.fillRect(R() * 512, 0, 1 + R() * 3, 256); } g.globalAlpha = 1; g.fillStyle = 'rgba(20,8,2,.6)'; for (let x = 0; x < 512; x += 64) g.fillRect(x, 0, 3, 256);
  return tex(c, { rep: true });
}
export function screenTex(img) {
  const [c, g] = cv(1024, 512); g.fillStyle = '#121a4c'; g.fillRect(0, 0, 1024, 512);
  if (img) g.drawImage(img, 60, 96, 320, 320);
  g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.font = '700 92px "Anek Telugu"'; g.fillText('Gachibowli', 420, 190); g.fillStyle = '#ffc23d'; g.font = '700 92px "Anek Telugu"'; g.fillText('గచ్చిబౌలి', 420, 330);
  return tex(c);
}
