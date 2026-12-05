// 大きな隊の配置・能力・初動を、観戦画面と比較試験で共有する。
import { battle } from './labcore.js';

const ELITE = { training: .88, command: .86, valour: .86, baseMood: .93 };

function coalition(waitUntil) {
  return [0, 1].map(side => [
    { name: '先陣', n: 400 },
    { name: '後詰', n: 300, at: [-180, 145], waitUntil: side ? 14 : waitUntil },
  ]);
}

function camp(assemblyTime) {
  return [
    [{ name: '先手', n: 600 }],
    [{ name: '先陣', n: 350 }, { name: '本隊', n: 450, at: [-200, 130], waitUntil: assemblyTime }],
  ];
}

export const FIELD_PRESETS = {
  // 大きな隊（国マップの規模）
  big: { compare: 'wearyMarch', group: 'big', name: '500対500', text: '槍の横隊どうし。両方が攻める', units: [[{ n: 500 }], [{ n: 500 }]] },
  bigElite: { group: 'big', name: '500対500・朱が精鋭', text: '同数で、朱は練度・士気・指揮が高い', units: [[{ n: 500 }], [{ n: 500, elite: true }]] },
  outnumber: { group: 'big', name: '倍の敵', text: '蒼500が待ち、朱1000が攻める', units: [[{ n: 500, stay: true }], [{ n: 1000 }]] },
  envelop: { group: 'big', name: '三方から囲まれる', text: '蒼450が待つ。朱は正面と両脇の3隊', units: [[{ n: 450, stay: true }], [{ n: 450 }, { n: 300, at: [80, -330] }, { n: 300, at: [80, 330] }]] },
  flank: { group: 'big', name: '側面を突く', text: '正面の押し合いに、朱の別働隊が横から', units: [[{ n: 500 }], [{ n: 500, stay: true }, { n: 250, at: [40, 450] }]] },
  bigCav: { group: 'big', name: '騎馬150 vs 槍500', text: '朱の騎馬が楔形で突っ込み、整列して再突撃する', units: [[{ n: 500, stay: true }], [{ n: 150, type: 'horse', at: [250, 0] }]] },
  bigGuns: { group: 'big', name: '鉄砲と槍 vs 槍', text: '蒼は鉄砲150と槍400、朱は槍600', units: [[{ n: 150, type: 'gun', at: [30, -220] }, { n: 400 }], [{ n: 600 }]] },
  ancient: { group: 'era', name: '古代・平原の会戦', text: '各軍二隊、合計1400人。同じ練度の歩兵が横に並ぶ', units: [0, 1].map(() => [{ name: '北の隊', n: 350, at: [0, -140] }, { name: '南の隊', n: 350, at: [0, 140] }]) },
  wearyMarch: { compare: 'big', group: 'era', name: '中世・長い行軍のあと', text: '歩兵500対500。蒼だけが長い行軍で疲れて到着する', units: [[{ n: 500, fatigue: .72 }], [{ n: 500 }]] },
  okehazamaReady: { compare: 'okehazama', group: 'era', name: '桶狭間見立て・本隊が揃う', text: '蒼600に対し、朱の先陣350と本隊450が初めから動く', units: camp(0) },
  okehazama: { compare: 'okehazamaReady', group: 'era', name: '桶狭間見立て・準備の差', text: '同じ600対800。朱の本隊450がまだ集結を待っている', units: camp(36) },
  sekigaharaEarly: { compare: 'sekigaharaLate', group: 'era', name: '関ケ原見立て・後詰が応じる', text: '両軍とも先陣400・後詰300。双方の後詰が同じ時刻に動く', units: coalition(14) },
  sekigaharaLate: { compare: 'sekigaharaEarly', group: 'era', name: '関ケ原見立て・後詰が待つ', text: '同じ配置で、蒼の後詰だけが長く様子を見る', units: coalition(46) },
  relief: { group: 'era', name: '近代の演習・交代の隊', text: '両軍の先陣は疲労。後詰は同時に出るが、朱の後詰だけが休養済み', units: [0, 1].map(side => [
    { name: '先陣', n: 350, fatigue: .55 },
    { name: '交代隊', n: 350, fatigue: side ? 0 : .72, at: [-135, 135], waitUntil: 8 },
  ]) },
};

export function fieldBattle(preset, scale = 1, seed = 13057) {
  const FW = 2600, FH = 1800;
  const sim = battle('custom', {}, { W: FW, H: FH, seed, injuryScale: 0.45 });
  // 大きな隊：中心から左右へ 170px（34m）ずつ離して向かい合わせる。at は [前へ（敵側へ）, 横] のずれ（px）
  preset.units.forEach((list, side) => list.forEach((d, index) => {
    const n = Math.max(10, Math.round(d.n * scale)), sg = side ? 1 : -1, [fw, lat] = d.at || [0, 0];
    const x = FW / 2 + sg * (170 - fw), y = FH / 2 + lat;
    const a = Math.atan2(FH / 2 - y, FW / 2 - x - sg * 170);
    const type = d.type || 'foot', cols = type === 'horse' ? Math.round(Math.sqrt(n * 1.2)) : Math.round(Math.sqrt(n * 3.2));
    const number = list.length > 1 && type === 'foot' ? ['一', '二', '三'][index] : '';
    const role = { horse: '騎馬', gun: '鉄砲', foot: '歩兵' }[type];
    const name = (side ? '朱・' : '蒼・') + (d.name || role + number) + (d.elite ? '・精鋭' : '');
    const u = sim.spawn(name, side, x, y, n, cols, type, a, d.elite ? ELITE : undefined);
    if (d.stay) u.stay = true;
    if (d.waitUntil) u.waitUntil = d.waitUntil;
    if (d.fatigue) for (const soldier of u.troops) {
      soldier.energy *= 1 - d.fatigue;
      soldier.marchFatigue = d.fatigue * .6;
    }
    u.retreat = side ? [1, 0] : [-1, 0];
  }));
  sim.refresh();
  return sim;
}
