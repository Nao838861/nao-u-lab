import {goodIn, statusOf} from './wordbook.mjs';

// 0 は初段。受験に必要な小学校の単語数。試験は順番に受ける。
export const EXAMS = [
  [47, 'see', 240, 'ribbon', '赤いリボン'],
  [44, 'see', 40, 'cap', '青いぼうし', 'good'],
  [41, 'see', 160, 'flower', '花かざり', 'retry'],
  [38, 'see', 260, 'scarf', '星のマフラー', 'gold'],
  [35, 'see', 360, 'silver', '銀の王かん', 'listen'],
  [32, 'listen', 72, 'phones', 'ヘッドホン', 'good'],
  [29, 'listen', 144, 'glasses', 'めがね', 'old'],
  [26, 'listen', 216, 'bow', 'ちょうネクタイ', 'gold'],
  [23, 'listen', 288, 'magic', 'まほうのぼうし', 'retry'],
  [20, 'listen', 360, 'gold', '金の王かん', 'voice'],
  [17, 'voice', 60, 'wings', '水色の羽', 'good'],
  [14, 'voice', 120, 'explorer', 'たんけんぼうし', 'old'],
  [11, 'voice', 180, 'scholar', 'はかせのぼうし', 'gold'],
  [8, 'voice', 240, 'knight', 'きしのかぶと', 'retry'],
  [5, 'voice', 300, 'cape', '赤いマント', 'gold'],
  [2, 'voice', 340, 'rainbow', 'にじ色の羽', 'first'],
  [0, 'voice', 360, 'royal', '金の王かんとマント', 'jp'],
].map(([level, mode, count, outfit, name, extra]) => ({
  level, mode, count, outfit, name, extra, unlock: ['listen','voice','jp'].includes(extra) ? extra : null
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


// 合格ラインの合意までは本番の受験を開かない。試験の動作確認は別のテスト環境で行う。
export const examRule = null;
export function examInfo(rule = examRule) {
  return rule ? `60秒で正しく${rule.correct}打以上・正確さ${rule.percent}%以上` : '試験は準備中です';
}
export function passes(run, rule = examRule) {
  return !!rule && run.correct >= rule.correct && run.correct * 100 >= (run.correct + run.miss) * rule.percent;
}
