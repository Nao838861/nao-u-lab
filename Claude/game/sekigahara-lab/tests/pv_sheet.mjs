// 予告編を一定の間隔で撮る。node tests/pv_sheet.mjs <出力フォルダ> [間隔秒=1.2] [q=high] [始まり=0] [終わり] [幅=960]
// PV_BRUSH=0 で人名を明朝にして見比べられる
// 環境変数 PV_SET='{"rise":{"id":"fukushima"}}' で、構成表を書き替えずに key ごとの値を試せる。PV_SEC='{"4":{"t":12.7}}' は章ごと（who は正規表現の文字列で渡す）
// 書き出し（P.save）と同じ手順で一コマずつ進めるので、上映と同じ画が出る。章ごとに別々に走らせれば並べて速くなる
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer'), root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [out, gap = '1.2', q = 'high', from = '0', to = '999', W = '960'] = process.argv.slice(2), port = 8800 + process.pid % 900; fs.mkdirSync(out, { recursive: true });
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise((r) => setTimeout(r, 1200));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 600000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
try {
  const p = await b.newPage(); p.on('pageerror', (e) => console.log('PAGEERR', e.message)); p.on('console', (m) => (m.type() === 'error' || /ERROR/.test(m.text())) && !/404/.test(m.text()) && console.log('CONSOLE', m.text().slice(0, 600)));
  await p.setViewport({ width: +W, height: Math.round(+W * 9 / 16) }); await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = 1 / 30; });
  await p.goto(`http://localhost:${port}/?q=${q}`, { timeout: 120000 }); await p.waitForFunction('window.__ready === true', { timeout: 200000 });
  await p.exposeFunction('__shot', (n, d) => fs.writeFileSync(path.join(out, n), Buffer.from(d.split(',')[1], 'base64')));
  console.log(await p.evaluate(async ({ gap, q, from, to, W, set, sec, brush }) => {
    const { TOTAL, KEY, SECTIONS } = await import('./js/pvlist.js'); for (const [k, v] of Object.entries(set)) Object.assign(KEY[k], v); for (const [k, v] of Object.entries(sec)) Object.assign(SECTIONS[k], v, v.who ? { who: new RegExp(v.who) } : {}); document.getElementById('pvSaveStart').onclick(); for (let i = 0; i < 100 && !window.__pv; i++) await new Promise((r) => setTimeout(r, 100)); window.__pv.brush = brush; let next = from, n = 0; const t0 = performance.now(), fps = 15, end = Math.min(to, TOTAL);
    await window.__pv.save({ w: W, h: Math.round(W * 9 / 16 / 2) * 2, fps, q, from, to: end, warm: 6, mute: true, onFrame: async (cv, f, c) => { const T = f / fps; if (T + 1e-4 < next) return; next += gap; n++; await window.__shot(`t${T.toFixed(gap < .1 ? 3 : 1).padStart(5, '0')}_${c.key ?? c.k}.jpg`, cv.toDataURL('image/jpeg', .85)); } });
    return `${JSON.stringify(window.__pv.spot ?? '')} ${JSON.stringify(window.__pv.log ?? "")} ${JSON.stringify(window.__pv.stageN ?? "")} ${JSON.stringify(window.__pv.foe ?? "")} ${n}枚 ${((performance.now() - t0) / 1000).toFixed(0)}秒 全長${TOTAL}秒`; }, { gap: +gap, q, from: +from, to: +to, W: +W, set: JSON.parse(process.env.PV_SET ?? '{}'), sec: JSON.parse(process.env.PV_SEC ?? '{}'), brush: process.env.PV_BRUSH !== '0' }));
} finally { await b.close(); srv.kill(); }
