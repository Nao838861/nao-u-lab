// 盤上の状態を固定し、孤立した一人の逃走、列の崩れ、再結集を別々に確かめる。
import assert from 'node:assert/strict';
import { updateCohesion, underWave, rally } from '../js/fieldcohesion.js';

function unit(id, side, x, y) {
  const troops = Array.from({ length: 100 }, (_, i) => ({
    x: x + i % 10, y: y + Math.floor(i / 10), st: 0, m: .8, nerve: .8,
  }));
  return { id, side, name: String(id), ax: x, ay: y, a: side ? Math.PI : 0,
    troops, n: troops.length, stats: { good: 100, n: 100, fall: 0, de: 0 } };
}

function contact(a, b) {
  for (const s of a.troops.slice(0, 3)) { s.contactUnit = b.id; s.inContact = true; }
}

const main = unit(0, 0, 100, 100), enemy = unit(1, 1, 110, 100);
main.troops[99].st = 2;
main.stats.good--; main.stats.fall++;
contact(main, enemy);
for (const time of [0, .5, 1, 1.5]) updateCohesion([main, enemy], time, () => {});
assert.ok(!main.breakWave, '一人の逃走で隊全体が崩れた');

for (const s of main.troops.slice(0, 40)) s.m = .35;
for (const time of [2, 2.5, 3]) updateCohesion([main, enemy], time, () => {});
assert.equal(main.firstBreak.time, 3);
assert.equal(main.firstBreak.lost, 0);
const far = { x: main.breakWave.x + 100, y: main.breakWave.y };
assert.equal(underWave(far, main, 3), false);
assert.equal(underWave(far, main, 4), true);
for (const s of main.troops) { s.contactUnit = null; s.inContact = false; }
for (let time = 3.5; time <= 8; time += .5) updateCohesion([main, enemy], time, () => {});
assert.equal(main.breakWave, null, '敵と離れても残存部隊が持ち直せない');

const front = unit(0, 0, 100, 100), facing = unit(1, 1, 110, 100);
const wing = unit(2, 1, 100, 110), ally = unit(3, 0, 100, 125);
contact(facing, front); contact(wing, front);
updateCohesion([front, facing, wing, ally], 0, () => {});
assert.equal(front.positionLabel, '挟撃');
const unsupported = front.positionPressure;
contact(ally, wing);
updateCohesion([front, facing, wing, ally], .5, () => {});
assert.equal(front.positionLabel, '反包囲');
assert.ok(front.positionPressure < unsupported, '別働隊が接触しても包囲の圧力が変わらない');

const runner = { st: 2, m: .05, base: .8, nerve: 0, energy: 0, safe: 2, flee: 4 };
const group = {};
rally(runner, group, 2, false, 1);
assert.equal(runner.m, .05);
runner.energy = .5;
rally(runner, group, 1, false, 1);
rally(runner, group, 2, true, 1);
assert.equal(runner.m, .05, '孤立中または接敵中に回復した');
rally(runner, group, 2, false, 1);
assert.ok(runner.m > .05 && runner.nerve === 0 && runner.st === 2);
for (let i = 0; i < 30 && runner.st === 2; i++) rally(runner, group, 2, false, .1);
assert.equal(runner.st, 1);
assert.equal(group.rallied, 1);
console.log('少数の逃走・崩れの伝播と解除・反包囲・段階的な復帰を確認');
