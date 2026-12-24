// 冒頭の説明を飛ばす動作の検査。node tests/skip.mjs
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), port = 8800 + process.pid % 900;
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1000));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 100000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] }); let bad = 0; const ok = (n, c, x = '') => { if (!c) bad++; console.log(c ? '合' : '否', n, x); };
try {
  const p = await b.newPage(); p.on('pageerror', e => { bad++; console.log('PAGEERR', e.message); }); await p.setViewport({ width: 640, height: 360 });
  await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = 1 / 15; const raf = requestAnimationFrame.bind(window); window.__vt = 1000; performance.now = () => window.__vt; window.requestAnimationFrame = (f) => raf(() => f(performance.now())); });
  await p.goto(`http://localhost:${port}/?q=low`, { timeout: 100000 }); await p.waitForFunction('window.__ready === true', { timeout: 100000 });
  const st = () => p.evaluate(() => ({ t: document.querySelector('#timeline')?.innerText.match(/\d+:\d\d/)?.[0], card: !document.getElementById('card').hidden && document.querySelector('#card h2').textContent, log: [...document.querySelectorAll('#log li')].map(l => l.textContent.trim().slice(0, 40)), nx: document.querySelector('#card [data-next]')?.hidden }));
  // n 回だけ進め、出た札の題を順に集める
  const once = (n, stop) => p.evaluate(async (n, stop) => { const seen = []; for (let i = 0; i < n; i++) { window.__vt += 66; window.__loop(); if (i % 12 === 0) await new Promise(r => setTimeout(r, 0)); const c = document.getElementById('card'), t = c.hidden ? '' : c.querySelector('h2').textContent; if (seen.at(-1) !== t) seen.push(t); if (stop && t === stop) break; } return seen; }, n, stop);
  const run = async (n, stop) => { const all = []; for (let i = 0; i < n; i += 200) { for (const s of await once(Math.min(200, n - i), stop)) if (all.at(-1) !== s) all.push(s); if (stop && all.at(-1) === stop) break; } return all; };
  const ONLY = process.argv[2], [C0, C1] = (process.argv[3] ?? '0-9').split('-').map(Number); // skip か long だけを走らせる。skip 0-3 のように範囲も選べる（分けて並べると速い）
  const OPEN = ['天下分け目', '関ヶ原、夜明け', 'なぜ関ヶ原なのか', '来ない3万8千', 'もう一つの戦場、大津城'];
  const click = (s) => p.evaluate((s) => document.querySelector(s).click(), s), restart = async () => { await p.evaluate(async () => { await window.__seek(7.5 * 3600, true); }); };
  const SHOW = OPEN.slice(0, 2); // 自動で出るのは2枚。残りは履歴から読める
  const cases = [['1枚目でボタン', 0, () => click('#card [data-skip]')], ['1枚目で Esc', 0, () => p.keyboard.press('Escape')], ['1枚目で Enter', 0, () => p.keyboard.press('Enter')], ['1枚目で Space', 0, () => p.keyboard.press('Space')], ['2枚目で Esc', 1, () => p.keyboard.press('Escape')], ['2枚目でボタン', 1, () => click('#card [data-skip]')]];
  await click('#startBtn');
  for (const [name, k, act] of ONLY === 'long' ? [] : cases.slice(C0, C1)) {
    await restart(); await p.evaluate(() => { document.activeElement?.blur(); window.__g.setPlaying(true); });
    let first = await run(60, OPEN[0]); ok(name + '：1枚目が出る', first.at(-1) === OPEN[0], JSON.stringify(first));
    for (let i = 0; i < k; i++) { await p.evaluate(() => document.querySelector('#card .cine-fig').dispatchEvent(new Event('cine-end'))); await click('#card [data-next]'); await run(900, OPEN[i + 1]); }
    const a = await st(); ok(name + '：対象の札', a.card === OPEN[k], a.card); await act(); const c = await st(); ok(name + '：その場で閉じる', !c.card, c.t);
    const seen = (await run(420, '霧が晴れはじめる')).filter(Boolean), d = await st(); ok(name + '：残りの冒頭の札は出ず、次は霧', seen.length === 1 && seen[0] === '霧が晴れはじめる', JSON.stringify(seen) + ' ' + d.t); ok(name + '：履歴に5枚', OPEN.every(o => d.log.some(l => l.includes(o)))); 
  }
  if (ONLY !== 'skip') {
  if (ONLY) { await restart(); await p.evaluate(() => window.__g.setPlaying(true)); await run(60, OPEN[0]); await click('#card [data-skip]'); }
  const later = (await run(2600)).filter(Boolean), e = await st(); ok('途中の札は一枚ずつ出て、時計が進み続ける', later.length >= 3, JSON.stringify(later) + ' ' + e.t);
  await restart(); await p.evaluate(() => window.__g.setPlaying(true)); const all = (await run(3000, '霧が晴れはじめる')).filter(Boolean); ok('何も押さなければ2枚を順に見せ、そのまま霧へ進む', JSON.stringify(all.slice(0, 3)) === JSON.stringify([...SHOW, '霧が晴れはじめる']), JSON.stringify(all));
  }
} finally { await b.close(); srv.kill(); } console.log(bad ? `不合格 ${bad}` : '全て合格');
