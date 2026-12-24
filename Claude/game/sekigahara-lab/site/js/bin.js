// data/ のバイナリを読む。公開用の写し（tools/kokai.py）では、このファイルごと data/bins.js から読む形に差し替わる
export const checked = false; // true＝公開用の写し。動きの表の指紋は写しを作る時に確かめてある
export const bin = async (name) => { const r = await fetch(new URL(`../data/${name}.bin`, import.meta.url)); if (!r.ok) throw new Error(`data/${name}.bin ${r.status}`); return r.arrayBuffer(); };
