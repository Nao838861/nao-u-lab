// 得点の計算（Popタイピングの形：正しい1打で レベルと同じ数を 召喚。ノーミスが続くと 経験値の伸びが加速）
export const DURATION = 60;
export const xpNeed = L => 12 + 4 * (L - 1);
export const xpGain = streak => streak <= 7 ? 1 : streak <= 15 ? 2 : 3;
export const BONUS_FROM = 8;

export function newRun() {
  return {L: 1, xp: 0, streak: 0, maxStreak: 0, score: 0, correct: 0, miss: 0, missKeys: {}, typedKeys: {}};
}
// 正しい1打。召喚した数と、上がったレベルの数を返す
export function hit(r, key = '') {
  const got = r.L;
  r.streak++; if (r.streak > r.maxStreak) r.maxStreak = r.streak;
  r.score += got; r.correct++;
  if (key) r.typedKeys[key] = (r.typedKeys[key] || 0) + 1;
  r.xp += xpGain(r.streak);
  let up = 0;
  while (r.xp >= xpNeed(r.L)) { r.xp -= xpNeed(r.L); r.L++; up++; }
  return {got, up};
}
// ミス。召喚した数とレベルは減らない。連続（＝ボーナス）だけ 0 に戻る
export function miss(r, expectKey = '') {
  r.streak = 0; r.miss++;
  if (expectKey) r.missKeys[expectKey] = (r.missKeys[expectKey] || 0) + 1;
}
export const inBonus = r => r.streak >= BONUS_FROM;
export const accuracy = r => r.correct + r.miss ? r.correct / (r.correct + r.miss) : 1;
export function weakKeys(r, n = 3) {
  return Object.entries(r.missKeys).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, c]) => ({k, c}));
}

export const RANKS = [['E', 30], ['D', 60], ['C', 120], ['B', 240], ['A', 400], ['AA', 600], ['S', 800], ['SS', 1200], ['SSS', 1600]];
export function rankOf(score) {
  let r = null; for (const [n, s] of RANKS) if (score >= s) r = n; return r;
}
export const rankIdx = name => RANKS.findIndex(([n]) => n === name);
export function nextRank(score) {
  const nx = RANKS.find(([, s]) => score < s); return nx ? {rank: nx[0], need: nx[1] - score, at: nx[1]} : null;
}

// 机上の試算：1分に keys 打、missEvery 打に1回ミス
export function simulate(keys, missEvery = 0) {
  const r = newRun();
  for (let i = 1; i <= keys; i++) { if (missEvery && i % missEvery === 0) miss(r); else hit(r); }
  return r;
}
