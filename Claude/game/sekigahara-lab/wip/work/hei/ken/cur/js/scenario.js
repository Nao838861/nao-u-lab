import { Cohorts } from './cohorts.js';
// 史実シナリオ：武将の判断ルール＋イベント（解説カード）＋もしも（if）
import { SIM_DT, setOrder, rout, isBroken } from './sim.js';

const H = (h, m = 0) => h * 3600 + m * 60;

// 部隊ごとの能力（q=戦闘力倍率, fort=陣地の守りの堅さ, morale=初期士気, msens=損害に対する士気の脆さ, retreat=敗走先）
export const PARAMS = {
  ishida: { fixedHQ: true, q: 1.25, fort: 2.2, homeR: 400, msens: 0.9, retreat: [136.4579, 35.3740] },
  sakon: { q: 1.4, fort: 1.8, holdRadius: 40, msens: 0.6, retreat: [136.4588, 35.3705] },
  gamo: { q: 1.2, fort: 2.8, holdRadius: 35, msens: 0.9, noRout: true, retreat: [136.4588, 35.3705] },
  shimazu: { q: 2.2, fort: 1.8, morale: 0.95, msens: 0.5, noRout: true },
  toyohisa: { q: 2.0, fort: 1.8, morale: 0.95, msens: 0.5, noRout: true },
  konishi: { q: 0.8, fort: 1.9, homeR: 400, morale: 0.82, msens: 1.6, retreat: [136.4400, 35.3850] },
  ukita: { q: 1.0, fort: 1.3, holdRadius: 55, msens: 1.25, retreat: [136.4320, 35.3690] },
  otani: { q: 1.7, fort: 1.4, morale: 0.95, retreat: [136.4320, 35.3580] },
  otani2: { q: 1.3, fort: 1.3, retreat: [136.4320, 35.3620] },
  hiratsuka: { q: 1.6, fort: 1.3, morale: 0.95, retreat: [136.4320, 35.3580] },
  kobayakawa: { q: 0.65, morale: 0.8 },
  wakisaka: { q: 0.9 }, kutsuki: { q: 0.9 }, ogawa: { q: 0.9 }, akaza: { q: 0.9 },
  mori: { retreat: [136.5440, 35.3350] }, kikkawa: { retreat: [136.5440, 35.3350] }, ankokuji: { retreat: [136.5440, 35.3350] },
  natsuka: { retreat: [136.5440, 35.3350] }, chosokabe: { retreat: [136.5440, 35.3330] },
  ieyasu: { q: 1.0, fort: 1.2, morale: 0.95 },
  fukushima: { q: 1.2 }, ii: { q: 1.3, speed: 1.0 }, tadayoshi: { q: 1.0 }, honda: { q: 1.6, speed: 1.1 },
  kuroda: { q: 1.2 }, hosokawa: { q: 1.1 }, kato: { q: 1.1 }, todo: { q: 1.1 }, kyogoku: { q: 1.0 },
};

// もしも（if）の選択肢。先頭が通説。3つ目の要素で分類する: 'alt'＝異説（史料の読み方の違い。起きたことは同じ）。
// 分類なし（通説以外）＝もしも（起きたことそのものを変える）。画面ではこの2つを分けて並べる
export const OPTIONS = [
  { id: 'kobaya', label: '小早川秀秋', choices: [['history', '正午、問鉄砲を受けて寝返る'], ['early', '開戦まもなく寝返る（白峰旬らの説）', 'alt'], ['neutral', '最後まで松尾山で傍観'], ['west', '西軍として東軍に攻めかかる']] },
  { id: 'four', label: '脇坂ら4隊', choices: [['history', '小早川に続いて寝返る'], ['loyal', '4隊とも西軍として参戦']] },
  { id: 'ieyasu', label: '徳川家康', choices: [['history', '本陣を予備に回す（毛利が来た場合は迎撃）'], ['fight', '直属の兵を分けて前線に投入する']] },
  { id: 'kikkawa', label: '吉川広家', choices: [['history', '道を塞ぎ、南宮山の毛利勢は動かず'], ['open', '道を開け、毛利勢が家康の背後を突く']] },
  { id: 'shimazu', label: '島津義弘', choices: [['history', '自陣を守り、西軍の敗走後に敵中突破'], ['fight', '三成の要請に応じ、援軍を出す']] },
  { id: 'open', label: '開戦', choices: [['history', '井伊直政・松平忠吉の抜け駆け'], ['fukushima', '先鋒・福島正則が一番に攻める']] },
];
export const DEFAULT_OPTS = Object.fromEntries(OPTIONS.map((o) => [o.id, 'history']));
// 備の兵力・間隔は「もしも」用。通説や不参加時の部隊データは置き換えない。
const IF_FORMATIONS = {
  mori: [
    { key: 'front', n: 4000, east: -144, south: -115 },
    { key: 'wing', n: 3500, east: 105, south: -103 },
    { key: 'reserve', n: 3500, east: 122, south: 115 },
    { key: 'hq', n: 5000, east: 0, south: 0, command: true },
  ],
  ieyasu: [
    { key: 'north', n: 6800, east: -153, south: -165 },
    { key: 'south', n: 6800, east: -156, south: 165 },
    { key: 'rear', n: 6400, east: 205, south: 103 },
    { key: 'hq', n: 10000, east: 0, south: 0, command: true },
  ],
};
export function scenarioUnits(units, opts) {
  const rearAttack = opts.kikkawa === 'open';
  if (!rearAttack && opts.ieyasu !== 'fight') return units;
  return units.map(u => (u.id === 'mori' && rearAttack) ||
    (u.id === 'ieyasu' && (rearAttack || opts.ieyasu === 'fight'))
    ? { ...u, armyLabel: u.name + '隊', alternateFormation: true, formations: IF_FORMATIONS[u.id] } : u);
}

