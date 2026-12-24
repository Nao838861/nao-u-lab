from ed2 import F
k=F()
k.R("[.6, -2.2 - k.nl * .7 - k.ph, -.6 + k.mp * .5]","[.6, -2.2 - k.nl * .7 - k.ph - k.mc * .8, -.6 + k.mp * .5]")
k.R(" - (k.mc * .8 - .8) / 1000 * G(X, .0300, .0165) * G(y, 1.4650, .0170)","")
k.R("ir: [.150, .066, .026]","ir: [.118, .050, .021]")
k.save()
p='fit/fit2.mjs';s=open(p,encoding='utf-8').read()
s=s.replace("pt(m.ti[0], G.ti[0], .4);","pt(m.ti[0], G.ti[0], .06);").replace("nt: 2, nd: 2,","nt: 1, nd: 1,").replace("cen = SK.map((k, i) => reg0.has(k) ? base[i] * .5 : base[i])","cen = SK.map((k, i) => k === 'nd' ? 1.2 - (K.COM?.nd ?? 0) : k === 'nt' ? 0 : reg0.has(k) ? base[i] * .5 : base[i])")
open(p,'w',encoding='utf-8').write(s)
