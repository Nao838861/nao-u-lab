import assert from 'node:assert/strict';
import { battle } from '../js/labcore.js';

// 味方歩兵のそばで壊走。共同の退路を取る一隊と、同じ隊の仲間がいない一騎を比較する。
for (const n of [24, 1]) {
  const sim = battle('custom', {}, { cohesion: true, seed: 823 });
  const horse = sim.spawn('騎兵', 0, 400, 330, n, 6, 'horse', 0);
  horse.retreat = [-1, 0];
  const foot = sim.spawn('歩兵', 0, 458, 302, 48, 8);
  foot.stay = true;
  sim.spawn('遠方の相手', 1, 915, 185, 24, 5);
  sim.setAI(1, false);
  for (const s of horse.troops) { s.x += 110; s.st = 2; s.m = .32; s.nerve = 0; }
  const starts = horse.troops.map(s => s.x);
  let assembled = false, released = false;
  const returns = new Set();
  sim.refresh();
  for (let i = 0; i < 1700 && !sim.finished; i++) {
    sim.step();
    if (horse.mountedAssembly) {
      assembled = true;
      assert.equal(horse.cmd.k, 'move');
    } else if (assembled) released = true;
    for (const [index, s] of horse.troops.entries()) if (s.st < 2 && !returns.has(s.id)) {
      assert.ok(starts[index] - s.x > 90, '退避距離を取ってから復帰');
      returns.add(s.id);
    }
    if (released || horse.stats.esc === n) break;
  }
  if (n === 1) {
    assert.equal(returns.size, 0);
    assert.equal(horse.stats.esc, 1);
  } else {
    assert.ok(assembled && released, 'まとまってからCPUが通常の行動を再開');
    assert.ok(returns.size >= n / 2);
  }
}
console.log('騎兵の退避・集合後の復帰・孤立時の離脱を確認');
