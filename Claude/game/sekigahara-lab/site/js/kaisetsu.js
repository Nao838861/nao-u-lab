// CG技術解説：章の動画を並べる。選ぶとその場で流れ、終われば次の章へ進める
// 動画は kaisetsu/v/<id>.mp4（作業用の置き場。git には入れない）。YouTube へは大項目ごとに1本、計3本を上げる。大項目に yt: '動画の番号'、章に at: 始まりの秒 を書くと、その章の頭から流れる。
// 続けて見て次の章に入ったら、題と右の並びの印もそこへ移る（読み直しも、頭出しもしない）
// 字幕は最初から出す（cc_load_policy）。言葉はページの言葉に合わせ、見る人は YouTube の歯車でいつでも変えられる
const V = 'kaisetsu/v/', T = 'kaisetsu/t/';
// 並び・題・問いは解説動画の章の扉と同じ。v が無い章は「制作中」と出す
export const PARTS = [
  { t: 'AIが、どう作ったか', e: 'How the AI made it', c: [
    { t: '最初の版から、今まで', e: 'From the first version to now', q: '最初の版から、どう変わったのか', v: ['zentai'] },
    { t: '足軽', e: 'Foot soldier', q: 'AIは、足軽をどうやって作ったのか', v: ['ashigaru'] },
    { t: '馬の体', e: 'Horse body', q: '馬の体を、どうやって式で作ったのか', v: ['umatai'] },
    { t: '馬の動き', e: 'Horse motion', q: '馬の走りを、どうやって式で作ったのか' },
    { t: 'LOD', e: 'Level of detail', q: '何を捨てて、何を残したのか', v: ['lod'] },
    { t: '歩き', e: 'Walk', q: '歩く動きを、なぜ何度も作り直したのか', v: ['aruki'] },
    { t: '顔', e: 'Face', q: '似ていない顔を、どうやって似せたのか', v: ['kao'] },
    { t: '鎧', e: 'Armor', q: 'なぜ、本物に見えなかったのか', v: ['yoroi'] },
    { t: '手', e: 'Hands', q: '壊れていた手を、どう直したのか', v: ['te'] },
    { t: '木', e: 'Trees', q: 'この木は、どうやって作ったのか', v: ['ki'] },
    { t: '音', e: 'Sound', q: '音声ファイルなしで、戦場の音をどう作ったのか' } ] },
  { t: '描画と最適化', e: 'Rendering and optimization', c: [
    { t: 'G-buffer とライティング', e: 'G-buffer & lighting', v: ['gbuf'] }, { t: '影', e: 'Shadows', v: ['kage'] }, { t: '質感', e: 'Surfaces', v: ['shitsu'] }, { t: '霧', e: 'Fog', v: ['kiri'] }, { t: '雲', e: 'Clouds' }, { t: 'ポストプロセス', e: 'Post process' },
    { t: '群衆', e: 'Crowd', v: ['gun1', 'gun2', 'gun3', 'lod1', 'lod2'] }, { t: '馬の毛並み', e: 'Horse coat' }, { t: '地形', e: 'Ground', v: ['chikei'] }, { t: '4K 60 fps', e: '4K 60 fps' } ] },
  { t: '合戦の仕組み', e: 'How the battle runs', c: [
    { t: '合戦の進み方', e: 'The battle', q: '17万人を、どう動かしているのか', v: ['kaisou'] }, { t: '兵の判断', e: 'Decisions', q: '兵は、何を考えているのか', v: ['kangae'] }, { t: '崩れ方', e: 'Collapse', q: '軍勢は、なぜ崩れるのか', v: ['kuzure'] }, { t: 'もしも', e: 'What if', q: '小早川が、寝返らなかったら' }, { t: '検査', e: 'Tests' },
    { t: '自動カメラ', e: 'Auto camera', q: '次に何を撮るかを、どう決めているのか' } ] },
];
const LEN = {aruki: 54, ashigaru: 40, chikei: 97, gbuf: 134, gun1: 116, gun2: 57, gun3: 80, kage: 442, kaisou: 96, kangae: 188, kao: 628, ki: 90, kiri: 196, kuzure: 192, lod: 354, lod1: 174, lod2: 119, shitsu: 417, te: 278, umatai: 237, yoroi: 87, zentai: 80};
const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
const YT = 'https://www.youtube-nocookie.com', calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function openKaisetsu(back) {
  if (document.getElementById('kaisetsu')) return;
  const el = document.createElement('div'), all = PARTS.flatMap((p) => p.c.map((c) => (p.yt && c.at != null ? Object.assign(c, { yt: [p.yt, c.at], p }) : c))), list = all.filter((c) => c.v || c.yt), pic = (c) => `${T}${c.pic ?? c.v?.[0]}.jpg`, len = (c) => c.len ?? (c.v ?? []).reduce((a, v) => a + (LEN[v] ?? 0), 0);
  let now = null, k = 0, url = null, seq = 0, frame = null, yid = null, ended = 0;
  el.id = 'kaisetsu'; el.className = 'ks'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'CG技術解説');
  const sum = (p) => p.c.reduce((a, c) => a + len(c), 0);
  const card = (c) => { const i = list.indexOf(c), s = len(c), p = c.pic || c.v ? `<img src="${pic(c)}"  alt="">` : ''; return i < 0 ? `<div class="ks-card off"><span class="ks-pic"><i>制作中</i></span><b>${c.t}</b><small>${c.q ?? c.e}</small></div>` : `<button type="button" class="ks-card" data-i="${i}"><span class="ks-pic">${p}${s ? `<i>${mmss(s)}</i>` : ''}</span><b>${c.t}</b><small>${c.q ?? c.e}</small></button>`; };
  el.innerHTML = `<header><h2>CG技術解説</h2><button type="button" class="ks-x">閉じる</button></header>
  <div class="ks-list">${PARTS.map((p, n) => `<section><div class="ks-head"><span>${'一二三'[n]}</span><h3>${p.t}</h3><small>${p.e}</small><p>${p.c.length}章${sum(p) ? `　${Math.round(sum(p) / 60)}分` : ''}</p></div><div class="ks-grid">${p.c.map(card).join('')}</div></section>`).join('')}</div>
  <div class="ks-play" inert><div class="ks-main"><div class="ks-stage"><img class="ks-poster" alt=""><video controls playsinline hidden></video><p class="ks-note" hidden></p></div><div class="ks-bar"><div class="ks-now"><b></b><small></small></div><button type="button" class="ks-next">次の章</button><button type="button" class="ks-back">一覧へ</button></div></div>
  <nav class="ks-side" aria-label="章">${PARTS.map((p) => { const c = p.c.filter((x) => list.includes(x)); return c.length ? `<h4><span>${'一二三'[PARTS.indexOf(p)]}</span>${p.t}</h4>${c.map((x) => `<button type="button" data-s="${list.indexOf(x)}"><b>${x.t}</b><i>${len(x) ? mmss(len(x)) : ''}</i></button>`).join('')}` : ''; }).join('')}</nav></div>`;
  const $ = (q) => el.querySelector(q), stage = $('.ks-stage'), vid = $('video'), poster = $('.ks-poster'), note = $('.ks-note'), say = (t) => { note.textContent = t; note.hidden = !t; };
  const drop = () => { seq++; frame?.remove(); frame = yid = null; vid.pause(); vid.hidden = true; vid.classList.remove('up'); vid.removeAttribute('src'); vid.load(); if (url) URL.revokeObjectURL(url); url = null; };
  const tell = (func, args = []) => frame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), YT);
  // 章が同じ動画の続きにある時は、読み直さずに頭出しだけする
  function youtube([id, at = 0]) {
    ended = performance.now() + 2500; if (frame && yid === id) { tell('seekTo', [at, true]); tell('playVideo'); return; }
    drop(); say(''); const lang = document.documentElement.lang?.startsWith('en') ? 'en' : 'ja', f = frame = document.createElement('iframe'); yid = id;
    f.src = `${YT}/embed/${id}?` + new URLSearchParams({ autoplay: 1, start: at, cc_load_policy: 1, cc_lang_pref: lang, hl: lang, rel: 0, playsinline: 1, enablejsapi: 1, origin: location.origin }); f.allow = 'autoplay; encrypted-media; fullscreen; picture-in-picture'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin'; f.title = 'CG技術解説の動画';
    f.onload = () => { f.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1, channel: 'widget' }), YT); f.classList.add('up'); }; stage.append(f); // 用意ができるまでは章の画を見せておき、ふわりと入れ替える
  }
  // 丸ごと読んでから渡す。途中から読めない置き場所でも、シークが効くように
  async function load() { drop(); const me = seq, id = now.v[k]; say('読み込み中'); try { const r = await fetch(V + id + '.mp4'); if (!r.ok) throw 0; const b = await r.blob(); if (me !== seq) return; url = URL.createObjectURL(b); vid.src = url; vid.hidden = false; vid.oncanplay = () => { say(''); vid.classList.add('up'); }; vid.play().catch(() => {}); } catch { if (me === seq) say('この動画は、まだここに置かれていません'); } }
  // 選んだ章の画が、そのまま大きな画面へ広がる。戻る時は、元の場所へ縮む
  const shift = async (from, to, change) => { if (!document.startViewTransition || calm()) { change(); return; } from.style.viewTransitionName = 'ks-pic'; const t = document.startViewTransition(() => { from.style.viewTransitionName = ''; to().style.viewTransitionName = 'ks-pic'; change(); }); try { await t.finished; } catch { /* 途中で別の操作が入った */ } for (const n of [from, to()]) n.style.viewTransitionName = ''; };
  const cardOf = (c) => el.querySelector(`[data-i="${list.indexOf(c)}"]`), mark = () => { for (const b of el.querySelectorAll('[data-s]')) { const on = list[+b.dataset.s] === now; b.toggleAttribute('aria-current', on); if (on) b.scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' }); } };
  const show = () => { poster.src = pic(now); $('.ks-now b').textContent = now.t; $('.ks-now small').textContent = now.q ?? now.e; $('.ks-next').disabled = list.indexOf(now) + 1 >= list.length; };
  const follow = (t) => { const c = now.p?.c.findLast((x) => x.yt && x.at <= t + .2); if (c && c !== now) { now = c; show(); mark(); } };
  const start = () => { if (now.yt) youtube(now.yt); else load(); };
  async function play(i) {
    const was = now; now = list[i]; k = 0; const c = now;
    if (was) { stage.classList.add('swap'); setTimeout(() => { if (now !== c) return; show(); mark(); start(); stage.classList.remove('swap'); }, calm() ? 0 : 200); return; }
    const p = cardOf(c).querySelector('.ks-pic'); await shift(p, () => stage, () => { show(); el.classList.add('playing'); $('.ks-play').inert = false; $('.ks-list').inert = true; }); if (now !== c) return; mark(); $('.ks-back').focus({ preventScroll: true }); start();
  }
  async function toList() { const c = now, b = cardOf(c); now = null; drop(); say(''); b.scrollIntoView({ block: 'nearest' }); await shift(stage, () => b.querySelector('.ks-pic'), () => { el.classList.remove('playing'); $('.ks-play').inert = true; $('.ks-list').inert = false; }); b.focus({ preventScroll: true }); }
  const over = () => { if (!now) return; if (!now.yt && k + 1 < now.v.length) { k++; load(); return; } const i = list.indexOf(now) + 1; if (i < list.length) play(i); };
  vid.onended = over; const heard = (e) => { if (e.origin !== YT || e.source !== frame?.contentWindow) return; try { const d = JSON.parse(e.data), s = d.event === 'onStateChange' ? d.info : d.info?.playerState, t = d.info?.currentTime; if (now && t != null && performance.now() > ended) follow(t); if (s === 0 && performance.now() > ended) { ended = performance.now() + 4000; over(); } } catch { /* ほかの知らせ */ } };
  const key = (e) => { e.stopPropagation(); if (e.key === 'Escape') { e.preventDefault(); if (now) toList(); else shut(); } }; // 開いている間は、戦場の操作へ渡さない
  const shut = () => { drop(); removeEventListener('keydown', key, true); removeEventListener('message', heard); el.classList.remove('on'); el.inert = true; el.removeAttribute('id'); el.classList.add('ks-bye'); setTimeout(() => el.remove(), 320); back?.(); };
  $('.ks-x').onclick = shut; $('.ks-back').onclick = toList; $('.ks-next').onclick = () => play(list.indexOf(now) + 1); for (const b of el.querySelectorAll('[data-i]')) b.onclick = () => play(+b.dataset.i); for (const b of el.querySelectorAll('[data-s]')) b.onclick = () => list[+b.dataset.s] !== now && play(+b.dataset.s);
  addEventListener('keydown', key, true); addEventListener('message', heard); document.body.append(el); void el.offsetWidth; el.classList.add('on'); $('.ks-card[data-i]')?.focus({ preventScroll: true });
}
