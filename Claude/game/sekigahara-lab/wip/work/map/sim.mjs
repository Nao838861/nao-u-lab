// 戦況の計算が同じか。描かずに計算だけを通し、要所で全部隊の人数と位置の印をとる。node sim.mjs <root> [full]
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import path from 'node:path';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer'); const [root, full] = process.argv.slice(2), port = 8800 + process.pid % 900;
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1200));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 95000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try { const p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); await p.setViewport({ width: 320, height: 180 }); await p.evaluateOnNewDocument((f) => { window.__manual = 1; if (f) delete window.DecompressionStream; }, !!full);
  await p.goto(`http://localhost:${port}/?q=low`, { timeout: 60000 }); await p.waitForFunction('window.__ready === true', { timeout: 60000 });
  await p.evaluate(() => { document.getElementById('start').hidden = true; window.__g.eng.render = () => {}; });
  for (const t of [9.5, 11, 12.75, 14.5, 15.25, 15.8]) console.log(await p.evaluate(async (t) => { const s0 = performance.now(); await window.__seek(t * 3600, false); const s = window.__sim(), h = (a) => a.split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7); const F = s.footwork, q = Object.values(F ?? {}).filter((v) => ArrayBuffer.isView(v)).map((v) => { let x = 0; const u = new Uint8Array(v.buffer); for (let i = 0; i < u.length; i++) x = Math.imul(x ^ u[i], 16777619) >>> 0; return x; }); return `${t} 人数 ${h(s.units.map((u) => u.n).join())} 位置 ${h(s.cohorts.map((c) => c.x + ',' + c.z + ',' + c.n).join())} 足 ${q.join('/')} 兵 ${Math.round(s.units.reduce((a, u) => a + u.n, 0))} ${Math.round(performance.now() - s0)}ms`; }, t));
} finally { await b.close(); srv.kill(); }
