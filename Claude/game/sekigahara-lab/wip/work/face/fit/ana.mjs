// 塗られた鼻の穴が画のどこに来るか：node fit/ana.mjs <id>
import { load, proj } from './core.mjs'; import fs from 'node:fs'; const id = process.argv[2], L = await load('n2'), c = JSON.parse(fs.readFileSync(new URL('fit.json', import.meta.url)))[id].c1, { W } = L.bone(id), S = L.H._kao;
for (const y of [6, 3, 0, -3, -5, -7, -9, -11]) console.log(y, [-10, -8, -6, 0, 6, 8, 10].map((x) => { const f = L.T.onFace(S.R0, x / 1e3, 1.5 + y / 1e3), q = W(...f), p = proj(c, q[0], q[1], q[2]); return p.slice(0, 2).map((v) => v.toFixed(0)).join(); }).join('  '));
