// 観戦の川岸。描画と歩ける範囲は同じ折れ線を使う。
export function bankAt(x, base) {
  const i = Math.floor(x / 52), t = x / 52 - i;
  const bend = k => 8 * Math.sin(k * .56) + 9 * Math.sin(k * .23);
  return base + bend(i) * (1 - t) + bend(i + 1) * t;
}
