// 戦況の計算・史実シナリオ・台詞・武将図鑑。前作のコードをそのまま使う（描画には依存しない）。
// 両軍の布陣データ（M0: 通説ベースの概略）
// 位置・兵数は「通説」（明治期の参謀本部『日本戦史 関原役』以来流布する布陣図・兵数）を基準にした概略値。
// pos: 'stele' は関ケ原町の陣跡標柱の位置（関ヶ原位置情報リスト2013, linkdata.org rdf1s884i）に合わせた隊、
// pos: 'parent' は親の隊と同じだけ動かした前備。標柱も江戸期の軍記〜近代の布陣図を経て定着したもので、1600年当日の位置そのものではない。
// それ以外の隊は通説の布陣図からの概略値のまま。face は部隊正面の方位（0=北, 90=東）。
// color は識別用の表示色であり、史実の旗色を示すものではない（井伊の赤備えなど一部を除く）。

const SIDE = { W: '西軍', E: '東軍' };

const UNITS = [
  // ───────── 西軍 ─────────
  { id: 'ishida', name: '石田三成', portrait: 'ishida-painted.jpg', side: 'W', n: 4000, lon: 136.458746, lat: 35.371796, pos: 'stele', face: 100, color: '#ece6d4', place: '笹尾山',
    note: '西軍の実質的な総指揮者。笹尾山に本陣を置き、前面に柵（竹矢来）を二重に構えた。旗印「大一大万大吉」で知られる。' },
  { id: 'sakon', name: '島左近', side: 'W', n: 1000, lon: 136.4610, lat: 35.3703, face: 100, color: '#ddd5bc', place: '笹尾山の麓・柵の前', parent: 'ishida',
    note: '「三成に過ぎたるもの」とうたわれた家老。石田隊の前衛として黒田・細川らと戦い、鉄砲で負傷したとされる。' },
  { id: 'gamo', name: '蒲生郷舎', side: 'W', n: 1000, lon: 136.4599, lat: 35.3706, face: 95, color: '#d4ccb2', place: '笹尾山の麓・柵の内', parent: 'ishida',
    note: '石田三成の家臣。この再現では、島左近を柵の前、蒲生郷舎をその内側に置く布陣の伝承に従った。' },
  { id: 'shimazu', name: '島津義弘', side: 'W', n: 900, lon: 136.459197, lat: 35.367067, pos: 'stele', face: 95, color: '#222222', place: '小池村',
    note: '兵は約1,500（諸説あり）。国もとの兄・義久が大軍を送らず、薩摩の大名としては際立って少ない。三成の出陣要請に応じず、陣に近づく者は敵味方を問わず寄せつけなかったと伝わる。最後は敵の正面を突破して戦場を離脱する「島津の退き口」。' },
  { id: 'toyohisa', name: '島津豊久', side: 'W', n: 600, lon: 136.461197, lat: 35.366167, pos: 'parent', face: 95, color: '#333333', place: '小池村（前備）', parent: 'shimazu',
    note: '義弘の甥。島津勢の前備。退き口で殿（しんがり）をつとめ、烏頭坂（うとうざか）付近で討死したとされる。' },
  ...Array.from({ length: 24 }, (_, k) => k + 1).map((i) => ({ id: 'sute' + i, name: '島津 捨て奸', side: 'W', n: 60, capacity: 90, role: 'teppo', lon: 136.4622, lat: 35.3706, face: 0, color: '#2a2a2a',
    place: '退き口の道筋', hidden: true, parent: 'shimazu',
    note: '退却する島津本隊から切り離され、道に残って追手を足止めする小部隊。座り込んで鉄砲で狙撃し、全滅するまで戦う（捨て奸）。' })),
  { id: 'konishi', name: '小西行長', side: 'W', n: 4000, lon: 136.457925, lat: 35.365816, pos: 'stele', face: 95, color: '#c9a227', place: '北天満山',
    note: 'キリシタン大名。朝鮮出兵では加藤清正と先陣を争った。戦後、三成・安国寺恵瓊とともに京の六条河原で処刑された。' },
  { id: 'ukita', name: '宇喜多秀家', side: 'W', n: 17000, lon: 136.454857, lat: 35.362810, pos: 'stele', face: 90, color: '#7a2d8c', place: '南天満山',
    // 陣跡を基準に本隊は林を出た南東の麓、その前に備を置く。内訳と位置は再現上の仮定（メートル）。
    armyLabel: '宇喜多隊', formations: [
      { key: 'front', n: 2800, east: 435, south: 165 },
      { key: 'wing', n: 2800, east: 400, south: -25 },
      { key: 'middle', n: 2800, east: 260, south: 190 },
      { key: 'support', n: 2800, east: 240, south: -50 },
      { key: 'rear', n: 2800, east: 110, south: 240 },
      { key: 'hq', n: 3000, east: 85, south: 70, command: true },
    ],
    note: '五大老の一人。先鋒の明石全登（掃部）が福島隊と激しく戦ったと伝わる。この再現では秀家の本隊3,000人と五つの備各2,800人が別々に動く。内訳と配置は再現上の仮定。' },
  { id: 'otani', name: '大谷吉継', side: 'W', n: 600, lon: 136.450496, lat: 35.359936, pos: 'stele', face: 110, color: '#3a6fb0', place: '山中村',
    note: '病を押して輿に乗り指揮したと伝わる。三成の盟友。小早川の裏切りを予期して松尾山に備えていたとされる。' },
  { id: 'otani2', name: '大谷吉治・木下頼継', side: 'W', n: 2500, lon: 136.453796, lat: 35.362536, pos: 'parent', face: 95, color: '#4a7fc0', place: '山中村（前面）', parent: 'otani',
    note: '吉継の子（吉治）と、吉継の娘婿とも伝わる木下頼継の隊。藤堂・京極隊と向き合った。' },
  { id: 'hiratsuka', name: '戸田勝成・平塚為広', side: 'W', n: 900, lon: 136.455496, lat: 35.360336, pos: 'parent', face: 120, color: '#5a8fd0', place: '山中村（南）', parent: 'otani',
    note: '大谷隊とともに小早川勢・寝返り4隊を迎え撃ち、ともに討死した。' },
  { id: 'wakisaka', name: '脇坂安治', side: 'W', n: 990, lon: 136.457775, lat: 35.354179, pos: 'stele', face: 20, color: '#7b8a3a', place: '松尾山北麓', betray: true,
    note: '賤ヶ岳の七本槍の一人。小早川の寝返りに続いて大谷隊に攻めかかった。事前に東軍と通じていたとされる。' },
  { id: 'kutsuki', name: '朽木元綱', side: 'W', n: 600, lon: 136.4566, lat: 35.3545, face: 20, color: '#8a9a4a', place: '松尾山北麓', betray: true,
    note: '寝返り4隊の一つ。近江朽木谷の領主。' },
  { id: 'ogawa', name: '小川祐忠', side: 'W', n: 2100, lon: 136.4612, lat: 35.3558, face: 30, color: '#6b7a2a', place: '松尾山北麓', betray: true,
    note: '寝返り4隊のうち最大の兵力。戦後は改易された。' },
  { id: 'akaza', name: '赤座直保', side: 'W', n: 600, lon: 136.4634, lat: 35.3550, face: 30, color: '#9aaa5a', place: '松尾山北麓', betray: true,
    note: '寝返り4隊の一つ。戦後は所領を没収された。' },
  { id: 'kobayakawa', name: '小早川秀秋', side: 'W', n: 15600, lon: 136.454304, lat: 35.347274, pos: 'stele', face: 15, color: '#d07a1c', place: '松尾山', betray: true,
    note: '秀吉の正室・北政所（ねね）の甥。開戦前日に松尾山に入った。東西双方から誘われ、その去就が戦いの帰趨を決めた。' },
  { id: 'mori', name: '毛利秀元', side: 'W', n: 16000, lon: 136.5060, lat: 35.3508, face: 330, color: '#4a5270', place: '南宮山', idle: true,
    note: '西軍総大将・毛利輝元の名代。南宮山上に大軍を置いたが、前に陣取る吉川広家が動かず下山できなかった。催促の使者に「兵に弁当を食べさせている」と答えたという「宰相殿の空弁当」の逸話がある。' },
  { id: 'kikkawa', name: '吉川広家', side: 'W', n: 3000, lon: 136.5025, lat: 35.3598, face: 330, color: '#6b7d8c', place: '南宮山北麓', idle: true,
    note: '毛利一門。黒田長政を通じて東軍に内通し、毛利家の所領安堵を条件に毛利勢を動かさなかった。' },
  { id: 'ankokuji', name: '安国寺恵瓊', side: 'W', n: 1800, lon: 136.5205, lat: 35.3545, face: 330, color: '#8c6b9c', place: '南宮山東麓', idle: true,
    note: '毛利家の外交僧で、西軍挙兵の中心人物の一人。戦後、六条河原で処刑された。' },
  { id: 'natsuka', name: '長束正家', side: 'W', n: 1500, lon: 136.5240, lat: 35.3478, face: 330, color: '#8c8c5a', place: '南宮山東麓', idle: true,
    note: '五奉行の一人。南宮山の毛利勢が動かなかったため戦わずに退いた。' },
  { id: 'chosokabe', name: '長宗我部盛親', side: 'W', n: 6600, lon: 136.5300, lat: 35.3425, face: 320, color: '#2e6b4f', place: '栗原山麓', idle: true,
    note: '土佐の大名。毛利勢の後方に布陣したため戦機を得られず、戦わずに撤退した。戦後に改易。' },

  // ───────── 東軍 ─────────
  { id: 'ieyasu', name: '徳川家康', side: 'E', n: 30000, lon: 136.488411, lat: 35.365395, pos: 'stele', face: 270, color: '#f0c419', place: '桃配山', leaderMark: 'fan',
    note: '東軍総大将。最初に桃配山に本陣を置いた（壬申の乱で大海人皇子が兵に桃を配ったと伝わる地）。戦況を見て陣場野へ前進した。金扇の馬印。' },
  { id: 'fukushima', name: '福島正則', side: 'E', n: 6000, lon: 136.461031, lat: 35.359122, pos: 'stele', face: 270, color: '#3d8c8c', place: '中山道沿い（春日神社付近）',
    note: '東軍の先鋒とされていた。正面の宇喜多隊と激戦を繰り広げた。' },
  { id: 'ii', name: '井伊直政', side: 'E', n: 3600, lon: 136.467500, lat: 35.364000, pos: 'stele', face: 270, color: '#c41e1e', armor: '#a8251c', place: '関ヶ原宿北',
    note: '徳川四天王の一人。具足を赤で揃えた「赤備え」。家康の四男・松平忠吉を伴って福島隊の前へ出て、開戦の口火を切ったとされる（抜け駆け）。' },
  { id: 'tadayoshi', name: '松平忠吉', side: 'E', n: 3000, lon: 136.469000, lat: 35.363600, pos: 'stele', face: 270, color: '#d6d6d6', place: '関ヶ原宿北',
    note: '家康の四男で、井伊直政の娘婿。島津の退き口を追撃して負傷した。' },
  { id: 'honda', name: '本多忠勝', side: 'E', n: 500, lon: 136.472962, lat: 35.360164, pos: 'stele', face: 270, color: '#1c1c1c', armor: '#1c1c1c', place: '関ヶ原宿東',
    note: '徳川四天王の一人。主力は嫡男の忠政が率いて中山道を進む秀忠軍にいたため、手勢はわずかだった。名槍・蜻蛉切。' },
  { id: 'kuroda', name: '黒田長政', side: 'E', n: 5400, lon: 136.470561, lat: 35.369519, pos: 'stele', face: 255, color: '#5a5a5a', place: '丸山（岡山）',
    note: '小早川・吉川らへの調略を担った。丸山に陣を置き、開戦の狼煙を上げたと伝わる。石田隊を攻め、島左近を鉄砲で狙わせたとされる。' },
  { id: 'takenaka', name: '竹中重門', side: 'E', n: 200, lon: 136.468800, lat: 35.370200, pos: 'stele', face: 260, color: '#8a6f4a', place: '丸山麓',
    note: '竹中半兵衛の子。関ヶ原周辺の地元領主で、黒田長政とは旧縁があった。' },
  { id: 'hosokawa', name: '細川忠興', side: 'E', n: 5000, lon: 136.4676, lat: 35.3685, face: 260, color: '#9c9c9c', place: '笹尾山正面',
    note: '妻のガラシャは三成挙兵の際、大坂で人質となるのを拒んで死去した。石田隊を攻めた。' },
  { id: 'kato', name: '加藤嘉明', side: 'E', n: 3000, lon: 136.4682, lat: 35.3669, face: 265, color: '#6f8fa8', place: '笹尾山正面',
    note: '賤ヶ岳の七本槍の一人。石田隊を攻めた。' },
  { id: 'tanaka', name: '田中吉政', side: 'E', n: 3000, lon: 136.465680, lat: 35.365192, pos: 'stele', face: 265, color: '#a8865a', place: '笹尾山正面',
    note: '戦後、伊吹山中に逃れた三成を捕らえた。' },
  { id: 'tsutsui', name: '筒井定次', side: 'E', n: 2850, lon: 136.4725, lat: 35.3682, face: 270, color: '#9b7fb0', place: '関ヶ原宿北',
    note: '筒井順慶の養子。伊賀上野の大名。' },
  { id: 'ikoma', name: '生駒一正', side: 'E', n: 1800, lon: 136.4752, lat: 35.3702, face: 270, color: '#7fa87f', place: '第二線', note: '讃岐の大名。' },
  { id: 'kanamori', name: '金森長近', side: 'E', n: 1140, lon: 136.4748, lat: 35.3725, face: 265, color: '#b0a37f', place: '第二線', note: '信長以来の古強者で、飛騨高山の大名。' },
  { id: 'furuta', name: '古田重勝', side: 'E', n: 1020, lon: 136.4755, lat: 35.3680, face: 270, color: '#a87f7f', place: '第二線', note: '伊勢松坂の大名。' },
  { id: 'oda', name: '織田有楽', side: 'E', n: 450, lon: 136.4712, lat: 35.3668, face: 270, color: '#c8b48c', place: '第二線', note: '信長の弟（長益）。茶人として知られ、東京の「有楽町」の名の由来とする説がある。' },
  { id: 'todo', name: '藤堂高虎', side: 'E', n: 2490, lon: 136.464000, lat: 35.359800, pos: 'stele', face: 245, color: '#4f6fa0', place: '藤古川東岸',
    note: '大谷隊と戦った。脇坂ら寝返り4隊への調略にかかわったとされる。主君を何度も替えた築城の名手。' },
  { id: 'kyogoku', name: '京極高知', side: 'E', n: 3000, lon: 136.465200, lat: 35.359000, pos: 'stele', face: 250, color: '#8fa0c8', place: '藤古川東岸',
    note: '兄の京極高次は、同じ頃に大津城で西軍の大軍を引きつけていた。' },
  { id: 'terazawa', name: '寺沢広高', side: 'E', n: 2400, lon: 136.4660, lat: 35.3614, face: 255, color: '#a0b08f', place: '福島隊南', note: '肥前唐津の大名。' },
  // 南宮山の押さえ
  { id: 'ikeda', name: '池田輝政', side: 'E', n: 4560, lon: 136.5125, lat: 35.3682, face: 180, color: '#c86e3c', place: '垂井付近（南宮山の押さえ）',
    note: '家康の娘婿。南宮山の毛利勢に備えて後方に布陣した。のちに姫路城を築く。' },
  { id: 'asano', name: '浅野幸長', side: 'E', n: 6510, lon: 136.5215, lat: 35.3662, face: 200, color: '#6e9c6e', place: '垂井付近（南宮山の押さえ）',
    note: '南宮山の毛利勢に備えた。' },
  { id: 'yamauchi', name: '山内一豊', side: 'E', n: 2058, lon: 136.492499, lat: 35.366874, pos: 'stele', face: 180, color: '#b09ad0', place: '野上付近（南宮山の押さえ）',
    note: '妻・千代の内助の功で知られる。小山評定で居城の掛川城を家康に差し出すと申し出て、戦後は土佐一国を得た。' },
  { id: 'arima', name: '有馬豊氏', side: 'E', n: 900, lon: 136.4950, lat: 35.3700, face: 180, color: '#d0b09a', place: '野上付近（南宮山の押さえ）', note: '南宮山に備えた。' },
];

// シーク中に通った戦況を同じページ内で再利用する。描画資源や固定の席を複製しない。
const ReplayPoints = (() => {
  const interval=1800, limit=32*1024*1024;
  const skip=new Set(['listeners','emit','xz','bounds','retarget','onCohortLoss','footwork','fallen','byId']);
  const fixedUnit=new Set(['def','originalCohorts','def0x','def0z']);
  const fixedGroup=new Set(['formation']);
  function entities(s) {return [s,...s.units,...s.groups,...s.companies,...s.cohorts];}
  function schema(s) {
    const ids=entities(s), refs=new Map(ids.map((item,i)=>[item,i]));
    const fixed=new Map([[s,new Set([...skip,'units','groups','companies','cohorts'])]]);
    for (const u of [...s.units,...s.groups]) fixed.set(u,fixedUnit);
    for (const g of s.cohorts) fixed.set(g,fixedGroup);
    return {ids,refs,fixed};
  }
  function table(items, fixed) {
    // 同じ種類の実体のキーは一度だけ書く。存在しないキーと数値0を区別する。
    const keys=new Set();
    for (const item of items) for (const key of Object.keys(item)) {
      if (!fixed.get(item)?.has(key)) keys.add(key);
    }
    const columns=[...keys];
    return {columns, rows:items.map(item=>columns.map(k=>item[k]===null?{nil:true}:item[k]))};
  }
  // 兵の足取りは、前の値との差をバイトごとに並べ替えると、そのままの約6割に縮む（元に戻せて、値は一つも変わらない）
  const squeeze=paths=>{const u=new Uint32Array(paths.buffer,paths.byteOffset,paths.length),n=u.length,o=new Uint8Array(n*4);for(let i=0;i<n;i++){const d=(u[i]-(i<4?0:u[i-4]))>>>0;o[i]=d;o[n+i]=d>>>8;o[2*n+i]=d>>>16;o[3*n+i]=d>>>24;}return o;};
  const spread=(o,paths)=>{const u=new Uint32Array(paths.buffer,paths.byteOffset,paths.length),n=u.length;for(let i=0;i<n;i++)u[i]=((o[i]|o[n+i]<<8|o[2*n+i]<<16|o[3*n+i]<<24)+(i<4?0:u[i-4]))>>>0;};
  const r1=v=>Math.round(v*10)/10, r2=v=>Math.round(v*100)/100;
  function pack(s, visual) {
    const {refs,fixed}=schema(s);
    const tables=[[s],s.units,s.groups,s.companies,s.cohorts].map(items=>table(items,fixed));
    const data={tables, homes:s.units.map(u=>[u.def0x(),u.def0z()]),
      settled:s.footwork.detail.map(entry=>+entry.settled),
      fallen:s.fallen.map(f=>[r1(f.x),r1(f.z),r2(f.yaw),f.color.getHex()]),squeezed:1,visual};
    const text=JSON.stringify(data,(_,v)=>{
      if (refs.has(v)) return {ref:refs.get(v)};
      if (v instanceof Map) return {map:[...v]};
      if (v instanceof Set) return {set:[...v]};
      if (typeof v==='number' && !Number.isFinite(v)) return {number:String(v)};
      if (typeof v==='function') throw Error('未登録の関数を含む途中記録');
      return v;
    });
    const json=new TextEncoder().encode(text);
    return new Blob([new Uint32Array([json.byteLength]),json,squeeze(s.footwork.paths)]);
  }
  // 解析後にオブジェクトだけをたどる。子から先に戻し、既存の実体を参照する。
  function decode(v,ids) {
    if (Array.isArray(v)) {
      for (let i=0;i<v.length;i++) if (v[i]!==null && typeof v[i]==='object') v[i]=decode(v[i],ids);
      return v;
    }
    if (Object.hasOwn(v,'ref')) return ids[v.ref];
    for (const k of Object.keys(v)) if (v[k]!==null && typeof v[k]==='object') v[k]=decode(v[k],ids);
    if (Object.hasOwn(v,'map') && Array.isArray(v.map)) return new Map(v.map);
    if (Object.hasOwn(v,'set') && Array.isArray(v.set)) return new Set(v.set);
    if (Object.hasOwn(v,'number')) return Number(v.number);
    return v;
  }
  function unpack(buffer,s,makeColor) {
    const {ids,fixed}=schema(s);
    const length=new DataView(buffer).getUint32(0,true);
    const data=decode(JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length))),ids);
    const lists=[[s],s.units,s.groups,s.companies,s.cohorts];
    data.tables.forEach(({columns,rows},ti)=>rows.forEach((row,i)=>{
      const obj=lists[ti][i],keep=fixed.get(obj);
      if (lists[ti]===s.cohorts || lists[ti]===s.companies) {
        // 隊・組の初期項目を全削除すると、復元後も毎刻みの読み書きが遅くなる。
        // 固定項目を除く記録順が一致する間は上書きし、異なる末尾だけ従来通り作り直す。
        let j=0, matching=true;
        for (const k of Object.keys(obj)) {
          if (keep?.has(k)) continue;
          while (j<row.length && row[j]===null) j++;
          if (matching && columns[j]===k) j++;
          else { matching=false; delete obj[k]; }
        }
      } else {
        for (const k of Object.keys(obj)) if (!keep?.has(k)) delete obj[k];
      }
      row.forEach((v,j)=>{if(v!==null) obj[columns[j]]=v?.nil===true?null:v;});
    }));
    s.units.forEach((u,i)=>{const [x,z]=data.homes[i];u.def0x=()=>x;u.def0z=()=>z;});
    s.footwork.detail.forEach((entry,i)=>{entry.settled=!!data.settled[i];});
    if (data.squeezed) spread(new Uint8Array(buffer,4+length),s.footwork.paths); else new Uint8Array(s.footwork.paths.buffer).set(new Uint8Array(buffer,4+length));
    const colors=new Map();
    s.fallen=data.fallen.map(([x,z,yaw,hex])=>{
      if (!colors.has(hex)) colors.set(hex,makeColor(hex));
      return {x,z,yaw,color:colors.get(hex)};
    });
    return data.visual;
  }
  function cache() {
    const points=new Map();
    let key='',bytes=0;
    return {
      configure(opts) {
        const next=JSON.stringify(opts);
        if (next!==key) {points.clear();bytes=0;key=next;}
      },
      has(t) {return points.has(t);},
      save(t,raw) {
        if (raw.size>limit || points.has(t)) return;
        while (bytes+raw.size>limit) {const oldest=points.keys().next().value;bytes-=points.get(oldest).blob.size;points.delete(oldest);}
        const rec={t,blob:raw,zipped:false}; points.set(t,rec); bytes+=raw.size;
        if (typeof CompressionStream!=='undefined') {
          new Response(raw.stream().pipeThrough(new CompressionStream('gzip'))).blob().then(blob=>{
            if (points.get(t)!==rec || blob.size>=raw.size) return;
            bytes+=blob.size-raw.size;rec.blob=blob;rec.zipped=true;
          }).catch(()=>{}); // 圧縮できない場合も、容量上限内の生データを使える。
        }
      },
      nearest(t,after) {
        let best=after, rec=null;
        for (const [at,point] of points) if (at>best && at<=t) {best=at;rec=point;}
        return rec;
      },
      read(rec) {
        return rec.zipped?new Response(rec.blob.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():rec.blob.arrayBuffer();
      },
      get bytes() {return bytes;},
      get count() {return points.size;},
    };
  }
  // file:// 直開きにも対応するため、必要な一時点だけを通常のスクリプトとして読む。
  async function readFile(path) {
    const script=document.createElement('script');
    try {
      await new Promise((resolve,reject)=>{
        script.onload=resolve;script.onerror=()=>reject(Error(path));
        script.src=path;document.head.appendChild(script);
      });
      const chars=atob(script.dataset.point);
      const bytes=new Uint8Array(chars.length);
      for (let i=0;i<chars.length;i++) bytes[i]=chars.charCodeAt(i);
      return await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    } finally {script.remove();}
  }
  return {interval,pack,unpack,cache,readFile};
})();

