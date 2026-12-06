// UI と Worker のどちらでも、命令は実験室の同じ入口から渡す。
export function applyLabOrder(sim, { kind, id, target, x, y }) {
  const u = sim.units[id];
  switch (kind) {
    case 'move':
      sim.order(id, 'move', x, y);
      break;
    case 'attack':
      if (u.type === 'horse' && !u.wedge) sim.wedge(id, true);
      sim.order(id, u.type === 'horse' ? 'charge' : 'attack', 0, 0, target);
      break;
    case 'stop':
      u.x = u.ax; u.y = u.ay;
      sim.order(id, 'hold', u.ax, u.ay);
      break;
    case 'brace': {
      const foes = sim.units.filter(v => v.side !== u.side && v.stats.good);
      const distance = v => Math.hypot(u.ax - v.ax, u.ay - v.ay);
      const foe = foes.reduce((best, v) => !best || distance(v) < distance(best) ? v : best, null);
      sim.order(id, 'brace', foe?.ax ?? u.ax + Math.cos(u.a) * 50, foe?.ay ?? u.ay + Math.sin(u.a) * 50);
      break;
    }
  }
}
