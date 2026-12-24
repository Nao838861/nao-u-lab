// 上の説明の検査。ドラマを仮の時計で通しで流し（描画は飛ばす）、出来事ごとに「説明が出たか・何秒出たか・読むのに足りるか・寄りの間も残るか」を表にする
// 井伊直政が撃たれる場面（ii_wound）だけは、先に題を出すと結末が分かるので、説明は専用の場面の後に出る。場面が終わるまで画面のどこにも「直政、撃たれる」が出ないこと、終わったら出ることも見る。CARDS_SKIP=1 を付けると、その場面を飛ばした時を見る
// node tests/cards.mjs <出力.md> [もしも（例 kobaya=west,kikkawa=open。無ければ -）] [最長の秒数=2400] [調べる版のフォルダ=この版] [始める時刻 h:mm]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const puppeteer = createRequire('D:/AI/Nao_u_BOT/Claude/node_modules/')('puppeteer');
const [OUT, IF = '-', MAX = '2400', DIR, FROM] = process.argv.slice(2), root = path.resolve(DIR ?? path.join('D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/main/w_f3')), port = 8800 + process.pid % 900;
const srv = spawn('python', [path.join(root, 'serve.py'), String(port)], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 1200));
const b = await puppeteer.launch({ headless: true, protocolTimeout: 300000, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const errs = []; let R;
try {
  const p = await b.newPage(); p.on('pageerror', e => { errs.push(e.message); console.log('PAGEERR', e.message); }); p.on('console', m => { if (m.type() === 'warn' && /場面を飛ばし/.test(m.text())) { errs.push(m.text()); console.log(m.text()); } }); await p.setViewport({ width: 1280, height: 720 });
  await p.evaluateOnNewDocument(() => { window.__manual = 1; window.__dt = 1 / 15; window.__vt = 1000; const raf = requestAnimationFrame.bind(window); performance.now = () => window.__vt; window.requestAnimationFrame = f => raf(() => f(window.__vt)); });
  await p.goto(`http://localhost:${port}/?q=light${IF === '-' ? '' : '&if=' + encodeURIComponent(IF)}`, { timeout: 120000 }); await p.waitForFunction('window.__ready === true', { timeout: 200000 });
  if (FROM) await p.evaluate(async t => { await window.__seek(t, false); }, FROM.split(':').reduce((h, m) => h * 3600 + m * 60));
  await p.evaluate(SKIPCUT => {
    const g = window.__g; g.eng.render = () => g.troops.E.uCam.value.copy(g.camera.position); g.troops.runPose = () => {}; document.getElementById('start').hidden = false; document.getElementById('startBtn').click();
    window.__c = { skip: SKIPCUT, late: null, t: 0, S: [], cur: null, still: 0, stillWhy: {}, sum: null, end: '' };
    const card = document.getElementById('card'), sum = document.getElementById('summary'), box = document.createElement('i');
    const shown = (e) => { if (e.hidden) return false; const s = getComputedStyle(e); if (s.display === 'none' || s.visibility === 'hidden') return false; const r = e.getBoundingClientRect(); return r.width > 40 && r.height > 20 && r.top < innerHeight - 20 && r.bottom > 20; };
    window.__stepCards = () => {
      const c = window.__c, B = document.body.classList, t0 = g.play.gameT; window.__vt += 1000 / 15; window.__loop(); c.t += 1 / 15;
      const up = shown(card), title = up ? card.querySelector('h2')?.textContent ?? '' : '', close = B.contains('closetalk') || B.contains('cutin'), key = title && title + '|' + card.querySelector('.meta time')?.textContent;
      // 後に出す説明：起きてから説明が出るまで、画面の字と目盛りの名前に結末が出ていないか
      if (!c.late && window.__sim().fired.has('ii_wound')) c.late = { from: c.t, cut: 0, leak: 0, where: '', out: null, up: null };
      const L = c.late, hid = L && L.up === null; if (hid) {
        const cut = B.contains('cutin'); if (title.includes('直政、撃たれ') && !cut && (L.cut || c.t - L.from > 30)) L.up = c.t; else { for (const q of ['card', 'log', 'dispatch', 'cineText', 'talk', 'labels', 'retreat-detail', 'retreat-road']) { const e = document.getElementById(q); if (e && shown(e) && /直政、撃たれ|直政を撃ち/.test(e.innerText)) { L.leak += 1 / 15; L.where ||= q; break; } } if ([...document.querySelectorAll('#timeline [title]')].some(e => /直政、撃たれ/.test(e.title))) L.where ||= '目盛り'; }
        if (cut) { L.cut += 1 / 15; if (c.skip && L.cut > 1) document.getElementById('cineBack').click(); } else if (L.cut && L.out === null) L.out = c.t; }
      if (c.cur && c.cur.key !== key) c.cur = null; // 題が替わったか、消えた
      if (title) { if (!c.cur) { c.cur = c.S.find(s => s.key === key) ?? null; if (!c.cur) { c.cur = { key, title, from: c.t, on: 0, before: null, close: 0, closeOn: 0, red: false, bg: '' }; c.S.push(c.cur); } } const s = c.cur; s.on += 1 / 15; s.to = c.t; s.red = card.classList.contains('turn'); if (close && s.before === null) s.before = s.on; }
      // 寄りの間に、その出来事の説明が見えている割合。説明が消えていても、直前の出来事の寄りとして数える
      if (close && !(hid && B.contains('cutin'))) { const s = c.cur ?? c.S.at(-1); if (s) { s.close += 1 / 15; if (title && c.cur === s) s.closeOn += 1 / 15; } }
      if (g.play.playing && g.play.gameT === t0 && !card.classList.contains('cine')) c.still += 1 / 15;
      if (!c.sum && shown(sum)) c.sum = { t: c.t, gt: g.play.gameT };
    };
  }, !!process.env.CARDS_SKIP);
  const lim = +MAX; let last = 0;
  for (;;) {
    const r = await p.evaluate(async lim => { const c = window.__c; for (let i = 0; i < 450; i++) { if (i % 3 === 0 || document.body.classList.contains('cine')) await new Promise(r => setTimeout(r)); const g0=window.__g.play.gameT; window.__stepCards(); if (!(window.__g.play.gameT>0) && !window.__bad) { window.__bad = JSON.stringify({ g0, t: c.t, top: c.S.at(-1)?.title, cls: document.body.className, play: Object.fromEntries(Object.entries(window.__g.play).filter(([k,v])=>typeof v!=='object'&&typeof v!=='function').map(([k,v])=>[k,String(v)])) }); c.end='NaN'; } if (c.sum && c.t > c.sum.t + 1) c.end = '結果の画面'; if (c.t > lim) c.end ||= '時間切れ'; if (c.end) break; } return { bad: window.__bad && window.__bad + '\nNANAT ' + window.__nanAt, t: c.t, gt: window.__g.play.gameT / 3600, n: c.S.length, end: c.end, top: c.S.at(-1)?.title, over: window.__sim().over, playing: window.__g.play.playing }; }, lim);
    if (r.bad) { console.log(r.bad); break; } if (r.t - last > 50 || r.end) { console.log(`${r.t.toFixed(0)}秒 ${r.gt.toFixed(2)}時 説明${r.n} ${r.top} ${r.playing ? '' : '停止中'}`); last = r.t; } if (r.end) break;
  }
  R = await p.evaluate(() => { const S = window.__sim(), c = window.__c, txt = h => h.replace(/<[^>]*>/g, ''); return { late: c.late, S: c.S, t: c.t, end: c.end, sum: c.sum, still: c.still, ev: S.cardHistory.map(([i, info]) => ({ id: S.log[i].id, t: S.log[i].t, title: info.title, n: txt(info.body).length, cine: !!info.cine, talk: !!LINES[S.log[i].id]?.length })), all: Object.entries(EVENTS).map(([id, e]) => [id, e.title, e.tag]), win: S.result && S.result.winner }; });
} finally { await b.close(); srv.kill(); }
const hm = t => `${t / 3600 | 0}:${String((t % 3600) / 60 | 0).padStart(2, '0')}`, f = v => v.toFixed(1), SKIP = ['fuwa', 'hidetada', 'otsu'];
const late = (L, s) => !L ? '' : !L.cut ? '専用の場面が出ない' : L.leak || L.where ? `先に結末が見える ${f(L.leak)}秒（${L.where}）` : L.up === null ? '場面の後に説明が出ない' : '';
let ng = 0, reds = 0, shown = 0; const rows = R.ev.map(e => {
  const s = R.S.find(s => s.title === e.title && s.key.includes('|' + hm(e.t))), need = Math.max(4, e.n * .11); let j;
  const on = s?.on ?? 0, open = SKIP.includes(e.id), fin = e.id === 'finale' && !s; if (s && !e.cine) shown++; if (s?.red) reds++;
  if (e.cine) j = s ? '図の札' : open ? '履歴だけ（従来から）' : fin ? '締めの映像に替えた' : '出ない'; else if (!s) j = '**出ない**'; else if (on < need - .1) j = `**${f(need - on)}秒 不足**`; else j = '合'; if (s?.close > .5 && s.closeOn < s.close - .5) j += `／**寄りの途中 ${f(s.close - s.closeOn)}秒 消える**`; if (e.id === 'ii_wound') { const x = late(R.late); j += x ? `／**${x}**` : `／場面 ${f(R.late.cut)}秒の間は伏せ、終わって ${f(R.late.up - R.late.out)}秒で出た`; } if (/\*\*/.test(j)) ng++;
  return `| ${hm(e.t)} | ${e.id} | ${e.title} | ${s?.red ? '赤' : s && !e.cine ? '灰' : '—'} | ${s ? f(s.from) : '—'} | ${s ? f(on) : '出ない'} | ${e.n} | ${e.cine ? '—' : f(need)} | ${s?.close > .5 ? f(s.before) : '—'} | ${s?.close > .5 ? `${f(s.closeOn)}／${f(s.close)}` : '—'} | ${j} |`;
});
const seen = new Set(R.ev.map(e => e.id)), rest = R.all.filter(([id]) => !seen.has(id));
const md = `# 上の説明の検査　${IF === '-' ? '史実どおり' : 'もしも ' + IF}\n\n調べた版：${path.basename(root)}　／　通し ${f(R.t)}秒（${R.end}${R.sum ? `、${hm(R.sum.gt)}` : ''}）　／　勝者 ${R.win}　／　説明 ${shown}件　赤 ${reds}件（${(reds / shown * 100 || 0).toFixed(0)}%）　／　説明の間に時計が止まった合計 ${f(R.still)}秒　／　**問題 ${ng}件**${errs.length ? `　／　エラー ${errs.length}件 ${errs[0]}` : ''}\n\n要る秒 = 文字数×0.11秒（最短4秒）。寄りの前 = 寄り・専用の場面に入る前に説明が見えていた秒。寄りの間 = 寄りのうち説明が見えていた秒／寄り全体の秒。\n\n| 時刻 | id | 題 | 色 | 出始め(秒) | 出ていた秒 | 文字 | 要る秒 | 寄りの前 | 寄りの間 | 判定 |\n|---|---|---|---|---|---|---|---|---|---|---|\n${rows.join('\n')}\n\n## この流れでは起きない出来事（${rest.length}件）\n\n${rest.map(([id, t, g]) => `${id}「${t}」(${g})`).join('、')}\n`;
fs.writeFileSync(OUT, md); console.log(`説明${shown} 赤${reds} 問題${ng} 通し${f(R.t)}秒 → ${OUT}`);
