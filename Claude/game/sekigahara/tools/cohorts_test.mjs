// 本戦と同じ入口で規模を上げる。経過時間は参考値、合否には使わない。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { performance } from 'node:perf_hooks';
import { UNITS } from '../js/units.js';
import { createSim, prepare, setOrder, stepSim, T_END } from '../js/sim.js';
import { DEFAULT_OPTS, PARAMS, makeBrain, retarget } from '../js/scenario.js';

const map = JSON.parse(fs.readFileSync(new URL('../data/dem.json', import.meta.url)));
const xz = (lon, lat) => [
  ((lon - (map.east + map.west) / 2) / (map.east - map.west)) * map.meters_x,
  (((map.north + map.south) / 2 - lat) / (map.north - map.south)) * map.meters_y,
];
const bounds = { hx: map.meters_x / 2, hz: map.meters_y / 2 };
const make = (units, project = xz) => prepare(createSim(units, project, PARAMS, bounds));
const total = (list) => list.reduce((sum, u) => sum + u.n, 0);

function audit(s, initial) {
  let casualties = 0;
  for (const u of s.units) {
    assert.equal(u.n, total(u.cohorts), u.id);
    casualties += u.killed;
    for (const g of u.cohorts) {
      assert.equal(g.company.unit, u);
      assert.ok(Number.isInteger(g.n) && g.n >= 0 && g.n <= g.cap);
      assert.ok(Number.isFinite(g.x + g.z + g.rankYaw));
    }
  }
  assert.equal(total(s.units) + casualties, initial);
  assert.equal(
    s.cohorts.reduce((sum, g) => sum + g.lost, 0),
    casualties,
  );
}

const smallDefs = ['fukushima', 'konishi'].map((id, i) => ({
  ...UNITS.find((u) => u.id === id),
  lon: i * 160,
  lat: 0,
  face: i ? 270 : 90,
  n: 400,
}));
const small = make(smallDefs, (x, z) => [x, z]);
assert.equal(small.cohorts.length, 20);
const [marching] = small.units;
const still = marching.cohorts.map((g) => [g.x, g.z, g.rankYaw]);
marching.homeFace += 90;
for (let i = 0; i < 30; i++) stepSim(small, () => {});
assert.deepEqual(
  marching.cohorts.map((g) => [g.x, g.z, g.rankYaw]),
  still,
  '静止時の向き変更で組を旋回させない',
);
setOrder(small, 'fukushima', { type: 'attack', target: 'konishi' });
for (let i = 0; i < 480; i++) {
  stepSim(small, () => {});
  for (const g of small.cohorts) assert.ok(Math.hypot(g.x - g.px, g.z - g.pz) <= 5.001);
}
audit(small, 800);
assert.ok(small.cohorts.some((g) => g.lost > 0) && small.cohorts.some((g) => g.lost === 0));
console.log('400人 対 400人 ／ 20組・接触位置での損耗・移動上限');

function opening() {
  const s = make(UNITS.filter((u) => ['ukita', 'fukushima'].includes(u.id)));
  setOrder(s, 'fukushima', { type: 'attack', target: 'ukita' });
  const initial = total(s.units);
  const rejoined = new Set();
  while (s.t < 10 * 3600) {
    stepSim(s, () => {});
    for (const g of s.cohorts) if (g.returns && g.phase === 'contact') rejoined.add(g.id);
    if (s.t % 600 === 0) audit(s, initial);
  }
  assert.equal(initial, 23000);
  assert.equal(s.byId.ukita.parts.length, 6);
  assert.ok(rejoined.size > 0);
  assert.ok(s.cohorts.some((g) => g.lost === 0));
  assert.ok(s.companies.some((c) => c.orderAt > 0));
  return {
    rejoined: rejoined.size,
    companies: s.companies.length,
    state: s.cohorts.map((g) => [g.n, g.x, g.z, g.phase, g.cohesion, g.fatigue, g.returns]),
  };
}
const medium = opening();
assert.deepEqual(medium, opening(), '同じ命令で全組の再生結果が一致');
console.log(
  `宇喜多 対 福島 ／ ${medium.companies}隊・${medium.state.length}組・${medium.rejoined}組が再集合後に再交戦`,
);

for (const kobaya of ['history', 'early', 'neutral', 'west']) {
  const s = make(UNITS),
    brain = makeBrain({ ...DEFAULT_OPTS, kobaya });
  s.retarget = retarget;
  const initial = total(s.units),
    durations = [];
  assert.equal(initial, 170168);
  assert.equal(s.cohorts.filter((g) => g.n).length, 4241);
  // 勝負が日没近くに決まった分岐でも、戦後の解説から終了まで進める。
  while (!s.over && s.t < T_END + 7200) {
    const start = performance.now();
    stepSim(s, brain);
    durations.push(performance.now() - start);
    if (s.t % 600 === 0) audit(s, initial);
  }
  assert.ok(s.over && s.result);
  audit(s, initial);
  if (kobaya === 'history') {
    assert.ok(s.flags.suteCount > 0 && s.byId.gamo.cohorts.length === 0);
    assert.equal(s.byId.gamo.originalCohorts[0].company.unit, s.byId.ishida);
  }
  durations.sort((a, b) => a - b);
  console.log(
    `全軍 ${kobaya} ／ 勝敗 ${s.result.winner}・${durations.length}刻み・更新中央値 ${durations[Math.floor(durations.length / 2)].toFixed(2)} ms・95%点 ${durations[Math.floor(durations.length * 0.95)].toFixed(2)} ms`,
  );
}
