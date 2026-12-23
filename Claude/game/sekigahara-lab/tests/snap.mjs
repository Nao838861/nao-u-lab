// この PC 用の撮影台。時計を手で進めるので、GPU が混んでいても同じ画になる。
// node tests/snap.mjs <出力フォルダ> <場面.json> [q=high] [幅=1280]
// 場面: [{ name, t:"10:30", lead:"ishida", secs:2, js:"撮る前に頁の中で動かす式" , steps:描く前に進めるコマ数, times:[秒,...] }]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [out, spec, q = 'high', W = '1280', H = String(Math.round(+W * 9 / 16))] = process.argv.slice(2), port = 8800 + process.pid % 900;
const list = JSON.parse(spec.trim()[0] === '[' ? spec : fs.readFileSync(spec, 'utf8')); fs.mkdirSync(out, { recursive: true });
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 1200));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 300000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); p.on('console', m => (m.type() === 'error' || /ERROR/.test(m.text())) && !/404/.test(m.text()) && console.log('CONSOLE', m.text().slice(0, 900)));
  await p.setViewport({ width: +W, height: +H }); await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = 1 / 30; });
  const t0 = Date.now(); await p.goto(`http://localhost:${port}/?q=${q}`, { timeout: 120000 }); await p.waitForFunction('window.__ready === true', { timeout: 200000 }); console.log('読込', Date.now() - t0, 'ms');
  await p.evaluate(() => {
    document.getElementById('start').hidden = true; const g = window.__g, R = g.eng.render;
    // 描かずに進める（姿勢と AI だけ動かす）
    window.skip = (n) => { g.eng.render = () => g.troops.E.uCam.value.copy(g.camera.position); for (let i = 0; i < n; i++) window.__loop(); g.eng.render = R; };
    window.cam = (p, c, fov) => { g.play.autoCam = false; g.controls.enableDamping = false; g.camera.position.set(...p); g.controls.target.set(...c); if (fov) { g.camera.fov = fov; g.camera.updateProjectionMatrix(); } g.camera.lookAt(g.controls.target); g.eng.fresh = 1; };
  });
  let at = null;
  for (const s of list) {
    if (s.t && s.t !== at) { at = s.t; const [h, m] = s.t.split(':').map(Number); await p.evaluate(async t => { await window.__seek(t, false); window.__g.setPlaying(true); window.__g.play.speed = 1; }, h * 3600 + m * 60); }
    const r = await p.evaluate(async s => { const g = window.__g; let note = ''; if (s.lead) note += 'lead ' + window.__lead(s.lead) + ' '; if (s.js) note += JSON.stringify(await eval('(async()=>{' + s.js + '})()')) + ' '; if (s.steps ?? 45) window.skip(s.steps ?? 45); for (let i = 0; i < (s.draw ?? 8); i++) window.__loop(); return note + `新 ${g.troops.heroN} 個別AI ${g.troops.agents.count} 三角形 ${(g.eng.tris / 1e6).toFixed(1)}M gl ${g.eng.r.getContext().getError()}`; }, s);
    console.log(s.name, r); await p.evaluate(u => document.body.classList.toggle('bare', !u), s.ui === true);
    await p.screenshot({ path: path.join(out, s.name + '.jpg'), type: 'jpeg', quality: 88 });
  }
} finally { await b.close(); srv.kill(); }
