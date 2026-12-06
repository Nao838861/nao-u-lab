// 少数側の初手だけを変えた比較。通常画面の命令と同じ入力で再現する。
import assert from 'node:assert/strict';
import { FIELD_PRESETS, fieldBattle } from '../js/fieldscenarios.js';

const pairs = [
  ['outnumberAdvance', 'outnumber', sim => {
    const u = sim.units[0];
    u.x = u.ax; u.y = u.ay;
    sim.order(u.id, 'hold', u.ax, u.ay);
  }],
  ['wingTrialWait', 'wingTrialJoin', sim => {
    sim.order(1, 'attack', 0, 0, 4);
    sim.order(2, 'attack', 0, 0, 5);
  }],
  ['bannockburnHold', 'bannockburnBrace', sim => {
    const foe = sim.units[1];
    sim.order(0, 'brace', foe.ax, foe.ay);
  }],
];

function finish(sim) {
  sim.setAI(0, false);
  // 局所的な退却と再集合を繰り返す試合にも決着までの時間を与える。
  while (!sim.finished && sim.time < 360) sim.step();
  assert.ok(sim.finished, '未決着');
  const { decision, escaped, wounded, deaths } = sim.stats();
  return { decision, escaped, wounded, deaths };
}

let underdogWins = 0;
for (const [before, after, issueOrder] of pairs) {
  const baseline = fieldBattle(FIELD_PRESETS[before]), replay = fieldBattle(FIELD_PRESETS[after]);
  assert.equal(FIELD_PRESETS[before].compare, after);
  assert.equal(FIELD_PRESETS[after].compare, before);
  assert.deepEqual(baseline.soldiers, replay.soldiers, '兵の初期位置・状態が異なる');
  const counts = [0, 0];
  for (const u of baseline.units) counts[u.side] += u.n;
  assert.ok(counts[0] < counts[1], '操作側が数的に劣勢であること');
  const initialOrder = finish(baseline), changedOrder = finish(replay);
  assert.notDeepEqual(initialOrder, changedOrder, '初手を変更しても両隊の戦果が同じ');
  const manual = fieldBattle(FIELD_PRESETS[before]);
  issueOrder(manual);
  assert.equal(finish(manual).decision, changedOrder.decision, '初手を手動で変更しても同じ勝敗を再現できること');
  if (changedOrder.decision === 0) underdogWins++;
  const result = state => ['双方退却', '蒼勝利', '朱勝利'][state.decision + 1];
  console.log(before + ' → ' + after, counts.join(' 対 '), result(initialOrder), '→', result(changedOrder));
}
assert.ok(underdogWins > 0, '少数側が勝てる例がない');
