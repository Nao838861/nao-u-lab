import {EXAMS, medal, examWords} from '../../js/grades.mjs';

export const trials = EXAMS.filter(e=>e.mode==='see');

export function pick(exam, words, practiced = {}, recent = {}, random = Math.random) {
  const entries = keys => Object.fromEntries(keys.map(k=>[k,recent[k] || practiced[k] || {m:{see:[1]}}]));
  const known = examWords(exam,{words:entries(Object.keys(practiced))},words,random);
  if (known.reduce((n,w)=>n+w.w.length,0) === exam.letters) return {list:known,known:true};
  const all = entries(words.map(w=>w.w.toLowerCase()));
  return {list:examWords(exam,{words:all},words,random),known:false};
}


export const leftMs = (run, now) => run.exam.seconds*1000 - (now - (run.start ?? now)) - run.misses*1000;
export function result(run, now) {
  const {exam, correct, misses, done} = run;
  const ms = Math.min(now-run.start, (exam.seconds-misses)*1000);
  const acc = Math.floor(1000*correct/Math.max(1,correct+misses))/10;
  const passed = done === exam.questions && leftMs(run,now) >= 0;
  return {level:exam.level, ms, misses, correct, done, acc, color:passed ? medal(acc) : null};
}
