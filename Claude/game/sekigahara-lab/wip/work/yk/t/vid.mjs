// node vid.mjs <根> <出力> <開始秒> <秒> [品質] [間引き]  備えの前をカメラがゆっくり動く連番
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import path from 'node:path'; import fs from 'node:fs';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer');
const [root, out, T0, SEC, q = 'high', ST = '1', F0 = '0', F1 = '9999'] = process.argv.slice(2), port = 8800 + process.pid % 900; fs.mkdirSync(out, { recursive: true });
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1200));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 300000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
process.on('SIGTERM', () => { b.process()?.kill(); srv.kill(); process.exit(1); });
try { const p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); await p.setViewport({ width: 1280, height: 720 }); await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = 1 / 30; window.__vt = 1000; const raf = requestAnimationFrame.bind(window); performance.now = () => window.__vt; window.requestAnimationFrame = f => raf(() => f(window.__vt)); });
  await p.goto(`http://localhost:${port}/?q=${q}`, { timeout: 100000 }); await p.waitForFunction('window.__ready === true', { timeout: 100000 });
  await p.addStyleTag({ content: 'body>*:not(canvas):not(:has(canvas)){visibility:hidden!important}' });
  await p.evaluate(async (t) => { document.getElementById('start').hidden = true; const g = window.__g; await window.__seek(t, false); g.setPlaying(true); g.play.speed = 60; document.getElementById('mFree').click(); g.controls.enableDamping = false; g.controls.maxDistance = 1e5;
    const P = (a, k, h) => { const x = -3317 + .2421 * k - .9703 * a, z = 159 + .9703 * k + .2421 * a; return [x, g.heightAt(x, z) + h, z]; }, mix = (u, v, s) => u.map((c, i) => c + (v[i] - c) * s);
    window.__cam = (s) => { const e = s * s * (3 - 2 * s); g.camera.position.set(...mix(P(104, -30, 21), P(74, -14, 9), e)); g.controls.target.set(...mix(P(6, 34, 0), P(2, 20, 0), e)); g.camera.fov = 42; g.camera.updateProjectionMatrix(); g.camera.lookAt(g.controls.target); }; for (let i = 0; i < 45; i++) { window.__cam(0); window.__vt += 1000 / 30; window.__loop(); } }, +T0);
  const N = SEC * 30; await p.evaluate((n, N) => { const e = window.__g.eng, r = e.render; e.render = () => window.__g.troops.E.uCam.value.copy(window.__g.camera.position); for (let k = 0; k < n; k++) { if (k > n - 8) e.render = r; window.__cam(k / N); window.__vt += 1000 / 30; window.__loop(); } e.render = r; }, +F0, N);
  for (let i = +F0; i < Math.min(N, +F1); i += +ST) { const t = await p.evaluate((i, N, st) => { for (let k = 0; k < st; k++) { window.__cam(Math.min(1, (i + k) / N)); window.__vt += 1000 / 30; window.__loop(); } return window.__g.play.gameT; }, i, N, +ST); await p.screenshot({ path: path.join(out, String(i / +ST).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 92 }); if (i % 60 === 0) console.log(i, t); }
} finally { await b.close(); srv.kill(); }
