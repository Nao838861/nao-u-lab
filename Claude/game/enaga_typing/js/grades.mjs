import {goodIn, statusOf} from './wordbook.mjs';
import {DURATION} from './score.mjs';

// 見て打つ試験は問題数と合計文字数を固定する。旧版の問題数は履歴の表示に使う。
const visualTests = {
  47:{seconds:45, questions:18, letters:83},
  44:{seconds:45, questions:18, letters:85},
  41:{seconds:45, questions:19, letters:87},
  38:{seconds:45, questions:19, letters:89},
  35:{seconds:60, questions:26, letters:121}
};
// 級、モード、受験に必要な語数、旧問題数、苦手優先の割合、衣装、おまけの1問。
export const EXAMS = [
  [47, 'see',    240,  6,  0, 'ribbon',   '赤いリボン'],
  [44, 'see',     40, 10, 10, 'cap',      '青いぼうし', 'good'],
  [41, 'see',    160, 14, 20, 'flower',   '花かざり', 'retry'],
  [38, 'see',    260, 18, 30, 'scarf',    '星のマフラー', 'gold'],
  [35, 'see',    360, 22, 50, 'silver',   '銀の王かん', 'listen'],
  [32, 'listen',  72,  8, 10, 'phones',   'ヘッドホン', 'good'],
  [29, 'listen', 144, 10, 20, 'glasses',  'めがね', 'old'],
  [26, 'listen', 216, 13, 30, 'bow',      'ちょうネクタイ', 'gold'],
  [23, 'listen', 288, 16, 40, 'magic',    'まほうのぼうし', 'retry'],
  [20, 'listen', 360, 19, 50, 'gold',     '金の王かん', 'voice'],
  [17, 'voice',   60,  8, 10, 'wings',    '水色の羽', 'good'],
  [14, 'voice',  120, 10, 20, 'explorer', 'たんけんぼうし', 'old'],
  [11, 'voice',  180, 12, 30, 'scholar',  'はかせのぼうし', 'gold'],
  [ 8, 'voice',  240, 14, 40, 'knight',   'きしのかぶと', 'retry'],
  [ 5, 'voice',  300, 16, 50, 'cape',     '赤いマント', 'gold'],
  [ 2, 'voice',  340, 18, 60, 'rainbow',  'にじ色の羽', 'first'],
  [ 0, 'voice',  360, 20, 70, 'royal',    '金の王かんとマント', 'jp'],
].map(([level, mode, count, questions, weakPercent, outfit, name, extra]) => ({
  level, mode, count, legacyQuestions:questions, questions, seconds:DURATION, ...visualTests[level],
  weakPercent, outfit, name, extra, unlock: ['listen','voice','jp'].includes(extra) ? extra : null
}));

export const levelName = level => level === 0 ? '初段' : level + '級';
export const earned = p => EXAMS.filter(e => p.certificates?.[e.level]);
export const avatar = p => earned(p).find(e => e.outfit === p.avatar);
export const unlockAt = mode => EXAMS.find(e => e.unlock === mode);
export function available(p, mode) {
  if (mode === 'see' || p.certificates?.[unlockAt(mode)?.level]) return true;
  // 旧版で遊んだモードは引き続き使える。
  return Object.keys(p.best || {}).some(key => key.endsWith('/' + mode)) ||
    Object.values(p.words || {}).some(w => w.m?.[mode]?.length);
}

// 受け取った鳥の中から、普段の枝に時々1羽遊びに来る。
export function guestBird(birds, wordIndex, random = Math.random) {
  if (!birds.length || wordIndex % 4 !== 1) return null;
  return birds[Math.floor(random() * birds.length)].outfit;
}

