// 大きな隊の野戦用。実際に接触した兵の押し引きと、隊列のつながりから生じる動揺を扱う。
const CELL = 52;

// 近くで実際に示した動きから、相手がまだ持ちこたえているかを判断する。
export function visibleMorale(s) {
  if (s.st === 2 && !s.regrouping) return 0;
  return s.withdraw ? .65 * s.m : s.m;
}

export function moraleEdge(ownMood, foeSum, foeMass) {
  return foeMass ? (ownMood - foeSum / foeMass) * foeMass / (foeMass + 1) : 0;
}

// すでに当たった一撃だけに適用する。隊の平均士気や所属隊の位置判定は参照しない。
export function injuryFactor(mood) {
  return 1 + .55 * Math.max(0, (.65 - mood) / .65);
}

export function seesRelief(s, enemy, ally) {
  if (!ally || ally === s || ally.side !== s.side || ally.st >= 2) return false;
  const ax = ally.x - enemy.x, ay = ally.y - enemy.y;
  const sx = s.x - enemy.x, sy = s.y - enemy.y;
  const distance = Math.hypot(ax, ay);
  return distance > 0 && distance < 12 && ax*sx + ay*sy < .35 * distance * Math.hypot(sx, sy);
}

function splitShare(troops) {
  const linkCell = 14; // 横隊の兵間隔は6.7。数列ぶん空いた切れ目を検出する。
  const cells = new Map();
  for (const s of troops) if (s.st < 2) {
    const key = Math.floor(s.x / linkCell) + 4096 * Math.floor(s.y / linkCell);
    cells.set(key, (cells.get(key) || 0) + 1);
  }
  let total = 0, largest = 0, second = 0;
  for (const key of [...cells.keys()]) {
    if (!cells.has(key)) continue;
    const queue = [key];
    let size = 0;
    while (queue.length) {
      const k = queue.pop(), count = cells.get(k);
      if (!count) continue;
      cells.delete(k);
      size += count;
      for (const offset of [-4097,-4096,-4095,-1,1,4095,4096,4097]) {
        if (cells.has(k + offset)) queue.push(k + offset);
      }
    }
    if (size > largest) { second = largest; largest = size; }
    else second = Math.max(second, size);
    total += size;
  }
  return total ? second / total : 0;
}

function direction(from, to) {
  const dx = to.ax - from.ax, dy = to.ay - from.ay;
  const length = Math.hypot(dx, dy) || 1;
  return [dx / length, dy / length];
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];

// 正面で交戦できる兵が、その場で命令に応じられる度合い。
export function frontEffort(s, order, time) {
  if (!order || s.st >= 2 || s.withdraw || s.swap > time || s.stun > 0) return 0;
  const ready = Math.max(0, Math.min(1, (s.m - .36) / .32, (s.nerve - .12) / .40, (s.energy - .12) / .48));
  return order === 'press' ? ready : order === 'yield' ? -ready : 0;
}

// 双方が接触距離を保ったまま、力の差に応じて接触点そのものを移動させる。
export function pushFront(s, u, enemy, enemyUnit, dt, time) {
  const contest = enemy?.type === 'foot' && s.st < 2 && !s.withdraw && s.swap <= time &&
    u.cmd.k !== 'move' && Math.cos(u.a - enemyUnit.a) < -.5;
  let drive = 0;
  if (contest) {
    const own = u.cmd.k, other = enemyUnit.cmd.k;
    const mobility = own === 'brace' || other === 'brace' ? .15 : own === 'hold' || other === 'hold' ? .35 : 1;
    drive = mobility * Math.max(-14, Math.min(14, (s.frontForce - enemy.frontForce) * 18));
    // 譲る兵は自分で一歩下がる。相手も退いている場合や待機中なら、その場を追わせない。
    const giving = Math.min(0, s.frontEffort || 0);
    drive += 7 * giving;
    if (!giving && own === 'attack') drive -= 7 * Math.min(0, enemy.frontEffort || 0);
  }
  s.pushSpeed += (drive - s.pushSpeed) * dt * (contest ? 1.8 : 4);
  return contest ? s.pushSpeed : 0;
}

