// 主な出来事の時刻表。node ukt.mjs <根> <始まり> <終わり>  （記録を使わず通しで計算）
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import path from 'node:path';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer');
const [root, E = '17'] = process.argv.slice(2), port = 8800 + process.pid % 900;
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1200));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 110000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try { const p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); await p.setViewport({ width: 320, height: 180 }); await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = 1 / 30; });
  await p.goto(`http://localhost:${port}/?q=light`, { timeout: 100000 }); await p.waitForFunction('window.__ready === true', { timeout: 100000 });
  let n = 0; const T0 = Date.now(); for (let t = 13.4; t <= +E && Date.now() - T0 < 75000; t += .1) { const r = await p.evaluate(async t => { await window.__seek(t * 3600, false); return window.__sim().log.filter(e => e.t > 13.2 * 3600).map(e => new Date(e.t * 1000).toISOString().slice(11, 19) + ' ' + e.id); }, t); if (r.length > n) console.log(r.slice(n).join('\n')); n = r.length; }
} finally { await b.close(); srv.kill(); }
