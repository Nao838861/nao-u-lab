// data/ のバイナリを読む。公開用の写し（tools/kokai.py）では、このファイルごと data/bins.js から読む形に差し替わる
export const checked = false; // true＝公開用の写し。動きの表の指紋は写しを作る時に確かめてある
export const bin = async (name, ext = 'bin') => { const r = await fetch(new URL(`../data/${name}.${ext}`, import.meta.url)); if (!r.ok) throw new Error(`data/${name}.${ext} ${r.status}`); return r.arrayBuffer(); };
