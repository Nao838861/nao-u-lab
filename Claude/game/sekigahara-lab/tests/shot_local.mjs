// この PC 用: node tests/shot_local.mjs <出力フォルダ> [q=high]   （serve.py を自分で起動し、終わったら止める）
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [out = '.', q = 'high'] = process.argv.slice(2), port = 8791;
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 1500));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 300000,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  for (const [name, query] of [['start', ''], ['battle', '&t=10:30&play=1&focus=ishida,kuroda'], ['betray', '&t=12:10&play=1&focus=kobayakawa,otani']]) {
    const p = await b.newPage(), errs = [];
    p.on('pageerror', e => errs.push(e.message));
    p.on('console', m => m.type() === 'error' && errs.push(m.text()));
    await p.setViewport({ width: 1600, height: 900 });
    const t0 = Date.now();
    await p.goto(`http://localhost:${port}/?q=${q}${query}`, { timeout: 120000 });
    await p.waitForFunction('window.__ready === true', { timeout: 180000 });
    const load = Date.now() - t0;
    await new Promise(r => setTimeout(r, 8000));
    const fps = await p.evaluate(() => new Promise(ok => { let n = 0; const s = performance.now();
      const f = () => { n++; const d = performance.now() - s; d > 4000 ? ok(+(n * 1000 / d).toFixed(1)) : requestAnimationFrame(f); }; requestAnimationFrame(f); }));
    await p.screenshot({ path: path.join(out, name + '.png') });
    console.log(name, `読込 ${load}ms`, `${fps}fps`, JSON.stringify(errs));
    await p.close();
  }
} finally { await b.close(); srv.kill(); }