// ── イベント（解説カード）。tag: 史実＝諸史料が一致 / 通説＝広く流布するが史料的検討の余地 / 逸話＝後世の軍記・伝承 / 異説 / うんちく / もしも
export const EVENTS = {
  intro: { map: 'opening', cine: true, title: '天下分け目', tag: 'うんちく', who: ['ishida', 'ieyasu'], cam: 'overview',
    body: '豊臣秀吉の死から2年。天下は、徳川家康の東軍と、石田三成らの西軍に割れた。西は大坂から、東は江戸から。両軍は美濃へ集まり、決戦の時を迎える。' },
  intro_night: { map: 'night', cine: true, title: '関ヶ原、夜明け', tag: 'うんちく', who: ['ishida', 'ieyasu'], cam: 'overview',
    body: '9月14日の夜、雨。西軍は大垣城を出て南宮山の南を回り、関ヶ原へ入る。東軍も赤坂から西へ進む。夜明けの盆地に、両軍あわせて十数万の兵がひしめいている。' },
  fuwa: { map: 'fuwa', cine: true, title: 'なぜ関ヶ原なのか', tag: 'うんちく', cam: 'top',
    body: '北の伊吹山地と南の鈴鹿山脈の間に、近江と美濃を結ぶ低い道筋がある。関ヶ原ではこの東西の道から、北国や伊勢へ向かう街道が分かれる。古代には不破関が置かれ、壬申の乱の戦場にもなった。家康が陣を置いた桃配山は、大海人皇子が兵に桃を配ったという伝説の地だ。' },
  hidetada: { map: 'hidetada', cine: true, title: '来ない3万8千', tag: '史実', who: ['ieyasu'], cam: 'east', focus: ['ieyasu'],
    body: '家康の嫡男・秀忠が率いる徳川の主力3万8千は、まだ信濃にいる。上田城の真田昌幸に足止めされ、この日には間に合わない。家康のまわりを固めるのは、豊臣恩顧の大名たちだ。' },
  otsu: { map: 'otsu', cine: true, title: 'もう一つの戦場、大津城', tag: '史実', who: [],
    body: '同じ頃、近江の大津城では京極高次が籠城し、立花宗茂ら西軍の精鋭1万以上を引きつけている。彼らは、関ヶ原には来られない。' },
  fog: { title: '霧が晴れはじめる', tag: '通説', who: [], cam: 'overview',
    body: '午前8時頃。100m先も見えなかった霧が、ゆっくりと薄れはじめる。白い幕の向こうに、敵の旗が浮かび上がってくる。' },
  nukegake: { title: '先陣は誰か——井伊直政の抜け駆け', tag: '通説', who: ['ii', 'tadayoshi', 'fukushima'], focus: ['ii', 'tadayoshi'], slow: true,
    body: '先鋒は福島正則のはずだった。だが井伊直政が、家康の四男・松平忠吉を連れて福島隊の脇をすり抜ける。「物見だ」と言い張り、宇喜多隊へ鉄砲を撃ちかけた。徳川の手で、戦の口火が切られる。' },
  fukushima_first: { title: '福島正則が先陣', tag: 'もしも', who: ['fukushima', 'ukita'], focus: ['fukushima'], body: '予定どおり、先鋒の福島正則が一番に宇喜多隊へ攻めかかる。' },
  fukushima_clash: { title: '福島正則 vs 宇喜多秀家', tag: '通説', who: ['fukushima', 'ukita'], focus: ['fukushima', 'ukita'], slow: true,
    body: '先を越された福島隊が、宇喜多隊へ猛然と襲いかかる。宇喜多の先鋒・明石全登も一歩も引かない。福島隊の旗が押し戻され、また押し返す。' },
  ishida_attack: { title: '石田隊へ殺到する東軍', tag: '通説', who: ['kuroda', 'hosokawa', 'sakon'], focus: ['ishida', 'kuroda', 'hosokawa'], slow: true,
    body: '黒田長政・細川忠興らの部隊が、笹尾山へ押し寄せる。高みには三成の本陣。その麓、柵の前で島左近が敵を待ち構え、柵の内には蒲生郷舎が控える。' },
  otani_front: { title: '藤堂・京極 vs 大谷隊', tag: '通説', who: ['todo', 'kyogoku', 'yoshiharu'], focus: ['todo', 'kyogoku', 'otani2'],
    body: '藤堂高虎・京極高知が大谷隊に攻めかかる。南西の松尾山では、小早川の1万5千がまだ動かない。' },
  gamo_merge: { title: '蒲生郷舎、石田本隊へ退く', tag: '戦況', who: ['gamo', 'ishida'], focus: ['gamo', 'ishida'], slow: true,
    body: '麓で戦い続けた蒲生隊は、もう持ち場を支えきれない。郷舎は残った兵をまとめ、笹尾山の石田本隊へ退いていく。' },
  ishida_fence: { title: '笹尾山の二重の柵', tag: '通説', who: ['ishida', 'kuroda'], focus: ['ishida', 'sakon', 'kuroda'], slow: true, shot: 'fence',
    body: '笹尾山の斜面には竹の柵が二重に結われ、その内側から鉄砲が火を噴く。石田隊約6千に対し、攻め手は2万近い。頼みは柵と高所だ。' },
  sakon_voice: { title: '鬼左近の「かかれ」', tag: '逸話', who: ['sakon', 'kuroda'], focus: ['sakon'],
    body: '島左近が柵の外へ打って出ては、黒田隊を押し返す。戦場に響きわたる大音声に、黒田の兵は戦のあと何年もうなされることになる。' },
  ishida_hold: { title: '持ちこたえる石田隊', tag: 'うんちく', who: ['ishida'], focus: ['ishida'],
    body: '東軍の攻撃が集中しても、石田隊は崩れない。正面が持ちこたえるうちに、松尾山と南宮山の味方が敵の側面と背後を突けば勝てる。午前の戦いは、むしろ西軍が押していた。' },
  ishida_hold_early: { title: '持ちこたえる石田隊', tag: '異説', who: ['ishida', 'mori', 'shimazu'], focus: ['ishida'],
    body: '石田隊はまだ持ちこたえている。だが朝のうちに小早川が寝返り、南西の大谷隊はすでに崩れた。三成に残る望みは、南宮山の毛利勢と島津だけだ。' },
  ieyasu_commits: { title: '家康、直属の備を前線へ', tag: 'もしも', who: ['ieyasu'], focus: ['ieyasu', 'ishida', 'ukita'], slow: true,
    body: '家康は本陣を残し、直属の北の備を石田勢へ、南の備を宇喜多勢へ向ける。後ろの備はまだ本陣のそばにいる。' },
  ieyasu_screen: { title: '徳川の後備、毛利を迎え撃つ', tag: 'もしも', who: ['ieyasu', 'mori'], focus: ['ieyasu', 'mori'], slow: true,
    body: '南宮山を下りた毛利勢が徳川の陣に食い込んだ。家康は本陣をその場に留め、後ろの備を迎撃に出す。' },
  ieyasu_reserve: { title: '家康本陣は戦わない', tag: '通説', who: ['ieyasu', 'fukushima', 'kuroda'], focus: ['ieyasu'],
    body: '家康直属の3万は、ほとんど動かない。血を流しているのは福島・黒田ら豊臣恩顧の大名たちだ。徳川の兵は温存し、彼らに手柄を立てさせて、天下取りの味方に縛りつける。' },
  ishida_isolated: { title: '孤立する笹尾山', tag: '通説', who: ['ishida'], focus: ['ishida'], shot: 'sasao', slow: true,
    body: '小西・宇喜多の両隊が退いた。その陣の前で戦っていた東軍が向きを変え、笹尾山の麓に残る三成の馬印へ進んでいく。' },
  sakon_last: { title: '島左近の最期', tag: '逸話', who: ['sakon'], focus: ['ishida'],
    body: '島左近の姿が、戦場から消えた。最後に打って出て討ち死にしたのか、落ち延びたのか、見届けた者はいない。遺体は見つからず、のちに各地に「左近の墓」が生まれる。' },
  breakout_ieyasu: { title: '家康本陣の目の前を', tag: '通説', who: ['shimazu', 'ieyasu'], focus: ['shimazu', 'ieyasu'], slow: true,
    body: '島津勢が、家康本陣の目の前をかすめて駆け抜ける。3万の本陣は動かない。勝ちの決まった今、死に物狂いの島津とぶつかる理由はない。' },
  sakon: { title: '島左近、撃たれる', tag: '通説', who: ['sakon', 'kuroda'], focus: ['sakon', 'kuroda'], slow: true,
    body: '笹尾山の麓で、黒田の鉄砲衆が島隊に弾を浴びせる。左近が撃たれた。家臣たちが左近を抱え、柵の内へ運び込む。島隊の旗も前線を離れ、柵の内へ下がっていく。' },
  taiho: { title: '石田隊の大筒', tag: '通説', who: ['ishida'], focus: ['ishida', 'kuroda'], shot: 'fence',
    body: '石田隊が大筒（大砲）を撃ち放つ。笹尾山の前は硝煙に包まれた。' },
  noroshi: { title: '狼煙、上がる', tag: '通説', who: ['ishida', 'kobayakawa', 'mori'], focus: ['ishida', 'kobayakawa', 'mori'], shot: 'signal', slow: true,
    body: '三成は笹尾山から狼煙を上げ、松尾山の小早川と南宮山の毛利勢に合図を送った。いま動けば挟み撃ちで勝てる。だが、どちらも動かない。' },
  // 「もしも」で条件を変えた回の狼煙。その回の展開と矛盾しない文面にする
  noroshi_early: { title: '狼煙、上がる', tag: '異説', who: ['ishida', 'mori'], focus: ['ishida', 'mori'], shot: 'signal', slow: true,
    body: '三成は狼煙を上げ、南宮山の毛利勢に合図を送った。松尾山の小早川は、すでに敵に回っている。頼みの毛利勢も、動かない。' },
  noroshi_open: { title: '狼煙、上がる', tag: 'もしも', who: ['ishida', 'mori', 'kobayakawa'], focus: ['ishida', 'kobayakawa', 'mori'], shot: 'signal', slow: true,
    body: '三成は狼煙を上げ、松尾山と南宮山に合図を送った。松尾山は動かない。だが南宮山では、毛利勢が山を下る支度を始めた。' },
  noroshi_early_open: { title: '狼煙、上がる', tag: 'もしも', who: ['ishida', 'mori'], focus: ['ishida', 'mori'], shot: 'signal', slow: true,
    body: '三成は狼煙を上げ、南宮山の毛利勢に合図を送った。小早川はすでに敵に回ったが、南宮山では毛利勢が山を下る支度を始めた。' },
  bento: { title: '宰相殿の空弁当', tag: '逸話', who: ['mori', 'kikkawa'], focus: ['mori', 'kikkawa'], shot: 'nangu', slow: true,
    body: '南宮山の毛利秀元は、山を下りられない。前に陣取る吉川広家が、道をふさいで動かないのだ。吉川はひそかに東軍と通じている。そこへ、三成からの催促の使者が駆けつける。世にいう「宰相殿の空弁当」である。' },
  mori_descend: { title: '毛利勢、下山', tag: 'もしも', who: ['mori', 'chosokabe', 'ikeda'], focus: ['mori', 'kikkawa', 'ikeda', 'asano'], slow: true,
    body: '吉川広家が道を開けた。吉川・長宗我部らが池田輝政・浅野幸長らと交戦する間に、毛利秀元の本隊は南宮山の麓を回り、家康本陣の背後へ向かう。' },
  mori_rear: { title: '毛利勢、家康本陣の背後へ', tag: 'もしも', who: ['mori', 'ieyasu'], focus: ['mori', 'ieyasu'], slow: true,
    body: '後方の押さえを回り込んだ毛利秀元の本隊が、家康本陣の背後から攻めかかる。東軍は正面だけを向いて戦ってはいられなくなった。' },
  shimazu_envoy: { title: '島津の陣に援軍の使い', tag: '逸話', who: ['toyohisa', 'shimazu'], focus: ['toyohisa'], slow: true,
    body: '薩摩から西軍に加わった島津義弘と甥の豊久は、合わせて約千五百の兵で自陣を守っていた。そこへ三成の使者が来る。馬上から加勢を求めた使者を、豊久が無礼だと追い返したという。' },
  mitsunari_visit: { title: '三成みずから島津陣へ', tag: '逸話', who: ['ishida', 'toyohisa'], focus: ['shimazu', 'toyohisa'],
    body: '使者は援軍を得られずに戻った。今度は三成自身が島津の陣を訪ねたという。応じたのは甥の豊久だった。三成の求めに、その場では兵を出さなかった。' },
  shimazu_join: { title: '島津、援軍に立つ', tag: 'もしも', who: ['shimazu', 'toyohisa'], focus: ['shimazu', 'toyohisa'], slow: true,
    body: '三成から加勢を求める使者が来た。義弘は要請を受け入れ、甥の豊久とともに陣を出る。西軍の味方を支えようと、島津勢が東軍へ向かう。' },
  ieyasu_move: { title: '家康、本陣を前へ', tag: '通説', who: ['ieyasu'], focus: ['ieyasu'],
    body: '戦が膠着する。家康は桃配山から陣場野へ本陣を進め、諸隊を励ます。' },
  tsume: { title: '爪を噛む家康', tag: '逸話', who: ['ieyasu', 'kobayakawa'], focus: ['ieyasu'], shot: 'camp',
    body: '寝返るはずの小早川が、まだ動かない。桃配山から前へ出た家康の本陣に、苛立ちが満ちる。家康は、知らず知らず爪を噛んでいる。' },
  toi_deppo: { title: '問鉄砲', tag: '通説', who: ['ieyasu', 'kobayakawa'], focus: ['kobayakawa', 'ieyasu'], slow: true, shot: 'order', realtimeTalk: true,
    body: '業を煮やした家康が、ついに動く。松尾山の小早川陣へ、鉄砲が撃ちかけられる。世にいう「問鉄砲」だ。' },
  kobaya_betray: { title: '小早川秀秋、寝返る', tag: '通説', who: ['kobayakawa', 'otani'], focus: ['kobayakawa', 'hiratsuka', 'otani'], slow: true, shot: 'descent',
    body: '松尾山の小早川勢1万5千が、山を駆け下りる。向かう先は、味方のはずの大谷隊。勝敗の天秤が、大きく傾く。' },
  kobaya_early: { title: '開戦まもなく、小早川が寝返る', tag: '異説', who: ['kobayakawa', 'otani'], focus: ['kobayakawa', 'otani'], slow: true, shot: 'descent',
    body: '開戦からまもなく、小早川勢が松尾山を駆け下り、西軍に襲いかかる。問鉄砲を待つまでもない。戦いは早くも決着へ向かう。' },
  kobaya_neutral: { title: '小早川、動かず', tag: 'もしも', who: ['kobayakawa'], focus: ['kobayakawa'], slow: true, cam: 'matsuo',
    body: '問鉄砲にも秀秋は動かない。松尾山の1万5千は最後まで傍観を決めこむ。' },
  kobaya_west: { title: '小早川、東軍を攻める', tag: 'もしも', who: ['kobayakawa', 'todo'], focus: ['kobayakawa', 'todo'], slow: true, cam: 'matsuo',
    body: '秀秋は西軍として松尾山を下り、藤堂・京極隊の側面に襲いかかった。' },
  otani_push: { title: '大谷吉継、小早川の先手を押し返す', tag: '通説', who: ['otani', 'kobayakawa'], focus: ['otani', 'kobayakawa'], slow: true, shot: 'clash',
    body: '松尾山から下ってきた小早川勢を、吉継の備えが迎え撃つ。押し合ううち、小早川の先手が来た道を下がり始めた。大谷勢は数にまさる相手をたびたび押し返したと伝わる。' },
  four_betray: { title: '脇坂・朽木・小川・赤座も寝返る', tag: '通説', who: ['wakisaka', 'kutsuki', 'otani'], focus: ['wakisaka', 'ogawa', 'otani'], slow: true,
    body: '大谷隊の脇を固めていた脇坂・朽木・小川・赤座の4隊までが寝返り、大谷隊に襲いかかる。挟まれた大谷隊は、もう支えきれない。' },
  four_loyal: { title: '4隊は踏みとどまる', tag: 'もしも', who: ['wakisaka', 'otani'], focus: ['wakisaka', 'otani'], body: '脇坂ら4隊は寝返らず、大谷隊とともに小早川勢を迎え撃つ。' },
  four_west_field: { title: '脇坂ら四将、大谷勢の加勢に出る', tag: 'もしも', who: ['wakisaka','ogawa'], focus: ['wakisaka','ogawa','todo','kyogoku'],
    body: '松尾山の麓から四隊が動く。脇坂・朽木は藤堂隊へ、小川・赤座は京極隊へ。大谷勢が戦ってきた藤古川の戦線に、南から味方が加わる。' },
  hiratsuka_die: { title: '平塚為広・戸田勝成、討死', tag: '通説', who: ['tamehiro', 'toda'], focus: ['hiratsuka'],
    body: '大谷隊の脇を支えていた平塚為広と戸田勝成も、最後まで踏みとどまる。二人はこの戦場で討ち死にした。' },
  yoshitsugu: { title: '大谷吉継、自害', tag: '通説', who: ['otani'], focus: ['otani'], realtimeTalk: true, talkTimeScale: 1, lineTrimMs: 3000,
    body: '崩れゆく陣で、吉継のもとに平塚為広の歌が届く。吉継は友に別れの歌を返し、自害したと伝わる。家臣の湯浅五助は、敵に渡らぬよう主の首を隠した。' },
  konishi_pressure: { title: '小西隊の一角が退く', tag: '戦況', focus: ['konishi'], shot: 'front',
    body: '小西隊の前列はまだ東軍と交戦している。その後ろでは、持ち場を離れた兵が島津陣の方へ退き始めた。' },
  ukita_pressure: { title: '宇喜多の備が持ちこたえられなくなる', tag: '戦況', focus: ['ukita'], shot: 'front',
    body: '南天満山の麓で宇喜多勢の一部が退き始めた。ほかの備はまだ持ち場にいる。前線と秀家の本隊の間に間隔が開いていく。' },
  konishi_flee: { title: '小西隊、崩れる', tag: '通説', who: ['konishi'], focus: ['konishi'], shot: 'rout', realtimeTalk: true,
    body: '大谷隊が崩れて側面が開き、小西隊も崩れる。行長は伊吹山中へ逃れていく。' },
  ukita_flee: { title: '宇喜多隊、総崩れ', tag: '通説', who: ['ukita', 'kobayakawa'], focus: ['ukita'], shot: 'rout', slow: true, realtimeTalk: true,
    body: '南天満山の麓で踏みとどまっていた宇喜多勢の戦列が崩れた。秀家の本隊が退き始め、まだ持ち場にいた備も後に続く。' },
  mitsunari_flee: { title: '石田隊が崩れ、三成が笹尾山を離れる', tag: '通説', who: ['ishida'], focus: ['ishida'], slow: true,
    body: '石田隊が崩れた。三成は笹尾山を離れ、伊吹山の方へ落ちていく。' },
  shimazu_shoot: { title: '味方であっても撃つ', tag: '逸話', who: ['shimazu'], shot: 'shimazu-camp', slow: true, realtimeTalk: true,
    body: '島津勢は陣を守るため、逃げ込む味方にも鉄砲を向けたという。ここでは小西隊の一部が先に退き、笹尾山の南にある島津陣の手前で銃声を聞く場面として再現した。' },
  shimazu_alone: { title: '取り残された島津', tag: '逸話', who: ['shimazu', 'toyohisa'], focus: ['shimazu', 'toyohisa'], slow: true,
    body: '笹尾山から石田の旗が消えた。陣を保ってきた島津勢は、味方が退くと敵中に取り残された。家康のもとへ討ち入ると言い出した義弘を、甥の豊久が引き止めたと伝わる。' },
  pursuit: { title: '追手、迫る', tag: '通説', who: ['ii', 'tadayoshi', 'honda'], focus: ['honda', 'tadayoshi', 'ii', 'shimazu'], slow: true,
    body: '井伊直政・松平忠吉・本多忠勝が馬を飛ばして追う。狙うは義弘の首。勝負の決まった戦場に残った、最後の大手柄だ。' },
  sute_first: { title: '最初の一組が残る', tag: '通説', slow: true,
    body: '街道に一組が踏みとどまる。義弘の旗は、その先へ遠ざかっていく。' },
  sute_again: { title: 'また一組、残る', tag: '通説', slow: true,
    body: '追手が追いつくたびに、次の組が道に座りこむ。追う側は進むほどに、先頭を駆ける大将が撃たれていく。' },
  toyohisa_stand: { title: '豊久、踏みとどまる', tag: '通説', who: ['toyohisa', 'shimazu'], focus: ['toyohisa', 'shimazu'], slow: true,
    body: '列の後ろへ下がった豊久の手勢に、追手の先頭が迫った。ここで退けば、次は義弘の本隊に追いつかれる。豊久は街道で足を止める。伯父を逃がすための、最後の大きな捨て奸だった。' },
  shimazu_legacy: { title: '前へ逃げた島津、その後', tag: 'うんちく', who: ['shimazu', 'ieyasu'], focus: ['shimazu'], slow: true,
    body: '敵に背を見せず、前へ逃げた島津に家康は手を焼いた。島津家は領地を守り抜き、260年後、その薩摩が徳川の幕府を倒す。鹿児島では今も、鎧姿でこの日を偲んで歩く「妙円寺詣り」が続いている。' },
  breakout: { title: '島津の退き口——前へ退く', tag: '通説', who: ['shimazu', 'toyohisa'], focus: ['shimazu', 'toyohisa', 'ieyasu'], slow: true,
    body: '義弘が選んだ退路は、後ろの伊吹山ではなく前だった。山へ逃げれば、逃げ惑う味方と追う敵に呑まれて全滅する。勝ちに浮かれた敵のど真ん中を突き抜け、伊勢街道から薩摩を目指す。' },
  sutegamari: { title: '捨て奸（すてがまり）', tag: '通説', who: ['shimazu'], focus: ['shimazu'], slow: true, freezeOnEvent: true,
    body: '追手が迫ると、島津は数人から数十人をその場に残す。残った兵は座り込んで鉄砲を構え、馬上の大将を狙い撃つ。生きて帰る望みはない。全滅するまで撃ち続け、そのあいだに本隊が逃げる。これが「捨て奸」だ。' },
  ii_wound: { title: '井伊直政、撃たれる', tag: '通説', who: ['ii'], focus: ['ii'], slow: true,
    body: '捨て奸の一発が、先頭を駆ける井伊直政を撃ち抜いた。直政は落馬し、この傷がもとで2年後に世を去る。' },
  honda_fall: { title: '本多忠勝、落馬', tag: '逸話', who: ['honda'], focus: ['honda'], slow: true,
    body: '本多忠勝の馬が撃たれ、忠勝は地面に投げ出される。生涯57度の戦で傷一つ負わなかった猛将の足が、ここで止まる。' },
  toyohisa_die: { title: '島津豊久、討死', tag: '通説', who: ['toyohisa'], focus: ['toyohisa'], slow: true,
    body: '豊久が、烏頭坂のあたりで討たれた。31歳。伯父を逃がすための、最後の盾だった。' },
  chojuin: { title: '長寿院盛淳、身代わりに', tag: '通説', slow: true,
    body: '家老の長寿院盛淳は、義弘の陣羽織をまとって「我こそ島津兵庫頭」と名乗り、追手を引きつけて討死した。' },
  shimazu_escape: { title: '島津義弘、逃げ切る', tag: '通説', who: ['shimazu'], focus: ['shimazu'], slow: true, freezeOnEvent: true,
    body: '追手を振り切った。義弘は伊勢から大坂を経て、海路で薩摩を目指す。関ヶ原に入った約1,500のうち、薩摩の土を踏めるのは80余人にすぎない。' },
  nangu_withdraw: { title: '南宮山の諸隊、戦わずに退く', tag: '史実', who: ['mori', 'kikkawa', 'chosokabe'], focus: ['mori', 'chosokabe'], cam: 'nangu', brief: true,
    body: '南宮山の毛利秀元らは、一戦も交えずに退いていく。吉川の内通で守ったはずの毛利家は、戦後、120万石から約37万石へ減らされることになる。' },
  nangu_return: { title: '南宮山の諸隊、戦場を離れる', tag: 'もしも', brief: true, focus: ['mori', 'kikkawa'],
    body: '東軍の勝利を受け、南宮山から参戦した諸隊も戦場を離れる。' },
  east_win: { title: '東軍の勝利', tag: '史実', who: ['ieyasu'], cam: 'overview', slow: true,
    body: '西軍の主力が崩れ、天下分け目の戦いは東軍の勝利に終わった。勝負は、わずか半日で決した。' },
  kobaya_west_pincer: { title: '小早川、松尾山を下る', tag: 'もしも', who: ['kobayakawa', 'ukita', 'fukushima'], focus: ['kobayakawa', 'fukushima'], slow: true, cam: 'matsuo',
    body: '秀秋は西軍として参戦する。松尾山の1万5千余りが、宇喜多勢と向き合う東軍の南の戦線へ向かう。' },
  kobaya_breakthrough: { title: '小早川、東軍の南の戦線を破る', tag: 'もしも', who: ['kobayakawa', 'fukushima', 'ukita'], focus: ['kobayakawa', 'fukushima', 'ukita'], slow: true,
    body: '松尾山から下った小早川隊が、宇喜多勢と交戦中の東軍を横から突く。最初の隊が退き、小早川隊はその空いた持ち場を越えて隣の隊へ向かう。' },
  east_line_crack: { title: '東軍の崩れ、隣の隊へ', tag: 'もしも', who: ['kobayakawa', 'ieyasu'], focus: ['kobayakawa', 'ieyasu'], slow: true,
    body: '南の戦線で複数の隊が持ち場を離れ、崩れが広がる。背後の毛利に兵を割いた家康は、空いた戦線を埋められない。' },
  rear_reserve: { title: '東軍、背後へ兵を回す', tag: 'もしも', who: ['ieyasu', 'honda', 'tadayoshi'], focus: ['ieyasu', 'mori', 'tadayoshi', 'honda'], slow: true,
    body: '正面では西軍が持ちこたえ、松尾山から下った小早川も戦い始めた。家康は背後の毛利を食い止めるため、本多忠勝と松平忠吉を本陣の後ろへ回す。忠吉が離れた分、正面の押さえが薄くなった。' },
  ieyasu_gives_ground: { title: '挟撃を受け、家康本陣が後退', tag: 'もしも',
    who: ['ieyasu', 'mori', 'kobayakawa'], focus: ['ieyasu', 'mori', 'kobayakawa'], slow: true,
    body: '小早川が南の戦線を抜け、本陣まで届いた。背後の毛利と同時に攻められた家康は陣を保てず、隊列を残したまま北へ押し戻される。まだ戦場からは退かない。' },
  ieyasu_withdraw: { title: '家康、本陣を引く', tag: 'もしも', who: ['ieyasu', 'mori'], focus: ['ieyasu', 'mori'], slow: true,
    body: '本陣を下げても小早川と毛利が追いすがり、立て直せない。家康は残る兵をまとめて、今度は戦場そのものから退く。' },
  west_win: { title: '西軍の勝利', tag: 'もしも', who: ['ishida'], cam: 'overview', slow: true, body: '東軍が崩れた。歴史は別の道を歩みはじめる。' },
  west_win_withdrawal: { title: '西軍の勝利', tag: 'もしも', who: ['ishida', 'mori', 'ieyasu'], cam: 'overview', slow: true,
    body: '家康の撤退を受け、東軍は各隊を戦線から引き揚げる。西軍が関ヶ原の戦場を押さえた。' },
  draw: { title: '日没——決着つかず', tag: 'もしも', who: [], cam: 'overview', slow: true, body: '日が暮れ、両軍は兵を収めた。勝敗は翌日以降に持ち越される。' },
  finale: { map: 'finale', cine: true, title: '天下分け目、その後', tag: 'うんちく', who: ['ieyasu', 'ishida'],
    body: '関ヶ原の戦いは、わずか半日で東軍の勝利に終わった。3年後、家康は征夷大将軍となって江戸に幕府を開く。15年後には大坂の陣で豊臣家が滅び、260年余りの泰平の世が始まる。' },
  kubi: { title: '勝って兜の緒を締めよ', tag: '逸話', who: ['ieyasu'], focus: ['ieyasu'], slow: true,
    body: '戦いのあと、首実検の場。それまで兜をかぶらずに采配を振るっていた家康が、初めて兜をかぶり、緒をきつく締める。' },
};

