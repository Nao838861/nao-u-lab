// 予告編を MP4 に書き出す。node tests/pv_export.mjs <出力.mp4> [高さ=1080] [毎秒=30] [q=high] [始まり=0] [終わり]
// 「live」を出力名にすると、書き出さずに画面と同じ上映を最後まで流し、章の切り替わりと止まりを調べる
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer'), root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [out, H = '1080', fps = '30', q = 'high', from = '0', to = '999'] = process.argv.slice(2), port = 8800 + process.pid % 900, live = out === 'live';
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1200));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 3600000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
try {
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('PAGEERR', e.message)); p.on('console', (m) => (m.type() === 'error' || /ERROR/.test(m.text())) && !/404/.test(m.text()) && console.log('CONSOLE', m.text().slice(0, 600)));
  await p.setViewport({ width: 1280, height: 720 }); await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = 1 / 30; });
  await p.goto(`http://localhost:${port}/?q=${live ? 'medium' : q}`, { timeout: 120000 }); await p.waitForFunction('window.__ready === true', { timeout: 200000 });
  if (live) console.log(await p.evaluate(async () => {
    document.getElementById('pvStart').onclick(); for (let i = 0; i < 100 && !window.__pv; i++) await new Promise((r) => setTimeout(r, 100)); const pv = window.__pv, log = []; let sec = -2, t0 = performance.now(), last = t0, stall = 0, T = 0, frames = 0, dark = 0;
    while (pv.state !== 'end' && performance.now() - t0 < 200000) { const n = performance.now(); window.__dt = Math.min(.25, (n - last) / 1000 || .001); last = n; window.__loop(); frames++; if (pv.state === 'play') { if (pv.T === T) stall += window.__dt; T = pv.T; if (pv.cur?.k && pv.dark) dark++; } if (pv.sec !== sec) { sec = pv.sec; log.push(`章${sec}@${pv.T.toFixed(1)}s`); } await new Promise((r) => setTimeout(r, 1)); }
    return `${log.join(' ')} 状態 ${pv.state} 実時間 ${((performance.now() - t0) / 1000).toFixed(0)}s コマ ${frames} 読込待ち ${stall.toFixed(1)}s 画があるのに暗いコマ ${dark}`; }));
  else {
    const w = fs.createWriteStream(out); await p.exposeFunction('__write', (s) => { w.write(Buffer.from(s, 'base64')); }); await p.exposeFunction('__say', (s) => console.log(s));
    await p.evaluate(async (o) => {
      const { TOTAL } = await import('./js/pvlist.js'); document.getElementById('pvSaveStart').onclick(); for (let i = 0; i < 100 && !window.__pv; i++) await new Promise((r) => setTimeout(r, 100)); const t0 = performance.now(); let n = 0;
      const blob = await window.__pv.save({ h: o.H, fps: o.fps, q: o.q, from: o.from, to: Math.min(o.to, TOTAL), onFrame: async (cv, f) => { if (++n % 300 === 0) await window.__say(`${n}コマ ${((performance.now() - t0) / 1000).toFixed(0)}秒`); } });
      const u = new Uint8Array(await blob.arrayBuffer()); for (let i = 0; i < u.length; i += 3e6) { let s = ''; const c = u.subarray(i, i + 3e6); for (let k = 0; k < c.length; k += 32768) s += String.fromCharCode(...c.subarray(k, k + 32768)); await window.__write(btoa(s)); } await window.__say(`できた ${(u.length / 1e6).toFixed(0)}MB ${((performance.now() - t0) / 1000).toFixed(0)}秒`);
    }, { H: +H, fps: +fps, q, from: +from, to: +to }); await new Promise((r) => w.end(r));
  }
} finally { await b.close(); srv.kill(); }
