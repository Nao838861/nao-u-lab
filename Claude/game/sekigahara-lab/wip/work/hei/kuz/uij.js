// 動画③の画面の文字。kai/shared/ui_nichiei.js と同じ決まり（日本語が主、英訳を小さく。式・値・手法名は英数字のまま）に、表・式・テクスチャの部品を足した物
// 英語の文は JA の表で [日本語, 英語] に替わる。表に無い物はそのまま出る
import { JA } from './ja.js';
export const INK = '#f3efe4', AC = '#ffb35c', DIM = 'rgba(243,239,228,.55)', SUB = 'rgba(243,239,228,.78)', SA = '"Segoe UI","Yu Gothic UI",sans-serif', MO = 'Consolas,monospace', JP = '"Yu Gothic","Yu Gothic UI",sans-serif';
export const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { x = cl((x - a) / (b - a)); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t, num = (v) => Math.round(v).toLocaleString('en');
export const T2 = (s) => typeof s === 'string' && s in JA ? [JA[s], s] : s;
const isJ = (s) => /[぀-ヿ一-鿿]/.test(s);
export function makeUI(x, W, H) {
  const font = (z, f, w) => { x.font = `${w} ${z}px ${f}`; };
  const raw = (s, X, Y, z, c, f, w, al) => { font(z, f, w); x.fillStyle = c; x.textAlign = al; x.shadowColor = 'rgba(0,0,0,.8)'; x.shadowBlur = 6; x.fillText(s, X, Y); x.shadowBlur = 0; return x.measureText(s).width; };
  const pickF = (s, f, w) => isJ(s) && f !== MO ? [JP, 700] : [f, w];
  const tx = (s, X, Y, z = 28, c = INK, f = SA, w = 600, al = 'left') => { const q = T2(s), v = Array.isArray(q) ? q[0] : q, [g, h] = pickF(String(v), f, w); return raw(v, X, Y, isJ(String(v)) ? z * .94 : z, c, g, h, al); };
  const wid = (s, z, f = SA, w = 600) => { const q = T2(s), v = String(Array.isArray(q) ? q[0] : q), [g, h] = pickF(v, f, w); font(isJ(v) ? z * .94 : z, g, h); return x.measureText(v).width; };
  const card = (X, Y, w, h, a = .74, c = AC) => { U.onCard?.(X, Y, w, h); x.fillStyle = `rgba(14,16,13,${a})`; x.fillRect(X, Y, w, h); x.fillStyle = c; x.fillRect(X, Y, 4, h); };
  const al = (a, f) => { if (a <= .003) return; const o = x.globalAlpha; x.globalAlpha = o * a; f(); x.globalAlpha = o; };
  const ez = (z, k) => Math.max(20, z * k);
  const two = (v, X, Y, z, c = INK, k = .66) => { v = T2(v); if (!Array.isArray(v)) return tx(v, X, Y, z, c, SA, 600); const w = raw(v[0], X, Y, z, c, JP, 700, 'left'); return w + 14 + raw(v[1], X + w + 14, Y, ez(z, k), SUB, SA, 500, 'left'); };
  const twoW = (v, z, k = .66) => { v = T2(v); if (!Array.isArray(v)) return wid(v, z); font(z, JP, 700); const a = x.measureText(v[0]).width; font(ez(z, k), SA, 500); return a + 14 + x.measureText(v[1]).width; };
  const enW = (s, z) => { font(z, SA, 500); return x.measureText(s).width; };
  const U = { tx, card, al, wid, two, twoW,
    note: (v, X, Y, a = 1, who = 'note') => al(a, () => { v = T2(v); const w = Math.max(wid(v[0], 34), enW(v[1], 24)) + 56; card(X, Y, w, 146, .88); tx(who === 'note' ? "Director's note" : 'AI check', X + 26, Y + 38, 24, AC, SA, 700); raw(v[0], X + 26, Y + 84, 32, INK, JP, 700, 'left'); raw(v[1], X + 26, Y + 122, 24, SUB, SA, 500, 'left'); }),
    title: () => {},   // 章の動画には題を入れない（扉は編集で差し込む）
    head: (i, n, name, method, age) => { const k = ss(2.0, 2.5, age), z = mix(54, 36, k), a = cl(age / .3), m = T2(method), j = Array.isArray(m) ? m : null, e = mix(30, 24, k); const mw = j ? (font(z, JP, 700), x.measureText(m[0]).width) : wid(m, z, SA, 700), w = Math.max(twoW(name, 28) + 126, mw + 60, j ? enW(m[1], e) + 60 : 0); al(a, () => { const h = 62 + z * 1.36 + (j ? e * 1.25 : 0); card(64, 56, w, h, .76); tx(`${i} / ${n}`, 90, 97, 30, AC, MO, 700); two(name, 184, 97, 28); raw(j ? m[0] : m, 90, 102 + z * 1.12, z, INK, j ? JP : SA, 700, 'left'); if (j) raw(m[1], 90, 102 + z * 1.12 + e * 1.3, e, SUB, SA, 500, 'left'); }); },
    tag: (p, X, Y, big, small, a = 1, right = 1) => al(a, () => { const B = T2(big), S = T2(small), bj = Array.isArray(B), bs = bj ? B[0] : B, sj = Array.isArray(S), w = Math.max(wid(bs, bj ? 40 : 46, MO, 700), bj ? enW(B[1], 24) : 0, small ? (sj ? Math.max(wid(S[0], 30), enW(S[1], 22)) : wid(S, 28)) : 0) + 44, h = 68 + (bj ? 30 : 0) + (small ? sj ? 70 : 36 : 0), L = right ? X : X - w; if (p) { x.strokeStyle = AC; x.lineWidth = 3; x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(right ? L : L + w, Y + h / 2); x.stroke(); x.fillStyle = AC; x.beginPath(); x.arc(p[0], p[1], 7, 0, 7); x.fill(); } card(L, Y, w, h, .8); raw(bs, L + 22, Y + 50, bj ? 38 : 46, AC, bj ? JP : isJ(bs) ? JP : MO, 700, 'left'); let y = Y + 50; if (bj) { y += 32; raw(B[1], L + 22, y, 24, SUB, SA, 500, 'left'); } if (small) { y += 38; tx(sj ? S[0] : S, L + 22, y, 29, INK, SA, 600); if (sj) raw(S[1], L + 22, y + 31, 22, SUB, SA, 500, 'left'); } }),
    specs: () => {},
    sheet: (title, rows, a) => al(a, () => { x.fillStyle = 'rgba(10,12,10,.9)'; x.fillRect(0, 0, W, H); two(title, 110, 130, 50); x.fillStyle = AC; x.fillRect(110, 156, 1700, 3); const dy = rows.length > 9 ? 66 : 74; rows.forEach(([a, b, c], i) => { const Y = 216 + i * dy; two(a, 110, Y, 30, AC, .66); const B = T2(b); if (Array.isArray(B)) { raw(B[0], 500, Y, 28, INK, JP, 700, 'left'); raw(B[1], 500, Y + 27, 20, SUB, SA, 500, 'left'); } else tx(B, 500, Y, 30, INK, SA, 600); if (c) tx(c, 1810, Y, 27, isJ(String(T2(c)[0])) ? SUB : INK, MO, 600, 'right'); }); }),
    // ── ここから、実装の情報を見せる部品 ──
    // 表：[項目（英数字）, 単位や範囲, [日本語,英語]の意味]。行は 1 行ずつ出る
    fields: (X, Y, w, title, spec, rows, u, step = .55, cx = [26, 330, 640]) => al(cl(u / .3), () => { const h = 122 + rows.length * 58; card(X, Y, w, h, .9); two(title, X + 26, Y + 46, 32, INK, .7); tx(spec, X + 26, Y + 92, 32, AC, MO, 700); rows.forEach(([a, b, c], i) => al(cl((u - .7 - i * step) / .25), () => { const y = Y + 150 + i * 58, on = u - .7 - i * step < step + .2; if (on) { x.fillStyle = 'rgba(255,179,92,.16)'; x.fillRect(X + 4, y - 38, w - 4, 56); } raw(a, X + cx[0], y, 31, INK, MO, 700, 'left'); raw(b, X + cx[1], y, 27, SUB, MO, 600, 'left'); two(c, X + cx[2], y, 27, INK, .74); })); }),
    // 式：[文字, 色, 意味]の並び。色のついた語の意味を、下に1つずつ出す
    formula: (X, Y, w, title, lines, vars, u, z = 40) => al(cl(u / .3), () => { const h = 78 + lines.length * (z + 22) + vars.length * 50 + 22; card(X, Y, w, h, .92); two(title, X + 26, Y + 48, 32, INK, .7); lines.forEach((L, i) => { let px = X + 26; for (const [s, c] of L) px += raw(s, px, Y + 84 + (i + .72) * (z + 22), z, c ?? INK, MO, 700, 'left'); }); const y0 = Y + 84 + lines.length * (z + 22) + 40; vars.forEach(([s, c, m, v], i) => al(cl((u - 1.2 - i * .7) / .3), () => { const y = y0 + i * 50; raw(s, X + 26, y, 29, c, MO, 700, 'left'); two(m, X + 26 + (U.vx ?? 250), y, 27, INK, .76); if (v) tx(v, X + w - 26, y, 29, AC, MO, 700, 'right'); })); }),
    // テクスチャ：大きさと形式を、必ずすぐ横に大きく
    tex: (X, Y, w, h, spec, sub, a, draw, n = 1) => al(a, () => { for (let k = n - 1; k >= 0; k--) { const o = k * 16; x.fillStyle = `rgba(20,24,20,${k ? .9 : 1})`; x.fillRect(X + o, Y - o, w, h); x.strokeStyle = k ? 'rgba(255,179,92,.6)' : AC; x.lineWidth = 3; x.strokeRect(X + o, Y - o, w, h); } draw?.(); tx(spec, X, Y - 22 - (n - 1) * 16, 42, AC, MO, 700); if (sub) tx(sub, X, Y + h + 40, 30, INK, MO, 600); }),
    raw, enW };
  return U;
}
