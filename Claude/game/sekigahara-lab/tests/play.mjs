// 通しの再生にかかる秒数を数える（描かずに進める）。node tests/play.mjs [最長の秒数=900]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), MAX = +(process.argv[2] ?? 900), port = 8800 + process.pid % 900;
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1200));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 300000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); await p.setViewport({ width: 960, height: 540 }); await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = .1; const pn = performance.now.bind(performance); performance.now = () => window.__vt ?? pn(); });
  await p.goto(`http://localhost:${port}/?q=low`, { timeout: 120000 }); await p.waitForFunction('window.__ready === true', { timeout: 200000 });
  await p.evaluate(() => { const g = window.__g; document.getElementById('start').hidden = true; g.eng.render = () => g.troops.E.uCam.value.copy(g.camera.position); g.troops.runPose = () => {}; document.getElementById('start').hidden = false; document.getElementById('startBtn').click(); window.__n = { t: 0, low: 0, mid: 0, hi: 0, slow: 0, peek: 0 }; });
  for (let end = false; !end;) { const r = await p.evaluate(async (MAX) => { const g = window.__g, n = window.__n; for (let i = 0; i < 300; i++) { if (i % 10 === 0) { await new Promise(r => setTimeout(r)); document.querySelector('#card:not([hidden]) .card-actions .skip')?.click(); } const t0 = g.play.gameT; window.__vt = (window.__vt ?? performance.now()) + 100; window.__loop(); n.t += .1; const c = g.camera.position, h = c.y - g.heightAt(c.x, c.z), r = (g.play.gameT - t0) * 10; h < 40 ? n.low += .1 : h < 420 ? n.mid += .1 : n.hi += .1; if (h >= 40 && r < 50) n.slow += .1; if (document.body.classList.contains('peek')) n.peek += .1; if (!g.play.playing || n.t > MAX) return { end: 1, ...n, gt: g.play.gameT / 3600 }; } return { ...n, gt: g.play.gameT / 3600 }; }, MAX); end = !!r.end; console.log(JSON.stringify(r, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v)); }
} finally { await b.close(); srv.kill(); }
