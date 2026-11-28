// 本戦の指揮単位は従来の武将・備。兵数、持ち場、局所後退は各組が持つ。
import { Skirmish } from './skirmish.js';

export const Cohorts = (() => {
  const roles = ['teppo', 'yumi', 'yari', 'yari', 'yari', 'yari', 'kiba', 'yari', 'yari', 'nimotsu'];
  const split = (n, k, i) => Math.floor(n / k) + Number(i < n % k);
  const fit = (g) => g.n && !g.fallbackPoint && g.phase !== 'fall' && g.phase !== 'rally';
  function relieve(S, g) {
    const c = g.company;
    if (c.relief && c.relief.n && c.casualty.n && c.casualty.phase !== 'hold') return;
    const available = c.groups.filter(
      (other) =>
        other !== g && fit(other) && !other.hit && other.assigned !== S.t && other.role !== 'nimotsu',
    );
    c.relief = available.sort((a, b) => b.cohesion - b.fatigue - (a.cohesion - a.fatigue))[0];
    c.casualty = g;
    c.orderAt = S.t + 6;
  }
  // 一つの備の中で同じ兵科を連続した列にする。組の端にも通常の兵間を使う。
  function formRanks(groups, width) {
    const bands=[
      ['teppo',1,1.4,2.2], ['yumi',0.8,1.4,2.2], ['yari',0.9,1.15,1.7],
      ['kiba',0.75,2.6,3.6], ['honjin',0.45,1.5,2], ['nimotsu',0.55,1.9,2.5],
    ];
    let depth=0;
    for (const [role,fraction,dx,dz] of bands) {
      const members=groups.filter(g=>g.band===role);
      if (!members.length) continue;
      const size=members.reduce((sum,g)=>sum+g.cap,0);
      const files=Math.max(1,Math.min(size,Math.round(width*fraction/dx)));
      const ranks=Math.ceil(size/files);
      const slots=[];
      // 4列ずつ蛇行して席を渡す。組の継ぎ目や折り返しに空列を作らない。
      for (let first=0;first<ranks;first+=4) {
        const reverse=(first/4)%2===1;
        for (let col=0;col<files;col++) {
          const file=reverse?files-1-col:col;
          for (let rank=first;rank<Math.min(first+4,ranks);rank++) {
            const widthHere=Math.min(files,size-rank*files);
            const left=Math.floor((files-widthHere)/2);
            if (file>=left && file<left+widthHere) slots.push([(file-(files-1)/2)*dx,-depth-rank*dz]);
          }
        }
      }
      let next=0;
      for (const g of members) {
        const seats=slots.slice(next,next+g.cap); next+=g.cap;
        g.lx=seats.reduce((v,p)=>v+p[0],0)/g.cap;
        g.lz=seats.reduce((v,p)=>v+p[1],0)/g.cap;
        g.formation=seats.map(([x,z])=>[x-g.lx,z-g.lz]);
      }
      depth+=ranks*dz;
      depth+=4;
    }
    return depth-4;
  }
  function deployRanks(u) {
    // 大軍は以前の布陣と同じく約6500人までを一つの備とし、二つずつ横に並べる。
    const count=Math.ceil(u.n0/6500);
    const width=Math.min(240,Math.max(28,Math.sqrt(u.n0/count)*2.5));
    const blocks=[];
    for (let i=0;i<count;i++) {
      const first=Math.floor(i*u.companies.length/count), end=Math.floor((i+1)*u.companies.length/count);
      const groups=u.companies.slice(first,end).flatMap(c=>c.groups);
      blocks.push({groups, depth:formRanks(groups,width)});
    }
    let back=0;
    for (let i=0;i<count;i+=2) {
      const row=blocks.slice(i,i+2);
      row.forEach(({groups},col)=>{
        for (const g of groups) {
          g.lx+=(col-(row.length-1)/2)*(width+28);
          g.lz-=back;
        }
      });
      back+=Math.max(...row.map(b=>b.depth))+45;
    }
    for (const g of u.cohorts) {
      g.lz+=(back-45)/2;
      g.fileOffset=g.columnX-g.lx; g.rankOffset=g.columnZ-g.lz;
      g.x=g.px=g.aimX=u.x+g.lx*Math.cos(u.fieldYaw)+g.lz*Math.sin(u.fieldYaw);
      g.z=g.pz=g.aimZ=u.z-g.lx*Math.sin(u.fieldYaw)+g.lz*Math.cos(u.fieldYaw);
    }
  }
  function init(S) {
    S.cohorts = [];
    S.companies = [];
    S.fronts = new Map();
    for (const [index, u] of S.units.entries()) {
      u.fieldIndex = index;
      u.companies = [];
      u.shooters = [];
      u.cohorts = [];
      // 退き口の分遣は最大で島津本隊の一割。未出現の枠は兵数に含めない。
      const size = u.hidden ? (u.def.capacity ?? u.def.n) : u.n0;
      const nc = Math.max(1, Math.round(size / 400)),
        across = Math.ceil(Math.sqrt(nc * 1.3));
      const rows = Math.ceil(nc / across),
        yaw = Math.PI - (u.face * Math.PI) / 180;
      u.fieldYaw = yaw;
      u.fieldX = u.x;
      u.fieldZ = u.z;
      u.settled = true;
      for (let i = 0; i < nc; i++) {
        const people = split(size, nc, i),
          ng = Math.max(1, Math.round(people / 40));
        const c = {
          id: S.companies.length,
          unit: u,
          groups: [],
          x: u.x,
          z: u.z,
          response: 4 + Math.floor(i / across) * 2 + (i % across) * 0.5,
        };
        S.companies.push(c);
        u.companies.push(c);
        for (let j = 0; j < ng; j++) {
          const files = Math.min(4, ng),
            depth = Math.ceil(ng / files);
          const col = i % across,
            row = Math.floor(i / across);
          const lx =
            (col - (Math.min(across, nc - row * across) - 1) / 2) * 48 +
            ((j % files) - (Math.min(files, ng - Math.floor(j / files) * files) - 1) / 2) * 11.5;
          const lz = ((rows - 1) / 2 - row) * 39 + ((depth - 1) / 2 - Math.floor(j / files)) * 11;
          const cap = split(people, ng, j),
            x = u.x + lx * Math.cos(yaw) + lz * Math.sin(yaw),
            z = u.z - lx * Math.sin(yaw) + lz * Math.cos(yaw);
          const fileOffset =
            ((j % 2) - 0.5) * 9 -
            ((j % files) - (Math.min(files, ng - Math.floor(j / files) * files) - 1) / 2) * 11.5;
          const rankOffset =
            ((Math.ceil(ng / 2) - 1) / 2 - Math.floor(j / 2)) * 10 -
            ((depth - 1) / 2 - Math.floor(j / files)) * 11;
          const role = u.def.role ?? (ng < 4 ? 'yari' : roles[Math.floor((j * 10) / ng)]);
          const g = {
            id: S.cohorts.length,
            company: c,
            role,
            band: role==='yari' && j/ng>=0.7 ? 'honjin' : role,
            columnX:lx+fileOffset, columnZ:lz+rankOffset,
            lx,
            lz,
            fileOffset,
            rankOffset,
            cap,
            n: u.hidden ? 0 : cap,
            lost: 0,
            carry: 0,
            x,
            z,
            px: x,
            pz: z,
            yaw,
            rankYaw: yaw,
            prevRankYaw: yaw,
            phase: 'hold',
            cohesion: 1,
            fatigue: 0,
            quiet: 0,
            returns: 0,
            aimX: x,
            aimZ: z,
            assigned: -1,
            hit: false,
            damage: 0,
          };
          S.cohorts.push(g);
          c.groups.push(g);
          u.cohorts.push(g);
        }
      }
      u.individualSteps=u.def.id==='ukita' || u.def.id==='fukushima';
      if (!u.hidden) deployRanks(u);
      u.originalCohorts = u.cohorts.slice();
      if (u.hidden) u.n = 0;
    }
  }

  // 受け渡し・戦場外への退出と、戦闘による損耗を別に数える。
  function removePeople(u, n, onLoss) {
    if (n > u.n) throw Error('兵数不足 ' + u.id);
    let remaining = n;
    for (const g of u.cohorts) {
      const k = Math.min(g.n, remaining);
      if (k) {
        g.n -= k;
        g.lost += k;
        onLoss?.(g, k);
      }
      remaining -= k;
      if (!remaining) break;
    }
    u.n -= n;
    u.killed += n;
  }
  function deploy(from, to, n) {
    if (n > from.n || n > to.cohorts.reduce((sum, g) => sum + g.cap, 0)) throw Error('分遣できない兵数 ' + n);
    const near = from.cohorts
      .filter((g) => g.n)
      .sort((a, b) => Math.hypot(a.x - to.x, a.z - to.z) - Math.hypot(b.x - to.x, b.z - to.z));
    to.n = to.n0 = n;
    to.fieldX = to.x;
    to.fieldZ = to.z;
    to.fieldYaw = Math.PI - (to.face * Math.PI) / 180;
    let remaining = n,
      index = 0;
    for (const g of to.cohorts) {
      g.n = Math.min(g.cap, remaining);
      remaining -= g.n;
      if (!g.n) continue;
      const origin = near[index];
      g.x = g.px = origin.x;
      g.z = g.pz = origin.z;
      g.yaw = g.prevYaw = origin.yaw;
      g.rankYaw = g.prevRankYaw = origin.rankYaw;
      g.fatigue = origin.fatigue;
      g.cohesion = origin.cohesion;
      let needed = g.n;
      while (needed) {
        const source = near[index],
          k = Math.min(source.n, needed);
        needed -= k;
        source.n -= k;
        if (!source.n) index++;
      }
    }
    from.n -= n;
    for (const c of to.companies) {
      c.x = to.x;
      c.z = to.z;
    }
    to.settled = false;
  }
  function merge(from, to) {
    for (const c of from.companies) {
      c.unit = to;
      c.x = to.x;
      c.z = to.z;
      to.companies.push(c);
      for (const g of c.groups) {
        const dx = g.x - to.x,
          dz = g.z - to.z;
        g.lx = dx * Math.cos(to.fieldYaw) - dz * Math.sin(to.fieldYaw);
        g.lz = dx * Math.sin(to.fieldYaw) + dz * Math.cos(to.fieldYaw);
        to.cohorts.push(g);
      }
    }
    to.n += from.n;
    from.n = 0;
    from.cohorts = [];
    from.companies = [];
    to.settled = false;
  }
  // 向かい合う正面を複数の持ち場に分け、各持ち場へ近い組を割り当てる。
  // 戻りきっていない組には新しい接触を与えない。人数の多い側の後列は待機する。
  function pick(u, count, dx, dz, t, width) {
    const chosen = Array(count),
      best = new Float64Array(count).fill(-Infinity);
    for (const g of u.cohorts) {
      if (!fit(g) || g.assigned === t) continue;
      const x = g.x - u.x,
        z = g.z - u.z,
        lateral = x * dz - z * dx;
      const lane = Math.max(0, Math.min(count - 1, Math.floor((lateral / width + 0.5) * count)));
      const mid = ((lane + 0.5) / count - 0.5) * width;
      const score =
        x * dx +
        z * dz -
        Math.abs(lateral - mid) * 1.3 +
        g.cohesion * 18 -
        g.fatigue * 12 -
        (g.role === 'nimotsu' ? 100 : 0) -
        (g.phase === 'return' ? 6 : 0);
      if (score > best[lane]) {
        best[lane] = score;
        chosen[lane] = g;
      }
    }
    return chosen;
  }
  function front(S, a, b, dx, dz) {
    const count = Math.max(1, Math.min(24, Math.round(Math.sqrt(Math.min(a.n, b.n)) / 5)));
    const width = count * 13;
    const left = pick(a, count, dx, dz, S.t, width),
      right = pick(b, count, -dx, -dz, S.t, width);
    const pairs = [];
    for (let i = 0; i < count; i++) {
      const g = left[i],
        h = right[count - 1 - i];
      if (!g || !h) continue;
      pairs.push([g, h]);
    }
    return pairs;
  }
  function aim(g, x, z, t) {
    g.assigned = t;
    g.aimX = x;
    g.aimZ = z;
  }
  function force(g) {
    if (g.role === 'nimotsu') return 0.35;
    return (0.75 + 0.25 * g.cohesion) * (1 - 0.12 * g.fatigue) * (0.65 + (0.35 * g.n) / g.cap);
  }
  // 武将同士の戦闘力から交戦正面の予算を受け取る。損耗は有限速度で接近した組同士にだけ生じる。
  function exchange(S, a, b, budgetA, budgetB) {
    const key = a.fieldIndex * 128 + b.fieldIndex;
    const dx = b.x - a.x,
      dz = b.z - a.z,
      d = Math.hypot(dx, dz) || 1,
      nx = dx / d,
      nz = dz / d;
    let f = S.fronts.get(key);
    if (!f || f.last !== S.t - 2 || S.t >= f.refresh) {
      f = { pairs: front(S, a, b, nx, nz), refresh: S.t + 16 };
      S.fronts.set(key, f);
    }
    f.last = S.t;
    const mid = a.r / (a.r + b.r),
      cx = a.x + dx * mid,
      cz = a.z + dz * mid;
    const pairs = f.pairs,
      n = pairs.length;
    for (let i = 0; i < n; i++) {
      const [g, h] = pairs[i];
      if (!g.n || !h.n || g.assigned === S.t || h.assigned === S.t) continue;
      const readyG = fit(g),
        readyH = fit(h);
      if (!readyG && !readyH) continue;
      const offset = (i - (n - 1) / 2) * 12;
      const x = cx + nz * offset,
        z = cz - nx * offset;
      if (readyG) aim(g, x - nx * 5, z - nz * 5, S.t);
      if (readyH) aim(h, x + nx * 5, z + nz * 5, S.t);
      const dist2 = (g.x - h.x) ** 2 + (g.z - h.z) ** 2;
      const reachG = g.role === 'teppo' || g.role === 'yumi' ? 42 : 17;
      const reachH = h.role === 'teppo' || h.role === 'yumi' ? 42 : 17;
      if (readyG && dist2 <= reachG * reachG && budgetA > 0) {
        h.damage += (budgetA * force(g)) / n;
        g.hit = true; g.contactWith=h.id;
      }
      if (readyH && dist2 <= reachH * reachH && budgetB > 0) {
        g.damage += (budgetB * force(h)) / n;
        h.hit = true; h.contactWith=g.id;
      }
    }
  }
  function tick(S, u, dt) {
    const dx = u.x - u.fieldX,
      dz = u.z - u.fieldZ;
    u.shooters.length = 0;
    if (u.settled && !u.contacts.length && !dx && !dz) return;
    u.fieldX = u.x;
    u.fieldZ = u.z;
    if (u.moving && (dx || dz)) {
      const turn = Math.atan2(dx, dz) - u.fieldYaw;
      const limit = Math.min(0.1, Math.hypot(dx, dz) / (u.r + 20));
      u.fieldYaw += Math.max(-limit, Math.min(limit, Math.atan2(Math.sin(2 * turn), Math.cos(2 * turn)) / 2));
    }
    const cs = Math.cos(u.fieldYaw),
      sn = Math.sin(u.fieldYaw);
    // 前の隊から動き出す。命令位置が変わっても後列へ変位を一括適用しない。
    for (const c of u.companies) {
      const response = Math.min(1, dt / c.response);
      c.x += (u.x - c.x) * response;
      c.z += (u.z - c.z) * response;
    }
    let settled = true,
      loss = 0;
    for (const g of u.cohorts) {
      g.px = g.x;
      g.pz = g.z;
      g.prevYaw = g.yaw;
      g.prevRankYaw = g.rankYaw;
      if (!g.n) continue;
      if (g.hit && g.role === 'teppo') u.shooters.push(g);
      const worked = g.hit || g.damage > 0;
      if (g.damage > 0) {
        g.carry += g.damage;
        const killed = Math.min(g.n, Math.floor(g.carry));
        if (killed) {
          g.carry -= killed;
          g.n -= killed;
          g.lost += killed;
          loss += killed;
          if (S.onCohortLoss) S.onCohortLoss(g, killed);
        }
      }
      if (worked) {
        g.cohesion = Math.max(0, g.cohesion - g.damage * 0.053 - (g.hit ? 0.0006 * dt : 0));
        g.fatigue = Math.min(1, g.fatigue + 0.0012 * dt);
      }
      if (
        g.phase !== 'fall' &&
        g.phase !== 'rally' &&
        g.cohesion < 0.36 &&
        u.status !== 'rout' &&
        !u.noRout
      ) {
        g.phase = 'fall';
        relieve(S, g);
      }
      const withdrawing = g.phase === 'fall' || g.phase === 'rally';
      // 離脱命令中は接敵している前列も隊旗に続いて引き返す。
      const assigned = g.assigned === S.t && !withdrawing && !u.order.disengage;
      const c = g.company;
      const slot = c.relief === g && c.orderAt <= S.t && c.casualty.n ? c.casualty : g;
      const column = u.order.type === 'path' && !u.contacts.length;
      const lx = slot.lx + (column ? slot.fileOffset : 0),
        lz = slot.lz + (column ? slot.rankOffset : 0) - (withdrawing ? 22 : 0);
      if (g.fallbackPoint && u.status === 'rout') delete g.fallbackPoint;
      const tx = g.fallbackPoint?.x ?? (assigned ? g.aimX : c.x + cs * lx + sn * lz);
      const tz = g.fallbackPoint?.z ?? (assigned ? g.aimZ : c.z - sn * lx + cs * lz);
      const ex = tx - g.x,
        ez = tz - g.z,
        dist = Math.sqrt(ex * ex + ez * ez);
      const marchPace = u.moving ? (u.order.speed || u.speed) + 0.8 : 0;
      const pace=u.individualSteps?1.16:Math.max(marchPace, g.role === 'kiba' ? 2.5 : 1.85);
      const stride=pace*dt*(1-0.12*g.fatigue);
      const k = dist > stride ? stride / dist : 1;
      g.x += ex * k;
      g.z += ez * k;
      const arrived = dist < stride + 2;
      if (c.casualty === g && g.phase === 'return' && (worked || arrived)) c.relief = null;
      if (g.phase === 'fall' && arrived) {
        g.phase = 'rally';
        g.quiet = 0;
      }
      if (!worked && arrived) {
        g.cohesion = Math.min(1, g.cohesion + 0.006 * dt);
        g.fatigue = Math.max(0, g.fatigue - 0.004 * dt);
      }
      if (g.phase === 'rally') {
        g.quiet = arrived && !worked ? g.quiet + dt : 0;
        if (u.status !== 'rout' && Skirmish.canReform(g)) {
          g.phase = 'return';
          g.returns++;
        }
      } else if (!withdrawing) {
        if (worked) g.phase = 'contact';
        else if (g.phase !== 'return' || arrived) g.phase = assigned || !arrived ? 'march' : 'hold';
      }
      const face = dist > 0.6 ? Math.atan2(ex, ez) : Math.PI - (u.face * Math.PI) / 180;
      const angle = (face - g.yaw) % (2 * Math.PI);
      const shortest = angle > Math.PI ? angle - 2 * Math.PI : angle < -Math.PI ? angle + 2 * Math.PI : angle;
      g.yaw += Math.max(-0.65, Math.min(0.65, shortest));
      // 歩いた距離に応じて組内の列も向きを変える。停止中に隊列ごと回転させない。
      const wheel = (g.formation?u.fieldYaw:face) - g.rankYaw,
        wheelLimit = Math.min(dist, stride) * 0.055;
      g.rankYaw += Math.max(
        -wheelLimit,
        Math.min(wheelLimit, Math.atan2(Math.sin(2 * wheel), Math.cos(2 * wheel)) / 2),
      );
      if (
        dist > 0.001 ||
        worked ||
        Math.abs(shortest) > 0.001 ||
        g.phase !== 'hold' ||
        g.fatigue > 0 ||
        g.cohesion < 1
      )
        settled = false;
      g.damage = 0;
      g.hit = false;
    }
    u.n -= loss;
    u.killed += loss;
    if (u.status !== 'rout') u.morale -= (loss / u.n0) * u.msens;
    u.settled = settled && !u.contacts.length;
  }
  // 描画と同じ補間で、生きている兵が実際に立っている位置を取る。
  function center(unit, alpha = 1) {
    let x = 0, z = 0, count = 0;
    for (const g of unit.cohorts) {
      x += g.n * (g.px + (g.x - g.px) * alpha);
      z += g.n * (g.pz + (g.z - g.pz) * alpha);
      count += g.n;
    }
    return count ? { x: x / count, z: z / count } : null;
  }
  return { init, exchange, tick, deploy, removePeople, merge, center };
})();
