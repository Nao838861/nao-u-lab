# 冒頭：札を一枚・約14秒に。地図→対峙→雨の夜→本物の戦場の三カット→開戦
import sys,os,shutil; S=sys.argv[1]; sys.path.insert(0,S); from ed import *
shutil.copy(os.path.join(os.path.dirname(os.path.abspath(__file__)),'p160_files/opening.js'),'site/js/opening.js'); shutil.copy(os.path.join(os.path.dirname(os.path.abspath(__file__)),'p160_files/prelude.mjs'),'tools/prelude.mjs')
b=J('battle'); s=b.t; i=s.index("  // 1ページ目：大坂と江戸から、美濃の一点へ"); j=s.index("  // 2ページ目：雨の夜")
NEW="""  // 冒頭の一枚：東西の軍が走り、二人が対峙し、雨の夜に盆地へ集まる。7.2秒からは後ろの本物の戦場（opening.js）。1小節2.4秒で、切り替わりは曲の拍に合わせる
  opening() {
    const { P } = cineBase(), W = sideTotal('W'), E = sideTotal('E');
    const vbs = [cineVB(P, 0, 137.75, 35.45, 5.0), cineVB(P, 2.4, 137.35, 35.40, 3.3), cineVB(P, 4.6, 136.53, 35.36, .40), cineVB(P, 7.3, 136.478, 35.362, .135), cineVB(P, 30, 136.478, 35.362, .13)];
    const east = [EDO, [139.62, 35.47], [139.30, 35.33], [139.02, 35.20], [138.86, 35.13], [138.63, 35.12], [138.38, 34.98], [138.18, 34.87], [137.85, 34.71], [137.57, 34.69], [137.32, 34.84], [137.08, 35.00], [136.91, 35.12], KIYOSU, GIFU, AKASAKA];
    const west = [OSAKA, FUSHIMI, KUSATSU, [136.073, 35.12], [136.199, 35.21], SAWAYAMA, [136.369, 35.343], [136.466, 35.364], [136.53, 35.37], OGAKI];
    const nW = [OGAKI, [136.566, 35.334], [136.544, 35.325], [136.536, 35.327], [136.527, 35.333], [136.503, 35.335], [136.486, 35.342], [136.476, 35.352], [136.462, 35.36]], nE = [AKASAKA, [136.53, 35.374], [136.505, 35.372], [136.49, 35.368]];
    let g = cineImg(P, 'hidetada') + cineImg(P, 'otsu') + cineImg(P, 'region') + cineImg(P, 'local');
    g += `<g data-t="0 4.3">${cineArmy(P, 'opE', east, '#c4511c', .1, 2.2, '東軍', 11)}${cineArmy(P, 'opW', west, '#2f55b4', .1, 2.2, '西軍', 11)}</g>`;
    for (const [q, t] of [[FUSHIMI, '.7 3'], [GIFU, '1.3 3']]) g += cinePin(P, q, '<circle r="26" class="burst"/><circle r="9" class="burst"/>', t);
    g += cineArmy(P, 'ngW', nW, '#2f55b4', 4.7, 6.3, '西軍', 7) + cineArmy(P, 'ngE', nE, '#c4511c', 4.9, 6.4, '東軍', 7);
    // 布陣：兵数に応じた火が、次々に灯る
    UNITS.filter((u) => !u.hidden).sort((p, q) => q.lon - p.lon).forEach((u, i) => { const r = Math.max(4, Math.sqrt(u.n) / 8), c = u.side === 'W' ? '#2f55b4' : '#c4511c'; g += cinePin(P, [u.lon, u.lat], `<g class="pop"><circle r="${(r * 2.4).toFixed(1)}" fill="${c}" opacity=".28"/><circle r="${r.toFixed(1)}" fill="${c}" stroke="#fff" stroke-width="1.4"/></g>`, (5.5 + i * .045).toFixed(2)); });
    const ov = `<div class="cine-night" data-t="4.2 7.0"></div><div class="cine-rain" data-t="4.2 7.0"></div>
      <div class="cine-head big" data-t="0.05 1.9" data-f=".25"><small>豊臣秀吉の死から2年</small>天下は、二つに割れた</div>
      <div class="cine-vs" data-t="2.4 4.35" data-f=".12">
        <div class="vsW"><img src="${faceSrc('ishida')}" alt=""><b>西軍</b><span>石田三成</span><em data-count="2.5 3.9 0 ${W}">0</em></div>
        <div class="vsmark">対</div>
        <div class="vsE"><img src="${faceSrc('ieyasu')}" alt=""><b>東軍</b><span>徳川家康</span><em data-count="2.5 3.9 0 ${E}">0</em></div>
      </div>
      <div class="cine-head" data-t="4.8 6.9" data-f=".3"><small>9月14日　夜</small>雨の中、両軍は一つの盆地へ</div>
      <div class="cine-head title" data-t="12" data-f=".1"><small>慶長5年9月15日　天下分け目</small>関<i>ヶ</i>原</div>`;
    return cineFigure('opening', vbs, g, ov, '大坂から西軍、江戸から東軍が進み、石田三成と徳川家康が対峙する。雨の夜、両軍は関ヶ原の盆地へ集まり、夜明けの戦場で開戦を待つ。', 14.4);
  },
"""
nl='\r\n' if '\r\n' in s[i:j] else '\n'
b.t=s[:i]+NEW.replace('\n',nl)+s[j:]
b.R("const CINE_REVEAL = { opening: 13.3,","const CINE_REVEAL = { opening: 7.12,")
b.R("reveal = +fig.dataset.reveal || Infinity;","reveal = +fig.dataset.reveal || Infinity, cut = fig.dataset.cine === 'opening' ? .08 : 1.8; fig.t0 = start; // 冒頭は曲の拍で切る")
b.R("(t - reveal) / 1.8);","(t - reveal) / cut);")
b.R("map((el) => ({ el, a: num(el, 't') }));","map((el) => ({ el, a: num(el, 't'), f: +el.dataset.f || .6 }));")
b.R("on = t >= a && !(b && t >= b + 0.6);","on = t >= a && !(b && t >= b + f.f);")
b.R("Math.min(clamp01((t - a) / 0.6), b ? clamp01((b + 0.6 - t) / 0.6) : 1)","Math.min(clamp01((t - a) / f.f), b ? clamp01((b + f.f - t) / f.f) : 1)")
b.R("両軍は美濃へ集まり、決戦の時を迎える。'","両軍は美濃へ集まり、9月14日の雨の夜、関ヶ原の盆地へ入る。'")
b.save()
m=J('main')
m.R("const openingCards = ['intro', 'intro_night']; // 自動で出すのはこの2枚だけ。","const openingCards = ['intro']; // 自動で出すのはこの1枚だけ。")
m.R("function skipOpening() {","let openCam = null;\nfunction openingStep() { // 冒頭の札の時計に合わせて、後ろの戦場のカメラを切り替える\n  const fig = openingSkipped || cardEl.hidden || !cardEl.querySelector('[data-skip]') ? null : cardEl.querySelector('[data-cine=\"opening\"]');\n  if (!fig?.t0 || hot || cine || pv) { if (openCam) { openCam = null; camera.fov = BASE_FOV; camera.updateProjectionMatrix(); } return; }\n  openCam ??= makeOpening({ troops, camera, controls, heightAt, eng, get SIM() { return SIM; } });\n  if (openCam.step((performance.now() - fig.t0) / 1000)) { fly = null; const f = U.uFogP.value, k = openCam.view.mist; f.y *= k; f.x *= .35 + .65 * k; }\n}\nfunction skipOpening(natural) {")
m.R("openingSkipped = true; sound.prelude(false, true);","openingSkipped = true; sound.prelude(false, natural === true ? 'ring' : true); if (openCam) { openCam = null; camera.fov = BASE_FOV; camera.updateProjectionMatrix(); }")
m.R("&& !openingSkipped) { skipOpening(); return; }","&& !openingSkipped) { skipOpening(true); return; }")
m.R("cardEl.querySelector('[data-skip]').onclick = skipOpening;","cardEl.querySelector('[data-skip]').onclick = () => skipOpening();")
m.R("cardEl.classList.toggle('cine', !!info.cine);","cardEl.classList.toggle('cine', !!info.cine); cardEl.classList.toggle('open', opening && info.map === 'opening');")
m.R("    scene.readyAt = performance.now() + 2500;","    if (opening && !openingSkipped) { skipOpening(true); return; } // 曲の一打と同時に開戦\n    scene.readyAt = performance.now() + 2500;")
m.R("  soundStep(dt); if (tour)","  openingStep(); soundStep(dt); if (tour)")
m.R(": hot ? 7 : closeTalk ? 5 : 0; const Q",": hot ? 7 : closeTalk ? 5 : openCam?.view?.clear ?? 0; const Q")
m.R("&& !hot && !cine && !pvOn);","&& !hot && !cine && !pvOn, false, (performance.now() - (cardEl.querySelector('.cine-fig')?.t0 ?? performance.now())) / 1000);")
import re
k=re.search(r"import \{ [^\n]*\} from '\./sound\.js';",m.t)
assert k, 'import'
m.t=m.t.replace(k.group(0),k.group(0)+" import { makeOpening } from './opening.js';",1)
m.save()
n=J('sound')
n.R("Z.prelude = (on, hit) => {","Z.prelude = (on, hit, at = 0) => {")
n.R("if (on) { if (!P) { P = node(0, true);","if (on) { if (!P && at < D.hit - .3) { P = node(Math.max(0, at), false);")
n.R("if (!P) return; P.n.gain.cancel","if (!P) return; if (hit === 'ring') { P = null; Z.pre = 0; Z.hit = t + 3.2; return; } /* 曲がそのまま開戦の一打へ入る */ P.n.gain.cancel")
n.save()
c=open('site/style.css',encoding='utf-8',newline='').read()
c+="""
/* 冒頭の一枚は画面いっぱいに見せ、縦書きの題と本文は出さない */
#card.cine.open { --col: 0px; }
#card.cine.open :is(h2, .meta, .cine-copy) { display: none; }
#card.cine.open .cine-fig { inset: 0; height: auto; }
#card.cine.open .cine-fig::before { background: radial-gradient(ellipse at 50% 50%, rgba(9,10,11,0) 45%, rgba(9,10,11,.62)); opacity: 1; }
#card.cine.open .cine-vs { inset: 0; padding: 0 9% 8.5%; }
#card.cine.open .cine-head { bottom: 15%; }
#card.cine.open .cine-head.big { bottom: 34%; }
#card.cine.open .cine-head.title { bottom: 33%; font-size: clamp(84px, 13.5vw, 270px); line-height: 1; letter-spacing: .06em; text-shadow: 0 0 40px rgba(0,0,0,.55), 0 4px 18px rgba(0,0,0,.6); animation: open-title .55s cubic-bezier(.1,.8,.2,1); }
#card.cine.open .cine-head.title small { font-size: clamp(16px, 1.5vw, 30px); letter-spacing: .42em; }
#card.cine.open .cine-head.title i { font-style: normal; font-size: .72em; margin: 0 -.16em 0 -.20em; }
#card.cine.open .cine-vs img { width: min(28vw, 50vh); }
#card.cine.open .cine-vs span { font-size: clamp(38px, 4.6vw, 90px); }
body:has(#card.cine.open:not([hidden])) #modes:not(:hover):not(:focus-within) { opacity: 0; }
@keyframes open-title { from { transform: scale(1.22); } to { transform: none; } }
"""
open('site/style.css','w',encoding='utf-8',newline='').write(c)
print('p160 済')
H=os.path.dirname(os.path.abspath(__file__)); shutil.copy(os.path.join(H,'p160_files/prelude.js'),'site/data/prelude.js')
t=F('tests/skip.mjs')
t.R("const SHOW = OPEN.slice(0, 2); // 自動で出るのは2枚。残りは履歴から読める","const SHOW = OPEN.slice(0, 1); // 自動で出るのは一枚。残りは履歴から読める")
t.R(", ['2枚目で Esc', 1, () => p.keyboard.press('Escape')], ['2枚目でボタン', 1, () => click('#card [data-skip]')]","")
t.R("何も押さなければ2枚を順に見せ、そのまま霧へ進む","何も押さなければ一枚を見せ、そのまま霧へ進む"); t.R("all.slice(0, 3)) ===","all.slice(0, 2)) ===")
t.save()
