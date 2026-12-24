import sys,re; sys.path.insert(0,'../end_out')
from _sub import sub
sub('site/js/battle.js',[
 ("function initZukan({ units, onOpen, onLocate }) {","function initZukan({ units, onOpen, onLocate, onClose, onHome }) {"),
 ("""      <button class="zk-x" title="閉じる (Esc)">×</button>
    </div>
    <div class="zk-grid"></div>""","""      <button class="zk-home" hidden>タイトルへ戻る</button>
      <button class="zk-x" title="閉じる (Esc)">×</button>
    </div>
    <div class="zk-grid"></div>"""),
 ("art.querySelector('.zk-locate').onclick = () => { close(); onLocate?.(d.unit); };","art.querySelector('.zk-locate').onclick = () => { shut(); onLocate?.(d.unit); };"),
 ("  root.querySelector('.zk-head .zk-x').onclick = () => close();\n","  root.querySelector('.zk-head .zk-x').onclick = () => close();\n  const home = root.querySelector('.zk-home'); home.onclick = () => { shut(); onHome?.(); };\n"),
 ("  function open(id) {\n    onOpen?.();\n    render();\n","  // fromEnd＝合戦の結果から開いた時。閉じずにタイトルへも戻れる\n  function open(id, fromEnd = false) {\n    onOpen?.();\n    home.hidden = !fromEnd;\n    render();\n"),
 ("  function close() { pop.hidden = true; root.hidden = true; }\n","  function shut() { pop.hidden = true; root.hidden = true; }\n  function close() { shut(); onClose?.(); }\n"),
])
s=open('site/js/main.js',encoding='utf8',newline='').read().replace('\r\n','\n')
def rep(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:100]); s=s.replace(a,b)
rep("""  // 退き口が続く場合の戦果一覧は、戦後の終幕を閉じたときに開く。
  const conclude = e.id === 'west_win' || e.id === 'draw' ||
    (e.id === 'east_win' && !SIM.flags.breakoutAt) || (e.id === 'finale' && SIM.flags.breakoutAt);
  const totals = conclude ? sideTotals(SIM) : null;
""","""  // 東軍が勝てば家康の「兜の緒」の後、西軍の勝ちと引き分けではその知らせを読み終えた所から、結びの映像へ入る
  if (e.id === 'finale') { endingDue = sideTotals(SIM); return; } // 三成たちのその後を語る図は、履歴から読める
  const totals = e.id === 'west_win' || e.id === 'draw' ? sideTotals(SIM) : null;
""")
rep("{ if (totals && !hot && !cine) showSummary(totals); return; } // 自由視点と激戦では解説で止めない","{ if (totals) endingDue = totals; return; } // 自由視点と激戦では解説で止めない")
rep("    if (totals) showSummary(totals);\n","    if (totals) endingDue = totals;\n")
# 結果の画面
i=s.index("// 合戦の結果：両軍の比較、勝敗を動かした武将"); j=s.index("// ───────────────── 名札 ─────────────────")
s=s[:i]+"""// 合戦の結果：勝敗と損害だけを短く見せ、武将図鑑へ誘う。図鑑を閉じたら、大きなボタンは「タイトルへ戻る」に替わる
const RESULT = {
  E: { head: '天下は、東軍に', win: '東軍の勝利', after: '三成は京の六条河原で斬られ、3年後、家康は江戸に幕府を開く。' },
  W: { head: '天下は、西軍に', win: '西軍の勝利', after: 'ここから先は、誰も知らない歴史になる。' },
  D: { head: '天下は、どこへ', win: '決着つかず', after: '日が暮れて両軍は兵を収め、勝敗は翌日へ持ち越された。' },
};
const RESULT_FACES = ['ishida', 'shimazu', 'otani', 'ukita', 'ieyasu', 'kobayakawa', 'ii', 'fukushima', 'kuroda'];
function showSummary(T) {
  showVariants();
  try { localStorage.setItem(clearKey, '1'); } catch { /* 今回の解放状態は画面に残る。 */ }
  const w = SIM.result?.winner, key = w === 'E' || w === 'W' ? w : 'D', R = RESULT[key], max = Math.max(T.W.n0, T.E.n0), man = (n) => Math.round(n).toLocaleString();
  const side = (k, name) => { const n0 = T[k].n0, killed = Math.min(n0, T[k].killed);
    return `<div class="sm-side ${k}"><b>${name}</b><div class="sm-bar" style="width:${(n0 / max * 100).toFixed(1)}%"><i style="width:${(killed / n0 * 100).toFixed(1)}%"></i></div><span>兵 ${man(n0)}</span><span>死傷 <em>${man(killed)}</em></span></div>`; };
  const el = $('summary'), sm = (sel) => el.querySelector(sel);
  el.className = 'win-' + key;
  el.innerHTML = `<button class="x" title="閉じて、戦場を眺める">×</button>
    <p class="sm-kicker">慶長5年9月15日　関ヶ原</p><h2>${R.head}</h2>
    <p class="sm-when"><b>${R.win}</b>${w === 'E' || w === 'W' ? `　決着 ${hhmm(SIM.result.t)}　開戦から約${Math.round((SIM.result.t - 8 * 3600) / 1800) / 2}時間` : ''}</p>
    <div class="sm-sides">${side('W', '西軍')}${side('E', '東軍')}</div>
    <p class="sm-after">${R.after}</p>
    <button type="button" class="sm-main"></button>
    <div class="sm-actions"><button type="button" class="sm-sub" hidden>武将図鑑</button><button type="button" class="sm-again">もう一度見る</button></div>
    <p class="caveat"><span>死傷はこの再現での数。史料では西軍約8千、東軍約4千などとされ、諸説ある。</span></p>`;
  const book = () => zukan.open(undefined, !!ending);
  // read＝図鑑を見終えた後
  el.show = (read) => {
    const main = sm('.sm-main'); el.classList.toggle('read', read); sm('.sm-sub').hidden = !read;
    main.innerHTML = read ? '<b>タイトルへ戻る</b>' : `<span class="sm-faces">${RESULT_FACES.map((id) => `<img src="img/faces/${CARD_FACES[id].portrait ?? id + '.jpg'}" alt="">`).join('')}</span><b>武将図鑑</b><small>この日を戦った武将たちの、顔と逸話</small>`;
    main.onclick = read ? () => leaveEnding('title') : book; el.hidden = false; main.focus({ preventScroll: true });
  };
  sm('.sm-sub').onclick = book; sm('.sm-again').onclick = () => leaveEnding('again'); sm('.x').onclick = () => leaveEnding('field'); el.show(false);
}

"""+s[j:]
rep("""  onLocate: (id) => { const V""","""  onClose: () => { if (!$('summary').hidden) $('summary').show(true); if (ending) ending.idle = 0; },
  onHome: () => leaveEnding('title'),
  onLocate: async (id) => { if (ending || !$('summary').hidden) await leaveEnding('field'); const V""")
