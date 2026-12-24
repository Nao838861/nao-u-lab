import sys,re,subprocess,base64; sys.path.insert(0,'../end_out')
from _sub import sub
# 筆の字（手元の Yuji Boku から、要る字だけ）
chars=''.join(sorted(set('東軍の勝利西軍決着つかず武将図鑑CG技術解説もしも')))
subprocess.run([sys.executable,'-m','fontTools.subset','../font/YujiBoku-Regular.ttf','--text='+chars,'--flavor=woff','--output-file=../end_out/_end.woff','--no-hinting','--desubroutinize'],check=True)
b=base64.b64encode(open('../end_out/_end.woff','rb').read()).decode()
open('site/ending_font.css','w',encoding='utf8',newline='').write('/* 結びの一枚絵の筆の字。Yuji Boku（SIL Open Font License 1.1）から、使う字だけを抜いたもの：'+chars+' */\r\n@font-face { font-family: "Seki Brush End"; src: url(data:font/woff;base64,'+b+') format("woff"); font-display: block; }\r\n')
print(len(b)//1024,'KB',chars)
s=open('site/js/main.js',encoding='utf8',newline='').read().replace('\r\n','\n')
def rep(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
i=s.index("// 合戦の結果：勝敗と損害だけを短く見せ"); j=s.index("// ───────────────── 名札 ─────────────────")
s=s[:i]+"""// 結びの一枚絵：映像の最後の画をそのまま残し、勝敗・この戦いを動かした武将・三つの行き先を直接のせる
const RESULT = { E: '東軍の勝利', W: '西軍の勝利', D: '決着つかず' };
const SUMMARY_KEY = [
  ['otani', { E: '裏切りを読み、最後まで戦った', W: '小早川の裏切りを退けた', D: '持ち場を守り抜いた' }],
  ['ishida', { E: '西軍を率い、敗れて斬首', W: '西軍を勝利に導いた', D: '笹尾山を守り抜いた' }],
  ['ieyasu', { E: '勝者。直属の3万は最後まで温存した', W: '敗れて江戸へ退く', D: '決着つかず、陣を引く' }],
  ['kobayakawa', { E: '寝返りで勝敗を決めた', W: '動きが勝敗を分けた', D: '最後まで迷い続けた' }],
  ['shimazu', { E: '敵中を突破して薩摩へ', W: '鬼島津の名を残した', D: '最後まで陣を崩さなかった' }],
];
function showSummary(T) {
  showVariants();
  try { localStorage.setItem(clearKey, '1'); } catch { /* 今回の解放状態は画面に残る。 */ }
  const w = SIM.result?.winner, key = w === 'E' || w === 'W' ? w : 'D', max = Math.max(T.W.n0, T.E.n0), man = (n) => Math.round(n).toLocaleString();
  const side = (k, name) => { const n0 = T[k].n0, killed = Math.min(n0, T[k].killed);
    return `<div class="sm-side ${k}"><b>${name}</b><span class="sm-bar" style="width:${(n0 / max * 100).toFixed(1)}%"><i style="width:${(killed / n0 * 100).toFixed(1)}%"></i></span><span>兵 ${man(n0)}</span><span>死傷 ${man(killed)}</span><span>残った兵 ${man(n0 - killed)}</span></div>`; };
  const el = $('summary'), on = (sel, f) => { el.querySelector(sel).onclick = f; };
  el.className = 'win-' + key;
  el.innerHTML = `<header class="sm-head"><p>慶長5年9月15日　関ヶ原</p><h2>${RESULT[key]}</h2><p class="sm-when">${w === 'E' || w === 'W' ? `決着 ${hhmm(SIM.result.t)}（${koku(SIM.result.t)}）　開戦からおよそ${Math.round((SIM.result.t - 8 * 3600) / 360) / 10}時間` : '日が暮れて、勝敗は翌日へ持ち越された'}</p>
      <div class="sm-sides">${side('W', '西軍')}${side('E', '東軍')}</div><p class="caveat">死傷はこの再現での数。史料では西軍約8千、東軍約4千などとされ、諸説ある。</p></header>
    <div class="sm-lords" role="group" aria-label="この戦いを動かした武将">${SUMMARY_KEY.map(([id, txt]) => { const d = CARD_FACES[id]; return `<button type="button" class="${d.side}" data-zk="${id}" title="${d.name}（図鑑で読む）"><img src="img/faces/${d.portrait ?? id + '.jpg'}" alt=""><b>${d.name}</b><small>${txt[key]}</small></button>`; }).join('')}</div>
    <nav class="sm-choices"><button type="button" data-go="book"><b>武将図鑑</b><small>この日を戦った武将たちの、顔と逸話</small></button><button type="button" data-go="cg"><b>CG技術解説</b><small>この戦場を、どう描いているか</small></button><button type="button" data-go="if"><b>もしも</b><small>小早川が動かなかったら</small></button></nav>
    <p class="sm-links"><button type="button" data-go="title">タイトルへ戻る</button><button type="button" data-go="again">もう一度見る</button><button type="button" data-go="field">戦場を眺める</button><span>まもなくタイトルへ戻ります</span></p>
    <section class="sm-ifs" hidden><h3>もしも</h3><p>条件を変えると、合戦の行方が変わる。</p><div class="sm-box"></div><button type="button" data-go="ifback">戻る</button></section>`;
  el.querySelectorAll('[data-zk]').forEach((b) => { b.onclick = () => zukan.open(b.dataset.zk, true); });
  on('[data-go="book"]', () => zukan.open(undefined, true)); on('[data-go="cg"]', visitCgGuide); on('[data-go="if"]', () => showIfs(true)); on('[data-go="ifback"]', () => showIfs(false));
  for (const to of ['title', 'again', 'field']) on(`[data-go="${to}"]`, () => leaveEnding(to));
  el.hidden = false; if (!ending?.quiet) el.querySelector('[data-go="book"]').focus({ preventScroll: true });
}
// 設定の「異説・もしも」を、一枚絵の上へ借りてくる。閉じる時と一枚絵を離れる時に返す
function showIfs(on) {
  const el = $('summary'), box = $('variants'), sheet = el.querySelector('.sm-ifs'); if (!sheet) return;
  if (on) { sheet.querySelector('.sm-box').append(box); sheet.hidden = false; box.querySelector('select')?.focus({ preventScroll: true }); }
  else { if (box.parentElement !== $('variantToggle')) $('variantToggle').append(box); if (!sheet.hidden) { sheet.hidden = true; el.querySelector('[data-go="if"]').focus({ preventScroll: true }); } }
}
// CG技術解説の入口。今は「描画の見どころ」を一巡りする。解説の画面ができたら、この関数の中身だけを差し替える（見終えたら back() を呼べば、一枚絵へ戻る）
function openCgGuide(back) { startTour(0, back); }
async function visitCgGuide() { if (!ending || ending.busy) return; const { T } = ending, t = play.gameT; await leaveEnding('guide'); openCgGuide(async () => { await fade(true); await seek(t, false); await startEnding(T, true); }); }

"""+s[j:]
rep("if (mode === 'drama') startEnding(T); else showSummary(T); }","startEnding(T, mode !== 'drama'); } // 自由視点では映像を飛ばし、最後の一枚絵だけを見せる")
rep("async function startEnding(T) {","// still＝映像を飛ばして、最後の一枚絵から始める\nasync function startEnding(T, still = false) {")
rep("const h = ending = { T, busy: true, idle: 0, film: null }; await fade(true);","mode = 'drama'; markMode(); const h = ending = { T, busy: true, idle: 0, film: null }; await fade(true); clearTalks(); closeCard();")
rep("pv.fit(); pv.start(); sound.epilogue(music?.MUSIC, 0); h.busy = false; await fade(false);","pv.fit(); pv.start(); if (still) pv.skip(); sound.epilogue(music?.MUSIC, 0, still); h.busy = false; await fade(false);")
rep("  on('enWord', 5.7, 8.7); on('enTitle', 10.2, h.len - .2); $('enSkip').hidden = t >= h.len;\n","  on('enWord', 5.7, 8.7); on('enTitle', 10.2, h.len - .5); on('enSkip', 3.5, h.len); $('enSkip').hidden = t >= h.len; // 飛ばす所は、少し経つか、手を動かした時にだけそっと出す\n")
rep("h.idle = $('zukan').hidden ? h.idle + dt : 0; const left = ($('summary').classList.contains('read') ? 20 : 32) - h.idle;","h.idle = $('zukan').hidden && $('summary').querySelector('.sm-ifs').hidden ? h.idle + dt : 0; const left = ($('summary').classList.contains('read') ? 25 : 40) - h.idle;")
rep("addEventListener(k, () => { if (ending) ending.idle = 0; }","addEventListener(k, () => { if (!ending) return; ending.idle = 0; $('enSkip').classList.add('near'); clearTimeout(skipT); skipT = setTimeout(() => $('enSkip').classList.remove('near'), 2500); }")
rep("let ending = null, endingDue = null;","let ending = null, endingDue = null, skipT = 0;")
rep("if (ending.shown && (e.key === 'Tab' || ((e.key === 'Enter' || e.code === 'Space') && e.target.closest?.('button')))) return;","const ifs = $('summary').querySelector('.sm-ifs:not([hidden])'); if (ending.shown && ifs) { if (e.key === 'Escape') { showIfs(false); e.preventDefault(); } e.stopImmediatePropagation(); return; }\n  if (ending.shown && (e.key === 'Tab' || ((e.key === 'Enter' || e.code === 'Space') && e.target.closest?.('button')))) return;")
i=s.index("// to＝'title'（タイトルへ）"); j=s.index("// ───────────────── 音 ─────────────────\nlet soundT")
s=s[:i]+"""// to＝'title'（タイトルへ）、'again'（はじめから）、'field'（結びの前の戦場に戻り、自由に眺める）、'guide'（CG技術解説へ。暗いまま渡す）
async function leaveEnding(to) {
  const h = ending; if (h?.busy) return; if (h) h.busy = true; sound.epilogue(null, 2); await fade(true); showIfs(false);
  if (h) { h.film.end(); pv = null; ending = null; document.body.classList.remove('ending'); $('ending').hidden = true; controls.enabled = true; slowK = 1; }
  $('summary').hidden = true; camera.up.set(0, 1, 0); camera.fov = BASE_FOV; camera.updateProjectionMatrix(); troops.agents.end();
  if (to === 'title' && OPTIONS.some((o) => play.opts[o.id] !== firstOpts[o.id])) { Object.assign(play.opts, firstOpts); for (const q of $('ifs').querySelectorAll('select')) q.value = play.opts[q.dataset.opt]; await seek(T_START, false); buildMarkers(); } // タイトルからは、開いた時と同じ条件で始める
  else if (to === 'title' || to === 'again') await seek(T_START, false);
  mode = to === 'field' ? 'free' : 'drama'; play.autoCam = mode === 'drama'; const [x, z] = ll2xz(136.4990, 35.3560), [lx, lz] = ll2xz(136.4630, 35.3640), k = to === 'field' ? .45 : 1; // タイトルと同じ、盆地を見下ろす高み
  camera.position.set(lx + (x - lx) * k, heightAt(x, z) + 2100 * k, lz + (z - lz) * k); controls.target.set(lx, heightAt(lx, lz), lz); controls.update(); eng.fresh = 1; troops.fresh = 1; markMode();
  if (to === 'guide') { fade(false); return; }
  if (to === 'title') { play.playing = false; syncPlayButton(); $('start').hidden = false; $('startBtn').focus({ preventScroll: true }); } else if (to === 'again') setPlaying(true);
  await fade(false);
}
"""+s[j:]
rep("  $('ifRun').onclick = () => {\n    box.querySelectorAll('select').forEach((s) => { play.opts[s.dataset.opt] = s.value; });\n","  $('ifRun').onclick = async () => {\n    box.querySelectorAll('select').forEach((s) => { play.opts[s.dataset.opt] = s.value; });\n    if (ending) { await leaveEnding('again'); buildMarkers(); return; }\n")
rep("  onClose: () => { if (!$('summary').hidden) $('summary').show(true); if (ending) ending.idle = 0; },","  onClose: () => { if (ending?.shown) { $('summary').classList.add('read'); ending.idle = 0; } }, // 見終えたら「タイトルへ戻る」をはっきり出す")
# 見どころ
rep("async function startTour(i = 0) {","async function startTour(i = 0, back = tour?.back) { // back＝見終えた時、途中でやめた時に戻る先")
rep("tour = { i, k: 0, busy: true, token };","tour = { i, k: 0, busy: true, token, back }; $('tourBack').hidden = !back;")
rep("function stopTour() { if (!tour) return; tour = null; document.body.classList.remove('touring'); $('caption').hidden = true; setPlaying(false); }","function stopTour() { if (!tour) return; const { back } = tour; tour = null; document.body.classList.remove('touring'); $('caption').hidden = $('tourBack').hidden = true; setPlaying(false); $('start').hidden = true; back?.(); }\n$('tourBack').onclick = () => stopTour();\naddEventListener('keydown', (e) => { if (tour?.back && e.key === 'Escape') { e.stopImmediatePropagation(); stopTour(); } }, true);")
rep("  if (tour.k >= 1 && !window.__manual) startTour((tour.i + 1) % SHOTS.length);","  if (tour.k >= 1 && tour.back && tour.i === SHOTS.length - 1) stopTour(); else if (tour.k >= 1 && (tour.back || !window.__manual)) startTour((tour.i + 1) % SHOTS.length);")
rep("troops.now = () => pv","const firstOpts = {}; // 開いた時の条件（?if= を含む）\ntroops.now = () => pv") if False else None
k=s.index("const queryOptions = "); 
open('site/js/main.js','w',encoding='utf8',newline='').write(s.replace('\n','\r\n'))
