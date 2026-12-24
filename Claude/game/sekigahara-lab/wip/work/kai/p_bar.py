import sys; sys.path.insert(0,'..'); from ed import J,F
f=J('kaisetsu'); R=f.R
R("import { Pass, U, GLSL, SKYGLSL,", "import { makeUI } from './kaisetsu/ui.js';\nimport { beatLen, chLen, table, total, locate, mmss, cues, srt, chaptersText, checkSubs } from './kaisetsu/jikan.js';\nimport { Pass, U, GLSL, SKYGLSL,")
R("['ジオメトリの生成'], ['マテ", "['ジオメトリの生成', 'e02'], ['マテ")
R('<div class="k-names"></div>', '<div class="k-stage"><canvas width="1920" height="1080"></canvas></div><canvas class="k-hold" hidden></canvas><div class="k-names"></div>')
R('<nav class="k-bar"><button type="button" data-a="prev" title="前の章（↑）">⏮</button><button type="button" data-a="play" title="一時停止（Space）">❚❚</button><button type="button" data-a="next" title="次の章（↓）">⏭</button><div class="k-track"></div><span class="k-time"></span><button type="button" class="k-close" title="本編へ戻る">本編へ</button></nav></div>',
 '</div><p class="k-cap" lang="ja" hidden></p>\n  <nav class="k-bar"><div class="k-track" role="slider" tabindex="0" aria-label="再生位置" aria-valuemin="0"><div class="k-segs"></div><i class="k-dot"></i><div class="k-tip" hidden><b></b><span></span></div></div>\n  <button type="button" data-a="prev" title="前の章（↑）">⏮</button><button type="button" data-a="play" title="一時停止（Space）">❚❚</button><button type="button" data-a="next" title="次の章（↓）">⏭</button><span class="k-time"></span><span class="k-now"></span><button type="button" data-a="lang" title="字幕の切り替え（C）"></button><button type="button" class="k-home" title="目次（Esc）">目次</button><button type="button" class="k-close" title="本編へ戻る">本編へ</button></nav>')
R("track: q('.k-track'),", "track: q('.k-track'), segs: q('.k-segs'), dot: q('.k-dot'), tip: q('.k-tip'), now: q('.k-now'), cap: q('.k-cap'), bar: q('.k-bar'), stage: q('.k-stage'), hold: q('.k-hold'), langB: q('[data-a=lang]'),")
# 画の枠
R("fit(); addEventListener('resize', fit);", """fit(); addEventListener('resize', fit);
  // frame 形式の章は 16:9 の枠で見せる（文字の部品が 1920×1080 の座標なので）。ビート形式の章は画面いっぱいのまま
  const SX = ui.stage.firstElementChild.getContext('2d'), parts = makeUI(SX, 1920, 1080, (m) => fail(cid(), m)), box = { x: 0, y: 0, w: 1, h: 1 }; let boxed = false;
  function layout(force) { const on = !!chap?.open && !st.toc && !closed, w0 = min(innerWidth, innerHeight * 16 / 9), full = abs(innerWidth / innerHeight - 16 / 9) < .02, w = !on || full ? innerWidth : Math.round(w0), h = !on || full ? innerHeight : Math.round(w0 * 9 / 16), gap = innerHeight - h, x = (innerWidth - w) / 2 | 0, y = gap > 160 ? max(0, (gap - 150) / 2) | 0 : gap / 2 | 0, e = r.domElement;
    const s = Math.min(w, h * 16 / 9), S = ui.stage.style; S.left = (innerWidth - s) / 2 + 'px'; S.top = (on ? y : (innerHeight - s * 9 / 16) / 2) + 'px'; S.width = s + 'px'; S.height = s * 9 / 16 + 'px'; root.style.setProperty('--p', s / 1920 + 'px'); root.classList.toggle('mov', on); root.classList.toggle('below', on && innerHeight - y - h > 130); ui.cap.style.top = root.classList.contains('below') ? y + h + 10 + 'px' : '';
    if (!force && !boxed && !on) return; boxed = on; Object.assign(box, { x, y, w, h }); e.style.position = on ? 'absolute' : ''; e.style.left = on ? x + 'px' : ''; e.style.top = on ? y + 'px' : ''; camera.aspect = w / h; camera.updateProjectionMatrix(); eng.resize(w, h); }
  addEventListener('resize', () => { if (!closed) layout(true); });
  /** 世界の座標 → 文字の部品の座標（1920×1080） */
  const pv = V(), proj = (p) => { camera.updateMatrixWorld(); pv.set(...(p.isVector3 ? p.toArray() : p)).project(camera); const B = boxed ? box : { x: 0, y: 0, w: innerWidth, h: innerHeight }, R0 = ui.stage.getBoundingClientRect(); return [(B.x + (pv.x * .5 + .5) * B.w - R0.left) / R0.width * 1920, (B.y + (.5 - pv.y * .5) * B.h - R0.top) / R0.height * 1080, pv.z]; };""")
