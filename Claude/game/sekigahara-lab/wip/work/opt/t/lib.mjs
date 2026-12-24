import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import path from 'node:path';
export const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer');
export const OPT = 'D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/opt';
export const full = (d) => path.isAbsolute(d) ? d : path.join(OPT, d);
// 六つの場面。t:時、js:カメラを置く式（g=__g, L=緯度経度, at=激戦地から, near=兵種の近く）
export const SC = {
  盆地: { t: 9.7, js: 'cam(L(136.4830,35.3620,130),L(136.4600,35.3650,60))' },
  中空: { t: 9.7, js: 'cam(at(0,45,-70),at(0,0,30))' },
  乱戦: { t: 9.7, js: 'cam(at(9,2.2,-13),at(0,1.2,12))' },
  騎馬: { t: 9.7, js: '{ const S=__sim(), q=S.cohorts.filter(c=>c.role==="kiba"&&c.n>20).sort((a,b)=>Math.hypot(a.x-HX,a.z-HZ)-Math.hypot(b.x-HX,b.z-HZ)||a.id-b.id)[0]; const s=Math.sin(q.yaw),c=Math.cos(q.yaw); cam(P(q.x+s*11+c*5,2.0,q.z+c*11-s*5),P(q.x,1.6,q.z)); }' },
  開戦: { t: 8.2, js: 'cam(at(-40,14,-90),at(0,0,60))' },
  武将: { t: 10.5, js: '__lead("ishida")' },
};
export async function serve(dirs) { const P0 = 8300 + process.pid % 1500, srv = dirs.map((d, i) => spawn('python', [OPT + '/t/serve2.py', full(d), OPT + '/' + (process.env.BASE ?? 'f3'), String(P0 + i)], { stdio: 'ignore' })); for (let i = 0; i < dirs.length; i++) for (let k = 0; ; k++) { if (srv[i].exitCode !== null) throw new Error('サーバーが落ちた ' + dirs[i]); try { await fetch(`http://localhost:${P0 + i}/`); break; } catch (e) { if (k > 60) throw e; await new Promise((r) => setTimeout(r, 250)); } } return { P0, stop: () => srv.forEach((s) => s.kill()) }; }
export const launch = (o = []) => puppeteer.launch({ headless: true, userDataDir: OPT + '/chrome_prof', protocolTimeout: 280000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', ...o] });
// 乱数を種で固定し、performance.now は __loop ごとに dt だけ進む（fixed）。manual=手で進める
export async function open(b, url, { fixed = true, manual = true, w = +(process.env.W ?? 3840), h = +(process.env.H ?? 2160), dt = 1 / 60 } = {}) {
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('PAGEERR', e.message)); p.on('console', (m) => (m.type() === 'error' || /ERROR|WebGL/.test(m.text())) && !/404/.test(m.text()) && console.log('CONSOLE', m.text().slice(0, 700)));
  await p.setViewport({ width: w, height: h });
  await p.evaluateOnNewDocument((fixed, manual, dt) => {
    window.__realNow = performance.now.bind(performance);
    if (fixed) { let s = 12345; window.__seed = (n) => { s = n >>> 0; }; Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; window.__vt = 1000; performance.now = () => window.__vt; }
    if (manual) { window.__manual = 1; window.__dt = dt; }
  }, fixed, manual, dt);
  await p.goto(url, { timeout: 120000 }); await p.waitForFunction('window.__ready===true', { timeout: 200000, polling: 200 });
  await p.evaluate(() => { document.getElementById('start').hidden = true; const g = window.__g; g.controls.enableDamping = false; g.controls.maxDistance = 1e5;
    window.L = (lo, la, h) => { const [x, z] = g.ll2xz(lo, la); return [x, g.heightAt(x, z) + h, z]; }; window.P = (x, h, z) => [x, g.heightAt(x, z) + h, z]; window.HX = -1010; window.HZ = -240; window.at = (x, h, z) => P(HX + x, h, HZ + z); window.hotAt = () => { step(1); const D = g.troops.duels(); let b = null; for (const d of D) { let k = 0; for (const e of D) k += Math.max(0, 1 - Math.hypot(e.x - d.x, e.z - d.z) / 90); if (!b || k > b.k + 1e-9) b = { k, d }; } if (b) { window.HX = b.d.x; window.HZ = b.d.z; } };
    window.cam = (a, c) => { g.play.autoCam = false; g.camera.position.set(...a); g.controls.target.set(...c); g.camera.lookAt(g.controls.target); g.eng.fresh = 1; };
    window.step = (n) => { for (let i = 0; i < n; i++) { if (window.__vt) window.__vt += 1000 * (window.__dt ?? 1 / 60); window.__loop(); } }; });
  return p;
}
export async function scene(p, name, warm = 40) { const s = SC[name]; return p.evaluate(async (t, js, warm) => { const g = window.__g; window.__seed?.(777); await window.__seek(t * 3600, false); g.setPlaying(true); g.play.speed = 1; window.__seed?.(4242); hotAt(); eval(js); if (window.__manual) step(warm); return g.eng.r.getContext().getError(); }, s.t, s.js, warm); }
export const st = (a) => { a = [...a].sort((x, y) => x - y); const q = (k) => a[Math.min(a.length - 1, Math.floor(a.length * k))]; return { n: a.length, p20: q(.2), p50: q(.5), p95: q(.95), max: a.at(-1), avg: a.reduce((x, y) => x + y, 0) / a.length }; };