export function updateCohesion(units, time, note) {
  const links = units.map(() => new Map());
  for (const u of units) {
    for (const s of u.troops) if (s.st < 2 && s.contactUnit != null) {
      links[u.id].set(s.contactUnit, (links[u.id].get(s.contactUnit) || 0) + 1);
      links[s.contactUnit].set(u.id, (links[s.contactUnit].get(u.id) || 0) + 1);
    }
  }
  const foes = units.map(u => [...links[u.id]].filter(([id, n]) => n >= 2 && units[id].stats.good > 0).map(([id]) => units[id]));
  for (const u of units) {
    const live = u.stats.n, enemies = foes[u.id];
    if (!live) continue;
    const bearings = enemies.map(v => direction(u, v)), front = [Math.cos(u.a), Math.sin(u.a)];
    const cross = bearings.some((v, i) => bearings.slice(i + 1).some(w => dot(v, w) < .35));
    const flank = bearings.some(v => dot(v, front) < .45);
    const disconnected = enemies.length > 0 && splitShare(u.troops) > .16;
    u.splitTime = disconnected ? (u.splitTime || 0) + .5 : 0;
    const split = u.splitTime >= 1;
    if (split && u.firstSplit == null) {
      u.firstSplit = time;
      note(u.name + 'の隊列が分断された', [u.ax, u.ay]);
    }
    let shaken = 0, holding = 0, impact = 0, relieved = 0, weak = null, edgeSum = 0, witnesses = 0;
    for (const s of u.troops) if (s.st < 2) {
      if (s.m < .43 || (s.withdraw && s.nerve < .38)) shaken++;
      if (!s.withdraw && s.m >= .50 && s.nerve >= .45) holding++;
      if (s.impactUntil > time || s.breachThreat > .4) impact++;
      if (s.localRelief) relieved++;
      if (s.inContact && (!weak || s.nerve < weak.nerve)) weak = s;
      if (s.inContact) { edgeSum += s.moraleEdge || 0; witnesses++; }
    }
    const shock = impact >= Math.max(2, u.stats.good * .015);
    const wrap = cross && bearings.length >= 3;
    const relief = relieved >= 2;
    u.positionLabel = relief ? '側面に味方の救援' : wrap ? '包囲を受ける' : cross ? '挟撃を受ける' : flank ? '側背から接敵' : split ? '分断' : shock ? '突撃の衝撃' : '';
    if (relief && u.firstReliefAt == null) {
      u.firstReliefAt = time;
      note(u.name + 'の側面で味方が敵を引き受けた', [u.ax, u.ay]);
    }
    // 個々の後退を観戦表示と指揮用に集計する。判定を兵の士気には戻さない。
    const flight = u.stats.fall / live;
    const strain = shaken / live + 1.7 * flight + .55 * (u.stats.de / u.n);
    const frontEdge = edgeSum / Math.max(1, witnesses);
    const unstable = enemies.length && (shaken + u.stats.fall) / live > .075 && strain > .37 && frontEdge < .06;
    u.unsteadyTime = Math.max(0, (u.unsteadyTime || 0) + (unstable ? .5 : -1));
    // 踏みとどまる兵が多い間は、長く動揺が続いてから隊の崩れとして記録する。
    const endurance = 1.5 + 10 * holding / live;
    if (!u.breakWave && u.unsteadyTime >= endurance && weak) {
      u.breakWave = { x: weak.x, y: weak.y, time };
      u.firstBreak ??= { time, lost: u.stats.de, total: u.n, cause: u.positionLabel || '前列の動揺' };
      note(u.name + 'の列が崩れた（' + (u.positionLabel || '前列の動揺') + '、死傷' + Math.round(100*u.stats.de/u.n) + '%）', [weak.x, weak.y]);
    }
    if (u.breakWave) {
      u.quiet = enemies.length || u.stats.good < live * .55 ? 0 : (u.quiet || 0) + .5;
      if (u.quiet >= 5 && u.stats.good > u.n * .25) {
        u.breakWave = null; u.quiet = 0; u.unsteadyTime = 0; note(u.name + 'が列を立て直した', [u.ax, u.ay]);
      }
    }
  }
  updateRallyPoints(units);
}

