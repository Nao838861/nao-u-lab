// 例: node tools/field_trials.mjs sekigaharaEarly,sekigaharaLate 1 13057,823,97
import assert from 'node:assert/strict';
import { FIELD_PRESETS, fieldBattle } from '../js/fieldscenarios.js';

const [names = 'big,wearyMarch,ancient,okehazamaReady,okehazama,sekigaharaEarly,sekigaharaLate,relief', size = '1', seeds = '13057'] = process.argv.slice(2);
const scale = Number(size);
const rallyTimes = {};
assert.ok([.5, 1, 2].includes(scale), '兵数倍率は0.5・1・2');
for (const name of names.split(',')) {
  assert.ok(Object.hasOwn(FIELD_PRESETS, name), '未登録の場面 ' + name);
  for (const raw of seeds.split(',')) {
    const seed = Number(raw);
    assert.ok(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, '乱数の初期値が不正');
    const sim = fieldBattle(FIELD_PRESETS[name], scale, seed);
    const sizes = [0, 0], atContact = [], firstContact = [null, null];
    const fled = new Uint8Array(sim.soldiers.length), everFled = [0, 0], peakFleeing = [0, 0];
    let steadyAt34 = null;
    let quarterBack = null;
    const routWindows = sim.units.map(() => ({}));
    const positions = sim.units.map(() => new Set());
    for (const u of sim.units) sizes[u.side] += u.n;
    if (name === 'cannae') {
      assert.deepEqual(sizes, [5000 * scale, 7600 * scale]);
      const horse = [0, 0];
      for (const u of sim.units) if (u.type === 'horse') horse[u.side] += u.n;
      assert.deepEqual(horse, [1000 * scale, 600 * scale]);
      assert.ok(sim.soldiers.every(s => s.x > 91 && s.x < sim.W - 91 && s.y > 40 && s.y < sim.H - 40),
        '配置が初めから離脱線にかかっている');
    }
    while (!sim.finished && sim.time < 300) {
      sim.step();
      const fleeing = [0, 0];
      for (const s of sim.soldiers) if (s.st === 2) {
        if (!fled[s.id]) { fled[s.id] = 1; everFled[s.side]++; }
        if (!s.regrouping) fleeing[s.side]++;
      }
      for (const side of [0, 1]) peakFleeing[side] = Math.max(peakFleeing[side], fleeing[side]);
      if (name === 'rallyNear' || name === 'rallyFar') {
        const front = sim.units[0];
        if (front.firstBreak && quarterBack === null &&
            front.troops.filter(s => s.recoveredWave).length >= front.n / 4) quarterBack = sim.time;
      }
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
    for (const s of sim.soldiers) if (s.st === 4)
      assert.ok(s.x < 91 || s.x > sim.W - 91 || s.y < 40 || s.y > sim.H - 40,
        '野戦の内側で時間経過だけによる離脱が発生');
    // 人数が多いほど欠員や二重計上を見落としやすいので、終局で一人ずつ確認する。
    for (let side = 0; side < 2; side++) {
      const alive = sim.soldiers.filter(s => s.side === side && s.st < 3).length;
      assert.equal(alive + lost[side] + st.escaped[side], sizes[side]);
      active[side] = sim.units.filter(u => u.side === side).reduce((sum, u) => sum + u.stats.good, 0);
    }
    console.log(JSON.stringify({ name, scale, seed, sizes, win: st.decision, finished: st.finished,
      time: +sim.time.toFixed(1), lost, everFled, peakFleeing, escaped: st.escaped, rotations: st.rotations, atContact,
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
      if (name === 'rallyNear') {
        assert.ok(quarterBack !== null && front.reengaged > 0, '後方の味方に合流した先陣が戦線に戻れない');
      }
      rallyTimes[name] = quarterBack ?? Infinity;
      console.log(name, '先陣の4分の1が再集結した時刻', quarterBack?.toFixed(1) ?? '未到達');
    }
    for (const u of sim.units.filter(u => u.waitUntil)) {
      assert.ok(u.releasedAt != null, '後詰の初動がない');
      assert.ok(u.releasedAt >= u.waitUntil || atContact[u.id]?.time <= u.releasedAt + .05, '接敵前の後詰が早発');
    }
  }
}
if ('rallyNear' in rallyTimes && 'rallyFar' in rallyTimes)
  assert.ok(rallyTimes.rallyNear < rallyTimes.rallyFar, '後詰が近くても早く合流できない');