R("k.sim = () => api.SIM;", "k.ui = parts; k.stage = ui.stage.firstElementChild; k.proj = proj; k.sim = () => api.SIM;")
R("    if (grab) { const f = grab;", """    if (st.uiOn || b?.ui) { parts.clear(); st.uiOn = !!b?.ui; if (b?.ui && !st.toc) try { b.ui(parts, localT() - offOf(st.i), kit()); } catch (e) { fail(cid() + ' ui', e); } }
    if (st.holdReq) { const f = st.holdReq, c = ui.hold, d = r.domElement, B = d.getBoundingClientRect(), s = c.style; st.holdReq = null; c.width = d.width; c.height = d.height; const x = c.getContext('2d'); x.drawImage(d, 0, 0); const R0 = ui.stage.getBoundingClientRect(), k = d.width / B.width; x.drawImage(ui.stage.firstElementChild, (R0.left - B.left) * k, (R0.top - B.top) * k, R0.width * k, R0.height * k); s.left = B.left + 'px'; s.top = B.top + 'px'; s.width = B.width + 'px'; s.height = B.height + 'px'; c.hidden = false; f(); }
    if (st.run && st.run.n >= st.run.N) { const f = st.run.ok; st.run = null; f(true); }
    if (grab) { const f = grab;""")
# 章の出入り
R("setVariants([]); chap = null; }\n  function enterBeat", "setVariants([]); if (st.mv) { try { st.mv.close?.(); } catch (e) { fail(chap.id + ' 片付け', e); } st.mv = null; } parts.clear(); chap = null; layout(); }\n  function enterBeat")
R("async function go(id, beat = 0, at = 0, quiet = false) {", "async function go(id, beat = 0, at = 0, quiet = false, J = null) {")
R("if (!e) { toc(); return false; } const token = ++st.token;", "if (!e) { toc(); return false; } if (!J) st.goal = null; if (e.c.open && !J) { st.paused = false; root.classList.remove('paused'); return seekCh(e, 0); } if (!J) { cancelRun(); scrubOff(); st.busy = false; ui.hold.hidden = true; } const token = J ? J.token : ++st.token;")
R("    snap(true); const from = chap &&", "    if (J) st.wiping = null; else snap(true); const from = !J && chap &&")
R("same = s.t === undefined || abs(", "same = s.t === undefined || (!J || s.play === false) && abs(")
R("vol = e.v; openVol(vol); st.paused = false; root.classList.remove('paused');", "vol = e.v; openVol(vol); if (!J) { st.paused = false; root.classList.remove('paused'); }")
R("    chap = e.c; st.stop = s.play === false;", """    if (e.c.open) { chap = e.c; layout(true); wait('場面を組み立てています'); await new Promise((ok) => setTimeout(ok, 30)); let m = null; try { m = await chap.open(kit()); } catch (x) { fail(cid() + ' 場面', x); } wait(); if (token !== st.token || closed) { m?.close?.(); return false; } st.mv = m; }
    st.t0 = play.gameT; chap = e.c; st.stop = s.play === false;""")
