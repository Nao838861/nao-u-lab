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

// モードごとに、まだ打っていない語・練習中・苦手・上手の順に4:3:2:1。
// 語数に左右されないように、候補がある分類を先に抽選してから単語を選ぶ。
const weights = {new:4, practice:3, weak:2, good:1};
function practicePool(words, rec, modeId, rand) {
  const groups = {new:[], practice:[], weak:[], good:[]};
  for (const w of words) groups[statusOf(rec[w.w.toLowerCase()],modeId)].push(w);
  const tickets = [];
  for (const [status, weight] of Object.entries(weights)) {
    const group = groups[status];
    if (group.length) for (let i=0; i<weight; i++) tickets.push(group);
  }
  return tickets[Math.floor(rand()*tickets.length)];
}

export function makePicker(words, {rec = {}, modeId = 'see', recent = 10, onlyWeak = false, rand = Math.random} = {}) {
  const hist = [];
  return function next() {
    const weak = onlyWeak ? weakWords(rec, words, modeId) : [];
    const candidates = weak.length ? weak : words;
    const n = Math.min(recent, Math.max(0, candidates.length-1));
    const avoid = new Set(n ? hist.slice(-n) : []);
    const available = candidates.filter(w => !avoid.has(w.w));
    let pool;
    if (onlyWeak) {
      // 苦手を全部克服した後は上手な語以外から続ける。
      pool = weak.length ? available : available.filter(w => statusOf(rec[w.w.toLowerCase()], modeId) !== 'good');
      if (!pool.length) pool = available;
    } else {
      pool = practicePool(available,rec,modeId,rand);
    }
    const w = pool[Math.floor(rand() * pool.length)];
    hist.push(w.w); if (hist.length > recent) hist.shift();
    return w;
  };
}
