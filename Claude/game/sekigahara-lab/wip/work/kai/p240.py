# CG技術解説の入口を本編へ足す。写しの根で： python p240.py <kai のフォルダ>
import sys; sys.path.insert(0, sys.argv[1]); from ed import F, J
m = J('main')
m.R("mode = 'drama', closeTalk = null;", "mode = 'drama', closeTalk = null, kai = null;")
m.R("  if (pv) return;\n  if (e.id === 'intro')" if "  if (pv) return;\n  if (e.id === 'intro')" in m.t else "  if (pv) return;\r\n  if (e.id === 'intro')", "  if (pv || kai) return;\n  if (e.id === 'intro')")
m.R("if (pv) slowK = pv.view.slow; else if", "if (kai) slowK = kai.slow; else if (pv) slowK = pv.view.slow; else if")
m.R("pace = pv ? pv.view.rate * slowK", "pace = kai ? kai.rate * slowK : pv ? pv.view.rate * slowK")
m.R("if (tour) tourStep(dt); peekStep(dt);", "if (tour) tourStep(dt); if (kai) kai.step(dt, elapsed); peekStep(dt);")
m.R("(hot?.shot?.dof ?? tour?.dof ?? 1)", "(kai?.dof ?? hot?.shot?.dof ?? tour?.dof ?? 1)")
m.R("$('tourBtn').onclick = () => { $('start').hidden = true; startTour(); };", "$('tourBtn').onclick = () => startKai();")
m.R("if (e.code === 'KeyG') startTour();", "if (e.code === 'KeyG') startKai();")
m.R("window.__startPV = startPV;", """window.__startPV = startPV;
// ───────────────── CG技術解説（開いた時だけ kaisetsu.js を読み込む） ─────────────────
let kaiBusy = false;
async function startKai(id) {
  if (kai) { kai.open(id); return; } if (kaiBusy || cine || pv || hot?.busy) return; kaiBusy = true;
  if (hot) { hot.busy = false; leaveHot(true); } if (tour) stopTour(); stopFps(); fly = null; if (closeTalk) takeCameraControl(); clearTalks(); closeCard(); pendingCards.length = 0; if (ui.slow) toggleSlow(); fovBack = false;
  const keep = { t: play.gameT, pos: camera.position.clone(), at: controls.target.clone(), start: !$('start').hidden, auto: play.autoCam, manual: manualCamera, playing: play.playing, quality, speed: play.speed, weather: play.weather, opts: { ...play.opts }, vol: sound.vol, view: eng.view, exp: eng.expBias, bare: document.body.classList.contains('bare') }, plain = Object.keys(DEFAULT_OPTS).every((k) => play.opts[k] === DEFAULT_OPTS[k]);
  const clean = () => { clearTalks(); closeCard(); pendingCards.length = 0; $('summary').hidden = true; $('dispatch').hidden = true; fly = null; manualCamera = false; };
  const back = async () => { kai = null; clearLeadShot(); troops.agents.end(); document.body.classList.remove('kai'); document.body.classList.toggle('bare', keep.bare); if (quality !== keep.quality) setQuality(keep.quality); eng.view = keep.view; eng.expBias = keep.exp; slowK = 1; setFov(BASE_FOV); camera.up.set(0, 1, 0); play.weather = keep.weather; Object.assign(play.opts, keep.opts); setPlaying(false); if (!plain) await seek(T_START, false); await seek(keep.t, false); clean(); play.speed = keep.speed; sound.vol = keep.vol; camera.position.copy(keep.pos); controls.target.copy(keep.at); controls.enabled = true; controls.update(); play.autoCam = keep.auto; manualCamera = keep.manual; $('start').hidden = !keep.start; if (keep.start) { play.playing = false; syncPlayButton(); } else setPlaying(keep.playing); $('speed').selectedOptions[0]?.removeAttribute('label'); eng.fresh = 1; troops.fresh = 1; markMode(); };
  setPlaying(false); play.autoCam = false; controls.enabled = false; $('start').hidden = true; sound.vol = keep.vol * .35; eng.view = 0; document.body.classList.remove('bare'); document.body.classList.add('kai');
  try {
    if (!plain) { Object.assign(play.opts, DEFAULT_OPTS); await seek(T_START, false); } const { openKaisetsu } = await import('./kaisetsu.js');
    kai = await openKaisetsu({ THREE, U, $, eng, world, troops, camera, controls, play, heightAt, ll2xz, seek, setQuality, setPlaying, marchPosition, sound, clean, done: back, get SIM() { return SIM; }, get quality() { return quality; } }, id); window.__kai = kai; kaiBusy = false; await kai.start();
  } catch (e) { console.error('解説を開けません', e); if (!kai) await back(); say('CG技術解説を開けませんでした'); } finally { kaiBusy = false; }
}
window.__kaisetsu = startKai;
{ let seen = false; try { seen = localStorage.getItem('sekigahara.battleCleared') === '1'; } catch { /* 記録が無ければ小さい方 */ } const b = document.createElement('button'); b.id = 'kaiStart'; b.type = 'button'; b.textContent = 'CG技術解説'; if (seen) b.style.cssText = 'min-height:58px;padding:10px 30px;font-size:22px;font-weight:700;background:linear-gradient(#3b2c1c,#1d150d);color:#ffe9bd;border-color:#f0d59a'; b.onclick = () => startKai(); $('start').querySelector('p')?.append(b); }""")
m.R("  if (q.has('zukan'))", "  if (q.has('kaisetsu')) setTimeout(() => startKai(q.get('kaisetsu') || undefined), 0);\n  if (q.has('zukan'))")
m.R("window.__dt ?? frameTime(ts)", "window.__dt ?? kai?.dt ?? frameTime(ts)")
m.save()
h = F('site/index.html'); h.R('描画の見どころ (G)', 'CG技術解説 (G)'); h.save()
