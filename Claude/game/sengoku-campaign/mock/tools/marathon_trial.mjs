// 例: node tools/marathon_trial.mjs marathon 13057
// 戦況を観測するだけで、隊への命令やシミュレーションの状態は変更しない。
import assert from 'node:assert/strict';
import { fieldBattle, FIELD_PRESETS } from '../js/fieldscenarios.js';

const [name = 'marathon', rawSeed = '13057'] = process.argv.slice(2);
assert.ok(['marathon', 'marathonAuto'].includes(name));
const sim = fieldBattle(FIELD_PRESETS[name], 1, Number(rawSeed));
const blue = sim.units.filter(u => !u.side), red = sim.units.filter(u => u.side);
for (const side of [blue, red]) assert.equal(side.reduce((sum, u) => sum + u.n, 0), 3000);
for (const u of sim.units) {
  const expected = name === 'marathon' ? (u.n >= 1000 ? 52 : 60) : Math.round(Math.sqrt(u.n * 3.2));
  assert.equal(u.troops.filter(s => s.d === u.troops[0].d).length, expected);
  const front = u.troops[0].x;
  assert.ok(Math.abs(Math.abs(front - sim.W / 2) - 170) < 1e-6, '隊列の深さで出発線がずれた');
}
const lanes = blue.map((u, i) => ({ units: [u, red[i]], y: u.ay, front: null }));
const halfWidth = Math.abs(lanes[1].y - lanes[0].y) / 2;

// 各区間の前寄りにいる兵（前から4分の1）の座標。離脱と隣の区間の追走を除く。
function front(u, y) {
  const xs = u.troops.filter(s => s.st < 2 && Math.abs(s.y - y) < halfWidth)
    .map(s => s.x).sort((a, b) => a - b);
  if (xs.length < u.n * .25) return null;
  return xs[Math.floor((xs.length - 1) * (u.side ? .25 : .75))];
}

let moraleRun = 0, longestMorale = 0, pushRun = 0, longestPush = 0, at100;
const wingContact = new Set();
// 一度の逃走から復帰までを一件とし、横の味方へ合流した距離は後退幅に含めない。
const retreat = new Map(), returns = [[], []];
function observeRetreats() {
  for (const s of sim.soldiers) {
    const run = retreat.get(s.id);
    if (s.st === 2) {
      if (!run) retreat.set(s.id, { x: s.x, start: sim.time, depth: 0 });
      else run.depth = Math.max(run.depth, (s.x - run.x) * (s.side ? .2 : -.2));
    } else if (run) {
      if (s.st < 2) returns[s.side].push({ depth: run.depth, seconds: 4 * (sim.time - run.start) });
      retreat.delete(s.id);
    }
  }
}
function median(records, key) {
  if (!records.length) return null;
  const sorted = records.map(r => r[key]).sort((a, b) => a - b);
  const mid = (sorted.length - 1) / 2;
  return +((sorted[Math.floor(mid)] + sorted[Math.ceil(mid)]) / 2).toFixed(1);
}
for (let tick = 1; !sim.finished && sim.time < 300; tick++) {
  sim.step();
  observeRetreats();
  if (tick % 15) continue; // ゲーム内2秒ごと（内部刻みは1/30秒、時計は4倍）
  const samples = lanes.map((lane, i) => {
    const { units, y } = lane;
    const leader = i === 1 ? 1 : 0;
    const x = front(units[leader], y);
    if (lane.front == null && units[leader].troops.some(s =>
      s.st < 2 && s.inContact && s.contactUnit === units[1 - leader].id)) lane.front = x;
    const advance = x == null || lane.front == null ? null
      : (x - lane.front) * (leader ? -.2 : .2);
    const m = units.map(u => u.stats.m);
    const present = units.every(u => u.stats.n >= u.n / 4);
    const ahead = lane.front != null && present && m[leader] - m[1 - leader] >= .15;
    return { m: m.map(v => Math.round(v * 100)), advance, ahead };
  });
  for (const wing of [blue[0], blue[2]]) {
    if (wing.troops.some(s => s.st < 2 && s.inContact && s.contactUnit === red[1].id))
      wingContact.add(wing.id);
  }
  const leading = samples.every(s => s.ahead);
  moraleRun = leading ? moraleRun + 2 : 0;
  pushRun = leading && samples.every(s => s.advance > 1) ? pushRun + 2 : 0;
  longestMorale = Math.max(longestMorale, moraleRun);
  longestPush = Math.max(longestPush, pushRun);
  if (tick === 750) at100 = samples.map(s => s.m);
}
assert.ok(sim.finished, '終局に達していない');
assert.ok(lanes.every(lane => lane.front != null), '正面の三組が出会っていない');
console.log(JSON.stringify({ name, seed: Number(rawSeed), moraleAt100: at100,
  moraleSeconds: Math.max(0, longestMorale - 2), advanceSeconds: Math.max(0, longestPush - 2),
  wingsMeetingCenter: wingContact.size, decision: sim.stats().decision,
  returns: returns.map(r => ({ count: r.length, medianRearwardM: median(r, 'depth'),
    medianGameSeconds: median(r, 'seconds') })) }));
