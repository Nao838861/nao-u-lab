// 合戦の流れを、見る人の時間どおりに進めて連番で撮る。node tests/flow.mjs <出力> <開始 h:mm> <秒> [間隔秒=1] [画質=light] [幅=960]
// 札・台詞・カメラは performance.now で動くので、仮の時計を一コマずつ進める
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), [out, at, SEC = '30', GAP = '1', Q = 'light', W = '960'] = process.argv.slice(2), port = 8800 + process.pid % 900; fs.mkdirSync(out, { recursive: true });
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1000));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 200000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); await p.setViewport({ width: +W, height: Math.round(W * 9 / 16) });
  await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = 1 / 30; window.__vt = 1000; const raf = requestAnimationFrame.bind(window); performance.now = () => window.__vt; window.requestAnimationFrame = f => raf(() => f(window.__vt)); });
  await p.goto(`http://localhost:${port}/?q=${Q}`, { timeout: 100000 }); await p.waitForFunction('window.__ready === true', { timeout: 100000 });
  const [h, m] = at.split(':').map(Number); await p.evaluate(async t => { await window.__seek(t, false); document.getElementById('start').hidden = true; window.__g.setPlaying(true); window.__g.play.autoCam = true; window.__R = window.__g.eng.render; }, h * 3600 + m * 60);
  let last = ''; const N = Math.round(SEC / GAP), per = Math.round(GAP * 30);
  for (let i = 0; i < N; i++) {
    const s = await p.evaluate(per => { const g = window.__g, e = g.eng; e.render = () => g.troops.E.uCam.value.copy(g.camera.position); for (let k = 0; k < per - 2; k++) { window.__vt += 1000 / 30; window.__loop(); } e.render = window.__R; for (let k = 0; k < 2; k++) { window.__vt += 1000 / 30; window.__loop(); }
      const c = document.getElementById('card'), show = e => e && !e.hidden && getComputedStyle(e).display !== 'none'; return { t: new Date(g.play.gameT * 1000).toISOString().slice(11, 19), card: show(c) ? c.querySelector('h2').textContent : '', talk: [...document.querySelectorAll('#talk .talk')].filter(e => !e.hidden && !e.classList.contains('gone')).map(e => e.textContent.slice(0, 14)).join('/'), cls: document.body.className, L: Math.round(g.camera.position.distanceTo(g.controls.target)), next: document.querySelector('.next-lead')?.textContent ?? '' }; }, per);
    const key = [s.card, s.talk, /closetalk/.test(s.cls) ? '寄り' : /peek/.test(s.cls) ? '合間' : '引き', s.next].join('｜'); if (key !== last) { console.log(`${(i * GAP).toFixed(1)}秒 ${s.t} 距離${s.L}m ${key}`); last = key; }
    await p.screenshot({ path: path.join(out, String(i).padStart(3, '0') + '.jpg'), type: 'jpeg', quality: 80 });
  }
} finally { await b.close(); srv.kill(); }
