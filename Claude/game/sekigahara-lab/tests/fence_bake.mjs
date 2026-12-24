// 竹矢来が破られる時刻を、始めから通しで計算して fence.js に書き込む。node tests/fence_bake.mjs [終わりの時刻=14.5]
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import path from 'node:path'; import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer'), root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), port = 8800 + process.pid % 900, END = +(process.argv[2] ?? 14.5), file = path.join(root, 'site/js/fence.js');
const put = (v) => fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/\/\*TABLE\*\/.*?\/\*END\*\//s, `/*TABLE*/${JSON.stringify(v)}/*END*/`)); put([[], []]);
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1200));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 300000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try { const p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); await p.setViewport({ width: 640, height: 360 }); await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = 1 / 30; });
  await p.goto(`http://localhost:${port}/?q=light`, { timeout: 120000 }); await p.waitForFunction('window.__ready === true', { timeout: 200000 });
  for (let t = 7.5 * 3600; t < END * 3600; t += 1200) { const d = await p.evaluate(async (t) => { const F = window.__g.world.fence, M = window.__M ??= [new Map(), new Map()]; for (let q = t; q < t + 1200; q += 4) { await window.__seek(q, false); F.step(window.__sim().cohorts, q, 0, true); F.dump().forEach((l, r) => l.forEach(([n, s]) => { if (!(M[r].get(n) <= s)) M[r].set(n, s); })); } return M.map((m) => [...m].sort((a, b) => a[0] - b[0])); }, t); put(d); console.log((t / 3600).toFixed(2), d.map((l) => l.length).join()); }
} finally { await b.close(); srv.kill(); }
