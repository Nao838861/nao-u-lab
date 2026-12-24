// node irekae.mjs <出力フォルダ> [幅 高さ]：段 0（元）〜7（今）を、肖像の角度と本編の向きで
// 段：1 眉庇 2 鉢 3 錣 4 吹返 5 前立 6 襟 7 胴・袖
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import path from 'node:path'; import fs from 'node:fs';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer'), [out, w = 960, h = 1200] = process.argv.slice(2), root = 'n3', port = 21000 + process.pid % 9000; fs.mkdirSync(out, { recursive: true });
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1500));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 90000, args: ['--use-angle=d3d11'] }), S = JSON.parse(fs.readFileSync('spec.json'))[0];
try { const p = await b.newPage(); p.on('pageerror', (e) => console.log('ERR', e.message)); await p.goto(`http://localhost:${port}/irekae.html`); await p.waitForFunction('window.__ready', { timeout: 60000 }); for (let i = 0; i < 8; i++) fs.writeFileSync(`${out}/dan${i}.jpg`, Buffer.from((await p.evaluate((a) => window.show(...a), [[{ ...S, stage: i }], 1, +w, +h])).split(',')[1], 'base64')); console.log('8段'); } finally { await b.close(); srv.kill(); }
