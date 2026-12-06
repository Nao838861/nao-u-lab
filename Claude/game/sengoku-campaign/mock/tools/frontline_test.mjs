// 同じ世界座標の7区間で両軍の接触兵の位置を測る。全軍壊走後は集計しない。
import { fieldBattle, FIELD_PRESETS } from '../js/fieldscenarios.js';
import assert from 'node:assert/strict';

function sample(sim) {
  const bins = Array.from({ length: 7 }, () => [[], []]);
  for (const s of sim.soldiers) {
    if (s.st >= 2 || !s.inContact) continue;
    const i = Math.floor((s.y - sim.H / 2 + 105) / 30);
    if (bins[i]) bins[i][s.side].push(s.x);
  }
  return bins.map(sides => {
    if (sides.some(v => v.length < 2)) return null;
    const medians = sides.map(v => v.sort((a, b) => a-b)[Math.floor(v.length / 2)]);
    return ((medians[0] + medians[1]) / 2 - sim.W / 2) * .2;
  });
}

function centerOpen(sim, line) {
  const blue = sim.units[0], mid = sim.H / 2;
  if (blue.breakWave || line[1] === null || line[5] === null) return false;
  if (blue.troops.some(s => s.st < 2 && Math.abs(s.y - mid) < 15)) return false;
  const shoulder = (line[1] + line[5]) / 2;
  return sim.units[1].troops.some(s => s.st < 2 && Math.abs(s.y - mid) < 15 &&
    (s.x - sim.W / 2) * .2 < shoulder - 1.34);
}

// 欠測で切り、ある山（谷）の前後で実際に往復した短い方の距離を取る。
function backtrack(series) {
  let max = 0;
  for (let j = 1; j < series.length - 1; j++) {
    const x = series[j];
    if (x === null) continue;
    let leftMin = x, rightMin = x, leftMax = x, rightMax = x;
    for (let i = j - 1; i >= 0 && series[i] !== null; i--) {
      leftMin = Math.min(leftMin, series[i]); leftMax = Math.max(leftMax, series[i]);
    }
    for (let i = j + 1; i < series.length && series[i] !== null; i++) {
      rightMin = Math.min(rightMin, series[i]); rightMax = Math.max(rightMax, series[i]);
    }
    max = Math.max(max, x - Math.max(leftMin, rightMin), Math.min(leftMax, rightMax) - x);
  }
  return max;
}

for (const name of (process.argv[2] || 'frontEven,frontWornCenter').split(',')) {
  for (const seed of (process.argv[3] || '13057,823,97').split(',').map(Number)) {
    const sim = fieldBattle(FIELD_PRESETS[name], 1, seed);
    for (const u of sim.units) {
      assert.ok(u.troops.some(s => Math.abs(s.y - sim.H / 2) < 15), '開始時にすでに中央が空いている');
    }
    const rows = [];
    let gapSeconds = 0, longestGap = 0, contact = null, rout = null, measuringLine = true;
    for (let tick = 1; !sim.finished && sim.time < 60; tick++) {
      sim.step();
      if (contact === null && sim.units.some(u => u.stats.ties > 0)) contact = sim.time;
      const routed = sim.units.find(u => u.stats.n + u.stats.esc > 0 &&
        u.stats.fall + u.stats.esc >= .6 * (u.stats.n + u.stats.esc));
      if (routed) { rout = sim.time; break; }
      if (sim.units.some(u => u.stats.good < .6 * u.n)) measuringLine = false;
      if (measuringLine && tick % 30 === 0) {
        const line = sample(sim);
        rows.push({ time: Math.round(sim.time), line });
        gapSeconds = centerOpen(sim, line) ? gapSeconds + 1 : 0;
        longestGap = Math.max(gapSeconds, longestGap);
      }
    }
    let bend = 0;
    for (const { line } of rows) {
      if (line.every(x => x !== null)) {
        for (let k = 1; k < 6; k++) bend = Math.max(bend, Math.abs(line[k] - (line[0] + (line[6] - line[0]) * k / 6)));
      }
    }
    const reversal = Math.max(...Array.from({ length: 7 }, (_, k) => backtrack(rows.map(r => r.line[k]))));
    const splitAt = sim.units[0].firstSplit;
    const fromContact = contact != null && rout != null ? rout - contact : null;
    const afterSplit = splitAt != null && rout != null ? rout - splitAt : null;
    console.log(name, seed, { bendM: +bend.toFixed(2), reversalM: +reversal.toFixed(2), longestGap,
      splitAt: splitAt?.toFixed(1), contactToRout: fromContact?.toFixed(1), splitToRout: afterSplit?.toFixed(1) });
    if ([13057, 823, 97].includes(seed)) {
      if (name === 'frontEven') {
        assert.ok(bend > 2 && reversal > 1.3, '接触線が直線のまま、または一方向にしか動かない');
        assert.ok(fromContact > 19, '互角の隊が押し引きを続ける前に壊走した');
        // 崩れ始めた後も同じ側に立て直す余地があるかを、終局の勝者を参照せず確認する。
        const [a, b] = sim.units;
        const lead = Math.sign(a.stats.m - b.stats.m);
        while (!sim.finished && sim.time < rout + 3) sim.step();
        assert.ok(lead * (a.stats.m - b.stats.m) > .25, '敵が崩れた直後に優勢側の士気まで潰れた');
      } else if (name === 'frontWornCenter') {
        assert.ok(longestGap >= 2 && sim.units[0].firstSplit != null, '両翼が持ちこたえている間に中央が割れない');
        assert.ok(afterSplit > 7, '中央の分断がすぐに隊全体の壊走になった');
      }
    }
    if (process.env.FRONT_TRACE) for (const row of rows) console.log(row.time, row.line.map(x => x?.toFixed(1) ?? '-').join(' '));
  }
}
