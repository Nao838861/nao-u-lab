def ed(f,rs):
    s=open(f,encoding='utf8',newline='').read(); cr=s.count('\r\n')*2>s.count('\n'); s=s.replace('\r\n','\n')
    for a,b in rs: assert s.count(a)==1,(f,s.count(a),a[:80]); s=s.replace(a,b)
    open(f,'w',encoding='utf8',newline='').write(s.replace('\n','\r\n') if cr else s)
ed('w_end/site/js/main.js',[("  stepFps(dt);\n  endingStep(elapsed); ","  endingStep(elapsed);\n  stepFps(dt);\n  "),
("// CG技術解説の入口。今は「描画の見どころ」を一巡りする。解説の画面ができたら、この関数の中身だけを差し替える（見終えたら back() を呼べば、一枚絵へ戻る）\nfunction openCgGuide(back) { startTour(0, back); }","// CG技術解説の入口。解説の側が window.__kaisetsu(back) を用意する（見終えたら back() を呼べば、一枚絵へ戻る）。まだ無い間は「描画の見どころ」を一巡りする\nfunction openCgGuide(back) { if (window.__kaisetsu) window.__kaisetsu?.(back); else startTour(0, back); }")])
ed('w_end/CLAUDE.md',[("main.js の `openCgGuide(back)` の一か所。今は「描画の見どころ」を一巡りする。解説の画面ができたら中身を差し替え、見終えたら `back()` を呼べば一枚絵へ戻る。","main.js の `openCgGuide(back)` の一か所で、`window.__kaisetsu(back)` を呼ぶ。見終えたら `back()` を呼べば一枚絵へ戻る。用意されていない間は「描画の見どころ」を一巡りする。")])
