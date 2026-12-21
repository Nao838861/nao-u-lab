import assert from 'node:assert/strict';
import fs from 'node:fs';
import {EXAMS, supportSeconds, examInfo, available, progress, recordExam, examWords, medal, rememberProgress, certify, guestBird, earned, avatar, bonusQuestion} from './js/grades.mjs';
const W = JSON.parse(fs.readFileSync(new URL('./data/words_elem.json',import.meta.url))).words;
const player = (seen=0, ok=0) => ({words:Object.fromEntries(W.slice(0,seen).map((w,i) =>
  [w.w.toLowerCase(),{m:{see:i<ok?[1,1,1]:[1]}}]))});
const result = {correct:45,acc:100,date:'2026-12-21'};
assert.equal(W.length,400);
assert.equal(new Set(W.map(w=>w.w.toLowerCase())).size,400);
assert.equal(EXAMS.length,17);
assert.equal(new Set(EXAMS.map(e=>e.outfit)).size,17);
for (const [seen,level,ready] of [[0,50,false],[80,49,false],[227,48,false],[239,48,false],[240,48,true],[262,48,true],[400,48,true]]) {
  const p=player(seen,seen), step=progress(p,W);
  assert.equal(step.level,level);
  assert.equal(step.ready,ready);
  assert(!certify(p,W,EXAMS[1],result));
}
const p = player(399,399);
assert(certify(p,W,EXAMS[0],result));
assert.equal(p.level,46);
assert(!progress(p,W).ready);
assert(!available(p,'listen'));
assert(available({...p,best:{'elem/listen':{score:40}}},'listen'));
p.words[W.at(-1).w.toLowerCase()] = {m:{see:[1]}};
assert(rememberProgress(p,W).ready);
assert(!certify(p,W,EXAMS[0],result));
assert(guestBird(earned(p),1)==='ribbon' && !guestBird(earned(p),2));
assert(!avatar({...p,avatar:'royal'}));
assert(avatar({...p,avatar:'ribbon'}).level===47);
for(const e of EXAMS.slice(1)) {
  if (e.mode!=='see') {
    for(const [i,w] of Object.values(p.words).entries()) w.m[e.mode] = i < e.count-1 ? [1,1,1] : [1,0,1];
    assert(!progress(p,W).ready);
    Object.values(p.words)[e.count-1].m[e.mode]=[1,1,1];
  }
  assert.equal(rememberProgress(p,W).exam,e);
  assert(progress(p,W).ready);
  assert(certify(p,W,e,result));
  if(e.unlock) assert(available(p,e.unlock));
  assert(bonusQuestion(e,p,W).word);
}
assert.equal(progress(p,W).level,0);
assert.equal(earned(p).length,17);
assert.equal(progress(p,W).exam,null);
const old=player(400,360);
old.firstGood = W[2].w;
assert.equal(bonusQuestion(EXAMS.at(-2),old,W).word,W[2]);
assert.equal(bonusQuestion(EXAMS[2],old,W).kind,'gold');
Object.values(old.words)[0].recovered={see:true};
assert.equal(bonusQuestion(EXAMS[2],old,W).word,W[0]);
assert.deepEqual([100,99.9,95,94.9,90,89.9,0].map(medal),['rainbow','gold','gold','silver','silver','bronze','bronze']);
for (const e of EXAMS) {
  const data = player(e.level === 47 ? 240 : 400);
  for (const w of Object.values(data.words)) w.m[e.mode] = [1,1,1];
  const weak = Math.round(e.questions * e.weakPercent / 100);
  for (const w of Object.values(data.words).slice(0, weak)) w.m[e.mode] = [0,0];
  const set = examWords(e,data,W);
  assert.equal(set.length,e.questions);
  assert.equal(new Set(set).size,e.questions);
  assert(set.every(w => data.words[w.w.toLowerCase()]));
  if (weak) assert(set.slice(-weak).every(w => data.words[w.w.toLowerCase()].m[e.mode][0] === 0));
}
assert.deepEqual(EXAMS.slice(0,5).map(e=>[e.level,e.seconds,e.questions,e.letters]),
  [[47,45,18,83],[44,45,18,85],[41,45,19,87],[38,45,19,89],[35,60,26,121]]);
const trial = player(240), first = EXAMS[0], pass = {...result,correct:83,done:18,miss:0,ms:45000};
assert(!recordExam(trial,W,first,{...pass,done:17}));
assert(!recordExam(trial,W,first,{...pass,ms:45001}));
assert(!recordExam(trial,W,first,{...pass,miss:1,ms:44001}));
assert(!trial.certificates);
for(const acc of [80,90,95,100,85]) {
  assert(recordExam(trial,W,first,{...pass,acc}));
  assert.equal(trial.certificates[47].acc,acc===85?100:acc);
}
assert.equal(trial.examHistory[47].length,5);
assert.equal(trial.examHistory[47][0].acc,85);
assert.equal(trial.level,47);
const learner = player(240);
learner.examHistory = {47:Array.from({length:4},()=>({passed:false,done:4,ms:60000}))};
for (let n=4;n<50;n++) {
  assert.equal(supportSeconds(learner,first),n-4);
  assert(!recordExam(learner,W,first,{...pass,done:16}));
}
assert.equal(supportSeconds(learner,first),46);
assert(examInfo(first,learner).includes('91秒'));
assert.equal(supportSeconds(player(240),first),0);
assert.equal(supportSeconds(learner,EXAMS[1]),0);
assert(recordExam(learner,W,first,{...pass,ms:90000,miss:1,acc:98.8}));
assert.equal(learner.certificates[47].support,46);
assert.equal(learner.examHistory[47][0].total,18);
assert.equal(learner.examHistory[47][0].seconds,91);
assert.equal(supportSeconds(learner,first),0);
assert.equal(learner.examFailures[47],undefined);
for(let i=0;i<7;i++) assert(!recordExam(learner,W,first,{...pass,ms:45001}));
assert.equal(supportSeconds(learner,first),0);
assert.equal(learner.certificates[47].acc,98.8);
assert.equal(learner.examFailures[47],undefined);
assert(recordExam(learner,W,first,pass));
assert.equal(learner.certificates[47].acc,100);
console.log('17試験の順序、条件の境界、モード、証書、特別問題、鳥の選択 OK');
