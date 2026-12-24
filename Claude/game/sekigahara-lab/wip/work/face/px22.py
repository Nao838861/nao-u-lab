import json
def ed(p,L):
    s=open(p,encoding='utf-8').read()
    for a,b in L:
        assert s.count(a)==1,(s.count(a),a[:70]);s=s.replace(a,b)
    open(p,'w',encoding='utf-8',newline='\n').write(s)
ed('fit/himo.mjs',[("const out = { r: +R.toFixed(4), p: [thin(M), thin(mir(M)), thin(front),","""// 顎の下：折れ線を細かく取り直し、顎の中や面のすぐ下に入った点を下へ出す（下向きの光線が顎の下面に当たる＝中にいる）
const under = (A) => { const S = []; for (let i = 0; i < A.length - 1; i++) for (let q = 0; q < 3; q++) S.push(A[i].map((v, e) => v + (A[i + 1][e] - v) * q / 3)); S.push(A.at(-1)); let moved = 0; const dy = S.map((p) => { if (Math.abs(p[0]) > .036) return 0; let y = 0; const h = hit(p, [0, -1, 0]); if (h && h.t < .03) y = h.t + R; for (let q = 0; q < 30 && dist([p[0], p[1] - y, p[2]]) < R; q++) y += .0007; if (y > 0) moved++; return y; });
  const sm = dy.map((v, i) => { let s = 0, w = 0; for (let e = -4; e <= 4; e++) if (dy[i + e] !== undefined) { const g = Math.exp(-e * e / 8); s += Math.max(...[-1, 0, 1].map((q) => dy[i + e + q] ?? 0)) * g; w += g; } return Math.max(v, s / w); }); console.log('顎の下で出した点', moved, '/', S.length, '最大', (Math.max(...sm) * 1000).toFixed(1), 'mm'); return S.map((p, i) => [p[0], p[1] - sm[i], p[2]]); };
const out = { r: +R.toFixed(4), p: [thin(M), thin(mir(M)), thin(under(front)),""")])
ed('sk.sh',[("node fit/himo.mjs $i | head -1","node fit/himo.mjs $i | head -2 | cut -c1-200")])
ed('n2/site/js/kao.js',[("* li * [1.20, .98, .78][e]","* li * [1.28, .97, .76][e]"),("cover((k.fd ? .80 : min(","cover((k.fd ? .50 : min(")])
K=json.load(open('fit/ke.json'));k=K['sakon'];br=[g for g in k if g['s']=='br'];mi=[g for g in k if g['s']=='mi'];mu=[g for g in k if g['s']=='mu'][0]
br[0]['f']=[[[114,153],[116,146],[121,138]],[[120,152.5],[125,145],[134,134]],[[129,151.5],[139,143],[150,130]],[[140,150],[151,141],[166,126]],[[152,147],[166,138.5],[183,126]],[[163,143.5],[179,135],[199,126]],[[174,139.5],[191,133],[211,127]]]
br[0].update(n=1900,d=[.8,1,1,1,.85,.5,.15],gd=[.08,.15,.2,.35,.6,.9,1.1],b=1.35,lo=.6,h=.8,ra=.05,te=.45)
tail={**br[0],'n':1000,'f':[[[160,124.5],[178,118.5],[199,116],[223,121]],[[165,129],[184,122.5],[205,120.5],[228,126]],[[171,134],[190,127.5],[210,125.5],[231,131.5]],[[179,138.5],[197,132.5],[213,131.5],[230,137]]],'l':[.16,.38],'d':[.55,1,.85,.35],'g':[.25,1.0],'gd':[1,1,1,1.1],'b':1.9,'ra':.10,'rt':.2,'te':.55,'c':5,'h':.6,'z':.5,'w':.00022}
br[1].update(b=1.2,lo=.6,ra=.05)
mu.update(b=.85,gd=[1.7,1.7,1.5,1.2,1,.6,.55,.8,1,1.1,1.2,1.2])
mi[0].update(b=2.6,lo=.6);mi[1].update(b=2.4,lo=.55)
i=k.index(br[0]);k.insert(i+1,tail);json.dump(K,open('fit/ke.json','w'))
