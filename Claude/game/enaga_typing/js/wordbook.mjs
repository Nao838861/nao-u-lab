// たんご帳：単語ごと・モードごとに 直近5回の結果（1=ミスなし、0=ミスあり）を持つ
// rec = { [word]: { n: 出た回数, m: { [modeId]: [0|1,...] }, wasWeak: { [modeId]: true } } }
export const KEEP = 5;

export function record(rec, word, modeId, clean) {
  const k = word.toLowerCase();
  const e = rec[k] || (rec[k] = {n: 0, m: {}, wasWeak: {}});
  e.n++;
  const before = statusOf(e, modeId);
  const a = e.m[modeId] || (e.m[modeId] = []);
  a.push(clean ? 1 : 0); while (a.length > KEEP) a.shift();
  const after = statusOf(e, modeId);
  if (after === 'weak') e.wasWeak[modeId] = true;
  // にがて だった単語が じょうず になった＝ふっかつ
  const comeback = after === 'good' && before !== 'good' && !!e.wasWeak[modeId];
  if (comeback) e.wasWeak[modeId] = false;
  return {before, after, comeback};
}
// じょうず：直近3回がミスなし。にがて：直近3回のうち2回以上ミス。それ以外は れんしゅう中
export function statusOf(e, modeId) {
  const a = e?.m?.[modeId]; if (!a || !a.length) return 'new';
  const last = a.slice(-3);
  if (last.length >= 3 && last.every(x => x === 1)) return 'good';
  if (last.filter(x => x === 0).length >= 2) return 'weak';
  return 'practice';
}
// どのモードで見ても いちばん 気になる状態（にがて＞れんしゅう中＞じょうず）
export function overall(e) {
  const ss = Object.keys(e?.m || {}).map(m => statusOf(e, m));
  if (!ss.length) return 'new';
  if (ss.includes('weak')) return 'weak';
  if (ss.includes('practice')) return 'practice';
  return 'good';
}
export const goodIn = (rec, words, modeId) => words.filter(w => statusOf(rec[w.w.toLowerCase()], modeId) === 'good');
// 日本語だけで じょうずになった単語＝おぼえた
export const learnedCount = (rec, words) => goodIn(rec, words, 'jp').length;
export const weakWords = (rec, words, modeId) => words.filter(w => statusOf(rec[w.w.toLowerCase()], modeId) === 'weak');

// 出題を選ぶ。直近 recent 語は出さない。にがての単語は 出題の2割まで まぜる
export function makePicker(words, {rec = {}, modeId = 'see', recent = 10, weakShare = .2, onlyWeak = false, rand = Math.random} = {}) {
  const hist = [];
  return function next() {
    const weakAll = weakWords(rec, words, modeId);
    // にがて れんしゅうでは、にがての 語数より 多くは さけない（少ない時も にがての 単語だけを 回す）
    const span = onlyWeak && weakAll.length ? weakAll.length - 1 : words.length - 1;
    const n = Math.min(recent, Math.max(0, span));
    const avoid = new Set(n ? hist.slice(Math.max(0, hist.length - n)) : []);
    const weak = weakAll.filter(w => !avoid.has(w.w));
    let pool;
    if (onlyWeak) pool = weak.length ? weak : words.filter(w => !avoid.has(w.w) && statusOf(rec[w.w.toLowerCase()], modeId) !== 'good');
    else pool = weak.length && rand() < weakShare ? weak : words.filter(w => !avoid.has(w.w));
    if (!pool.length) pool = words.filter(w => !avoid.has(w.w));
    if (!pool.length) pool = words;
    const w = pool[Math.floor(rand() * pool.length)];
    hist.push(w.w); if (hist.length > 50) hist.shift();
    return w;
  };
}
