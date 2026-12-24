# 木の章（ki3.js）に要る改造を、本編の写しへ当てる。写しの根で： python p_ki.py <kai のフォルダ>
#  1) trees.js・world.js：葉の絵の差し替え・主役用の材質・LOD の距離（w_ki/build.py の後半と同じ）
#  2) ki/ を写し、片付け dispose・置き場所 mount を足し、文字の部品は共通の kaisetsu/ui.js を使わせる
import io, os, re, shutil, sys
K = sys.argv[1]
def rd(p): return io.open(p, encoding='utf-8', newline='').read().replace('\r\n', '\n')
def one(s, a, b): assert s.count(a) == 1, (s.count(a), a[:80]); return s.replace(a, b)
src = rd(K + '/w_ki/build.py'); tail = src[src.index("p='site/js/trees.js'"):]
tail = re.sub(r"s=rd\('/d/AI[^\n]*?\n", "s=rd(p)\n", tail, count=1); tail = re.sub(r"s=rd\('D:/AI[^\n]*?world\.js'\)", "s=rd(p)", tail, count=1); assert 'D:/AI' not in tail
if 'mkTree' not in rd('site/js/trees.js'): exec(tail)
os.makedirs('site/js/ki', exist_ok=True)
for f in ['ki3.js', 'v0.js', 'v1.js', 'v2.js', 'v3.js', 'v5.js', 'v7.js', 'v8.js', 'v10.js']: shutil.copy(K + '/w_ki/site/js/ki/' + f, 'site/js/ki/' + f)
s = rd('site/js/ki/ki3.js')
s = one(s, "from './ui.js'", "from '../kaisetsu/ui.js'")
s = one(s, "export async function init() {", "export async function init(o = {}) {")
s = one(s, "document.head.append(css);\n", "document.head.append(css); const undo = [() => css.remove(), () => document.body.classList.remove('bare'), ((v) => () => { g.controls.enableDamping = v; })(g.controls.enableDamping), ((a) => () => { D.set(a); w.treeU.tTree.value.needsUpdate = true; })(D.slice())], leaf2 = w.treeU.tLeaf2.value;\n")
s = one(s, "const cv = document.createElement('canvas'); cv.width = W;", "const cv = o.canvas ?? document.createElement('canvas'); cv.width = W;")
s = re.sub(r"cv\.style\.cssText = '[^']*'; document\.body\.append\(cv\);", lambda m: "if (!o.canvas) { " + m.group(0) + " }", s, count=1); assert 'if (!o.canvas)' in s
s = one(s, "const ui = makeUI(x, W, H)", "const ui = o.ui ?? makeUI(x, W, H)")
s = one(s, "  S.fr = (t) => { S.set(t); window.__loop(); }; return S;", """  S.fr = (t) => { S.set(t); window.__loop(); };
  S.dispose = () => { setForest(false); w.treeU.tLeaf.value = leaf0; w.treeU.tLeaf2.value = leaf2; w.treeU.uLM.value = w.treeU.uOldC.value = 0; w.lodX = undefined; delete g.eng.dofK; g.eng.dofK = 0; for (const k in hero) { scene.remove(hero[k].m); hero[k].m.geometry.dispose(); hero[k].m.material.dispose(); } for (const f of forest) f.G.g.dispose(); for (const v in LT) LT[v].t.dispose(); live.t.dispose(); if (!o.canvas) cv.remove(); undo.forEach((f) => f()); };
  return S;""")
# 字幕の表は w_ki/sub.py から
T = eval(re.search(r"^T=(\[.*?^\])", rd(K + '/w_ki/sub.py'), re.S | re.M).group(1)); import json
io.open('site/js/ki/subs.js', 'w', encoding='utf-8', newline='\n').write('// w_ki/sub.py から作る（p_ki.py）。直す時は sub.py を\nexport default [\n' + ''.join('  { t0: %s, t1: %s, ja: %s, en: %s },\n' % (a, b, json.dumps(j, ensure_ascii=False), json.dumps(e, ensure_ascii=False)) for a, b, j, e in T) + '];\n')
io.open('site/js/ki/ki3.js', 'w', encoding='utf-8', newline='\n').write(s); print('木の章：済')
