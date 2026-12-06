// 表示用の単精度転送形式。戦闘エンジン内の位置・能力値は丸めない。
export const FIELD_STRIDE = 9;

export function packFieldFrame(sim, buffer, seen) {
  const dst = new Float32Array(buffer);
  let i = 0;
  for (const s of sim.soldiers) {
    dst[i++] = s.x; dst[i++] = s.y; dst[i++] = s.vx; dst[i++] = s.vy;
    dst[i++] = s.m; dst[i++] = s.energy; dst[i++] = s.nerve; dst[i++] = s.flash;
    dst[i++] = s.st | (s.fatal ? 8 : 0) | (s.engaged ? 16 : 0) | (s.regrouping ? 32 : 0) | (s.chasing ? 64 : 0);
  }
  const units = sim.units.map(u => ({
    ax: u.ax, ay: u.ay, a: u.a, cmd: { k: u.cmd.k, target: u.cmd.target, frontOrder: u.cmd.frontOrder }, frontActing: u.frontActing, ready: u.ready,
    reset: !!u.reset, mountedAssembly: !!u.mountedAssembly, retiring: !!u.retiring, releasedAt: u.releasedAt, firstBreak: u.firstBreak, rallied: u.rallied,
    breakWave: !!u.breakWave, reengaged: u.reengaged, pursuing: u.pursuing, facingRout: u.facingRout, relieving: u.relieving, positionLabel: u.positionLabel, stats: u.stats,
  }));
  function fresh(list) {
    const items = list.filter(e => !seen.has(e));
    for (const e of items) seen.add(e);
    return items;
  }
  return { buffer, units, time: sim.time, finished: sim.finished, stats: sim.stats(),
    impacts: fresh(sim.impacts), shots: fresh(sim.shots), log: fresh(sim.log) };
}

export function readFieldFrame(sim, frame) {
  const src = new Float32Array(frame.buffer);
  let i = 0;
  for (const s of sim.soldiers) {
    s.x = src[i++]; s.y = src[i++]; s.vx = src[i++]; s.vy = src[i++];
    s.m = src[i++]; s.energy = src[i++]; s.nerve = src[i++]; s.flash = src[i++];
    const flags = src[i++]; s.st = flags & 7; s.fatal = !!(flags & 8); s.engaged = !!(flags & 16);
    s.regrouping = !!(flags & 32); s.chasing = !!(flags & 64);
  }
  frame.units.forEach((u, index) => Object.assign(sim.units[index], u));
}
