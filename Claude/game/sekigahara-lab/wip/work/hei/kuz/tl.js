// 時間割：前に作った重ね（old）の区間と、足した場面（ins）を1本に並べる。時間割は tl_<章>.json にも置き、字幕の時刻も同じ表から出す
import { cl, ss } from '/uij.js';
export async function run({ x, U, SEG, old, INS, bgOf }) {
  const W = 1920, H = 1080, cv = x.canvas, off = new OffscreenCanvas(W, H), ox = off.getContext('2d'); let T = 0; const S = SEG.map((s) => { const d = s.d ?? s.b - s.a, r = { ...s, t0: T, d }; T += d; return r; }); window.SEGT = S; window.END = T;
  const clean = async (s, u) => { window.BG = s.bgf ?? 1; await old((s.bg ?? s.a) + (s.live ? u : 0)); window.BG = 0; };
  window.frame = async (t) => { x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; x.filter = 'none'; const s = S.findLast((q) => t >= q.t0 - 1e-6), u = t - s.t0; U.sceneEnd = s.d;
    if (s.k === 'old') { await old(s.a + u); return; } if (s.k === 'clean') { await clean({ ...s, bg: s.a, live: 1 }, u); return; }
    if (s.raw) { await INS[s.n](u, s.d, s); return; }
    await clean(s, u); const a = ss(0, .35, u); ox.filter = 'none'; ox.drawImage(cv, 0, 0); x.filter = `blur(${7 * a}px) saturate(${1 - .4 * a}) brightness(${1 - .62 * a})`; x.drawImage(off, 0, 0); x.filter = 'none'; x.lineJoin = x.lineCap = 'round'; await INS[s.n](u, s.d, s); };
  window.ready = true; }
export const win = (t, a, b, f = .35) => ss(a, a + f, t) * (1 - ss(b - f, b, t));