export function bonusQuestion(exam, p, words, random = Math.random) {
  if (!exam.extra) return null;
  const entry = w => p.words[w.w.toLowerCase()];
  const pick = pool => pool[Math.floor(random()*pool.length)];
  const good = goodIn(p.words,words,exam.mode);
  if (exam.unlock) {
    const simple = good.filter(w => !w.hom && w.w.length <= 5);
    return {mode:exam.unlock, word:pick(simple.length ? simple : words), kind:'preview'};
  }
  let pool = [];
  if (exam.extra === 'good') pool = good;
  if (exam.extra === 'first') pool = words.filter(w => w.w === p.firstGood);
  if (exam.extra === 'retry') pool = words.filter(w => {
    const e = entry(w);
    return e?.wasWeak?.[exam.mode] || e?.recovered?.[exam.mode] || statusOf(e,exam.mode) === 'weak';
  });
  if (exam.extra === 'old') {
    pool = words.filter(w => entry(w)?.lastPlay != null && p.plays - entry(w).lastPlay >= 5);
  }
  return {mode:exam.mode, word:pick(pool.length ? pool : words), kind:pool.length ? exam.extra : 'gold'};
}


// 単語帳の記録から、次の試験を飛ばさずに現在地を求める。
// 初段と2級の間だけ2段階。各区間で単語数を均等に分ける。
export function progress(p, words) {
  const i = EXAMS.findIndex(e => !p.certificates?.[e.level]);
  if (i < 0) return {level:0, exam:null, ready:false};
  const exam = EXAMS[i], prev = EXAMS[i-1];
  const start = prev?.level ?? 50;
  const seen = words.filter(w => p.words[w.w.toLowerCase()]).length;
  const good = goodIn(p.words, words, exam.mode).length;
  const target = level => {
    if (level >= 45) return {kind:'seen', value:seen, goal:(50-level)*80};
    const base = prev?.mode === exam.mode ? prev.count : 0;
    const goal = level >= 41 ? (45-level)*40 :
      base + Math.ceil((exam.count-base)*(start-level)/(start-exam.level));
    return {kind:exam.mode, value:good, goal};
  };
  let level = Math.min(start, p.level ?? start);
  level = Math.max(exam.level+1, level);
  while (level > exam.level+1) {
    const {value,goal} = target(level-1);
    if (value < goal) break;
    level--;
  }
  const step = target(level-1);
  const ready = p.readyFor === exam.level || (level === exam.level+1 && step.value >= step.goal);
  return {level, exam, ready, step, test:target(exam.level)};
}

export function rememberProgress(p, words) {
  const current = progress(p, words);
  p.level = current.level;
  if (current.ready) p.readyFor = current.exam.level;
  return current;
}

export function certify(p, words, exam, result) {
  const current = progress(p, words);
  if (!current.ready || current.exam !== exam) return false;
  (p.certificates ||= {})[exam.level] = result;
  p.level = exam.level;
  delete p.readyFor;
  rememberProgress(p, words);
  return true;
}


// 旧版のプレイヤーには、保存されている範囲（直近5回）の不合格を引き継ぐ。
function failures(p, level) {
  return p.examFailures?.[level] ?? p.examHistory?.[level]?.filter(a => a.passed === false).length ?? 0;
}
export function supportSeconds(p, exam) {
  return p.certificates?.[exam.level] ? 0 : Math.max(0, failures(p, exam.level)-4);
}
export function examInfo(exam,p) {
  const extra = supportSeconds(p,exam);
  return `${exam.seconds+extra}秒${extra ? '（応援 ＋'+extra+'秒）' : ''}で全${exam.questions}問！　ミス1回で−1秒<br>正確さ90%で銀、95%で金、100%でにじ色`;
}
export const medal = acc => acc === 100 ? 'rainbow' : acc >= 95 ? 'gold' : acc >= 90 ? 'silver' : 'bronze';
export const medalNames = {rainbow:'にじ色', gold:'金', silver:'銀', bronze:'銅'};