R("eng.focus = camera.position.distanceTo(controls.target); syncPlay();\n", "eng.focus = camera.position.distanceTo(controls.target); syncPlay(); if (J) { st.blend = null; return true; }\n")
# 送り
R("  const chapter = (d) => { if (d < 0 && (st.i > 0 || st.t > 4)) { enterBeat(0); resume(); return; }", """  // ───────────────── 時刻：章の表、飛ぶ、つまんで動かす ─────────────────
  // どの章も「章の中の秒」で扱う。frame 形式は frame(t) を呼ぶだけ。ビート形式は秒を ビート番号＋ビートの秒 に直して渡す（橋渡し）
  const FPS = 30, offOf = (i) => { let o = 0; for (let k = 0; k < i; k++) o += beatLen(chap, k); return o; }, localT = () => !chap ? 0 : chap.open ? st.mt : offOf(st.i) + st.t;
  let TB = [], TL = 0; const nowT = () => { const e = TB.find((x) => x.c === chap); return e ? e.t0 + max(0, min(e.len, localT())) : 0; };
  function setLocal(t) { if (chap.open) { st.mt = t; return; } const n = chap.beats.length; let i = 0, o = 0, l; while (i < n - 1 && t >= o + (l = beatLen(chap, i)) - 1e-6) { o += l; i++; } const u = t - o; if (i !== st.i || !st.beat || u < st.t - 1e-6 && (st.ask === 'a' || u < st.pre)) enterBeat(i, 0); st.t = u; st.blend = null; if (st.sweep) st.sweep.done = false; }
  const cancelRun = () => { const f = st.run?.ok; st.run = null; K.dt = undefined; if (chap) K.rate = chap.scene?.rate ?? 2.16; f?.(false); }, tick0 = () => new Promise((ok) => setTimeout(ok, 0));
  /** 章 e の t 秒へ。手前の lead 秒を 1/30 秒刻みで裏で進めてから出す。同じ t なら、順に進めて来た時と同じ画になる */
  async function seekCh(e, t, o = {}) {
    const c = e.c, s = c.scene ?? {}, token = ++st.token, man = !!window.__manual, moves = !c.open && s.play !== false && s.t !== undefined; t = Math.round(t * FPS) / FPS; const N = max(2, Math.round((o.lead ?? c.lead ?? 1) * FPS)); cancelRun(); st.busy = true;
    const dead = () => token !== st.token || closed; if (!man && finalRT && !st.toc && ui.hold.hidden) { await new Promise((ok) => { st.holdReq = ok; setTimeout(ok, 250); }); st.holdReq = null; if (dead()) return false; } root.classList.toggle('jump', !ui.hold.hidden && chap !== c); scrubOff();
    if (chap !== c || c.open && !st.mv) { if (!await go(c.id, 0, 0, true, { token })) { if (!dead()) { st.busy = false; ui.hold.hidden = true; } return false; } }
    let rate = s.rate ?? 2.16; if (moves) { const v = rate * (s.slow ?? 1), t0 = Math.round(s.t * 1800) * 2, g1 = t0 + v * t, g0 = Math.floor((t0 + v * (t - N / FPS)) / 2) * 2; await api.seek(g0, false); if (dead()) return false; api.clean(); rate = (g1 - g0) / (N / FPS) / (s.slow ?? 1); }
    st.wiping = null; st.blend = null; st.hold = false; root.classList.remove('hold'); U.uTime.value = 500 + (t - N / FPS) * (s.slow ?? 1); K.rate = rate; K.dt = 1 / FPS; let ok; const end = new Promise((f) => { ok = f; }); st.run = { n: 0, N, to: t, ok }; syncPlay();
    if (man) for (let i = 0; i < N && st.run; i++) { window.__loop(); if (i % 12 === 11) await tick0(); } const done = await end; if (!done || dead()) return false; K.dt = undefined; K.rate = s.rate ?? 2.16; st.busy = false; st.goal = null; ui.hold.hidden = true; syncPlay(); return true;
  }
  const seekTo = (t, o) => { t = max(0, min(TL - 1 / FPS, t)); st.goal = t; const h = locate(TB, t); return seekCh({ v: vol, c: h.e.c }, h.t, o); };
  /** 書き出し用：巻の t 秒の1コマを描く。続きのコマなら1つ進め、離れた所なら作り直す。自動露出（毎秒 1.6 で追う）が追いつくよう、助走は3秒以上 */
  const frameAt = async (t) => { const h = locate(TB, t); if (h.e.c === chap && !st.run && abs(h.t - localT() - 1 / FPS) < 2e-3) { st.force = Math.round(h.t * FPS) / FPS; window.__loop(); st.force = null; return true; } return seekCh({ v: vol, c: h.e.c }, h.t, { lead: max(h.e.c.lead ?? 1, 3) }); };
  // つまんでいる間：画の細かさを半分にし、TAA の履歴を使わない1コマずつの画。離したら元の細かさで lead を回す
  let light = false; function scrubOn() { cancelRun(); st.token++; ui.hold.hidden = true; if (!light && chap) { light = true; st.pr = eng.pr; eng.pr = r.getPixelRatio() * .5; layout(true); } root.classList.add('scrub'); syncPlay(); }
  function scrubOff() { st.scrub = null; root.classList.remove('scrub', 'far'); ui.tip.hidden = true; if (light) { light = false; eng.pr = st.pr; layout(true); } }
  const chapter = (d) => { if (chap?.open && d < 0 && st.mt > 4) { resume(); seekTo(TB.find((x) => x.c === chap).t0); return; } if (d < 0 && (st.i > 0 || st.t > 4)) { enterBeat(0); resume(); return; }""")
