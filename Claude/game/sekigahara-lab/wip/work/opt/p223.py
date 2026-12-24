# p223：描く番号の表（兵・木・倒れた兵・草の塊）を、前のコマから変わった所だけ書き、変わった範囲だけ送る。兵の足もとの高さは一コマに一度だけ求める
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
t=J('troops')
FN='''const sendPart = (a, lo, hi, w = 1) => { const u = a.updateRanges[0]; if (u) { lo = Math.min(lo, u.start / w); hi = Math.max(hi, (u.start + u.count) / w); } a.clearUpdateRanges(); a.addUpdateRange(lo * w, (hi - lo) * w); a.needsUpdate = true; }; // まだ送っていない分があれば合わせて送る'''
t.R("const POSE_GLSL = `",FN+"\nconst POSE_GLSL = `")
# 兵の番号
t.R("array.length" if False else "b.a = new THREE.InstancedBufferAttribute(a, 1).setUsage(THREE.DynamicDrawUsage); } const a = b.a.array; for (let i = 0; i < n; i++) a[b.n + i] = s + i; b.n += n; };",
    "b.a = new THREE.InstancedBufferAttribute(a, 1).setUsage(THREE.DynamicDrawUsage); } const a = b.a.array, o = b.n; let lo = b.lo, hi = b.hi; for (let i = 0; i < n; i++) if (a[o + i] !== s + i) { a[o + i] = Math.fround(s + i); if (o + i < lo) lo = o + i; if (o + i >= hi) hi = o + i + 1; } b.lo = lo; b.hi = hi; b.n += n; };")
t.R("n: 0 }; b.n = 0; } if (sh === 3","n: 0 }; b.n = 0; b.lo = 1e9; b.hi = 0; } if (sh === 3")
t.R("g.instanceCount = b.n; b.a.clearUpdateRanges(); b.a.addUpdateRange(0, b.n); b.a.needsUpdate = true; }","g.instanceCount = b.n; if (b.hi > b.lo) sendPart(b.a, b.lo, b.hi); }")
# 倒れた兵：番号の並びを覚え、変わった者だけ行列と色を写す
t.R("const b = m.userData.buf[view] ??= { m: null, c: null, n: 0 }; b.n = 0; }","const b = m.userData.buf[view] ??= { m: null, c: null, n: 0, q: [] }; b.n = 0; b.lo = 1e9; b.hi = 0; }")
t.R("b.m.array.set(q.m, i * 16); b.c.array.set(q.c, i * 3); } }","if (b.q[i] !== q) { b.q[i] = q; b.m.array.set(q.m, i * 16); b.c.array.set(q.c, i * 3); if (i < b.lo) b.lo = i; if (i >= b.hi) b.hi = i + 1; } } }")
t.R("for (const [t, w] of [[b.m, 16], [b.c, 3]]) { t.clearUpdateRanges(); t.addUpdateRange(0, b.n * w); t.needsUpdate = true; } } }","if (b.hi > b.lo) { sendPart(b.m, b.lo, b.hi, 16); sendPart(b.c, b.lo, b.hi, 3); } } }")
# 足もとの高さ
t.R("const h = heightAt(a.x, a.z); sp.center.set(a.x, h + 2.4, a.z);","let h = a.hy; if (a.hx !== a.x || a.hz !== a.z) { a.hx = a.x; a.hz = a.z; h = a.hy = heightAt(a.x, a.z); } sp.center.set(a.x, h + 2.4, a.z);")
t.save()
w=J('world')
w.R("export function rand(seed)",FN+"\nexport function rand(seed)")
w.R("n: 0 }; b.n = 0; }\n    const put =" if "n: 0 }; b.n = 0; }\n    const put =" in w.t else "n: 0 }; b.n = 0; }\r\n    const put =", "n: 0 }; b.n = 0; b.lo = 1e9; b.hi = 0; }\n    const set = (b, v) => { const i = b.n++, a = b.a.array; if (a[i] !== v) { a[i] = v; if (i < b.lo) b.lo = i; if (i >= b.hi) b.hi = i + 1; } };\n    const put =")
w.R("const b = put(T[k + 1], c.n), a = b.a.array; for (let i = 0; i < c.n; i++) a[b.n + i] = c.s + i; b.n += c.n; }","const b = put(T[k + 1], c.n), a = b.a.array, o = b.n; if (a[o] !== c.s || a[o + c.n - 1] !== c.s + c.n - 1 || b.hi > o || b.run?.get(o) !== c) { for (let i = 0; i < c.n; i++) set(b, c.s + i); (b.run ??= new Map()).set(o, c); } else b.n += c.n; }")
w.R("if (q < d1) b0.a.array[b0.n++] = i; if (q >= d0) b1.a.array[b1.n++] = i;","if (q < d1) set(b0, i); if (q >= d0) set(b1, i);")
w.R("t.m.geometry._maxInstanceCount = undefined; b.a.clearUpdateRanges(); b.a.addUpdateRange(0, b.n); b.a.needsUpdate = true; } };","t.m.geometry._maxInstanceCount = undefined; if (b.hi > b.lo) sendPart(b.a, b.lo, b.hi); } };")
w.save()
