// node lab.mjs <写し> <出力.jpg> <JSON or file> cols w h ['js']
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer'); const [root, out, spec, cols, w, h, js] = process.argv.slice(2), port = 21000 + process.pid % 9000, L = JSON.parse(spec.trim()[0] === '[' ? spec : fs.readFileSync(spec, 'utf8'));
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 900));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 100000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try { const p = await b.newPage(); await p.evaluateOnNewDocument(() => { globalThis.__AWASE = true; }); p.on('pageerror', e => console.log('PAGEERR', e.message, e.stack?.slice(0, 500))); p.on('console', m => !/404/.test(m.text()) && console.log(m.text().slice(0, 600))); await p.goto(`http://localhost:${port}/facelab.html`); await p.waitForFunction('window.__ready', { timeout: 60000 }); if (js) console.log(JSON.stringify(await p.evaluate(js)));
  fs.writeFileSync(out, Buffer.from((await p.evaluate((a) => window.show(...a), [L, +cols, +w, +h])).split(',')[1], 'base64')); } finally { await b.close(); srv.kill(); }
