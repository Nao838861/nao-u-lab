import { visibleMorale } from './fieldcohesion.js';

// この走査が読むのは同じ刻みの位置と、壊走判定を適用する前の兵の状態だけ。
// セル順に並べた入力を共有し、各担当は自分の区間の合計だけを返す。
const INPUT = 9;
// 兵ごとの出力順は戦果・重み・支援・逃走・後押し・勢い、自軍と敵の士気、敵の重み、
// 双方の逃走、前の兵までの距離・横ずれ。各兵はセル内の元の順番で加算する。
export const ROUTE_VALUES = 13;
const RED = 1, RUNNING = 2, IN_FLIGHT = 4, WITHDRAW = 8, FOLLOW = 16, FRONT = 32;
const clamp01 = value => Math.max(0, Math.min(1, value));

export function routeSnapshot(grid, units, cohesion, cols, cellSize) {
  const count = grid.members.length;
  if (!grid.routeInput || grid.routeInput.length < count * INPUT)
    grid.routeInput = new Float64Array(grid.capacity * INPUT);
  const data = grid.routeInput;
  for (let i = 0; i < count; i++) {
    const s = grid.members[i], k = i * INPUT;
    data[k] = s.x; data[k+1] = s.y; data[k+2] = s.u;
    data[k+3] = s.side | (s.st === 2 ? RUNNING : 0) | (s.st === 2 && !s.regrouping ? IN_FLIGHT : 0) |
      (s.withdraw ? WITHDRAW : 0) | (cohesion && !s.inContact ? FOLLOW : 0) |
      (cohesion && s.inContact && s.type === 'foot' ? FRONT : 0);
    data[k+4] = cohesion ? visibleMorale(s) : 0;
    data[k+5] = s.exchange || 0;
    data[k+6] = clamp01((s.nerve-.24)*1.4) * clamp01((s.m-.35)*2);
    data[k+7] = .25 + .45*s.energy + .30*s.nerve;
    data[k+8] = s.pushSpeed;
  }
  return { data, start: grid.start, angles: units.map(u => u.a), count, cohesion, cols, cellSize };
}

export function sampleRoute(input, from, to, result, first = from) {
  const { data, start, angles, cohesion, cols, cellSize } = input;
  for (let i = from; i < to; i++) {
    const k = i*INPUT, flags = data[k+3];
    if (flags & RUNNING) continue;
    const x = data[k], y = data[k+1], unit = data[k+2], a = angles[unit];
    const fx = Math.cos(a), fy = Math.sin(a);
    let pulse = data[k+5], mass = 1, support = 0, flow = 0, backing = 0, momentum = 0;
    let ownMood = data[k+4], foeMood = 0, foeMass = 0, ownFlight = 0, foeFlight = 0;
    let nearestAhead = 14, sideOfLeader = 0;
    const left = Math.max(0, Math.floor((x-27)/cellSize)), right = Math.min(cols, Math.floor((x+27)/cellSize)+1);
    const firstRow = Math.max(0, Math.floor((y-27)/cellSize))*cols;
    const endRow = Math.min(start.length-1, (Math.floor((y+27)/cellSize)+1)*cols);
    for (let row=firstRow; row<endRow; row+=cols) {
      for (let j=start[row+left], end=start[row+right]; j<end; j++) {
        if (j === i) continue;
        const n = j*INPUT, dx = data[n]-x, dy = data[n+1]-y;
        if (dx*dx+dy*dy > 27*27) continue;
        const other = data[n+3], sameSide = !((other ^ flags) & RED);
        if (!cohesion && !sameSide) continue;
        let w = 1 - Math.hypot(dx,dy)/27;
        if (w <= 0) continue;
        if (!sameSide) {
          foeMass += w; foeMood += w*data[n+4];
          if (other & IN_FLIGHT) foeFlight += w;
          continue;
        }
        const sameUnit = data[n+2] === unit;
        if (!sameUnit) w *= .65;
        mass += w;
        if ((flags & FOLLOW) && sameUnit && !(other & RUNNING)) {
          const ahead = dx*fx+dy*fy, side = dy*fx-dx*fy;
          if (ahead > 1 && ahead < nearestAhead && Math.abs(side) < 3.6) {
            nearestAhead = ahead; sideOfLeader = side;
          }
        }
        if (cohesion) {
          ownMood += w*data[n+4];
          if (other & IN_FLIGHT) ownFlight += w;
        }
        if (other & RUNNING) { flow += w; continue; }
        pulse += data[n+5]*w;
        if ((flags & FRONT) && !(other & WITHDRAW)) {
          backing += w*clamp01((-dx*fx-dy*fy)/8)*data[n+7];
          momentum += w*data[n+8];
        }
        support += data[n+6]*w;
      }
    }
    const p = (i-first)*ROUTE_VALUES;
    result[p]=pulse; result[p+1]=mass; result[p+2]=support; result[p+3]=flow;
    result[p+4]=backing; result[p+5]=momentum; result[p+6]=ownMood; result[p+7]=foeMood;
    result[p+8]=foeMass; result[p+9]=ownFlight; result[p+10]=foeFlight;
    result[p+11]=nearestAhead; result[p+12]=sideOfLeader;
  }
}