R("function syncPlay() { play.playing = !st.paused && !st.stop && !st.toc; controls.enabled = st.paused;", "function syncPlay() { play.playing = (!st.paused || !!st.run) && !st.stop && !st.toc && !st.scrub && !(st.busy && !st.run); controls.enabled = st.paused && !chap?.open;")
R("if (st.paused) { st.paused = false; st.blend =", "if (st.paused) { st.paused = false; if (!chap?.open) st.blend =")
R("const b = st.beat; if (!b) return; for (const [e, v]", """const b = st.beat; if (!b) return;
    const run = st.run, forced = !!(st.scrub || run || st.force != null || st.busy), live = !st.paused || forced; if (run) { run.n++; if (run.n === 1) { eng.fresh = 1; if (!chap.open) troops.fresh = 1; } setLocal(run.to - (run.N - run.n) / FPS); } else if (st.scrub) { if (st.scrub.t !== st.scrub.last) { st.scrub.last = st.scrub.t; eng.fresh = 1; setLocal(st.scrub.t); } } else if (st.force != null) setLocal(st.force); if (run || st.force != null) eng.frame = 4096 + Math.round(localT() * FPS);
    if (chap.open) { if (live && !forced && !K.lock) st.mt += el; try { st.mv?.frame(max(0, min(chap.len - 1e-3, st.mt)), kit()); } catch (e) { fail(cid() + ' frame', e); } barStep(); if (live && !forced && !K.lock && st.mt >= chap.len) { const n = nextOf(1); if (n) go(n.c.id); else toc(); } return; }
    for (const [e, v]""")
