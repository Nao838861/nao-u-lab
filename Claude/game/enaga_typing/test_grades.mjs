import assert from 'node:assert/strict';
import fs from 'node:fs';
import {EXAMS, available, progress, passes, rememberProgress, certify, guestBird, earned, avatar, bonusQuestion} from './js/grades.mjs';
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
const rule={correct:30,percent:90};
assert(passes({correct:36,miss:4},rule));
assert(!passes({correct:35,miss:4},rule));
assert(!passes({correct:29,miss:0},rule));
console.log('17試験の順序、条件の境界、モード、証書、特別問題、鳥の選択 OK');