// 戦える味方が実際に集まり、敵から離れている区画を半秒ごとに探す。
function updateRallyPoints(units) {
  if (!units.some(u => !u.mountedHome && u.stats.fall > 0)) return;
  const bySide = [new Map(), new Map()];
  for (const u of units) {
    if (!u.stats.good) continue;
    const cells = bySide[u.side];
    for (const s of u.troops) {
      if (s.st >= 2 || s.withdraw || s.inContact || s.enemyPresence > .12 || s.m < .5 || s.nerve < .35) continue;
      const key = Math.floor(s.x / CELL) + 4096 * Math.floor(s.y / CELL);
      let cell = cells.get(key);
      if (!cell) { cell = { x: 0, y: 0, n: 0 }; cells.set(key, cell); }
      cell.x += s.x; cell.y += s.y; cell.n++;
    }
  }
  const points = bySide.map(cells => [...cells.values()].filter(p => p.n >= 4));
  for (const side of points) for (const p of side) { p.x /= p.n; p.y /= p.n; }
  for (const u of units) for (const s of u.troops) {
    if (s.st !== 2 || u.mountedHome) continue;
    s.rallyPoint = null;
    s.nearShelter = false;
    if (s.leavingField || s.safe < .35) continue;
    // 敵の圧力を抜けたら、まず見えている後列へ。近場に味方がいない兵は従来どおり退きながら探す。
    const reach = Math.min(1060, CELL * (1.5 + 2.5 * (s.safe - .35)));
    let best = reach * reach;
    for (const p of points[u.side]) {
      const d = (p.x - s.x) ** 2 + (p.y - s.y) ** 2;
      // 周囲にまだ味方の列がある兵は、合流先を見つけるまで退避の足を緩める。
      if (d < (6 * CELL) ** 2) s.nearShelter = true;
      if (d < best) { s.rallyPoint = p; best = d; }
    }
  }
}

// 踏ん張りが尽きて実際に逃げ始めた兵だけが判断する。無傷の後列には伝令のように伝わらない。
export function abandonsField(s, training) {
  const shock = .28 * Math.min(1, s.witnessedLoss || 0) + .28 * (s.wave ? 1 : 0)
    + .35 * (s.localFlight || 0) + .24 * Math.max(0, .40 - s.m);
  return shock > .08 + .88 * training + .21 * (s.localSupport || 0);
}

export function rally(s, u, friends, danger, dt, hosts = 0, mountedReady = false) {
  if (s.leavingField) { s.rallying = false; return; }
  const supported = !!s.scattered && (s.mountedFlight ? mountedReady : hosts >= 2) && !danger;
  s.shelteredFor = supported ? (s.shelteredFor || 0) + dt : 0;
  s.rallying = s.mountedFlight ? mountedReady : supported || (!s.scattered && !danger && friends >= 2);
  if (!s.rallying) return;
  if (supported && s.shelteredFor < 2) return;
  // 味方のそばで足を止める → スタミナ → 士気 → 踏ん張りの順に戻る。
  const practice = 1 + .85 * ((u.training ?? .52) - .52);
  if (s.energy > .20) s.m = Math.min(s.base, s.m + dt * .24 * practice);
  if (s.m > .45) s.nerve = Math.min(1, s.nerve + dt * .20 * practice);
  if (s.safe > 1 && s.nerve >= .20 && s.m >= .48) {
    if (supported) s.recoveredWave = true;
    u.rallySeconds = (u.rallySeconds || 0) + s.flee;
    s.returnedToLine = true;
    s.rallyPoint = null; s.regrouping = false;
    if (s.mountedFlight) s.mountedFlight = null;
    s.st = 1; s.rallying = false; s.withdraw = false; s.safe = 0; s.flee = 0; s.give = 0;
    u.rallied = (u.rallied || 0) + 1;
  }
}