// 敗走メッセージ（固有イベントのない部隊用）
export function routText(S, e) {
  const u = S.byId[e.unit];
  if (e.why === 'withdraw') return null; // 固有カードで説明済み。
  const by = (e.by || []).slice(0, 4).join('・');
  const cause = e.why === 'loss' ? '兵の多くを失い' : e.why === 'collapse' ? '味方の総崩れに巻き込まれ' : '士気が持たずに';
  const dir = ['sakon', 'gamo'].includes(u.id) ? '笹尾山の麓の陣へ' : u.origSide === 'W' ? (u.retreat ? '後方の山へ' : '西へ') : '東へ';
  return { title: `${u.name}隊、崩れる`, tag: '戦況', focus: [u.id], who: [u.id], slow: true, pause: true,
    body: `${by ? by + 'の攻撃を受けて、' : ''}${u.name}隊が${cause}崩れた。残る約${Math.round(u.n).toLocaleString()}人が${dir}退いていく（死傷 約${Math.round(u.killed).toLocaleString()}人）。` };
}

// ── 判断ルール ──
export function makeBrain(opts = DEFAULT_OPTS) {
  const O = { ...DEFAULT_OPTS, ...opts };
  const historical = OPTIONS.every(({ id }) => O[id] === DEFAULT_OPTS[id]);
  const rules = [];
  const at = (t, id, fn) => rules.push({ id, when: (S) => S.t >= t, fn });
  const when = (id, cond, fn) => rules.push({ id, when: cond, fn });
  const attack = (S, id, target) => setOrder(S, id, { type: 'attack', target });
  const U = (S, id) => S.byId[id];
  const parts = u => u.parts ?? [u];
  const faction = u => u.group ?? u;
  const contact = (u, v) => parts(u).some(p => !isBroken(p) &&
    p.contacts.some(c => faction(c) === v && !isBroken(c)));
  // 「本隊だけ進んで脇の備が元の場所に戻る」を避ける。合流先でも出発時の間隔を保つ。
  const marchArmy = (S, id, order, speed, spacing = 1, keep = () => false) => {
    const army = U(S,id);
    if (!army.parts) { army.speed = speed; setOrder(S,id,order); return; }
    army.speed = speed;
    const base = army.flag;
    for (const p of army.parts) {
      if (keep(p)) continue;
      const f = p.def.formations.find(f => p.id === id + '_' + f.key);
      const dx = f.east * spacing, dz = f.south * spacing;
      p.speed = speed;
      const own = order.type === 'path' ? { ...order, pts: order.pts.map(([x,z]) => [x+dx,z+dz]) }
        : { ...order, x: order.x+dx, z: order.z+dz };
      setOrder(S,p.id,own);
    }
    army.order = base.order;
  };
  const broken = (S, ...ids) => ids.every((id) => isBroken(S.byId[id]));
  const near = (S, a, b, d) => Math.hypot(U(S, a).x - U(S, b).x, U(S, a).z - U(S, b).z) < d;

  at(H(7, 30), 'intro', (S) => S.emit('intro'));
  at(H(7, 30), 'intro_night', (S) => S.emit('intro_night'));
  at(H(7, 36), 'fuwa', (S) => S.emit('fuwa'));
  at(H(7, 43), 'hidetada', (S) => S.emit('hidetada'));
  at(H(7, 50), 'otsu', (S) => S.emit('otsu'));
  at(H(7, 56), 'fog', (S) => S.emit('fog'));
  // 島津は最初から孤高
  at(H(7, 30), 'shimazu_stance', (S) => {
    if (O.shimazu === 'history') { setOrder(S, 'shimazu', { type: 'aloof' }); setOrder(S, 'toyohisa', { type: 'aloof' }); }
  });
  // 開戦
  at(H(8, 0), 'open', (S) => {
    if (O.open === 'history') { attack(S, 'ii', 'ukita'); attack(S, 'tadayoshi', 'ukita'); S.emit('nukegake'); }
    else { attack(S, 'fukushima', 'ukita'); S.emit('fukushima_first'); }
  });
  at(H(8, 6), 'fukushima', (S) => {
    attack(S, 'fukushima', 'ukita');
    if (O.open === 'history') S.emit('fukushima_clash');
    else { attack(S, 'ii', 'ukita'); attack(S, 'tadayoshi', 'ukita'); }
  });
  at(H(8, 12), 'ishida_attack', (S) => {
    attack(S, 'kuroda', 'sakon'); attack(S, 'takenaka', 'sakon'); attack(S, 'hosokawa', 'gamo');
    attack(S, 'kato', 'ishida'); attack(S, 'tanaka', 'ishida'); attack(S, 'kanamori', 'gamo');
    S.emit('ishida_attack');
  });
  at(H(8, 18), 'otani_front', (S) => {
    attack(S, 'todo', 'otani2'); attack(S, 'kyogoku', 'otani2'); attack(S, 'terazawa', 'ukita');
    attack(S, 'tsutsui', 'konishi'); attack(S, 'oda', 'konishi'); attack(S, 'furuta', 'konishi'); attack(S, 'ikoma', 'konishi');
    S.emit('otani_front');
  });
  at(H(8, 35), 'ishida_fence', (S) => S.emit('ishida_fence'));
  when('sakon_voice', (S) => S.t >= H(9, 15) && !isBroken(U(S, 'sakon')) && U(S, 'sakon').fighting, (S) => S.emit('sakon_voice'));
  at(H(10, 25), 'ishida_hold', (S) => { if (!isBroken(U(S, 'ishida'))) S.emit(O.kobaya === 'early' ? 'ishida_hold_early' : 'ishida_hold'); });
  when('ieyasu_reserve', (S) => S.t >= H(12, 50) && !U(S,'ieyasu').parts && (O.kikkawa !== 'open' || O.kobaya !== 'west' || !S.fired.has('mori_rear')) && !isBroken(U(S, 'ieyasu')), (S) => S.emit('ieyasu_reserve'));
  const southOpen = S => S.fired.has('ukita_flee') && isBroken(U(S, 'konishi')) && !isBroken(U(S, 'ishida'));
  when('ishida_flank', southOpen, S => {
    // 両隣の戦線がなくなれば、正面を固めた陣の防御補正を解く。
    U(S, 'ishida').fort = 1;
  });
  when('ishida_isolated', S => {
    const start = S.flags.sasaoAdvance;
    if (!southOpen(S) || !start) return false;
    const u = U(S, start.id);
    return !isBroken(u) && u.order.target === 'ishida' && Math.hypot(u.x - start.x, u.z - start.z) >= 100;
  }, S => {
    S.emit('ishida_isolated', { column: S.flags.sasaoAdvance.id });
  });
  when('sakon_last', (S) => S.fired.has('mitsunari_flee') && S.t >= (S.flags.sakonLastAt ||= S.t + 150), (S) => S.emit('sakon_last'));
  when('breakout_ieyasu', (S) => U(S, 'shimazu').order.type === 'path' && Math.hypot(U(S, 'shimazu').x - U(S, 'ieyasu').x, U(S, 'shimazu').z - U(S, 'ieyasu').z) < 520, (S) => S.emit('breakout_ieyasu'));
  when('sakon', (S) => S.t >= H(9, 50) && U(S, 'sakon').fighting && !isBroken(U(S, 'sakon')), (S) => {
    const u = U(S, 'sakon');
    setOrder(S, u.id, { type: 'path', pts: [S.xz(136.4597, 35.3701)], i: 0, speed: 3.3, disengage: true });
    u.morale -= 0.12; u.q *= 0.6; S.emit('sakon');
  });
  when('sakon_inside', (S) => !isBroken(U(S, 'sakon')) && U(S, 'sakon').order.done,
    (S) => setOrder(S, 'sakon', { type: 'hold' }));
  at(H(10, 12), 'taiho', (S) => { S.flags.cannon = S.t; S.emit('taiho'); });
  at(H(10, 40), 'noroshi', (S) => {
    S.flags.noroshi = S.t;
    const early = O.kobaya === 'early', open = O.kikkawa === 'open';
    S.emit(early && open ? 'noroshi_early_open' : early ? 'noroshi_early' : open ? 'noroshi_open' : 'noroshi');
  });
  at(H(11, 0), 'mori', (S) => {
    if (O.kikkawa === 'history') S.emit('bento');
    else {
      for (const id of ['kikkawa', 'mori', 'ankokuji', 'natsuka', 'chosokabe']) setOrder(S, id, { type: 'hold' });
      // 道を開ける隊と、押さえの外側から本陣へ向かう毛利本隊を分ける。
      attack(S, 'kikkawa', 'yamauchi'); attack(S, 'ankokuji', 'ikeda');
      attack(S, 'natsuka', 'asano'); attack(S, 'chosokabe', 'asano');
      attack(S, 'ikeda', 'ankokuji'); attack(S, 'asano', 'chosokabe'); attack(S, 'yamauchi', 'kikkawa'); attack(S, 'arima', 'kikkawa');
      marchArmy(S, 'mori', { type: 'path', pts: [[136.4952,35.3515], [136.4880,35.3562], [136.4858,35.3635]].map(p => S.xz(...p)),
        i: 0, speed: 1.35 }, 1.35, .67);
      S.emit('mori_descend');
    }
  });
  const atIeyasuRear = S => {
    const m = U(S,'mori'), h = U(S,'ieyasu'), x = m.x - h.x, z = m.z - h.z;
    const a = h.face * Math.PI / 180;
    return -x * Math.sin(a) + z * Math.cos(a) > 0.5 * Math.hypot(x,z);
  };
  when('mori_turn_on_hq', S => O.kikkawa === 'open' && !S.result && !isBroken(U(S,'mori')) &&
    U(S,'mori').order.type === 'path' && U(S,'mori').order.done && (atIeyasuRear(S) || S.flags.moriReachedCamp), S => {
    const m = U(S,'mori'), h = U(S,'ieyasu');
    for (const p of parts(m)) {
      const target = h.parts && p.id.endsWith('_wing') ? 'ieyasu_north'
        : h.parts && p.id.endsWith('_reserve') ? 'ieyasu_south' : 'ieyasu';
      setOrder(S,p.id,{type:'attack',target,closeBy:38});
    }
    if (m.flag) m.order = m.flag.order;
  });
  when('mori_rear', S => O.kikkawa === 'open' && !S.result && !isBroken(U(S,'mori')) &&
    U(S,'mori').order.target === 'ieyasu' && contact(U(S,'mori'), U(S,'ieyasu')) &&
    (atIeyasuRear(S) || S.flags.moriReachedCamp), S => {
    S.emit('mori_rear');
  });
  // 本隊が行軍路を抜けきる前にも、毛利の先着した備が家康本陣に当たる。
  const moriAtCamp = S => [U(S,'ieyasu_hq'),U(S,'ieyasu_rear')].some(p =>
    p && !isBroken(p) && p.contacts.some(c => faction(c).id === 'mori' && !isBroken(c)));
  when('ieyasu_screen', S => O.kikkawa === 'open' && !S.result &&
    (moriAtCamp(S) || S.fired.has('mori_rear')), S => {
    if (moriAtCamp(S)) S.flags.moriReachedCamp = true;
    const h = U(S,'ieyasu'), hq = U(S,'ieyasu_hq');
    setOrder(S,hq.id,{type:'hold'});
    h.order = hq.order;
    setOrder(S,'ieyasu_rear',{type:'attack',target:'mori',closeBy:25});
    S.emit('ieyasu_screen');
  });
  at(H(11, 15), 'envoy', (S) => {
    if (O.shimazu === 'history') S.emit('shimazu_envoy');
    else { attack(S, 'shimazu', 'ii'); attack(S, 'toyohisa', 'tadayoshi'); S.emit('shimazu_join'); }
  });
  at(H(11, 30), 'ieyasu_move', (S) => {
    // 床几場（最後陣跡 136.465098, 35.365809）を隊の前面に置き、3万の兵はその後ろ（東）に広がるよう中心を東北東へずらす
    const [x, z] = S.xz(136.4690, 35.3668);
    const pinned = S.fired.has('ieyasu_screen');
    // 接敵が先なら本陣の前進を再発令しない。前線投入の指示は北・南の備だけに出す。
    if (pinned && O.ieyasu !== 'fight') return;
    marchArmy(S, 'ieyasu', { type: 'move', x, z }, .7, 1,
      p => pinned && (p.id === 'ieyasu_hq' || p.id === 'ieyasu_rear'));
    if (!pinned) S.emit('ieyasu_move');
  });
  when('ieyasu_commits', S => O.ieyasu === 'fight' && !S.result && !!U(S,'ieyasu_north') &&
    S.fired.has('rule:ieyasu_move') && U(S,'ieyasu_hq').order.type === 'hold', S => {
    const north = ['ishida','konishi','ukita'].find(id=>!isBroken(U(S,id)));
    const south = ['ukita','otani2','otani','konishi'].find(id=>!isBroken(U(S,id)));
    if(north) setOrder(S,'ieyasu_north',{type:'attack',target:north,closeBy:28});
    if(south) setOrder(S,'ieyasu_south',{type:'attack',target:south,closeBy:30});
    if(north || south) S.emit('ieyasu_commits');
  });
  at(H(11, 37), 'mitsunari_visit', (S) => { if (O.shimazu === 'history') S.emit('mitsunari_visit'); });
  at(H(11, 48), 'tsume', (S) => { if (O.kobaya === 'history' || O.kobaya === 'neutral') S.emit('tsume'); });
  // 小早川
  // 松尾山を下った小早川は大谷本隊へ。再攻撃でも大谷方面の戦線に留まる。
  const pressOtani = (S) => setOrder(S, 'kobayakawa', { type: 'attack', target: 'otani',
    targets: ['hiratsuka', 'otani', 'otani2', ...(O.four === 'loyal' ? ['wakisaka', 'kutsuki', 'ogawa', 'akaza'] : [])] });
  const betray = (S) => {
    const k = U(S, 'kobayakawa'); k.side = 'E'; k.speed = 1.4;
    pressOtani(S);
    S.flags.betrayT = S.t;
  };
  if (O.kobaya === 'history') {
    at(H(12, 0), 'toi', (S) => S.emit('toi_deppo'));
    at(H(12, 6), 'betray', (S) => { betray(S); S.emit('kobaya_betray'); });
  } else if (O.kobaya === 'early') {
    at(H(8, 25), 'betray', (S) => { betray(S); S.emit('kobaya_early'); });
  } else if (O.kobaya === 'neutral') {
    at(H(12, 0), 'toi', (S) => S.emit('toi_deppo'));
    at(H(12, 6), 'kneutral', (S) => S.emit('kobaya_neutral'));
  } else if (O.kobaya === 'west') {
    at(H(12, 0), 'kwest', (S) => { U(S, 'kobayakawa').q = 0.9; U(S, 'kobayakawa').speed = 1.1; attack(S, 'kobayakawa', 'todo'); S.emit('kobaya_west', O.kikkawa === 'open' ? { pincer: true } : undefined); });
  }
  // 本隊の手前で迎え撃つ。交戦と実際の後退を確かめてから解説する。
  const otaniClash = (S) => S.flags.betrayT && !isBroken(U(S, 'otani')) && !isBroken(U(S, 'kobayakawa'));
  when('otani_meet', (S) => otaniClash(S) && near(S, 'otani', 'kobayakawa', 330),
    (S) => setOrder(S, 'otani', { type: 'attack', target: 'kobayakawa', targets: ['kobayakawa'] }));
  const fromMatsuo = (k) => Math.hypot(k.x - k.def0x(), k.z - k.def0z());
  // 一度退いた先手が再び間を詰めたとき、二度目の押し返しが起きる。
  for (const wave of [1, 2]) {
    when('otani_counter_' + wave, (S) => {
      const k = U(S, 'kobayakawa');
      return otaniClash(S) && !S.fired.has('rule:four') && k.killed > 0 && U(S, 'otani').contacts.includes(k) &&
        (wave === 1 || fromMatsuo(k) >= S.flags.kobayaReturnDistance + 20);
    }, (S) => {
      const k = U(S, 'kobayakawa'), d = fromMatsuo(k);
      S.flags.otaniCounterDistance = d;
      // 接触範囲に入った後も、退く先手を追って前進する。
      setOrder(S, 'otani', { type: 'attack', target: k.id, targets: [k.id], closeBy: 35 });
      setOrder(S, k.id, { type: 'move', x: k.x + (k.def0x() - k.x) / d * 65, z: k.z + (k.def0z() - k.z) / d * 65 });
      k.speed = 0.65;
    });
    when('kobaya_return_' + wave, (S) => S.fired.has('rule:otani_counter_' + wave) && U(S, 'kobayakawa').order.type === 'hold', (S) => {
      const k = U(S, 'kobayakawa');
      S.flags.kobayaReturnDistance = fromMatsuo(k);
      k.speed = 1.1;
      setOrder(S, 'otani', { type: 'hold' });
      pressOtani(S);
    });
  }
  when('otani_push', (S) => {
    const start = S.flags.otaniCounterDistance, k = U(S, 'kobayakawa');
    return start && otaniClash(S) && U(S, 'otani').contacts.includes(k) && start - fromMatsuo(k) >= 44;
  }, (S) => S.emit('otani_push'));
  // 脇坂ら4隊
  when('four', (S) => S.flags.betrayT && S.t >= S.flags.betrayT + 1500, (S) => {
    if (O.four === 'history') {
      for (const id of ['wakisaka', 'kutsuki', 'ogawa', 'akaza']) { U(S, id).side = 'E'; U(S, id).speed = 1.0; }
      attack(S, 'wakisaka', 'otani'); attack(S, 'kutsuki', 'otani'); attack(S, 'ogawa', 'hiratsuka'); attack(S, 'akaza', 'otani');
      for (const id of ['otani', 'otani2', 'hiratsuka']) U(S, id).morale -= 0.2;
      S.emit('four_betray');
    } else {
      attack(S, 'wakisaka', 'kobayakawa'); attack(S, 'ogawa', 'kobayakawa'); attack(S, 'kutsuki', 'kobayakawa'); attack(S, 'akaza', 'kobayakawa');
      S.emit('four_loyal');
    }
  });
  // 裏切りが起きない組合せでも、四将は山麓で待機し続けない。
  if (O.four === 'loyal' && (O.kobaya === 'neutral' || O.kobaya === 'west')) {
    at(H(12, 12), 'four_west_field', S => {
      for (const [id, enemy] of [['wakisaka','todo'], ['kutsuki','todo'], ['ogawa','kyogoku'], ['akaza','kyogoku']])
        attack(S, id, enemy);
      S.emit('four_west_field');
    });
  }
  // ───── 島津の退き口 ─────
  // 西軍が崩れると、島津は敵中に取り残される。前へ（家康本陣の前→関ヶ原宿→伊勢街道）突き抜けて逃げる。
  // 追手（井伊・松平忠吉・本多）は騎馬で島津より少し速く、放っておけば追いつく。
  // 追手が迫るたびに、島津は追手との間に捨て奸を一組残す。捨て奸は追手の大将を撃ち、1〜2分で全滅する。
  // そのあいだに本隊が距離を稼ぎ、追手がまた詰める——を繰り返す。最後は豊久が殿に残り、長寿院が身代わりになる。
  const CHASERS = ['ii', 'tadayoshi', 'honda'];
  const V_SHIMAZU = 1.5, V_CHASE = 2.8;   // m/s
  const SUTE_FROM = 6;                      // 道筋のこの点（伊勢街道を南へ下る所）から捨て奸を使う
  const SUTE_MARGIN = 130;                  // 追手が本隊に接する130m手前で捨て奸を残す
  // 発話待ちも戦況に含め、途中の時刻から再生しても同じ組が名乗る。
  const rearOf = (S) => U(S, 'shimazu');   // 列の最後尾は義弘の本隊（豊久は列の前を進み、最後に殿として引き返す）
  // 道（route）の上で、u に最も近い先の経由点
  const nextOnRoute = (R, u) => {
    let i = 0;
    for (let k = 1; k < R.length; k++) if (Math.hypot(R[k][0] - u.x, R[k][1] - u.z) < Math.hypot(R[i][0] - u.x, R[i][1] - u.z)) i = k;
    if (i < R.length - 1 && Math.hypot(R[i + 1][0] - u.x, R[i + 1][1] - u.z) < Math.hypot(R[i + 1][0] - R[i][0], R[i + 1][1] - R[i][1])) i++;
    return i;
  };
  // 逸話の時刻・敗兵の所属は特定できない。南翼が押された際、小西の一部が島津陣へ退く描写とする。
  const pursuingKonishi = u => u.contacts.find(enemy => enemy.side === 'E' && !isBroken(enemy));
  when('konishi_pressure', S => {
    const { konishi, shimazu } = S.byId;
    return O.shimazu === 'history' && shimazu.order.type === 'aloof' && S.fired.has('four_betray') &&
      !isBroken(konishi) && konishi.morale < 0.397 && pursuingKonishi(konishi);
  }, S => {
    const { konishi, shimazu } = S.byId;
    const distance = g => Math.hypot(g.x - shimazu.x, g.z - shimazu.z);
    const runaways = konishi.cohorts.filter(g => g.n && g.phase !== 'contact').sort((a,b) => distance(a)-distance(b)).slice(0, 4);
    S.flags.campGroups = runaways.map(g => g.id);
    for (const [i, g] of runaways.entries()) {
      const dx = (g.x - shimazu.x) / distance(g), dz = (g.z - shimazu.z) / distance(g);
      g.fallbackPoint = { x: shimazu.x + dx * shimazu.r - dz * (i-1.5) * 8,
        z: shimazu.z + dz * shimazu.r + dx * (i-1.5) * 8 };
    }
    S.emit('konishi_pressure', { pursuer: pursuingKonishi(konishi).id });
  });
  when('shimazu_shoot', S => {
    const camp = S.byId.shimazu;
    return camp.order.type === 'aloof' && S.flags.campGroups?.some(id => {
      const g = S.cohorts[id];
      return g.n && Math.hypot(g.x - camp.x, g.z - camp.z) <= camp.r + 30;
    });
  }, S => {
    const { konishi, shimazu } = S.byId;
    S.flags.campVolleyAt = S.t;
    for (const id of S.flags.campGroups) {
      const g = S.cohorts[id];
      // 陣中へ突っ切らず、陣の手前を西へ回り込む。
      g.fallbackPoint = { x: g.x - 100, z: g.z + 35 };
    }
    const enemy = pursuingKonishi(konishi);
    S.emit('shimazu_shoot', { pursuer: enemy?.id });
  });
  when('ukita_pressure', S => {
    const army = S.byId.ukita;
    // 小西の敗走を描く筋では、隊旗が元の戦列を抜けてから隣の備に視点を移す。
    if (S.fired.has('konishi_pressure')) {
      const start = S.flags.konishiRoutStart, u = S.byId.konishi;
      if (!start || Math.hypot(u.x - start.x, u.z - start.z) < u.r) return false;
    }
    return !isBroken(army) && army.parts.some(isBroken) && army.parts.some(p => !isBroken(p) && p.fighting);
  }, S => S.emit('ukita_pressure'));
  when('breakout_ready', (S) => O.shimazu === 'history' && broken(S, 'ishida', 'ukita', 'konishi') && !isBroken(U(S, 'shimazu')), (S) => {
    S.flags.breakoutAt = S.t + 300;
  });
  // Let Sakon's finale play before announcing the historical result. Keep the
  // simulation's victory time unchanged, including the subsequent pursuit.
  when('east_win_announce', (S) => historical && S.result?.winner === 'E' && S.fired.has('sakon_last'),
    (S) => S.emit('east_win'));
  when('breakout', (S) => S.flags.breakoutAt && S.fired.has('sakon_last') &&
    (!historical || S.fired.has('rule:east_win_announce')), (S) => {
    S.emit('shimazu_alone');
  });
  when('breakout_go', (S) => S.fired.has('shimazu_alone') && S.t >= S.flags.breakoutAt, (S) => {
    const P = (lo, la) => S.xz(lo, la);
    // 島津陣から田を突っ切って家康本陣（陣場野）の前をかすめ、関ヶ原宿で伊勢街道に入って南へ
    // （data/geo.json の伊勢街道を 40m の許容で間引き、折り返しのとげを除いたもの。街道を引き直したら合わせる）
    const route = [P(136.4625, 35.3650), P(136.4672, 35.3629), P(136.4680, 35.3621), P(136.4685, 35.3571), P(136.4692, 35.3558), P(136.4715, 35.3548),
      P(136.4739, 35.3526), P(136.4786, 35.3539), P(136.4817, 35.3530), P(136.4815, 35.3489), P(136.4817, 35.3454), P(136.4840, 35.3428),
      P(136.4856, 35.3413), P(136.4892, 35.3377), P(136.4899, 35.3347), P(136.4946, 35.3321), P(136.4944, 35.3306)];
    setOrder(S, 'shimazu', { type: 'path', exposed: true, pts: route.slice(), i: 0, speed: V_SHIMAZU });
    setOrder(S, 'toyohisa', { type: 'path', exposed: true, pts: route.slice(), i: 0, speed: V_SHIMAZU * 1.01 }); // 豊久の隊は列の前を進む
    S.flags.breakoutT = S.t; S.flags.route = route;
    S.emit('breakout', { shimazuN: Math.round(U(S, 'shimazu').n) });
  });
  // 追撃開始。追手はまず島津と同じ道筋に入る（島津へ一直線に向かうと家康本隊にぶつかって進めない）
  // 追手が動き出すのは、島津が家康本陣の前を抜けてから
  when('pursuit', (S) => S.flags.breakoutT && S.fired.has('breakout_ieyasu') && S.t >= S.flags.breakoutT + 90, (S) => {
    S.flags.chasing = Object.fromEntries(CHASERS.map((id) => [id, true]));
    for (const id of CHASERS) U(S, id).speed = V_CHASE;
    S.emit('pursuit');
  });
  // 追手の動き: 遠ければ道をたどり、間近なら直接斬りかかる
  rules.push({ id: 'chase', repeat: true, when: (S) => S.flags.chasing && U(S, 'shimazu').status !== 'gone', fn: (S) => {
    const R = S.flags.route, s = U(S, 'shimazu'), rear = rearOf(S);
    for (const id of CHASERS) {
      if (!S.flags.chasing[id]) continue;
      const u = U(S, id);
      if (isBroken(u)) { S.flags.chasing[id] = false; continue; }
      if (S.t < (u.stunUntil || 0)) continue;            // 落馬などで一時止まっている
      if (S.flags.rearStand && !isBroken(S.byId.toyohisa)) {
        if (u.order.target !== 'toyohisa') attack(S,id,'toyohisa');
        continue;
      }
      const d = Math.hypot(rear.x - u.x, rear.z - u.z);
      if (d < 260) { if (u.order.type !== 'attack' || u.order.target !== rear.id) attack(S, id, rear.id); u.speed = V_CHASE; continue; }
      const o = u.order;
      if (o.type === 'path' && o.chase && o.i < o.pts.length) continue;
      const i0 = nextOnRoute(R, u), i1 = Math.max(i0 + 1, Math.min(R.length, (s.order.i || 0) + 1));
      setOrder(S, id, { type: 'path', pts: R.slice(i0, i1), i: 0, speed: V_CHASE, chase: true });
    }
  } });
  // 捨て奸: 追手が迫った瞬間に、追手と列の最後尾のあいだへ一組残す
  // 捨て奸は、伊勢街道を南へ下り始めてから（それまでは列を固めて駆け抜ける）
  rules.push({ id: 'sute_drop', repeat: true, when: (S) => S.flags.chasing && !S.flags.rearStand && U(S, 'shimazu').order.type === 'path' && U(S, 'shimazu').order.i >= SUTE_FROM && S.t >= (S.flags.suteCool || 0), fn: (S) => {
    const s = U(S, 'shimazu'), rear = rearOf(S);
    let best = null, bd = 1e9;
    for (const id of CHASERS) {
      const u = U(S, id);
      if (!S.flags.chasing[id] || isBroken(u)) continue;
      const d = Math.hypot(u.x - rear.x, u.z - rear.z);
      if (d < bd) { bd = d; best = u; }
    }
    if (!best || bd > best.r + s.r + 25 + SUTE_MARGIN) return;
    // 追手の目の前にまだ生きた捨て奸がいれば、次は残さない
    if (S.units.some((u) => u.hidden && u.used && u.status !== 'gone' && Math.hypot(u.x - best.x, u.z - best.z) < best.r + 70)) return;
    const d = S.units.find((u) => u.hidden && u.status === 'gone' && !u.used);
    if (!d || s.n < 120) return;
    if (!S.fired.has('sutegamari')) {
      S.emit('sutegamari');
      return; // ここで説明を読み、次の刻みから兵が列を離れる。
    }
    const k = Math.max(30, Math.min(70, Math.round(s.n * 0.11)));   // 本隊から30〜70人（追撃の道のりが短いので、一組を厚くする）
    const ux = (best.x - rear.x) / bd, uz = (best.z - rear.z) / bd;
    const face = (Math.atan2(ux, -uz) * 180 / Math.PI + 360) % 360;   // 追手の方を向く
    Object.assign(d, { used: true, n: k, n0: k, killed: 0, status: 'hold', morale: 1, morale0: 1, q: 2.5, fort: 1, frail: 8, noRout: true, msens: 0.3,
      x: rear.x + ux * (s.r + 60), z: rear.z + uz * (s.r + 60), face, homeFace: face, r: 14 });
    Cohorts.deploy(s,d,k);
    d.hx = d.x; d.hz = d.z; d.order = { type: 'hold' };
    const x0 = d.x, z0 = d.z; d.def0x = () => x0; d.def0z = () => z0;
    S.flags.suteCool = S.t + 60; S.flags.suteCount = (S.flags.suteCount || 0) + 1;
    S.emit('sute:' + d.id, { unit: d.id, n: k });
    if (S.flags.suteCount === 1 || S.flags.suteCount === 5) {
      (S.flags.guardSpeakers ??= []).push({ guard: d, cue: S.flags.suteCount === 1 ? 'sute_first' : 'sute_again' });
    }
  } });
  rules.push({ id: 'guard_speaks', repeat: true, when: S => S.flags.guardSpeakers?.length > 0, fn: S => {
    const guardSpeakers=S.flags.guardSpeakers;
    const main = U(S, 'shimazu');
    for (const entry of [...guardSpeakers]) {
      const { guard, cue } = entry;
      if (guard.n && guard.status !== 'gone') {
        // 指令上の分遣位置に、実際に兵が到着した組から声を出す。
        const speaker = guard.cohorts.find(g => g.n && Math.hypot(g.x - guard.hx, g.z - guard.hz) <= guard.r &&
          main.cohorts.every(m => !m.n || Math.hypot(g.x - m.x, g.z - m.z) > main.r));
        if (!speaker) continue;
        S.emit(cue, { speakerUnit: guard.id, speakerGroup: speaker.id, place: { x: speaker.x, z: speaker.z } });
      }
      guardSpeakers.splice(guardSpeakers.indexOf(entry), 1);
    }
  } });
  // 捨て奸を片づけた追手は、隊を立て直すのにしばらく止まる
  rules.push({ id: 'sute_cleared', repeat: true, when: (S) => S.flags.chasing && S.units.some((u) => u.hidden && u.used && u.status === 'gone' && !u.cleared), fn: (S) => {
    for (const g of S.units) {
      if (!(g.hidden && g.used && g.status === 'gone' && !g.cleared)) continue;
      g.cleared = true;
      for (const id of CHASERS) { const u = U(S, id); if (S.flags.chasing[id] && Math.hypot(u.x - g.x, u.z - g.z) < u.r + 60) { u.stunUntil = Math.max(u.stunUntil || 0, S.t + 40); setOrder(S, id, { type: 'hold' }); } }
    }
  } });
  // 追手の大将が撃たれるのは、捨て奸か殿と接している時
  function impactSite(unit) {
    const guard = unit.contacts.find(c => c.side !== unit.side && (c.hidden || c.blocker || c.id === 'toyohisa'));
    const cavalry = unit.cohorts.filter(g => g.n && g.role === 'kiba');
    const point = (cavalry.length ? cavalry : unit.cohorts.filter(g => g.n))
      .reduce((best,g) => Math.hypot(g.x-guard.x,g.z-guard.z) < Math.hypot(best.x-guard.x,best.z-guard.z) ? g : best);
    return { impact: { x:point.x, z:point.z, yaw:Math.atan2(guard.x-point.x,guard.z-point.z) } };
  }
  const vsRearguard = (u) => u.contacts.some((c) => (c.hidden || c.blocker || c.id === 'toyohisa') && c.side !== u.side);
  // 井伊直政が撃たれたのは烏頭坂のあたりと伝わる。本多の落馬は場所の記録がないので、その手前の伊勢街道で
  when('ii_wound', (S) => S.flags.chasing && U(S, 'shimazu').order.i >= 12 && (S.flags.suteCount || 0) >= 2 && vsRearguard(U(S, 'ii')), (S) => {
    const ii = U(S, 'ii');
    ii.morale -= 0.3; S.flags.chasing.ii = false; setOrder(S, 'ii', { type: 'hold' }); // 大将を撃たれた井伊隊は追撃をやめる
    S.emit('ii_wound', impactSite(ii));
  });
  when('honda_fall', (S) => S.flags.chasing && U(S, 'shimazu').order.i >= 9 && (S.flags.suteCount || 0) >= 1 && vsRearguard(U(S, 'honda')), (S) => {
    const h = U(S, 'honda'); h.morale -= 0.1; h.stunUntil = S.t + 120; setOrder(S, 'honda', { type: 'hold' }); // 馬を替えて、また追う
    S.emit('honda_fall', impactSite(h));
  });
  // 豊久は先頭から歩を緩めて本隊を先へ通す。殿を引き受ける台詞は実際の接近まで待つ。
  // 川へ下りる最後の区間まで本隊と進み、離脱まで追手を引き受ける。
  when('toyohisa_rear', S => S.flags.chasing && U(S,'shimazu').order.i >= 14 && U(S,'toyohisa').order.type === 'path', S => {
    U(S,'toyohisa').order.speed = 0.65;
  });
  rules.push({ id: 'toyohisa_contact', repeat: true, when: S => !S.flags.rearStand && S.fired.has('rule:toyohisa_rear') &&
    S.byId.shimazu.order.type === 'path' && !isBroken(S.byId.toyohisa), fn: S => {
    const t = S.byId.toyohisa, main = S.byId.shimazu;
    let best, gap = 25;
    for (const id of CHASERS) {
      const enemy = U(S,id);
      if (!S.flags.chasing[id] || isBroken(enemy) || enemy.stunUntil > S.t ||
          Math.hypot(enemy.x-t.x, enemy.z-t.z) > enemy.r + t.r + 180) continue;
      for (const g of t.cohorts) if (g.n) for (const h of enemy.cohorts) if (h.n) {
        const d = Math.hypot(h.x-g.x,h.z-g.z);
        if (d < gap) { gap = d; best = { g, h, enemy }; }
      }
    }
    if (!best || Math.hypot(best.h.x-main.x,best.h.z-main.z) < Math.hypot(best.h.x-t.x,best.h.z-t.z)) return;
    const { g,h,enemy } = best;
    // すでに追いつかれた道で踏みとどまり、旗だけが先に敵陣へ飛ぶのを避ける。
    setOrder(S,t.id,{ type:'hold' });
    Object.assign(t,{blocker:true,noRout:true,fort:1,frail:5});
    const x=t.x,z=t.z;
    t.def0x=()=>x; t.def0z=()=>z;
    attack(S,enemy.id,t.id);
    S.flags.rearStand = S.t;
    S.emit('toyohisa_stand',{pursuer:enemy.id, rearGroup:g.id, leadGroup:h.id,
      rear:{x:g.x,z:g.z}, lead:{x:h.x,z:h.z}, main:{x:main.x,z:main.z}});
  }});
  // 豊久は追手と4分戦うか、兵が尽きたら討たれる
  when('toyohisa_die', (S) => { if (!S.flags.rearStand) return false; const t = U(S, 'toyohisa'); if (t.fighting) S.flags.tyFight = (S.flags.tyFight || 0) + 2; return t.n < 60 || S.flags.tyFight >= 240; }, (S) => {
    const t = U(S, 'toyohisa'); Cohorts.removePeople(t,t.n,S.onCohortLoss); t.status = 'gone'; S.emit('toyohisa_die');
  });
  // 長寿院盛淳: 追撃のさなか、義弘の陣羽織をまとって名乗りを上げ、大きめの一隊で追手を引きつける
  when('chojuin', (S) => (S.flags.suteCount || 0) >= 7 && !S.flags.rearStand && U(S, 'shimazu').order.type === 'path', (S) => {
    const s = U(S, 'shimazu'), d = S.units.find((u) => u.hidden && u.status === 'gone' && !u.used);
    let best = null, bd = 1e9;
    for (const id of CHASERS) { const u = U(S, id); if (!S.flags.chasing[id]) continue; const dd = Math.hypot(u.x - s.x, u.z - s.z); if (dd < bd) { bd = dd; best = u; } }
    const k = Math.round(s.n * 0.10);
    if (d && best) {
      const ux = (best.x - s.x) / bd, uz = (best.z - s.z) / bd, face = (Math.atan2(ux, -uz) * 180 / Math.PI + 360) % 360;
      Object.assign(d, { used: true, n: k, n0: k, killed: 0, status: 'hold', morale: 1, morale0: 1, q: 2.5, fort: 1, frail: 4, noRout: true, msens: 0.3,
        x: s.x + ux * (s.r + 25), z: s.z + uz * (s.r + 25), face, homeFace: face, r: 20 });
      Cohorts.deploy(s,d,k);
      d.hx = d.x; d.hz = d.z; d.order = { type: 'hold' };
      const x0 = d.x, z0 = d.z; d.def0x = () => x0; d.def0z = () => z0;
      S.flags.suteCool = S.t + 60;
      d.name = '長寿院盛淳';
      (S.flags.guardSpeakers ??= []).push({ guard: d, cue: 'chojuin' });
    }
  });
  when('shimazu_escape', (S) => { const o = U(S, 'shimazu').order; return o.type === 'path' && o.i >= o.pts.length; }, (S) => {
    // 義弘は逃げ切った。追手は、まだ道に踏みとどまる豊久へ向かう
    const ty = U(S, 'toyohisa'), tyAlive = S.flags.rearStand && ty.status !== 'gone';
    S.flags.lastChasers = CHASERS.filter(id => S.flags.chasing?.[id]);
    if (S.flags.chasing) for (const id of CHASERS) { const on = S.flags.chasing[id]; S.flags.chasing[id] = false; if (isBroken(U(S, id))) continue; if (on && tyAlive) attack(S, id, 'toyohisa'); else setOrder(S, id, { type: 'hold' }); }
    const s = U(S, 'shimazu'); s.status = 'gone';
    S.flags.escapeAt = S.t;
    S.emit('shimazu_escape', { n: Math.round(s.n + (S.flags.rearStand || isBroken(U(S, 'toyohisa')) ? 0 : U(S, 'toyohisa').n)) });
  });
  when('shimazu_legacy', S => {
    if (!S.fired.has('shimazu_escape')) return false;
    const elapsed = S.t - S.flags.escapeAt;
    return elapsed >= 60 && (!S.flags.rearStand || S.fired.has('toyohisa_die') || elapsed >= 600);
  }, S => { S.flags.legacyAt = S.t; S.emit('shimazu_legacy'); });
  // 毛利・小早川が揃って参戦する仮想分岐のみ。本陣の向きは交戦中に変わるため、
  // 背後からの接敵は mori_rear で認定し、その後は同じ相手との実際の交戦を追う。
  if (O.kikkawa === 'open' && O.kobaya === 'west') {
    const live = u => !isBroken(u) && u.side === 'W';
    const allies = ['ishida', 'ukita', 'konishi', 'otani'];
    const guards = ['honda', 'tadayoshi'];
    const southLine = ['fukushima', 'todo', 'kyogoku', 'ii', 'terazawa', 'tsutsui'];
    // 最初の目標が退いていれば、まだ西軍と交戦している南の隊を選ぶ。
    // 抜いた後も敵本陣に直行せず、隣の隊へ崩れを広げる。
    when('kobaya_south_order', S => S.fired.has('kobaya_west'), S => {
      const target = southLine.find(id => !isBroken(U(S,id)));
      if (target) setOrder(S,'kobayakawa',{type:'attack',target,targets:southLine});
    });
    const lostSouth = S => (S.flags.kobayaLine ?? []).filter(id => isBroken(U(S,id)));
    const lineLosses = S => lostSouth(S).length;
    rules.push({id:'kobaya_flank_pressure',repeat:true,when:S=> !S.result && S.fired.has('kobaya_west') && live(U(S,'kobayakawa')),fn:S=>{
      const k=U(S,'kobayakawa'), struck=S.flags.kobayaLine ??= [];
      for(const e of k.contacts) {
        if(!southLine.includes(e.id) || e.side!=='E' || isBroken(e)) continue;
        const brg = Math.atan2(k.x-e.x, -(k.z-e.z))*180/Math.PI;
        const angle = Math.abs(((brg-e.face+540)%360)-180);
        // 方向は接敵中に向き直るため、同時に別の正面を支えているかも見る。
        const held = e.contacts.some(c=>c!==k && live(c));
        if(!held && angle < 65 && !lineLosses(S)) continue;
        if(!struck.includes(e.id)) struck.push(e.id);
        const ratio = Math.min(2.6, k.n * k.morale / Math.max(1,e.n0));
        const stress = held ? 1 : angle >= 65 ? .68 : .38;
        e.morale -= ratio * stress * SIM_DT / 4700;
      }
    }});
    when('kobaya_breakthrough', S=>!S.result && lineLosses(S)>=1, S=>S.emit('kobaya_breakthrough', { displaced: lostSouth(S) }));
    when('east_line_crack', S=>!S.result && lineLosses(S)>=2 && S.fired.has('rear_reserve'), S=>{
      S.flags.eastLineCrack = S.t;
      S.emit('east_line_crack', { displaced: lostSouth(S) });
      setOrder(S,'kobayakawa',{type:'attack',target:'ieyasu',targets:['ieyasu']});
    });

    const engaged = (u, side) => (u.parts ?? [u]).some(p => !isBroken(p) &&
      p.contacts.some(v => v.side === side && !isBroken(v)));
    const rearContact = S => {
      const m = U(S, 'mori'), h = U(S, 'ieyasu');
      return S.fired.has('mori_rear') && live(m) && !isBroken(h) &&
        m.order.target === 'ieyasu' && contact(m,h);
    };
    const fronts = S => allies.map(id => U(S, id)).filter(u => live(u) && engaged(u, 'E'));
    const pincered = S => rearContact(S) && live(U(S, 'kobayakawa')) &&
      engaged(U(S, 'kobayakawa'), 'E') && fronts(S).length >= 2;
    when('rear_reserve', S => !S.result && pincered(S) && guards.every(id => !isBroken(U(S,id))), S => {
      for (const id of guards) setOrder(S, id, { type: 'attack', target: 'mori', targets: ['mori'] });
      S.emit('rear_reserve');
    });
    // 前線の突破だけでは本陣は退かない。二隊が実際に本陣と接敵してから
    // 北への陣替えを試み、その間も追撃が続いて士気を失った場合にだけ撤収する。
    const hqUnderPincer = S => S.flags.eastLineCrack && rearContact(S) &&
      live(U(S,'kobayakawa')) && contact(U(S,'ieyasu'),U(S,'kobayakawa'));
    when('ieyasu_gives_ground', S => !S.result && S.fired.has('rear_reserve') && hqUnderPincer(S), S => {
      const h = U(S,'ieyasu');
      S.flags.hqFallBack = { x: h.x, z: h.z, t: S.t };
      h.speed = 0.32;
      marchArmy(S,'ieyasu',{type:'move',x:h.x+95,z:h.z-245},.32,.77);
      S.emit('ieyasu_gives_ground');
    });
    rules.push({ id: 'pincer_strain', repeat: true,
      when: S => !S.result && !S.flags.ieyasuWithdrew && S.flags.hqFallBack, fn: S => {
      const h = U(S, 'ieyasu'), m = U(S, 'mori'), k = U(S,'kobayakawa'), start = S.flags.hqFallBack;
      const both = hqUnderPincer(S);
      const screen = guards.map(id => U(S,id)).filter(g => !isBroken(g) &&
        g.contacts.some(c=>faction(c)===m || faction(c)===k)).reduce((sum,g) => sum + g.n * g.morale, 0);
      const relative = Math.max(0,m.n*m.morale+k.n*k.morale-2*screen) / h.n;
      if (both) {
        const loss = Math.min(1,relative) * SIM_DT / 2400;
        h.morale = Math.max(.24,h.morale-loss);
        for (const p of h.parts ?? []) if (!isBroken(p)) p.morale = Math.max(.24,p.morale-loss);
      }
      const moved = Math.hypot(h.x-start.x,h.z-start.z);
      if (both && moved >= 160 && S.t-start.t >= 600 && S.t < H(16,58) && h.morale <= 0.52) {
        S.flags.ieyasuWithdrew = S.t;
        S.emit('ieyasu_withdraw',{ fallBackMeters: Math.round(moved) });
        if(h.parts) for (const p of h.parts) rout(S,p,'withdraw');
        rout(S,h,'withdraw');
      }
    } });
  }
  // 勝敗
  when('east_win', (S) => !S.result && !S.flags.ieyasuWithdrew && broken(S, 'ishida', 'ukita', 'konishi', 'otani') &&
    (O.kobaya !== 'west' || isBroken(U(S, 'kobayakawa'))), (S) => {
    S.result = { winner: 'E', t: S.t };
    if (!historical) S.emit('east_win');
  });
  when('west_win', (S) => !S.result && (isBroken(U(S, 'ieyasu')) || eastFrontBroken(S)) &&
    (!S.flags.ieyasuWithdrew || S.t >= S.flags.ieyasuWithdrew + 120), (S) => {
    S.result = { winner: 'W', t: S.t }; S.emit('west_win', S.flags.ieyasuWithdrew ? { withdrawal: true } : undefined);
    if (S.flags.ieyasuWithdrew) {
      for (const u of S.units) if (u.side === 'E' && !isBroken(u) && u.order.type !== 'aloof') {
        const [x, z] = u.retreat ?? S.xz(136.545, 35.370);
        setOrder(S, u.id, { type: 'path', pts: [[x, z]], i: 0, speed: 1.25 });
      }
      return;
    }
    for (const u of S.units) if (u.side === 'E' && !isBroken(u) && (u.group ?? u).id !== 'ieyasu') rout(S, u, 'collapse');
  });
  // 動かなかった南宮山勢は、西軍主力が崩れ、笹尾山も持ちこたえられなくなる段階で引く。
  // 下山して戦った分岐は、東軍の勝敗が決まってから撤収する。
  when('nangu_withdraw', S => O.kikkawa === 'history'
    ? S.result?.winner === 'E' || (S.fired.has('rule:ishida_flank') && broken(S, 'otani', 'ukita', 'konishi') && U(S, 'ishida').morale < 0.35)
    : S.result?.winner === 'E' && S.t >= S.result.t + 1500, (S) => {
    for (const id of ['mori', 'kikkawa', 'ankokuji', 'natsuka', 'chosokabe']) {
      const u = U(S, id); if (isBroken(u)) continue;
      const to = u.retreat; u.status = 'rout'; u.order = { type: 'flee', x: to[0], z: to[1] }; u.speed = 0.9;
      if (u.parts) for (const p of u.parts) {
        if (isBroken(p)) continue;
        p.status = 'rout'; p.order = { ...u.order }; p.speed = u.speed;
      }
    }
    S.emit(O.kikkawa === 'history' ? 'nangu_withdraw' : 'nangu_return');
  });
  when('mop', (S) => S.result && S.result.winner === 'E', (S) => {
    // 残る西軍への掃討
    for (const u of S.units) if (u.side === 'E' && u.order.type === 'hold' && !['ieyasu', 'ikeda', 'asano', 'yamauchi', 'arima', 'ii', 'tadayoshi', 'honda', 'kobayakawa'].includes((u.group ?? u).id)) {
      const e = S.units.find((w) => w.side === 'W' && !isBroken(w) && w.order.type !== 'aloof' && w.order.type !== 'idle' && w.order.type !== 'path' && Math.hypot(w.x - u.x, w.z - u.z) < 1500);
      if (e) setOrder(S, u.id, { type: 'attack', target: e.id });
    }
  });
  const retreatFinished = S => S.flags.legacyAt && S.t >= S.flags.legacyAt + 120;
  when('kubi', (S) => S.result && S.result.winner === 'E' && S.t >= Math.max(H(15, 0), S.result.t + 2400) && (S.flags.breakoutAt ? retreatFinished(S) : O.shimazu !== 'history' || S.t > H(16, 0)), (S) => {
    S.emit('kubi'); S.flags.kubiT = S.t;
  });
  // その後（三成の最期まで）
  // その後（三成の最期と武将たちの行く末）はエンディングの動く地図で見せる
  when('finale', (S) => S.flags.kubiT && S.t >= S.flags.kubiT + 180, (S) => { S.emit('finale'); S.flags.overAt = S.t + 120; });
  when('over', (S) => S.flags.overAt && S.t >= S.flags.overAt, (S) => { S.over = true; });
  when('end_w', (S) => S.result && S.result.winner === 'W' && S.t >= S.result.t + 2400, (S) => { S.over = true; });
  when('draw', (S) => !S.result && S.t >= H(17, 0) - 4, (S) => { S.result = { winner: 'D', t: S.t }; S.emit('draw'); S.over = true; });

  // 蒲生のその後は不詳。前備の残兵が本陣の麓まで下がったら石田隊に数え入れる。
  when('gamo_merge', (S) => !isBroken(U(S, 'gamo')) && !isBroken(U(S, 'ishida')) && U(S, 'gamo').n < 0.4 * U(S, 'gamo').n0, (S) => {
    const g = U(S, 'gamo');
    setOrder(S, 'gamo', { type: 'path', pts: [S.xz(136.4593, 35.3709)], i: 0, speed: g.speed });
    S.emit('gamo_merge', { n: Math.round(g.n) });
  });
  when('gamo_joined', (S) => !isBroken(U(S, 'ishida')) && !isBroken(U(S, 'gamo')) && U(S, 'gamo').order.done, (S) => {
    const g = U(S, 'gamo'), i = U(S, 'ishida');
    Cohorts.merge(g,i); i.morale = Math.min(i.morale0, i.morale + 0.05); g.status = 'gone';
  });
  when('gamo_fall', (S) => isBroken(U(S, 'ishida')) && !isBroken(U(S, 'gamo')), (S) => { U(S, 'gamo').noRout = false; rout(S, U(S, 'gamo'), 'collapse'); });
  // 大谷隊の壊滅で西軍の南翼が開く
  when('flank', (S) => isBroken(U(S, 'otani')), (S) => {
    U(S, 'konishi').morale -= 0.15;
  });
  when('ukita_flank', S => {
    const start = S.flags.konishiRoutStart, u = U(S, 'konishi');
    return S.fired.has('rule:flank') && start && (u.status === 'gone' || Math.hypot(u.x - start.x, u.z - start.z) >= 1600);
  }, S => {
    for (const part of U(S, 'ukita').parts) if (!isBroken(part)) part.morale -= 0.15;
  });
  for (const [uid, ev] of Object.entries(ROUT_EVENTS)) when('re_' + uid, (S) => S.fired.has('rout:' + uid) || (S.byId[uid].status === 'gone'), (S) => {
    // 残兵は退いても、吉継と五助の別れはこの地点に残す。
    const { x, z } = S.byId[uid];
    if (uid === 'konishi') S.flags.konishiRoutStart = { x, z };
    S.emit(ev, ev === 'yoshitsugu' ? { place: { x, z } } : undefined);
  });
  const brain = (S) => {
    for (const r of rules) if ((r.repeat || !S.fired.has('rule:' + r.id)) && r.when(S)) { if (!r.repeat) S.fired.add('rule:' + r.id); r.fn(S); }
  };
  return brain;
}

