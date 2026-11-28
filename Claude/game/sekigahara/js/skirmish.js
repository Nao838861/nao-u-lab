// 2秒刻みの小合戦。描画・実時間・カメラから独立した組単位のモデル。
export const Skirmish = (() => {
  const dt = 2, end = 240, mark = { x: -22, z: 8 };
  const slots = [
    ['左先手', 'yari', -22, 8], ['左中', 'yari', -7, 8], ['右中', 'yari', 8, 8], ['右先手', 'yari', 23, 8],
    ['鉄砲', 'teppo', -9, 22], ['弓', 'yumi', 10, 22], ['騎馬', 'kiba', 32, 28],
    ['控え槍', 'yari', -32, 35], ['旗本', 'yari', 1, 40], ['小荷駄', 'nimotsu', 16, 46],
  ];
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  function create() {
    const companies = ['W', 'E'].map((side, sideIndex) => {
      const groups = slots.map(([name, type, sx, sz], i) => {
        const homeX = sideIndex && i === 1 ? -16 : sx;
        const homeZ = sideIndex ? -sz - (i < 2 ? 3 : 18) : sz;
        return { id: sideIndex * 10 + i, slot: i, side, name, type, homeX, homeZ,
          x: homeX, z: homeZ, px: homeX, pz: homeZ, olderX: homeX, olderZ: homeZ, goalX: homeX, goalZ: homeZ,
          // 後退先を戦列と分けて、戻る組と交代する組に別の通路を与える。
          rallyX: sx + (sx < 0 ? -8 : 8), rallyZ: sideIndex ? -40 : 34,
          width: type === 'kiba' ? 12 : 10.8, depth: type === 'kiba' ? 9 : 7.2,
          yaw: sideIndex ? 0 : Math.PI, prevYaw: sideIndex ? 0 : Math.PI,
          n: 40, lost: 0, carry: 0, cohesion: 1, fatigue: 0, morale: 1,
          phase: 'hold', phaseAt: 0, bad: 0, quiet: 0, readyAt: 0, contacts: [], opponent: null,
          deployed: false, returns: 0 };
      });
      return { side, groups, command: 'hold' };
    });
    return { t: 0, companies, groups: companies.flatMap(c => c.groups), orders: [],
      events: [], control: null, held: { W: 0, E: 0 }, finished: false };
  }
  function record(s, g, what) {
    s.events.push({ t: s.t, group: g.id, what });
  }
  function phase(s, g, next) {
    if (g.phase === next) return;
    g.phase = next; g.phaseAt = s.t; g.bad = 0; g.quiet = 0;
    if (['fall', 'rally', 'return', 'rout', 'away'].includes(next)) record(s, g, next);
  }
  function reserve(s) {
    if (s.finished || s.orders.length) return false;
    s.orders.push({ t: s.t, arrives: s.t + 6 });
    record(s, s.companies[0].groups[7], 'order');
    return true;
  }
  const active = g => g.n > 0 && g.phase !== 'away';
  const yielding = g => ['fall', 'rally', 'rout', 'away'].includes(g.phase);
  function setGoals(s, g) {
    const dir = g.side === 'W' ? -1 : 1;
    if (g.phase === 'rout') { g.goalX = g.rallyX; g.goalZ = -dir * 65; return; }
    if (g.phase === 'fall' || g.phase === 'rally') { g.goalX = g.rallyX; g.goalZ = g.rallyZ; return; }
    g.goalX = g.homeX; g.goalZ = g.homeZ;
    if (g.side === 'W') {
      if (g.deployed) { g.goalX = mark.x - 6; g.goalZ = mark.z; }
      if (g.slot === 0 && g.returns && s.companies[0].groups[7].deployed) g.goalX += 5;
    } else if (g.slot < 6) {
      g.goalX = g.slot === 1 ? -17 : g.homeX;
      g.goalZ = g.slot < 4 ? 19 : -4;
    }
  }

  // 32mセルから、実際の幅・奥行き間の間隔で候補を選ぶ。各対は一度だけ。
  function nearby(groups, visit) {
    const cells = new Map();
    for (const g of groups) {
      if (!active(g)) continue;
      const ix = Math.floor(g.x / 32), iz = Math.floor(g.z / 32);
      for (let z = iz - 1; z <= iz + 1; z++) for (let x = ix - 1; x <= ix + 1; x++) {
        const bucket = cells.get(x + ',' + z);
        if (bucket) for (const b of bucket) visit(b, g);
      }
      const key = ix + ',' + iz;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(g);
    }
  }
  function canReform(g) { return g.quiet >= 20 && g.cohesion > 0.67 && g.fatigue < 0.60; }
  function step(s) {
    if (s.finished) return;
    s.t += dt;
    const groups = s.groups, deltas = groups.map(() => ({ damage: 0, stress: 0, dx: 0, dz: 0 }));
    const west = s.companies[0], reserves = west.groups[7];
    if (s.orders[0]?.arrives === s.t) {
      west.command = 'reinforce'; reserves.deployed = true; record(s, reserves, 'received');
    }
    for (const g of groups) {
      g.olderX = g.px; g.olderZ = g.pz;
      g.px = g.x; g.pz = g.z; g.prevYaw = g.yaw; g.contacts = []; g.opponent = null;
    }
    const distance = (a, b) => Math.hypot(a.x-b.x, a.z-b.z);
    nearby(groups, (a, b) => {
      const dx = b.x-a.x, dz = b.z-a.z;
      const ox = (a.width+b.width)/2 - Math.abs(dx), oz = (a.depth+b.depth)/2 - Math.abs(dz);
      if (a.side !== b.side) {
        if (ox > 0 && oz >= -1.6) {
          a.contacts.push({ id: b.id, width: ox }); b.contacts.push({ id: a.id, width: ox });
        }
        for (const [g, target] of [[a,b],[b,a]]) {
          if (g.type !== 'teppo' && g.type !== 'yumi') continue;
          const gap = distance(g,target);
          if (gap < (g.type === 'teppo' ? 29 : 26) &&
              (g.opponent === null || gap < distance(g,groups[g.opponent]))) g.opponent = target.id;
        }
      }
      // 接触面の押し戻し。完全に重なった場合もID順で向きを決める。
      if (ox > 0 && oz > 0) {
        const alongX = ox < oz, axis = alongX ? 'dx' : 'dz';
        const push = Math.sign((alongX ? dx : dz) || 1) * Math.min(1.5, (alongX ? ox : oz) * 0.48);
        deltas[a.id][axis] -= push; deltas[b.id][axis] += push;
      }
    });
    for (const g of groups) {
      if (!active(g) || yielding(g) || g.type === 'nimotsu') continue;
      const strength = (g.n / 40) * (0.35 + 0.65*g.cohesion) * (1 - 0.45*g.fatigue);
      const frontage = g.contacts.reduce((w, c) => w+c.width, 0);
      for (const c of g.contacts) {
        const share = c.width / Math.max(g.width * 0.6, frontage);
        const d = deltas[c.id];
        d.damage += 0.20 * strength * share * dt;
        d.stress += 0.026 * strength * share * dt;
      }
      if (g.opponent !== null && s.t >= g.readyAt) {
        const d = deltas[g.opponent];
        d.damage += strength * (g.type === 'teppo' ? 0.95 : 0.54);
        d.stress += strength * 0.045; g.readyAt = s.t + (g.type === 'teppo' ? 12 : 8);
      }
    }
    for (const g of groups) {
      if (!active(g)) continue;
      const d = deltas[g.id], engaged = g.contacts.length > 0, underPressure = engaged || d.stress > 0;
      g.carry += d.damage;
      const loss = Math.min(g.n, Math.floor(g.carry)); g.carry -= loss; g.n -= loss; g.lost += loss;
      g.morale = clamp(g.morale - loss*0.024, 0, 1);
      g.cohesion = clamp(g.cohesion - d.stress + (!underPressure && g.phase !== 'fall' ? dt * 0.014 : 0), 0, 1);
      g.fatigue = clamp(g.fatigue + (engaged ? 0.005 : g.phase === 'rally' ? -0.014 : -0.002) * dt, 0, 1);
      if (!g.n) { phase(s,g,'away'); continue; }
      if (g.morale < 0.36) phase(s,g,'rout');
      if (!yielding(g)) {
        g.bad = g.cohesion < 0.38 ? g.bad + dt : 0;
        if (g.bad >= 6) phase(s,g,'fall');
      }
      setGoals(s,g);
      const dx = g.goalX-g.x, dz = g.goalZ-g.z, dist = Math.hypot(dx,dz);
      const pace = (g.type === 'kiba' ? 1.35 : 0.92) * (1-0.30*g.fatigue);
      const travel = Math.min(dist, pace * dt) * (engaged && !yielding(g) ? 0.12 : 1);
      let vx = d.dx + (dist ? dx / dist * travel : 0), vz = d.dz + (dist ? dz / dist * travel : 0);
      const limit = Math.min(1, 1.65*dt / (Math.hypot(vx,vz) || 1));
      vx *= limit; vz *= limit; g.x += vx; g.z += vz;
      const facing = Math.hypot(vx,vz) > 0.30 && (!engaged || yielding(g)) ? Math.atan2(vx,vz) : g.side === 'W' ? Math.PI : 0;
      g.yaw += clamp(Math.atan2(Math.sin(facing-g.yaw),Math.cos(facing-g.yaw)), -0.70, 0.70);
      const arrived = Math.hypot(g.goalX-g.x, g.goalZ-g.z) < 2.5;
      if (g.phase === 'rout') { if (arrived) phase(s,g,'away'); continue; }
      if (g.phase === 'fall' && arrived) phase(s,g,'rally');
      if (g.phase === 'rally') {
        g.quiet = arrived && !underPressure ? g.quiet + dt : 0;
        if (canReform(g)) {
          g.returns++; phase(s,g,'return');
        }
      } else if (!yielding(g) && (g.phase !== 'return' || engaged || arrived)) {
        phase(s,g,engaged ? 'contact' : arrived ? 'hold' : 'march');
      }
    }
    const atMark = groups.filter(g => active(g) && !yielding(g) && distance(g,mark) <= 9);
    const w = atMark.some(g => g.side==='W'), e = atMark.some(g => g.side==='E');
    s.control = w && e ? 'both' : w ? 'W' : e ? 'E' : null;
    if (s.control === 'W' || s.control === 'E') s.held[s.control] += dt;
    s.finished = s.t >= end;
  }
  return { create, step, reserve, dt, end, mark, canReform };
})();
