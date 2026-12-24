// 見る人の時間どおりに進め、指定した区間だけ描いて連番で残す。node ukf.mjs <根> <出力> <開始(秒,戦場)> <始> <終> <毎秒の枚数> [画質] [幅] [UI 1/0]
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer');
const [root, out, at, A, B, F = '1', Q = 'high', W = '1280'] = process.argv.slice(2), port = 8800 + process.pid % 900; fs.mkdirSync(out, { recursive: true });
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1000));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 300000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try { const p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); p.on('console', m => /ERROR|error|INVALID|WebGL/.test(m.type() + m.text()) && !/404/.test(m.text()) && console.log('CON', m.text().slice(0, 300))); await p.setViewport({ width: +W, height: Math.round(W * 9 / 16) });
  await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = 1 / 30; window.__vt = 1000; const raf = requestAnimationFrame.bind(window); performance.now = () => window.__vt; window.requestAnimationFrame = f => raf(() => f(window.__vt)); let s = 7; Math.random = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; });
  await p.goto(`http://localhost:${port}/?q=${Q}`, { timeout: 100000 }); await p.waitForFunction('window.__ready === true', { timeout: 100000 });
  await p.evaluate(async t => { await window.__seek(t, false); document.getElementById('start').hidden = true; window.__g.setPlaying(true); window.__g.play.autoCam = true; window.__R = window.__g.eng.render; }, +at);
  const step = 30 / F, N0 = Math.round(A * 30), N1 = Math.round(B * 30); let k = 0, n = 0, last = '', go = 0;
  while (k < 3000) { const pre = !go, m = pre ? 5 : step;
    const s = await p.evaluate((m, draw) => { const g = window.__g, e = g.eng, off = () => g.troops.E.uCam.value.copy(g.camera.position); for (let i = 0; i < m; i++) { e.render = draw && i >= m - 2 ? window.__R : off; window.__vt += 1000 / 30; window.__loop(); } e.render = window.__R;
      const c = document.getElementById('card'); return { t: new Date(g.play.gameT * 1000).toISOString().slice(11, 19), c: c.hidden ? '' : c.querySelector('h2')?.textContent, talk: [...document.querySelectorAll('#talk .talk')].filter(e => !e.hidden && !e.classList.contains('gone')).map(e => e.textContent.slice(0, 12)).join('/'), cls: /closetalk/.test(document.body.className) ? '寄' : /cutin/.test(document.body.className) ? '舞台' : '引', gl: e.r.getContext().getError(), P: g.camera.position.toArray().map(Math.round).join(','), ag: g.troops.agents.count }; }, m, !pre); k += m;
    const key = [s.c, s.talk, s.cls].join('|'); if (key !== last || s.gl) { console.log((k / 30).toFixed(1), s.t, key, 'cam', s.P, '個別', s.ag, 'gl', s.gl); last = key; }
    if (!go && s.cls === '寄') { go = 1; globalThis.E1 = k + (+B) * 30; } if (k > (globalThis.E1 ?? 1e9)) break; if (!pre) await p.screenshot({ path: path.join(out, String(Math.round((k / 30) * 1000)).padStart(6, '0') + '.jpg'), type: 'jpeg', quality: 88 }); await new Promise(r => setTimeout(r, 0)); }
} finally { await b.close(); srv.kill(); }
