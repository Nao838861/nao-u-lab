import {EXAMS, medal} from '../../js/grades.mjs';
import {statusOf} from '../../js/wordbook.mjs';

export const trials = [
  [47,45,18,83], [44,45,18,85], [41,45,19,87], [38,45,19,89], [35,60,26,121]
].map(([level, seconds, questions, letters]) => ({
  ...EXAMS.find(e => e.level === level), seconds, questions, letters
}));

// 優先順で選び、残りの語数と文字数をちょうど作れないときだけ別の語にする。
function exact(pool, count, total) {
  const impossible = new Set();
  const chosen = [];
  function take(i, n, left) {
    if (!n) return !left;
    if (pool.length-i < n || left < n || left > n*11) return false;
    const key = (i*100+n)*1000+left;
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

export function pick(exam, words, practiced = {}, recent = {}, random = Math.random) {
  function shuffle(pool) {
    for (let i=pool.length-1; i>0; --i) {
      const j = Math.floor(random()*(i+1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    return pool;
  }
  const pool = shuffle([...words]);
  const key = w => w.w.toLowerCase();
  const weight = w => {
    const a = recent[key(w)] || practiced[key(w)];
    return statusOf(a, 'see') === 'weak' ? 2 : a?.m?.see?.slice(-3).includes(0) ? 1 : 0;
  };
  const seen = pool.filter(w => practiced[key(w)]);
  const select = candidates => {
    if (candidates.length < exam.questions) return null;
    const weak = candidates.filter(weight).sort((a,b) => weight(b)-weight(a))
      .slice(0, Math.round(exam.questions*exam.weakPercent/100));
    // 合計に近い組から調整し、帳尻合わせで毎回同じ短い語が並ぶのを避ける。
    const normal = candidates.filter(w => !weak.includes(w));
    let best, distance = Infinity;
    for (let i=0; i<12 && distance; i++) {
      shuffle(normal);
      if (exam.level === 47) normal.sort((a,b) => weight(a)-weight(b));
      const order = [...weak,...normal];
      const diff = Math.abs(order.slice(0,exam.questions).reduce((n,w)=>n+w.w.length,0)-exam.letters);
      if (diff<distance) { distance=diff; best=order; }
    }
    const set = exact(best, exam.questions, exam.letters);
    if (!set) return null;
    const start = shuffle(set.filter(w => !weak.includes(w)));
    const first = start.reduce((a,b) => a.w.length <= b.w.length ? a : b);
    return [first, ...start.filter(w => w !== first), ...weak.filter(w => set.includes(w)).reverse()];
  };
  const known = select(seen);
  return {list: known || select(pool), known: !!known};
}

export const leftMs = (run, now) => run.exam.seconds*1000 - (now - (run.start ?? now)) - run.misses*1000;
export function result(run, now) {
  const {exam, correct, misses, done} = run;
  const ms = Math.min(now-run.start, (exam.seconds-misses)*1000);
  const acc = Math.floor(1000*correct/Math.max(1,correct+misses))/10;
  const passed = done === exam.questions && leftMs(run,now) >= 0;
  return {level:exam.level, ms, misses, correct, done, acc, color:passed ? medal(acc) : null};
}
