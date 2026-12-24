// node ev.mjs <版> <出力> <仕事.json|文字列> [画質] [幅]   仕事: [{n, t:"8:53:30", sec, gap, js}]  見る人の時間どおりに進めて撮る
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer');
const [root, out, spec, Q = 'light', W = '800'] = process.argv.slice(2), port = 8800 + process.pid % 900; fs.mkdirSync(out, { recursive: true });
const jobs = JSON.parse(spec.trim()[0] === '[' ? spec : fs.readFileSync(spec, 'utf8'));
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 900));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 200000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const T0 = Date.now();
try {
  const p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); p.on('console', m => /warn|error/.test(m.type()) && /場面|ERROR|Error/.test(m.text()) && console.log('CONSOLE', m.text().slice(0, 300))); await p.setViewport({ width: +W, height: Math.round(W * 9 / 16) });
  await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = 1 / 30; window.__vt = 1000; const raf = requestAnimationFrame.bind(window); performance.now = () => window.__vt; window.requestAnimationFrame = f => raf(() => f(window.__vt)); });
  await p.goto(`http://localhost:${port}/?q=${Q}`, { timeout: 90000 }); await p.waitForFunction('window.__ready === true', { timeout: 90000 }); console.log('読込', Date.now() - T0);
  for (const J of jobs) {
    if (Date.now() - T0 > 90000) { console.log('時間切れ。残り', J.n); break; }
    const [h, m, s = 0] = J.t.split(':').map(Number);
    await p.evaluate(async t => { const g = window.__g; await window.__seek(t, false); document.getElementById('start').hidden = true; g.setPlaying(true); g.play.autoCam = true; window.__R ??= g.eng.render; }, h * 3600 + m * 60 + s);
    if (J.js) console.log(J.n, JSON.stringify(await p.evaluate(c => eval('(async()=>{' + c + '})()'), J.js)));
    let last = ''; const gap = J.gap ?? 1, N = Math.round(J.sec / gap), per = Math.max(3, Math.round(gap * 30));
    for (let i = 0; i < N; i++) {
      const s = await p.evaluate(async per => { const g = window.__g, e = g.eng; e.render = () => g.troops.E.uCam.value.copy(g.camera.position); for (let k = 0; k < per - 2; k++) { window.__vt += 1000 / 30; window.__loop(); if (k % 8 === 0) await new Promise(r => setTimeout(r, 0)); } e.render = window.__R; for (let k = 0; k < 2; k++) { window.__vt += 1000 / 30; window.__loop(); }
        const c = document.getElementById('card'), show = e => e && !e.hidden && getComputedStyle(e).display !== 'none', C = g.camera.position, Tg = g.controls.target, cl = document.body.className, ci = window.__cine?.();
        const R = Math.hypot(Tg.x - C.x, Tg.z - C.z) || 1, dx = (Tg.x - C.x) / R, dz = (Tg.z - C.z) / R; const tr = g.world.treeObstacles.filter(t => { const a = (t.x - C.x) * dx + (t.z - C.z) * dz, q = Math.abs((t.x - C.x) * dz - (t.z - C.z) * dx); return a > -t.r && a < R - 2 && q < t.r + .5 && t.top > C.y + (Tg.y - C.y) * a / R; }).length; let gd = 0; for (let k = .1; k < .95; k += .1) if (g.heightAt(C.x + (Tg.x - C.x) * k, C.z + (Tg.z - C.z) * k) > C.y + (Tg.y - C.y) * k) gd++;
        return { t: new Date(g.play.gameT * 1000).toISOString().slice(11, 19), card: show(c) ? c.querySelector('h2')?.textContent ?? '' : '', talk: [...document.querySelectorAll('#talk .talk')].filter(e => !e.hidden && !e.classList.contains('gone')).map(e => e.textContent.slice(0, 12)).join('/'), k: ci ? '差込' + (ci.e?.i ?? '') : /closetalk/.test(cl) ? '寄り' : /peek/.test(cl) ? '合間' + (window.__hot?.()?.shot?.kind ?? '') : '引き', L: Math.round(C.distanceTo(Tg)), h: Math.round((C.y - g.heightAt(C.x, C.z)) * 10) / 10, at: [Math.round(Tg.x), Math.round(Tg.z)], tr, gd }; }, per);
      const key = [s.card, s.talk, s.k].join('｜'); console.log(`${J.n} ${String(i).padStart(2, '0')} ${s.t} L${s.L} h${s.h} at${s.at} 木${s.tr} 地${s.gd} ${key === last ? '〃' : key}`); last = key;
      await p.screenshot({ path: path.join(out, `${J.n}_${String(i).padStart(2, '0')}.jpg`), type: 'jpeg', quality: 82 }); if (Date.now() - T0 > 95000) break;
    }
  }
} finally { await b.close(); srv.kill(); }
