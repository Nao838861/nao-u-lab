import assert from 'node:assert/strict';
import { battle } from '../js/labcore.js';

// 同じ兵を同じ場所に置き、相手の士気だけを変える。双方の攻撃はまだ当たらない。
function moodAgainst(enemyMood) {
  const sim = battle('custom', {}, { cohesion: true, seed: 823 });
  const observer = sim.spawn('観測する兵', 0, 300, 250, 1, 1).troops[0];
  const foe = sim.spawn('敵', 1, 312, 250, 1, 1).troops[0];
  observer.m = .60; foe.m = enemyMood;
  observer.cool = foe.cool = 100;
  sim.setAI(0, false); sim.setAI(1, false); sim.refresh();
  for (let tick = 0; tick < 24; tick++) sim.step();
  assert.equal(observer.hp, 1);
  return observer.m;
}
const againstLower = moodAgainst(.22), againstEqual = moodAgainst(.60), againstHigher = moodAgainst(.90);
assert.ok(againstLower > againstEqual && againstEqual > againstHigher);
assert.ok(againstLower > .60 && againstHigher < .60);

function trial(mood, casualty) {
  const sim = battle('custom', {}, { cohesion: true, seed: 823 });
  const blue = sim.spawn('味方', 0, 300, 250, 3, 3);
  const red = sim.spawn('敵', 1, 307, 250, 1, 1);
  const [victim, witness, distant] = blue.troops, foe = red.troops[0];
  for (const [s, lane] of [[victim,0],[witness,2],[distant,35]]) {
    s.l = lane; s.y = 250 + lane * 6.7; s.cool = 100;
  }
  victim.m = mood; victim.hp = casualty ? .001 : 1;
  foe.cool = 0; foe.m = .8;
  sim.setAI(0, false); sim.setAI(1, false); sim.refresh();
  sim.step();
  const damage = 1-victim.hp;
  for (let i = 0; i < 18; i++) sim.step();
  return { damage, victim, witness, distant };
}
const steady = trial(.85, false), shaken = trial(.22, false), lost = trial(.22, true);
assert.ok(shaken.damage > steady.damage && steady.damage > 0);
assert.ok(shaken.victim.moraleEdge < steady.victim.moraleEdge);
assert.equal(lost.victim.st, 3);
assert.ok(lost.witness.witnessedLoss > 0 && lost.witness.m < shaken.witness.m);
assert.equal(lost.distant.witnessedLoss, 0);
assert.equal(lost.distant.moraleEdge, 0);
assert.equal(lost.distant.m, shaken.distant.m);
// 敵が側面で別の味方へ向き直った時、同隊の反対端まで救援扱いにならない。
const relief = battle('custom', {}, { cohesion: true });
const supported = relief.spawn('救援を受ける隊', 0, 300, 250, 2, 2);
const helper = relief.spawn('救援', 0, 292, 254, 1, 1);
const flank = relief.spawn('側面の敵', 1, 295, 252, 1, 1);
const [near, far] = supported.troops;
near.l = 0; near.y = 250; far.l = 30; far.y = 451;
helper.troops[0].cool = flank.troops[0].cool = 100;
relief.setAI(0,false); relief.setAI(1,false); relief.refresh();
let sawRelief = false;
for (let i = 0; i < 5; i++) {
  relief.step();
  sawRelief ||= near.localRelief;
  assert.equal(far.localRelief, false);
}
assert.ok(sawRelief);
console.log('同じ一撃の被害、近くの死傷の目撃、同隊の遠い兵への非波及を確認');
