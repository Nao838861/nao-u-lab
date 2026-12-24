// node hlab.mjs <写し> show <出力.jpg> <JSON> cols w h   ／  node hlab.mjs <写し> meas <出力フォルダ> <JSON(光の向き入り)> w h
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer'), [root, cmd, out, spec, ...A] = process.argv.slice(2), port = 21000 + process.pid % 9000, L = JSON.parse(fs.readFileSync(spec, 'utf8'));
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1500));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 100000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try { const p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message, e.stack?.slice(0, 500))); p.on('console', m => !/404/.test(m.text()) && console.log(m.text().slice(0, 1500))); await p.goto(`http://localhost:${port}/${process.env.PG||'hikari.html'}`); await p.waitForFunction('window.__ready', { timeout: 60000 });
  if (cmd === 'hane') fs.writeFileSync(out, JSON.stringify(await p.evaluate((a) => window.hane(...a), [L.s, L.pts]))); else if (cmd === 'show') fs.writeFileSync(out, Buffer.from((await p.evaluate((a) => window.show(...a), [L, +A[0], +A[1], +A[2]])).split(',')[1], 'base64'));
  else for (const s of L) { const m = await p.evaluate((a) => window.meas(...a), [s, +A[0], +A[1]]); for (const k of ['g0', 'g1', 'p']) fs.writeFileSync(`${out}/${s.id}_${k}.bin`, Buffer.from(m[k], 'base64')); fs.writeFileSync(`${out}/${s.id}_D.bin`, Buffer.concat(m.D.map((d) => Buffer.from(d, 'base64')))); console.log('測', s.id); }
} finally { await b.close(); srv.kill(); }
