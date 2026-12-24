# 確認用（組み込まない）：動きの表の行数と番号をずらす。p242 が行番号を決め打ちしていないかを見る
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
m=J('motion'); m.R("for (const e of list) if (!e[1].horse && !e[1].phase)","list.unshift(['zzA', { len: 2.3, f: C.yGuard.at }], ['zzB', { len: 1.7, f: C.kGuard.at, kata: 1 }]); for (const e of list) if (e[1].phase) e[1].n = 61; for (const e of list) if (!e[1].horse && !e[1].phase)"); m.save()