// 小合戦では全員の足元を持ち、同じ兵を停止・交代・再生の間も追う。
const Footsteps = (() => {
  const interval = 0.2, maxSpeed = 1.4, frames = 10, cell = 2.4;
  function noise(id, salt) {
    const mixed = Math.imul((id + 1) ^ salt, 1597334677);
    return ((mixed ^ (mixed >>> 15)) >>> 0) / 4294967296;
  }
  function create(groups) {
    return groups.map(g => {
      const forward = g.side === 'W' ? -1 : 1;
      const files = g.slot < 4 ? 10 : g.type === 'kiba' ? 6 : 8;
      const spacing = g.slot < 4 ? 1.5 : g.width / files;
      const men = Array.from({length:40}, (_,slot) => {
        const id = g.id*40 + slot, rank = Math.floor(slot/files);
        const lx = (slot%files - (files-1)/2)*spacing + (noise(id,7)-0.5)*0.19;
        const lz = forward*((Math.ceil(40/files)-1)/2-rank)*1.55 + (noise(id,13)-0.5)*0.18;
        const x = g.x+lx, z = g.z+lz;
        const trail = new Float64Array((frames+1)*2);
        for (let f=0; f<=frames; f++) { trail[f*2]=x; trail[f*2+1]=z; }
        const turn=new Float64Array(frames+1).fill(g.yaw);
        const gait=new Float64Array(frames+1).fill(noise(id,31));
        return { id, side:g.side, slot, rank, lx, lz, x, z, trail, turn, gait, speed:1.02+0.38*noise(id,43),
          lag:0.25+0.13*rank+0.3*noise(id,181), distance:0 };
      });
      // 先に欠ける席を前列寄りに散らし、生き残った兵には同じIDを使う。
      return men.sort((a,b) => (b.rank-a.rank)*0.35 + noise(b.id,71)-noise(a.id,71));
    });
  }
  // 座標はこの更新の冒頭で読んだ値に統一する。列の走査順で譲り合いが変わらない。
  function advance(companies, groups, heightAt) {
    for (let f=1; f<=frames; f++) {
      const buckets = new Map(), alpha=f/frames;
      for (const g of groups) {
        if (g.phase === 'away') continue;
        const men = companies[g.id];
        for (let j=0; j<g.n; j++) {
          const p=men[j], key=Math.floor(p.x/cell)+4096*Math.floor(p.z/cell);
          let bucket=buckets.get(key);
          if (!bucket) buckets.set(key,bucket=[]);
          bucket.push(p);
        }
      }
      for (const g of groups) {
        if (g.phase === 'away') continue;
        const men=companies[g.id];
        for (let j=0;j<g.n;j++) {
          const p=men[j], cx=g.px+(g.x-g.px)*alpha, cz=g.pz+(g.z-g.pz)*alpha;
          let dx=cx+p.lx-p.x, dz=cz+p.lz-p.z;
          let enemy=null, nearest=cell*cell, avoidX=0, avoidZ=0;
          const key=Math.floor(p.x/cell)+4096*Math.floor(p.z/cell);
          for (let z=-1;z<=1;z++) for (let x=-1;x<=1;x++) {
            const bucket=buckets.get(key+4096*z+x);
            if (!bucket) continue;
            for (const other of bucket) {
              if (p===other) continue;
              const ex=other.x-p.x, ez=other.z-p.z, d2=ex*ex+ez*ez;
              if (other.side!==p.side && d2<nearest) {enemy=other;nearest=d2;}
              if (d2<0.95*0.95 && d2>1e-8) {
                const d=Math.sqrt(d2), k=(0.95-d)/d;
                avoidX-=ex*k; avoidZ-=ez*k;
              }
            }
          }
          if (enemy && g.type==='yari' && !['fall','rout','rally'].includes(g.phase)) {
            const d=Math.sqrt(nearest)||0.001;
            const reach=1.35+0.45*noise(p.id,19);
            dx=0.20*dx+(enemy.x-p.x)*(d-reach)/d;
            dz=0.20*dz+(enemy.z-p.z)*(d-reach)/d;
          }
          dx=dx/(0.36+p.lag)+avoidX*3;
          dz=dz/(0.36+p.lag)+avoidZ*3;
          const length=Math.hypot(dx,dz), k=interval*Math.min(1,p.speed/(length||1));
          let mx=dx*k, mz=dz*k;
          // 緩やかな起伏でも地表の歩幅を使う。急な傾斜・折れ目では一歩を二分して再評価する。
          const y=heightAt(p.x,p.z);
          let travel=Math.hypot(mx,mz,heightAt(p.x+mx,p.z+mz)-y);
          while (travel>maxSpeed*interval+1e-10) {
            mx*=0.5; mz*=0.5; travel=Math.hypot(mx,mz,heightAt(p.x+mx,p.z+mz)-y);
          }
          p.trail[2*f]=p.x+mx; p.trail[2*f+1]=p.z+mz;
          if (f===1) { p.trail[0]=p.x; p.trail[1]=p.z; }
          if (f===1) { p.turn[0]=p.turn[frames]; p.gait[0]=p.gait[frames]; }
          const prev=p.turn[f-1];
          const heading=enemy && g.phase==='contact'?Math.atan2(enemy.x-p.x,enemy.z-p.z):
            travel>0.025?Math.atan2(mx,mz):prev;
          const angle=Math.atan2(Math.sin(heading-prev),Math.cos(heading-prev));
          p.turn[f]=prev+Math.max(-0.30,Math.min(0.30,angle));
          p.gait[f]=p.gait[f-1]+travel*5.2;
          p.distance+=travel;
        }
      }
      for (const g of groups) {
        if (g.phase==='away') continue;
        for (let j=0;j<g.n;j++) {
          const p=companies[g.id][j]; p.x=p.trail[2*f]; p.z=p.trail[2*f+1];
        }
      }
    }
  }
  // 本戦の備の持ち場。描画密度が変わってもIDと列・兵間を保つ。
  function seat(g, i) {
    // 互いに素な歩幅で席を巡り、損耗後に一列ごと消えるのを防ぐ。
    let stride=Math.floor(g.cap*0.62);
    while (stride>1) {
      let a=g.cap,b=stride;
      while (b) { const rem=a%b; a=b; b=rem; }
      if (a===1) break;
      stride--;
    }
    const slot=(i*stride+Math.floor(g.cap/2))%g.cap;
    const [x,z]=g.formation[slot];
    return {x:x+(noise(i,g.id+17)-0.5)*0.20, z:z+(noise(i,g.id+91)-0.5)*0.22,
      lag:0.18+Math.max(0,-z)*0.08, seed:noise(i,g.id+39)};
  }
  function field(groups) {
    let count=0;
    const detail=[];
    for (const g of groups) {
      if (!g.company.unit.individualSteps) continue;
      g.firstFoot=count; count+=g.cap;
      detail.push({g, seats:Array.from({length:g.cap},(_,i)=>seat(g,i)), settled:false});
    }
    const paths=new Float32Array(Math.max(256,Math.ceil(count/256)*256)*4);
    for (const {g,seats} of detail) {
      const cs=Math.cos(g.rankYaw), sn=Math.sin(g.rankYaw);
      seats.forEach((p,i)=>{
        const k=4*(g.firstFoot+i);
        paths[k]=paths[k+2]=g.x+cs*p.x+sn*p.z;
        paths[k+1]=paths[k+3]=g.z-sn*p.x+cs*p.z;
      });
    }
    return {paths,detail,groups};
  }
  function stepField(field, seconds, ground, safeStep) {
    const check=seconds===2 && maxSpeed===1.4 && safeStep;
    const paths=field.paths;
    for (const entry of field.detail) {
      const {g,seats}=entry;
      if (!g.n || g.company.unit.routView) continue;
      const contact=g.phase==='contact', moved=g.x!==g.px || g.z!==g.pz || g.rankYaw!==g.prevRankYaw;
      if (entry.settled && !moved && !contact) continue;
      const cs=Math.cos(g.rankYaw), sn=Math.sin(g.rankYaw), fled=g.fled>0?g.fled:0, loose=Math.min(1,fled/45);
      const enemy=contact?field.groups[g.contactWith]:null;
      let settled=!moved && !contact;
      for (let i=0;i<g.n;i++) {
        const p=seats[i], k=4*(g.firstFoot+i);
        const x=paths[k]=paths[k+2], z=paths[k+1]=paths[k+3];
        let qx=p.x, qz=p.z;
        if (fled) { // 総崩れ：走り出しは一人ずつ。離れるほど横にも縦にもばらける
          const r=noise(i,g.id+53), r2=noise(i,g.id+71);
          if (fled<r*r*(g.hasty?9:26)) { settled=false; continue; }
          qx=p.x*(1+1.1*loose)+(r2-0.5)*20*loose; qz=p.z*(1+1.4*loose)+(r-0.5)*32*loose;
        }
        let dx=g.x+cs*qx+sn*qz-x, dz=g.z-sn*qx+cs*qz-z;
        if (enemy && enemy.n && g.role==='yari') {
          // 相手の組に近い縁だけ列を離れる。既に空いた相手の席も対象から外す。
          let ex=enemy.x-x, ez=enemy.z-z;
          if (ex*ex+ez*ez<140 && enemy.firstFoot!==undefined) {
            let best=36;
            for (let j=0;j<enemy.n;j++) {
              const at=4*(enemy.firstFoot+j), ax=paths[at+2]-x, az=paths[at+3]-z;
              const d2=ax*ax+az*az;
              if (d2<best) {best=d2; ex=ax; ez=az;}
            }
            if (best<36) {
              const d=Math.sqrt(best)||0.01, k=Math.max(-0.8,Math.min(1.5,d-1.6-p.seed*0.4))/d;
              dx=0.55*dx+ex*k; dz=0.55*dz+ez*k;
            }
          }
        }
        const square=dx*dx+dz*dz;
        if (square<0.002*0.002) continue;
        const dist=Math.sqrt(square);
        settled=false;
        const pace=1.08+0.32*p.seed;
        const response=seconds/(seconds+0.12+p.lag+p.seed*0.28);
        let f=Math.min(response,pace*seconds/dist);
        if (!moved && !contact && dist<0.20) f=1;
        if (check && check(x,z,dist*f)) {
          paths[k+2]=x+dx*f; paths[k+3]=z+dz*f;
          continue;
        }
        const y=ground(x,z);
        // 中点を通る二つの斜面に沿った道のりを測る。
        for (;;) {
          const mx=dx*f, mz=dz*f, mid=ground(x+mx/2,z+mz/2), end=ground(x+mx,z+mz);
          const half=dist*f/2;
          const h2=half*half, rise=mid-y, rest=end-mid;
          const travel=Math.sqrt(h2+rise*rise)+Math.sqrt(h2+rest*rest);
          if (travel<=maxSpeed*seconds) break;
          f*=Math.min(0.95,maxSpeed*seconds/travel);
        }
        paths[k+2]=x+dx*f; paths[k+3]=z+dz*f;
      }
      entry.settled=settled;
    }
  }
  return { create, advance, interval, frames, maxSpeed, seat, field, stepField };
})();

// 2秒刻みの小合戦。描画・実時間・カメラから独立した組単位のモデル。
const Skirmish = (() => {
  const dt = 2, end = 240, mark = { x: -22, z: 8 };
  const slots = [
    ['左先手', 'yari', -22, 8], ['左中', 'yari', -7, 8], ['右中', 'yari', 8, 8], ['右先手', 'yari', 23, 8],
    ['鉄砲', 'teppo', -9, 22], ['弓', 'yumi', 10, 22], ['騎馬', 'kiba', 32, 28],
    ['控え槍', 'yari', -32, 35], ['旗本', 'yari', 1, 40], ['小荷駄', 'nimotsu', 16, 46],
  ];
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  function create() {
    const companies = ['W', 'E'].map((side, sideIndex) => {
      const groups = slots.map(([name, type, sx, sz], i) => {
        const homeX = sx;
        const homeZ = sideIndex ? -sz - (i < 2 ? 3 : 18) : sz;
        return { id: sideIndex * 10 + i, slot: i, side, name, type, homeX, homeZ,
          x: homeX, z: homeZ, px: homeX, pz: homeZ, olderX: homeX, olderZ: homeZ, goalX: homeX, goalZ: homeZ,
          // 後退先を戦列と分けて、戻る組と交代する組に別の通路を与える。
          rallyX: sx + (sx < 0 ? -8 : 8), rallyZ: sideIndex ? -40 : 34,
          width: type === 'kiba' ? 12 : 10.8, depth: type === 'kiba' ? 9 : 7.2,
          yaw: sideIndex ? 0 : Math.PI, prevYaw: sideIndex ? 0 : Math.PI,
          n: 40, lost: 0, carry: 0, cohesion: 1, fatigue: 0, morale: 1,
          phase: 'hold', phaseAt: 0, bad: 0, quiet: 0, readyAt: 0, contacts: [], opponent: null,
          deployed: false, returns: 0 };
      });
      return { side, groups, command: 'hold' };
    });
    return { t: 0, companies, groups: companies.flatMap(c => c.groups), orders: [],
      events: [], control: null, held: { W: 0, E: 0 }, finished: false };
  }
  function record(s, g, what) {
    s.events.push({ t: s.t, group: g.id, what });
  }
  function phase(s, g, next) {
    if (g.phase === next) return;
    g.phase = next; g.phaseAt = s.t; g.bad = 0; g.quiet = 0;
    if (['fall', 'rally', 'return', 'rout', 'away'].includes(next)) record(s, g, next);
  }
  function reserve(s) {
    if (s.finished || s.orders.length) return false;
    s.orders.push({ t: s.t, arrives: s.t + 6 });
    record(s, s.companies[0].groups[7], 'order');
    return true;
  }
  const active = g => g.n > 0 && g.phase !== 'away';
  const yielding = g => ['fall', 'rally', 'rout', 'away'].includes(g.phase);
  function setGoals(s, g) {
    const dir = g.side === 'W' ? -1 : 1;
    if (g.phase === 'rout') { g.goalX = g.rallyX; g.goalZ = -dir * 65; return; }
    if (g.phase === 'fall' || g.phase === 'rally') { g.goalX = g.rallyX; g.goalZ = g.rallyZ; return; }
    g.goalX = g.homeX; g.goalZ = g.homeZ;
    if (g.side === 'W') {
      if (g.deployed) { g.goalX = mark.x - 6; g.goalZ = mark.z; }
      if (g.slot === 0 && g.returns && s.companies[0].groups[7].deployed) g.goalX += 5;
    } else if (g.slot < 6) {
      g.goalX = g.slot === 1 ? -17 : g.homeX;
      g.goalZ = g.slot < 4 ? 19 : -4;
    }
  }

  // 32mセルから、実際の幅・奥行き間の間隔で候補を選ぶ。各対は一度だけ。
  function nearby(groups, visit) {
    const cells = new Map();
    for (const g of groups) {
      if (!active(g)) continue;
      const ix = Math.floor(g.x / 32), iz = Math.floor(g.z / 32);
      for (let z = iz - 1; z <= iz + 1; z++) for (let x = ix - 1; x <= ix + 1; x++) {
        const bucket = cells.get(x + ',' + z);
        if (bucket) for (const b of bucket) visit(b, g);
      }
      const key = ix + ',' + iz;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(g);
    }
  }
  function canReform(g) { return g.quiet >= 20 && g.cohesion > 0.67 && g.fatigue < 0.60; }
  function step(s) {
    if (s.finished) return;
    s.t += dt;
    const groups = s.groups, deltas = groups.map(() => ({ damage: 0, stress: 0, dx: 0, dz: 0 }));
    const west = s.companies[0], reserves = west.groups[7];
    if (s.orders[0]?.arrives === s.t) {
      west.command = 'reinforce'; reserves.deployed = true; record(s, reserves, 'received');
    }
    for (const g of groups) {
      g.olderX = g.px; g.olderZ = g.pz;
      g.px = g.x; g.pz = g.z; g.prevYaw = g.yaw; g.contacts = []; g.opponent = null;
    }
    const distance = (a, b) => Math.hypot(a.x-b.x, a.z-b.z);
    nearby(groups, (a, b) => {
      const dx = b.x-a.x, dz = b.z-a.z;
      const ox = (a.width+b.width)/2 - Math.abs(dx), oz = (a.depth+b.depth)/2 - Math.abs(dz);
      if (a.side !== b.side) {
        if (ox > 0 && oz >= -1.6) {
          a.contacts.push({ id: b.id, width: ox }); b.contacts.push({ id: a.id, width: ox });
        }
        for (const [g, target] of [[a,b],[b,a]]) {
          if (g.type !== 'teppo' && g.type !== 'yumi') continue;
          const gap = distance(g,target);
          if (gap < (g.type === 'teppo' ? 29 : 26) &&
              (g.opponent === null || gap < distance(g,groups[g.opponent]))) g.opponent = target.id;
        }
      }
      // 接触面の押し戻し。完全に重なった場合もID順で向きを決める。
      if (ox > 0 && oz > 0) {
        const alongX = ox < oz, axis = alongX ? 'dx' : 'dz';
        const push = Math.sign((alongX ? dx : dz) || 1) * Math.min(1.5, (alongX ? ox : oz) * 0.48);
        deltas[a.id][axis] -= push; deltas[b.id][axis] += push;
      }
    });
    for (const g of groups) {
      if (!active(g) || yielding(g) || g.type === 'nimotsu') continue;
      const strength = (g.n / 40) * (0.35 + 0.65*g.cohesion) * (1 - 0.45*g.fatigue);
      const frontage = g.contacts.reduce((w, c) => w+c.width, 0);
      for (const c of g.contacts) {
        const share = c.width / Math.max(g.width * 0.6, frontage);
        const d = deltas[c.id];
        d.damage += 0.20 * strength * share * dt;
        d.stress += 0.026 * strength * share * dt;
      }
      if (g.opponent !== null && s.t >= g.readyAt) {
        const d = deltas[g.opponent];
        d.damage += strength * (g.type === 'teppo' ? 0.95 : 0.54);
        d.stress += strength * 0.045; g.readyAt = s.t + (g.type === 'teppo' ? 12 : 8);
      }
    }
    for (const g of groups) {
      if (!active(g)) continue;
      const d = deltas[g.id], engaged = g.contacts.length > 0, underPressure = engaged || d.stress > 0;
      g.carry += d.damage;
      const loss = Math.min(g.n, Math.floor(g.carry)); g.carry -= loss; g.n -= loss; g.lost += loss;
      g.morale = clamp(g.morale - loss*0.024, 0, 1);
      g.cohesion = clamp(g.cohesion - d.stress + (!underPressure && g.phase !== 'fall' ? dt * 0.014 : 0), 0, 1);
      g.fatigue = clamp(g.fatigue + (engaged ? 0.005 : g.phase === 'rally' ? -0.014 : -0.002) * dt, 0, 1);
      if (!g.n) { phase(s,g,'away'); continue; }
      if (g.morale < 0.36) phase(s,g,'rout');
      if (!yielding(g)) {
        g.bad = g.cohesion < 0.38 ? g.bad + dt : 0;
        if (g.bad >= 6) phase(s,g,'fall');
      }
      setGoals(s,g);
      const dx = g.goalX-g.x, dz = g.goalZ-g.z, dist = Math.hypot(dx,dz);
      const pace = (g.type === 'kiba' ? 1.35 : 0.92) * (1-0.30*g.fatigue);
      const travel = Math.min(dist, pace * dt) * (engaged && !yielding(g) ? 0.12 : 1);
      let vx = d.dx + (dist ? dx / dist * travel : 0), vz = d.dz + (dist ? dz / dist * travel : 0);
      const limit = Math.min(1, 1.65*dt / (Math.hypot(vx,vz) || 1));
      vx *= limit; vz *= limit; g.x += vx; g.z += vz;
      const facing = Math.hypot(vx,vz) > 0.30 && (!engaged || yielding(g)) ? Math.atan2(vx,vz) : g.side === 'W' ? Math.PI : 0;
      g.yaw += clamp(Math.atan2(Math.sin(facing-g.yaw),Math.cos(facing-g.yaw)), -0.70, 0.70);
      const arrived = Math.hypot(g.goalX-g.x, g.goalZ-g.z) < 2.5;
      if (g.phase === 'rout') { if (arrived) phase(s,g,'away'); continue; }
      if (g.phase === 'fall' && arrived) phase(s,g,'rally');
      if (g.phase === 'rally') {
        g.quiet = arrived && !underPressure ? g.quiet + dt : 0;
        if (canReform(g)) {
          g.returns++; phase(s,g,'return');
        }
      } else if (!yielding(g) && (g.phase !== 'return' || engaged || arrived)) {
        phase(s,g,engaged ? 'contact' : arrived ? 'hold' : 'march');
      }
    }
    const atMark = groups.filter(g => active(g) && !yielding(g) && distance(g,mark) <= 9);
    const w = atMark.some(g => g.side==='W'), e = atMark.some(g => g.side==='E');
    s.control = w && e ? 'both' : w ? 'W' : e ? 'E' : null;
    if (s.control === 'W' || s.control === 'E') s.held[s.control] += dt;
    s.finished = s.t >= end;
  }
  return { create, step, reserve, dt, end, mark, canReform };
})();

// 本戦の指揮単位は従来の武将・備。兵数、持ち場、局所後退は各組が持つ。

