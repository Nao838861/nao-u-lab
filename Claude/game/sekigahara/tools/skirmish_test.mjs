import assert from 'node:assert/strict';
import { Skirmish } from '../js/skirmish.js';

function run(sendAt, until = Skirmish.end) {
  const s = Skirmish.create();
  while (s.t < until) {
    if (s.t === sendAt) {
      assert.ok(Skirmish.reserve(s));
      assert.equal(Skirmish.reserve(s), false, '同じ控えを二度増援として送れない');
    }
    Skirmish.step(s);
    for (const g of s.groups) {
      assert.ok(Number.isInteger(g.n) && g.n >= 0 && g.n + g.lost === 40);
      assert.ok(Math.hypot(g.x-g.px, g.z-g.pz) <= Skirmish.dt * 1.65 + 1e-8);
      for (const value of [g.fatigue, g.cohesion, g.morale]) assert.ok(value >= 0 && value <= 1);
    }
  }
  return s;
}

const hold = run(null);
const firstFall = hold.events.find(e => e.group === 0 && e.what === 'fall').t;
const opening = run(null, firstFall);
assert.equal(opening.companies[0].groups[8].n, 40);
assert.equal(opening.companies[0].groups[8].contacts.length, 0);
const issued = run(firstFall);
assert.equal(issued.events.find(e=>e.what==='received').t, firstFall+6);
assert.deepEqual(issued,run(firstFall), '同じ入力のリプレイは全組と記録まで一致する');
assert.ok(issued.held.W > hold.held.W && issued.held.E < hold.held.E);
assert.ok(issued.groups[7].lost > 0 && hold.groups[7].lost === 0);
assert.ok(issued.held.W + issued.held.E <= Skirmish.end);
const phases = issued.events.filter(e=>e.group===0).map(e=>e.what);
assert.deepEqual(phases.slice(0,3),['fall', 'rally', 'return']);
assert.ok(issued.groups[0].returns && issued.groups[0].lost > 0);
const saved = structuredClone(run(firstFall, 122));
while (!saved.finished) Skirmish.step(saved);
assert.deepEqual(saved,issued,'途中保存からも同じ結果になる');
assert.equal(Skirmish.reserve(issued),false);
Skirmish.step(issued); assert.equal(issued.t,Skirmish.end);

// 同じ回復済みの組を、集合先にいる敵との接触だけ変えて比較する。
function rallyTest(blocked) {
  const s=Skirmish.create(), a=s.groups[0], enemy=s.groups[10];
  for (const g of s.groups) if (g!==a && g!==enemy) g.phase='away';
  Object.assign(a,{phase:'rally', x:a.rallyX, z:a.rallyZ, fatigue:0.12, cohesion:0.85});
  Object.assign(enemy,{x:a.x, z:blocked?a.z+7:a.z-100, type:'nimotsu', slot:9});
  enemy.homeX=enemy.x; enemy.homeZ=enemy.z;
  for(let i=0;i<11;i++) Skirmish.step(s);
  return a.returns;
}
assert.equal(rallyTest(true),0,'集合先で接触中の組は時間だけで再前進できない');
assert.equal(rallyTest(false),1,'同じ組が集合先で休めれば再前進できる');
console.log('PASS 局所後退・伝達遅延・交代・再集合・人員保存・再現性');
console.log('西軍の単独保持　控え出動 '+issued.held.W+'秒 ／ 温存 '+hold.held.W+'秒');
