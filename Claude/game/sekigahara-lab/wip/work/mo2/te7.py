# 解いた握りの角度を data 側に持たせる。長さが合わない時（動きを変えた後）はその場で解く
import sys
p=sys.argv[1]; s=open(p,encoding='utf-8').read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a[:90]); s=s.replace(a,b)
r("import { GRIPFIX } from './gripfix.js';","import { GRIPFIX } from './gripfix.js';\nimport { NIGIRI } from './nigiri.js';")
r("const NGR = 72, gripPath = (F, u, wq, palm, f, dt, loop, kata, s) => {","const NGR = 72; let ngKey = '', ngOut = null; const gripPath = (F, u, wq, palm, f, dt, loop, kata, s) => {")
r("  const st = 2 * PI / NGR, cost = [];","  const st = 2 * PI / NGR, key = ngKey + (s > 0 ? 'L' : 'R'), kept = ngOut ? null : NIGIRI[key], ang = [], cost = []; if (kept?.length === n) kept.reduce((q, v) => (ang.push((q + v) / 500), q + v), 0); else {")
r("const sg = .05, r = Math.ceil(sg * 3 / dt), out = []; for","const sg = .05, r = Math.ceil(sg * 3 / dt); for")
r("const P = pose(loop ? i % m : i, v / w * st), y = P.y,","ang.push(v / w * st); } }\n  if (ngOut) { let q = 0; ngOut[key] = ang.map((v) => { const k = Math.round(v * 500), d = k - q; q = k; return d; }); }\n  const out = []; for (let i = 0; i < n; i++) { const P = pose(loop ? i % m : i, ang[i]), y = P.y,")
r("warm = null; if (!c.phase","warm = null; ngKey = k + '/0'; if (!c.phase")
r("if (!c.horse) { easeHands(F, me,","if (!c.horse) { ngKey = k + '/1'; easeHands(F, me,")
r("export const _lab = {","export const _lab = { nigiri: (o) => { ngOut = o; },")
open(p,'w',encoding='utf-8',newline='\n').write(s)
s=open(p,encoding='utf-8').read()
r("kept = ngOut ? null : NIGIRI[key]","kept = ngOut || ngRaw ? null : NIGIRI[key]")
r("let ngKey = '', ngOut = null;","let ngKey = '', ngOut = null, ngRaw = false;")
r("export function bake(raw) { const ease","export function bake(raw) { ngRaw = !!raw; const ease")
open(p,'w',encoding='utf-8',newline='\n').write(s)