const Cohorts = (() => {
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
      // 総崩れの隊では、刻が来た組から離脱する。それまでの組は持ち場に残り、前列は戦い続ける
      const fleeing = g.leaveAt !== undefined && u.status === 'rout' && u.order.type === 'flee';
      if (fleeing) g.fled = S.t < g.leaveAt ? 0 : (g.fled || 0) + dt;
      const running = fleeing && g.fled > 0;
      const assigned = g.assigned === S.t && !withdrawing && !u.order.disengage && !running;
      const c = g.company;
      const slot = c.relief === g && c.orderAt <= S.t && c.casualty.n ? c.casualty : g;
      const column = u.order.type === 'path' && !u.contacts.length;
      const lx = slot.lx + (column ? slot.fileOffset : 0),
        lz = slot.lz + (column ? slot.rankOffset : 0) - (withdrawing ? 22 : 0);
      if (g.fallbackPoint && u.status === 'rout') delete g.fallbackPoint;
      let tx = g.fallbackPoint?.x ?? (assigned ? g.aimX : c.x + cs * lx + sn * lz);
      let tz = g.fallbackPoint?.z ?? (assigned ? g.aimZ : c.z - sn * lx + cs * lz);
      if (running) { const way = Math.atan2(u.order.x - g.x, u.order.z - g.z) + (g.stray - 0.5) * 0.8; tx = g.x + Math.sin(way) * 60; tz = g.z + Math.cos(way) * 60; }
      else if (fleeing && !assigned) { tx = g.x; tz = g.z; }
      const ex = tx - g.x,
        ez = tz - g.z,
        dist = Math.sqrt(ex * ex + ez * ez);
      const marchPace = u.moving ? (u.order.speed || u.speed) + 0.8 : 0;
      const pace=running?1.14+0.24*g.stray:u.individualSteps?1.16:Math.max(marchPace, g.role === 'kiba' ? 2.5 : 1.85);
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
      if (running) g.phase = 'march';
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

// ───── 大谷の備えと、そこへ寄せる小早川勢の見せ方 ─────
// 大谷が松尾山の側へ前もって築いておいた空堀と柵。向きと位置は、寝返りの後に両軍が出会う所に合わせてある。
const OTANI_WORKS = { x: -3317, z: 159, fx: .2421, fz: .9703, half: 88, arc: 360, outer: 8.4 };
// 兵数・士気・勝敗の計算は変えない。計算上の位置を calc にしまい、組を描く位置だけを備えに合わせて置き直す。
// 計算の1刻みの間だけ元の位置へ戻すので、崩れる時刻や出来事の順番は、この見せ方が有っても無くても同じになる。
const Standoff = (() => {
  const { x: X0, z: Z0, fx, fz, arc: C } = OTANI_WORKS, tx = -fz, tz = fx, { min, max, abs, hypot, floor, atan2, sin, cos, sign } = Math;
  const clamp = (v, a, b) => max(a, min(b, v)), ease = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, hash = (n) => { const s = sin(n * 127.1 + 311.7) * 43758.5453; return s - floor(s); };
  // a は柵に沿った横（東が負）、k は柵からの距離（松尾山の側が正）。弧は遠くへ行くほど真っすぐに戻す
  const bow = (a, k) => min(a * a, 10800) / C * clamp(1 - (k - 60) / 90, 0, 1), at = (a, k) => { const y = k - bow(a, k); return [X0 + fx * y + tx * a, Z0 + fz * y + tz * a]; };
  const along = (x, z) => (x - X0) * tx + (z - Z0) * tz, out = (x, z) => (x - X0) * fx + (z - Z0) * fz, look = (a, s) => { const m = 2 * clamp(a, -100, 100) / C; return atan2((fx + tx * m) * s, (fz + tz * m) * s); };
  const GATE = [-84.6, -39.6, 5.4, 50.4], LANE = [-69, -23, 23, 69], ORDER = [2, 1, 3], FLANK = ['wakisaka', 'kutsuki', 'akaza'], KEY = ['x', 'z', 'px', 'pz', 'yaw', 'prevYaw', 'rankYaw', 'prevRankYaw', 'phase', 'contactWith'];
  const swap = (o) => { const c = o.calc, x = o.x, z = o.z; o.x = c.x; o.z = c.z; c.x = x; c.z = z; };
  // 組の位置の入れ替え。毎刻み400組余りに行うので、項目を並べて書く
  const trade = (g) => { const c = g.calc; let v = g.x; g.x = c.x; c.x = v; v = g.z; g.z = c.z; c.z = v; v = g.px; g.px = c.px; c.px = v; v = g.pz; g.pz = c.pz; c.pz = v; v = g.yaw; g.yaw = c.yaw; c.yaw = v; v = g.prevYaw; g.prevYaw = c.prevYaw; c.prevYaw = v; v = g.rankYaw; g.rankYaw = c.rankYaw; c.rankYaw = v; v = g.prevRankYaw; g.prevRankYaw = c.prevRankYaw; c.prevRankYaw = v; v = g.phase; g.phase = c.phase; c.phase = v; v = g.contactWith; g.contactWith = c.contactWith; c.contactWith = v; };
  const cast = (S) => ['otani', 'kobayakawa', ...FLANK].map((id) => S.byId[id]).filter((u) => u?.calc);
  /** 計算の前に、組の位置を計算上の位置へ戻す */
  function begin(S) { if (S.show) for (const u of cast(S)) { swap(u); for (const g of u.cohorts) if (g.calc) trade(g); } }
  function enter(u, seat) { u.calc = { x: u.x, z: u.z }; for (const g of u.cohorts) { g.calc = { seat: seat?.get(g) ?? null }; for (const k of KEY) g.calc[k] = g[k]; } }
  function leave(u) { delete u.calc; for (const g of u.cohorts) { delete g.calc; delete g.ease; delete g.post; } }
  // 持ち場の表に、近い組から順に割り当てる。前後の並びを保つので、すれ違いは少ない
  function seats(u, list, front) {
    const map = new Map(), kind = (g) => g.band === 'honjin' ? 'honjin' : g.role;
    for (const role of ['teppo', 'yumi', 'yari', 'honjin', 'kiba', 'nimotsu']) {
      const G = u.cohorts.filter((g) => kind(g) === role).sort((p, q) => front * (out(p.x, p.z) - out(q.x, q.z)) || p.id - q.id), L = list.filter((s) => s.role === role);
      for (let i = 0; i < L.length && i < G.length;) { let j = i; while (j < L.length && L[j].row === L[i].row) j++; const g = G.slice(i, j).sort((p, q) => along(p.x, p.z) - along(q.x, q.z)), s = L.slice(i, i + g.length).sort((p, q) => p.a - q.a); g.forEach((v, n) => map.set(v, s[n])); i = j; }
      for (let i = L.length; i < G.length; i++) map.set(G[i], { role, row: 99, a: (hash(i * 3.7) - .5) * 240, k: 345 + (i - L.length) * 3 });
    }
    return map;
  }
  // 小早川：先手は柵の前の四つの寄せ口、その後ろに二の手、残りは坂に詰まった備の群れ
  function crowdSeats() {
    const L = [], put = (role, row, a, k, o) => L.push({ role, row, a, k, ...o });
    LANE.forEach((c, i) => { const f = (role, x, y) => put(role, 0, c + x, y, { lane: i, wave: 0 });
      f('yari', -14, 0); f('yari', -1, 1.5); f('teppo', 13.5, 3); f('yumi', 12.5, 13); f('yari', -13, 10.5); f('yari', 0, 12); f('honjin', -8, 22); f('honjin', 6.5, 23.5); });
    LANE.forEach((c, i) => { const s = (hash(i + 5) - .5) * 12, f = (role, x, y) => put(role, 1, c * 1.16 + s + x, y, { lane: i, wave: 1 });
      f('teppo', -9, 0); f('yumi', 8, 1.5); f('yari', -13, 10); f('yari', 0, 9); f('yari', 13, 11); f('yari', -6, 19); f('honjin', 7, 20); f('honjin', 0, 29); });
    for (let n = 0; n < 31; n++) { const r = floor(n / 7), q = n % 7, h = (j) => hash(n * 7.13 + j) - .5, c = (q - 3 + (r % 2 ? .35 : -.1)) * (45 - r * 1.5) + h(1) * 15, y = 128 + r * 49 + h(2) * 19 - (abs(q - 3) < 1.5 ? 7 : 0), w = h(3) * .5, f = (role, x, b) => put(role, 2 + r, c + x * cos(w) - b * sin(w), y + x * sin(w) + b * cos(w), { tilt: w });
      f('teppo', -8, 0); f('yumi', 8, 0); f('yari', -7, 9); f('yari', 6, 8.5); f('yari', -6, 17); f('yari', 7, 17.5); f('honjin', -7, 26); f('honjin', 6, 26); f('kiba', 0, 38); }
    for (let n = 0; n < 8; n++) put('kiba', 8, (n - 3.5) * 34, 372 + hash(n) * 14); for (let n = 0; n < 39; n++) put('nimotsu', 9, (n % 13 - 6) * 23 + hash(n) * 7, 398 + floor(n / 13) * 14 + hash(n + 50) * 5);
    return L;
  }
  // 大谷：口の内に槍、その間の柵ぎわに鉄砲と弓、吉継のまわりに旗本
  const CAMP = [['yari', 0, -84.6, -7.5, { gate: 0 }], ['yari', 0, -39.6, -7.5, { gate: 1 }], ['yari', 0, 5.4, -7.5, { gate: 2 }], ['yari', 0, 50.4, -7.5, { gate: 3 }], ['yumi', 0, -64, -6.5], ['teppo', 0, -18, -6], ['teppo', 0, 28, -6], ['yumi', 0, 71, -6.5], ['yari', 1, -28, -19, { back: 1 }], ['yari', 1, 38, -19, { back: 3 }], ['honjin', 1, -15, -26], ['honjin', 1, 15, -26], ['honjin', 1, -9, -38], ['honjin', 1, 9, -38], ['kiba', 1, -58, -27], ['kiba', 1, 66, -26]].map(([role, row, a, k, o]) => ({ role, row, a, k, ...o }));

  // 一組を (x, z) へ運ぶ。lim はこの刻みに歩ける長さ
  function walk(g, x, z, yaw, lim) {
    const ex = x - g.x, ez = z - g.z, d = hypot(ex, ez), q = d > lim ? lim / d : 1; g.px = g.x; g.pz = g.z; g.prevYaw = g.yaw; g.prevRankYaw = g.rankYaw; if (d < 1e-6 && abs(yaw - g.yaw) < 1e-4) return 0; g.x += ex * q; g.z += ez * q;
    const want = d > 9 ? atan2(ex, ez) : yaw, w = atan2(sin(want - g.yaw), cos(want - g.yaw)); g.yaw += clamp(w, -.65, .65);
    const r = yaw - g.rankYaw, m = min(d, lim) * .055; g.rankYaw += clamp(atan2(sin(2 * r), cos(2 * r)) / 2, -m, m); return d;
  }
  const slide = (u, x, z, lim) => { const ex = x - u.x, ez = z - u.z, d = hypot(ex, ez), q = d > lim ? lim / d : 1; u.x += ex * q; u.z += ez * q; };
  /** 計算の後に、描く位置を進める */
  function end(S, dt) {
    const { otani: o, kobayakawa: K } = S.byId, F = S.flags; if (!F.betrayT) return; const on = S.t >= F.betrayT + 240 /* 予告編が使う12:08台には掛けない */ && !isBroken(o) && !isBroken(K) && K.side === 'E' && !S.fired.has('four_loyal');
    if (!on && !S.show) return; if (on && !S.show && F.standoffDone) return;
    if (!S.show) { S.show = { c: 0, last: null, shift: clamp(out(K.x, K.z) - 175, 0, 1600), flank: 0, sally: -1 }; enter(o, seats(o, CAMP, -1)); enter(K, seats(K, crowdSeats(), 1)); } else for (const u of cast(S)) { swap(u); for (const g of u.cohorts) if (g.calc) trade(g); }
    const V = S.show, beat = S.beat ?? null, dc = beat === null || V.last === null ? dt * .45 : clamp(beat - V.last, 0, 1.5); V.last = beat; V.c += dc;
    if (!on) { // 大谷が崩れたら、計算上の位置へ歩いて戻す
      F.standoffDone = 1; let left = 0;
      const settle = (u) => { swap(u); for (const g of u.cohorts) if (g.calc) trade(g); leave(u); };
      for (const u of cast(S)) { if (isBroken(u)) { if (u.routView || u.status === 'gone') settle(u); else left++; continue; } // 崩れた隊は、描いていた場所から走り出す（main.js の routOrigin）
        slide(u, u.calc.x, u.calc.z, 3.4 * dt); let far = hypot(u.x - u.calc.x, u.z - u.calc.z); for (const g of u.cohorts) { const c = g.calc; if (!g.n) continue; g.phase = c.phase; g.contactWith = c.contactWith; delete g.ease; delete g.post; far = max(far, walk(g, c.x, c.z, c.yaw, 3.1 * dt)); } if (far <= 3.1 * dt) settle(u); else left++; }
      if (!left) delete S.show; return; }
    // 小早川の本隊。計算では手前で止まるが、備えに当たるまで同じ速さで下りてくる
    const near = V.shift < 40; V.shift = max(0, V.shift - 1.4 * dt); if (!V.shift) V.at ??= S.t; const kc = at(0, 178 + V.shift), oy = out(o.calc.x, o.calc.z), dk = clamp(oy + 26, -240, 0), kx = kc[0] - K.calc.x, kz = kc[1] - K.calc.z; slide(K, kc[0], kc[1], 2.2 * dt);
    const four = S.fired.has('rule:four'); if (four && !V.flank && FLANK.some((id) => { const u = S.byId[id]; return u.side === 'E' && !isBroken(u) && hypot(u.x - o.calc.x, u.z - o.calc.z) < 185; })) V.flank = 1;
    // 打って出る：計算で押し返している間は三つの口から。その合間にも、口を替えて短く出る
    const wave = S.fired.has('rule:otani_counter_2') ? 2 : S.fired.has('rule:otani_counter_1') ? 1 : 0, big = wave && !S.fired.has('rule:kobaya_return_' + wave), t0 = V.c % 54, sally = near && !V.flank && dk > -6 && t0 > 8 && t0 < 40 ? ORDER[floor(V.c / 54) % 3] : -1, goes = (j) => (big ? j > 0 : j === sally);
    const outK = 20, foeK = 30.5, act = near && dk > -40;
    // 寄せ手の間合い。寄せては撃ちすくめられ、下がって立て直す。口ごとに拍をずらす
    const stand = (i, h) => { if (goes(i)) return 47; const T = 39 + i * 4.5, q = ((V.c + i * 13.7 + h * 8) % T) / T; let k = q < .46 ? 13.6 : 35; if (V.flank && i === 0) k = 58; else if (V.flank) k = q < .6 ? 13.6 : 27; return k; };
    const pair = (E, w, a, k, s) => { // 口の外で組み合う二組
      const [mx, mz] = [E, w].reduce((m, g) => [m[0] + g.x / 2, m[1] + g.z / 2], [0, 0]), [x, z] = at(a, k); if (hypot(E.x - w.x, E.z - w.z) < 15.5 && hypot(mx - x, mz - z) < 9) { E.phase = w.phase = 'contact'; E.contactWith = w.id; w.contactWith = E.id; delete E.ease; delete w.ease; return true; } return s; };
    const fire = [], hot = {}, form = ease(-118, -45, dk);
    for (const g of o.cohorts) { if (!g.n) continue; const s = g.calc.seat; if (!s) continue; let a = s.a, k = s.k, lim = 2.3 * dc, yaw; const j = s.gate;
      if (act && j !== undefined && goes(j)) { k = outK; lim = 2.7 * dc; } if (act && big && s.back) { a = GATE[s.back]; k = -8; }
      if (V.flank && act) { if (j === 0) { a = -92; k = -1; } else if (s.back === 1) { a = -92; k = -20; } else if (s.role === 'yumi' && s.a < 0) { a = -70; k = -14; } else if (s.role === 'kiba' && s.a < 0) { a = -66; k = -38; } } if (dk < 0) k += dk;
      yaw = look(a, 1); let [x, z] = at(a, k); if (form < 1) { x = o.x + (g.calc.x - o.calc.x) * (1 - form) + (x - o.x) * form; z = o.z + (g.calc.z - o.calc.z) * (1 - form) + (z - o.z) * form; } if (V.flank && act && a <= -90) yaw = atan2(-tx, -tz);
      const d = hypot(x - g.x, z - g.z); if (d > 34 || !near || dk < -6) lim = max(lim, 1.35 * dt); const m = walk(g, x, z, yaw, lim); g.contactWith = undefined; g.post = 1; g.ease = .3; g.phase = m > 2 ? 'march' : near ? (s.role === 'yumi' ? 'contact' : 'march') : 'hold';
      if (j !== undefined) hot['o' + j] = g; if (s.back === 1) hot.b = g; if (near && (s.role === 'teppo' || s.role === 'yumi') && m < 5) fire.push(g); }
    o.shooters.length = 0; o.shooters.push(...fire); { const [x, z] = at(0, -27 + dk); slide(o, form < 1 ? o.calc.x : x, form < 1 ? o.calc.z : z, 1.5 * dt); }
    const shot = [], still = !V.shift && dk === 0 && S.t > V.at + 400; // 後ろの備は、着いてからは行き先が変わる時だけ計算する
    for (const g of K.cohorts) { if (!g.n) continue; const s = g.calc.seat; if (!s) continue; const h = s.h ??= hash(g.id * .37), j = s.j ??= hash(g.id * .91), lane = s.lane; let a = s.a, k = s.k, lim, yaw, x, z;
      if (lane !== undefined) { const f = stand(lane, h); a += (h - .5) * 9; if (s.wave) k += 74 + (j - .5) * 12 + (f < 20 ? -5 : f > 45 ? 9 : 0); else k += f + (s.k ? (j - .3) * 7 : 0); lim = (f < 20 ? 2.1 : 2.8) * (.88 + .24 * h) * dc; if (!s.wave && s.role === 'yari' && s.k === 0 && act && goes(lane)) { a = GATE[lane]; k = foeK; } if (dk < 0) { k += dk * (s.wave ? .8 : 1); lim = max(lim, 1.2 * dt); } } else { const beatNo = floor(V.c / 47 + h * .2 + s.row * .37 + floor(s.a / 45) * .61) % 2; if (still && s.on === beatNo) { const m = walk(g, s.x, s.z, s.w, 1.5 * dc); g.contactWith = undefined; g.phase = m > 2 ? 'march' : 'hold'; continue; } s.on = still ? beatNo : null; k += (beatNo ? -5 : 0) + dk * .5; lim = 1.5 * dc; if (dk < 0) lim = max(lim, dt); }
      [x, z] = at(a, k + V.shift); yaw = look(a * clamp(1 - k / 220, 0, 1), -1) + (s.tilt ?? (h - .5) * .5) * .6; const q = ease(640 - (s.row ?? 9) * 26, 170, V.shift); if (q < 1) { x = g.calc.x + kx + (x - g.calc.x - kx) * q; z = g.calc.z + kz + (z - g.calc.z - kz) * q; }
      const d = hypot(x - g.x, z - g.z); if (V.shift > 0 || d > 30 || S.t < V.at + 150) lim = max(lim, 2.7 * dt); const m = walk(g, x, z, yaw, lim); g.contactWith = undefined;
      if (lane === undefined) { if (still) { s.x = x; s.z = z; s.w = yaw; } g.phase = m > 2 ? 'march' : 'hold'; g.post = 1; g.ease = .42; continue; }
      g.phase = m > 2 || near ? 'march' : 'hold'; g.post = 1; g.ease = s.role === 'yari' && !s.wave ? 1 : .6; if (near && !s.wave && (s.role === 'teppo' || s.role === 'yumi')) { if (m < 6) { shot.push(g); if (s.role === 'yumi') g.phase = 'contact'; } } if (!s.wave && s.role === 'yari' && s.k === 0) hot['k' + lane] = g; }
    K.shooters.length = 0; K.shooters.push(...shot);
    if (act) for (let j = 0; j < 4; j++) if (goes(j) && hot['o' + j] && hot['k' + j]) pair(hot['k' + j], hot['o' + j], GATE[j], (outK + foeK) / 2, false);
    // 脇坂・朽木・赤座は、柵の東の端から回り込む
    if (V.flank) FLANK.forEach((id, i) => { const u = S.byId[id]; if (isBroken(u) || u.side !== 'E') return; if (!u.calc) { enter(u); }
      const [a, k] = [[-146, -4], [-137, 52], [-150, -66]][i], [cx, cz] = at(a, k + dk * .9), ux = cx - u.calc.x, uz = cz - u.calc.z; slide(u, cx, cz, 1.5 * dt); const live = u.cohorts.filter((g) => g.n), mate = i === 0 ? hot.o0 : i === 2 ? hot.b : null, p = [-103, i ? -20 : -1];
      let e = null; if (mate) { const [x, z] = at(p[0], p[1] + dk); for (const g of live) if (g.role === 'yari') { const d = hypot(g.x - x, g.z - z) - (g.id === u.calc.lead ? 40 : 0); if (!e || d < e.d) e = { g, d }; } u.calc.lead = e?.g.id; }
      for (const g of live) { let x = g.calc.x + ux, z = g.calc.z + uz; const w = e?.g === g; if (w) [x, z] = at(p[0], p[1] + dk); const m = walk(g, x, z, atan2(tx, tz), max(1.6 * dt, 2 * dc)); g.contactWith = undefined; g.post = 1; g.ease = .6; g.phase = 'march'; } if (e && mate) pair(e.g, mate, -97.5, p[1] + dk, false); u.shooters.length = 0; });
  }
  return { begin, end };
})();

// 部隊シミュレーション層（描画から独立。Node でもそのまま動く）
// 時刻は「0時からの秒」。1ステップ = SIM_DT 秒。決定論（乱数なし）。

const T_START = 7.5 * 3600;   // 7:30
const T_END = 17 * 3600;      // 17:00 日没
const SIM_DT = 2;
const K_FIRE = 0.0015;
const PATH_EXPOSE = 3; // 突破中の列が接敵したときの損耗倍率

function hhmm(t) {
  const h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60);
  return `${h}:${String(m).padStart(2, '0')}`;
}
function koku(t) {
  const h = t / 3600;
  if (h < 7) return '卯の刻'; if (h < 9) return '辰の刻'; if (h < 11) return '巳の刻';
  if (h < 13) return '午の刻'; if (h < 15) return '未の刻'; if (h < 17) return '申の刻'; return '酉の刻';
}

// units: units.js の定義, xz: (lon,lat)=>[x,z], params: 部隊ごとの能力, bounds: {hx, hz} 地図の半幅
function createSim(units, xz, params, bounds) {
  const S = { t: T_START, units: [], groups: [], byId: {}, flags: {}, fired: new Set(), log: [], listeners: [], result: null, over: false, xz, bounds, contacts: [] };
  for (const d of units) {
    const p = params[d.id] || {};
    const [x, z] = xz(d.lon, d.lat);
    const u = {
      id: d.id, def: d, name: d.name, side: d.side, origSide: d.side,
      n: d.n, n0: d.n, killed: 0, morale: p.morale ?? 0.9, morale0: p.morale ?? 0.9, msens: p.msens ?? 1.6,
      q: p.q ?? 1, fort: p.fort ?? 1, x, z, hx: x, hz: z, face: d.face, homeFace: d.face,
      fixedHQ: !!p.fixedHQ, holdRadius: p.holdRadius,
      r: Math.min(190, Math.max(25, Math.sqrt(d.n) * 1.4)),
      order: { type: d.idle ? 'idle' : 'hold' }, status: d.hidden ? 'gone' : 'hold', hidden: !!d.hidden, contacts: [],
      moving: 0, fighting: 0, fire: 0, retreat: p.retreat ? xz(...p.retreat) : null, speed: p.speed ?? 0.9, noRout: !!p.noRout, homeR: p.homeR ?? 150,
    };
    S.byId[d.id] = u;
    if (!d.formations) { S.units.push(u); continue; }
    S.groups.push(u);
    u.parts = d.formations.map((f) => {
      const part = { ...u, id: d.id + '_' + f.key, group: u, command: !!f.command,
        n: f.n, n0: f.n, r: Math.sqrt(f.n) * 1.4, contacts: [], order: { type: 'hold' },
        x: x + f.east, hx: x + f.east, z: z + f.south, hz: z + f.south };
      S.units.push(part); S.byId[part.id] = part;
      return part;
    });
    u.flag = u.parts.find(part => part.command);
  }
  S.emit = (id, data = {}) => {
    if (S.byId[data.unit]?.group) return false; // 分隊の離脱は軍勢全体の解説カードにしない。
    if (S.fired.has(id)) return false;
    S.fired.add(id);
    const e = { id, t: S.t, ...data };
    S.log.push(e);
    for (const f of S.listeners) f(e);
    return true;
  };
  Cohorts.init(S);
  return S;
}

const alive = (u) => u.status !== 'gone';
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const isBroken = (u) => u.status === 'rout' || u.status === 'gone';

function nearestPart(group, from) {
  let best = null;
  for (const part of group.parts) {
    if (!isBroken(part) && (!best || dist(part, from) < dist(best, from))) best = part;
  }
  return best;
}

// 総崩れになっても、残った備は一度には崩れない。前の備から後ろの備へ、刻（秒）を置いて伝わる
const FOLLOW = { ukita: { middle: 42, support: 62, rear: 80 } };
// 隊列は端と前列の組から解ける。span 秒かけて全ての組が離れ、大将に近い組ほど後まで残る
function unravel(S, u, span, hold = 0) {
  u.goAt = S.t + hold;
  const at = bodyAngle(u.face), fx = Math.sin(at), fz = Math.cos(at), live = u.cohorts.filter(g => g.n);
  const rel = live.map(g => { const dx = g.x - u.x, dz = g.z - u.z; return { g, side: Math.abs(dx * fz - dz * fx), ahead: dx * fx + dz * fz }; });
  const wide = Math.max(1, ...rel.map(q => q.side)), deep = Math.max(1, ...rel.map(q => Math.abs(q.ahead)));
  for (const { g, side, ahead } of rel) {
    const roll = (Math.sin(g.id * 12.9898) * 43758.5453) % 1; g.stray = Math.abs(roll); g.hasty = !!u.command;
    const core = 1 - (u.command ? Math.hypot(g.x - u.x, g.z - u.z) / Math.hypot(wide, deep) * 1.3 : Math.max(side / wide, Math.max(0, ahead) / deep));
    g.leaveAt = S.t + span * Math.max(0, Math.min(1, 0.55 * core + 0.12 * (1 - ahead / deep) + 0.36 * g.stray - 0.06));
  }
}

function updateGroup(S, g) {
  const command = g.flag;
  const present = g.parts.filter(alive);
  g.x = command.x; g.z = command.z;
  g.n = present.reduce((sum, p) => sum + p.n, 0);
  g.killed = g.parts.reduce((sum, p) => sum + p.killed, 0);
  g.morale = present.reduce((sum, p) => sum + p.n * p.morale, 0) / (g.n || 1);
  g.fighting = +present.some(p => p.fighting);
  // 本隊の崩壊、または過半の備の後退で、残りの備も戦場からの退却を始める。
  if (!isBroken(g) && (isBroken(command) || g.parts.filter(isBroken).length * 2 > g.parts.length)) {
    g.status = 'rout';
    for (const part of present) {
      const wait = FOLLOW[g.id]?.[part.id.slice(g.id.length + 1)];
      if (!isBroken(part)) { if (wait) { part.followAt = S.t + wait; g.dismayAt = S.t + 156; } else rout(S, part, 'collapse'); }
      else if (part.order.type === 'fallBack') { part.order = part.order.exit; if (FOLLOW[g.id]) unravel(S, part, 48); }
    }
    S.emit('rout:' + g.id, { unit: g.id });
  }
  for (const part of present) if (S.t >= part.followAt && !isBroken(part)) rout(S, part, 'collapse');
  // 周りの隊へ動揺が広がるのは、最後の備が崩れ始めてから
  if (S.t >= g.dismayAt && !g.dismayed) { g.dismayed = true; for (const part of g.parts) if (part.followAt) dismay(S, part); }
  if (present.length === 0) g.status = 'gone';
}

function setOrder(S, id, order) {
  const u = S.byId[id];
  if (!u || isBroken(u)) return;
  u.order = order;
  if (order.type === 'hold') { u.hx = u.x; u.hz = u.z; }
}

function hostile(a, b) {
  if (a.side !== b.side) return true;
  // 島津は陣を乱して逃げ込む味方にも鉄砲を向けた
  return (a.order.type === 'aloof' && b.status === 'rout') || (b.order.type === 'aloof' && a.status === 'rout');
}

function rout(S, u, why) {
  if (isBroken(u)) return;
  u.status = 'rout';
  let to = u.retreat;
  if (!to) to = u.side === 'E' ? S.xz(136.545, 35.370) : S.xz(136.432, 35.378);
  u.order = { type: 'flee', x: to[0], z: to[1] };
  if (u.group && !isBroken(u.group) && !u.command) {
    // 一つの備が押し負けた段階では元の戦列の後ろに下がる。全軍の退却とは分ける。
    const hq = u.group.flag;
    const dx = to[0] - hq.hx, dz = to[1] - hq.hz, d = Math.hypot(dx, dz) || 1;
    u.order = { type: 'fallBack', exit: u.order, x: hq.hx + (u.hx - hq.hx) * 0.45 + dx / d * u.r * 1.8,
      z: hq.hz + (u.hz - hq.hz) * 0.7 + dz / d * u.r * 1.8 };
  }
  u.speed = 1.5;
  if (FOLLOW[u.group?.id] && u.order.type === 'flee') unravel(S, u, u.command ? 20 : 48, u.command ? 84 : 8);
  S.emit('rout:' + u.id, { unit: u.id, why, by: [...new Set(u.contacts.filter((c) => c.side !== u.side).map((c) => c.name))] });
  if (!u.followAt) dismay(S, u);
}

// 周囲の味方の動揺
function dismay(S, u) {
  for (const f of S.units) {
    if (f === u || f.side !== u.side || isBroken(f)) continue;
    const d = dist(f, u);
    if (d < 1100) f.morale -= 0.1 * Math.min(1.5, Math.max(0.3, u.n0 / 5000)) * (1 - d / 1400);
  }
}

function nearestEnemy(S, u, maxD, filter) {
  let best = null, bd = maxD;
  for (const e of S.units) {
    if (!alive(e) || e.side === u.side || e.status === 'rout') continue;
    if (e.order.type === 'aloof' || e.order.type === 'idle') continue;
    if (filter && !filter(e)) continue;
    const d = dist(u, e);
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}

function moveToward(u, tx, tz, speed, dt, stopAt = 0) {
  const dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz);
  if (d <= stopAt + 0.5) return true;
  const s = Math.min(speed * dt, d - stopAt);
  u.x += dx / d * s; u.z += dz / d * s;
  u.moveDir = Math.atan2(dx, -dz) * 180 / Math.PI; // 方位
  u.moved += s;
  return false;
}

function pressure(a,b) {
  if (!a.fire || !a.targetWeight || (a.side===b.side && a.order.type!=='aloof')) return 0;
  const brg=Math.atan2(a.x-b.x,-(a.z-b.z))*180/Math.PI;
  const off=Math.abs(((brg-b.face+540)%360)-180), flank=off>110?1.8:off>65?1.35:1;
  if(flank>1)b.flanked=(b.flanked||0)+1;
  return a.fire*Math.sqrt(b.n)/a.targetWeight*flank*(b.frail||1)*
    (b.status==='rout'?2.5:b.order.exposed?PATH_EXPOSE:b.atHome?1/b.fort:1);
}

function stepSim(S, brain) {
  const dt = SIM_DT;
  Standoff.begin(S);
  S.t += dt;
  brain(S);
  const U = S.units.filter(alive);
  for (const u of U) { u.contacts = []; u.moved = 0; u.fire = 0; }
  S.contacts = [];
  // 接触判定
  for (let i = 0; i < U.length; i++) for (let j = i + 1; j < U.length; j++) {
    const a = U[i], b = U[j];
    if (!hostile(a, b)) continue;
    if ((a.order.type === 'idle' && b.order.type === 'idle')) continue;
    const reach = a.r + b.r + ((a.order.type === 'aloof' || b.order.type === 'aloof') ? -10 : 25);
    if (dist(a, b) < reach) { a.contacts.push(b); b.contacts.push(a); S.contacts.push([a, b]); }
  }
  // 射撃・白兵（Lanchester 風、正面幅で頭打ちになるよう √n）
  // 一つの軍勢を細分しただけで交戦正面が何倍にも増えないよう、元の正面幅を上限とする。
  for (const group of S.groups) {
    let fielded = 0, frontage = 0;
    for (const p of group.parts) {
      if (p.status === 'gone') continue;
      fielded += p.n;
      if (p.contacts.length) frontage += Math.sqrt(p.n);
    }
    group.frontageScale = Math.min(1, Math.sqrt(fielded) / (frontage || 1));
  }
  for (const a of U) {
    a.fighting = Number(a.contacts.length > 0);
    a.targetWeight = 0;
    for (const b of a.contacts) if (a.side !== b.side || a.order.type === 'aloof') a.targetWeight += Math.sqrt(b.n);
    if (a.targetWeight) a.fire = K_FIRE * a.q * (0.35 + 0.65 * Math.max(0,a.morale)) * Math.sqrt(a.n) *
      dt * (a.group?.frontageScale ?? 1) * (a.status === 'rout' ? 0.15 : 1);
  }
  for (const [a,b] of S.contacts) Cohorts.exchange(S,a,b,pressure(a,b),pressure(b,a));
  for (const u of U) {
    Cohorts.tick(S,u,dt);
    if (!u.n && u.status !== 'gone') { u.status='gone'; S.emit('gone:'+u.id,{unit:u.id}); }
  }
  // 士気の回復・崩壊判定
  for (const u of U) {
    if (!u.fighting && u.status !== 'rout' && u.morale < u.morale0) u.morale = Math.min(u.morale0, u.morale + 0.00008 * dt);
    if (u.status !== 'rout' && !u.noRout && !(S.t < u.followAt) && (u.morale < 0.18 || u.n < 0.22 * u.n0)) rout(S, u, u.n < 0.22 * u.n0 ? 'loss' : 'morale');
  }
  // 移動
  for (const u of U) {
    const o = u.order;
    if (o.type === 'attack') {
      let T = S.byId[o.target];
      if (T?.parts) T = nearestPart(T, u);
      if (!T || isBroken(T) || T.side === u.side) {
        T = o.targets
          ? nearestEnemy(S, u, 2200, (e) => o.targets.includes(e.id))
          : (S.retarget && S.retarget(S, u)) || nearestEnemy(S, u, 1600);
        if (T) o.target = T.id; else { setOrder(S, u.id, { type: 'hold' }); }
      }
      // 捨て奸に接していれば、それを片づけるまで先へ進めない（足止め）
      if (T && (o.closeBy || !u.contacts.includes(T)) && !u.contacts.some((c) => (c.hidden || c.blocker) && c.side !== u.side)) {
        moveToward(u, T.x, T.z, u.speed, dt, u.r + T.r + 15 - (o.closeBy || 0));
      }
    } else if (o.type === 'move') {
      if (moveToward(u, o.x, o.z, u.speed, dt)) setOrder(S, u.id, { type: 'hold' });
    } else if (o.type === 'fallBack') {
      moveToward(u, o.x, o.z, u.speed, dt);
    } else if (o.type === 'path') {
      const wp = o.pts[o.i];
      if (!wp) { o.done = true; }
      else if (o.chase && u.contacts.some((c) => (c.hidden || c.blocker) && c.side !== u.side)) { /* 追手は捨て奸・殿を片づけるまで進めない */ }
      else if (moveToward(u, wp[0], wp[1], o.speed || 1.3, dt)) o.i++;
    } else if (o.type === 'flee') {
      u.held = S.t < u.goAt; if (!u.held) moveToward(u, o.x, o.z, u.speed, dt); // 秀家は、家臣に止められてしばらくその場に残る
      const out = Math.abs(u.x) > S.bounds.hx - 20 || Math.abs(u.z) > S.bounds.hz - 20;
      if (out || Math.hypot(o.x - u.x, o.z - u.z) < 40 || u.n < 25) { u.status = 'gone'; S.emit('gone:' + u.id, { unit: u.id, fled: true }); }
    } else if (o.type === 'hold' || o.type === 'aloof' || o.type === 'idle') {
      if (!u.fighting) moveToward(u, u.hx, u.hz, 0.25, dt);
    }
    u.atHome = (o.type === 'hold' || o.type === 'aloof' || o.type === 'idle') && Math.hypot(u.x - u.def0x(), u.z - u.def0z()) < u.homeR;
  }
  // 押し合い（優勢な側へ戦線が動く）
  for (const [a, b] of S.contacts) {
    if (a.side === b.side || isBroken(a) || isBroken(b)) continue;
    if (a.order.type === 'path' || b.order.type === 'path') continue;
    if (a.order.type === 'aloof' || b.order.type === 'aloof') continue; // 島津は押し合いに加わらない
    const fa = a.fire, fb = b.fire;
    if (fa + fb <= 0) continue;
    const p = (fa - fb) / (fa + fb);
    const d = dist(a, b) || 1, ux = (b.x - a.x) / d, uz = (b.z - a.z) / d;
    const s = p * 0.3 * dt;
    for (const u of [a, b]) {
      if (u.fixedHQ && u.order.type === 'hold') continue;
      u.x += ux * s; u.z += uz * s;
      if (u.order.type === 'hold') { // 持ち場から離れすぎない
        const hx = u.x - u.hx, hz = u.z - u.hz, hd = Math.hypot(hx, hz);
        if (hd > 350) { u.x = u.hx + hx / hd * 350; u.z = u.hz + hz / hd * 350; }
      }
    }
  }
  // 重なり回避
  for (let i = 0; i < U.length; i++) for (let j = i + 1; j < U.length; j++) {
    const a = U[i], b = U[j];
    if (a.status === 'gone' || b.status === 'gone') continue;
    if (a.order.type === 'path' || b.order.type === 'path' || a.status === 'rout' || b.status === 'rout') continue;
    const aloof = a.order.type === 'aloof' || b.order.type === 'aloof';
    const k = aloof ? 1.05 : a.side === b.side ? 0.8 : 0.75;
    const d = dist(a, b), min = (a.r + b.r) * k;
    if (d < min && d > 0.01) {
      const push = (min - d) * 0.06, ux = (b.x - a.x) / d, uz = (b.z - a.z) / d;
      // 島津の陣には近づけない（島津側は動かず、相手だけが避ける）
      const fixedA = a.order.type === 'aloof' || (a.fixedHQ && a.order.type === 'hold');
      const fixedB = b.order.type === 'aloof' || (b.fixedHQ && b.order.type === 'hold');
      const ma = fixedA ? 0 : fixedB ? 2 : 1, mb = fixedB ? 0 : fixedA ? 2 : 1;
      a.x -= ux * push * ma; a.z -= uz * push * ma; b.x += ux * push * mb; b.z += uz * push * mb;
    }
  }
  // 向き
  for (const u of U) {
    // 柵の持ち場を守る隊には、敵味方の重なりを解いた後にも移動幅を適用する。
    if (u.holdRadius != null && u.order.type === 'hold') {
      const dx = u.x - u.hx, dz = u.z - u.hz, d = Math.hypot(dx, dz);
      if (d > u.holdRadius) { u.x = u.hx + dx / d * u.holdRadius; u.z = u.hz + dz / d * u.holdRadius; }
    }
    let want = u.homeFace;
    if (u.contacts.length) {
      const e = u.contacts.reduce((m, c) => (dist(u, c) < dist(u, m) ? c : m));
      want = Math.atan2(e.x - u.x, -(e.z - u.z)) * 180 / Math.PI;
    } else if (u.moved > 0.1 * dt && u.moveDir !== undefined) want = u.moveDir;
    let df = ((want - u.face + 540) % 360) - 180;
    u.face += df * Math.min(1, 0.03 * dt);
    u.moving = u.moved > 0.15 * dt ? 1 : 0;
  }
  for (const group of S.groups) updateGroup(S, group);
  Standoff.end(S, dt);
}

// 初期位置（持ち場判定用）
function prepare(S) {
  for (const u of S.units) { const x0 = u.x, z0 = u.z; u.def0x = () => x0; u.def0z = () => z0; }
  for (const group of S.groups) updateGroup(S, group);
  return S;
}

function sideTotals(S) {
  const r = { W: { n0: 0, killed: 0 }, E: { n0: 0, killed: 0 } };
  for (const u of S.units) { if (!u.hidden) r[u.origSide].n0 += u.n0; r[u.origSide].killed += u.killed; }
  return r;
}

// 隊列の足取り。左右の列の前・中・後を地上で歩かせ、その間に各兵の持ち場を取る。
// 時間はゲーム内秒、位置は地表のメートル。視点・再生倍率・表示人数には依存しない。
const angleDelta = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const bodyAngle = (face) => Math.PI - face * Math.PI / 180;

function createMarch(u, width, depth) {
  const yaw = bodyAngle(u.face), c = Math.cos(yaw), s = Math.sin(yaw);
  const points = [];
  for (const lz of [-depth, 0, depth]) for (const lx of [-width, width]) {
    const x = u.x + c * lx + s * lz, z = u.z - s * lx + c * lz;
    points.push({ lx, lz, x, z, px: x, pz: z, vx: 0, vz: 0, pvx: 0, pvz: 0 });
  }
  return { width, depth, points, axis: yaw, x: u.x, z: u.z,
    look: [yaw, yaw, yaw], prevLook: [yaw, yaw, yaw], spread: 1, prevSpread: 1 };
}

function stepMarch(m, u, dt) {
  const dx = u.x - m.x, dz = u.z - m.z;
  m.x = u.x; m.z = u.z;
  if (u.moving && (dx || dz)) {
    // 反転時はその場で振り向ける。前後の兵に陣の反対側まで横切らせない。
    const turn = Math.atan2(dx, dz) - m.axis;
    const nearest = Math.atan2(Math.sin(2 * turn), Math.cos(2 * turn)) / 2;
    const maxTurn = 0.75 * Math.hypot(dx, dz) / Math.hypot(m.depth, m.width);
    m.axis += Math.max(-maxTurn, Math.min(maxTurn, nearest));
  }
  const c = Math.cos(m.axis), s = Math.sin(m.axis);
  const want = bodyAngle(u.face);
  // 奥行きがあるほど後方への伝達に時間がかかる。停止後も後列は間を詰める。
  const signalTime = Math.min(30, m.depth / 6);
  const stride = (u.status === 'rout' ? 2.4 : 1.9) * dt;
  for (let row = 0; row < 3; row++) {
    const response = -Math.expm1(-dt / (2 + (2 - row) * signalTime / 2));
    m.prevLook[row] = m.look[row];
    m.look[row] += angleDelta(want - m.look[row]) * response;
    for (let i = row * 2; i < row * 2 + 2; i++) {
      const p = m.points[i];
      const ex = u.x + c * p.lx + s * p.lz - p.x, ez = u.z - s * p.lx + c * p.lz - p.z;
      const k = Math.min(response, stride / (Math.hypot(ex, ez) || 1));
      p.px = p.x; p.pz = p.z; p.pvx = p.vx; p.pvz = p.vz;
      p.x += ex * k; p.z += ez * k;
      p.vx = ex * k / dt; p.vz = ez * k / dt;
    }
  }
  m.prevSpread = m.spread;
  const spread = u.order?.type === 'fallBack' ? 1.3 : u.status === 'rout' || u.status === 'gone' ? 2.6 : 1;
  m.spread += (spread - m.spread) * -Math.expm1(-dt / 65);
}

// GPU と同じ補間で本陣の名札と倒れた位置を求める。
function marchPosition(m, lx, lz, a) {
  const col = (lx / m.width + 1) / 2, row = lz / m.depth + 1;
  const band = row < 1 ? 0 : 1, t = row - band;
  let x = 0, z = 0;
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const p = m.points[2 * (band + j) + i], w = (j ? t : 1 - t) * (i ? col : 1 - col);
    x += w * (p.px + (p.x - p.px) * a);
    z += w * (p.pz + (p.z - p.pz) * a);
  }
  return [x, z];
}

