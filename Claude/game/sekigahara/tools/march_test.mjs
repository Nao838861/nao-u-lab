import assert from 'node:assert/strict';
import { createMarch, stepMarch, marchPosition } from '../js/march.js';

const dt = 2;
function company(width, depth) {
  const u = { x: 0, z: 0, face: 180, moving: 0, status: 'hold' };
  const m = createMarch(u, width, depth);
  function step(dx, dz) {
    u.x += dx; u.z += dz; u.moving = Number(Boolean(dx || dz));
    stepMarch(m, u, dt);
    for (const p of m.points) assert.ok(Math.hypot(p.x - p.px, p.z - p.pz) <= 1.9 * dt + 1e-8);
  }
  return { u, m, step };
}

for (const [width, depth] of [[15, 35], [218, 280]]) {
  const { u, m, step } = company(width, depth);
  const initial = m.points.map(p => [p.x, p.z]);
  u.face = 0;
  step(0, 0);
  assert.ok(m.look[2] > m.look[0], '方向転換が後列へ遅れて伝わる');
  for (let i = 0; i < 100; i++) step(0, 0);
  assert.deepEqual(m.points.map(p => [p.x, p.z]), initial, '停止中の反転で持ち場が動かない');
  step(0, -2);
  assert.ok(Math.abs(m.points[4].vz) > Math.abs(m.points[0].vz), '出足に前後差がある');
  for (let i = 0; i < 100; i++) step(0, -2);
  assert.ok(Math.abs(m.axis) < 1e-8, '反対方向への行軍でも列を交換しない');
  let wingDifference = 0;
  for (let i = 0; i < 100; i++) {
    step(2, 0.01);
    const [left, right] = m.points.slice(4);
    wingDifference = Math.max(wingDifference, Math.abs(Math.hypot(left.vx, left.vz) - Math.hypot(right.vx, right.vz)));
    for (let j = 0; j < 2; j++) {
      const [a, b, c, d] = m.points.slice(2 * j);
      for (const [side, next] of [[a, c], [b, d]]) {
        for (const [l, r] of [[a, b], [c, d]]) {
          assert.ok((r.x-l.x)*(next.z-side.z) - (r.z-l.z)*(next.x-side.x) > 0, '旋回中も列が交差しない');
        }
      }
    }
  }
  assert.ok(wingDifference > 0.1, '旋回の内と外で歩速が変わる');
  const p = m.points[3];
  const [x, z] = marchPosition(m, width, 0, 0.5);
  assert.ok(Math.hypot(x - (p.x+p.px)/2, z - (p.z+p.pz)/2) < 1e-8);
  for (let i = 0; i < 200; i++) step(0, 0);
  assert.ok(m.points.every(p => Math.hypot(p.vx, p.vz) < 0.001), '停止後は後列も追いつく');
}
console.log('PASS 小隊・大部隊の停止反転、発進、折れ曲がり、歩速、列間隔、停止、描画補間');
