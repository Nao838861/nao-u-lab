// 盤上の状態を固定し、孤立した一人の逃走、列の崩れ、再結集を別々に確かめる。
import assert from 'node:assert/strict';
import { updateCohesion, rally, visibleMorale, moraleEdge, seesRelief, injuryFactor } from '../js/fieldcohesion.js';
import { battle } from '../js/labcore.js';

// 隣の列や後詰は止まったまま、詰まった列にだけ小さな後退が伝わる。
{
  const sim = battle('custom', {}, { cohesion: true });
  const u = sim.spawn('歩兵', 0, 250, 250, 35, 7);
  sim.spawn('待機', 1, 900, 250, 35, 7);
  sim.setAI(0, false); sim.setAI(1, false); sim.refresh();
  const step = ticks => { for (let i = 0; i < ticks; i++) sim.step(); };
  step(30);
  const front = u.troops[3], behind = u.troops[10], next = u.troops[17], far = u.troops[7];
  const start = [behind.x, next.x, far.x];
  front.d -= .53; front.x -= .53 * 6.7;
  step(30);
  const first = start[0] - behind.x, second = start[1] - next.x;
  assert.ok(first > 1 && second > .05 && second < first);
  assert.equal(far.x, start[2]);
  sim.order(u.id, 'move', 380, 250);
  step(180);
  assert.ok(u.troops.some(s => Math.abs(s.y - u.y - s.l * 6.7) > 1.5));
  step(250);
  const stopped = u.troops.map(s => [s.x, s.y]);
  step(60);
  assert.ok(u.troops.every((s, i) => Math.hypot(s.x - stopped[i][0], s.y - stopped[i][1]) < .01));
}

assert.equal(visibleMorale({st: 2, m: .35}), 0);
assert.equal(visibleMorale({st: 2, m: .35, regrouping: true}), .35);
assert.equal(moraleEdge(.75, .2, 0), 0);
assert.ok(moraleEdge(.75, .4, 2) > 0);
assert.equal(moraleEdge(.35, .7, 2), 0);
const edge = moraleEdge(.75, .4, 2);
assert.ok(edge > 0);
assert.equal(moraleEdge(.2, 1.5, 2), -edge);

function unit(id, side, x, y) {
  const troops = Array.from({ length: 100 }, (_, i) => ({
    x: x + i % 10, y: y + Math.floor(i / 10), st: 0, m: .8, nerve: .8,
  }));
  return { id, side, name: String(id), ax: x, ay: y, a: side ? Math.PI : 0,
    troops, n: troops.length, stats: { good: 100, n: 100, fall: 0, de: 0 } };
}

function contact(a, b) {
  for (const s of a.troops.slice(0, 3)) { s.contactUnit = b.id; s.inContact = true; }
}

const main = unit(0, 0, 100, 100), enemy = unit(1, 1, 110, 100);
main.troops[99].st = 2;
main.stats.good--; main.stats.fall++;
contact(main, enemy);
for (const time of [0, .5, 1, 1.5]) updateCohesion([main, enemy], time, () => {});
assert.ok(!main.breakWave, '一人の逃走で隊全体が崩れた');

for (const s of main.troops.slice(0, 40)) s.m = .35;
for (let time = 2; time <= 6; time += .5) updateCohesion([main, enemy], time, () => {});
assert.ok(!main.breakWave, '過半の兵に余力がある隊が最初の動揺ですぐ総崩れになった');
for (let time = 6.5; time <= 15; time += .5) updateCohesion([main, enemy], time, () => {});
const onset = main.firstBreak.time;
assert.ok(onset > 6 && onset <= 15);
assert.equal(main.firstBreak.lost, 0);
assert.ok(injuryFactor(.25) > injuryFactor(.75));
const exhausted = unit(0, 0, 100, 100);
contact(exhausted, enemy);
for (const s of exhausted.troops) s.m = .35;
for (const time of [0, .5, 1]) updateCohesion([exhausted, enemy], time, () => {});
assert.ok(exhausted.breakWave, '隊全体が動揺しても崩れが広がらない');
for (const s of main.troops) { s.contactUnit = null; s.inContact = false; }
for (let time = 15.5; time <= 20; time += .5) updateCohesion([main, enemy], time, () => {});
assert.equal(main.breakWave, null, '敵と離れても残存部隊が持ち直せない');

const front = unit(0, 0, 100, 100), facing = unit(1, 1, 110, 100);
const wing = unit(2, 1, 100, 110), ally = unit(3, 0, 100, 125);
contact(facing, front); contact(wing, front);
updateCohesion([front, facing, wing, ally], 0, () => {});
assert.equal(front.positionLabel, '挟撃を受ける');
contact(ally, wing);
updateCohesion([front, facing, wing, ally], .5, () => {});
assert.equal(front.positionLabel, '挟撃を受ける', '隊間の接触だけで近くの兵に救援を配らない');
assert.ok(seesRelief({x:0,y:0,side:0}, {x:0,y:7}, {x:6,y:8,side:0,st:0}));
assert.ok(!seesRelief({x:0,y:0,side:0}, {x:0,y:7}, {x:0,y:1,side:0,st:0}));
front.troops[0].localRelief = front.troops[1].localRelief = true;
updateCohesion([front, facing, wing, ally], 1, () => {});
assert.equal(front.positionLabel, '側面に味方の救援');

