// 引きの検査。激戦の近くから上へ引きながら、兵一人ずつの速さ・時間の進み・個別に動く人数を数える
// node tests/pull.mjs <出力フォルダ> [時刻=10:20] [引く秒=8] [絵を撮る間隔(秒)=0]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [out, T = '10:20', SEC = '8', SHOT = '0'] = process.argv.slice(2), port = 8800 + process.pid % 900; fs.mkdirSync(out, { recursive: true });
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1200));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 300000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); p.on('console', m => (m.type() === 'error' || /ERROR/.test(m.text())) && !/404/.test(m.text()) && console.log('CONSOLE', m.text().slice(0, 900)));
  await p.setViewport({ width: 1280, height: 720 }); await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = 1 / 30; });
  await p.goto(`http://localhost:${port}/?q=medium`, { timeout: 120000 }); await p.waitForFunction('window.__ready === true', { timeout: 200000 });
  const [h, m] = T.split(':').map(Number);
  const info = await p.evaluate(async (t) => {
    document.getElementById('start').hidden = true; const g = window.__g; await window.__seek(t, false); g.setPlaying(true); g.play.speed = 60; g.play.autoCam = false; g.controls.enableDamping = false; g.controls.maxDistance = 1e5;
    const R = g.eng.render; g.eng.render = () => g.troops.E.uCam.value.copy(g.camera.position); for (let i = 0; i < 20; i++) window.__loop(); g.eng.render = R;
    const D = g.troops.duels().map(d => [d, g.troops.duels().filter(e => Math.hypot(e.x - d.x, e.z - d.z) < 150).length]).sort((x, y) => y[1] - x[1])[0]?.[0]; if (!D) return 'no duel';
    const q = window.__q = { D, set(k) { const h = 7 * Math.pow(420 / 7, k), back = 26 + h * 1.15, y = g.heightAt(D.x, D.z); const x = D.x + D.dz * back, z = D.z - D.dx * back; g.camera.position.set(x, Math.max(y, g.heightAt(x, z)) + h, z); g.controls.target.set(D.x, y + 1, D.z); g.camera.lookAt(g.controls.target); } };
    window.light = (on) => { g.eng.render = on ? () => g.troops.E.uCam.value.copy(g.camera.position) : R; };
    const PW = 512, rd = () => { const rt = g.troops.P2(), PH = rt.height, a = new Float32Array(PW * PH * 4), e = new Float32Array(PW * PH * 4); const L = g.eng.r.getContext(), f = g.eng.r.properties.get(rt).__webglFramebuffer, o = L.getParameter(L.READ_FRAMEBUFFER_BINDING); L.bindFramebuffer(L.READ_FRAMEBUFFER, f); L.readBuffer(L.COLOR_ATTACHMENT0); L.readPixels(0, 0, PW, PH, L.RGBA, L.FLOAT, a); L.readBuffer(L.COLOR_ATTACHMENT1); L.readPixels(0, 0, PW, PH, L.RGBA, L.FLOAT, e); L.readBuffer(L.COLOR_ATTACHMENT0); for (let i = 0; i < a.length; i += 4) if (!(e[i] > 0) || e[i + 1] < .3) a[i] = 0; /* 見えている者だけを数える */ L.bindFramebuffer(L.READ_FRAMEBUFFER, o); return a; }; q.rd = rd;
    q.step = () => { const t0 = g.play.gameT; window.__loop(); const a = rd(), rate = (g.play.gameT - t0) * 30, o = q.o; q.o = a; if (!o) return null; const c = g.camera.position, v = []; let turn = 0, jump = 0; const fr = new g.T3.Frustum().setFromProjectionMatrix(new g.T3.Matrix4().multiplyMatrices(g.camera.projectionMatrix, g.camera.matrixWorldInverse)), P = new g.T3.Vector3(); for (let i = 0; i < a.length; i += 4) { if (!a[i] || !o[i]) continue; const d = Math.hypot(a[i] - c.x, a[i + 2] - c.z); if (d > 700 || !fr.containsPoint(P.set(a[i], a[i + 1] + 1, a[i + 2]))) continue; const s = Math.hypot(a[i] - o[i], a[i + 2] - o[i + 2]) * 30; if (s > 150) { jump++; continue; } v.push(s); let w = Math.abs(a[i + 3] - o[i + 3]) % 6.2832; if (w > 3.1416) w = 6.2832 - w; if (w * 30 > 7) turn++; } v.sort((x, y) => x - y); const at = (k) => +(v[Math.floor((v.length - 1) * k)] ?? 0).toFixed(1); return { h: Math.round(c.y - g.heightAt(c.x, c.z)), rate: +rate.toFixed(1), n: v.length, p50: at(.5), p90: at(.9), p99: at(.99), run: +(v.filter(s => s > 9).length / v.length * 100).toFixed(1), turn, jump, ag: g.troops.agents.count }; };
    q.set(0); g.eng.fresh = 1; window.light(true); for (let i = 0; i < 75; i++) window.__loop(); return { x: Math.round(D.x), z: Math.round(D.z), hh: g.play.gameT / 3600 };
  }, h * 3600 + m * 60); console.log(JSON.stringify(info));
  const N = SEC * 30, E = SHOT * 30, tail = 60, rows = []; for (let i = 0; i < N + tail; i++) { const shot = E && i % E === 0; const r = await p.evaluate((k, shot) => { const q = window.__q; q.set(k); if (shot) window.light(false); const r = q.step(); if (shot) window.light(true); return r; }, Math.min(1, i / N), shot); if (r) rows.push(r); if (shot) await p.screenshot({ path: path.join(out, `p${String(i).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 85 }); }
  for (let i = 0; i < rows.length; i += 15) { const w = rows.slice(i, i + 15), mx = (k) => Math.max(...w.map(r => r[k])); console.log((i / 30).toFixed(1).padStart(4) + 's', 'h' + String(w[0].h).padStart(4), 'rate', String(mx('rate')).padStart(5), 'n', w[0].n, 'p50', mx('p50'), 'p90', mx('p90'), 'p99', mx('p99'), '>9m/s', mx('run') + '%', 'turn', mx('turn'), 'jump', mx('jump'), 'ag', w[0].ag, '→', w.at(-1).ag); }
  fs.writeFileSync(path.join(out, 'rows.json'), JSON.stringify(rows));
} finally { await b.close(); srv.kill(); }
