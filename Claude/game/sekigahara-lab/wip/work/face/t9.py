from ed2 import F
k=F()
k.R("(k.es - 1) * 11)","(k.es - 1) * 6)")
k.R("add([[24, 20], [34, 15], [45, 14]], 5, .7 * k.hl, .05 * k.hl);","add([[24, 20], [34, 15], [45, 14]], 5, .22 * k.hl, .04 * k.hl);")
k.R("2.1, .50 * k.bag, .22 * k.bag)","2.4, .28 * k.bag, .22 * k.bag)")
k.R("mul(.80 * st(.74, .95, lid), [1, 1, 1])","mul(.86 * st(.66, .90, lid), [1, 1, 1])")
k.R("/** 肖像と同じ角度で目・鼻・口・輪郭を","/** 肖像の頬の影の深さ：[頬骨の下のくぼみ, ほうれい線の倍率] */\nconst HOL = { fukushima: [1.15, 1.7], ieyasu: [.8, 1.5], sakon: [1.4, 1.5], shimazu: [1.4, 1.3], honda: [.9, 1.2], gamo: [.9, 1.3], ogawa: [.9, 1.3], ii: [.8, 1.1], todo: [.7, 1], konishi: [.7, 1], kikkawa: [.8, 1], wakisaka: [.7, 1.1], kuroda: [.8, 1], ishida: [.45, .6], yoshiharu: [.3, .5], toyohisa: [.4, .6], ukita: [.2, .4], mori: [.2, .4], kobayakawa: [.12, .3] };\n/** 肖像と同じ角度で目・鼻・口・輪郭を")
k.R("o.bp = f.b;","[o.hl, o.nf] = HOL[id] ?? [.5, 1]; o.bp = f.b;")
k.save()
