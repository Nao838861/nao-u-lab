// node tools/field_training_test.mjs
import assert from 'node:assert/strict';
import { battle } from '../js/labcore.js';
import { abandonsField, rally } from '../js/fieldcohesion.js';

function contact(training) {
  const sim = battle('custom', {}, { cohesion: true, seed: 823 });
  const unit = sim.spawn('歩兵', 0, 300, 250, 1, 1, 'foot', 0, { training });
  const foe = sim.spawn('相手', 1, 307, 250, 1, 1);
  sim.setAI(0, false); sim.setAI(1, false);
  const s = unit.troops[0], enemy = foe.troops[0];
  s.cool = 100; enemy.cool = 0;
  const start = { hp: s.hp, mood: s.m, reserve: s.nerve };
  sim.refresh(); sim.step();
  return { ...start, moodLost: start.mood - s.m };
}
const low = contact(.12), normal = contact(.52), high = contact(.88);
assert.equal(low.hp, high.hp);
assert.equal(low.mood, high.mood);
assert.ok(low.reserve < normal.reserve && normal.reserve < high.reserve);
assert.ok(low.moodLost > normal.moodLost && normal.moodLost > high.moodLost);

const sheltered = { m: .28, localSupport: .8, localFlight: .05 };
const broken = { m: .16, localSupport: .05, localFlight: .45, witnessedLoss: .7, wave: true };
assert.equal(abandonsField(sheltered, .12), false);
assert.equal(abandonsField(broken, .12), true);
assert.equal(abandonsField(broken, .88), false);
assert.equal(abandonsField({ m: .02, localSupport: 0, localFlight: .95, witnessedLoss: 1, wave: true }, .88), true);

function secondsToReturn(training, leavingField) {
  const unit = { training };
  const s = { st: 2, scattered: true, leavingField, energy: .7, m: .25, base: .83, nerve: 0, safe: 5, flee: 5 };
  for (let tick = 1; tick <= 300; tick++) {
    rally(s, unit, 3, false, 1/30, 3);
    if (s.st < 2) return tick / 30;
  }
  return Infinity;
}
assert.ok(secondsToReturn(.12, false) < Infinity);
assert.ok(secondsToReturn(.88, false) < secondsToReturn(.12, false));
assert.equal(secondsToReturn(.12, true), Infinity);
console.log({ low, normal, high, supportedReturn: [.12, .52, .88].map(t => secondsToReturn(t, false)) });
