// 画面の文字の置き方。場面側は「何を出すか」だけを ui に入れ、置き方・大きさ・線はここで決める（別の見せ方へは、この1枚を替える）
export const INK = '#f3efe4', AC = '#ffb35c', DIM = 'rgba(243,239,228,.55)', SA = '"Segoe UI","Yu Gothic UI",sans-serif', MO = 'Consolas,monospace', JP = '"Yu Gothic","Yu Gothic UI",sans-serif';
// 日英併記：文は [日本語, 英語] で渡すと、日本語を主に英語を小さく出す。手法名・単語＋数字は文字列のまま（英語だけ）
export const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t, num = (v) => Math.round(v).toLocaleString('en');
export function makeUI(x, W, H) {
  const font = (z, f, w) => { x.font = `${w} ${z}px ${f}`; };
  const tx = (s, X, Y, z = 28, c = INK, f = SA, w = 600, al = 'left') => { font(z, f, w); x.fillStyle = c; x.textAlign = al; x.shadowColor = 'rgba(0,0,0,.8)'; x.shadowBlur = 6; x.fillText(s, X, Y); x.shadowBlur = 0; return x.measureText(s).width; };
  const wid = (s, z, f = SA, w = 600) => { font(z, f, w); return x.measureText(s).width; };
  const card = (X, Y, w, h, a = .74) => { x.fillStyle = `rgba(14,16,13,${a})`; x.fillRect(X, Y, w, h); x.fillStyle = AC; x.fillRect(X, Y, 4, h); };
  const al = (a, f) => { if (a <= .003) return; const o = x.globalAlpha; x.globalAlpha = o * a; f(); x.globalAlpha = o; };
  const two = (v, X, Y, z, c = INK, k = .66) => { if (!Array.isArray(v)) return tx(v, X, Y, z, c, SA, 600); const w = tx(v[0], X, Y, z, c, JP, 700); return w + 14 + tx(v[1], X + w + 14, Y, Math.max(18, z * k), 'rgba(243,239,228,.78)', SA, 500); };
  const twoW = (v, z, k = .66) => Array.isArray(v) ? wid(v[0], z, JP, 700) + 14 + wid(v[1], Math.max(18, z * k), SA, 500) : wid(v, z);
  const U = { tx, card, al, wid, two, twoW,
    // 指摘と確認：Director's note は日本語が正。who = 'note' | 'check'
    note: (v, X, Y, a = 1, who = 'note') => al(a, () => { const w = Math.max(wid(v[0], 32, JP, 700), wid(v[1], 22, SA, 500)) + 52; card(X, Y, w, 142, .8); tx(who === 'note' ? "Director's note" : 'AI check', X + 26, Y + 36, 22, AC, SA, 700); tx(v[0], X + 26, Y + 80, 32, INK, JP, 700); tx(v[1], X + 26, Y + 116, 22, 'rgba(243,239,228,.78)', SA, 500); }),
    // 題：完成した物に重ねる
    title: (s, a) => al(a, () => { const w = wid(s, 76, SA, 700); x.fillStyle = 'rgba(14,16,13,.66)'; x.fillRect(W - 64 - w - 72, 420, w + 72, 132); x.fillStyle = AC; x.fillRect(W - 64 - w - 72, 420, 6, 132); tx(s, W - 64 - 36, 512, 76, INK, SA, 700, 'right'); }),
    // 見出し（何段目の何か）と、手法名（段の始めは大きく、後は同じ所に小さく）
    head: (i, n, name, method, age) => { const k = ss(2.0, 2.5, age), z = mix(58, 36, k), a = cl(age / .3), w = Math.max(twoW(name, 28) + 126, wid(method, z, SA, 700) + 60); al(a, () => { card(64, 56, w, 62 + z * 1.36, .72); tx(`${i} / ${n}`, 90, 97, 30, AC, MO, 700); two(name, 184, 97, 28); tx(method, 90, 102 + z * 1.16, z, INK, SA, 700); }); },
    // 動く数値：指す物と線で結ぶ
    tag: (p, X, Y, big, small, a = 1, right = 1) => al(a, () => { const w = Math.max(wid(big, 46, MO, 700), small ? wid(small, 28) : 0) + 40, h = small ? 104 : 68, L = right ? X : X - w; if (p) { x.strokeStyle = AC; x.lineWidth = 3; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(right ? L : L + w, Y + h / 2); x.stroke(); x.fillStyle = AC; x.beginPath(); x.arc(p[0], p[1], 7, 0, 7); x.fill(); } card(L, Y, w, h, .76); tx(big, L + 22, Y + 50, 46, AC, MO, 700); if (small) tx(small, L + 22, Y + 88, 28, INK, SA, 600); }),
    // 仕様の行：画がその部分を見せている間だけ明るく。済んだ行は残す。先の行は出さない
    specs: (X, Y, w, rows, t, a = 1) => al(a, () => { const n = rows.filter((r) => t >= r[0]).length; if (!n) return; card(X, Y, w, 28 + n * 42, .74); rows.forEach((r, i) => { if (t < r[0]) return; const on = t < r[1]; al(cl((t - r[0]) / .25), () => { if (on) { x.fillStyle = 'rgba(255,179,92,.20)'; x.fillRect(X + 4, Y + 14 + i * 42, w - 4, 42); } tx(r[2], X + 24, Y + 45 + i * 42, 28, on ? INK : 'rgba(243,239,228,.68)', SA, 600); }); }); }),
    bars: (X, Y, w, h, list, vals, names, k, u) => { const m = Math.max(...vals) * 1.0, bw = w / vals.length; card(X, Y, w, h + 128, .74); tx('triangles per tree', X + 24, Y + 40, 26, DIM, SA, 600); const B = Y + 82 + h; vals.forEach((v0, i) => { if (i > k) { tx(names[i], X + (i + .5) * bw, B + 34, 26, DIM, MO, 500, 'center'); return; } const v = i === k ? v0 * u : v0, hh = h * v / m; x.fillStyle = i === k ? AC : 'rgba(243,239,228,.45)'; x.fillRect(X + i * bw + 16, B - hh, bw - 32, hh); if (i < k || u > .98) tx(num(v0), X + (i + .5) * bw, B - hh - 8, 26, i === k ? AC : INK, MO, 700, 'center'); tx(names[i], X + (i + .5) * bw, B + 34, 26, i === k ? AC : INK, MO, 700, 'center'); }); x.strokeStyle = DIM; x.lineWidth = 1; x.beginPath(); x.moveTo(X + 12, B); x.lineTo(X + w - 12, B); x.stroke(); },
    // 章の終わりの、止めて読む画面
    sheet: (title, rows, a) => al(a, () => { x.fillStyle = 'rgba(10,12,10,.86)'; x.fillRect(0, 0, W, H); two(title, 110, 130, 50); x.fillStyle = AC; x.fillRect(110, 156, 1700, 3); rows.forEach(([a, b, c], i) => { const Y = 218 + i * 68; two(a, 110, Y, 30, AC, .62); two(b, 560, Y, 29); tx(c ?? '', 1810, Y, 26, DIM, MO, 500, 'right'); }); }) };
  return U;
}
