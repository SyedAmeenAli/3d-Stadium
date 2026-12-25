import { createRequire } from 'node:module'; import p from 'puppeteer-core'; import fs from 'node:fs';
const exe = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(fs.existsSync);
const [, , script, w = 1440, h = 900, touch] = process.argv; fs.mkdirSync('shots', { recursive: true });
const b = await p.launch({ executablePath: exe, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--window-size=' + w + ',' + h] });
const g = await b.newPage(); await g.setViewport({ width: +w, height: +h, deviceScaleFactor: touch ? 2 : 1, isMobile: !!touch, hasTouch: !!touch });
const seen = new Map(); g.on('console', (m) => { if (!['error', 'warn'].includes(m.type())) return; const t = m.text().slice(0, 700), n = (seen.get(t) || 0) + 1; seen.set(t, n); if (n === 1 && seen.size < 9) console.log('[' + m.type() + ']', t); }); g.on('pageerror', (e) => console.log('[pageerror]', e.message));
const t0 = Date.now(); const open = async (hash = '') => { await g.goto((process.env.URL || 'http://localhost:4173/') + hash); await g.waitForFunction(() => document.body.classList.contains('ready'), { timeout: 60000 }); };
const s = (ms) => new Promise((r) => setTimeout(r, ms)), snap = (n) => g.screenshot({ path: `shots/${n}.jpg`, type: 'jpeg', quality: 86 }), ev = (f, ...a) => g.evaluate(f, ...a);
const idle = async () => { await s(150); await g.waitForFunction(() => !__app.flight, { timeout: 20000 }); await s(450); };
try { await (new (Object.getPrototypeOf(async () => {}).constructor)('g', 'open', 's', 'snap', 'ev', 'idle', 't0', 'fsx', 'env', fs.readFileSync(script, 'utf8')))(g, open, s, snap, ev, idle, t0, fs, process.env); } catch (e) { console.log("TEST ERROR", e.message); } finally { await b.close(); }
