// 同じ交戦の入力を三通りに分岐させ、隊の旗ではなく接触した兵の位置を比べる。
import assert from 'node:assert/strict';
import { fieldBattle, FIELD_PRESETS } from '../js/fieldscenarios.js';
import { applyLabOrder } from '../js/laborders.js';
import { frontEffort } from '../js/fieldcohesion.js';

const fresh = { m: .85, nerve: .78, energy: .9, st: 0, swap: 0 };
assert.equal(frontEffort(fresh, 'press', 1), 1);
for (const changed of [{ m: .30 }, { nerve: .1 }, { energy: .08 }, { st: 2 }, { withdraw: true }]) {
  for (const intent of ['press', 'yield']) assert.ok(!frontEffort({ ...fresh, ...changed }, intent, 1));
}

function trial(seed, intent) {
  const sim = fieldBattle(FIELD_PRESETS.frontEven, 1, seed);
  sim.setAI(0, false);
  const unit = sim.units[0];
  applyLabOrder(sim, { kind: 'attack', id: 0, target: 1 });
  while (unit.stats.ties < 12 && sim.time < 30) sim.step();
  const front = unit.troops.filter(s => s.inContact);
  assert.ok(front.length >= 12);
  applyLabOrder(sim, { kind: 'front', id: 0, intent });
  applyLabOrder(sim, { kind: 'attack', id: 0, target: 1 });
  assert.equal(unit.cmd.frontOrder ?? 'normal', intent);
  for (let tick = 0; tick < 120; tick++) sim.step();
  const contact = sim.soldiers.filter(s => s.st < 2 && s.inContact).map(s => s.x).sort((a, b) => a - b);
  assert.ok(contact.length >= 24);
  assert.equal(unit.frontActing > 0, intent !== 'normal');
  const result = {
    meters: (contact[Math.floor(contact.length / 2)] - sim.W / 2) * .2,
    energy: front.reduce((sum, s) => sum + s.energy, 0) / front.length,
  };
  applyLabOrder(sim, { kind: 'front', id: 0, intent: 'normal' });
  assert.equal(unit.cmd.frontOrder, undefined);
  assert.equal(unit.cmd.target, 1);
  return result;
}

for (const seed of [13057, 823]) {
  const normal = trial(seed, 'normal'), press = trial(seed, 'press'), give = trial(seed, 'yield');
  assert.ok(press.meters > normal.meters + 1 && give.meters < normal.meters - 1);
  assert.ok(press.energy < normal.energy - .05);
  console.log({ seed, normal, press, give });
}
