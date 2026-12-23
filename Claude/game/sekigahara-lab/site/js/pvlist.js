// 予告編の構成表。1拍0.6秒（100BPM）。映像も音もこの表だけを見て動く。
// 方針は「一人が動くと、戦場が動く」。一人の背中・一発・一組の斬り合いから、切らずに十七万人の広さへつなぐ。黒地の文字は2回まで。
// card=黒地の文字（空なら暗転。章の頭には、時刻を移すあいだの暗転が要る）、rise=足軽の背中から上空へ、pull=一組の斬り合いから真上へ、
// back=武将の背中ごし、army=軍勢を追う [前, 右, 高さ]（m）、cam=地図上の固定カメラ、lead=武将の寄り、hot=激戦の自動カメラ、cine=島津の捨て奸の一カット
// glade=松尾山の木を払う章。key は音を置く目印
// 1小節2.4秒。章の頭と大きな見せ場は小節の頭に置く（曲もこの表の key に合わせて鳴る）
export const SECTIONS = [
  { t: 7.9, items: [
    { d: .6, card: '', key: 'open' },
    { d: 7.8, k: 'rise', id: 'ukita', key: 'rise', side: -70, fly: [16, 62, 20], fov: 40, rate: 1, sub: '慶長五年九月十五日　関ヶ原', subAt: 4.0, fadeIn: .8 },
    { d: 2.4, k: 'lead', id: 'ishida', key: 'ishida', name: '石田三成', place: '西軍　笹尾山' },
    { d: 2.4, k: 'lead', id: 'ieyasu', key: 'ieyasu', name: '徳川家康', place: '東軍　桃配山', out: .2 },
  ] },
  { t: 9.6, hot: true, bag: 2, warm: 130, who: /^(ukita|fukushima)/, items: [
    { d: 1.2, card: '天下を分ける、一日。', key: 'card1' },
    { d: 2.4, k: 'hot', f: ['guns', 'medium'], key: 'guns', hit: 1 },
    { d: 2.4, k: 'cam', key: 'smoke', az: 1.9, over: [330, 88], end: [390, 108], fov: 23, rate: 24 },
    { d: 1.2, k: 'hot', f: ['truck', 'medium'], key: 'melee', hit: 1 },
    { d: 1.2, k: 'hot', f: ['close', 'medium'] },
    { d: 7.2, k: 'pull', key: 'pull', fov: 40, out: .3 },
  ] },
  { t: 12.05, glade: true, items: [
    { d: .6, card: '', key: 'hush' },
    { d: 4.2, k: 'back', id: 'kobayakawa', key: 'back', to: [136.4620, 35.3650], fov: 40, name: '小早川秀秋', place: '西軍　松尾山', sub: '動かぬ一万五千', subAt: .8, subX: .22, rate: 1 },
  ] },
  { t: 12.14, glade: true, items: [
    { d: 1.2, card: '寝返り。', key: 'betray', big: true, hit: 1 },
    { d: 3.6, k: 'army', id: 'kobayakawa', key: 'down', from: [-210, -130, 66], to: [-110, -95, 38], look: [180, 10, 0], fov: 42, rate: 14 },
    { d: 2.4, k: 'army', id: 'kobayakawa', key: 'down2', from: [320, 55, 8], to: [275, 45, 6], look: [0, 0, 12], fov: 27, rate: 14 },
    { d: 2.4, k: 'lead', id: 'otani', key: 'otani', name: '大谷吉継', place: '西軍　山中村' },
  ] },
  { t: 12.8, hot: true, warm: 170, guns: -4, who: /^(ii|ukita)/, items: [ // 寝返りを合図に東軍が総攻めに出る。井伊の赤備えと宇喜多の激突（赤と紫で敵味方が分かり、次の井伊直政へ色でつながる）
    { d: .6, card: '', key: 'gap' },
    { d: 1.8, k: 'hot', f: ['wide', 'truck'], key: 'crash', hit: 1 },
    { d: 1.2, k: 'hot', f: ['close', 'medium'], hit: 1 },
    { d: 1.2, k: 'hot', f: ['truck', 'medium'] },
    { d: 2.4, k: 'hot', f: ['close', 'medium'], key: 'crash2', slow: .45 },
  ] },
  { t: 15.2, cine: true, items: [
    { d: .6, card: '', key: 'gap2' },
    { d: 1.8, k: 'cine', i: 3, key: 'ii', name: '井伊直政', place: '東軍　追撃' },
    { d: 1.8, k: 'cine', i: 4, key: 'aim', name: '島津勢', place: '西軍　退き口' },
    { d: 3.0, k: 'cine', i: 6, key: 'shot' },
    { d: 4.8, k: 'cine', i: 7, key: 'fall', out: .8 },
  ] },
  { t: 16.93, home: true, items: [ // 冒頭と対。朝に十七万人の上へ出たカメラが、夕暮れには誰もいない野へ降りてくる
    { d: 1.2, card: '', key: 'dusk0' },
    { d: 9.0, k: 'home', key: 'dusk', at: [-2350, 50], fov: 40, rate: 1, dusk: 1, sub: 'その日のうちに、天下は決まった。', subAt: .5, subEnd: 3.3, title: true, titleAt: 3.6, fadeIn: .5, out: 1.0 },
    { d: .6, card: '', key: 'end' },
  ] },
];
{ let T = 0; for (const s of SECTIONS) { s.T = T; for (const c of s.items) { c.T = T; c.s = s; T = Math.round((T + c.d) * 1000) / 1000; } } }
export const ITEMS = SECTIONS.flatMap((s) => s.items), TOTAL = ITEMS.at(-1).T + ITEMS.at(-1).d, KEY = Object.fromEntries(ITEMS.filter((c) => c.key).map((c) => [c.key, c]));
export const SHOT_AT = 2.5; // 捨て奸の一発が出るまでの秒（cine 6 の中）
// 小早川が駆け下りる道筋 [x, z, 半径]
export const GLADE = [[-2994, 1400, 330], [-3099, 1047, 330], [-3219, 558, 330], [-3300, 250, 300]];
