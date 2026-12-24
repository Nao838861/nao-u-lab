// 叫び・瞬き・首振りで撮り、頭に付いた部品と体の部品の食い込みを画で見る
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import path from 'node:path'; import fs from 'node:fs';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer'), [root, out] = process.argv.slice(2), port = 21000 + process.pid % 9000; fs.mkdirSync(out, { recursive: true });
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1500));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 90000, args: ['--use-angle=d3d11'] }), L = JSON.parse(fs.readFileSync('spec.json'))[0].L;
try { const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); p.on('console', (m) => /error|warn/.test(m.type()) && console.log('C', m.text().slice(0, 400))); p.on('requestfailed', (q) => console.log('F', q.url())); let n = 0;
  for (const [h, pi] of [[0, 0], [40, 0]]) { await p.goto(`http://localhost:${port}/hikari.html?game&ht=${h},${pi}`); await p.waitForFunction('window.__ready', { timeout: 20000 });
    const S = [[25, 4, 1], [80, 4, 1], [180, 8, 0]].map(([y, q, yl]) => ({ id: 'sakon', cam: [y, q, 0, 1150, 240, 230], L, yell: yl, blink: 0 })); fs.writeFileSync(`${out}/${n++}.jpg`, Buffer.from((await p.evaluate((a) => window.show(...a), [S, 3, 420, 488])).split(',')[1], 'base64')); }
} finally { await b.close(); srv.kill(); }
