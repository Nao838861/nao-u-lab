// 予告編の構成表。1拍0.6秒（100BPM）。映像も音もこの表だけを見て動く。
// 方針は「一人が動くと、戦場が動く」。一人の背中・一発・一組の斬り合いから、切らずに十七万人の広さへつなぐ。黒地の文字は2回まで。
// card=黒地の文字（空なら暗転。章の頭には、時刻を移すあいだの暗転が要る）、rise=足軽の背中から上空へ、pull=一組の斬り合いから真上へ、
// back=武将の背中ごし、army=軍勢を追う [前, 右, 高さ]（m）、cam=地図上の固定カメラ、lead=武将の寄り、stage=作り込んだ場面（pvscene.js）、hot=激戦の自動カメラ、cine=島津の捨て奸の一カット（100番台は予告編だけのカット）
// glade=松尾山の木を払う章。key は音を置く目印
// film=実写寄せの強さ（配列なら [色調, 光, 汚れ]）、air=距離でかすむ空気の濃さ、rut=はじめから踏み荒らされている度合い
// 1小節2.4秒。章の頭と大きな見せ場は小節の頭に置く（曲もこの表の key に合わせて鳴る）
export const SECTIONS = [
  { t: 7.9, items: [
    { d: .6, card: '', key: 'open' },
    { d: 7.8, k: 'rise', id: 'ukita', key: 'rise', side: -70, fly: [38, 140, 13], foe: 'fukushima', clear: .98, fov: 40, rate: 1, sub: '慶長五年九月十五日　関ヶ原', subAt: 4.0, fadeIn: .8 },
    { d: 2.4, k: 'lead', id: 'ishida', key: 'ishida', film: [1, .35, .35], air: .0010, rut: .7, name: '石田三成', place: '西軍　笹尾山' },
    { d: 2.4, k: 'lead', id: 'ieyasu', key: 'ieyasu', name: '徳川家康', place: '東軍　桃配山', out: .2 },
  ] },
  { t: 9.6, hot: true, at: [-2891, -157], bag: 2, warm: 130, who: /^(ukita|fukushima)/, items: [ // 開戦。激突・騎馬・槍の一突きは pvscene.js の舞台、空撮と斬り合いからの引きは実際の戦況
    { d: 1.2, card: '天下を分ける、一日。', key: 'card1' },
    { d: 2.4, k: 'stage', set: 'clash', i: 0, key: 'clash', film: [1, .35, .35], air: .0003, rut: .35 },
    { d: 2.4, k: 'cam', key: 'smoke', az: 1.9, over: [330, 88], end: [390, 108], fov: 23, rate: 24 },
    { d: 1.2, k: 'stage', set: 'clash', i: 1, key: 'kiba' },
    { d: 2.4, k: 'stage', set: 'clash', i: 2, key: 'spear', film: [1, .35, .35], air: .0003, rut: .85 },
    { d: 7.2, k: 'pull', key: 'pull', fov: 40, out: .3 },
  ] },
  { t: 12.05, glade: true, items: [
    { d: .6, card: '', key: 'hush' },
    { d: 4.2, k: 'back', id: 'kobayakawa', key: 'back', to: [136.4620, 35.3650], fov: 40, name: '小早川秀秋', place: '西軍　松尾山', sub: '動かぬ一万五千', subAt: .6, subX: .27, subY: .74, subBig: 74, rate: 1 },
  ] },
  { t: 12.14, glade: true, items: [ // 寝返りから西軍の総崩れまで、黒を挟まず一息に
    { d: 1.2, card: '寝返り。', key: 'betray', big: true, hit: 1 },
    { d: 2.1, k: 'stage', set: 'descent', i: 0, key: 'down' },
    { d: 1.5, k: 'stage', set: 'descent', i: 1, key: 'down2' },
    { d: 2.4, k: 'lead', id: 'otani', key: 'otani', name: '大谷吉継', place: '西軍　山中村' },
    { d: 2.4, k: 'stage', set: 'rout', i: 0, key: 'rout', film: [1, .35, .35], air: .0003, rut: .5 },
    { d: 1.2, k: 'stage', set: 'rout', i: 1, key: 'fell', film: [1, .35, .35], air: .0003, rut: .8 },
    { d: 1.2, k: 'stage', set: 'rout', i: 2, key: 'flag', film: [1, .35, .35], air: .0003, rut: .8 },
    { d: 2.4, k: 'stage', set: 'rout', i: 3, key: 'broken', film: [1, .35, .35], air: .0002, rut: .8, sub: '西軍、総崩れ', subAt: .3, subX: .5, subY: .80, subBig: 74 },
    { d: 2.4, k: 'lead', id: 'shimazu', key: 'yoshihiro', name: '島津義弘', place: '西軍　敵中に残る', out: .3 },
  ] },
  { t: 15.2, cine: true, items: [
    { d: .6, card: '', key: 'gap2' },
    { d: 1.8, k: 'cine', i: 100, key: 'nokiguchi', name: '島津勢', place: '西軍　退き口' },
    { d: 2.4, k: 'cine', i: 101, key: 'ii', name: '井伊直政', place: '東軍　追撃' },
    { d: 1.8, k: 'cine', i: 4, key: 'aim' },
    { d: 3.0, k: 'cine', i: 6, at: .7, key: 'shot' },
    { d: 4.8, k: 'cine', i: 7, key: 'fall', out: .6 },
  ] },
  { t: 16.93, home: true, items: [ // 冒頭と対。朝に十七万人の上へ出たカメラが、夕暮れには倒れた兵の上を越えて、誰もいない野へ降りてくる
    { d: 1.2, card: '', key: 'dusk0' },
    { d: 9.0, k: 'home', key: 'dusk', at: [-2350, 50], fov: 40, rate: 1, dusk: 1, duskEl: .09, sub: 'その日のうちに、天下は決まった。', subAt: .5, subEnd: 3.3, title: true, titleAt: 3.6, fadeIn: .5, out: 1.0 },
    { d: .6, card: '', key: 'end' },
  ] },
];
{ let T = 0; for (const s of SECTIONS) { s.T = T; for (const c of s.items) { c.T = T; c.s = s; T = Math.round((T + c.d) * 1000) / 1000; } } }
export const ITEMS = SECTIONS.flatMap((s) => s.items), TOTAL = ITEMS.at(-1).T + ITEMS.at(-1).d, KEY = Object.fromEntries(ITEMS.filter((c) => c.key).map((c) => [c.key, c]));
export const SHOT_AT = 1.8; // 捨て奸の一発が出るまでの秒（cine 6 の中）
// 小早川が駆け下りる道筋 [x, z, 半径]
export const GLADE = [[-2994, 1400, 330], [-3099, 1047, 330], [-3219, 558, 330], [-3300, 250, 300]];
