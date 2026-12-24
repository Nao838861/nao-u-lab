// 眼球の前後。肖像の線に合わせた頭は、まぶたの縁が眼球から離れ（下 2〜5mm・上 6〜14mm）、すき間の影で白目が黒くなっていた。眼球だけを下まぶたの縁の近くまで前へ出す。
// 動かす向きは肖像のカメラの視線なので、肖像から見た虹彩の位置は変わらない。v：視線、r：画の右、目ごとに a0 から 4mm おきの量(mm)
const ME_MAE = { sakon: { v: [.5441, -.1272, .8293], r: [.8361, 0, -.5486], me: [[-30, 0, 1, 2.9, 4.2, 2.9, 2.9], [-81, 0, 1.9, 3.3, 3.8, 1.7, 3]] } };
function meMae(id, g) {
  const T = ME_MAE[id], P = g?.attributes?.position, A = g?.attributes?.a0; if (!T || !P || !A || g._mz) return g; g._mz = 1; const { v, r } = T, ke = globalThis.__ME?.[0] ?? 1;
  for (let i = 0; i < P.count; i++) { const w = A.getW(i), x = P.getX(i), z = P.getZ(i); if (A.getY(i) > .5 || w < .42 || w > .55 || Math.abs(P.getY(i) - 1.545) > .02 || z < .045) continue;
    const [a0, ...t] = T.me[x > 0 ? 0 : 1], q = Math.min(4.999, Math.max(0, ((x * r[0] + z * r[2]) * 1000 - a0) / 4)), k = Math.floor(q), f = q - k, d = ke * (t[k] + (t[k + 1] - t[k]) * f * f * (3 - 2 * f)) * .001;
    P.setXYZ(i, x + v[0] * d, P.getY(i) + v[1] * d, z + v[2] * d); }
  return g; }
