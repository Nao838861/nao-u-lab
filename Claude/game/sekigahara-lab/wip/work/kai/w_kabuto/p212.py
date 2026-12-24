# 左近の兜を肖像の線へ合わせた形に替える。使い方: python p212.py <site/js のあるフォルダ>  もう一度当てても増えない
import sys,json,os,io
js=os.path.join(sys.argv[1],'js');here=os.path.dirname(os.path.abspath(__file__));rd=lambda p:io.open(p,encoding='utf-8',newline='').read()
Y=os.path.join(js,'yoroi.js');s=rd(Y);k=s.find('\n// ───────────────── 肖像の線へ合わせた兜')
if k>=0:s=s[:k]
s=s.rstrip('\n')+'\n'+rd(os.path.join(here,'fit_kabuto.js')).replace('\r\n','\n')
def ry(a,b):
    global s
    if b in s:return
    assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b)
s=s+'\n'+rd(os.path.join(here,'eri.js')).replace('\r\n','\n')
ry("W1 = '#ffffff', AU = '#c89a3e', rnd","W1 = '#ffffff', rnd")
ry("let seed = 1;","let CC = [1, 1, 1], seed = 1, KG = KIN, AU = '#c89a3e'; // 縁の金具の光り方と色。人ごとに yoroi() で決める")
ry("rowsY = Array.from({ length: 6 }, (_, i) => 1.330 - i * .070)","rn = w.kyo ? 14 : 6, rowsY = Array.from({ length: rn }, (_, i) => 1.330 - i * (w.kyo ? .030 : .070))")
ry("S = arc(RX(y), RZ(y), 0, .004, -PI, PI, y, .083, .003)","S = arc(RX(y), RZ(y), 0, .004, -PI, PI, y, w.kyo ? .040 : .083, .003)")
ry("(kind === 'mune' && i < 2); if (laced) { R1(S, L, spine, { last: i === 5 })","(kind === 'mune' && i < (w.kyo ? rn : 2)); if (laced) { R1(S, L, spine, { last: i === rn - 1 })")
# cordSet：紐ごとに断面の分割 K を選べるように（既定 4。ほかの武将は変わらない）
ry("  const K = 4; let nv = 0, ni = 0; for (const c of C) { nv","  let nv = 0, ni = 0; for (const c of C) { const K = c.K ?? 4; nv")
ry("for (const c of C) { const v0 = v;","for (const c of C) { const v0 = v, K = c.K ?? 4;")
ry("arm = 1, ct = 35 } = {}) {","""arm = 1, ct = 35, ita = 0 } = {}) {
    if (ita) { // 板札：一枚の板。段の上に結び、その下に二筋の紐
      const nx = min(260, max(12, round(L / .009))); T.add(ps, T.sheet(nx, PF.length - 1, (u, v) => { const [q, e] = PF[round(v * (PF.length - 1))]; return S(u, q, e); }, (u, v) => [u * L / PIT, PF[round(v * (PF.length - 1))][0]]), '#000', b, { gl: .66, col: itaCol((i) => { const r = floor(i / (nx + 1)); return r >= 3 && r <= 5 ? 1 : 0; }) }); if (!lace || dens < .02) return;
      const C = [], m = max(1, round(L / .036)), id0 = (seed += 400), q = (x) => mix(vis, 1, x); for (let j = 0; j < m; j++) for (const s of [-1, 1]) { const u = (j + .5) / m + s * .0050 / L, id = id0 + j * 4 + s; C.push({ u, du: 0, q0: q(-.12), q1: q(.12), w: .0094, th: .0036, up: .0012, K: 3, n: 3, len: 1.5, id }); C.push({ u, du: 0, q0: q(.17), q1: q(.72), w: .0080, th: .0030, up: .0008, K: 3, n: 3, len: 3, id: id + 2 }); } cordAdd(T, ps, cordSet(C, S, L), b, ct); return; }""")
ry("R1 = (S, L, b, o) => row(T, ps, dens, S, L, b, o)","R1 = (S, L, b, o) => row(T, ps, dens, S, L, b, { ita: w.kyo, ...o })")
ry("  // 太い紐（結び・緒）","  AU = w.kyo ? '#5d4a31' : '#c89a3e'; KG = w.kyo ? .66 : KIN; CC = w.kyo ? [.85, .85, 1.55] : [1, 1, 1]; if (w.kyo) kata(ps, w, T, (y) => .172 + .020 * st(.93, 1.26, y), (y) => .130 + .020 * st(.92, 1.2, y));\n  // 太い紐（結び・緒）")
ry("for (const f of [1, -1]) { const E =","for (const f of w.kyo ? [-1] : [1, -1]) { const E =")
ry("?? '#6a5a3c'; for (const s of [1, -1]) {\n","?? '#6a5a3c'; if (!w.kyo) for (const s of [1, -1]) {\n")
ry("i < k; i++) R1(arc(r0, r0 - .004, s * (.158 + i * .0045), 0, out - wd, out + wd, y0 - i * .046, .058, .007),","i < k; i++) R1(tare(arc(r0, r0 - .004, s * (.158 + i * .0045), 0, out - wd, out + wd, y0 - i * .046, .058, .007), w.kyo ? .034 : 0),")
ry("    const CR = (u, v, o = 0) => { const a = out +","    if (w.kyo) { sodeK(ps, T, s, x, out, C, b, r0, y0); continue; }\n    const CR = (u, v, o = 0) => { const a = out +")
# 威糸の色（人ごとの表の色に掛ける）
ry("col: (x, y, z, i) => [ao[i], ao[i], ao[i]] }); };","col: (x, y, z, i) => [ao[i] * CC[0], ao[i] * CC[1], ao[i] * CC[2]] }); };")
i=s.index('export function yoroi(');j=s.index('/** 兜の錣');s=s[:i]+s[i:j].replace('gl: KIN','gl: KG').replace('gl = KIN','gl = KG')+s[j:]
io.open(Y,'w',encoding='utf-8',newline='').write(s)
L=os.path.join(js,'lords.js');s=rd(L)
def rep(a,b):
    global s
    if b in s:return
    assert s.count(a)==1,(a,s.count(a));s=s.replace(a,b)
rep("import { yoroi, shikoro,","import { yoroi, shikoro, fitKabuto, eri,")
rep("const h = w.h; if (!h) return; const k = h.k,","const h = w.h; if (!h) return; if (h.fit) { fitKabuto(ps, w, hi, TOOL, HYOU[h.fit], B.HEA); return; } const k = h.k,")
rep("  band(.0650, 1.4260,","  if (w.kyo && hi) eri(ps, w, TOOL, B.CHE); else { band(.0650, 1.4260,")
rep("  if (w.nodowa) for (let i = 0; i < 3;","  }\n  if (w.nodowa) for (let i = 0; i < 3;")
rep("h: { k: 'suji', n: 56,","kyo: 1, h: { fit: 'sakon', k: 'suji', n: 56,")
t=json.dumps(json.load(open(os.path.join(here,'hyou.json'))),separators=(',',':'));m='/** 肖像の線から解いた兜の寸法（mm・度）。解き方は tools/kabuto */\nconst HYOU = { sakon: ';i=s.find(m)
if i>=0:j=s.index('\n',i+len(m));s=s[:i]+m+t+' };'+s[j:]
else:rep('function kabuto(ps, w, hi)',m+t+' };\nfunction kabuto(ps, w, hi)')
io.open(L,'w',encoding='utf-8',newline='').write(s);print('p212 済')
