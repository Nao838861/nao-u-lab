// 頁の中で式を動かして結果を出す。node pr.mjs <根> <jsファイル> [品質]
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import path from 'node:path'; import fs from 'node:fs';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer');
const [root, file, q = 'light'] = process.argv.slice(2), port = 8800 + process.pid % 900;
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1200));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 110000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
process.on('SIGTERM', () => { b.process()?.kill(); srv.kill(); process.exit(1); });
try { const p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); p.on('console', m => (m.type() === 'error' || /ERROR/.test(m.text())) && !/404/.test(m.text()) && console.log('CONSOLE', m.text().slice(0, 900))); await p.setViewport({ width: 320, height: 180 }); await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = 1 / 30; });
  await p.goto(`http://localhost:${port}/?q=${q}`, { timeout: 100000 }); await p.waitForFunction('window.__ready === true', { timeout: 100000 });
  const r = await p.evaluate('(async()=>{' + fs.readFileSync(file, 'utf8') + '})()'); console.log(typeof r === 'string' ? r : JSON.stringify(r, null, 1));
} finally { await b.close(); srv.kill(); }
