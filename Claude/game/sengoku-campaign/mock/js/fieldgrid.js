// 1刻みの知覚中は全員の座標が固定される。格子の行ごとに隣接セルの兵を連続して読めるようにする。
// 士気や逃走状態は手番中に変わるので、判定には元の兵を使う。
export class SensingGrid {
  constructor(cells) {
    this.start = new Uint32Array(cells + 1);
    this.members = [];
    this.capacity = 0;
  }

  rebuild(grid, count) {
    if (this.capacity < count) {
      this.capacity = count;
      this.x = new Float64Array(count);
      this.y = new Float64Array(count);
      this.slot = new Uint32Array(count);
      this.mood = new Float64Array(count);
      this.cover = new Float64Array(count);
      this.unit = new Uint32Array(count);
      this.side = new Uint8Array(count);
    }
    let offset = 0;
    for (let i = 0; i < grid.length; i++) {
      this.start[i] = offset;
      for (const soldier of grid[i]) {
        this.members[offset] = soldier;
        this.slot[soldier.id] = offset;
        this.unit[offset] = soldier.u;
        this.side[offset] = soldier.side;
        this.x[offset] = soldier.x;
        this.y[offset] = soldier.y;
        offset++;
      }
    }
    this.start[grid.length] = offset;
    this.members.length = offset;
  }
}

// 押し合いの3回の走査では位置が逐次変わる。各回の格子だけを固定し、補正後の倍精度座標は
// 次の組がそのまま読む。兵→セル→セル内の兵の処理順は通常の近傍走査と同じ。
export class CrowdGrid {
  constructor(cols, cells, cellSize) {
    this.cols = cols;
    this.cellSize = cellSize;
    this.start = new Uint32Array(cells + 1);
    this.cursor = new Uint32Array(cells);
    this.capacity = 0;
  }

  resolve(soldiers, width, height) {
    if (!soldiers.length) return;
    if (this.capacity < soldiers.length) {
      this.capacity = soldiers.length;
      this.x = new Float64Array(this.capacity);
      this.y = new Float64Array(this.capacity);
      this.horse = new Uint8Array(this.capacity);
      this.member = new Uint32Array(this.capacity);
      this.cell = new Uint32Array(this.capacity);
    }
    const { x, y, horse, member, cell, start, cursor, cols, cellSize } = this;
    const reach = Math.ceil(6 / cellSize);
    let alive = 0;
    for (const s of soldiers) if (s.st < 3) {
      x[alive] = s.x;
      y[alive] = s.y;
      horse[alive++] = s.type === 'horse';
    }
    for (let pass = 0; pass < 3; pass++) {
      start.fill(0);
      for (let i = 0; i < alive; i++) {
        const key = Math.floor(y[i] / cellSize) * cols + Math.floor(x[i] / cellSize);
        cell[i] = key;
        start[key + 1]++;
      }
      for (let k = 0; k < cursor.length; k++) {
        cursor[k] = start[k];
        start[k + 1] += start[k];
      }
      for (let i = 0; i < alive; i++) member[cursor[cell[i]]++] = i;
      for (let i = 0; i < alive; i++) {
        const cx = Math.floor(x[i] / cellSize), cy = Math.floor(y[i] / cellSize);
        const left = Math.max(0, cx - reach), right = Math.min(cols, cx + reach + 1);
        const last = Math.min(cursor.length, (cy + reach + 1) * cols);
        for (let row = Math.max(0, cy - reach) * cols; row < last; row += cols) {
          for (let k = start[row + left], end = start[row + right]; k < end; k++) {
            const j = member[k];
            if (j <= i) continue;
            const dx = x[j] - x[i], dy = y[j] - y[i];
            const d = dx * dx + dy * dy, gap = horse[i] || horse[j] ? 5.45 : 4.35;
            if (d >= gap * gap) continue;
            const distance = Math.sqrt(d);
            if (distance < .0001) {
              x[i] = Math.max(2, Math.min(width - 2, x[i] - .29));
              x[j] = Math.max(2, Math.min(width - 2, x[j] + .29));
              continue;
            }
            const offset = (gap - distance) * .50 / distance;
            x[i] = Math.max(2, Math.min(width - 2, x[i] - dx * offset));
            y[i] = Math.max(2, Math.min(height - 2, y[i] - dy * offset));
            x[j] = Math.max(2, Math.min(width - 2, x[j] + dx * offset));
            y[j] = Math.max(2, Math.min(height - 2, y[j] + dy * offset));
          }
        }
      }
    }
    let i = 0;
    for (const s of soldiers) if (s.st < 3) {
      s.x = x[i];
      s.y = y[i++];
    }
  }
}
