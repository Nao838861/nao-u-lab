// 差し込みの途中で「スキップ」を押すと、すぐ元の画へ戻るか
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import path from 'node:path';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer'), root = process.argv[2], port = 8800 + process.pid % 900;
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 500)); if (await fetch(`http://localhost:${port}/`).then(() => 1, () => 0)) break; }
const b = await puppeteer.launch({ headless: true, protocolTimeout: 200000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try { const p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); await p.setViewport({ width: 640, height: 360 });
  await p.goto(`http://localhost:${port}/?q=light`, { timeout: 90000 }); await p.waitForFunction('window.__ready === true', { timeout: 90000 });
  await p.evaluate(async () => { await __seek(9 * 3600 + 49.5 * 60, false); document.getElementById('start').hidden = true; __g.setPlaying(true); __g.play.autoCam = true; });
  await p.waitForFunction(() => document.body.classList.contains('cutin') && !document.getElementById('fade').classList.contains('on'), { timeout: 60000 }); await new Promise(r => setTimeout(r, 1500)); const st = () => p.evaluate(() => ({ cls: document.body.className, bar: document.getElementById('cineBar').hidden, card: document.getElementById('card').hidden ? '' : document.querySelector('#card h2').textContent, L: Math.round(__g.camera.position.distanceTo(__g.controls.target)), muz: !!__g.troops.duo, agents: __g.troops.agents.count })); console.log('前', JSON.stringify(await st())); await p.click('#cineBack'); await new Promise(r => setTimeout(r, 2500)); console.log('後', JSON.stringify(await st()));
} finally { await b.close(); srv.kill(); }