R("if (!st.paused && !st.hold && !still) st.t += el;", "if (!st.paused && !st.hold && !still && !forced) st.t += el;")
R("    if (!st.paused) { const P0 = poseAt(st.i, st.pk);", "    if (live) { const P0 = poseAt(st.i, st.pk);")
R("if (s && !s.user && !st.paused) {", "if (s && !s.user && live) {")
R("if (st.autoSplit && !st.paused)", "if (st.autoSplit && live)")
R("    ui.track.style.setProperty('--k', st.k); if (segNow) segNow.style.setProperty('--k', st.k);\n", "    barStep();\n")
R("const need = sec + (b.knobs || s ? 2.4 : 0); if (!st.paused &&", "const need = beatLen(chap, st.i); if (!forced && !st.paused &&")
R("let kitStep = null, segNow = null, stopReel = null;", "let kitStep = null, stopReel = null;")
# 帯
a=f.t.index("  let segs = []; function track(e)"); b=f.t.index("  function toc() { st.token++;")
f.t=f.t[:a]+"""  const nameOf = (x) => lang === 'en' && x.titleEn || x.title;
  function track(e) { TB = table(e.v.def.chapters); TL = total(TB); ui.segs.innerHTML = TB.map((x) => `<i style="left:${x.t0 / TL * 100}%;width:${x.len / TL * 100}%"><b></b></i>`).join(''); ui.track.setAttribute('aria-valuemax', Math.round(TL)); markTrack(); }
  function markTrack() { ui.now.textContent = chap ? `${chap.id}　${nameOf({ title: chap.title, titleEn: chap.titleEn })}` : ''; }
  let barKey = ''; function barStep() { const t = st.scrub?.T ?? st.goal ?? nowT(), k = `${Math.round(t * 10)}|${TL}|${lang}`; root.classList.toggle('idle', !st.paused && !st.hold && !st.drag && performance.now() - wakeT > 3000); capStep(); if (k === barKey) return; barKey = k; [...ui.segs.children].forEach((el, i) => { const x = TB[i]; el.firstElementChild.style.width = sat((t - x.t0) / x.len) * 100 + '%'; el.classList.toggle('on', x.c === chap); }); ui.dot.style.left = t / TL * 100 + '%'; ui.time.textContent = `${mmss(t)} / ${mmss(TL)}`; ui.track.setAttribute('aria-valuenow', Math.round(t)); ui.track.setAttribute('aria-valuetext', `${mmss(t)}　${nameOf(locate(TB, t).e)}`); }
  let wakeT = performance.now(); const wake = () => { wakeT = performance.now(); }; for (const n of ['pointermove', 'pointerdown', 'keydown', 'wheel']) addEventListener(n, wake, { capture: true, passive: true }); un0.push(() => { for (const n of ['pointermove', 'pointerdown', 'keydown', 'wheel']) removeEventListener(n, wake, { capture: true }); });
  // 字幕：章の表 { t0, t1, ja, en } から、いまの1枚を出す。srt も同じ表から書き出す
  const LANGS = ['ja', 'en', 'none']; let lang = new URLSearchParams(location.search).get('lang'); if (!LANGS.includes(lang)) { try { lang = localStorage.getItem('sekigahara.kaisetsu.lang'); } catch { /* 既定へ */ } if (!LANGS.includes(lang)) lang = 'ja'; }
  function setLang(l, save = true) { lang = LANGS.includes(l) ? l : 'ja'; if (save) try { localStorage.setItem('sekigahara.kaisetsu.lang', lang); } catch { /* 覚えない */ } ui.langB.textContent = (innerWidth < 700 ? { ja: '日本語', en: 'English', none: '字幕なし' } : { ja: '字幕 日本語', en: 'CC English', none: '字幕 なし' })[lang]; root.classList.toggle('nosub', lang === 'none'); ui.cap.lang = lang === 'en' ? 'en' : 'ja'; barKey = ''; capKey = null; markTrack(); }
  let capKey = ''; function capStep() { const t = chap?.open ? st.mt : -1, Q = chap?.open && lang !== 'none' ? cues(chap).find((x) => t >= x.t0 && t < x.t1) : null, s = Q?.[lang] ?? ''; if (s === capKey) return; capKey = s; ui.cap.textContent = s; ui.cap.hidden = !s; }
  // つまむ・押す。押した所へ飛び、動かしている間は軽い画、離したら仕上げる
  { const at = (e) => { const R0 = ui.segs.getBoundingClientRect(); return sat((e.clientX - R0.left) / R0.width) * TL; }, tip = (t) => { const w = ui.track.clientWidth, x = t / TL * w; ui.tip.hidden = false; ui.tip.children[0].textContent = nameOf(locate(TB, t).e); ui.tip.children[1].textContent = mmss(t); const h = ui.tip.offsetWidth / 2; ui.tip.style.left = max(h, min(w - h, x)) + 'px'; };
    const move = (e) => { const t = at(e); tip(t); const d = st.drag; if (!d) return; if (!d.on && abs(e.clientX - d.x) > 3) { d.on = true; scrubOn(); } if (d.on) { const h = locate(TB, t), here = h.e.c === chap; root.classList.toggle('far', !here); st.scrub = { t: here ? h.t : st.scrub?.t ?? localT(), last: st.scrub?.last, T: t }; } };
    const up = (e, go2) => { const d = st.drag; if (!d) return; st.drag = null; root.classList.remove('grab'); if (e.pointerType !== 'mouse') ui.tip.hidden = true; const t = at(e); if (go2) seekTo(t); else { scrubOff(); syncPlay(); } };
    ui.track.addEventListener('pointerdown', (e) => { if (e.button || !TL || st.toc) return; e.preventDefault(); ui.track.setPointerCapture(e.pointerId); st.drag = { x: e.clientX, on: false }; root.classList.add('grab'); tip(at(e)); }); ui.track.addEventListener('pointermove', move); ui.track.addEventListener('pointerup', (e) => up(e, true)); ui.track.addEventListener('pointercancel', (e) => up(e, false)); ui.track.addEventListener('pointerleave', () => { if (!st.drag) ui.tip.hidden = true; }); }
"""+f.t[b:]
R("  function toc() { st.token++;", "  function toc() { st.token++; cancelRun(); scrubOff(); st.busy = false; st.goal = null; ui.hold.hidden = true;")
R("Space 一時停止（止めている間はカメラを自由に動かせます）　← → 前後の画　↑ ↓ 前後の章　Esc 目次", "Space 一時停止（止めている間はカメラを自由に動かせます）　← → 5秒　↑ ↓ 前後の章（Shift + ← → も同じ）　C 字幕　Esc 目次")
R("next: () => chapter(1), play: toggle })", "next: () => chapter(1), play: toggle, lang: () => setLang(LANGS[(LANGS.indexOf(lang) + 1) % 3]) })")
R("ArrowLeft: () => step(-1), ArrowRight: () => step(1), ArrowUp:", "ArrowLeft: () => e.shiftKey ? chapter(-1) : hop(-5), ArrowRight: () => e.shiftKey ? chapter(1) : hop(5), KeyC: () => ui.langB.click(), ArrowUp:")
R("e.preventDefault(); if (!e.repeat) f(); };", "e.preventDefault(); if (!e.repeat || /^Arrow(Left|Right)$/.test(e.code) && !e.shiftKey) f(); }, hop = (d) => { if (chap) seekTo((st.goal ?? nowT()) + d); };")
R("const un = [], P = eng.p;", "const un = [], un0 = [], P = eng.p;")
R("K.vols[i] = { id: i, def: d }; }", "if (PLAN[i][1]) d.chapters = [...(await import(`./kaisetsu/${PLAN[i][1]}.js`)).default, ...d.chapters.filter((c) => !c.open)]; for (const c of d.chapters) c.beats ??= [{ sec: c.len }]; K.vols[i] = { id: i, def: d }; }")
R("if (!c.beats?.length) throw", "if (!c.open && !c.beats?.length) throw")
R("Object.assign(K, { next:", "setLang(lang, false); Object.assign(K, { seek: seekTo, frameAt, at: nowT, table: () => TB, proj, parts, setLang, srt: (l = lang, id) => srt(vol.def.chapters, l, id), chapters: (l = lang) => chaptersText(vol.def.chapters, l), checkSubs: () => checkSubs(vol.def.chapters), localT, clean: (on = true) => root.classList.toggle('clean', on), next:")
R("removeEventListener('resize', fit);", "removeEventListener('resize', fit); cancelRun(); un0.forEach((f) => f());")
R("Object.defineProperty(K, 'kit', { get: kit });", "Object.defineProperty(K, 'kit', { get: kit }); Object.defineProperty(K, 'lang', { get: () => lang });")
# 前の画を外す所は1つにまとめる（章をまたぐ間の印 jump も一緒に消す）
f.t=f.t.replace('ui.hold.hidden = true','unhold()')
R("  const wait = (t) =>", "  function unhold() { ui.hold.hidden = true; root.classList.remove('jump'); }\n  const wait = (t) =>")
f.save()
