from ed2 import F
k=F()
k.R("br: { y: 0, up: 3,","// 顎まわりの細部（FIT が使う）：顎の角の横・縦、その外の横・縦、えらと顎の間の横・縦\n  cw: 0, cy: 0, kx: 0, ky: 0, jx: 0, jy: 0,\n  br: { y: 0, up: 3,")
k.R("[-3.6 + k.kw, -3.4 - k.kl * .9, 3.6 + k.kp * .8]","[-3.6 + k.kw + k.cw, -3.4 - k.kl * .9 + k.cy, 3.6 + k.kp * .8]").R("[-4.8 + k.kw * .7 + k.jaw * .4, -2.2 - k.kl * .6, 1.6]","[-4.8 + k.kw * .7 + k.jaw * .4 + k.kx, -2.2 - k.kl * .6 + k.ky, 1.6]").R("[-6.0 + k.jaw * .8 + k.kw * .2, -.8 - k.jh * .4 - k.kl * .2, 0]","[-6.0 + k.jaw * .8 + k.kw * .2 + k.jx, -.8 - k.jh * .4 - k.kl * .2 + k.jy, 0]")
k.R("const face = (id) => { const k = KAO[id] ?? KAO.common, o = { ...BASE, ...k };","/** 肖像の目・鼻・口・輪郭の点に、同じ角度で合うように解いた値。KAO の上に重ねる（tools の fit.mjs が作る） */\nexport const FIT = {\n};\nexport const face = (id) => { const k = KAO[id] ?? KAO.common, o = { ...BASE, ...k, ...(FIT[id] ?? {}) };")
k.save()
