// 予告編の構成表。1拍0.6秒（100BPM）。映像も音もこの表だけを見て動く。
// card=黒地の文字、cam=地図上の固定カメラ、unit=部隊基準のカメラ、lead=武将、hot=激戦の自動カメラ、cine=島津の捨て奸の一カット
export const SECTIONS = [
  { t: 7.55, items: [
    { d: 3.0, card: '慶長五年　九月十五日' },
    { d: 6.0, k: 'cam', from: [136.4745, 35.3600, 230], to: [136.4610, 35.3660, 0], drift: [-150, -70, -50], fov: 34, rate: 20, sub: '美濃国　関ヶ原', fadeIn: 1.2 },
    { d: 4.2, k: 'unit', id: 'fukushima', back: [17, 2.0, -8], look: [-16, 2.6, 12], drift: [4, .3, 3], fov: 34, rate: 1 },
    { d: 3.0, k: 'lead', id: 'ishida', name: '石田三成' },
    { d: 3.0, k: 'lead', id: 'ieyasu', name: '徳川家康', out: .3 },
  ] },
  { t: 9.6, hot: true, items: [
    { d: 2.4, card: '天下を分ける、一日。' },
    { d: 3.0, k: 'hot', f: ['guns', 'medium'], hit: 1 },
    { d: 3.0, k: 'hot', f: ['truck', 'medium'] },
    { d: 2.4, k: 'hot', f: ['close', 'medium'], hit: 1 },
    { d: 2.4, k: 'hot', f: ['tele', 'medium'] },
    { d: 1.8, k: 'hot', f: ['close', 'medium'], hit: 1 },
    { d: 3.0, k: 'hot', f: ['wide', 'truck'] },
    { d: 1.8, k: 'hot', f: ['medium', 'close'], hit: 1 },
    { d: 1.2, k: 'hot', f: ['close', 'medium'] },
    { d: 1.2, k: 'hot', f: ['guns', 'tele'], hit: 1 },
    { d: 1.2, k: 'hot', f: ['close', 'medium'] },
    { d: 3.0, k: 'hot', f: ['close', 'medium'], slow: .32 },
    { d: 4.2, k: 'hot', f: ['crane', 'wide'], hit: 1, out: .5 },
  ] },
  { t: 12.0, items: [
    { d: 2.4, card: '動かぬ一万五千が、いた。' },
    { d: 3.6, k: 'lead', id: 'kobayakawa', name: '小早川秀秋', out: .15 },
  ] },
  { t: 12.4, items: [
    { d: 1.8, card: '寝返り。', big: true, hit: 1 },
    { d: 3.6, k: 'unit', id: 'otani', back: [-46, 9, -40], look: [8, 2, 0], drift: [20, 1, 12], fov: 36, rate: 4 },
    { d: 2.4, k: 'lead', id: 'otani', name: '大谷吉継', out: .2 },
  ] },
  { t: 15.2, cine: true, items: [
    { d: 3.0, card: '退き口は、敵の正面。' },
    { d: 3.6, k: 'cine', i: 1 },
    { d: 3.0, k: 'cine', i: 2 },
    { d: 3.0, k: 'cine', i: 3, name: '井伊直政' },
    { d: 2.4, k: 'cine', i: 4 },
    { d: 1.2, k: 'cine', i: 5 },
    { d: 3.0, k: 'cine', i: 6 },
    { d: 4.2, k: 'cine', i: 7 },
    { d: 1.8, k: 'cine', i: 8 },
    { d: 4.2, k: 'cine', i: 9, out: .7 },
  ] },
  { t: 16.7, items: [
    { d: 1.8, card: '' },
    { d: 6.0, k: 'cam', from: [136.4830, 35.3620, 130], to: [136.4600, 35.3650, 60], drift: [-110, 30, 0], fov: 36, rate: 15, title: true, fadeIn: .9, out: 1.2 },
    { d: 1.8, card: '' },
  ] },
];
{ let T = 0; for (const s of SECTIONS) { s.T = T; for (const c of s.items) { c.T = T; c.s = s; T = Math.round((T + c.d) * 1000) / 1000; } } }
export const ITEMS = SECTIONS.flatMap((s) => s.items), TOTAL = ITEMS.at(-1).T + ITEMS.at(-1).d;
export const SHOT_AT = 2.5; // 捨て奸の一発が出るまでの秒（cine 6 の中）
