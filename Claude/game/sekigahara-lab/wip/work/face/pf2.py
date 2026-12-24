p='fit/fit.mjs';s=open(p,encoding='utf-8').read()
def R(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:60]);s=s.replace(a,b)
R("const L = await load('n2')","const L1 = await load('n1'), L = await load('n2')")
R("p0 = L.bone(id).p0, ipd","p0 = L1.bone(id).p0, ipd")
R("o2[k] = x[i + 6]);","o2[k] = x[i + 6] - x0[i]);")
R("F[k] = +x[i + 6].toFixed(","F[k] = +(x[i + 6] - x0[i]).toFixed(")
R(" - (COM[k] ?? 0)) / SH"," ) / SH");R("COM = J('com.json', {})","RW = 1.3")
R("SH[k]) * 1.8)","SH[k]) * RW)")
R("* .35, (q(v[1])[1] - a[2]) * .35); else R.push((c[1] + 11) * 1.5); }","* .2, (q(v[1])[1] - a[2]) * .2); R.push((c[1] + 13) * .7); }")
open(p,'w',encoding='utf-8').write(s)
p='fit/tab.py';s=open(p).read();s=s.replace("-v['x0'][n]","");open(p,'w').write(s)
