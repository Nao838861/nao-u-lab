// 引いた画で、兵が行ったり来たりしていないかの検査。node tests/osc.mjs <時刻> <x> <z> [高さ=420] [秒=6] [半径=260]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer'), root = path.resolve(process.env.V);
const [T, X, Z, HH = '420', SEC = '6', RAD = '260'] = process.argv.slice(2), port = 20000 + process.pid % 20000;
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 300)); if (await fetch(`http://127.0.0.1:${port}/`).then((r) => r.ok, () => 0)) break; }
const b = await puppeteer.launch({ headless: true, protocolTimeout: 200000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); await p.setViewport({ width: 960, height: 540 }); await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = 1 / 30; });
  await p.goto(`http://localhost:${port}/?q=light${process.env.X ?? ''}`, { timeout: 100000 }); await p.waitForFunction('window.__ready === true', { timeout: 100000 });
  const [h, m] = T.split(':').map(Number);
  const r = await p.evaluate(async ({ t, X, Z, H, N, RAD }) => {
    document.getElementById('start').hidden = true; const g = window.__g; await window.__seek(t, false); g.setPlaying(true); g.play.speed = 60; g.play.autoCam = false; g.controls.enableDamping = false; g.controls.maxDistance = 1e5; g.eng.render = () => g.troops.E.uCam.value.copy(g.camera.position);
    const y = g.heightAt(X, Z); const place = () => { g.camera.position.set(X + H * .75, y + H, Z + H * .5); g.controls.target.set(X, y, Z); g.camera.lookAt(g.controls.target); }; place();
    const L = g.eng.r.getContext(), rd = () => { const rt = g.troops.P2(), w = rt.width, h = rt.height, a = new Float32Array(w * h * 4), e = new Float32Array(w * h * 4), f = g.eng.r.properties.get(rt).__webglFramebuffer, o = L.getParameter(L.READ_FRAMEBUFFER_BINDING); L.bindFramebuffer(L.READ_FRAMEBUFFER, f); L.readBuffer(L.COLOR_ATTACHMENT0); L.readPixels(0, 0, w, h, L.RGBA, L.FLOAT, a); L.readBuffer(L.COLOR_ATTACHMENT1); L.readPixels(0, 0, w, h, L.RGBA, L.FLOAT, e); L.readBuffer(L.COLOR_ATTACHMENT0); L.bindFramebuffer(L.READ_FRAMEBUFFER, o); return [a, e]; };
    for (let i = 0; i < 60; i++) window.__loop(); const S = new Map(); const g0 = g.play.gameT;
    for (let k = 0; k < N; k++) { place(); window.__loop(); const [a, e] = rd(); for (let i = 0; i < a.length; i += 4) { if (!(e[i] > 0) || e[i + 1] < .3 || Math.hypot(a[i] - X, a[i + 2] - Z) > RAD) continue; let s = S.get(i); if (!s) { S.set(i, s = { x: a[i], z: a[i + 2], dx: 0, dz: 0, rev: 0, len: 0, max: 0, px: a[i], pz: a[i + 2] }); continue; }
      s.len += Math.hypot(a[i] - s.px, a[i + 2] - s.pz); s.px = a[i]; s.pz = a[i + 2]; const ex = a[i] - s.x, ez = a[i + 2] - s.z, d = Math.hypot(ex, ez); if (d > 1.2) { if (s.dx * ex + s.dz * ez < 0 && s.dx * s.dx + s.dz * s.dz > 0) s.rev++; s.dx = ex / d; s.dz = ez / d; s.x = a[i]; s.z = a[i + 2]; s.max = Math.max(s.max, d); } } } // 1.2m 以上動いてから向きが返った回数
    const U = window.__sim().units, by = {}, V = [...S.entries()]; let all = 0; const TY = ['槍', '鉄砲', '弓', '荷', '騎馬', '武士', '旗', '大将', '馬印', '馬印'];
    const inst = g.troops.U.tInst.value.image.data, co = {}; for (const [i, s] of V) { all++; const n = i / 4, code = inst ? inst[n * 8 + 6] : -1, k = code >= 0 ? (U[Math.floor(code / 16)]?.name ?? '?') + ' ' + TY[Math.floor(code) % 16] : '全体'; const q = by[k] ??= { n: 0, osc: 0, rev: 0, len: 0 }; q.n++; q.rev += s.rev; q.len += s.len; if (s.rev >= 3) { q.osc++; const c = inst[n * 8 + 4]; (co[c] ??= { k, n: 0, rev: 0, max: 0 }); co[c].n++; co[c].rev += s.rev; co[c].max = Math.max(co[c].max, s.max); } }
    const top = Object.entries(co).sort((a, b) => b[1].n - a[1].n).slice(0, 8).map(([c, o]) => [`組${c}`, o.k, o.n + '人', '往復' + (o.rev / o.n).toFixed(1), '一歩最大' + o.max.toFixed(1) + 'm']); return { top, rate: Math.round((g.play.gameT - g0) / (N / 30)), all, by: Object.entries(by).map(([k, q]) => [k, q.n, q.osc, +(q.rev / q.n).toFixed(1), +(q.len / q.n / (N / 30)).toFixed(1)]).sort((a, b) => b[2] - a[2]).slice(0, 14) };
  }, { t: h * 3600 + m * 60, X: +X, Z: +Z, H: +HH, N: SEC * 30, RAD: +RAD });
  console.log(`時間 ${r.rate}倍 ${r.all}人`); console.log('隊・兵種 / 人数 / 3回以上往復 / 平均の往復 / 平均の速さ m/s'); for (const q of r.by) console.log(q.join('\t')); console.log('往復の多い組'); for (const q of r.top) console.log(q.join('\t'));
} finally { await b.close(); srv.kill(); }
