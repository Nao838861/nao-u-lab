// 時刻を飛ばすための戦況の記録を焼く。node tests/bake_replay.mjs <出力フォルダ> [間隔(分)=30]
// 始めから通しで計算し、間隔ごとに記録する。戦況の計算（battle.js）を変えたら焼き直す
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), [out, GAP = '30'] = process.argv.slice(2), port = 8800 + process.pid % 900; fs.mkdirSync(out, { recursive: true });
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1200));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 300000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage(); p.on('pageerror', e => console.log('PAGEERR', e.message)); await p.setViewport({ width: 640, height: 360 }); await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = 1 / 30; });
  // 前に焼いた記録を読むと、古い計算が混ざる。一覧を空にして始めから通しで計算する
  await p.setRequestInterception(true); p.on('request', q => { if (!/\/js\/main\.js/.test(q.url())) return q.continue(); const s = fs.readFileSync(path.join(root, 'site/js/main.js'), 'utf8'), r = s.replace(/const replayFiles=\[.*?\];/s, 'const replayFiles=[];'); if (r === s) throw new Error('replayFiles が見つからない'); q.respond({ status: 200, contentType: 'text/javascript; charset=utf-8', body: r }); });
  await p.goto(`http://localhost:${port}/?q=light`, { timeout: 120000 }); await p.waitForFunction('window.__ready === true', { timeout: 200000 });
  const list = []; let size = 0;
  for (let t = 7.5 * 3600 + GAP * 60; t < 17 * 3600 + 1; t += GAP * 60) {
    const r = await p.evaluate(async (t) => { const t0 = performance.now(); await window.__seek(t, false); const s = window.__sim(), ms = performance.now() - t0; if (s.t !== t) return { over: s.over, at: s.t, ms }; const z = await new Response(window.__record().stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(); const u = new Uint8Array(z); let c = ''; for (let i = 0; i < u.length; i += 32768) c += String.fromCharCode(...u.subarray(i, i + 32768)); return { ms, n: s.units.reduce((a, u) => a + (u.n ?? 0), 0), b64: btoa(c) }; }, t);
    if (!r.b64) { console.log('終わり', JSON.stringify(r)); break; }
    const h = crypto.createHash('sha256').update(r.b64).digest('hex').slice(0, 12), f = `${t}-${h}.js`; fs.writeFileSync(path.join(out, f), `document.currentScript.dataset.point='${r.b64}';`); size += r.b64.length; list.push({ t, path: `data/replay/${f}` }); console.log(new Date(t * 1000).toISOString().slice(11, 16), (r.b64.length / 1e6).toFixed(2) + 'MB', '計算', Math.round(r.ms) + 'ms');
  }
  fs.writeFileSync(path.join(out, 'list.json'), JSON.stringify(list)); console.log(list.length + '個', (size / 1e6).toFixed(1) + 'MB');
} finally { await b.close(); srv.kill(); }
