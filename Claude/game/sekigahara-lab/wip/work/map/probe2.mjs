// 自動カメラの視錐台と地面の交わりを数える。node probe.mjs <root> <out> <h:mm> <秒> [auto|over]
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import path from 'node:path'; import fs from 'node:fs';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer');
const [root, out, at, SEC = '60', skip = '1'] = process.argv.slice(2), port = 8800 + process.pid % 900;
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1200));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 200000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const rows = []; const T0 = Date.now();
try { const p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); await p.setViewport({ width: 960, height: 540 });
  await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = .1; window.__vt = 1000; performance.now = () => window.__vt; });
  await p.goto(`http://localhost:${port}/?q=low`, { timeout: 100000 }); await p.waitForFunction('window.__ready === true', { timeout: 100000 });
  const [h, m] = at.split(':').map(Number);
  await p.evaluate(async t => { const g = window.__g; g.eng.render = () => g.troops.E.uCam.value.copy(g.camera.position); g.troops.runPose = () => {}; await window.__seek(t, false); document.getElementById('start').hidden = true; g.setPlaying(true); g.play.autoCam = true;
    window.probe = () => { const c = g.camera, V = c.position.constructor, M = window.DEM_META, hx = M.meters_x / 2, hz = M.meters_y / 2, o = c.position, r = { S: 0, W: 0, E: 0, N: 0, n: 0, dS: 0, dW: 0, dE: 0, dN: 0, near: 1e9 }; c.updateMatrixWorld(); for (let j = 0; j < 16; j++) for (let i = 0; i < 28; i++) { r.n++; const v = new V((i + .5) / 14 - 1, 1 - (j + .5) / 8, .5).unproject(c).sub(o).normalize(); let t = 2; for (let k = 0; k < 400 && t < 16000; k++) { const x = o.x + v.x * t, z = o.z + v.z * t, y = o.y + v.y * t, d = y - g.heightAt(x, z); if (d < .5) { const e = [z - hz, -hx - x, x - hx, -hz - z]; ['S', 'W', 'E', 'N'].forEach((q, a) => { if (e[a] > 0) { r[q]++; r['d' + q] = Math.max(r['d' + q], e[a]); } }); if (Math.max(...e) > 0) r.near = Math.min(r.near, t); break; } if (v.y > 0 && y > 900) break; t += Math.max(1, d * .6, t * .004); } } return r; }; }, h * 3600 + m * 60);
  let stop = false; for (let i = 0; i < +SEC && !stop; i++) {
    const r = await p.evaluate(async (skip) => { const g = window.__g; window.__c = (window.__c ?? 0) + 1; if (window.__c % 14 === 0) document.querySelector('#card:not([hidden]) .card-actions [data-next]')?.click(); for (let k = 0; k < 10; k++) { window.__vt += 100; window.__loop(); if (k % 5 == 0) await new Promise(r => setTimeout(r)); } const c = document.querySelector('#card:not([hidden])'); const card = c ? c.querySelector('h2')?.textContent : ''; const q = window.probe(), P = g.camera.position, T = g.controls.target; const s = { gt: g.play.gameT, playing: g.play.playing, card, p: [P.x | 0, P.y | 0, P.z | 0], c: [T.x | 0, T.y | 0, T.z | 0], fov: g.camera.fov | 0, ...q }; return s; }, +skip);
    rows.push(r); const f = k => (r[k] / r.n * 100 | 0) + '%/' + (r['d' + k] | 0); console.log(new Date(r.gt * 1000).toISOString().slice(11, 19), r.playing ? '' : '停', r.card, 'S' + f('S'), 'W' + f('W'), 'E' + f('E'), 'N' + f('N'), '近' + (r.near > 1e8 ? '-' : r.near | 0), r.p.join(','), '→', r.c.join(','), r.fov);
    if (Date.now() - T0 > 92000) break; }
  fs.writeFileSync(out, JSON.stringify(rows));
} finally { await b.close(); srv.kill(); }
