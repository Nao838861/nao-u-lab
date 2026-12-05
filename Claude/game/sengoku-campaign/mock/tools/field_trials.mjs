// 例: node tools/field_trials.mjs sekigaharaEarly,sekigaharaLate 1 13057,823,97
import assert from 'node:assert/strict';
import { FIELD_PRESETS, fieldBattle } from '../js/fieldscenarios.js';

const [names = 'big,wearyMarch,ancient,okehazamaReady,okehazama,sekigaharaEarly,sekigaharaLate,relief', size = '1', seeds = '13057'] = process.argv.slice(2);
const scale = Number(size);
assert.ok([.5, 1, 2].includes(scale), '兵数倍率は0.5・1・2');
for (const name of names.split(',')) {
  assert.ok(Object.hasOwn(FIELD_PRESETS, name), '未登録の場面 ' + name);
  for (const raw of seeds.split(',')) {
    const seed = Number(raw);
    assert.ok(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, '乱数の初期値が不正');
    const sim = fieldBattle(FIELD_PRESETS[name], scale, seed);
    const sizes = [0, 0], atContact = [], firstContact = [null, null];
    let steadyAt34 = null;
    for (const u of sim.units) sizes[u.side] += u.n;
    while (!sim.finished && sim.time < 300) {
      sim.step();
      if (!steadyAt34 && sim.time >= 34) steadyAt34 = sim.units.map(u => u.stats.good);
      for (const u of sim.units) {
        if (u.stats.ties && firstContact[u.side] === null) firstContact[u.side] = sim.time;
        if (u.stats.ties && !atContact[u.id]) atContact[u.id] = { time: +sim.time.toFixed(1), energy: +(u.troops.reduce((s, t) => s + t.energy, 0) / u.n).toFixed(2) };
      }
    }
    const st = sim.stats();
    const lost = st.deaths.map((n, i) => n + st.wounded[i]);
    // 人数が多いほど欠員や二重計上を見落としやすいので、終局で一人ずつ確認する。
    for (let side = 0; side < 2; side++) {
      const alive = sim.soldiers.filter(s => s.side === side && s.st < 3).length;
      assert.equal(alive + lost[side] + st.escaped[side], sizes[side]);
    }
    console.log(JSON.stringify({ name, scale, seed, sizes, win: st.decision, finished: st.finished,
      time: +sim.time.toFixed(1), lost, escaped: st.escaped, rotations: st.rotations, atContact,
      steadyAt34, release: sim.units.map(u => u.releasedAt == null ? null : +u.releasedAt.toFixed(1)) }));
    assert.ok(firstContact.every(t => t !== null), '両軍の接触を確認できない');
    assert.ok(sim.finished, '上限までに終局しなかった');
    if (name === 'wearyMarch') assert.ok(atContact[0].energy < atContact[1].energy, '接触時に行軍疲労の差が消失');
    if (name === 'relief') assert.ok(atContact[1].energy < atContact[3].energy, '交代隊到着時に休養の差が消失');
    for (const u of sim.units.filter(u => u.waitUntil)) {
      assert.ok(u.releasedAt != null, '後詰の初動がない');
      assert.ok(u.releasedAt >= u.waitUntil || atContact[u.id]?.time <= u.releasedAt + .05, '接敵前の後詰が早発');
    }
  }
}