// 史実シナリオ：武将の判断ルール＋イベント（解説カード）＋もしも（if）

const H = (h, m = 0) => h * 3600 + m * 60;

// 部隊ごとの能力（q=戦闘力倍率, fort=陣地の守りの堅さ, morale=初期士気, msens=損害に対する士気の脆さ, retreat=敗走先）
const PARAMS = {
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
const OPTIONS = [
  { id: 'kobaya', label: '小早川秀秋', choices: [['history', '正午、問鉄砲を受けて寝返る'], ['early', '開戦まもなく寝返る（白峰旬らの説）', 'alt'], ['neutral', '最後まで松尾山で傍観'], ['west', '西軍として東軍に攻めかかる']] },
  { id: 'four', label: '脇坂ら4隊', choices: [['history', '小早川に続いて寝返る'], ['loyal', '4隊とも西軍として参戦']] },
  { id: 'ieyasu', label: '徳川家康', choices: [['history', '本陣を予備に回す（毛利が来た場合は迎撃）'], ['fight', '直属の兵を分けて前線に投入する']] },
  { id: 'kikkawa', label: '吉川広家', choices: [['history', '道を塞ぎ、南宮山の毛利勢は動かず'], ['open', '道を開け、毛利勢が家康の背後を突く']] },
  { id: 'shimazu', label: '島津義弘', choices: [['history', '自陣を守り、西軍の敗走後に敵中突破'], ['fight', '三成の要請に応じ、援軍を出す']] },
  { id: 'open', label: '開戦', choices: [['history', '井伊直政・松平忠吉の抜け駆け'], ['fukushima', '先鋒・福島正則が一番に攻める']] },
];
const DEFAULT_OPTS = Object.fromEntries(OPTIONS.map((o) => [o.id, 'history']));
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
function scenarioUnits(units, opts) {
  const rearAttack = opts.kikkawa === 'open';
  if (!rearAttack && opts.ieyasu !== 'fight') return units;
  return units.map(u => (u.id === 'mori' && rearAttack) ||
    (u.id === 'ieyasu' && (rearAttack || opts.ieyasu === 'fight'))
    ? { ...u, armyLabel: u.name + '隊', alternateFormation: true, formations: IF_FORMATIONS[u.id] } : u);
}

// ── イベント（解説カード）。tag: 史実＝諸史料が一致 / 通説＝広く流布するが史料的検討の余地 / 逸話＝後世の軍記・伝承 / 異説 / うんちく / もしも
const EVENTS = {
  intro: { map: 'opening', cine: true, title: '天下分け目', tag: 'うんちく', who: ['ishida', 'ieyasu'], cam: 'east',
    body: '豊臣秀吉の死から2年。天下は、徳川家康の東軍と、石田三成らの西軍に割れた。西は大坂から、東は江戸から。両軍は美濃へ集まり、9月14日の雨の夜、関ヶ原の盆地へ入る。' },
  intro_night: { map: 'night', cine: true, title: '関ヶ原、夜明け', tag: 'うんちく', who: ['ishida', 'ieyasu'], cam: 'east',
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
  ishida_isolated: { title: '東軍、三成の陣へ殺到', tag: '通説', who: ['ishida'], focus: ['ishida'], shot: 'sasao', slow: true,
    body: '小西も宇喜多も崩れ、西軍で踏みとどまるのは笹尾山の三成だけになった。目の前の敵がいなくなった東軍の諸隊が一斉に向きを変え、三成の陣へ殺到する。' },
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
    body: '島津勢は約千五百。国もとの兄・義久が大軍を送らず、義弘のもとにはこれだけの兵しかいない。攻めに出て失えば、後がない。そこへ三成の使者が馬上から加勢を求め、甥の豊久が無礼だと追い返したという。' },
  mitsunari_visit: { title: '三成みずから島津陣へ', tag: '逸話', who: ['ishida', 'toyohisa'], focus: ['shimazu', 'toyohisa'],
    body: '今度は三成自身が島津の陣を訪ねたという。だが豊久は、その場では兵を出さなかった。西軍に背いたのではない。千五百の小勢で東軍の大軍に打って出れば、島津は戦場で消えかねない。陣を固め、機を待つほかなかった。' },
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
  otani_push: { title: '大谷吉継、小早川の先手を押し返す', tag: '通説', who: ['otani', 'kobayakawa'], focus: ['otani', 'kobayakawa'], slow: true, shot: 'clash', lineWait: [0, 7],
    body: '寝返りを読んでいたのか、吉継の陣は松尾山の側にも空堀を巡らせていたという。備えを頼みに撃ちすくめ、打って出ると、小早川の先手が下がり始めた。数にまさる相手を、たびたび押し返したと伝わる。' },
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
  konishi_flee_alone: { title: '小西隊、崩れる', tag: 'もしも', who: ['konishi'], focus: ['konishi'], shot: 'rout', realtimeTalk: true,
    body: '大谷隊はまだ持ち場にいるが、朝から戦い続けた小西隊が先に崩れる。行長は伊吹山中へ逃れていく。' },
  ukita_flee: { title: '宇喜多隊、総崩れ', tag: '通説', who: ['ukita', 'kobayakawa'], focus: ['ukita'], shot: 'rout', slow: true, realtimeTalk: true,
    body: '南天満山の麓で踏みとどまっていた宇喜多勢の戦列が崩れた。秀家の本隊が退き始め、まだ持ち場にいた備も後に続く。' },
  mitsunari_flee: { title: '石田隊が崩れ、三成が笹尾山を離れる', tag: '通説', who: ['ishida'], focus: ['ishida'], slow: true,
    body: '石田隊が崩れた。三成は笹尾山を離れ、伊吹山の方へ落ちていく。' },
  shimazu_shoot: { title: '味方であっても撃つ', tag: '逸話', who: ['shimazu'], shot: 'shimazu-camp', slow: true, realtimeTalk: true,
    body: '敗れた味方が、島津の陣へ逃げ込んでくる。だが千五百の小勢は、人波に割り込まれただけで隊列が崩れ、続く敵を防げない。だから敵も味方も入れない。島津勢は逃げる味方にも鉄砲を向けたという。ここでは小西隊の一部が退く場面として再現した。' },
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
  ii_wound: { title: '井伊直政、撃たれる', mark: '井伊直政の追撃', tag: '通説', who: ['ii'], focus: ['ii'], slow: true,
    body: '捨て奸の一発が、先頭を駆ける井伊直政を撃ち抜いた。直政は落馬し、この傷がもとで2年後に世を去る。' },
  honda_fall: { title: '本多忠勝、落馬', tag: '逸話', who: ['honda'], focus: ['honda'], slow: true,
    body: '本多忠勝の馬が撃たれ、忠勝は地面に投げ出される。生涯57度の戦で傷一つ負わなかった猛将の足が、ここで止まる。' },
  toyohisa_die: { title: '島津豊久、討死', tag: '通説', who: ['toyohisa'], focus: ['toyohisa'], slow: true,
    body: '豊久が、烏頭坂のあたりで討たれた。31歳。伯父を逃がすための、最後の盾だった。' },
  chojuin: { title: '長寿院盛淳、身代わりに', tag: '通説', slow: true,
    body: '家老の長寿院盛淳は、義弘の陣羽織をまとって「我こそ島津兵庫頭」と名乗り、追手を引きつけて討死した。' },
  shimazu_escape: { title: '島津義弘、逃げ切る', tag: '通説', who: ['shimazu'], focus: ['shimazu'], slow: true, freezeOnEvent: true,
    body: '追手を振り切った。義弘は伊勢から大坂を経て、海路で薩摩を目指す。関ヶ原に入った約1,500のうち、薩摩の土を踏めるのは80余人にすぎない。' },
  nangu_withdraw: { title: '南宮山の諸隊、戦わずに退く', tag: '史実', who: ['mori', 'kikkawa', 'chosokabe'], focus: ['mori', 'chosokabe'], cam: 'nangu',
    body: '南宮山の毛利秀元らは、一戦も交えずに退いていく。吉川の内通で守ったはずの毛利家は、戦後、120万石から約37万石へ減らされることになる。' },
  nangu_return: { title: '南宮山の諸隊、戦場を離れる', tag: 'もしも', focus: ['mori', 'kikkawa'],
    body: '東軍の勝利を受け、南宮山から参戦した諸隊も戦場を離れる。' },
  east_win: { title: '東軍の勝利', tag: '史実', who: ['ieyasu'], cam: 'overview', slow: true,
    body: '西軍の主力が崩れ、天下分け目の戦いは東軍の勝利に終わった。勝負は、わずか半日で決した。' },
  kobaya_west_pincer: { title: '小早川、松尾山を下る', tag: 'もしも', who: ['kobayakawa', 'ukita', 'fukushima'], focus: ['kobayakawa', 'fukushima'], slow: true, cam: 'matsuo',
    body: '秀秋は西軍として参戦する。松尾山の1万5千余りが、宇喜多勢と向き合う東軍の南の戦線へ向かう。' },
  kobaya_breakthrough: { title: '小早川、東軍の南の戦線を破る', tag: 'もしも', who: ['kobayakawa', 'fukushima', 'ukita'], focus: ['kobayakawa', 'fukushima', 'ukita'], slow: true,
    body: '松尾山から下った小早川隊が、宇喜多勢と交戦中の東軍を横から突く。最初の隊が退き、小早川隊はその空いた持ち場を越えて隣の隊へ向かう。' },
  east_line_crack: { title: '東軍の崩れ、隣の隊へ', tag: 'もしも', who: ['kobayakawa', 'ieyasu'], focus: ['kobayakawa', 'ieyasu'], slow: true,
    body: '南の戦線で複数の隊が持ち場を離れ、崩れが広がる。背後の毛利に兵を割いた家康は、空いた戦線を埋められない。' },
  east_line_crack_alone: { title: '東軍の崩れ、隣の隊へ', tag: 'もしも', who: ['kobayakawa', 'ieyasu'], focus: ['kobayakawa', 'ieyasu'], slow: true,
    body: '南の戦線で複数の隊が持ち場を離れ、崩れが広がる。小早川隊は空いた所を抜けて、家康の本陣へ向かう。' },
  kobaya_at_hq: { title: '家康の3万、小早川を受け止める', tag: 'もしも', who: ['ieyasu', 'kobayakawa'], focus: ['ieyasu', 'kobayakawa'], slow: true,
    body: '前線を抜いた小早川隊が、家康の本陣に正面から当たる。南宮山の毛利は動いていないので、直属の3万は背後を気にせず、そのまま小早川に向き合う。' },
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
function routText(S, e) {
  const u = S.byId[e.unit];
  if (e.why === 'withdraw') return null; // 固有カードで説明済み。
  const by = (e.by || []).slice(0, 4).join('・');
  const cause = e.why === 'loss' ? '兵の多くを失い' : e.why === 'collapse' ? '味方の総崩れに巻き込まれ' : '士気が持たずに';
  const dir = ['sakon', 'gamo'].includes(u.id) ? '笹尾山の麓の陣へ' : u.origSide === 'W' ? (u.retreat ? '後方の山へ' : '西へ') : '東へ';
  return { title: `${u.name}隊、崩れる`, tag: '戦況', focus: [u.id], who: [u.id], slow: true, pause: true,
    body: `${by ? by + 'の攻撃を受けて、' : ''}${u.name}隊が${cause}崩れた。残る約${Math.round(u.n).toLocaleString()}人が${dir}退いていく（死傷 約${Math.round(u.killed).toLocaleString()}人）。` };
}

// ── 判断ルール ──
function makeBrain(opts = DEFAULT_OPTS) {
  const O = { ...DEFAULT_OPTS, ...opts };
  const historical = OPTIONS.every(({ id }) => O[id] === DEFAULT_OPTS[id]);
  const rules = [];
  const at = (t, id, fn) => rules.push({ id, when: (S) => S.t >= t, fn });
  const when = (id, cond, fn) => rules.push({ id, when: cond, fn });
  const attack = (S, id, target) => setOrder(S, id, { type: 'attack', target });
  const U = (S, id) => S.byId[id];
  const parts = u => u.parts ?? [u];
  // 隊どうしの最も近い組の間（m）と、斬り合いに入った組が3つ以上あるか
  const squads = (u) => parts(u).flatMap((p) => p.cohorts).filter((c) => c.n);
  const gap = (u, v) => { let m = Infinity; const B = squads(v); for (const a of squads(u)) for (const b of B) m = Math.min(m, Math.hypot(a.x - b.x, a.z - b.z)); return m; };
  const touching = (u) => squads(u).filter((c) => c.phase === 'contact').length >= 3;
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
  // 開戦。井伊と忠吉は霧に紛れて先に動き、福島の脇を抜けたところで札を出し、8時ごろ実際にぶつかる。
  // 札と衝突の映像は時刻で決めず、隊の距離と接触に合わせる（まだ離れているのに衝突の映像が出ないように）
  if (O.open === 'history') {
    at(H(7, 50), 'ii_slip', (S) => { attack(S, 'ii', 'ukita'); attack(S, 'tadayoshi', 'ukita'); });
    when('open', (S) => S.fired.has('rule:ii_slip') && (gap(U(S, 'ii'), U(S, 'ukita')) < 150 || S.t >= H(8, 4)), (S) => S.emit('nukegake'));
    when('fukushima', (S) => S.fired.has('rule:open') && (touching(U(S, 'ii')) || S.t >= H(8, 6)), (S) => attack(S, 'fukushima', 'ukita'));
    when('fukushima_clash', (S) => S.fired.has('rule:fukushima') && (touching(U(S, 'fukushima')) || S.t >= H(8, 15)), (S) => S.emit('fukushima_clash'));
  } else {
    at(H(8, 0), 'open', (S) => { attack(S, 'fukushima', 'ukita'); S.emit('fukushima_first'); });
    at(H(8, 6), 'fukushima', (S) => { attack(S, 'ii', 'ukita'); attack(S, 'tadayoshi', 'ukita'); });
  }
  at(H(8, 12), 'ishida_attack', (S) => {
    attack(S, 'kuroda', 'sakon'); attack(S, 'takenaka', 'sakon'); attack(S, 'hosokawa', 'gamo');
    attack(S, 'kato', 'ishida'); attack(S, 'tanaka', 'ishida'); attack(S, 'kanamori', 'gamo');
  });
  when('ishida_clash', (S) => S.fired.has('rule:ishida_attack') && (touching(U(S, 'kuroda')) || S.t >= H(8, 30)), (S) => S.emit('ishida_attack'));
  at(H(8, 18), 'otani_front', (S) => {
    attack(S, 'todo', 'otani2'); attack(S, 'kyogoku', 'otani2'); attack(S, 'terazawa', 'ukita');
    attack(S, 'tsutsui', 'konishi'); attack(S, 'oda', 'konishi'); attack(S, 'furuta', 'konishi'); attack(S, 'ikoma', 'konishi');
    S.emit('otani_front');
  });
  at(H(8, 35), 'ishida_fence', (S) => S.emit('ishida_fence'));
  when('sakon_voice', (S) => S.t >= H(9, 15) && !isBroken(U(S, 'sakon')) && U(S, 'sakon').fighting, (S) => S.emit('sakon_voice'));
  at(H(10, 25), 'ishida_hold', (S) => { if (!isBroken(U(S, 'ishida'))) S.emit(O.kobaya === 'early' ? 'ishida_hold_early' : 'ishida_hold'); });
  when('ieyasu_reserve', (S) => S.t >= H(12, 50) && !U(S,'ieyasu').parts && O.kobaya !== 'west' && !isBroken(U(S, 'ieyasu')), (S) => S.emit('ieyasu_reserve'));
  const southOpen = S => S.fired.has('ukita_flee') && isBroken(U(S, 'konishi')) && !isBroken(U(S, 'ishida'));
  when('ishida_flank', southOpen, S => {
    // 両隣の戦線がなくなれば、正面を固めた陣の防御補正を解く。
    U(S, 'ishida').fort = 1;
  });
  when('ishida_isolated', S => {
    const start = S.flags.sasaoAdvance;
    if (!southOpen(S) || !start || S.t < (U(S, 'ukita').dismayAt ?? 0) - 36) return false;
    const u = U(S, start.id);
    return !isBroken(u) && u.order.target === 'ishida' && Math.hypot(u.x - start.x, u.z - start.z) >= 15; // 向きを変えて動き出したら、すぐに伝える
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
    at(H(12, 0), 'kwest', (S) => { U(S, 'kobayakawa').q = 0.9; U(S, 'kobayakawa').speed = 1.1; attack(S, 'kobayakawa', 'todo'); S.emit('kobaya_west', { pincer: true }); });
  }
  // 本隊の手前で迎え撃つ。交戦と実際の後退を確かめてから解説する。
  const otaniClash = (S) => S.flags.betrayT && !isBroken(U(S, 'otani')) && !isBroken(U(S, 'kobayakawa'));
  // 気づいて2分ほどで向き直り、来る道へ前進して待つ。待つ間も小早川の側を向く
  when('otani_turn', (S) => otaniClash(S) && S.t >= S.flags.betrayT + 100 && U(S, 'otani').order.type === 'hold', (S) => {
    const o = U(S, 'otani'), k = U(S, 'kobayakawa'), dx = k.x - o.x, dz = k.z - o.z, d = Math.hypot(dx, dz);
    if (d < 420) return;
    o.homeFace = Math.atan2(dx, -dz) * 180 / Math.PI; S.flags.otaniSpeed = o.speed; o.speed = .32;
    setOrder(S, 'otani', { type: 'move', x: o.x + dx / d * 125, z: o.z + dz / d * 125 });
  });
  when('otani_meet', (S) => otaniClash(S) && near(S, 'otani', 'kobayakawa', 330),
    (S) => { U(S, 'otani').speed = S.flags.otaniSpeed ?? U(S, 'otani').speed; setOrder(S, 'otani', { type: 'attack', target: 'kobayakawa', targets: ['kobayakawa'] }); });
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
    if (!d || s.n < 110) return;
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
  // 伊勢街道を抜けるあいだに、本隊は討たれ、道を外れ、散り散りになる。戦場を離れるときに残るのは八十人ほど。
  const HOME = 80;
  rules.push({ id: 'shimazu_thin', repeat: true, when: (S) => { const s = U(S, 'shimazu'); return S.fired.has('sutegamari') && s.order.type === 'path' && s.status !== 'gone' && s.n > HOME; }, fn: (S) => {
    const s = U(S, 'shimazu'), P = s.order.pts, i = Math.min(s.order.i, P.length - 1); let left = Math.hypot(P[i][0] - s.x, P[i][1] - s.z); for (let k = i + 1; k < P.length; k++) left += Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]);
    S.flags.thin ??= { n: s.n, left }; const f = Math.min(1, Math.max(0, 1 - left / Math.max(1, S.flags.thin.left))), goal = Math.round(HOME + 3 + (Math.max(S.flags.thin.n, HOME + 3) - HOME - 3) * (1 - f) ** 1.35);
    let cut = Math.min(s.n - goal, 6); while (cut-- > 0) { let g = null; for (const c of s.cohorts) if (c.n && (!g || c.n > g.n)) g = c; if (!g) break; g.n--; g.lost++; s.n--; s.killed++; Cohorts.onLoss?.(g, 1); }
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
    S.emit('shimazu_escape', { n: Math.round(s.n) });
  });
  when('shimazu_legacy', S => {
    if (!S.fired.has('shimazu_escape')) return false;
    const elapsed = S.t - S.flags.escapeAt;
    return elapsed >= 60 && (!S.flags.rearStand || S.fired.has('toyohisa_die') || elapsed >= 600);
  }, S => { S.flags.legacyAt = S.t; S.emit('shimazu_legacy'); });
  // 小早川が西軍で参戦する仮想分岐。横からの圧力・隣の隊への攻め方・家康へ向かう条件は、毛利が動くかどうかに関わらず同じ。
  // 挟撃（家康が兵を背後へ回す・本陣が押し戻される・撤収する）は、毛利が本陣の背後に接敵した時（mori_rear）だけ起きる。
  // 本陣の向きは交戦中に変わるため、背後からの接敵は mori_rear で認定し、その後は同じ相手との実際の交戦を追う。
  if (O.kobaya === 'west') {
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
    when('east_line_crack', S=>!S.result && lineLosses(S)>=2 && (O.kikkawa !== 'open' || S.fired.has('rear_reserve')), S=>{
      S.flags.eastLineCrack = S.t;
      S.emit('east_line_crack', { displaced: lostSouth(S), alone: O.kikkawa !== 'open' });
      setOrder(S,'kobayakawa',{type:'attack',target:'ieyasu',targets:['ieyasu']});
    });
    if (O.kikkawa !== 'open') when('kobaya_at_hq', S=>!S.result && S.flags.eastLineCrack && !isBroken(U(S,'ieyasu')) &&
      live(U(S,'kobayakawa')) && contact(U(S,'ieyasu'),U(S,'kobayakawa')), S=>S.emit('kobaya_at_hq'));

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
    return S.fired.has('rule:flank') && start && (u.status === 'gone' || Math.hypot(u.x - start.x, u.z - start.z) >= 1500); // 備が順に崩れる分だけ早く始め、石田勢の崩れる刻をそろえる
  }, S => {
    for (const part of U(S, 'ukita').parts) if (!isBroken(part)) part.morale -= 0.15;
  });
  for (const [uid, ev] of Object.entries(ROUT_EVENTS)) when('re_' + uid, (S) => S.fired.has('rout:' + uid) || (S.byId[uid].status === 'gone'), (S) => {
    // 残兵は退いても、吉継と五助の別れはこの地点に残す。
    const { x, z } = S.byId[uid];
    if (uid === 'konishi') S.flags.konishiRoutStart = { x, z };
    // 大谷隊が崩れていない条件（もしも）では、小西隊の崩れを「側面が開いた」とは言わない。
    S.emit(ev, ev === 'yoshitsugu' ? { place: { x, z } } : uid === 'konishi' && !S.fired.has('rout:otani') && S.byId.otani.status !== 'gone' ? { alone: true } : undefined);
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
const ROUT_EVENTS = { otani: 'yoshitsugu', hiratsuka: 'hiratsuka_die', konishi: 'konishi_flee', ukita: 'ukita_flee', ishida: 'mitsunari_flee' };

// 退却後の標的選び（寝返り部隊は近い西軍を、東軍は島津・南宮山を避ける）
function retarget(S, u) {
  // 宇喜多の備と戦っていた隊は、南の両隊が退いたところで笹尾山へ転進する。
  const former = S.byId[u.order.target], { ukita, konishi, ishida } = S.byId;
  if (u.side === 'E' && former?.followAt && isBroken(former) && former.status !== 'gone' && S.t < former.followAt + 30) return former;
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


// 部隊を率いない話者。キーは img/faces/ の肖像ファイル名にも使う。
const SUPPORTING_SPEAKERS = {
  mori_envoy: { name: '毛利の使者', side: 'W' },
  ishida_envoy: { name: '石田の使者', side: 'W' },
  yuasa_gosuke: { name: '湯浅五助', side: 'W' },
  ukita_retainer: { name: '宇喜多の家臣', side: 'W' },
  shimazu_rearguard_first: { name: '島津の捨て奸', side: 'W' },
  shimazu_rearguard_next: { name: '島津の捨て奸', side: 'W' },
  chojuin_moriatsu: { name: '長寿院盛淳', side: 'W' },
};

// [話者の id, 台詞, 出先で話す場合はその陣の id]。（ ）で始まる台詞は心の声。
const LINES = {
  hidetada: [['ieyasu', '（秀忠はまだか……。あの3万8千が来れば、こんな戦は……）']],
  fog: [['ishida', '霧が晴れる……。全軍、構えよ！']],
  nukegake: [
    ['ii', '物見でござる！　前を通していただく！'],
    ['fukushima', 'おのれ井伊め、抜け駆けか！　先陣はこの福島ぞ！'],
  ],
  fukushima_first: [['fukushima', '先陣はこの福島正則！　宇喜多を蹴散らせ！']],
  fukushima_clash: [
    ['fukushima', '者ども、押せ！　宇喜多など押し潰せぇ！'],
    ['ukita', '退くな！　この秀家の前で、一歩も退くな！'],
  ],
  ishida_attack: [
    ['kuroda', '狙うは治部（三成）の首ひとつ！　笹尾山へ攻め上れ！'],
    ['sakon', '来るがいい。この左近がいる限り、一兵も通さぬ'],
  ],
  otani_front: [
    ['todo', '大谷の陣を破れ！　押して押して押しまくれ！'],
    ['yoshiharu', '父上の陣には指一本触れさせぬ！'],
  ],
  gamo_merge: [['gamo', 'これ以上は持たぬ……殿の本陣へ退け！']],
  ishida_fence: [['ishida', '柵を守れ！　鉄砲、放て！　ここを持ちこたえれば我らの勝ちだ！']],
  sakon_voice: [
    ['sakon', 'かかれ、かかれぇぇっ！'],
    ['kuroda', '（な、なんという声だ……兵の足がすくんでおる……！）'],
  ],
  sakon: [
    ['kuroda', '鉄砲衆、左近を狙え！　あの男さえ倒せば崩れる！'],
    ['sakon', 'ぐっ……！　まだだ……まだ……'],
  ],
  taiho: [['ishida', '大筒、放てぇっ！']],
  ishida_hold: [['ishida', '持ちこたえたぞ！　あとは松尾山と南宮山が動けば、東軍は袋の鼠だ！']],
  ishida_hold_early: [['ishida', '（小早川め……。だが、まだ毛利と島津がいる！）']],
  ieyasu_reserve: [
    ['ieyasu', '徳川の兵は動かさぬ。手柄は、豊臣の諸将に立てさせよ'],
    ['fukushima', '内府（家康）殿への忠義、この槍で見せてくれる！'],
  ],
  noroshi: [
    ['ishida', '狼煙を上げよ！　今こそ挟み撃ちの時！'],
    ['kobayakawa', '（……ど、どうする……どちらに付けば……）'],
    ['mori', '（下りたいが……前の吉川が動かぬ……！）'],
  ],
  noroshi_early: [
    ['ishida', '狼煙を上げよ！　毛利殿、今こそ山を下りてくだされ！'],
    ['mori', '（下りたいが……前の吉川が動かぬ……！）'],
  ],
  noroshi_open: [
    ['ishida', '狼煙を上げよ！　今こそ挟み撃ちの時！'],
    ['kobayakawa', '（……ど、どうする……どちらに付けば……）'],
    ['mori', '合図だ！　山を下りる支度をせよ！'],
  ],
  noroshi_early_open: [
    ['ishida', '狼煙を上げよ！　毛利殿、頼む！'],
    ['mori', '合図だ！　山を下りる支度をせよ！'],
  ],
  bento: [
    ['mori_envoy', '宰相（秀元）様、なぜ山を下りられぬのですか！'],
    ['mori', 'い、いま兵に弁当を食わせておる！'],
    ['kikkawa', '（毛利の家を守るには、こうするしかないのだ……）'],
  ],
  mori_descend: [['mori', '吉川が道を開けた！　全軍、山を下りよ！　家康の背後を突け！']],
  shimazu_envoy: [
    ['ishida_envoy', '笹尾山の味方が押されております。島津勢からも援軍を！'],
    ['toyohisa', '無礼な！　馬上から口上を述べるとは何事か。早々に立ち去れ！'],
    ['shimazu', '……国もとの兵は、ついに来なんだ。この千五百、無駄には死なせられぬ'],
  ],
  mitsunari_visit: [
    ['ishida', '義弘殿、黒田勢が笹尾山に迫っております。島津の兵を、少しでもお貸しくだされ。', 'shimazu'],
    ['toyohisa', 'お頼みは承知しました。ですが、我らは小勢。島津の兵は、こちらで機を見て動かします。'],
  ],
  shimazu_join: [['shimazu', 'よかろう。鬼島津の戦、見せてくれる！']],
  ieyasu_move: [['ieyasu', '本陣を前へ出せ！　皆の者、押せ、押せ！']],
  tsume: [
    ['ieyasu', 'せがれめに謀られたか……！'],
    ['kobayakawa', '（ど、どうする……どちらに付く……）'],
  ],
  toi_deppo: [
    ['ieyasu', '松尾山へ撃ちかけよ！　金吾（秀秋）に決めさせろ！'],
    ['kobayakawa', 'ひっ……！　な、内府殿がお怒りだ……！'],
  ],
  kobaya_betray: [
    ['kobayakawa', '狙うは大谷の陣！　全軍、かかれぇっ！'],
    ['otani', 'やはり来たか、金吾……！'],
  ],
  kobaya_early: [
    ['kobayakawa', '今だ！　大谷の陣へ、かかれ！'],
    ['otani', '早い……！　まだ戦が始まったばかりだというのに……！'],
  ],
  kobaya_neutral: [['kobayakawa', '（……動かぬ。どちらにも付かぬ……）']],
  kobaya_west: [['kobayakawa', '我らは豊臣の家の者！　藤堂を討て！']],
  otani_push: [
    ['otani', '金吾の寝返り、とうに読んでおったわ！　押し返せ！'],
    ['kobayakawa', 'な、なぜだ……！　数はこちらが何倍も多いのに……！'],
  ],
  four_betray: [
    ['wakisaka', '大谷を討て！'],
    ['otani', '脇坂までもか……！'],
  ],
  four_west_field: [['wakisaka', '藤堂勢が大谷殿と戦っている。朽木殿、わしらも加勢に行こう。'],
    ['ogawa', 'では、こちらは京極勢を引き受けよう。赤座殿、ご一緒願う。']],
  four_loyal: [['wakisaka', '我らは寝返らぬ！　大谷殿とともに、小早川を迎え撃て！']],
  yoshitsugu: [
    ['yuasa_gosuke', '殿、平塚殿からの歌にございます。「名のために　捨つる命は　惜しからじ　つひにとまらぬ　浮世と思へば」'],
    ['otani', '契りあらば　六つの巷に　待てしばし　おくれ先だつ　ことはありとも'],
    ['yuasa_gosuke', '殿の御首、決して敵には渡しませぬ……！'],
  ],
  konishi_flee: [['konishi', '……ここまでか。伊吹の山へ逃れよ！']],
  ukita_flee: [
    ['ukita', '金吾めを斬る！　離せ、離せぇっ！'],
    ['ukita_retainer', '殿、なりませぬ！　生きてこそでございます！'],
  ],
  mitsunari_flee: [['ishida', 'まだ終わらぬ……！　生きて、必ず再起してみせる！']],
  ishida_isolated: [['ishida', '（小西も宇喜多も崩れたか……。だが、まだ終わらぬ……！）']],
  sakon_last: [['sakon', '殿……さらば！']],
  shimazu_shoot: [['shimazu', '陣に入れるな！　味方であろうと撃て！'], ['shimazu', '……列を乱せば、誰ひとり薩摩へ帰れぬ']],
  shimazu_alone: [
    ['shimazu', '家康の本陣へ斬り込む。ここが我が死に場所よ'],
    ['toyohisa', '伯父上、兵がまだ旗の下におります。この者たちを誰が薩摩へ連れ帰るのです！'],
  ],
  breakout: [['shimazu', '……皆で薩摩へ帰るぞ。旗を上げよ！　退く道は、前だ！']],
  breakout_ieyasu: [
    ['shimazu', '目の前に家康の本陣……構うな、駆け抜けよ！'],
    ['ieyasu', '（……手負いの獣には手を出すな）'],
  ],
  pursuit: [
    ['ii', '義弘の首、この井伊直政が取る！'],
    ['honda', '逃がすな！　追え、追えぇ！'],
  ],
  sute_first: [['shimazu_rearguard_first', 'ここは我らが引き受け申す！　殿、お先に！']],
  sute_again: [['shimazu_rearguard_next', '次は我らが残る！　薩摩で会いましょうぞ！']],
  ii_wound: [['ii', 'ぐあっ……！']],
  honda_fall: [['honda', 'ぬうっ、馬が……！']],
  toyohisa_stand: [['toyohisa', '伯父上は行かれよ！　ここは豊久が引き受けた！']],
  toyohisa_die: [['toyohisa', '薩摩の意地……見せて……やった……ぞ……']],
  chojuin: [['chojuin_moriatsu', '我こそは島津兵庫頭（義弘）なり！　首を取って手柄にせよ！']],
  shimazu_escape: [['shimazu', '帰るぞ……薩摩へ']],
  nangu_withdraw: [['mori', '……退け。一戦も交えずに、か……']],
  east_win: [['ieyasu', '勝ったか……']],
  west_win: [['ishida', '勝った……！　豊臣の天下は守られたぞ！']],
  kubi: [['ieyasu', '勝って兜の緒を締めよ']],
};

// 解説カードに添える地図（SVG）。座標は経緯度で書き、正距円筒で投影する。

function proj(b, w, h) {
  const k = Math.cos(((b.s + b.n) / 2) * Math.PI / 180);
  const sx = w / ((b.e - b.w) * k), sy = h / (b.n - b.s), s = Math.min(sx, sy);
  const ox = (w - (b.e - b.w) * k * s) / 2, oy = (h - (b.n - b.s) * s) / 2;
  return ([lon, lat]) => [ox + (lon - b.w) * k * s, oy + (b.n - lat) * s];
}
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const path = (P, pts) => pts.map((p, i) => (i ? 'L' : 'M') + P(p).map((v) => v.toFixed(1)).join(' ')).join('');

function frame(w, h, body, note, description) {
  return `<svg class="cardmap" ${description ? `role="img" aria-label="${esc(description)}"` : ''} viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
  <defs><marker id="ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs>
  ${body}
  <g transform="translate(${description ? 17 : w - 34},26)"><path d="M0 -14L5 2L0 -2L-5 2z" fill="#3a3024"/><text y="14" text-anchor="middle" font-size="10" fill="#3a3024">北</text></g>
  ${note ? `<text x="8" y="${h - 7}" font-size="10" fill="#423a2d" paint-order="stroke" stroke="#f6f1e6" stroke-width="3" stroke-linejoin="round">${esc(note)}</text>` : ''}
</svg>`;
}
function dot(P, ll, label, o = {}) {
  const [x, y] = P(ll);
  const r = o.r || 4, dx = o.dx ?? 7, dy = o.dy ?? 4, anchor = o.anchor || 'start';
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${o.fill || '#2a2218'}" stroke="#fff" stroke-width="1.2"/>
  <text x="${x + dx}" y="${y + dy}" font-size="${o.size || 12}" text-anchor="${anchor}" fill="${o.color || '#1d1a16'}" font-weight="${o.bold ? 700 : 400}" paint-order="stroke" stroke="rgba(246,241,230,.85)" stroke-width="3">${esc(label)}</text>`;
}
function mtn(P, ll, label, o = {}) {
  const [x, y] = P(ll);
  return `<path d="M${x - 7} ${y + 5}L${x} ${y - 7}L${x + 7} ${y + 5}z" fill="#6b5a3a" stroke="#fff" stroke-width="1"/>
  <text x="${x + (o.dx ?? 9)}" y="${y + (o.dy ?? 4)}" font-size="${o.size || 11}" text-anchor="${o.anchor || 'start'}" fill="#2a2218" paint-order="stroke" stroke="rgba(246,241,230,.9)" stroke-width="3">${esc(label)}</text>`;
}
function route(P, pts, color, o = {}) {
  return `<path d="${path(P, pts)}" fill="none" stroke="${color}" stroke-width="${o.w || 3}" ${o.dash ? `stroke-dasharray="${o.dash}"` : ''} stroke-linecap="round" stroke-linejoin="round" ${o.arrow ? 'marker-end="url(#ar)"' : ''} opacity="${o.op || 1}"/>`;
}
function label(P, ll, text, o = {}) {
  const [x, y] = P(ll);
  return `<text x="${x}" y="${y}" font-size="${o.size || 11}" text-anchor="${o.anchor || 'middle'}" fill="${o.color || '#3a3024'}" font-style="${o.italic ? 'italic' : 'normal'}" font-weight="${o.bold ? 700 : 400}" paint-order="stroke" stroke="rgba(246,241,230,.85)" stroke-width="3">${esc(text)}</text>`;
}

const SEKI = [136.466, 35.364];
const mapBounds = {
  intro: { w: 136.42, e: 136.66, s: 35.315, n: 35.41 },
};
const mapTitles = {
  intro: '大垣から関ヶ原へ',
  fuwa: '関ヶ原で交わる三つの街道',
  hidetada: '海沿いを進む家康、信濃を回る秀忠',
  otsu: '大津城から関ヶ原へ続く湖東の街道',
};
// 地形画像の四隅に地図枠を合わせ、経路や城の位置も同じ投影で重ねる。
function reliefView(key) {
  const b = window.CARD_RELIEF[key], w = 460;
  const h = w * (b.n - b.s) / ((b.e - b.w) * Math.cos((b.n + b.s) * Math.PI / 360));
  return { w, h, P: proj(b, w, h) };
}
function casedRoute(P, pts, color, opts = {}) {
  return route(P, pts, '#fff8df', { w: (opts.w || 3) + 2, op: .85 })
    + route(P, pts, color, opts);
}
function relief(P, area) {
  const { w, e, s, n, url } = window.CARD_RELIEF[area];
  const [left, top] = P([w, n]), [right, bottom] = P([e, s]);
  return `<image href="${url}" x="${left}" y="${top}" width="${right-left}" height="${bottom-top}" preserveAspectRatio="none"/>`;
}
function cardMaps(key) {
  if (CINE[key]) return CINE[key]();
  const region = '';
  const notes = {
    hidetada: '実線は東海道と上田までの進路、破線は上田合戦後に秀忠が木曽路へ向かった道筋。経路は概略。',
    otsu: '茶線は京と美濃を結ぶ街道の概略。青い二重丸は立花宗茂ら西軍が包囲した城。',
  };
  const note = notes[key] ? `<small class="route-note">${notes[key]}</small>` : '';
  const lakes = notes[key] ? '。湖岸は<a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-W09-v2_2.html" target="_blank" rel="noopener">国土数値情報（2005年）</a>を加工' : '';
  const source = `<small class="relief-credit">緑は山地、淡い黄は平地。地形は<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">国土地理院の標高タイル</a>を加工${lakes}</small>`;
  return `${region}<figure class="detail"><figcaption>${mapTitles[key]}</figcaption>${MAPS[key]()}${note}${source}</figure>`;
}

const MAPS = {
  // 関ヶ原という土地（実際の地形の上に）
  fuwa() {
    const M = window.DEM_META, G = window.GEO, w = 420, h = 268;
    const b = { w: M.west, e: M.east, s: M.south, n: M.north };
    const P = proj(b, w, h);
    let body = relief(P, 'local');
    const col = { '中山道': '#b0331f', '北国脇往還': '#2f55b4', '伊勢街道': '#2f6a3a' };
    for (const r of G.roads) body += route(P, r.pts, col[r.name] || '#333', { w: 4, op: 0.9 });
    body += label(P, [136.4315, 35.3545], '← 京・大坂へ', { color: '#b0331f', bold: true, anchor: 'start' });
    body += label(P, [136.5435, 35.3765], '大垣・江戸へ →', { color: '#b0331f', bold: true, anchor: 'end' });
    body += label(P, [136.431, 35.3850], '← 北国方面', { color: '#2f55b4', bold: true, anchor: 'start' });
    body += label(P, [136.490, 35.3330], '伊勢へ ↓', { color: '#2f6a3a', bold: true, anchor: 'start' });
    body += label(P, [136.508, 35.3685], '中山道', { color: '#b0331f', size: 10 });
    body += label(P, [136.451, 35.3778], '北国脇往還', { color: '#2f55b4', size: 10, anchor: 'end' });
    body += label(P, [136.484, 35.3445], '伊勢街道', { color: '#2f6a3a', size: 10, anchor: 'start' });
    body += dot(P, [136.4565, 35.3612], '不破関跡', { fill: '#7a3a8a', dy: 14, dx: -2, anchor: 'end', bold: true });
    body += dot(P, SEKI, '関ヶ原', { fill: '#962f25', bold: true, size: 13, r: 5 });
    body += mtn(P, [136.4587, 35.3718], '笹尾山（三成）', { anchor: 'end', dx: -9, dy: -6 });
    body += mtn(P, [136.4541, 35.3464], '松尾山（小早川）', { dy: 14 });
    body += mtn(P, [136.5066, 35.3498], '南宮山（毛利）');
    body += mtn(P, [136.4884, 35.3654], '桃配山（家康）', { dy: 14 });
    return frame(w, h, body, '色線は三つの街道の概略');
  },
  // 宇都宮から小諸へ向かった秀忠と、江戸から東海道を進んだ家康。
  hidetada() {
    const { P, w, h } = reliefView('hidetada');
    const edo = [139.75,35.68], utsunomiya = [139.88,36.56], ueda = [138.25,36.40];
    const komoro = [138.42,36.33], akasaka = [136.57,35.39];
    const coastRoad = [edo,[139.73,35.54],[139.62,35.47],[139.53,35.40],[139.48,35.34],
      [139.30,35.33],[139.16,35.25],[139.02,35.20],[138.92,35.12],[138.86,35.13],
      [138.68,35.16],[138.63,35.12],[138.49,35.04],[138.38,34.98],[138.27,34.87],
      [138.18,34.87],[138.13,34.83],[138.02,34.78],[137.85,34.71],[137.73,34.71],
      [137.57,34.69],[137.49,34.70],[137.39,34.77],[137.32,34.84],[137.17,34.96],
      [137.08,35.00],[136.91,35.12],[136.84,35.21],[136.78,35.30],[136.76,35.41],
      [136.68,35.40],akasaka,[136.53,35.37],SEKI];
    const inland = [utsunomiya,[139.74,36.48],[139.53,36.31],[139.46,36.32],
      [139.33,36.29],[139.16,36.31],[139.01,36.32],[138.90,36.33],[138.80,36.32],
      [138.70,36.34],[138.64,36.36],[138.58,36.34],komoro,[138.33,36.36],ueda];
    const kiso = [komoro,[138.48,36.27],[138.46,36.18],[138.36,36.17],[138.27,36.15],
      [138.20,36.15],[138.14,36.10],[138.09,36.07],[138.02,36.12],[137.95,36.11],
      [137.90,36.08],[137.82,36.00],[137.78,35.97],[137.76,35.94],[137.70,35.88],
      [137.69,35.84],[137.63,35.79],[137.58,35.69],[137.61,35.60],[137.59,35.57],
      [137.57,35.53],[137.53,35.53],[137.50,35.49]];
    const gold = '#885118', red = '#9a3529';
    let body = relief(P, 'hidetada');
    body += casedRoute(P, coastRoad, gold, { w: 2.8 });
    body += casedRoute(P, inland, red, { w: 2.8 });
    body += casedRoute(P, kiso, red, { w: 2.4, dash: '4 4' });
    body += label(P, [138.1,35.52], '赤石山脈', { color: '#40583f', size: 11 });
    body += label(P, [136.05,35.44], '琵琶湖', { color: '#315b69', size: 10 });
    body += label(P, [138.76,34.76], '駿河湾', { color: '#315b69', size: 11 });
    body += label(P, [137.65,34.51], '家康 約3万・東海道', { color: gold, bold: true, size: 13 });
    body += label(P, [138.65,36.62], '秀忠 約3万8千', { color: red, bold: true, size: 13 });
    body += label(P, [137.43,35.87], '木曽路', { color: red, size: 11 });
    body += dot(P, edo, '江戸', { bold: true, dy: 15, dx: 1 });
    body += dot(P, utsunomiya, '宇都宮', { anchor: 'end', dx: -8, dy: -5, size: 11 });
    body += dot(P, komoro, '小諸', { dx: 8, dy: 15, size: 10, r: 2.8 });
    body += dot(P, ueda, '上田城', { fill: red, dx: -7, dy: 2, anchor: 'end', bold: true, size: 13 });
    body += dot(P, akasaka, '赤坂', { dx: 8, dy: 14, size: 10, r: 2.8 });
    body += dot(P, SEKI, '関ヶ原', { fill: '#842d24', bold: true, anchor: 'middle', dx: 0, dy: -10, size: 15 });
    return frame(w, h, body, '',
      '家康は江戸から東海道を西へ進み関ヶ原に到着。秀忠は宇都宮から小諸・上田へ向かい、木曽路を西へ進んだが決戦に間に合わなかった。');
  },
  // 大津城の籠城と、湖東の平地を北東へたどる京・美濃間の街道。
  otsu() {
    const { P, w, h } = reliefView('otsu');
    const otsu = [135.864,35.012], kyoto = [135.773,35.01], kusatsu = [135.96,35.017];
    const road = [kyoto,[135.79,35.005],[135.81,34.991],[135.823,34.99],
      [135.848,34.992],[135.858,35.003],otsu,[135.88,35.001],[135.897,34.978],
      [135.906,34.974],[135.925,34.987],kusatsu,[135.995,35.049],[136.023,35.069],
      [136.073,35.12],[136.116,35.146],[136.161,35.175],[136.199,35.21],
      [136.237,35.24],[136.27,35.28],[136.29,35.305],[136.318,35.319],
      [136.35,35.325],[136.369,35.343],[136.40,35.345],[136.436,35.355],SEKI];
    let body = relief(P, 'otsu');
    body += casedRoute(P, road, '#795837', { w: 2.3 });
    body += label(P, [136.10,35.37], '琵琶湖', { color: '#305564', bold: true, size: 15 });
    body += label(P, [135.88,35.25], '比良山地', { color: '#41593e', size: 11 });
    body += label(P, [136.43,35.10], '鈴鹿山脈', { color: '#41593e', size: 12 });
    body += label(P, [136.14,35.09], '中山道', { color: '#654426', size: 10 });
    body += dot(P, kyoto, '京', { dx: -6, anchor: 'end', dy: 5, size: 11, r: 3 });
    body += dot(P, kusatsu, '草津', { dx: 6, dy: 12, size: 10, r: 2.8 });
    body += dot(P, [136.271,35.279], '佐和山城', { dx: 8, dy: 9, size: 11, r: 3 });
    body += dot(P, SEKI, '関ヶ原', { fill: '#842d24', bold: true, dx: 8, size: 15, r: 4.5 });
    // 包囲の場所を示す。街道を西軍の実際の進軍線と混同させない。
    const [cx, cy] = P(otsu);
    body += `<circle cx="${cx}" cy="${cy}" r="7.5" fill="none" stroke="#fff8df" stroke-width="4"/>
      <circle cx="${cx}" cy="${cy}" r="7.5" fill="none" stroke="#364f83" stroke-width="2.4"/>`;
    body += dot(P, otsu, '大津城', { fill: '#364f83', color: '#253f76', bold: true, dx: -7, dy: 22, anchor: 'end', size: 15, r: 3 });
    body += label(P, [135.84,34.91], '9月15日 開城', { color: '#253f76', size: 11 });
    return frame(w, h, body, '',
      '大津城は琵琶湖の南端にあり、関ヶ原は湖の北東。京極高次が大津城に籠城し、立花宗茂ら西軍は関ヶ原に間に合わなかった。');
  },
};

// ───────────────── 導入の動く地図（大河ドラマのオープニングのように） ─────────────────
// 三枚の地形画像（広域・近江と美濃・関ヶ原周辺）を同じ投影で重ね、viewBox を動かして寄っていく。
// 町や軍勢の札は「画面上の大きさ」で描き、寄っても大きくならないよう毎フレーム縮める。
// 時間は data 属性で書く：data-t="出る 消える"、data-draw="描き始め 描き終わり"、data-move="道の id 出発 到着"、data-count="始め 終わり 0 最終値"
const CINE_ASPECT = 16 / 9;
function cineBase() {
  const b = window.CARD_RELIEF.hidetada, W = 2000;
  const H = W * (b.n - b.s) / ((b.e - b.w) * Math.cos((b.n + b.s) * Math.PI / 360));
  return { P: proj(b, W, H), W, H };
}
// 経度の幅 wd を、基準投影の幅に直す
const cineVB = (P, t, lon, lat, wd) => {
  const [x, y] = P([lon, lat]);
  return [t, +x.toFixed(1), +y.toFixed(1), +(P([lon + wd / 2, lat])[0] - P([lon - wd / 2, lat])[0]).toFixed(1)];
};
const cineImg = (P, key) => {
  const { w, e, s, n, url } = window.CARD_RELIEF[key];
  const [l, t] = P([w, n]), [r, b] = P([e, s]);
  return `<image href="${url}" x="${l}" y="${t}" width="${r - l}" height="${b - t}" preserveAspectRatio="none"/>`;
};
const cinePath = (P, pts) => pts.map((q, i) => (i ? 'L' : 'M') + P(q).map((v) => v.toFixed(1)).join(' ')).join('');
// 画面上の大きさで描く札。(0,0) が地点
function cinePin(P, ll, body, t = '0') {
  const [x, y] = P(ll);
  return `<g class="pin" data-at="${x.toFixed(1)} ${y.toFixed(1)}" data-t="${t}">${body}</g>`;
}
// 紙の地図の色で書いた印と字を、暗い地図の上で読める明るさへ置き換える
const CINE_INK = { c4511c: 'ee8450', '2f55b4': '7fa6f2', '7a2219': 'f4ab93', '253f76': 'b4cbf7', '24478a': 'b4cbf7', '203f7c': 'b4cbf7', '364f83': 'b4cbf7', 994019: 'f3b28c', '8a3a17': 'f3b28c', '7d1d15': 'ffdca6', '2f4a36': 'c2d0b2', '6b5532': 'dccba4', b0331f: 'f2907a', '2f6a3a': '93cc98', '5d2a6c': 'dcb8ea', '7a3a8a': 'c890dc', '3a2a1a': 'efe6d2', '2a2218': 'efe6d2', '1d1a16': 'efe6d2', '5a3c1e': 'e8d3a9', '6b4c08': 'f2d272', a8661c: 'ecae62', '9a3529': 'ee8f79', 795837: 'dcbd8e', a3261c: 'ff8a5c', '6b5a3a': 'cdb98c', '5a5246': 'cfc6b4' };
const cineTxt = (x, y, text, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size || 14}" text-anchor="${o.anchor || 'middle'}" fill="${o.color || '#1d1a16'}" font-weight="600" paint-order="stroke" stroke="rgba(10,10,9,.82)" stroke-width="4" stroke-linejoin="round">${esc(text)}</text>`;
const cineDot = (color, r = 5) => `<circle r="${r}" fill="${color}" stroke="#fff" stroke-width="1.6"/>`;
// 軍勢の行進：太い帯（軍の色）を描き進め、先頭に札をつける
function cineArmy(P, id, pts, color, t0, t1, tag, w = 7, tagWidth = 60) {
  const d = cinePath(P, pts);
  return `<path id="${id}" d="${d}" fill="none" stroke="rgba(8,9,9,.6)" data-sw="${w + 4}" stroke-linecap="round" stroke-linejoin="round" data-draw="${t0} ${t1}"/>
    <path d="${d}" fill="none" stroke="${color}" data-sw="${w * .55}" stroke-linecap="round" stroke-linejoin="round" data-draw="${t0} ${t1}"/>
    <g class="pin army" data-move="${id} ${t0} ${t1}" data-t="${t0} ${t1 + 1.4}"><circle r="13" fill="${color}" opacity=".25"/><circle r="5.5" fill="${color}" stroke="#fff" stroke-width="1.5"/>
      <g transform="translate(0,-17)"><rect x="${-tagWidth / 2}" y="-17" width="${tagWidth}" height="24" fill="rgba(12,12,11,.8)"/><rect x="${-tagWidth / 2}" y="5" width="${tagWidth}" height="2" fill="${color}"/>
      <text y="1" font-size="15" font-weight="600" fill="#f6eeda" text-anchor="middle">${esc(tag)}</text></g></g>`;
}
// Shared stop marker: coloured bar at the historical location with a compact status label.
function cineHalt(P, ll, troops, place, color, t, dx, dy) {
  return cinePin(P, ll, `<rect x="-10" y="-4" width="20" height="8" rx="2" fill="${color}" stroke="#fff" stroke-width="2"/>
    <path d="M0 ${dy < 0 ? -4 : 4} L${dx / 2} ${dy < 0 ? dy + 26 : dy - 13}" fill="none" stroke="${color}" stroke-width="2"/>`
    + cineTxt(dx, dy, troops, { size: troops.length > 15 ? 15 : 17, color })
    + cineTxt(dx, dy + 18, place, { size: 13, color }), t);
}
const CINE_REVEAL = { opening: 7.12, night: 12.3 }; // この秒から地図が退き、本物の戦場が見える
function cineFigure(key, vbs, svgBody, overlays, label, end) {
  svgBody = svgBody.replace(/#([0-9a-f]{6})/g, (c, k) => (CINE_INK[k] ? '#' + CINE_INK[k] : c)).replaceAll('stroke="#fff"', 'stroke="#12110f"');
  const [, x, y, w] = vbs[0], h = w / CINE_ASPECT;
  return `<figure class="cine-fig" data-cine="${key}" data-end="${end}"${CINE_REVEAL[key] ? ` data-reveal="${CINE_REVEAL[key]}"` : ""}><svg class="cine" role="img" aria-label="${esc(label)}" viewBox="${x - w / 2} ${y - h / 2} ${w} ${h}" preserveAspectRatio="xMidYMid slice" data-vb='${JSON.stringify(vbs)}' xmlns="http://www.w3.org/2000/svg">
    ${svgBody}</svg>${overlays}</figure>`;
}
const sideTotal = (side) => UNITS.filter((u) => u.side === side && !u.hidden).reduce((a, u) => a + u.n, 0);
const faceSrc = (id) => { const u = UNITS.find((d) => d.id === id); return 'img/faces/' + (u.portrait ?? id + '.jpg'); };

const OSAKA = [135.526, 34.687], FUSHIMI = [135.77, 34.93], KUSATSU = [135.96, 35.017], SAWAYAMA = [136.271, 35.279];
const OGAKI = [136.612, 35.364], AKASAKA = [136.574, 35.391], KIYOSU = [136.84, 35.21], GIFU = [136.78, 35.433], EDO = [139.75, 35.68];
const CINE = {
  // 冒頭の一枚：東西の軍が走り、二人が対峙し、雨の夜に盆地へ集まる。7.2秒からは後ろの本物の戦場（opening.js）。1小節2.4秒で、切り替わりは曲の拍に合わせる
  opening() {
    const { P } = cineBase(), W = sideTotal('W'), E = sideTotal('E');
    const vbs = [cineVB(P, 0, 137.75, 35.45, 5.0), cineVB(P, 2.4, 137.35, 35.40, 3.3), cineVB(P, 4.6, 136.53, 35.36, .40), cineVB(P, 7.3, 136.478, 35.362, .135), cineVB(P, 30, 136.478, 35.362, .13)];
    const east = [EDO, [139.62, 35.47], [139.30, 35.33], [139.02, 35.20], [138.86, 35.13], [138.63, 35.12], [138.38, 34.98], [138.18, 34.87], [137.85, 34.71], [137.57, 34.69], [137.32, 34.84], [137.08, 35.00], [136.91, 35.12], KIYOSU, GIFU, AKASAKA];
    const west = [OSAKA, FUSHIMI, KUSATSU, [136.073, 35.12], [136.199, 35.21], SAWAYAMA, [136.369, 35.343], [136.466, 35.364], [136.53, 35.37], OGAKI];
    const nW = [OGAKI, [136.566, 35.334], [136.544, 35.325], [136.536, 35.327], [136.527, 35.333], [136.503, 35.335], [136.486, 35.342], [136.476, 35.352], [136.462, 35.36]], nE = [AKASAKA, [136.53, 35.374], [136.505, 35.372], [136.49, 35.368]];
    let g = cineImg(P, 'hidetada') + cineImg(P, 'otsu') + cineImg(P, 'region') + cineImg(P, 'local');
    g += `<g data-t="0 4.3">${cineArmy(P, 'opE', east, '#c4511c', .1, 2.2, '東軍', 11)}${cineArmy(P, 'opW', west, '#2f55b4', .1, 2.2, '西軍', 11)}</g>`;
    for (const [q, t] of [[FUSHIMI, '.7 3'], [GIFU, '1.3 3']]) g += cinePin(P, q, '<circle r="26" class="burst"/><circle r="9" class="burst"/>', t);
    g += cineArmy(P, 'ngW', nW, '#2f55b4', 4.7, 6.3, '西軍', 7) + cineArmy(P, 'ngE', nE, '#c4511c', 4.9, 6.4, '東軍', 7);
    // 布陣：兵数に応じた火が、次々に灯る
    UNITS.filter((u) => !u.hidden).sort((p, q) => q.lon - p.lon).forEach((u, i) => { const r = Math.max(4, Math.sqrt(u.n) / 8), c = u.side === 'W' ? '#2f55b4' : '#c4511c'; g += cinePin(P, [u.lon, u.lat], `<g class="pop"><circle r="${(r * 2.4).toFixed(1)}" fill="${c}" opacity=".28"/><circle r="${r.toFixed(1)}" fill="${c}" stroke="#fff" stroke-width="1.4"/></g>`, (5.5 + i * .045).toFixed(2)); });
    const ov = `<div class="cine-night" data-t="4.2 7.0"></div><div class="cine-rain" data-t="4.2 7.0"></div>
      <div class="cine-head big" data-t="0.05 1.9" data-f=".25"><small>豊臣秀吉の死から2年</small>天下は、二つに割れた</div>
      <div class="cine-vs" data-t="2.4 4.35" data-f=".12">
        <div class="vsW"><img src="${faceSrc('ishida')}" alt=""><b>西軍</b><span>石田三成</span><em data-count="2.5 3.9 0 ${W}">0</em></div>
        <div class="vsmark">対</div>
        <div class="vsE"><img src="${faceSrc('ieyasu')}" alt=""><b>東軍</b><span>徳川家康</span><em data-count="2.5 3.9 0 ${E}">0</em></div>
      </div>
      <div class="cine-head" data-t="4.8 6.9" data-f=".3"><small>9月14日　夜</small>雨の中、両軍は一つの盆地へ</div>
      <div class="cine-head title" data-t="12" data-f=".1"><small>慶長5年9月15日　天下分け目</small>関<i>ヶ</i>原</div>`;
    return cineFigure('opening', vbs, g, ov, '大坂から西軍、江戸から東軍が進み、石田三成と徳川家康が対峙する。雨の夜、両軍は関ヶ原の盆地へ集まり、夜明けの戦場で開戦を待つ。', 14.4);
  },
  // 2ページ目：雨の夜、両軍が関ヶ原へ入り、夜が明ける
  night() {
    const { P } = cineBase();
    const vbs = [cineVB(P, 0, 136.535, 35.355, 0.27), cineVB(P, 9, 136.515, 35.36, 0.25), cineVB(P, 14, 136.48, 35.362, 0.15), cineVB(P, 30, 136.478, 35.362, 0.14)];
    const west = [OGAKI, [136.566, 35.334], [136.544, 35.325], [136.536, 35.327], [136.527, 35.333], [136.503, 35.335], [136.486, 35.342], [136.476, 35.352], [136.462, 35.36]];
    const east = [AKASAKA, [136.53, 35.374], [136.505, 35.372], [136.49, 35.368]];
    let g = cineImg(P, 'local');
    g += cineArmy(P, 'ngW', west, '#2f55b4', 1.0, 6.4, '西軍', 6);
    g += cineArmy(P, 'ngE', east, '#c4511c', 4.4, 7.6, '東軍', 6);
    g += cinePin(P, OGAKI, cineDot('#2f55b4', 6) + cineTxt(10, 5, '大垣城', { anchor: 'start', size: 15, color: '#24478a' }), '0 9');
    g += cinePin(P, AKASAKA, cineDot('#c4511c', 6) + cineTxt(0, -12, '赤坂', { size: 15, color: '#994019' }), '0 9');
    g += cinePin(P, [136.5066, 35.3498], '<path d="M-8 6L0 -8L8 6z" fill="#6b5a3a" stroke="#fff"/>' + cineTxt(11, 5, '南宮山', { anchor: 'start', size: 13 }), '0');
    // 布陣：隊ごとに兵数に応じた大きさの印が順に現れる
    const units = UNITS.filter((u) => !u.hidden).sort((a, b) => (a.side === b.side ? 0 : a.side === 'W' ? -1 : 1));
    units.forEach((u, i) => {
      const r = Math.max(3.5, Math.sqrt(u.n) / 9);
      const col = u.side === 'W' ? '#2f55b4' : '#c4511c';
      g += cinePin(P, [u.lon, u.lat], `<circle r="${r.toFixed(1)}" fill="${col}" fill-opacity=".85" stroke="#fff" stroke-width="1.4" class="pop"/>`, (7.6 + i * 0.08).toFixed(2));
    });
    for (const [id, dx, dy, anchor] of [['ishida', -12, -6, 'end'], ['ukita', -14, 5, 'end'], ['kobayakawa', 0, 26, 'middle'], ['mori', 0, 28, 'middle'], ['ieyasu', 0, -18, 'middle'], ['fukushima', 14, 14, 'start']]) {
      const u = UNITS.find((d) => d.id === id);
      g += cinePin(P, [u.lon, u.lat], cineTxt(dx, dy, `${u.name} ${u.n.toLocaleString()}`, { anchor, size: 12, color: u.side === 'W' ? '#203f7c' : '#8a3a17' }), '10.6');
    }
    const W = sideTotal('W'), E = sideTotal('E');
    const ov = `<div class="cine-night" data-t="0 11.4"></div><div class="cine-rain" data-t="0 11"></div><div class="cine-fog" data-t="12"></div>
      <div class="cine-date" data-t="0.2 7.4">9月14日　夜　雨</div>
      <div class="cine-date" data-t="7.4 11.6">9月15日　未明</div>
      <div class="cine-date" data-t="11.6">9月15日　夜明け</div>
      <div class="cine-cap" data-t="1 4.4">西軍は雨の中、大垣城を出た。南宮山の南を回り、関ヶ原へ</div>
      <div class="cine-cap" data-t="4.6 7.6">東軍も赤坂を発ち、西へ向かう</div>
      <div class="cine-tally" data-t="7.8"><span class="W">西軍 <em data-count="7.8 10.6 0 ${W}">0</em></span><span class="E">東軍 <em data-count="7.8 10.6 0 ${E}">0</em></span></div>
      <div class="cine-head big" data-t="12.6"><small>両軍あわせて十数万</small>夜が明ける。だが、一面の霧——</div>`;
    return cineFigure('night', vbs, g, ov, '雨の夜、西軍は大垣城から南宮山の南を回って関ヶ原へ、東軍は赤坂から西へ進む。夜明けには両軍が布陣を終えている。', 14.4);
  },
  // なぜ関ヶ原なのか：山に挟まれた盆地へ寄り、三つの街道と陣所が浮かび上がる
  fuwa() {
    const { P } = cineBase();
    const vbs = [cineVB(P, 0, 136.5, 35.36, 0.95), cineVB(P, 3.2, 136.5, 35.36, 0.95), cineVB(P, 5.4, 136.484, 35.36, 0.2), cineVB(P, 30, 136.484, 35.36, 0.18)];
    const col = { '中山道': '#b0331f', '北国脇往還': '#2f55b4', '伊勢街道': '#2f6a3a' };
    let g = cineImg(P, 'hidetada') + cineImg(P, 'region') + cineImg(P, 'local');
    window.GEO.roads.forEach((r, i) => {
      g += `<path d="${cinePath(P, r.pts)}" fill="none" stroke="rgba(8,9,9,.6)" data-sw="8" stroke-linecap="round" data-draw="${5.4 + i * 0.5} ${7.6 + i * 0.5}"/>
        <path d="${cinePath(P, r.pts)}" fill="none" stroke="${col[r.name] || '#333'}" data-sw="3" stroke-linecap="round" data-draw="${5.4 + i * 0.5} ${7.6 + i * 0.5}"/>`;
    });
    g += cinePin(P, [136.44, 35.5], cineTxt(0, 0, '伊吹山地', { size: 20, color: '#2f4a36' }), '0.4 4.2');
    g += cinePin(P, [136.4, 35.2], cineTxt(0, 0, '鈴鹿山脈', { size: 20, color: '#2f4a36' }), '0.4 4.2');
    g += cinePin(P, [136.75, 35.33], cineTxt(0, 0, '濃尾平野', { size: 20, color: '#6b5532' }), '0.4 4.2');
    g += cinePin(P, [136.28, 35.33], cineTxt(0, 0, '近江', { size: 20, color: '#6b5532' }), '0.4 4.2');
    g += cinePin(P, [136.4315, 35.3515], cineTxt(0, 0, '← 京・大坂へ', { anchor: 'start', color: '#b0331f' }), '7');
    g += cinePin(P, [136.5435, 35.3765], cineTxt(0, 0, '大垣・江戸へ →', { anchor: 'end', color: '#b0331f' }), '7');
    g += cinePin(P, [136.431, 35.385], cineTxt(0, 0, '← 北国へ', { anchor: 'start', color: '#2f55b4' }), '7.5');
    g += cinePin(P, [136.497, 35.343], cineTxt(0, 0, '伊勢へ ↓', { anchor: 'start', color: '#2f6a3a' }), '8');
    g += cinePin(P, [136.4565, 35.3612], '<circle r="10" class="burst"/>' + cineDot('#7a3a8a', 5) + cineTxt(-9, 16, '不破関跡', { anchor: 'end', size: 13, color: '#5d2a6c' }), '8.6');
    const peak = (txt, dx = 11, dy = 5, anchor = 'start') => '<path d="M-8 6L0 -8L8 6z" fill="#6b5a3a" stroke="#fff" class="pop"/>' + cineTxt(dx, dy, txt, { anchor, size: 13 });
    g += cinePin(P, [136.4587, 35.3718], peak('笹尾山（三成）', -11, -6, 'end'), '9.2');
    g += cinePin(P, [136.4541, 35.3464], peak('松尾山（小早川）', 11, 14), '9.5');
    g += cinePin(P, [136.5066, 35.3498], peak('南宮山（毛利）'), '9.8');
    g += cinePin(P, [136.4884, 35.3654], peak('桃配山（家康）', 11, 14), '10.1');
    const ov = `<div class="cine-cap" data-t="0.5 4.6">北の伊吹山地と南の鈴鹿山脈。その間の、ただ一つの低い通り道</div>
      <div class="cine-cap" data-t="5.6 8.4">京へ、江戸へ、北国へ、伊勢へ。四方へ向かう道が、ここで交わる</div>
      <div class="cine-head" data-t="10.6"><small>古代には不破関が置かれた要の地</small>天下を分けるなら、ここ</div>`;
    return cineFigure('fuwa', vbs, g, ov, '伊吹山地と鈴鹿山脈の間の盆地で、中山道・北国脇往還・伊勢街道が交わる。', 11.8);
  },
  // 来ない3万8千：家康は東海道を、秀忠は中山道を。秀忠は上田城で止まる
  hidetada() {
    const { P } = cineBase();
    const vbs = [cineVB(P, 0, 137.9, 35.7, 4.6), cineVB(P, 30, 137.95, 35.72, 4.3)];
    const edo = [139.75, 35.68], utsunomiya = [139.88, 36.56], ueda = [138.25, 36.4], komoro = [138.42, 36.33];
    const coast = [edo, [139.62, 35.47], [139.30, 35.33], [139.02, 35.20], [138.86, 35.13], [138.63, 35.12], [138.38, 34.98],
      [138.18, 34.87], [137.85, 34.71], [137.57, 34.69], [137.32, 34.84], [137.08, 35.00], [136.91, 35.12], [136.78, 35.30], [136.76, 35.41], AKASAKA];
    const inland = [utsunomiya, [139.53, 36.31], [139.16, 36.31], [138.80, 36.32], [138.58, 36.34], komoro, ueda];
    const kiso = [ueda, komoro, [138.46, 36.18], [138.20, 36.15], [138.02, 36.12], [137.82, 36.0], [137.70, 35.88], [137.61, 35.6], [137.5, 35.49]];
    let g = cineImg(P, 'hidetada');
    g += cineArmy(P, 'hdE', coast, '#a8661c', 0.8, 5.2, '家康', 6);
    g += cineArmy(P, 'hdH', inland, '#9a3529', 0.8, 3.2, '秀忠軍 38,000', 6, 118);
    g += cineArmy(P, 'hdK', kiso, '#9a3529', 6.6, 10, '秀忠軍 38,000', 4, 118);
    g += cinePin(P, edo, cineDot('#a8661c', 5) + cineTxt(10, 16, '江戸', { anchor: 'start', size: 15 }), '0.2');
    g += cinePin(P, utsunomiya, cineDot('#9a3529', 5) + cineTxt(-10, -6, '宇都宮', { anchor: 'end', size: 15 }), '0.2');
    g += cinePin(P, ueda, '<circle r="14" class="burst"/>' + cineDot('#9a3529', 6) + cineTxt(-14, 14, '上田城', { anchor: 'end', size: 17, color: '#7a2219' }), '3.2');
    g += cinePin(P, ueda, cineTxt(-14, 33, '真田昌幸 わずか2千余', { anchor: 'end', size: 13, color: '#3a2a1a' }), '3.6');
    g += cineHalt(P, ueda, '秀忠軍 38,000', '上田城で足止め', '#7a2219', '4.65 6.6', 78, -44);
    g += cinePin(P, SEKI, '<circle r="14" class="target"/>' + cineDot('#a3261c', 6) + cineTxt(0, -18, '関ヶ原', { size: 18, color: '#7d1d15' }), '6.8');
    const ov = `<div class="cine-date" data-t="0.2 3.2">9月1日　家康、江戸を発つ</div>
      <div class="cine-date" data-t="3.2 6.4">9月6日　秀忠、上田城を攻める</div>
      <div class="cine-date" data-t="6.4">9月15日　秀忠、いまだ木曽路の山中</div>
      <div class="cine-cap" data-t="3.6 6.4">徳川の主力3万8千が、小城ひとつに足止めされる</div>
      <div class="cine-head" data-t="10.2"><small>徳川の主力</small>3万8千、間に合わず</div>`;
    return cineFigure('hidetada', vbs, g, ov, '家康は江戸から東海道を西へ進み関ヶ原に到着。秀忠は上田城で真田昌幸に足止めされ、木曽路を進んだが決戦に間に合わなかった。', 11.4);
  },
  // もう一つの戦場：大津城を囲む西軍の精鋭
  otsu() {
    const { P } = cineBase();
    const OTSU = [135.864, 35.012];
    const vbs = [cineVB(P, 0, 136.15, 35.2, 1.25), cineVB(P, 1.2, 136.15, 35.2, 1.25), cineVB(P, 3.2, 135.87, 35.0, 0.45),
      cineVB(P, 6.2, 135.87, 35.0, 0.45), cineVB(P, 8.4, 136.17, 35.15, 1.26), cineVB(P, 30, 136.17, 35.15, 1.22)];
    const road = [OTSU, [135.88, 35.001], [135.925, 34.987], KUSATSU, [136.023, 35.069], [136.073, 35.12], [136.161, 35.175],
      [136.237, 35.24], [136.29, 35.305], [136.35, 35.325], [136.40, 35.345], [136.436, 35.355], SEKI];
    let g = cineImg(P, 'hidetada') + cineImg(P, 'otsu') + cineImg(P, 'region');
    g += cinePin(P, OTSU, '<circle r="11" fill="none" stroke="#fff8df" stroke-width="5"/><circle r="11" fill="none" stroke="#364f83" stroke-width="2.6"/>' + cineTxt(-58, -10, '大津城', { anchor: 'end', size: 18, color: '#253f76' }), '0.4');
    g += cinePin(P, OTSU, cineTxt(-58, 10, '京極高次 3千で籠城', { anchor: 'end', size: 13, color: '#2a2218' }), '3.4 8');
    // 城を囲む西軍：輪の上に印が次々と現れる
    // 城は湖岸にあるので、囲みは陸側（北西から南東へ回る半円）だけに置く
    for (let i = 0; i < 14; i++) {
      const a = (100 + i * 14) * Math.PI / 180, r = 0.02;
      const ll = [OTSU[0] + Math.cos(a) * r * 1.2, OTSU[1] + Math.sin(a) * r];
      g += cinePin(P, ll, '<circle r="5" fill="#2f55b4" stroke="#fff" stroke-width="1.2" class="pop"/>', (3.3 + i * 0.07).toFixed(2) + ' 8.2');
    }
    g += `<path id="otR" d="${cinePath(P, road)}" fill="none" stroke="#795837" data-sw="4" stroke-dasharray="1 0" stroke-linecap="round" data-draw="8.4 10.4"/>`;
    g += cinePin(P, SEKI, '<circle r="14" class="target"/>' + cineDot('#a3261c', 6) + cineTxt(10, -12, '関ヶ原', { anchor: 'start', size: 18, color: '#7d1d15' }), '0.4');
    g += cineHalt(P, OTSU, '西軍の精鋭 10,000人超', '大津城で足止め', '#253f76', '3.6 9.6', 128, 44);
    g += cinePin(P, [136.18, 35.12], cineTxt(0, 0, '関ヶ原まで およそ80km', { size: 15, color: '#5a3c1e' }), '9.4');
    const ov = `<div class="cine-date" data-t="0.2 6.4">9月7日〜　大津城の攻防</div>
      <div class="cine-date" data-t="6.4 9.8">9月15日　大津城、開城</div>
      <div class="cine-cap" data-t="3.4 6.4">立花宗茂らが大津城を包囲。西軍は総勢約1万5千</div>
      <div class="cine-head" data-t="10.4"><small>城は落ちた。だが、その日</small>精鋭は、関ヶ原に来られない</div>`;
    return cineFigure('otsu', vbs, g, ov, '大津城は琵琶湖の南端にあり、関ヶ原は湖の北東。京極高次が大津城に籠城し、立花宗茂ら西軍は関ヶ原に間に合わなかった。', 11.6);
  },
  // エンディング：夕暮れの関ヶ原から、武将たちの行く末、そして江戸の世へ
  finale() {
    const { P } = cineBase();
    const vbs = [cineVB(P, 0, 136.484, 35.362, 0.17), cineVB(P, 5.6, 136.484, 35.362, 0.15), cineVB(P, 44.4, 136.484, 35.362, 0.15),
      cineVB(P, 47.4, 137.88, 35.5, 4.7), cineVB(P, 80, 137.86, 35.5, 4.62)];
    let g = cineImg(P, 'hidetada') + cineImg(P, 'otsu') + cineImg(P, 'region') + cineImg(P, 'local');
    // 西軍の印が一つずつ色を失う。寝返った隊は東軍の色に変わる
    const units = UNITS.filter((u) => !u.hidden);
    let k = 0;
    for (const u of units) {
      const r = Math.max(3.5, Math.sqrt(u.n) / 9).toFixed(1), ll = [u.lon, u.lat];
      if (u.side === 'E') { g += cinePin(P, ll, `<circle r="${r}" fill="#c4511c" fill-opacity=".9" stroke="#fff" stroke-width="1.4"/>`, '0.2 44.4'); continue; }
      const t = (1.6 + k++ * 0.12).toFixed(2);
      g += cinePin(P, ll, `<circle r="${r}" fill="#2f55b4" fill-opacity=".9" stroke="#fff" stroke-width="1.4"/>`, `0.2 ${t}`);
      g += cinePin(P, ll, u.betray ? `<circle r="${r}" fill="#c4511c" fill-opacity=".9" stroke="#fff" stroke-width="1.4" class="pop"/>`
        : `<circle r="${r}" fill="#8b8478" fill-opacity=".55" stroke="#fff" stroke-opacity=".6" stroke-width="1"/>`, `${t} 44.4`);
    }
    const edoRoute = [SEKI, AKASAKA, [136.76, 35.41], [136.91, 35.12], [137.32, 34.84], [137.85, 34.71], [138.38, 34.98], [138.86, 35.13], [139.30, 35.33], EDO];
    g += `<path d="${cinePath(P, edoRoute)}" fill="none" stroke="#d2a21e" data-sw="6" stroke-linecap="round" stroke-linejoin="round" data-draw="47.6 50.2"/>`;
    g += cinePin(P, EDO, '<circle r="16" class="target"/>' + cineDot('#d2a21e', 7) + cineTxt(12, 22, '江戸', { anchor: 'start', size: 18, color: '#6b4c08' }), '49.8');
    g += cinePin(P, OSAKA, '<circle r="14" class="burst"/>' + cineDot('#5a5246', 6) + cineTxt(14, -8, '大坂城', { anchor: 'start', size: 16 }), '52.0');
    g += cinePin(P, SEKI, cineDot('#a3261c', 6) + cineTxt(0, -14, '関ヶ原', { size: 16, color: '#7d1d15' }), '46.8');
    // 武将の行く末（肖像に判を押すように）。三成はその前の場面で見せる
    const fates = [['konishi', '小西行長', '三成とともに斬首', 'f0'], ['ukita', '宇喜多秀家', '八丈島へ流罪\n84歳まで生きる', 'f2'],
      ['shimazu', '島津義弘', '領地を守り抜く', 'f5'], ['mori', '毛利秀元', '毛利家 120万石→37万石', 'f4'], ['kobayakawa', '小早川秀秋', '2年後、21歳で急死', 'f1']];
    const cards = fates.map(([id, name, fate, cls], i) => {
      const t = (35.2 + i * 1.3).toFixed(2);
      return `<div class="fate" data-t="${t}"><img src="${faceSrc(id)}" alt=""><b>${name}</b><i class="stamp ${cls}">${fate.replace('\n', '<br>')}</i></div>`;
    }).join('');
    const ov = `<div class="cine-dusk" data-t="0 44.8"></div>
      <div class="cine-date" data-t="0.2 5.6">慶長5年9月15日　夕刻</div>
      <div class="cine-cap" data-t="1.4 5.4">西軍、総崩れ。勝敗は、わずか半日で決した</div>
      <div class="cine-tally" data-t="2.4 5.6"><span class="W">西軍の死傷 約8千</span><span class="E">東軍の死傷 約4千</span></div>
      <div class="cine-mitsu" data-t="5.8 35">
        <div class="ms" data-t="5.8 11.9">
          <div class="mf"><figure class=""><img src="${faceSrc('ishida')}" alt=""><figcaption>石田三成</figcaption></figure></div>
          <div class="mt"><em>9月21日　近江・古橋村</em><h5>三成、捕らわる</h5>
            <p data-t="6.6">戦場を逃れた三成は、伊吹山の山中を6日間さまよった。</p>
            <p data-t="8.4">腹をこわし、やつれ果てたところを、追っ手の田中吉政の兵に見つけられる。</p>
            <p class="say" data-t="10.2"><b>三成</b>「……無念」</p></div>
        </div>
        <div class="ms" data-t="12 19.4">
          <div class="mf three"><figure class=""><img src="${faceSrc('ishida')}" alt=""><figcaption>石田三成</figcaption></figure><figure class=""><img src="${faceSrc('fukushima')}" alt=""><figcaption>福島正則</figcaption></figure><figure class=""><img src="${faceSrc('kuroda')}" alt=""><figcaption>黒田長政</figcaption></figure></div>
          <div class="mt"><em>9月下旬　大津城の門前</em><h5>縄をかけられ、晒される</h5>
            <p data-t="12.6">三成は縄をかけられ、大津城の門前に晒された。勝った東軍の大名たちが、その前を通っていく。</p>
            <p class="say" data-t="14.6"><b>福島正則</b>「そのざまは何だ」</p>
            <p class="say" data-t="16.0"><b>三成</b>「そなたを生け捕りにできなかったのが、残念だ」</p>
            <p data-t="17.6">黒田長政は黙って馬を下り、自分の羽織を三成の肩に着せかけた。</p></div>
        </div>
        <div class="ms" data-t="19.5 27.9">
          <div class="mf"><figure class=""><img src="${faceSrc('ishida')}" alt=""><figcaption>石田三成</figcaption></figure></div>
          <div class="mt"><em>10月1日　処刑場へ向かう道</em><h5>干し柿</h5>
            <p data-t="20.1">京の町を引き回される途中、三成は喉が渇いたと湯を求めた。湯はなく、代わりに干し柿が差し出された。</p>
            <p class="say" data-t="22.2"><b>三成</b>「柿は痰の毒だ。いらぬ」</p>
            <p class="say" data-t="23.8"><b>警固の者</b>「これから首を斬られる者が、毒を気にするのか」</p>
            <p class="say big" data-t="25.4"><b>三成</b>「大志ある者は、最期の時まで命を惜しむものだ」</p></div>
        </div>
        <div class="ms" data-t="28 35">
          <div class="mf"><figure><img src="${faceSrc('ishida')}" alt=""><figcaption>石田三成</figcaption><i class="stamp f0" data-t="33.2">斬首</i></figure></div>
          <div class="mt"><em>10月1日　京・六条河原</em><h5>最期</h5>
            <p data-t="28.5">三成は、小西行長・安国寺恵瓊とともに六条河原で斬られた。41歳だった。</p>
            <p class="poem" data-t="30.2"><small>辞世</small>筑摩江や　芦間に灯す　かがり火と　ともに消えゆく　我が身なりけり</p>
            <p class="note" data-t="31.8">筑摩江は、三成の居城・佐和山に近い琵琶湖の入り江。</p></div>
        </div>
      </div>
      <div class="cine-fates" data-t="35 44.4"><h3>それぞれの行く末</h3><div>${cards}</div></div>
      <div class="cine-date" data-t="47.8 51.8">1603年　家康、征夷大将軍に。江戸に幕府を開く</div>
      <div class="cine-date" data-t="51.8 54.6">1615年　大坂の陣。豊臣家、滅ぶ</div>
      <div class="cine-head" data-t="54.6 57.8"><small>天下は、ひとつになった</small>そして、260年の泰平へ</div>
      <div class="cine-end" data-t="58.0"><small>慶長5年9月15日</small>関ヶ原<span>天下分け目の一日</span></div>`;
    return cineFigure('finale', vbs, g, ov, '関ヶ原の戦いは半日で東軍の勝利に終わった。三成は捕らえられ六条河原で斬首、宇喜多秀家は八丈島へ流され、家康は1603年に江戸幕府を開いた。', 59.2);
  },
};

// カードに入れた動く地図を動かす。カードが消えたら止まる
function runCardAnim(root) {
  const fig = root.querySelector('[data-cine]');
  if (!fig) return;
  const svg = fig.querySelector('svg'), vbs = JSON.parse(svg.dataset.vb);
  const num = (el, k) => el.dataset[k].split(' ').map(Number);
  const fades = [...fig.querySelectorAll('[data-t]')].map((el) => ({ el, a: num(el, 't'), f: +el.dataset.f || .6 }));
  const draws = [...fig.querySelectorAll('[data-draw]')].map((el) => ({ el, a: num(el, 'draw'), len: el.getTotalLength() }));
  const pins = [...fig.querySelectorAll('[data-at]')].map((el) => ({ el, a: num(el, 'at') }));
  const movers = [...fig.querySelectorAll('[data-move]')].map((el) => {
    const [id, t0, t1] = el.dataset.move.split(' '), p = fig.querySelector('#' + id);
    return { el, p, len: p.getTotalLength(), t0: +t0, t1: +t1 };
  });
  const strokes = [...fig.querySelectorAll('[data-sw]')].map((el) => ({ el, w: +el.dataset.sw }));
  const counts = [...fig.querySelectorAll('[data-count]')].map((el) => ({ el, a: num(el, 'count') }));
  const clamp01 = (v) => Math.min(1, Math.max(0, v)), ease = (k) => k * k * (3 - 2 * k);
  for (const d of draws) d.el.style.strokeDasharray = `${d.len} ${d.len}`;
  const start = performance.now(), end = +fig.dataset.end || 0, reveal = +fig.dataset.reveal || Infinity, cut = fig.dataset.cine === 'opening' ? .08 : 1.8; fig.t0 = start; // 冒頭は曲の拍で切る
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, step = (k) => (still ? Math.ceil(k) : ease(k)); // 動きを減らす設定では、寄り引きと行軍を省いて結果だけを出す
  let ended = false, rev = 0;
  function frame(now) {
    if (!fig.isConnected) return;
    const t = (now - start) / 1000;
    let i = 0;
    while (i < vbs.length - 2 && t >= vbs[i + 1][0]) i++;
    const A = vbs[i], B = vbs[i + 1] ?? A, k = step(clamp01((t - A[0]) / Math.max(0.001, B[0] - A[0])));
    const x = A[1] + (B[1] - A[1]) * k, y = A[2] + (B[2] - A[2]) * k;
    const w = Math.exp(Math.log(A[3]) + (Math.log(B[3]) - Math.log(A[3])) * k);
    // 16:9 の構図を図の枠に収め、枠の外（題の後ろや上下）は地図の続きで埋める
    const fw = Math.max(1, fig.clientWidth), fh = Math.max(1, fig.clientHeight), sw = Math.max(1, svg.clientWidth), s0 = w / Math.min(fw, fh * CINE_ASPECT);
    svg.setAttribute('viewBox', `${x - (sw - fw / 2) * s0} ${y - fh / 2 * s0} ${sw * s0} ${fh * s0}`);
    const s = s0 * (fw < 600 ? .74 : Math.min(1.45, Math.max(1, fh / 760))); // 画面上 1px にあたる地図上の長さ（大きい画面では印と字も大きく）
    const r = clamp01((t - reveal) / cut);
    if (r !== rev) { rev = r; svg.style.opacity = 1 - ease(r); root.style.setProperty('--rev', (ease(r) * .96).toFixed(3)); }
    fig.dataset.veil = t > 1 && !r ? 1 : 0; // 地図が覆っている間は、後ろの戦場を描かなくてよい
    for (const d of strokes) d.el.setAttribute('stroke-width', d.w * s);
    for (const d of draws) d.el.style.strokeDashoffset = d.len * (1 - step(clamp01((t - d.a[0]) / (d.a[1] - d.a[0]))));
    for (const d of pins) d.el.setAttribute('transform', `translate(${d.a[0]} ${d.a[1]}) scale(${s})`);
    for (const m of movers) {
      const q = m.p.getPointAtLength(m.len * step(clamp01((t - m.t0) / (m.t1 - m.t0))));
      m.el.setAttribute('transform', `translate(${q.x} ${q.y}) scale(${s})`);
    }
    for (const f of fades) {
      const [a, b] = f.a, on = t >= a && !(b && t >= b + f.f);
      f.el.style.opacity = on ? Math.min(clamp01((t - a) / f.f), b ? clamp01((b + f.f - t) / f.f) : 1) : 0;
      f.el.classList.toggle('on', on);
    }
    for (const c of counts) c.el.textContent = Math.round(c.a[3] * ease(clamp01((t - c.a[0]) / (c.a[1] - c.a[0])))).toLocaleString();
    if (!ended && t >= end) { ended = true; fig.dispatchEvent(new Event('cine-end')); } // 終わりを知らせる（ボタンを「次へ」に）
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// 関ヶ原での役回りをもとにした人物紹介用の創作値。合戦の計算とは独立している。
// 武勇＝一騎打ち・先陣の強さ、采配＝兵の動かし方と戦の組み立て、政治＝内政・交渉・統治、魅力＝人を惹きつけ従わせる力
const traits = ['武勇', '采配', '政治', '魅力'];
const ratings = {
  ishida:     [57, 87, 95, 62],
  sakon:      [94, 90, 55, 82],
  gamo:       [88, 74, 50, 64],
  shimazu:    [93, 92, 68, 90],
  toyohisa:   [95, 76, 45, 80],
  konishi:    [69, 80, 82, 70],
  ukita:      [81, 80, 58, 76],
  otani:      [65, 86, 86, 85],
  otani2:     [78, 70, 55, 62],
  hiratsuka:  [86, 77, 58, 72],
  // 図鑑で一人ずつ見せる時の値
  yoshiharu:  [78, 70, 52, 64],
  kinoshita:  [76, 70, 55, 60],
  toda:       [84, 76, 66, 80],
  tamehiro:   [88, 76, 60, 72],
  wakisaka:   [87, 72, 62, 60],
  kutsuki:    [63, 70, 64, 52],
  ogawa:      [70, 67, 60, 50],
  akaza:      [74, 62, 50, 48],
  kobayakawa: [71, 62, 66, 40],
  mori:       [67, 72, 74, 66],
  kikkawa:    [72, 82, 88, 64],
  ankokuji:   [44, 78, 90, 58],
  natsuka:    [58, 74, 94, 50],
  chosokabe:  [80, 72, 55, 62],
  ieyasu:     [73, 96, 99, 90],
  fukushima:  [96, 82, 60, 74],
  ii:         [95, 88, 82, 78],
  tadayoshi:  [83, 67, 62, 74],
  honda:      [98, 89, 52, 86],
  kuroda:     [84, 90, 86, 72],
  takenaka:   [65, 77, 70, 62],
  hosokawa:   [84, 85, 80, 58],
  kato:       [89, 80, 80, 64],
  tanaka:     [74, 80, 88, 72],
  tsutsui:    [74, 70, 56, 55],
  ikoma:      [72, 72, 72, 63],
  kanamori:   [80, 82, 84, 74],
  furuta:     [74, 68, 66, 60],
  oda:        [64, 66, 78, 80],
  todo:       [82, 90, 93, 70],
  kyogoku:    [77, 74, 74, 66],
  terazawa:   [70, 76, 85, 60],
  ikeda:      [77, 85, 87, 82],
  asano:      [85, 79, 76, 72],
  yamauchi:   [69, 77, 80, 82],
  arima:      [71, 69, 72, 66],
};

const officerRatings = ratings, officerTraits = traits;

// 合同隊のファイル順は部隊名の表記順と同じ。能力は隊単位で、肖像は一人ずつ表示する。
const jointFaces = { otani2: ['otani2.jpg', 'kinoshita.jpg'], hiratsuka: ['toda.jpg', 'hiratsuka.jpg'] };
function officerPortraitHTML(def, lazy = false) {
  const files = jointFaces[def.id] ?? [def.portrait ?? def.id + '.jpg'];
  const names = def.name.split('・');
  const portraits = files.map((file, i) => {
    const img = `<img ${lazy ? 'loading="lazy" ' : ''}src="img/faces/${file}" alt="${names[i]}の肖像（想像図）">`;
    return files.length === 1 ? img : `<span class="portrait-person">${img}<span>${names[i]}</span></span>`;
  }).join('');
  return files.length === 1 ? portraits : `<span class="portrait-pair">${portraits}</span>`;
}

function officerProfile(def) {
  const stats = ratings[def.id];
  if (!stats) return '';
  const joint = def.name.includes('・');
  const rows = traits.map((name, i) => `<div class="rating"><span>${name}</span><i aria-hidden="true"><u style="width:${stats[i]}%"></u></i><b>${stats[i]}</b></div>`).join('');
  return `<div class="officer-profile"><div class="portrait-slot"><span>肖像準備中</span></div>
    <div class="ratings"><small>${joint ? '合同隊の評価' : '武将の能力'} ／ 創作値・100点満点</small>${rows}</div></div>`;
}

function loadOfficerPortrait(container, def) {
  const slot = container.querySelector('.portrait-slot');
  if (!slot) return;
  slot.innerHTML = officerPortraitHTML(def);
}

// 武将図鑑の読み物データ。合戦の計算とは独立している。
// born / died: 西暦（不詳は null、諸説ある年は代表的な説）。age は慶長5年（1600）時点の数え年。
// fate: 戦後の明暗の並べ替え用（数が大きいほど明るい）。
// ep の tag: 史実＝史料で確かめられる事柄、逸話＝後世の軍記・伝承で真偽不明、うんちく＝後世の話や豆知識。
const FATE = {
  0: '処刑', 1: '討死・自害', 2: '流罪', 3: '改易', 4: '減封', 5: '安堵', 6: '加増',
};

// 合同隊を図鑑では一人ずつに分ける（合戦の部隊はまとめたまま）。portrait は img/faces/ のファイル
const ZK_PEOPLE = {
  otani2: [{ id: 'yoshiharu', name: '大谷吉治', portrait: 'otani2.jpg' }, { id: 'kinoshita', name: '木下頼継', portrait: 'kinoshita.jpg' }],
  hiratsuka: [{ id: 'toda', name: '戸田勝成', portrait: 'toda.jpg' }, { id: 'tamehiro', name: '平塚為広', portrait: 'hiratsuka.jpg' }],
};
const ZUKAN = {
  ishida: { yomi: 'いしだ みつなり', born: 1560, died: 1600, fate: 0,
    catch: '嫌われても筋を通した、豊臣家の切れ者官僚',
    ep: [
      { t: '三杯の茶', tag: '逸話', b: '寺の小僧だった頃、鷹狩りの秀吉に茶を出した。1杯目はぬるく大きな茶碗にたっぷり、2杯目はやや熱く半分、3杯目は熱く少し。喉の渇きに合わせた気配りに秀吉が感心して召し抱えた、という「三献茶」。' },
      { t: '禄の半分で島左近を', tag: '逸話', b: '4万石しかなかった頃、名将・島左近を迎えるために自分の禄の半分、2万石を差し出したという。「三成に過ぎたるもの二つあり、島の左近と佐和山の城」と歌われた。' },
      { t: '処刑の前の柿', tag: '逸話', b: '捕らえられて京へ送られる途中、白湯を求めると「湯はないが柿ならある」と言われた。「柿は痰の毒だ」と断り、これから首を斬られる者がと笑われると「大志を抱く者は最期まで命を惜しむものだ」と返したという。' },
    ],
    after: '伊吹山中に逃れたが捕らえられ、京の六条河原で斬首。41歳。' },

  sakon: { yomi: 'しま さこん', born: 1540, died: 1600, fate: 1,
    catch: '「三成に過ぎたるもの」と歌われた鬼の家老',
    ep: [
      { t: '夢にうなされる黒田兵', tag: '逸話', b: '関ヶ原で島左近と戦った黒田の兵は、何年たっても左近の姿を夢に見てうなされたという。その時の左近の具足や旗の色を、誰ひとり正確に思い出せなかった。それほど恐ろしかったのだと語られる。' },
      { t: '夜襲を勧めた', tag: '逸話', b: '決戦の前夜、家康が着いたばかりで疲れているうちに夜討ちをかけるべきだと三成に進言した。三成は聞き入れなかったとされる。' },
      { t: '生きていた？', tag: 'うんちく', b: '鉄砲に撃たれて討死したとされるが、遺体は確認されていない。京で生き延びたとか、各地に隠れ住んだとかいう伝説が残り、墓と称するものが何か所もある。' },
    ],
    after: '関ヶ原で討死したとされる（生存説あり）。' },

  gamo: { yomi: 'がもう さといえ', born: null, died: null, fate: 1,
    catch: '笹尾山の麓で石田隊の前備を守る',
    ep: [
      { t: '主君の名をもらう', tag: '史実', b: 'もとは横山という姓だったが、仕えた蒲生氏郷に働きを認められて「蒲生」の姓と「郷」の字を許された。主君の家の名をもらうのは最高の褒美である。' },
      { t: '主家を出て三成のもとへ', tag: '史実', b: '氏郷の死後、蒲生家はお家騒動で大きく領地を減らされた。郷舎は家を去り、三成に仕えることになった。' },
      { t: '最期は霧の中', tag: 'うんちく', b: '関ヶ原で織田有楽の隊と戦い討たれたとも、生き延びて別の大名に仕えたともいわれる。同名・同族の人物と話が入り混じり、はっきりしない。' },
    ],
    after: '関ヶ原以後の消息には諸説ある。' },

  shimazu: { yomi: 'しまづ よしひろ', born: 1535, died: 1619, fate: 5,
    catch: '敵中を突っ切って帰った、薩摩の鬼',
    ep: [
      { t: '300で3000を破る', tag: '史実', b: '37歳の時、木崎原の戦いで約300の兵で伊東氏の約3000を破った。わざと退いて誘い込み、伏兵で囲んで叩く。島津のお家芸「釣り野伏せ」である。' },
      { t: '「鬼石曼子」', tag: '逸話', b: '朝鮮出兵の泗川の戦いでは、数倍とされる明・朝鮮の大軍を破った。明の兵は「鬼石曼子（グイシーマンズ＝鬼島津）」と呼んで恐れたという。' },
      { t: '西軍に入ったわけ', tag: '通説', b: 'はじめは家康側に付くつもりで伏見城に入ろうとしたが、守将の鳥居元忠に拒まれた。行き場を失って西軍に加わったとされる。率いる兵が少なかったのは、国元の兄・義久が出兵に乗り気でなかったため。' },
      { t: 'なぜ援軍を出さなかったのか', tag: '逸話', b: '義弘は午前中、自陣の守りに徹した。使者の無礼を怒ったという逸話は残るが、援軍を断った胸の内までは分からない。この再現では、千五百ほどの手勢を率いる義弘が、陣に残す兵の身を案じたと描いた。' },
      { t: '85歳の大往生', tag: 'うんちく', b: '晩年は若い家臣を慰めに鷹狩りや茶を楽しんだ。死後、殉死した家臣が13人もいた。それほど慕われていた。' },
    ],
    after: '国元に戻り、本領安堵を勝ち取った。85歳で死去。' },

  toyohisa: { yomi: 'しまづ とよひさ', born: 1570, died: 1600, fate: 1,
    catch: '伯父を逃がして散った、31歳の殿（しんがり）',
    ep: [
      { t: '父は「大将首」の名人', tag: '史実', b: '父の家久は、沖田畷の戦いで龍造寺隆信を、戸次川の戦いで豊臣方の十河存保らを討った猛将。豊久も十代で初陣を飾った。' },
      { t: '「生きて薩摩へ」', tag: '逸話', b: '敗色が濃くなり、伯父の義弘が家康本陣に斬り込んで死のうとすると、豊久が止めた。「島津の家は伯父上が生きてこそ」。義弘は前へ退く道を選んだ。' },
      { t: '烏頭坂の碑', tag: 'うんちく', b: '討たれたのは烏頭坂（うとうざか）のあたりとされ、今も碑が立つ。遺体は地元の人が葬ったと伝わる。' },
    ],
    after: '退き口の殿（しんがり）をつとめて討死。31歳。' },

  konishi: { yomi: 'こにし ゆきなが', born: 1558, died: 1600, fate: 0,
    catch: '堺の商人の子、海の大名、キリシタン',
    ep: [
      { t: '薬屋の息子', tag: '史実', b: '堺の商人・小西隆佐の子。宇喜多家の家臣を経て秀吉に見いだされ、瀬戸内の水軍を率いて肥後宇土の大名にまで成り上がった。' },
      { t: '清正とライバル', tag: '史実', b: '朝鮮出兵では加藤清正と先陣を争い、その後も講和をめぐって激しく対立した。武断派の清正と、戦を早く終わらせたい行長は水と油だった。' },
      { t: '切腹しなかった', tag: '史実', b: 'キリシタンは自害を禁じられている。行長は切腹を選ばずに捕らえられ、司祭の立ち会いを望みながら六条河原で斬首された。' },
    ],
    after: '伊吹山中で捕らえられ、六条河原で斬首。' },

  ukita: { yomi: 'うきた ひでいえ', born: 1572, died: 1655, fate: 2,
    catch: '秀吉に愛された貴公子、島流しで84歳まで',
    ep: [
      { t: '秀吉の秘蔵っ子', tag: '史実', b: '10歳で父を亡くし、秀吉の養子同然に育てられた。秀吉の養女・豪姫を妻とし、27歳で五大老に入る。西軍で最大の兵を出したのは、その恩に報いるためだった。' },
      { t: '薩摩にかくまわれる', tag: '史実', b: '戦場から逃げのび、島津を頼って薩摩に3年潜んだ。家康に知られて差し出されたが、島津と前田の嘆願で死罪をまぬかれた。' },
      { t: '八丈島の50年', tag: '逸話', b: '八丈島に流されて50年。豪姫の実家の前田家から米や品物が送られ続けた。代官の宴で握り飯をもらい、家族のために持ち帰ったという逸話も残る。関ヶ原の大名で一番長く生きた。' },
    ],
    after: '八丈島へ流罪。84歳まで生き、関ヶ原の大名で最も長命だった。' },

  otani: { yomi: 'おおたに よしつぐ', born: 1559, died: 1600, fate: 1,
    catch: '負けると知りつつ友のために立った',
    ep: [
      { t: '茶碗の一件', tag: '逸話', b: '病で顔が崩れていた吉継が茶会で口を付けた茶碗を、皆が嫌がって飲むふりをした。三成だけがそれを平然と飲み干した。吉継はこの恩を忘れなかったという。' },
      { t: '「勝てない」と止めた', tag: '通説', b: '家康の会津攻めに加わる途中、三成に挙兵の計画を打ち明けられた。人望でも兵力でも家康に勝てないと何度も止めたが、三成の決意が変わらないと知ると、西軍に付いた。' },
      { t: '「三年の間に祟らん」', tag: '逸話', b: '小早川秀秋が裏切ると、吉継は「人面獣心なり。三年の間に祟りをなさん」と叫んで自害したという。秀秋は2年後に21歳で死に、祟りだと噂された。' },
    ],
    after: '小早川らの裏切りで隊が崩れ、自害。首は家臣が隠したと伝わる。' },

  yoshiharu: { yomi: 'おおたに よしはる', born: null, died: 1615, fate: 3,
    catch: '父の陣の前に立ち、15年後の大坂でも負ける側で戦った吉継の子',
    ep: [
      { t: '父の陣の前で', tag: '通説', b: '吉継の子。木下頼継とともに父の陣の前に布陣し、藤堂高虎・京極高知の大軍を相手に持ちこたえた。小早川らの寝返りで大谷隊が崩れると、戦場を逃れた。' },
      { t: '真田信繁の義兄弟', tag: '史実', b: '妹（吉継の娘）は真田信繁（幸村）の妻になっている。浪人となった吉治は、のちに大坂城で信繁と同じ豊臣方に加わった。' },
      { t: '父と同じ道', tag: '通説', b: '15年後の大坂夏の陣で、天王寺口の戦いで戦死したとされる。父と同じく、負けると分かっている側に付いて最後まで戦った。' },
    ],
    after: '浪人となり、1615年の大坂夏の陣で戦死。' },

  kinoshita: { yomi: 'きのした よりつぐ', born: null, died: 1600, fate: 3,
    catch: '吉継に前線を任された、娘婿とも甥とも伝わる若武者',
    ep: [
      { t: '吉継の身内', tag: '通説', b: '吉継の娘婿とも甥とも、養子ともいわれ、はっきりしない。越前に所領を持つ若い大名で、関ヶ原では吉治とともに大谷の陣の前面を受け持った。' },
      { t: '木下という姓', tag: 'うんちく', b: '木下は秀吉がもともと名乗っていた姓で、豊臣家の身内や近しい家臣にも与えられた。頼継がこの姓を名乗った理由にも諸説ある。' },
      { t: '早すぎる死', tag: '通説', b: '大谷隊が崩れると戦場を逃れたが、その年のうちに病で亡くなったとされる。' },
    ],
    after: '所領を失い、1600年のうちに病死したとされる。' },

  toda: { yomi: 'とだ かつしげ', born: null, died: 1600, fate: 1,
    catch: '敵の大名たちが首を見て泣いた、人望の将',
    ep: [
      { t: '吉継の隣で', tag: '通説', b: '越前・安居（あご）の城主。平塚為広とともに大谷の陣の南に布陣し、裏切った小早川・脇坂らの隊を食い止めようとした。' },
      { t: '敵が泣いた', tag: '逸話', b: '東軍の大名たちとも親しかった。首実検でその首を見た東軍の将たちは涙を流したという。' },
      { t: '最期の相手', tag: '通説', b: '討ち取ったのは、織田有楽斎の子・織田長孝の隊とされる。有楽斎はこの図鑑にも東軍として載っている。' },
    ],
    after: '関ヶ原で討死。' },

  tamehiro: { yomi: 'ひらつか ためひろ', born: null, died: 1600, fate: 1,
    catch: '敵の首に辞世を添えて吉継へ届け、そのあと討死した',
    ep: [
      { t: '戦場のすぐ東の城主', tag: 'うんちく', b: '美濃・垂井（たるい）の城主。垂井は関ヶ原の東隣の宿場で、為広にとっては自分の土地の目と鼻の先での戦いだった。' },
      { t: '首と歌を送る', tag: '逸話', b: '裏切った隊と戦って敵の首を取ると、それに「名のために捨つる命は惜しからじ」の歌を添えて吉継に届け、その後に討死した。吉継は「契りあらば六つの巷に待てしばし」と返したという。あの世の入り口で待っていてくれ、という意味である。' },
    ],
    after: '関ヶ原で討死。' },

  wakisaka: { yomi: 'わきさか やすはる', born: 1554, died: 1626, fate: 6,
    catch: '七本槍の一人、事前の約束で生き残った寝返り組',
    ep: [
      { t: '賤ヶ岳の七本槍', tag: '史実', b: '秀吉と柴田勝家の賤ヶ岳の戦いで槍働きをした7人の若武者の一人。福島正則・加藤清正・加藤嘉明らと並ぶ。' },
      { t: '敵将にもらった貂の皮', tag: '逸話', b: '若い頃、丹波の猛将・赤井直正に降伏を勧める使者に立った。直正は降らなかったが安治を気に入り、家宝の貂（てん）の皮を贈った。安治はそれを槍の鞘にして、脇坂家の印にしたと伝わる。' },
      { t: '寝返りの明暗', tag: '史実', b: '同じ日に寝返った4隊のうち、事前に藤堂高虎を通じて東軍と約束していた脇坂だけが領地を守り、のち伊予大洲へ移って加増された。約束のない寝返りは報われなかった。' },
    ],
    after: '所領安堵。のち伊予大洲5万石に加増転封。' },

  kutsuki: { yomi: 'くつき もとつな', born: 1549, died: 1632, fate: 4,
    catch: '昔、信長を逃がした山の領主',
    ep: [
      { t: '信長の命の恩人', tag: '史実', b: '30年前の金ヶ崎の退き口で、浅井長政の裏切りにあった信長が京へ逃げる時、朽木谷を通した。もし元綱が道をふさいでいたら、信長はここで終わっていた。' },
      { t: '山奥で生き残る', tag: '史実', b: '近江の山奥、朽木谷を何百年も守ってきた家。強い者に付き、谷を守る。関ヶ原でもそれを貫いた。' },
    ],
    after: '事前の約束がなかったため、領地を減らされた。84歳まで生きる。' },

  ogawa: { yomi: 'おがわ すけただ', born: null, died: 1601, fate: 3,
    catch: '寝返ったのに報われなかった男',
    ep: [
      { t: '最大の寝返り隊', tag: '史実', b: '寝返り4隊の中で一番多い2100を率い、大谷隊の側面を突いた。勝敗を決めた一手の一つである。' },
      { t: 'それでも改易', tag: '通説', b: '戦後、伊予の領地を取り上げられた。前もって東軍に通じていなかったからとも、息子が三成と親しかったからともいわれる。翌年に死去した。' },
    ],
    after: '改易。翌1601年に死去。' },

  akaza: { yomi: 'あかざ なおやす', born: null, died: 1606, fate: 3,
    catch: '寝返っても領地を失った、越前の小大名',
    ep: [
      { t: '裏切りの代償', tag: '史実', b: '小川と同じく、前もって約束をしていなかった。戦後、越前の領地2万石を取り上げられた。' },
      { t: '川に消える', tag: '逸話', b: 'のちに前田家に仕えたが、領内の大水を見回っている時に馬ごと川に流されて死んだと伝わる。' },
    ],
    after: '改易。のち前田家に仕え、1606年に水難で死去。' },

  kobayakawa: { yomi: 'こばやかわ ひであき', born: 1582, died: 1602, fate: 6,
    catch: '天下を決めた19歳、迷いの若殿',
    ep: [
      { t: '秀吉の跡取り候補', tag: '史実', b: '秀吉の正室ねねの甥。子のいない秀吉に養子にされ、一時は跡継ぎの候補だった。秀頼が生まれると小早川家に養子に出された。' },
      { t: '問い鉄砲', tag: '逸話', b: '昼になっても動かない秀秋にしびれを切らした家康が、松尾山に向けて鉄砲を撃たせた。驚いた秀秋はようやく大谷隊に攻めかかった、という有名な場面。ただし距離から見て作り話ではないかとも言われる。' },
      { t: '2年後の死', tag: '史実', b: '戦後、岡山55万石の大大名になったが、2年後に21歳で急死した。跡継ぎがなく小早川家は断絶。大谷吉継の祟りだという噂が立った。' },
    ],
    after: '岡山55万石に加増されるが、2年後に21歳で死去。家は断絶。' },

  mori: { yomi: 'もうり ひでもと', born: 1579, died: 1650, fate: 4,
    catch: '「宰相殿の空弁当」',
    ep: [
      { t: '弁当を食べています', tag: '逸話', b: '南宮山に1万6千の大軍を置きながら、前に陣取った吉川広家が道をふさいで動けなかった。催促に来た長宗我部らの使者に「いま兵に弁当を食べさせている」と答えて時間を稼いだ。「宰相殿の空弁当」と笑われた。' },
      { t: '戦わずして負ける', tag: '史実', b: '毛利本家は西軍の総大将を引き受けていたため、戦わなかったのに120万石から37万石に減らされた。秀元はその中の長府の藩主となった。' },
    ],
    after: '毛利家は減封。秀元は長府藩の初代藩主に。' },

  kikkawa: { yomi: 'きっかわ ひろいえ', born: 1561, died: 1625, fate: 4,
    catch: '家を守るため、味方の大軍を止めた',
    ep: [
      { t: '動かない約束', tag: '史実', b: '黒田長政を通じて家康と密約を結び、毛利勢を動かさないかわりに毛利家の領地を守ってもらう約束をした。南宮山の大軍が一歩も動かなかったのはこのため。' },
      { t: '約束を破られる', tag: '史実', b: 'ところが戦後、家康は「毛利は総大将だった」として領地を全部取り上げようとした。広家は自分にくれると言われた領地を辞退し、本家を残してほしいと嘆願した。毛利家は37万石で生き残った。' },
      { t: '長州の嫌われ者', tag: 'うんちく', b: '大きく領地を減らされた長州では、広家は長く「主家を売った男」と見られた。その長州が260年後に徳川を倒す。' },
    ],
    after: '岩国に3万石で入る。毛利本家は37万石に減らされながら存続。' },

  ankokuji: { yomi: 'あんこくじ えけい', born: 1539, died: 1600, fate: 0,
    catch: '信長の最期を予言した外交僧',
    ep: [
      { t: '「高転びにあおのけに」', tag: '史実', b: '信長が絶頂だった1573年、恵瓊は手紙に「信長の世は3年、5年は持つだろうが、そのうち高転びにあおのけに転ぶだろう。藤吉郎（秀吉）はなかなかの者だ」と書いた。9年後、本能寺の変が起きた。' },
      { t: '僧なのに大名', tag: '史実', b: '毛利家の外交僧として秀吉との講和をまとめ、秀吉に気に入られて伊予に領地をもらった。お坊さんでありながら大名でもあった。' },
    ],
    after: '京の六条河原で三成・行長とともに斬首。' },

  natsuka: { yomi: 'なつか まさいえ', born: null, died: 1600, fate: 1,
    catch: '豊臣家の金庫番',
    ep: [
      { t: '算盤の名人', tag: '史実', b: '計算が得意で、豊臣家の財政や太閤検地、兵糧の手配をまかされた五奉行の一人。数十万の兵を朝鮮へ送る兵站を回した裏方である。' },
      { t: 'だまされて自害', tag: '通説', b: '戦わずに近江水口の城へ戻ったが、東軍の池田長吉に「領地は守ってやる」と誘い出されて捕らえられ、自害させられた。' },
    ],
    after: '居城に戻ったが誘い出され、自害。' },

  chosokabe: { yomi: 'ちょうそかべ もりちか', born: 1575, died: 1615, fate: 3,
    catch: '戦えずに国を失い、寺子屋の師匠から再起した',
    ep: [
      { t: '使者が間に合わず', tag: '逸話', b: 'はじめは家康に付くつもりで使者を送ったが、途中の関所で止められて届かなかった。行き場を失って西軍に加わったという。' },
      { t: '一度も戦えず', tag: '史実', b: '南宮山の毛利勢のさらに後ろに陣取ったため、前がふさがって一度も戦わずに終わった。戦後は土佐一国を没収された。' },
      { t: '寺子屋の先生', tag: '逸話', b: '京で子どもに読み書きを教えて暮らしたと伝わる。15年後、大坂の陣で旧臣を集めて豊臣方で戦い、敗れて斬首された。' },
    ],
    after: '土佐を没収。大坂の陣で再起して敗れ、斬首。' },

  ieyasu: { yomi: 'とくがわ いえやす', born: 1543, died: 1616, fate: 6,
    catch: '待ちに待った天下人',
    ep: [
      { t: '爪をかむ癖', tag: '逸話', b: '関ヶ原の朝、小早川がなかなか動かないのにいらだち、しきりに指の爪をかんでいたという。家康はいらいらすると爪をかむ癖があったと伝わる。' },
      { t: '息子が来ない', tag: '史実', b: '徳川の主力3万8千は、息子の秀忠が率いて中山道を進んでいた。ところが上田城の真田昌幸に足止めされ、決戦に間に合わなかった。家康は譜代の兵が少ないまま戦うことになった。' },
      { t: '勝って兜の緒を締めよ', tag: '逸話', b: '勝った後に兜をかぶり直し、「勝って兜の緒を締めよ」と言ったとされる。北条氏綱の遺訓にも見える、油断するなという戒めである。' },
    ],
    after: '3年後に征夷大将軍となり江戸幕府を開く。75歳で死去。' },

  fukushima: { yomi: 'ふくしま まさのり', born: 1561, died: 1624, fate: 6,
    catch: '三成嫌いの猛将、酒と喧嘩の人',
    ep: [
      { t: '先陣を盗まれる', tag: '通説', b: '先鋒の名誉は福島隊と決まっていた。ところが井伊直政が「物見（偵察）だ」と言って隊の前を通り抜け、先に鉄砲を撃った。福島は激怒したが、すぐに宇喜多隊との激戦に飛び込んだ。' },
      { t: '名槍を飲み取られる', tag: '逸話', b: '酒の席で黒田家の母里友信に「大杯を飲み干したら何でもやる」と言い、本当に飲まれて名槍「日本号」を取られた。これが民謡「黒田節」になった。' },
      { t: '城の修理で改易', tag: '史実', b: '戦後は広島49万石の大大名になった。しかし大雨で壊れた城を幕府に無断で修理したとして、のちに領地を取り上げられた。' },
    ],
    after: '広島49万石に加増。のち改易され、信濃の小領で没する。' },

  ii: { yomi: 'いい なおまさ', born: 1561, died: 1602, fate: 6,
    catch: '赤備えの若き猛将、抜け駆けの張本人',
    ep: [
      { t: '赤備えを継ぐ', tag: '史実', b: '武田家が滅んだ後、家康は武田の旧臣を直政に預けた。武田の精鋭「赤備え」にならい、井伊隊は具足も旗も赤一色にした。「井伊の赤鬼」と恐れられた。' },
      { t: '抜け駆け', tag: '通説', b: '家康の四男・忠吉を連れて「物見」と称し福島隊の前に出て、先に戦いを始めた。徳川の手で口火を切る、という家康の意を汲んだとされる。' },
      { t: '島津の銃弾', tag: '史実', b: '島津の退き口を追っていて鉄砲で撃たれ、落馬した。この傷がもとで、2年後に42歳で亡くなった。' },
    ],
    after: '近江佐和山18万石。関ヶ原の傷がもとで2年後に死去。' },

  tadayoshi: { yomi: 'まつだいら ただよし', born: 1580, died: 1607, fate: 6,
    catch: '家康の四男、21歳の晴れ舞台',
    ep: [
      { t: '舅が付き添い', tag: '史実', b: '井伊直政の娘を妻にしていた。直政は若い婿殿を連れて最前線へ出た。徳川の血を引く者に手柄を立てさせたい、という家康の思いもあった。' },
      { t: '島津と斬り結ぶ', tag: '史実', b: '島津の退き口を追い、自ら敵と組み合って負傷した。' },
      { t: '早すぎる死', tag: '史実', b: '戦後、尾張清洲52万石を与えられたが、7年後に28歳で病死した。関ヶ原の傷が影響したともいわれる。' },
    ],
    after: '尾張清洲52万石。7年後に28歳で病死。' },

  honda: { yomi: 'ほんだ ただかつ', born: 1548, died: 1610, fate: 6,
    catch: '57戦してかすり傷ひとつなし',
    ep: [
      { t: '無傷の伝説', tag: '逸話', b: '生涯57度の合戦に出て、一度も傷を負わなかったという。晩年、小刀で自分の持ち物に名を彫っていて指を切り、「本多忠勝も傷を負ったら終わりだ」と言って、数日後に亡くなったという話もある。' },
      { t: 'トンボが斬れる槍', tag: '逸話', b: '愛用の槍「蜻蛉切（とんぼきり）」は、穂先にとまったトンボが二つに斬れたことからその名が付いたという。天下三名槍の一つ。' },
      { t: '「家康に過ぎたるもの」', tag: '逸話', b: '若い頃の一言坂の戦いで殿（しんがり）を見事につとめ、武田方から「家康に過ぎたるもの二つあり、唐の頭に本多平八」とたたえられた。三成の島左近と対になる歌である。' },
    ],
    after: '伊勢桑名10万石。63歳で死去。' },

  kuroda: { yomi: 'くろだ ながまさ', born: 1568, died: 1623, fate: 6,
    catch: '関ヶ原の陰の主役、裏切りの仕掛け人',
    ep: [
      { t: '殺されかけた少年', tag: '史実', b: '11歳の頃、父の官兵衛が荒木村重に捕らわれ、信長は裏切ったと思い込んで人質の長政を殺せと命じた。竹中半兵衛がひそかにかくまって命を救った。' },
      { t: '寝返りを仕掛ける', tag: '史実', b: '小早川秀秋と吉川広家の両方に働きかけ、裏切りと静観の約束を取り付けた。関ヶ原の勝ちは戦う前にほぼ決まっていた。その仕掛け人が長政である。' },
      { t: '「左手は何をしていた」', tag: '逸話', b: '戦後、家康に右手を取って感謝されたと父の官兵衛に報告した。官兵衛は「その時、お前の左の手は何をしていた」と言ったという。空いた手で家康を刺せば天下が取れたのに、という意味である。' },
    ],
    after: '筑前福岡52万石に加増。' },

  takenaka: { yomi: 'たけなか しげかど', born: 1573, died: 1631, fate: 5,
    catch: '天才軍師・半兵衛の息子、関ヶ原の地元領主',
    ep: [
      { t: '父が救った命', tag: '史実', b: '父の竹中半兵衛は、信長に殺されかけた黒田長政を自分の城にかくまった。関ヶ原で重門が長政の隣に陣を張ったのは、その縁による。' },
      { t: '自分の庭で戦う', tag: '史実', b: '関ヶ原の一帯は竹中家の領地だった。地元の地理に誰よりも詳しかった。' },
      { t: '秀吉の伝記を書く', tag: 'うんちく', b: '秀吉の一代記『豊鑑（とよかがみ）』を書いた。秀吉に仕えた父のことを知る人が書いた、貴重な記録である。' },
    ],
    after: '美濃岩手の領地を安堵され、旗本として続いた。' },

  hosokawa: { yomi: 'ほそかわ ただおき', born: 1563, died: 1646, fate: 6,
    catch: '妻ガラシャを失った、短気な文化人',
    ep: [
      { t: 'ガラシャの死', tag: '史実', b: '三成が挙兵すると、大坂にいた大名の妻子を人質に取ろうとした。忠興の妻ガラシャはこれを拒み、家臣に命じて自らの命を絶たせた。屋敷は燃え、忠興は三成を深く憎んだ。' },
      { t: '刀の名は「歌仙」', tag: '逸話', b: 'とても気が短く、無礼を働いた家臣36人を斬った刀に、三十六歌仙にちなんで「歌仙兼定」と名を付けたという。' },
      { t: '茶の湯の名人', tag: '史実', b: '一方で、千利休の高弟「利休七哲」の一人に数えられる一流の茶人でもあった。83歳まで生きた。' },
    ],
    after: '豊前小倉40万石に加増。子孫は熊本54万石。' },

  kato: { yomi: 'かとう よしあき', born: 1563, died: 1631, fate: 6,
    catch: '七本槍、皿を割った名君',
    ep: [
      { t: '残りの皿も割る', tag: '逸話', b: '家臣が自慢の南蛮渡りの皿10枚組の1枚を割ってしまった。嘉明は残りの9枚を自分で全部割り、「揃いの1枚が欠けたら、残りを見るたびに家臣を責めたくなる」と言ったという。' },
      { t: '七本槍の一人', tag: '史実', b: '賤ヶ岳の七本槍の一人。のちに水軍を率い、朝鮮出兵でも海で戦った。' },
    ],
    after: '伊予松山20万石。のち会津40万石。' },

  tanaka: { yomi: 'たなか よしまさ', born: 1548, died: 1609, fate: 6,
    catch: '三成を捕らえ、そして丁重に扱った男',
    ep: [
      { t: '三成を捕らえる', tag: '史実', b: '伊吹山中に逃れた三成を、田中の兵が見つけて捕らえた。二人は同じ近江の出で、昔から顔見知りだった。' },
      { t: 'ニラ粥', tag: '逸話', b: '腹をこわしていた三成に粥を食べさせ、手厚くもてなしたという。三成は吉政に礼を言ったとされる。' },
      { t: '柳川の町づくり', tag: '史実', b: '戦後、筑後一国32万石を得て、柳川に掘割（水路）を巡らせた。今の「川下りの町」柳川の礎である。' },
    ],
    after: '筑後柳川32万石。' },

  tsutsui: { yomi: 'つつい さだつぐ', born: 1562, died: 1615, fate: 5,
    catch: '「洞ヶ峠」の筒井家の跡取り',
    ep: [
      { t: '洞ヶ峠', tag: 'うんちく', b: '養父の筒井順慶は、山崎の戦いで秀吉と光秀のどちらに付くか洞ヶ峠で様子を見た、と言われた（実際は早くに秀吉方に付いた）。日和見を「洞ヶ峠を決め込む」と言うのはここから。' },
      { t: '最後は切腹', tag: '史実', b: '関ヶ原では東軍で戦ったが、8年後に家中の乱れを理由に改易された。大坂の陣で豊臣方に通じたと疑われ、切腹させられた。' },
    ],
    after: '伊賀上野を安堵されたが、のち改易・切腹。' },

  ikoma: { yomi: 'いこま かずまさ', born: 1555, died: 1610, fate: 6,
    catch: '父は西、子は東。家を割って残した',
    ep: [
      { t: '親子で東西に', tag: '史実', b: '父の親正は西軍に付き、子の一正は東軍に付いた。どちらが勝っても家が残るように、という戦国の知恵。戦後、一正の働きで讃岐の生駒家は守られた。' },
      { t: '高松の城', tag: 'うんちく', b: '父の親正が築いた高松城は、堀に海水を引き入れた海城。今も堀で鯛が泳いでいる。' },
    ],
    after: '讃岐高松17万石を安堵・加増。' },

  kanamori: { yomi: 'かなもり ながちか', born: 1524, died: 1608, fate: 6,
    catch: '77歳、信長の時代から戦い続けた古強者',
    ep: [
      { t: '信長の一字', tag: '史実', b: '信長に仕え、その「長」の字をもらって長近と名乗った。桶狭間の頃から戦場にいた、関ヶ原では一番の年長組。' },
      { t: '飛騨の小京都', tag: '史実', b: '飛騨高山の城と町を造った。京に似せた碁盤目の町並みが、今の「飛騨の小京都」高山の始まりである。' },
      { t: '茶人の家', tag: 'うんちく', b: '茶の湯を好み、養子の可重、孫の宗和も茶人として名を残した。宗和の茶は「姫宗和」と呼ばれた。' },
    ],
    after: '加増を受け、85歳で死去。' },

  furuta: { yomi: 'ふるた しげかつ', born: 1560, died: 1606, fate: 6,
    catch: '「へうげもの」の織部とは別人の古田さん',
    ep: [
      { t: '名前でよく間違われる', tag: 'うんちく', b: '同じ頃に茶人の古田織部（重然）がいて、よく混同される。重勝は伊勢松坂の大名で、織部とは別の家である。' },
    ],
    after: '伊勢松坂5万5千石に加増。' },

  oda: { yomi: 'おだ うらく', born: 1547, died: 1621, fate: 6,
    catch: '信長の弟、逃げ上手の茶人',
    ep: [
      { t: '本能寺から逃げる', tag: '逸話', b: '本能寺の変の時、信長の嫡男・信忠と同じ二条御所にいた。信忠は自害したが、有楽はうまく抜け出した。「織田の源五は人ではないよ」と京の落書きで皮肉られた。' },
      { t: '有楽町', tag: 'うんちく', b: '東京の有楽町は、有楽の屋敷があったことに由来するという説がある（異説もある）。' },
      { t: '国宝の茶室', tag: '史実', b: '晩年は京で茶に生き、建てた茶室「如庵」は国宝になっている。' },
    ],
    after: '大和に3万石を得る。晩年は茶人として過ごした。' },

  todo: { yomi: 'とうどう たかとら', born: 1556, died: 1630, fate: 6,
    catch: '主君を7度替えた築城の天才',
    ep: [
      { t: '七度主君を替えよ', tag: '逸話', b: '浅井、阿閉、磯野、織田信澄、羽柴秀長……と主君を次々替えた。「武士たる者、七度主君を替えねば武士とは言えぬ」と言ったと伝わる。' },
      { t: '190cmの巨漢', tag: '逸話', b: '身の丈は六尺二寸（約190cm）あったという。体中に傷があり、指は何本も欠けていた。' },
      { t: '城を造れば名城', tag: '史実', b: '宇和島城、今治城、伊賀上野城、津城などを築いた。高い石垣と広い堀は、のちの城造りの手本になった。' },
    ],
    after: '伊予今治20万石に加増。のち伊勢津へ。' },

  kyogoku: { yomi: 'きょうごく たかとも', born: 1572, died: 1622, fate: 6,
    catch: '兄は「蛍大名」、弟は関ヶ原で',
    ep: [
      { t: '兄の籠城', tag: '史実', b: '兄の京極高次は大津城に籠もり、西軍1万5千を引きつけた。城は関ヶ原の当日に落ちたが、その大軍は決戦に間に合わなかった。' },
      { t: '蛍大名', tag: 'うんちく', b: '高次は姉妹が秀吉の側室、妻が淀殿の妹（初）だったため「女の光で出世した蛍大名」と陰口をたたかれた。大津の籠城で汚名を返上した。' },
    ],
    after: '丹後12万石に加増。' },

  terazawa: { yomi: 'てらざわ ひろたか', born: 1563, died: 1633, fate: 6,
    catch: '唐津の殿様、島原の乱の種',
    ep: [
      { t: '唐津城', tag: '史実', b: '肥前唐津の城と町を造り、海から吹く風を防ぐ松原（今の虹の松原）を植えた。' },
      { t: '天草の悲劇', tag: '史実', b: '戦後、天草も領地に加えられた。息子の代に重い年貢やキリシタンへの弾圧が重なって島原・天草一揆が起き、寺沢家は天草を取り上げられ、のち断絶した。' },
    ],
    after: '天草4万石を加増。息子の代に島原の乱が起き、のち断絶。' },

  ikeda: { yomi: 'いけだ てるまさ', born: 1565, died: 1613, fate: 6,
    catch: '父の仇の娘婿になり、白鷺城を建てた',
    ep: [
      { t: '父の仇の娘を妻に', tag: '史実', b: '小牧・長久手の戦いで、父の恒興と兄の元助を家康軍に討たれた。それでも家康の娘の督姫を妻に迎え、徳川の親族となった。' },
      { t: '白鷺城', tag: '史実', b: '戦後、播磨52万石を与えられ、姫路城を今の姿に大改修した。白い漆喰の天守は「白鷺城」と呼ばれ、世界遺産になっている。' },
    ],
    after: '播磨姫路52万石。「西国将軍」と呼ばれた。' },

  asano: { yomi: 'あさの よしなが', born: 1576, died: 1613, fate: 6,
    catch: '朝鮮で地獄の籠城を耐えた若殿',
    ep: [
      { t: '蔚山城の籠城', tag: '史実', b: '朝鮮出兵の時、加藤清正とともに蔚山城で明・朝鮮の大軍に囲まれた。水も食料もなく、紙や壁土まで口にして耐えたという。' },
      { t: '父は五奉行', tag: '史実', b: '父の長政は豊臣家の五奉行の一人だったが、三成と対立して家康側に付いた。' },
      { t: '赤穂浪士の本家', tag: 'うんちく', b: '浅野家は広島の大名として明治まで続いた。忠臣蔵で知られる赤穂の浅野家は、その分家である。' },
    ],
    after: '紀伊和歌山37万石に加増。' },

  yamauchi: { yomi: 'やまうち かずとよ', born: 1545, died: 1605, fate: 6,
    catch: '妻のへそくりと、一言で国持ち大名',
    ep: [
      { t: '妻の10両', tag: '逸話', b: '貧しかった頃、妻の千代が嫁入りの時に持たされた10両を出して名馬を買わせた。信長の馬揃えでその馬が目に留まり、出世のきっかけになったという。' },
      { t: '城を差し上げます', tag: '通説', b: '会津攻めの途中、小山での軍議で「掛川城を家康様にお渡しする」と真っ先に申し出た。東海道の諸大名がこれに続いた。実はこの案、堀尾忠氏が考えていたのを先に言ってしまったとも伝わる。' },
      { t: '上士と下士', tag: 'うんちく', b: '土佐一国をもらったが、長宗我部の旧臣は抵抗した。山内家は家臣と旧臣を「上士」「下士」に分けた。この身分差が、坂本龍馬ら下士の志士を生むことになった。' },
    ],
    after: '戦場での手柄はほぼなかったが、土佐一国20万石を得る。' },

  arima: { yomi: 'ありま とようじ', born: 1569, died: 1642, fate: 6,
    catch: '有馬記念の名のもと',
    ep: [
      { t: '南宮山の見張り', tag: '史実', b: '山内一豊らとともに、南宮山の毛利勢が降りてこないか見張る役だった。毛利は最後まで動かず、戦うことはなかった。' },
      { t: '久留米の殿様', tag: '史実', b: 'のちに筑後久留米21万石の大名となり、子孫は明治まで続いた。久留米の水天宮を江戸の屋敷に分けたのが、今の東京・日本橋の水天宮である。' },
      { t: '有馬記念', tag: 'うんちく', b: '競馬の「有馬記念」は、この久留米有馬家の当主で、日本中央競馬会の理事長だった有馬頼寧にちなむ。' },
    ],
    after: '丹波福知山6万石に加増。のち久留米21万石。' },
};

// 武将図鑑：顔と能力の一覧 → クリックで一人ずつの読み物

const ZK_SIDE = { W: '西軍', E: '東軍' };
const zkEsc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const zkAge = (z) => (z.born ? 1600 - z.born + 1 : null);
const zkAfter = (z) => (z.died ? z.died - 1600 : null);
const zkTotal = (id) => (officerRatings[id] || []).reduce((a, b) => a + b, 0);

// 並べ替え：key は値を返す（null は末尾）、show は札に大きく出す文字
const ZK_SORTS = [
  { id: 'total', label: '総合', key: (d) => zkTotal(d.id), show: (d) => zkTotal(d.id), lead: '総合' },
  ...officerTraits.map((t, i) => ({ id: 't' + i, label: t, key: (d) => officerRatings[d.id]?.[i], show: (d) => officerRatings[d.id]?.[i], lead: t })),
  { id: 'n', label: '兵数', key: (d) => d.n, show: (d) => d.n.toLocaleString(), lead: '兵', tail: '人' },
  { id: 'young', label: '若い順', key: (d) => { const a = zkAge(ZUKAN[d.id]); return a == null ? null : -a; }, show: (d) => zkAge(ZUKAN[d.id]) ?? '?', tail: '歳' },
  { id: 'old', label: '年長順', key: (d) => zkAge(ZUKAN[d.id]), show: (d) => zkAge(ZUKAN[d.id]) ?? '?', tail: '歳' },
  { id: 'life', label: 'その後の人生', key: (d) => zkAfter(ZUKAN[d.id]), show: (d) => { const y = zkAfter(ZUKAN[d.id]); return y == null ? '?' : y === 0 ? 'この年に没' : 'あと' + y + '年'; }, lead: '関ヶ原の後' },
  { id: 'fate', label: '戦後の明暗', key: (d) => ZUKAN[d.id].fate * 1000 + zkTotal(d.id), show: (d) => FATE[ZUKAN[d.id].fate], lead: '戦後' },
];
const ZK_FILTERS = [
  { id: 'all', label: '全員', f: () => true },
  { id: 'W', label: '西軍', f: (d) => d.side === 'W' },
  { id: 'E', label: '東軍', f: (d) => d.side === 'E' },
  { id: 'betray', label: '寝返り', f: (d) => d.betray },
  { id: 'idle', label: '戦わず', f: (d) => d.idle },
  { id: 'dead', label: '関ヶ原で散る', f: (d) => ZUKAN[d.id].fate <= 1 },
];

const zkRatingRows = (id) => {
  const s = officerRatings[id];
  return officerTraits.map((t, i) => `<div class="rating"><span>${t}</span><i aria-hidden="true"><u style="width:${s[i]}%"></u></i><b>${s[i]}</b></div>`).join('');
};

function initZukan({ units, onOpen, onClose, onHome }) {
  // 合同隊は一人ずつの項目に分ける。unit は戦場の部隊 id
  const list = units.flatMap((d) => (ZK_PEOPLE[d.id] ?? [{}]).map((p) => ({ ...d, ...p, unit: d.id, unitName: ZK_PEOPLE[d.id] ? d.name : null })))
    .filter((d) => ZUKAN[d.id] && officerRatings[d.id]);
  const root = document.createElement('div');
  root.id = 'zukan';
  root.hidden = true;
  root.tabIndex = -1;
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-label', '武将図鑑');
  root.innerHTML = `<div class="zk-head">
      <h2>武将図鑑 <small>関ヶ原に集った${list.length}人</small></h2>
      <div class="zk-row"><span>並べ替え</span><div class="zk-chips" data-k="sort">${ZK_SORTS.map((s) => `<button data-v="${s.id}">${s.label}</button>`).join('')}</div></div>
      <div class="zk-row"><span>しぼりこみ</span><div class="zk-chips" data-k="filter">${ZK_FILTERS.map((s) => `<button data-v="${s.id}">${s.label}</button>`).join('')}</div></div>
      <span class="zk-homes" hidden><button class="zk-back">結果へ戻る</button><button class="zk-home">タイトルへ戻る</button></span>
      <button class="zk-x" title="閉じる (Esc)">×</button>
    </div>
    <div class="zk-grid"></div>
    <p class="zk-note">能力値はゲーム独自の評価。肖像は想像図です。顔や装いの資料が乏しい人物は、同時代の服装や具足を参考に描いています。</p>
    <div class="zk-pop" hidden><article></article></div>`;
  document.body.appendChild(root);
  const grid = root.querySelector('.zk-grid'), pop = root.querySelector('.zk-pop'), art = pop.querySelector('article');
  const st = { sort: 'total', filter: 'all', order: [], cur: null };

  function render() {
    const S = ZK_SORTS.find((s) => s.id === st.sort), F = ZK_FILTERS.find((f) => f.id === st.filter);
    const rows = list.filter(F.f).map((d) => ({ d, k: S.key(d) }));
    rows.sort((a, b) => (a.k == null) - (b.k == null) || (b.k ?? 0) - (a.k ?? 0) || zkTotal(b.d.id) - zkTotal(a.d.id));
    st.order = rows.map((r) => r.d);
    root.querySelectorAll('.zk-chips button').forEach((b) => b.classList.toggle('on', st[b.parentElement.dataset.k] === b.dataset.v));
    grid.innerHTML = rows.map(({ d }, i) => {
      const z = ZUKAN[d.id];
      const val = S.show(d);
      return `<button class="zk-card ${d.side}" data-id="${d.id}">
        <span class="zk-face">${officerPortraitHTML(d, true)}<i class="sd ${d.side}">${d.side === 'W' ? '西' : '東'}</i><em>${i + 1}</em>
          ${d.betray ? '<i class="zk-tag b">寝返り</i>' : d.idle ? '<i class="zk-tag i">戦わず</i>' : z.fate <= 1 ? '<i class="zk-tag d">散る</i>' : ''}</span>
        <span class="zk-body"><b>${zkEsc(d.name)}</b><small>${zkEsc(z.catch)}</small>
          <span class="zk-val">${S.lead ? `<span>${S.lead}</span>` : ''}<strong${S.id === 'fate' ? ` class="zk-fate f${z.fate}"` : ''}>${zkEsc(val)}</strong>${S.tail ? `<span>${S.tail}</span>` : ''}</span>
          <span class="zk-mini">${officerRatings[d.id].map((v, j) => `<i class="${S.id === 't' + j ? 'on' : ''}">${officerTraits[j]}<b>${v}</b></i>`).join('')}</span></span>
      </button>`;
    }).join('') || '<p class="zk-empty">該当する武将はいません。</p>';
  }

  function show(id) {
    const d = list.find((u) => u.id === id); if (!d) return;
    const z = ZUKAN[id], a = zkAge(z);
    st.cur = id;
    const idx = st.order.findIndex((u) => u.id === id);
    const prev = st.order[(idx - 1 + st.order.length) % st.order.length], next = st.order[(idx + 1) % st.order.length];
    const life = `${z.born ?? '?'}〜${z.died ?? '?'}`;
    art.className = d.side;
    art.tabIndex = -1;
    art.innerHTML = `<button class="zk-x" title="閉じる">×</button>
      <div class="zk-left">
        ${officerPortraitHTML(d)}
        <div class="ratings">${zkRatingRows(id)}</div>
        <dl>
          <dt>陣営</dt><dd>${ZK_SIDE[d.side]}${d.betray ? '（合戦中に寝返り）' : d.idle ? '（戦わず）' : ''}</dd>
          <dt>生没年</dt><dd>${life}</dd>
          <dt>関ヶ原で</dt><dd>${a ? a + '歳（数え）' : '年齢不詳'}</dd>
          <dt>兵数</dt><dd>${d.n.toLocaleString()}（${d.unitName ? zkEsc(d.unitName) + '隊として・' : ''}通説）</dd>
          <dt>陣所</dt><dd>${zkEsc(d.place)}</dd>
          <dt>戦後</dt><dd><i class="zk-fate f${z.fate}">${FATE[z.fate]}</i></dd>
        </dl>
      </div>
      <div class="zk-right">
        <p class="zk-yomi">${zkEsc(z.yomi)}</p>
        <h3>${zkEsc(d.name)}</h3>
        <p class="zk-catch">${zkEsc(z.catch)}</p>
        ${z.ep.map((e) => `<section><h4><i class="tag tag-${e.tag}">${e.tag}</i>${zkEsc(e.t)}</h4><p>${zkEsc(e.b)}</p></section>`).join('')}
        <section class="zk-after"><h4>その後</h4><p>${zkEsc(z.after)}</p></section>
        <div class="zk-nav">
          <button data-go="${prev.id}">← ${zkEsc(prev.name)}</button>
          <button data-go="${next.id}">${zkEsc(next.name)} →</button>
        </div>
      </div>`;
    pop.hidden = false;
    art.scrollTop = 0;
    art.querySelector('.zk-x').onclick = () => hidePop();
    art.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => show(b.dataset.go); });
    art.focus?.();
  }
  function hidePop() { pop.hidden = true; st.cur = null; (grid.querySelector(`[data-id="${CSS.escape(st.lastId ?? '')}"]`) ?? root).focus(); } // 焦点を図鑑の中に残し、続けて Esc で閉じられるようにする

  root.querySelectorAll('.zk-chips button').forEach((b) => {
    b.onclick = () => { st[b.parentElement.dataset.k] = b.dataset.v; render(); };
  });
  grid.onclick = (e) => { const c = e.target.closest('.zk-card'); if (c) { st.lastId = c.dataset.id; show(c.dataset.id); } };
  pop.onclick = (e) => { if (e.target === pop) hidePop(); };
  root.querySelector('.zk-head .zk-x').onclick = () => close();
  const home = root.querySelector('.zk-homes'); home.children[0].onclick = () => close(); home.children[1].onclick = () => { shut(); onHome?.(); };
  root.addEventListener('keydown', (e) => {
    e.stopPropagation(); // 図鑑を開いている間は戦場の操作キー（WASD・スペース）を止める
    if (e.key === 'Escape') { if (!pop.hidden) hidePop(); else close(); }
    else if (!pop.hidden && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      const i = st.order.findIndex((u) => u.id === st.cur);
      if (i >= 0) show(st.order[(i + (e.key === 'ArrowRight' ? 1 : -1) + st.order.length) % st.order.length].id);
    }
  });

  // fromEnd＝合戦の結果から開いた時。結果の一枚絵にも、タイトルにも戻れる
  function open(id, fromEnd = false) {
    onOpen?.();
    home.hidden = !fromEnd;
    render();
    root.hidden = false;
    root.focus();
    if (id) show(st.lastId = ZK_PEOPLE[id]?.[0].id ?? id); // 部隊 id で開かれたら一人目を見せる
  }
  function shut() { pop.hidden = true; root.hidden = true; }
  function close() { shut(); onClose?.(); }
  return { open, close };
}