rep("  highlightLeft = 0;\n  closeCard();\n","  highlightLeft = 0; endingDue = null;\n  closeCard();\n")
rep("  updateEnvironment(play.gameT);\n","  updateEnvironment(pv?.view.envT ?? play.gameT); // 結びの映像は、決着の時刻によらず夕暮れで見せる\n")
rep("!pv && !cine && window.__crowd !== 0)","(!pv || pv.ending) && !cine && window.__crowd !== 0)")
rep("  soundStep(dt); if (tour) tourStep(dt);","  endingStep(elapsed); soundStep(dt); if (tour) tourStep(dt);")
rep("const show = cine?.auto || (cine && cine.e), pvOn = !!pv, talk","const show = cine?.auto || (cine && cine.e), pvOn = !!pv && !pv.ending, talk")
rep("// ───────────────── 音 ─────────────────\nlet soundT","""// ───────────────── 結び：夕暮れの戦場 → 結果 → 武将図鑑 → タイトル ─────────────────
// endingDue＝結びを待つ両軍の損害。台詞や寄りが残っていれば、終わるのを待って始める
let ending = null, endingDue = null;
async function startEnding(T) {
  stopFps(); if (tour) stopTour(); if (closeTalk) endLeadShot({ event: {} }); fly = null; if (ui.slow) toggleSlow(); play.autoCam = false; controls.enabled = false;
  const h = ending = { T, busy: true, idle: 0, film: null }; await fade(true);
  const [{ makeEpilogue, EPILOGUE }, music] = await Promise.all([import('./epilogue.js'), import('../data/epilogue.js').catch(() => null)]), w = SIM.result?.winner, key = w === 'E' || w === 'W' ? w : 'D'; if (ending !== h) return;
  document.body.classList.add('ending'); $('ending').hidden = false; $('enWord').textContent = EPILOGUE.words[key]; h.len = EPILOGUE.len;
  pv = h.film = makeEpilogue({ THREE, eng, world, troops, camera, controls, heightAt, setFov, lead(id) { if (!leadShot(id, { event: {} })) return null; fly = null; closeTalk = null; document.body.classList.remove('closetalk'); const l = leadOf(id); return { x: l.x, z: l.z }; }, unlead() { clearLeadShot(); } }, w);
  if (window.__manual) window.__pv = pv; pv.fit(); pv.start(); sound.epilogue(music?.MUSIC, 0); h.busy = false; await fade(false);
}
// 映像を飛ばして、すぐ結果へ
function skipEnding() { const h = ending; if (!h || h.busy || h.shown) return; h.film.skip(); sound.epilogue(null, 1); }
function endingStep(dt) {
  if (endingDue && !ending && !pv && !hot && !cine && !activeScene && !talks.length && !pendingCards.length) { const T = endingDue; endingDue = null; if (mode === 'drama') startEnding(T); else showSummary(T); }
  const h = ending; if (!h || h.busy) return; const t = h.film.T, on = (el, a, b) => $(el).classList.toggle('on', t >= a && t < b);
  on('enWord', 1.1, 4.5); on('enTitle', 10.2, h.len - .2); $('enSkip').hidden = t >= h.len;
  if (t >= h.len && !h.shown) { h.shown = true; showSummary(h.T); }
  // 何も押されなければ、しばらくしてタイトルへ戻る。図鑑を読んでいる間と、手を動かしている間は待つ
  if (!h.shown) return; h.idle = $('zukan').hidden ? h.idle + dt : 0; const left = ($('summary').classList.contains('read') ? 20 : 32) - h.idle; $('summary').classList.toggle('soon', left < 8); if (left <= 0) leaveEnding('title');
}
for (const k of ['pointermove', 'pointerdown', 'wheel', 'keydown']) addEventListener(k, () => { if (ending) ending.idle = 0; }, { capture: true, passive: true });
$('enSkip').onclick = skipEnding;
addEventListener('keydown', (e) => { // 結びの間は戦場の操作を止める。Esc・Enter・Space で飛ばせる
  if (!ending || !$('zukan').hidden || e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() === 'm') return; if (ending.shown && (e.key === 'Tab' || ((e.key === 'Enter' || e.code === 'Space') && e.target.closest?.('button')))) return;
  if (!e.repeat && ['Escape', 'Enter', ' '].includes(e.key)) skipEnding(); if (e.key !== 'Tab') e.preventDefault(); e.stopImmediatePropagation();
}, true);
// to＝'title'（タイトルへ）、'again'（はじめから）、'field'（結びの前の戦場に戻り、自由に眺める）
async function leaveEnding(to) {
  const h = ending; if (h?.busy) return; if (!h && to === 'field') { $('summary').hidden = true; return; } if (h) h.busy = true; sound.epilogue(null, 2); await fade(true);
  if (h) { h.film.end(); pv = null; ending = null; document.body.classList.remove('ending'); $('ending').hidden = true; controls.enabled = true; slowK = 1; }
  $('summary').hidden = true; camera.up.set(0, 1, 0); camera.fov = BASE_FOV; camera.updateProjectionMatrix(); troops.agents.end();
  if (to !== 'field') await seek(T_START, false);
  mode = to === 'field' ? 'free' : 'drama'; play.autoCam = mode === 'drama'; const [x, z] = ll2xz(136.4990, 35.3560), [lx, lz] = ll2xz(136.4630, 35.3640), k = to === 'field' ? .45 : 1; // タイトルと同じ、盆地を見下ろす高み
  camera.position.set(lx + (x - lx) * k, heightAt(x, z) + 2100 * k, lz + (z - lz) * k); controls.target.set(lx, heightAt(lx, lz), lz); controls.update(); eng.fresh = 1; troops.fresh = 1; markMode();
  if (to === 'title') { play.playing = false; syncPlayButton(); $('start').hidden = false; $('startBtn').focus({ preventScroll: true }); } else if (to === 'again') setPlaying(true);
  await fade(false);
}
// ───────────────── 音 ─────────────────
let soundT""")
open('site/js/main.js','w',encoding='utf8',newline='').write(s.replace('\n','\r\n'))
sub('site/index.html',[('<article id="summary" hidden></article>\n','<div id="ending" hidden><p id="enWord"></p><p id="enTitle"><b>関ヶ原</b><small>天下分け目の一日</small></p><button id="enSkip" type="button">スキップ</button></div>\n<article id="summary" hidden></article>\n')])
sub('site/js/sound.js',[("  // 毎コマ：耳の位置","""  // 結びの曲：映像に合わせて一度流し、結果の画面では落ち着いた八小節を繰り返す。k=0 始める、1 繰り返しの所へ移る、2 消す
  let Q = null; Z.epilogue = async (M0, k) => {
    if (k === 0) { Q = { M: M0 }; if (!M0 || !ctx || !G || ctx.state !== 'running') return; const q = Q, s = atob(M0.src.split(',')[1]), a = new Uint8Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); const t0 = ctx.currentTime; Z.pre = 1; try { q.b = await ctx.decodeAudioData(a.buffer); } catch { Z.pre = 0; return; } if (Q === q) play(q, q.jump ? q.M.skip : ctx.currentTime - t0, .05); return; }
    if (!Q) return; if (k === 1) { if (Q.b) { stop(Q, .25); play(Q, Q.M.skip, .5); } else Q.jump = 1; return; } stop(Q, .7); Q = null; Z.pre = 0;
  };
  const play = (q, at, up) => { const t = ctx.currentTime, n = ctx.createGain(), s = ctx.createBufferSource(); s.buffer = q.b; s.loop = true; [s.loopStart, s.loopEnd] = q.M.loop; n.gain.setValueAtTime(0, t); n.gain.linearRampToValueAtTime(.95, t + up); s.connect(n); n.connect(G.out); s.start(t, at); q.n = n; q.s = s; }, stop = (q, tc) => { if (!q.s) return; const t = ctx.currentTime; q.n.gain.cancelScheduledValues(t); q.n.gain.setTargetAtTime(0, t, tc); q.s.stop(t + tc * 5); q.s = null; };
  // 毎コマ：耳の位置""")])