const runner = { st: 2, m: .05, base: .8, nerve: 0, energy: 0, safe: 2, flee: 4 };
const group = {};
rally(runner, group, 2, false, 1);
assert.equal(runner.m, .05);
runner.energy = .5;
rally(runner, group, 1, false, 1);
rally(runner, group, 2, true, 1);
assert.equal(runner.m, .05, '孤立中または接敵中に回復した');
rally(runner, group, 2, false, 1);
assert.ok(runner.m > .05 && runner.nerve === 0 && runner.st === 2);
for (let i = 0; i < 30 && runner.st === 2; i++) rally(runner, group, 2, false, .1);
assert.equal(runner.st, 1);
assert.equal(group.rallied, 1);

// 壊走兵と別部隊を同じ場所に置き、実際の近傍走査で受け入れ条件を確認する。
function shelterProbe(hostBroken) {
  const sim = battle('custom', {}, { cohesion: true });
  const front = sim.spawn('先陣', 0, 300, 250, 8, 4);
  const host = sim.spawn('後詰', 0, 288, 250, 30, 10);
  sim.spawn('相手', 1, 850, 250, 20, 5);
  sim.setAI(0, false); sim.setAI(1, false);
  front.breakWave = { x: 300, y: 250, time: 0 };
  if (hostBroken) for (const s of host.troops) Object.assign(s, { st: 2, m: .12, nerve: 0, scattered: true });
  for (const s of front.troops) Object.assign(s, { st: 2, scattered: true, m: .12, nerve: 0, energy: .16 });
  sim.refresh();
  for (let i = 0; i < 135; i++) sim.step();
  return front;
}
const sheltered = shelterProbe(false);
assert.ok(sheltered.troops.some(s => s.returnedToLine && !s.wave));
assert.equal(shelterProbe(true).rallied || 0, 0, '崩れている別部隊が壊走兵を受け入れた');

// 旧来の逃走時間を越えても、退路の横にいる味方に歩いて合流できる。
function checkReturnRoute(side, hasHost) {
  const sim = battle('custom', {}, { cohesion: true });
  const rear = side ? 1 : -1;
  const front = sim.spawn('先陣', side, 550, 250, 1, 1);
  front.retreat = [rear, 0];
  front.breakWave = { x: 550, y: 250, time: 0 };
  const s = front.troops[0];
  Object.assign(s, { st: 2, m: .12, nerve: 0, energy: .16, flee: 24 });
  if (hasHost) sim.spawn('後詰', side, 550 + rear * 90, 335, 30, 6);
  sim.spawn('相手', 1 - side, 550 - rear * 300, 250, 20, 5);
  sim.setAI(0, false); sim.setAI(1, false); sim.refresh();
  let turned = false;
  const startY = s.y;
  while (s.st === 2 && sim.time < 60) {
    sim.step();
    if (s.regrouping && s.y > startY + 30) turned = true;
  }
  if (hasHost) {
    assert.ok(turned && s.returnedToLine && s.st === 1, '退路を外れて後詰に合流できない');
    assert.equal(front.rallied, 1);
  } else {
    assert.equal(s.st, 4);
    assert.ok(side ? s.x > sim.W - 91 : s.x < 91, '退路の途中で離脱扱いになった');
  }
}
for (const side of [0, 1]) for (const hasHost of [false, true]) checkReturnRoute(side, hasHost);

