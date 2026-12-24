// 時刻を飛ばした時と通しの計算で、隊が崩れる時刻が同じかを比べる。node tests/jikoku.mjs
import { createRequire } from 'node:module'; import { spawn } from 'node:child_process'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer'), root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), port = 8800 + process.pid % 900;
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1200)); let bad = 0;
const B = [], launch = async () => { const b = await puppeteer.launch({ headless: true, protocolTimeout: 300000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }); B.push(b); return b; }; // 裏のページは止まるので、ブラウザを分ける
const hms = t => t == null ? '—' : new Date(t * 1e3).toISOString().slice(11, 19);
try {
  const run = async (full) => { const p = await (await launch()).newPage(); p.on('pageerror', e => { bad++; console.log('PAGEERR', e.message); }); await p.setViewport({ width: 320, height: 180 }); await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = 1 / 30; });
    if (full) { await p.setRequestInterception(true); const fs = await import('node:fs'); p.on('request', q => /\/js\/main\.js/.test(q.url()) ? q.respond({ status: 200, contentType: 'text/javascript; charset=utf-8', body: fs.readFileSync(path.join(root, 'site/js/main.js'), 'utf8').replace(/const replayFiles=\[.*?\];/s, 'const replayFiles=[];') }) : q.continue()); }
    await p.goto(`http://localhost:${port}/?q=light`, { timeout: 120000 }); await p.waitForFunction('window.__ready === true', { timeout: 200000 });
    // 飛ぶ側は、毎回別の15分の記録から入る。各隊の人数・士気・位置を同じ時刻で比べる
    return p.evaluate(async (full) => { const R = {}; for (const t of [36300, 45300, 48000, 49000, 49260, 50100, 51600, 52264, 52800, 55000]) { await window.__seek(t, false); const S = window.__sim(); R[t] = S.units.map(u => [u.id, u.status, Math.round(u.n ?? 0), +(u.morale ?? 0).toFixed(4), Math.round(u.x), Math.round(u.z)].join(',')); } return R; }, full); };
  const [a, c] = await Promise.all([run(true), run(false)]);
  for (const t in a) { const d = a[t].map((x, i) => x === c[t][i] ? null : x + ' ≠ ' + c[t][i]).filter(Boolean); if (d.length) bad++; console.log(d.length ? '×' : '○', hms(t), a[t].length + '隊', d.length ? d.length + '隊が違う ' + d.slice(0, 2).join(' / ') : '同じ'); }
} finally { for (const b of B) await b.close(); srv.kill(); } console.log(bad ? bad + '件 不合格' : '全て合格'); process.exit(bad ? 1 : 0);
