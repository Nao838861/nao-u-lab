// 隊列の足取り。左右の列の前・中・後を地上で歩かせ、その間に各兵の持ち場を取る。
// 時間はゲーム内秒、位置は地表のメートル。視点・再生倍率・表示人数には依存しない。
const angleDelta = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const bodyAngle = (face) => Math.PI - face * Math.PI / 180;

export function createMarch(u, width, depth) {
  const yaw = bodyAngle(u.face), c = Math.cos(yaw), s = Math.sin(yaw);
  const points = [];
  for (const lz of [-depth, 0, depth]) for (const lx of [-width, width]) {
    const x = u.x + c * lx + s * lz, z = u.z - s * lx + c * lz;
    points.push({ lx, lz, x, z, px: x, pz: z, vx: 0, vz: 0, pvx: 0, pvz: 0 });
  }
  return { width, depth, points, axis: yaw, x: u.x, z: u.z,
    look: [yaw, yaw, yaw], prevLook: [yaw, yaw, yaw], spread: 1, prevSpread: 1 };
}

export function stepMarch(m, u, dt) {
  const dx = u.x - m.x, dz = u.z - m.z;
  m.x = u.x; m.z = u.z;
  if (u.moving && (dx || dz)) {
    // 反転時はその場で振り向ける。前後の兵に陣の反対側まで横切らせない。
    const turn = Math.atan2(dx, dz) - m.axis;
    const nearest = Math.atan2(Math.sin(2 * turn), Math.cos(2 * turn)) / 2;
    const maxTurn = 0.75 * Math.hypot(dx, dz) / Math.hypot(m.depth, m.width);
    m.axis += Math.max(-maxTurn, Math.min(maxTurn, nearest));
  }
  const c = Math.cos(m.axis), s = Math.sin(m.axis);
  const want = bodyAngle(u.face);
  // 奥行きがあるほど後方への伝達に時間がかかる。停止後も後列は間を詰める。
  const signalTime = Math.min(30, m.depth / 6);
  const stride = (u.status === 'rout' ? 2.4 : 1.9) * dt;
  for (let row = 0; row < 3; row++) {
    const response = -Math.expm1(-dt / (2 + (2 - row) * signalTime / 2));
    m.prevLook[row] = m.look[row];
    m.look[row] += angleDelta(want - m.look[row]) * response;
    for (let i = row * 2; i < row * 2 + 2; i++) {
      const p = m.points[i];
      const ex = u.x + c * p.lx + s * p.lz - p.x, ez = u.z - s * p.lx + c * p.lz - p.z;
      const k = Math.min(response, stride / (Math.hypot(ex, ez) || 1));
      p.px = p.x; p.pz = p.z; p.pvx = p.vx; p.pvz = p.vz;
      p.x += ex * k; p.z += ez * k;
      p.vx = ex * k / dt; p.vz = ez * k / dt;
    }
  }
  m.prevSpread = m.spread;
  const spread = u.order?.type === 'fallBack' ? 1.3 : u.status === 'rout' || u.status === 'gone' ? 2.6 : 1;
  m.spread += (spread - m.spread) * -Math.expm1(-dt / 65);
}

// GPU と同じ補間で本陣の名札と倒れた位置を求める。
export function marchPosition(m, lx, lz, a) {
  const col = (lx / m.width + 1) / 2, row = lz / m.depth + 1;
  const band = row < 1 ? 0 : 1, t = row - band;
  let x = 0, z = 0;
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const p = m.points[2 * (band + j) + i], w = (j ? t : 1 - t) * (i ? col : 1 - col);
    x += w * (p.px + (p.x - p.px) * a);
    z += w * (p.pz + (p.z - p.pz) * a);
  }
  return [x, z];
}
