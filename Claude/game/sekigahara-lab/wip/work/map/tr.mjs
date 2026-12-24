import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import path from 'node:path'; import fs from 'node:fs';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer'); const [root, out] = process.argv.slice(2), port = 8800 + process.pid % 900;
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1200));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 90000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try { const p = await b.newPage(); await p.evaluateOnNewDocument(() => { window.__manual = 1; }); await p.goto(`http://localhost:${port}/?q=high`, { timeout: 100000 }); await p.waitForFunction('window.__ready === true', { timeout: 100000 });
  const s = await p.evaluate(() => { const W = window.__g.world, n = W.treeCount * 8, u = new Uint8Array(W.treeData.buffer, 0, n * 4); let s = ''; for (let i = 0; i < u.length; i += 30000) s += btoa(String.fromCharCode(...u.subarray(i, i + 30000))); return s; }); fs.writeFileSync(out, Buffer.from(s, 'base64'));
} finally { await b.close(); srv.kill(); }
