// 一コマごとの処理時間と、戦況計算の刻みとの重なり。node hitch.mjs <根> <時刻@部隊>
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import path from 'node:path';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer'); const root = path.resolve(process.argv[2]), [h, id] = process.argv[3].split('@'), port = 8800 + process.pid % 900;
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1000));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 110000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try { const p = await b.newPage(); await p.setViewport({ width: 640, height: 360 }); await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = 1 / 45; });
  await p.goto(`http://localhost:${port}/?q=light`, { timeout: 100000 }); await p.waitForFunction('window.__ready === true', { timeout: 100000 });
  const r = await p.evaluate(async (t, id) => { const g = window.__g; document.getElementById('start').hidden = true; document.getElementById('mFree').click(); await window.__seek(t, false); g.setPlaying(true); g.play.speed = 60; g.play.autoCam = false;
    const w = window.__sim().byId[id], c = w.cohorts.find(q => q.n), place = () => { g.camera.position.set(c.x + 10, g.heightAt(c.x + 10, c.z + 10) + 3.4, c.z + 10); g.controls.target.set(c.x, g.heightAt(c.x, c.z) + 1.4, c.z); };
    const T = [], S = [], A = []; let at = 0; const A0 = g.troops.agents.tick; try { g.troops.agents.tick = function (...a) { const q = performance.now(), o = A0.apply(this, a); at += performance.now() - q; return o; }; } catch {}
    for (let i = 0; i < 260; i++) { if (i < 60) place(); await new Promise(requestAnimationFrame); at = 0; const s0 = window.__sim().t, q = performance.now(); window.__loop(); if (i >= 80) { T.push(performance.now() - q); S.push(window.__sim().t !== s0); A.push(at); } }
    const med = (v) => { const s = [...v].sort((a, b) => a - b); return +s[s.length >> 1].toFixed(1); }, on = T.filter((_, i) => S[i]), off = T.filter((_, i) => !S[i]); return { 刻みのないコマ: med(off), 刻みのコマ: med(on), 刻みの最大: Math.max(...on).toFixed(1), 個別AI: med(A), 重いコマ: T.map((v, i) => v > med(off) * 1.8 ? `${i}${S[i] ? '刻' : ''}:${v.toFixed(0)}` : 0).filter(Boolean).join(' ') }; }, h * 3600, id);
  console.log(process.argv[3], JSON.stringify(r)); } finally { await b.close(); srv.kill(); }
