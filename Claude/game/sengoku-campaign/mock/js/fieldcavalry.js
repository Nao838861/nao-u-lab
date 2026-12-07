// 野戦の騎兵は、崩れた場所から自軍側へ退き、走路上で仲間と落ち着けたときに復帰する。
export function startMountedFlight(s, u) {
  const [rx, ry] = u.retreat || [s.side ? 1 : -1, 0];
  const home = (u.mountedHome.x - s.x) * rx + (u.mountedHome.y - s.y) * ry;
  const distance = Math.max(125, Math.min(250, home + 30));
  s.mountedFlight = { x: s.x + distance * rx, y: s.y + distance * ry, rx, ry, waited: 0 };
}

// 退路のすぐ前にいる味方歩兵だけを見る。列の端に近い側へ寄り、同じ隊の騎兵同士は分けない。
export function avoidFoot(point, s, otherUnit, dx, dy) {
  const ahead = dx * point.rx + dy * point.ry;
  const across = dy * point.rx - dx * point.ry;
  if (ahead <= 0 || Math.abs(across) > 12) return 0;
  const side = Math.sign((s.y - otherUnit.ay) * point.rx - (s.x - otherUnit.ax) * point.ry) || 1;
  return side * (1 - Math.abs(across) / 13);
}

export function settleMounted(s, u, neighbors, danger, dt) {
  const point = s.mountedFlight;
  const close = Math.hypot(point.x - s.x, point.y - s.y) < 32;
  if (danger || !close || s.leavingField || u.retiring) {
    if (close) startMountedFlight(s, u);
    point.waited = 0;
    return false;
  }
  point.waited += dt;
  const canForm = neighbors > 0;
  if (!canForm && point.waited > 4) startMountedFlight(s, u);
  return canForm && s.safe >= 1.5 && point.waited >= 1;
}

// 自動操作の隊も、生き残った数騎の位置を隊の位置とみなして突撃を続けない。
export function regroupMountedUnit(u, time, order, w, h) {
  if (u.retiring) return true;
  if ((u.rallied && u.stats.n < u.n * .25) ||
      (u.abandoned > u.n * .5 && u.stats.good <= u.n * .4)) {
    u.retiring = u.retreat || [u.side ? 1 : -1, 0];
    u.reset = null; u.mountedAssembly = null;
    order(u.id, 'move', u.ax + u.retiring[0] * w, u.ay + u.retiring[1] * h);
    return true;
  }
  if (!u.mountedAssembly) {
    if (u.stats.fall < Math.max(3, u.stats.n * .35)) return false;
    let x = 0, y = 0, count = 0;
    for (const s of u.troops) if (s.st === 2 && s.mountedFlight && !s.leavingField) {
      x += s.mountedFlight.x; y += s.mountedFlight.y; count++;
    }
    if (!count) return false;
    u.mountedAssembly = { x: x / count, y: y / count, settledAt: null };
    u.reset = null;
    order(u.id, 'move', x / count, y / count);
  }
  const point = u.mountedAssembly;
  let ready = 0;
  for (const s of u.troops) {
    if (s.st < 2 && !s.withdraw && s.energy > .35 && Math.hypot(s.x - point.x, s.y - point.y) < 110) ready++;
  }
  if (ready >= Math.max(1, Math.ceil(u.stats.n * .5)) && !u.stats.ties) {
    point.settledAt ??= time;
    if (time - point.settledAt >= 2) { u.mountedAssembly = null; return false; }
  } else point.settledAt = null;
  return true;
}
