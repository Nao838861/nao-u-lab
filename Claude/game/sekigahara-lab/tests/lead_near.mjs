// 実際に再生しながら、大将と画面上の旗本の兵（姿勢テクスチャの位置）との距離を測る。node tests/lead_near.mjs 大将@時刻 …
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const puppeteer = createRequire(import.meta.url)('puppeteer'); const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), Q = process.argv.slice(2), port = 8800 + process.pid % 900;
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1200));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 100000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try { const p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); await p.setViewport({ width: 480, height: 270 }); await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = 1 / 20; });
  await p.goto(`http://localhost:${port}/?q=light`, { timeout: 100000 }); await p.waitForFunction('window.__ready === true', { timeout: 100000 });
  await p.evaluate(() => { document.getElementById('start').hidden = true; document.getElementById('mFree').click(); });
  for (const x of Q) { const [id, h] = x.split('@'); const r = await p.evaluate(async (id, t) => { await window.__seek(t, false); const g = window.__g, T = g.troops, l = T.leads.find((l) => l.u.id === id); g.setPlaying(true); g.play.speed = 60; g.play.autoCam = false; g.controls.enableDamping = false; const out = []; let sum = 0, n = 0, mx = 0, jump = 0, lx, lz;
      const t0 = window.__sim().t; for (let i = 0; i < 200; i++) { const X = l.x || l.u.x, Z = l.z || l.u.z; g.camera.position.set(X + 60, g.heightAt(X, Z) + 230, Z + 200); g.controls.target.set(X, g.heightAt(X, Z), Z); window.__loop(); const s = window.__sim(), L = T.leads.find((q) => q.u.id === id), P = T.P2(), gl = g.eng.r; if (i % 20 !== 19) continue;
        const f = gl.properties.get(P).__webglFramebuffer, C = gl.getContext(), o = C.getParameter(C.READ_FRAMEBUFFER_BINDING), buf = new Float32Array(P.width * P.height * 4); C.bindFramebuffer(C.READ_FRAMEBUFFER, f); C.readBuffer(C.COLOR_ATTACHMENT0); C.readPixels(0, 0, P.width, P.height, C.RGBA, C.FLOAT, buf); C.bindFramebuffer(C.READ_FRAMEBUFFER, o);
        const me = [buf[L.s * 4], buf[L.s * 4 + 2]], sx = []; for (const c of L.u.cohorts) if (c.n > 0) for (const q of T.partsOf(c.id)) if (q.t <= 6) for (let k = 0; k < q.n; k++) { const j = (q.s + k) * 4; if (buf[j + 1] > -400) sx.push(Math.hypot(buf[j] - me[0], buf[j + 2] - me[1])); }
        sx.sort((a, b) => a - b); out.push([sx[0], sx[Math.min(20, sx.length - 1)], sx[sx.length >> 1]].map((v) => v?.toFixed(0)).join('/')); }
      return { out, pace: ((window.__sim().t - t0) / 10).toFixed(1) }; }, id, h * 3600); console.log(x, '最寄/20人目/中央(m):', r.out.join(' '), ' 時計', r.pace + '倍'); }
} finally { await b.close(); srv.kill(); }
