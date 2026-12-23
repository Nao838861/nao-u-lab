// 予告編の構成表。1拍0.6秒（100BPM）。映像も音もこの表だけを見て動く。
// 方針は「一人が動くと、戦場が動く」。一人の背中・一発・一組の斬り合いから、切らずに十七万人の広さへつなぐ。黒地の文字は2回まで。
// card=黒地の文字（空なら暗転。章の頭には、時刻を移すあいだの暗転が要る）、rise=足軽の背中から上空へ、pull=一組の斬り合いから真上へ、
// back=武将の背中ごし、army=軍勢を追う [前, 右, 高さ]（m）、cam=地図上の固定カメラ、lead=武将の寄り、hot=激戦の自動カメラ、cine=島津の捨て奸の一カット
// glade=松尾山の木を払う章。key は音を置く目印
export const SECTIONS = [
  { t: 7.9, items: [
    { d: 1.8, card: '', key: 'open' },
    { d: 11.4, k: 'rise', id: 'ukita', key: 'rise', fov: 40, rate: 1, sub: '慶長五年　関ヶ原　十七万人', subAt: 7.6, fadeIn: 1.2 },
    { d: 3.0, k: 'lead', id: 'ishida', key: 'ishida', name: '石田三成' },
    { d: 3.0, k: 'lead', id: 'ieyasu', key: 'ieyasu', name: '徳川家康', out: .3 },
  ] },
  { t: 9.6, hot: true, items: [
    { d: 2.4, card: '天下を分ける、一日。', key: 'card1' },
    { d: 3.6, k: 'hot', f: ['guns', 'medium'], key: 'guns', hit: 1 },
    { d: 6.0, k: 'cam', key: 'smoke', over: [470, 120], end: [690, 230], fov: 42, rate: 24 },
    { d: 2.4, k: 'hot', f: ['truck', 'medium'], key: 'melee', hit: 1 },
    { d: 1.8, k: 'hot', f: ['close', 'medium'] },
    { d: 9.6, k: 'pull', key: 'pull', fov: 40, out: .6 },
  ] },
  { t: 12.05, glade: true, items: [
    { d: 1.8, card: '', key: 'hush' },
    { d: 6.6, k: 'back', id: 'kobayakawa', key: 'back', to: [136.4620, 35.3650], fov: 40, name: '小早川秀秋', sub: '松尾山　一万五千', subAt: 2.4, subX: .20, rate: 1 },
  ] },
  { t: 12.14, glade: true, items: [
    { d: 1.8, card: '寝返り。', key: 'betray', big: true, hit: 1 },
    { d: 6.0, k: 'army', id: 'kobayakawa', key: 'down', from: [-210, -130, 66], to: [-80, -80, 32], look: [180, 10, 0], fov: 42, rate: 14 },
    { d: 4.8, k: 'army', id: 'kobayakawa', key: 'down2', from: [345, 60, 10], to: [275, 45, 6], look: [0, 0, 12], fov: 27, rate: 14 },
  ] },
  { t: 12.4, items: [
    { d: 1.2, card: '', key: 'gap' },
    { d: 3.6, k: 'lead', id: 'otani', key: 'otani', name: '大谷吉継', out: .3 },
  ] },
  { t: 15.2, cine: true, items: [
    { d: 1.8, card: '', key: 'gap2' },
    { d: 2.4, k: 'cine', i: 4, key: 'aim', name: '島津' },
    { d: 1.2, k: 'cine', i: 5, key: 'hoof' },
    { d: 3.0, k: 'cine', i: 6, key: 'shot' },
    { d: 4.2, k: 'cine', i: 7, key: 'fall', out: 1.0 },
  ] },
  { t: 16.93, items: [
    { d: 1.8, card: '', key: 'dusk0' },
    { d: 9.0, k: 'cam', key: 'dusk', from: [136.4800, 35.3702, 120], to: [136.4560, 35.3652, 170], drift: [-120, 45, 0], fov: 38, rate: 4, dusk: 1, title: true, titleAt: 4.2, fadeIn: 1.2, out: 1.2 },
    { d: 1.8, card: '', key: 'end' },
  ] },
];
{ let T = 0; for (const s of SECTIONS) { s.T = T; for (const c of s.items) { c.T = T; c.s = s; T = Math.round((T + c.d) * 1000) / 1000; } } }
export const ITEMS = SECTIONS.flatMap((s) => s.items), TOTAL = ITEMS.at(-1).T + ITEMS.at(-1).d, KEY = Object.fromEntries(ITEMS.filter((c) => c.key).map((c) => [c.key, c]));
export const SHOT_AT = 2.5; // 捨て奸の一発が出るまでの秒（cine 6 の中）
// 小早川が駆け下りる道筋 [x, z, 半径]
export const GLADE = [[-2994, 1400, 330], [-3099, 1047, 330], [-3219, 558, 330], [-3300, 250, 300]];
