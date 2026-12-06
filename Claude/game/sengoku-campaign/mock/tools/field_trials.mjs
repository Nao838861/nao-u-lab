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
    const routWindows = sim.units.map(() => ({}));
    const positions = sim.units.map(() => new Set());
    for (const u of sim.units) sizes[u.side] += u.n;
    while (!sim.finished && sim.time < 300) {
      sim.step();
      if (!steadyAt34 && sim.time >= 34) steadyAt34 = sim.units.map(u => u.stats.good);
      for (const u of sim.units) {
        const record = routWindows[u.id], q = u.stats;
        if (u.positionLabel) positions[u.id].add(u.positionLabel);
        const leaving = (q.fall + q.esc) / Math.max(1, u.n - q.de);
        if (record.t20 == null && leaving >= .2) { record.t20 = +sim.time.toFixed(1); record.loss20 = q.de; }
        if (record.t60 == null && leaving >= .6) record.t60 = +sim.time.toFixed(1);
        if (u.stats.ties && firstContact[u.side] === null) firstContact[u.side] = sim.time;
        if (u.stats.ties && !atContact[u.id]) atContact[u.id] = { time: +sim.time.toFixed(1), energy: +(u.troops.reduce((s, t) => s + t.energy, 0) / u.n).toFixed(2) };
      }
    }
    const st = sim.stats();
    const lost = st.deaths.map((n, i) => n + st.wounded[i]);
    const active = [0, 0];
    // 人数が多いほど欠員や二重計上を見落としやすいので、終局で一人ずつ確認する。
    for (let side = 0; side < 2; side++) {
      const alive = sim.soldiers.filter(s => s.side === side && s.st < 3).length;
      assert.equal(alive + lost[side] + st.escaped[side], sizes[side]);
      active[side] = sim.units.filter(u => u.side === side).reduce((sum, u) => sum + u.stats.good, 0);
    }
    console.log(JSON.stringify({ name, scale, seed, sizes, win: st.decision, finished: st.finished,
      time: +sim.time.toFixed(1), lost, escaped: st.escaped, rotations: st.rotations, atContact,
      steadyAt34, release: sim.units.map(u => u.releasedAt == null ? null : +u.releasedAt.toFixed(1)),
      routWindows, breaks: sim.units.map(u => u.firstBreak), rallied: sim.units.map(u => u.rallied || 0),
      positions: positions.map(set => [...set]), reengaged: sim.units.map(u => u.reengaged || 0),
      meanRallySeconds: sim.units.map(u => u.rallied ? +(u.rallySeconds / u.rallied).toFixed(1) : null) }));
    assert.ok(firstContact.every(t => t !== null), '両軍の接触を確認できない');
    assert.ok(sim.finished, '上限までに終局しなかった');
    assert.equal(st.decision, active[0] ? 0 : active[1] ? 1 : -1, '戦場に残った人数と勝敗が不一致');
    for (const u of sim.units) {
      assert.ok((u.reengaged || 0) <= (u.rallied || 0), '復帰していない兵が再接触に数えられた');
      if (u.firstBreak) assert.ok(u.firstBreak.lost <= u.stats.de, '崩れた後に死傷者が減った');
    }
    if (name === 'wearyMarch') assert.ok(atContact[0].energy < atContact[1].energy, '接触時に行軍疲労の差が消失');
    if (name === 'relief') assert.ok(atContact[1].energy < atContact[3].energy, '交代隊到着時に休養の差が消失');
    if (scale === 1 && seed === 13057 && (name === 'rallyNear' || name === 'rallyFar')) {
      const front = sim.units[0];
      assert.ok(front.firstBreak && routWindows[0].t60, '先陣が集団で壊走する場面を再現できない');
      assert.equal((front.rallied || 0) > 0, name === 'rallyNear', '後詰の位置と先陣の再集結が対応していない');
      assert.equal((front.reengaged || 0) > 0, name === 'rallyNear', '再集結した先陣の再交戦を確認できない');
    }
    for (const u of sim.units.filter(u => u.waitUntil)) {
      assert.ok(u.releasedAt != null, '後詰の初動がない');
      assert.ok(u.releasedAt >= u.waitUntil || atContact[u.id]?.time <= u.releasedAt + .05, '接敵前の後詰が早発');
    }
  }
}