function eastFrontBroken(S) {
  const ids = ['fukushima', 'ii', 'tadayoshi', 'kuroda', 'hosokawa', 'kato', 'tanaka', 'todo', 'kyogoku', 'terazawa', 'tsutsui', 'ikeda', 'asano'];
  let n0 = 0, b = 0;
  for (const id of ids) { const u = S.byId[id]; n0 += u.n0; if (isBroken(u)) b += u.n0; }
  return b / n0 > 0.6;
}

// 敗走イベントに固有カードを割り当てる
export const ROUT_EVENTS = { otani: 'yoshitsugu', hiratsuka: 'hiratsuka_die', konishi: 'konishi_flee', ukita: 'ukita_flee', ishida: 'mitsunari_flee' };

// 退却後の標的選び（寝返り部隊は近い西軍を、東軍は島津・南宮山を避ける）
export function retarget(S, u) {
  // 宇喜多の備と戦っていた隊は、南の両隊が退いたところで笹尾山へ転進する。
  const former = S.byId[u.order.target], { ukita, konishi, ishida } = S.byId;
  if (u.side === 'E' && (former === ukita || former?.group === ukita) &&
      isBroken(ukita) && isBroken(konishi) && !isBroken(ishida)) {
    S.flags.sasaoAdvance ??= { id: u.id, x: u.x, z: u.z };
    return ishida;
  }
  let best = null, bd = 2200;
  for (const e of S.units) {
    if (e.side === u.side || isBroken(e)) continue;
    if (e.order.type === 'aloof' || e.order.type === 'idle' || e.order.type === 'path') continue;
    const d = Math.hypot(e.x - u.x, e.z - u.z);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

