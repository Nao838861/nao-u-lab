# p229：寄り専用の兵・馬・武将の部品（HERO）に、画面での大きさに応じた段を足す。遠い段は、画素より小さい升目の中の頂点を一つにまとめた番号表を使う
# （頂点・骨・色はそのまま。升目は一画素半ぶん）。p220〜p225 の後に当てる。T.heroLod=false で切れる
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
import io
io.open('site/js/coarse.js','w',encoding='utf-8',newline='').write('''// 画素より細かい三角形を省く。頂点はそのまま使い、近くて性質も同じ頂点どうしを一つの番号にまとめ、つぶれた三角形を除いた番号表を返す
export function coarse(g, cell) {
  const A = g.attributes, P = A.position, N = A.normal, B = A.bn, K = A.a0, C = A.color, Q = A.uv, ix = g.index.array, n = P.count, rep = new Int32Array(n), tab = new Map(), q = (v, s) => Math.round(v * s);
  for (let i = 0; i < n; i++) {
    const nx = N.getX(i), ny = N.getY(i), nz = N.getZ(i), kind = K ? K.getZ(i) : 0, flag = K ? K.getX(i) * 64 + q(K.getY(i), 8) * 8 + q(K.getW(i), 20) : 0;
    // 面の向きは 45 度きざみで分け、薄い板の裏表や角が混ざらないようにする
    const k = q(P.getX(i), 1 / cell) + ',' + q(P.getY(i), 1 / cell) + ',' + q(P.getZ(i), 1 / cell) + ',' + q(nx, 1) + ',' + q(ny, 1) + ',' + q(nz, 1) + ',' + B.getX(i) + ',' + B.getY(i) + ',' + q(B.getZ(i), 4) + ',' + kind + ',' + flag + ',' + (C ? q(C.getX(i), 7) + ',' + q(C.getY(i), 7) + ',' + q(C.getZ(i), 7) : '') + ',' + (Q && (kind === 3 || kind === 32) ? q(Q.getX(i), 24) + ',' + q(Q.getY(i), 24) : '');
    const r = tab.get(k); if (r === undefined) { tab.set(k, i); rep[i] = i; } else rep[i] = r;
  }
  const o = new ix.constructor(ix.length); let m = 0; const seen = new Set();
  for (let i = 0; i < ix.length; i += 3) { const a = rep[ix[i]], b = rep[ix[i + 1]], c = rep[ix[i + 2]]; if (a === b || b === c || a === c) continue; const s = Math.min(a, b, c), t = Math.max(a, b, c), key = s * 4294967 + t * 1021 + (a + b + c - s - t); if (seen.has(key)) continue; seen.add(key); o[m++] = a; o[m++] = b; o[m++] = c; }
  return o.slice(0, m);
}
''')
t=J('troops')
t.R("import { CULL } from './cull.js';","import { CULL } from './cull.js';\nimport { coarse } from './coarse.js';")
# 段：[ここより遠い(人の大きさをそろえた m。4K の縦 2160 で), 升目(m)]。画面の縦が小さければ近くから使う
t.R("  let KIT = null, tick = 0;","""  // 寄りの形の遠い段。[この距離から, 升目]。升目は、その距離での 4K の一画素（1m 先で .32mm）の一倍半
  const FAR = [[6, .0028], [10, .0048], [16, .0077]]; T.heroLod = true;
  const farOf = (h) => { const g = h.m.geometry; h.far = FAR.map(([d, cell]) => { const q = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) if (!g.attributes[k].isInstancedBufferAttribute) q.setAttribute(k, g.attributes[k]); q.setIndex(new THREE.BufferAttribute(coarse(g, cell), 1)); const m = new THREE.Mesh(q, h.m.material); m.frustumCulled = false; m.visible = false; m.userData.shMax = -1; m.renderOrder = h.m.renderOrder; scene.add(m); return { m, a: new THREE.InstancedBufferAttribute(new Float32Array(h.a.count), 1).setUsage(THREE.DynamicDrawUsage), n: 0, d }; }); return h; };
  // 距離 d の者を、どの段に入れるか
  const putFar = (h, d, v) => { if (T.heroLod !== false && h.far) for (let i = h.far.length - 1; i >= 0; i--) if (d > h.far[i].d * T.farK) { const f = h.far[i]; f.a.array[f.n++] = v; return; } h.a.array[h.n++] = v; }, heroAll = () => { const L = []; for (const h of [...HM, ...NEAR.values()]) if (h) { L.push(h); if (h.far) L.push(...h.far); } return L; }; T.farK = 1; T.heroUse = () => heroAll().map((h) => [h.n, h.m.geometry.index.count / 3]);
  let KIT = null, tick = 0;""")
t.R("m.visible = false; await note?.(t); } makeFur();","m.visible = false; farOf(HM[t]); await note?.(t); } makeFur();")
t.R("NEAR.set(id, k = { m, a:","NEAR.set(id, k = { m, a:",1)
i=t.t.index("NEAR.set(id, k = { m, a:"); j=t.t.index("n: 0 });",i)+len("n: 0 });"); t.t=t.t[:j]+" farOf(k);"+t.t[j:]
t.R("scene.remove(q.m); q.m.geometry.dispose();","for (const f of [q, ...q.far ?? []]) { scene.remove(f.m); f.m.geometry.dispose(); }")
t.R("for (const h of [...HM, ...NEAR.values()]) if (h) h.n = 0; const e0 = cam.position,","for (const h of heroAll()) h.n = 0; T.farK = 1 / (2160 / 2 / .344 * (T.pxH ?? 1)) ; { const px = 2 * Math.tan((cam.fov ?? 38) * Math.PI / 360) / (U.uRes.value.y || 2160); T.farK = .000318 / px; } const e0 = cam.position,")
t.t=t.t.replace("T.farK = 1 / (2160 / 2 / .344 * (T.pxH ?? 1)) ; { const px","{ const px")
t.R("h.a.array[h.n++] = id + (w < 16 ? w / 32 : 0);","putFar(h, d, id + (w < 16 ? w / 32 : 0));")
t.R("h7.a.array[h7.n++] = v; if (k) k.a.array[k.n++] = v;","putFar(h7, d, v); if (k) putFar(k, d, v);")
t.R("for (const h of [...HM, ...NEAR.values()]) if (h) { h.m.visible","for (const h of heroAll()) { h.m.visible")
if "const PAL = T.pal" in t.t: t.R("for (const h of [...HM, ...NEAR.values(), ...FUR]) if (h?.n) L.push","for (const h of [...heroAll(), ...FUR]) if (h?.n) L.push") # p242 の後に当てた時は、遠い段も姿勢の表に入れる
t.save()