// 逃げ始めて最初の半秒。横の後列が近ければ進路を変え、敵が迫ればその場で中断する。
for (const side of [0, 1]) for (const interrupted of [false, true]) {
  const sim = battle('custom', {}, { cohesion: true });
  const rear = side ? 1 : -1;
  const front = sim.spawn('先陣', side, 510, 250, 1, 1);
  front.retreat = [rear, 0];
  sim.spawn('後列', side, 510 + rear * 14, 300, 16, 4);
  const foe = sim.spawn('相手', 1 - side, 510 - rear * 200, 250, 1, 1);
  sim.setAI(0, false); sim.setAI(1, false);
  const s = front.troops[0];
  Object.assign(s, { st: 2, m: .12, nerve: 0, energy: .3 });
  sim.refresh();
  for (let i = 0; i < 24; i++) sim.step();
  assert.ok(s.st === 2 && s.regrouping && s.y > 250, '横に後列があるのに退路を直進した');
  if (interrupted) {
    Object.assign(foe.troops[0], { x: s.x + 5, y: s.y });
    sim.step();
    assert.ok(s.st === 2 && !s.regrouping && !s.rallyPoint, '敵が追いついても古い合流地点へ進んだ');
  } else {
    while (s.st === 2 && sim.time < 5) {
      assert.ok((s.x - 510) * rear < 25, '戻れる後列を通り過ぎて5m以上後退した');
      sim.step();
    }
    assert.ok(s.returnedToLine && s.st === 1, '安全な後列へ着いても復帰できない');
  }
}
const straggler = { st: 2, scattered: true, m: .12, base: .82, nerve: 0, energy: .8, safe: 5 };
const broken = { breakWave: { time: 1, x: 0, y: 0 } };
rally(straggler, broken, 5, false, 1.5, 2);
rally(straggler, broken, 5, true, .1, 2);
rally(straggler, broken, 5, false, 1.5, 2);
assert.equal(straggler.m, .12, '敵に中断された休息を持ち越した');
// 全員が逃走した直後にも攻撃命令が有効で、近くの兵だけが陣形を離れて戻る。
for (const order of ['attack', 'charge', 'hold', 'brace']) {
  const sim = battle('custom', {}, { cohesion: true });
  const u = sim.spawn('味方', 0, 300, 220, 10, 5, 'foot', Math.PI / 2);
  const foe = sim.spawn('相手', 1, 319, 220, 10, 5);
  foe.retreat = [1, 0];
  for (const s of foe.troops) Object.assign(s, { st: 2, nerve: 0, m: .15 });
  sim.setAI(0, order === 'attack'); sim.setAI(1, false); sim.refresh();
  sim.order(u.id, order, u.ax, u.ay, foe.id);
  const start = u.ax;
  let peak = 0, distance = 0;
  for (let tick = 0; tick < 600 && !sim.finished; tick++) {
    sim.step();
    peak = Math.max(peak, u.pursuing);
    distance = Math.max(distance, u.ax - start);
    if (tick === 30 && order === 'charge') sim.order(u.id, 'hold', u.ax, u.ay);
    if (tick > 30 && order === 'charge') assert.equal(u.pursuing, 0, '停止後も追撃が続いた');
    if (order === 'attack' && tick === 200) {
      const running = foe.troops.filter(s => s.st === 2 && !s.regrouping);
      assert.ok(running.length && !foe.stats.good && !u.pursuing && u.facingRout);
      const x = running.reduce((sum, s) => sum + s.x, 0) / running.length;
      const y = running.reduce((sum, s) => sum + s.y, 0) / running.length;
      const expected = Math.atan2(y - u.ay, x - u.ax);
      assert.ok(Math.cos(u.a - expected) > .99, '追撃を終えた隊が逃走兵の方を向いていない');
    }
    if (tick > 30 && order !== 'attack') assert.ok(!u.facingRout, '停止・構えを追撃の向きで上書きした');
  }
  if (order === 'attack') {
    assert.ok(peak > 0 && distance > 50, '隊の表示だけ変わり、逃げる敵を追っていない');
    assert.ok(Math.abs(u.ax - start) < 5, '敵が遠ざかっても元の列に戻らない');
  } else if (order === 'charge') assert.ok(peak > 0);
  else assert.equal(peak, 0, '待機・構えの命令を破って追撃した');
}
// 前の一人が下がる間に真後ろの兵が横へよけ、斜め後ろの一人が前を引き受ける。
for (const ready of [true, false]) {
  const sim = battle('custom', {}, { cohesion: true });
  const line = sim.spawn('列', 0, 350, 250, 3, 3);
  sim.spawn('相手', 1, 365, 250, 1, 1);
  sim.setAI(0, false); sim.setAI(1, false);
  const [tired, guide, replacement] = line.troops;
  for (const [s, d, l, energy] of [[tired, 1, 0, .18], [guide, 0, 0, .25], [replacement, -1, 1, ready ? .95 : .25]])
    Object.assign(s, { d, l, energy, x: line.x + d*6.7, y: line.y + l*6.7 });
  Object.assign(tired, { withdraw: true, withdrawAt: 0, withdrawOriginX: tired.x, withdrawOriginY: tired.y, m: .35 });
  sim.refresh();
  for (let tick = 0; tick < 42; tick++) sim.step();
  if (!ready) {
    assert.equal(line.rearAssists || 0, 0, '後列に余力がないのに交代した');
    continue;
  }
  assert.equal(line.rearAssists, 1);
  assert.equal(line.relieving, 1);
  assert.ok(guide.y < 246 && replacement.x > guide.x + 4 && tired.x < guide.x - 4,
    '通路を空けて前後を入れ替わる動きが座標に現れない');
  let recovered = false;
  for (let tick = 42; tick < 200; tick++) {
    sim.step();
    recovered ||= tired.st < 2 && !tired.withdraw && tired.energy > .55 && tired.m > .52;
  }
  assert.ok(recovered,
    '交代して後ろへ下がった本人が回復できない');
}
console.log('崩れ・復帰・追撃と、後列が退路を空けて交代する動きを確認');