export function recordExam(p, words, exam, result) {
  const log = (p.examHistory ||= {});
  const attempts = (log[exam.level] ||= []);
  // 再挑戦では級や受験資格を変えず、より正確に打てたときだけ証書を更新する。
  const previous = p.certificates?.[exam.level];
  const failed = failures(p,exam.level);
  const support = supportSeconds(p,exam);
  const seconds = exam.seconds + support;
  result = {...result, total:exam.questions, seconds, support};
  const passed = result.done === exam.questions && result.ms + result.miss*1000 <= seconds*1000 &&
    (!!previous || certify(p, words, exam, result));
  if (passed && previous && result.acc > previous.acc) p.certificates[exam.level] = result;
  if (!previous) {
    const counts = p.examFailures ||= {};
    if (passed) delete counts[exam.level];
    else counts[exam.level] = failed+1;
  }
  attempts.unshift({...result, passed});
  attempts.length = Math.min(5, attempts.length);
  return passed;
}

// 優先順で選び、残りの語数と文字数をちょうど作れないときだけ別の語にする。
function exact(pool, count, total) {
  const longest = Math.max(...pool.map(w=>w.w.length));
  const impossible = new Set();
  const chosen = [];
  function take(i, n, left) {
    if (!n) return !left;
    if (pool.length-i < n || left < n || left > n*longest) return false;
    const key = (i*(count+1)+n)*(total+1)+left;
    if (impossible.has(key)) return false;
    chosen.push(pool[i]);
    if (take(i+1, n-1, left-pool[i].w.length)) return true;
    chosen.pop();
    if (take(i+1, n, left)) return true;
    impossible.add(key);
    return false;
  }
  return take(0,count,total) ? chosen : null;
}

// 普段打ったことのある語を使い、苦手優先枠を後半に置く。
// 直近のミス、以前の苦手の順に選び、候補が不足した枠は通常の問題に戻す。
export function examWords(exam, p, words, random = Math.random) {
  const {mode, questions, weakPercent} = exam;
  const entry = w => p.words[w.w.toLowerCase()];
  const seen = words.filter(w => entry(w));
  if (seen.length < questions) return [];
  const practiced = seen.filter(w => entry(w).m?.[mode]?.length);
  const pool = practiced.length >= questions ? practiced : seen;
  const priority = w => {
    const e = entry(w);
    if (statusOf(e, mode) === 'weak') return 3;
    if (e.m?.[mode]?.slice(-3).includes(0)) return 2;
    return e.wasWeak?.[mode] || e.recovered?.[mode] ? 1 : 0;
  };
  const candidates = pool.map(w => ({w, weight:priority(w)}));
  const slots = Math.round(questions * weakPercent / 100);
  function shuffle(items) {
    for (let i=items.length-1; i>0; i--) {
      const j = Math.floor(random()*(i+1));
      [items[i],items[j]] = [items[j],items[i]];
    }
    return items;
  }
  // 毎回同じ短い語で帳尻を合わせないよう、まず目標の文字数に近い組を選ぶ。
  const target = exam.letters ?? questions*5.25;
  let best, distance = Infinity;
  for (let trial = 0; trial < 12; trial++) {
    const shuffled = shuffle(candidates.slice());
    const review = shuffled.filter(c => c.weight).sort((a,b) => b.weight-a.weight).slice(0,slots);
    const rest = shuffled.filter(c => !review.includes(c));
    if (exam.level === 47) rest.sort((a,b) => a.weight-b.weight);
    const order = [...review,...rest].map(c=>c.w);
    const diff = Math.abs(order.slice(0,questions).reduce((sum,w) => sum+w.w.length,0) - target);
    if (diff < distance) { best = {order, review:review.map(c=>c.w)}; distance = diff; }
    if (diff <= 1) break;
  }
  const {order,review} = best;
  // 特殊な既習語の組で文字数をそろえられない場合も、未経験の語は混ぜない。
  const set = (exam.letters && exact(order,questions,target)) || order.slice(0,questions);
  const normal = shuffle(set.filter(w => !review.includes(w)));
  const first = normal.reduce((a,b) => a.w.length <= b.w.length ? a : b);
  return [first, ...normal.filter(w => w !== first), ...review.reverse().filter(w=>set.includes(w))];
}
