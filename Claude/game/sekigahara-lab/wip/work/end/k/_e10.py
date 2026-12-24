import sys; sys.path.insert(0,'../end_out')
from _sub import sub
sub('site/js/main.js',[
 ("  ii_wound: { k: 'shimazu', seq: [3, 6, 7] },\n","  ii_wound: { k: 'shimazu', seq: [3, 6, 7], late: true }, // 先に題を出すと結末が分かるので、この場面だけは説明を後に出す\n"),
 ("  li.className = 'tag-' + info.tag;\n","  li.className = 'tag-' + info.tag; li.dataset.id = e.id;\n"),
 ("function closeCard() {\n","// 説明を後に出す場面で伏せていた履歴を、説明と一緒に出す\nfunction unveilLog() { for (const li of logEl.querySelectorAll('li[hidden]')) li.hidden = false; }\nfunction closeCard() {\n  unveilLog();\n"),
 ("  if (activeScene && (e.impact || e.rearGroup != null)) {","  if (activeScene && !activeScene.late && (e.impact || e.rearGroup != null)) {"),
 ("  const cut = !fromHistory && !seen && wantCut(e);\n","""  const cut = !fromHistory && !seen && wantCut(e), late = cut && CUTS[e.id].late;
  if (late) { // 題も本文も履歴も伏せたまま、誰の所へ行くかだけを見せて場面へ入る。説明は場面の後に出る（飛ばした時も同じ）
    closeCard(); const li = logEl.querySelector(`li[data-id="${e.id}"]`); if (li) li.hidden = true;
    cameraScene = { event: e, shot: info.shot }; retakeCamera(); if (!manualCamera) focusEvent(info, e);
    activeScene = { info, eventTime: e.t, finish() {}, readyAt: Infinity, paceUntil: Infinity, closingShot: 0, retreatLead: 0, late: true };
    nextLead = info.focus?.[0] ?? null; cutWait = { at: performance.now() + 2400, go() { cutWait = null; nextLead = null; cutIn(CUTS[e.id], info, e, totals); } }; return;
  }
"""),
 ("  const readTime = shown ? 3600 : Math.max(","  const late2 = shown && CUTS[e.id].late, readTime = late2 ? readMs(info) : shown ? 3600 : Math.max("),
 ("readBy: shown ? 0 : now + readMs(info)","readBy: shown && !late2 ? 0 : now + readMs(info)"),
 ("  activeScene = { info, eventTime: e.t, finish() {}, readyAt: Infinity, paceUntil: Infinity, closingShot: 0, retreatLead: 0 };\n  const h = cine","  activeScene = { info, eventTime: e.t, finish() {}, readyAt: Infinity, paceUntil: Infinity, closingShot: 0, retreatLead: 0, late: c.late };\n  const h = cine"),
 ("activeScene = null; if (!activeScene) showCard(info, e, totals, false, true);","activeScene = null; unveilLog(); if (!activeScene) showCard(info, e, totals, false, true);"),
 ("`${hhmm(e.t)} ${info.title}`","`${hhmm(e.t)} ${info.mark ?? info.title}`"),
])
sub('site/js/battle.js',[("  ii_wound: { title: '井伊直政、撃たれる', tag:","  ii_wound: { title: '井伊直政、撃たれる', mark: '井伊直政の追撃', tag:")])
sub('site/style.css',[("#log li:hover { background: #fff; }","#log li[hidden] { display: none; } #log li:hover { background: #fff; }")])
s=open('tests/cards.mjs',encoding='utf8',newline='').read(); crlf='\r\n' in s; s=s.replace('\r\n','\n')
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:70]); s=s.replace(a,b)
r("// node tests/cards.mjs <出力.md>","// 井伊直政が撃たれる場面（ii_wound）だけは、先に題を出すと結末が分かるので、説明は専用の場面の後に出る。場面が終わるまで画面のどこにも「撃たれ」が出ないこと、終わったら出ることも見る。CARDS_SKIP=1 を付けると、その場面を飛ばした時を見る\n// node tests/cards.mjs <出力.md>")
r("window.__c = { t: 0,","window.__c = { skip: SKIPCUT, late: null, t: 0,")
r("  await p.evaluate(() => {\n    const g = window.__g; g.eng.render","  await p.evaluate(SKIPCUT => {\n    const g = window.__g; g.eng.render")
r("      if (c.cur && c.cur.key !== key)","""      // 後に出す説明：起きてから説明が出るまで、画面の字と目盛りの名前に結末が出ていないか
      if (!c.late && window.__sim().fired.has('ii_wound')) c.late = { from: c.t, cut: 0, leak: 0, where: '', out: null, up: null };
      const L = c.late, hid = L && L.up === null; if (hid) {
        const cut = B.contains('cutin'); if (title.includes('直政、撃たれ') && !cut && (L.cut || c.t - L.from > 30)) L.up = c.t; else { for (const q of ['card', 'log', 'dispatch', 'cineText', 'talk', 'labels', 'retreat-detail', 'retreat-road']) { const e = document.getElementById(q); if (e && shown(e) && /撃たれ|撃ち抜/.test(e.innerText)) { L.leak += 1 / 15; L.where ||= q; break; } } if ([...document.querySelectorAll('#timeline [title]')].some(e => /撃たれ/.test(e.title))) L.where ||= '目盛り'; }
        if (cut) { L.cut += 1 / 15; if (c.skip && L.cut > 1) document.getElementById('cineBack').click(); } else if (L.cut && L.out === null) L.out = c.t; }
      if (c.cur && c.cur.key !== key)""")
r("      if (close) { const s = c.cur","      if (close && !(hid && B.contains('cutin'))) { const s = c.cur")
r("      if (!c.sum && shown(sum)) c.sum = { t: c.t, gt: g.play.gameT };\n    };\n  });","      if (!c.sum && shown(sum)) c.sum = { t: c.t, gt: g.play.gameT };\n    };\n  }, !!process.env.CARDS_SKIP);")
r("S: c.S, t: c.t,","late: c.late, S: c.S, t: c.t,")
r("let ng = 0,","const late = (L, s) => !L ? '' : !L.cut ? '専用の場面が出ない' : L.leak || L.where ? `先に結末が見える ${f(L.leak)}秒（${L.where}）` : L.up === null ? '場面の後に説明が出ない' : '';\nlet ng = 0,")
r("; if (/\\*\\*/.test(j)) ng++;","; if (e.id === 'ii_wound') { const x = late(R.late); j += x ? `／**${x}**` : `／場面 ${f(R.late.cut)}秒の間は伏せ、終わって ${f(R.late.up - R.late.out)}秒で出た`; } if (/\\*\\*/.test(j)) ng++;")
open('tests/cards.mjs','w',encoding='utf8',newline='').write(s.replace('\n','\r\n') if crlf else s)
