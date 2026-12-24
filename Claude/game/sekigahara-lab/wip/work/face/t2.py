from ed2 import F
import json
C=json.load(open('fit/com.json'))
k=F()
s=k.s if hasattr(k,'s') else None
k.R("/** 肖像の目・鼻・口・輪郭の点に、同じ角度で合うように解いた値。KAO の上に重ねる（tools の fit.mjs が作る） */","/** 肖像と同じ角度で目・鼻・口・輪郭を重ねて分かった、全員に共通の偏り。KAO に足す */\nconst COM = "+json.dumps(C).replace('"','').replace('0.','.')+";\n/** 同じ照合で残った、一人ずつの差。b は眉の折れ線 [左, 右]、一点は [中心からの距離 mm, 高さ mm（1.5 m から）, 太さの半分 mm] */")
k.R("o = { ...BASE, ...k, ...(FIT[id] ?? {}) };","o = { ...BASE, ...k }, f = FIT[id] ?? {}; for (const q in BASE) if (typeof o[q] === 'number') o[q] += (COM[q] ?? 0) + (f[q] ?? 0); o.bp = f.b;")
k.save()
