// 通常の縦列交代で下がれなかった兵を、近くの後列二人が受け入れる。
const duration = 1.8;

export function arrangeRearRelief(u, time, near, rearBlocked) {
  if (u.type !== 'foot' || u.cmd.k === 'move') return 0;
  const dx = Math.cos(u.a), dy = Math.sin(u.a);
  let exchanges = 0;
  for (const tired of u.troops) {
    if (tired.st >= 2 || !tired.inContact || !(tired.withdraw || tired.reliefBlocked) ||
        tired.nextSwap > time || tired.fillUntil > time || rearBlocked(tired, u)) continue;
    let guide, fresh, guideCost = Infinity, freshCost = Infinity;
    let busy = false;
    near(tired, 24, other => {
      if (other.u !== u.id || other.st >= 2) return;
      const x = other.x - tired.x, y = other.y - tired.y;
      // 空けている通路の隣では次の組が待つ。離れた区間は独立して交代できる。
      if (other.relief && other.swap > time && x*x + y*y < 18*18) busy = true;
      if (other.st !== 0 || other.inContact || other.withdraw || other.nextSwap > time ||
          other.fillUntil > time || other.d >= tired.d) return;
      const back = -(x * dx + y * dy), side = Math.abs(y * dx - x * dy);
      if (back < 3 || x*x + y*y > 24*24) return;
      if (side < 4.5) {
        const cost = back + side;
        if (cost < guideCost) { guide = other; guideCost = cost; }
      } else if (side < 13 && other.energy > .65 && other.m > .5 && other.nerve > .4) {
        const cost = back + side;
        if (cost < freshCost) { fresh = other; freshCost = cost; }
      }
    });
    if (busy || !guide || !fresh || rearBlocked(fresh, u) || rearBlocked(guide, u)) continue;

    const side = (fresh.y - tired.y)*dx - (fresh.x - tired.x)*dy > 0 ? -1 : 1;
    const reserve = (s, role, x, y) => {
      s.relief = { role, x, y, side };
      s.swap = time + duration;
      s.nextSwap = s.swap + 5;
    };
    reserve(guide, 'guide', guide.x, guide.y);
    reserve(fresh, 'advance', tired.x, tired.y);
    reserve(tired, 'rest', fresh.x, fresh.y);
    [tired.d, fresh.d] = [fresh.d, tired.d];
    [tired.l, fresh.l] = [fresh.l, tired.l];
    tired.reliefBlocked = false;
    exchanges++;
  }
  u.rearAssists = (u.rearAssists || 0) + exchanges;
  return exchanges;
}

export function reliefOffset(s, time) {
  const phase = 1 - (s.swap - time) / duration;
  return s.relief.side * (s.relief.role === 'guide' ? 7 : s.relief.role === 'rest' ? 3 : -3)
    * Math.sin(Math.PI * phase);
}
