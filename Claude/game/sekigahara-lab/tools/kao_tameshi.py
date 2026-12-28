# 武将の顔と髷の試し：python -X utf8 tools/kao_tameshi.py <値の json> <site の写し> [--hada <id>] … 写しの js にだけ当てる
# 本体の site には当てない（写しで見て、良ければ値を本体に入れて、肌の図を焼き直す）。--hada は、その人の肌の図を無地にする（形だけを見る時）
import sys, json, re, os
J = json.load(open(sys.argv[1], encoding='utf-8')); S = sys.argv[2].rstrip('/\\')
if os.path.abspath(S) == os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'site')): sys.exit('本体には当てない。写しのフォルダを渡す')
def ent(s, k): # "k":[…] の始まりと終わり
    i = s.find(f'"{k}":')
    if i < 0: return None
    j = i + len(k) + 3; d = 0
    for q in range(j, len(s)):
        d += s[q] in '[{'; d -= s[q] in ']}'
        if d == 0: return i, q + 1
for f in dict.fromkeys([*J['tables'], *J['lines'], *J['kae']]):
    p = f'{S}/js/{f}'; L = open(p, encoding='utf-8', newline='').read().split('\n'); at = lambda name: next(i for i, l in enumerate(L) if l.startswith(f'export const {name} '))
    for name, T in J['tables'].get(f, {}).items(): # "id":[…] の表
        n = at(name)
        for i, v in T.items():
            s = L[n]; e = ent(s, i); new = f'"{i}":{v["v"]}'
            if e: s = s[:e[0]] + new + s[e[1]:]
            else: a = ent(s, v['ato']); s = s[:a[1]] + ',' + new + s[a[1]:]
            L[n] = s
    for name, T in J['lines'].get(f, {}).items(): # 1 人 1 行の表
        for i, line in T.items(): n = next(k for k in range(at(name), len(L)) if L[k].startswith(f'  {i}: ')); L[n] = line
    s = '\n'.join(L)
    for a, b in J['kae'].get(f, []): # 式の直し
        assert s.count(a) == 1, ('元の式が違う', a[:60]); s = s.replace(a, b)
    open(p, 'w', encoding='utf-8', newline='').write(s); print(f, 'に当てた')
if '--hada' in sys.argv:
    from PIL import Image
    i = sys.argv[sys.argv.index('--hada') + 1]; k = int(re.search(rf'"{i}":\[([^\]]*)\]', open(f'{S}/js/lords.js', encoding='utf-8').read())[1].split(',')[3]) - 1; p = f'{S}/img/hada_map.jpg'; m = Image.open(p).convert('RGB'); x, y = k % 5 * 400, k // 5 * 384; m.paste((128, 128, 128), (x, y, x + 400, y + 384)); m.save(p, quality=95, subsampling=0); print(i, 'の肌の図を無地にした')
