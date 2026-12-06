// 大きな隊の配置・能力・初動を、観戦画面と比較試験で共有する。
import { battle } from './labcore.js';
import { applyLabOrder } from './laborders.js';

const ELITE = { training: .88, command: .86, valour: .86, baseMood: .93 };

function coalition(waitUntil) {
  return [0, 1].map(side => [
    ...[-360, 0, 360].map((lat, i) => ({ name: ['北備', '中備', '南備'][i], n: 600, at: [0, lat], forward: true })),
    ...[-195, 195].map((lat, i) => ({ name: ['北の後詰', '南の後詰'][i], n: 600, at: [-235, lat], forward: true, waitUntil: side ? 14 : waitUntil })),
  ]);
}

function camp(assemblyTime) {
  return [
    [{ name: '先手', n: 600 }],
    [{ name: '先陣', n: 350 }, { name: '本隊', n: 450, at: [-200, 130], waitUntil: assemblyTime }],
  ];
}

// マラトン見立て。人数はゲーム用に各軍3000人にそろえる。
function marathon(deepRanks) {
  return [[1250, 500, 1250], [800, 1400, 800]].map(counts =>
    counts.map((n, i) => ({
      name: ['北翼', '中央', '南翼'][i], n,
      columns: deepRanks ? (n >= 1000 ? 52 : 60) : undefined, at: [0, (i - 1) * 395],
      forward: true, alignFront: true,
    })));
}

function rallyField(offset) {
  return [
    [{ name: '先陣', n: 120, stay: true, fatigue: .68, forward: true },
     { name: '後詰', n: 180, at: [-165, offset], stay: true, forward: true }],
    [{ name: '先手', n: 240, elite: true, forward: true }],
  ];
}

// ポリュビオス第3巻の概数を1/10にした野戦参加兵。ローマの陣営に残った歩兵は除く。
function cannae() {
  const sector = (name, n, columns, forward, lateral, type = 'foot') => ({
    name, n, columns, type, at: [forward, lateral], forward: true, alignFront: true,
  });
  return [
    [sector('ハスドルバル騎兵', 600, 18, 0, -532, 'horse'), sector('北翼', 1050, 45, 0, -303),
     sector('中央', 1900, 45, 55, 0), sector('南翼', 1050, 45, 0, 303),
     sector('ヌミディア騎兵', 400, 18, 0, 532, 'horse')],
    [sector('北の騎兵', 300, 18, 0, -532, 'horse'), sector('北翼', 2000, 37, 0, -248),
     sector('中央', 3000, 37, 0, 0), sector('南翼', 2000, 37, 0, 248),
     sector('南の騎兵', 300, 18, 0, 532, 'horse')],
  ];
}

// カンネーの観戦用の指揮。各局面は実際の接触・壊走・到着を待ち、兵は通常命令で動く。
function setCannaeOrders(sim, scale) {
  const [horse, north, center, south, numidians, romanHorse, , legion, , alliedHorse] = sim.units;
  const spacing = Math.sqrt(scale);
  let centerPhase = 'advance', horsePhase = 'duel', waypoint;
  const note = (u, text) => sim.note(text, [u.ax, u.ay]);
  const attack = (u, v) => {
    if (u.cmd.k !== 'attack' || u.cmd.target !== v.id) sim.order(u.id, 'attack', 0, 0, v.id);
  };
  center.scenarioOrder = () => {
    if (centerPhase === 'advance' && center.stats.ties > 0) {
      sim.order(center.id, 'move', center.ax - 165 * spacing, center.ay);
      center.cmd.facing = 0;
      centerPhase = 'yield';
      note(center, 'カルタゴ中央が正面を保って後退');
    }
    if (centerPhase === 'yield' && center.ax <= center.cmd.x + 18 * spacing) {
      sim.order(center.id, 'brace', legion.ax, legion.ay);
      centerPhase = 'hold';
    }
    if (centerPhase === 'hold' && (legion.firstBreak || !legion.stats.good)) centerPhase = 'done';
    return centerPhase === 'yield' || centerPhase === 'hold';
  };
  for (const wing of [north, south]) wing.scenarioOrder = () => {
    if (centerPhase === 'advance' || centerPhase === 'done' || center.ax > wing.ax || !legion.stats.good) return false;
    attack(wing, legion);
    return true;
  };
  // ヌミディア隊は対面を引き受ける。開幕の一斉突撃と、歩兵への自動転進を避ける。
  numidians.scenarioOrder = () => {
    if (!alliedHorse.stats.n) return false;
    attack(numidians, alliedHorse);
    return true;
  };
  alliedHorse.scenarioOrder = () => {
    if (horsePhase !== 'duel' || alliedHorse.firstBreak || !numidians.stats.good) return false;
    attack(alliedHorse, numidians);
    return true;
  };
  const moveHorse = (x, y) => {
    sim.order(horse.id, 'move', x, y);
    waypoint = horse.cmd;
  };
  // 到着は隊の実位置で判定。長い縦隊の末尾まで一点に集まる必要はない。
  const arrived = () => {
    const { x, y } = horse.cmd, radius = 100 * spacing;
    if (Math.hypot(horse.ax - x, horse.ay - y) < radius) return true;
    if (Math.hypot(horse.x - x, horse.y - y) > 2) return false;
    const gathered = horse.troops.filter(s => s.st < 2 && Math.hypot(s.x - x, s.y - y) < radius);
    return gathered.length >= Math.max(3, horse.stats.good / 3);
  };
  horse.scenarioOrder = () => {
    if (horsePhase === 'duel') {
      if (!romanHorse.firstBreak || romanHorse.stats.good > romanHorse.n * .5) return false;
      horse.reset = null;
      moveHorse(legion.ax + 160 * spacing, horse.ay);
      horsePhase = 'outside';
      note(horse, 'ハスドルバル騎兵が追撃を切り上げる');
    } else if ((horsePhase === 'outside' || horsePhase === 'cross') && horse.cmd !== waypoint) {
      moveHorse(waypoint.x, waypoint.y);
    } else if (horsePhase === 'outside' && arrived()) {
      moveHorse(waypoint.x, legion.ay + 20 * spacing);
      horsePhase = 'cross';
    } else if (horsePhase === 'cross' && arrived()) {
      // 中央の後退後、ローマ歩兵が味方と接触したところで観戦の次の局面へ進む。
      if (legion.stats.good > legion.stats.n * .3 && [north, center, south].some(u => u.stats.good)) {
        const pocket = center.ax < Math.min(north.ax, south.ax) || centerPhase === 'hold' || centerPhase === 'done';
        if (!pocket || !legion.stats.ties) {
          if (sim.time - waypoint.issued < 16) return true;
          horsePhase = 'done';
          return false;
        }
        sim.order(horse.id, 'charge', 0, 0, legion.id);
        note(horse, 'ハスドルバル騎兵がローマ中央の後方から突撃');
      }
      horsePhase = 'charge';
    } else if (horsePhase === 'charge') {
      if (horse.cmd.k === 'charge' && !horse.cmd.contact && !arrived() &&
          legion.stats.good > 0 && sim.time - horse.cmd.issued < 18) return true;
      horsePhase = 'done';
    }
    return horsePhase !== 'done';
  };
}

// バノックバーン見立て。同じ三隊を使い、蒼の最初の命令だけを変える。
function bannockburn(brace) {
  return [
    [{ name: '槍隊', n: 500, stay: true, brace }],
    [{ name: '騎馬隊', n: 200, type: 'horse', at: [145, 0] },
     { name: '後続の歩兵', n: 400, at: [-200, 0], waitUntil: 18 }],
  ];
}

function wings(wrapped, rescue, redCenter = 300, redWing = 175, reserveAt = [-100, 245]) {
  return [
    [{ name: '中央', n: 400, stay: true }, ...[-1, 1].map((sign, i) => ({
      name: ['北の別働隊', '南の別働隊'][i], n: 125,
      at: rescue ? [reserveAt[0], sign * reserveAt[1]] : [-250, sign * 330], waitUntil: rescue ? 0 : 24,
    }))],
    [{ name: '中央', n: redCenter }, ...[-1, 1].map((sign, i) => ({
      name: ['北翼', '南翼'][i], n: redWing, at: [wrapped ? 325 : -140, sign * 205],
    }))],
  ];
}

export const FIELD_PRESETS = {
  frontEven: { group: 'big', viewDistance: 135, compare: 'frontWornCenter', name: '戦線の押し引き・互角', text: '歩兵500対500。横一列の中央と両端で、接触線の進み方を比べる', units: [[{ n: 500 }], [{ n: 500 }]] },
  frontWornCenter: { group: 'big', viewDistance: 135, compare: 'frontEven', name: '戦線の押し引き・中央が薄い', text: '同じ500対500。蒼は両翼に後列を寄せ、中央を消耗した三列がつないでいる', units: [[{ n: 500, wornCenter: true }], [{ n: 500 }]] },
  rallyNear: { group: 'big', compare: 'rallyFar', name: '再集結・後詰が後方', text: '疲れた蒼の先陣120人が朱240人を迎える。蒼の後詰180人は先陣の後ろで待つ', units: rallyField(0) },
  rallyFar: { group: 'big', compare: 'rallyNear', name: '再集結・後詰が離れている', text: '同じ隊・命令で、後詰の位置だけが横に離れる。先陣の復帰と再交戦を比べる', units: rallyField(300) },
  // 大きな隊（国マップの規模）
  big: { compare: 'wearyMarch', group: 'big', name: '500対500', text: '槍の横隊どうし。両方が攻める', units: [[{ n: 500 }], [{ n: 500 }]] },
  bigElite: { group: 'big', name: '500対500・朱が精鋭', text: '同数で、朱は練度・士気・指揮が高い', units: [[{ n: 500 }], [{ n: 500, elite: true }]] },
  outnumber: { group: 'big', compare: 'outnumberAdvance', name: '倍の敵・待機', text: '蒼500は待機し、朱1000が前進する。接触時の両軍の余力を比べる', openingHint: '蒼500の初手は待機。朱の名札を右クリックすると前進。Spaceで再開。', blueAttacks: [], units: [[{ n: 500, stay: true }], [{ n: 1000 }]] },
  outnumberAdvance: { group: 'big', compare: 'outnumber', name: '倍の敵・前進', text: '同じ500対1000。蒼にも前進を命じ、両軍が中央で接触する', openingHint: '蒼には攻撃命令が出ている。Sで停止に変更できる。Spaceで再開。', blueAttacks: [[0, 0]], units: [[{ n: 500, stay: true }], [{ n: 1000 }]] },
  envelop: { group: 'big', name: '三方から囲まれる', text: '蒼450が待つ。朱は正面と両脇の3隊', units: [[{ n: 450, stay: true }], [{ n: 450 }, { n: 300, at: [80, -330] }, { n: 300, at: [80, 330] }]] },
  flank: { group: 'big', name: '側面を突く', text: '正面の押し合いに、朱の別働隊が横から', units: [[{ n: 500 }], [{ n: 500, stay: true }, { n: 250, at: [40, 450] }]] },
  bigCav: { group: 'big', compare: 'bigCavBrace', name: '騎馬150 vs 槍500・構えなし', text: '朱の騎馬が助走して蒼の待機列に接触する', units: [[{ n: 500, stay: true }], [{ n: 150, type: 'horse', at: [145, 0] }]] },
  bigCavBrace: { group: 'big', compare: 'bigCav', name: '騎馬150 vs 槍500・構えあり', text: '同じ位置から同じ騎馬を、蒼が構えて受ける', units: [[{ n: 500, stay: true, brace: true }], [{ n: 150, type: 'horse', at: [145, 0] }]] },
  lineFront: { group: 'big', compare: 'lineWrap', name: '650対650・正面', text: '朱の三隊が正面から動く。蒼の別働二隊は後方で待つ', units: wings(false, false) },
  lineWrap: { group: 'big', compare: 'lineRelief', name: '650対650・半包囲', text: '朱の両翼が蒼の中央の横から始まる', units: wings(true, false) },
  lineRelief: { group: 'big', compare: 'lineFront', name: '650対650・反包囲', text: '同じ半包囲に対し、蒼の別働二隊が朱の両翼の外から動く', units: wings(true, true) },
  lineGap: { group: 'big', compare: 'big', name: '500対500・中央に切れ目', text: '蒼の左右の列の間に隙間がある。同じ兵数のつながった横隊と比較', units: [[{ n: 500, gap: 15 }], [{ n: 500 }]] },
  wingTrialWait: { group: 'big', compare: 'wingTrialJoin', name: '650対800・別働隊が待機', text: '蒼の中央400と別働二隊各125。朱の三隊800人を迎える', openingHint: '下のカードで北の別働隊を選び、この表の「朱・北翼」を押す。南も同様。Spaceで再開。', blueAttacks: [], units: wings(true, true, 400, 200, [0, 265]) },
  wingTrialJoin: { group: 'big', compare: 'wingTrialWait', name: '650対800・別働隊が参加', text: '同じ盤面で蒼の別働二隊に攻撃命令を出して始める', openingHint: '別働二隊に攻撃命令が出ている。命令は変更可能。Spaceで再開。', blueAttacks: [[1, 1], [2, 2]], units: wings(true, true, 400, 200, [0, 265]) },
  bigGuns: { group: 'big', name: '鉄砲と槍 vs 槍', text: '蒼は鉄砲150と槍400、朱は槍600', units: [[{ n: 150, type: 'gun', at: [30, -220] }, { n: 400 }], [{ n: 600 }]] },
  ancient: { group: 'era', name: '古代・平原の会戦', text: '各軍二隊、合計1400人。同じ練度の歩兵が横に並ぶ', units: [0, 1].map(() => [{ name: '北の隊', n: 350, at: [0, -140] }, { name: '南の隊', n: 350, at: [0, 140] }]) },
  marathon: { group: 'era', compare: 'marathonAuto', name: 'マラトン見立て・中央と両翼', text: '3000対3000。前列をそろえて出発。蒼のギリシャ側は両翼に、朱のペルシア側は中央に深い列を置く',
    units: marathon(true), viewDistance: 340, reportOrder: [0, 3, 1, 4, 2, 5] },
  marathonAuto: { group: 'era', compare: 'marathon', name: 'マラトン見立て・通常の隊形', text: '同じ兵数・練度・命令。人数の多い隊ほど横にも広がる通常の隊形と比べる',
    units: marathon(false), viewDistance: 340, reportOrder: [0, 3, 1, 4, 2, 5] },
  cannae: { group: 'era', name: 'カンネー見立て・兵数1/10', sideNames: ['カルタゴ', 'ローマ'], orders: 'cannae', text: 'カルタゴ5000人とローマ7600人。押されて下がる中央と、川側の騎兵がローマ歩兵の後ろへ回る動きを観戦する',
    units: cannae(), viewDistance: 460, viewOffsetZ: -78, reportOrder: [0, 5, 1, 6, 2, 7, 3, 8, 4, 9] },
  bannockburnHold: { group: 'era', compare: 'bannockburnBrace', name: 'バノックバーン見立て・待機', text: '蒼の槍500に朱の騎馬200・歩兵400。蒼は通常の待機で始まる', openingHint: '蒼の槍隊を選択中。初手を決めて「再開」。Bで構える。', units: bannockburn(false) },
  bannockburnBrace: { group: 'era', compare: 'bannockburnHold', name: 'バノックバーン見立て・構える', text: '同じ500対600。蒼の槍隊に最初から「構える」を命じる', openingHint: '蒼の槍隊は構える命令を受領済み。「再開」で開始。Sで停止に変更できる。', units: bannockburn(true) },
  wearyMarch: { compare: 'big', group: 'era', name: '中世・長い行軍のあと', text: '歩兵500対500。蒼だけが長い行軍で疲れて到着する', units: [[{ n: 500, fatigue: .72 }], [{ n: 500 }]] },
  okehazamaReady: { compare: 'okehazama', group: 'era', name: '桶狭間見立て・本隊が揃う', text: '蒼600に対し、朱の先陣350と本隊450が初めから動く', units: camp(0) },
  okehazama: { compare: 'okehazamaReady', group: 'era', name: '桶狭間見立て・準備の差', text: '同じ600対800。朱の本隊450がまだ集結を待っている', units: camp(36) },
  sekigaharaEarly: { compare: 'sekigaharaLate', group: 'era', name: '関ケ原見立て・後詰が応じる', text: '3000対3000。各軍は前の三備と後詰二備。双方の後詰が同時に動く', units: coalition(14) },
  sekigaharaLate: { compare: 'sekigaharaEarly', group: 'era', name: '関ケ原見立て・後詰が待つ', text: '同じ3000対3000。蒼の後詰二備だけが長く様子を見る', units: coalition(46) },
  relief: { group: 'era', name: '近代の演習・交代の隊', text: '両軍の先陣は疲労。後詰は同時に出るが、朱の後詰だけが休養済み', units: [0, 1].map(side => [
    { name: '先陣', n: 350, fatigue: .55 },
    { name: '交代隊', n: 350, fatigue: side ? 0 : .72, at: [-135, 135], waitUntil: 8 },
  ]) },
};

export function fieldBattle(preset, scale = 1, seed = 13057) {
  const FW = 2600, FH = 1800;
  const sim = battle('custom', {}, { W: FW, H: FH, seed, injuryScale: 0.45, cohesion: true, sideNames: preset.sideNames });
  // 大きな隊：中心から左右へ 170px（34m）ずつ離して向かい合わせる。at は [前へ（敵側へ）, 横] のずれ（px）
  const braced = [];
  preset.units.forEach((list, side) => list.forEach((d, index) => {
    const n = Math.max(10, Math.round(d.n * scale)), sg = side ? 1 : -1, [fw, lat] = d.at || [0, 0];
    const spacing = d.forward ? Math.sqrt(scale) : 1;
    const type = d.type || 'foot';
    const cols = d.columns ? Math.max(1, Math.round(d.columns * Math.sqrt(scale)))
      : Math.round(Math.sqrt(n * (type === 'horse' ? 1.2 : 3.2)));
    const halfDepth = d.alignFront ? (Math.ceil(n / cols) - 1) * (type === 'horse' ? 8.5 : 6.7) / 2 : 0;
    const x = FW / 2 + sg * (170 - fw * spacing + halfDepth), y = FH / 2 + lat * spacing;
    const a = d.forward ? (side ? Math.PI : 0) : Math.atan2(FH / 2 - y, FW / 2 - x - sg * 170);
    const number = list.length > 1 && type === 'foot' ? ['一', '二', '三'][index] : '';
    const role = { horse: '騎馬', gun: '鉄砲', foot: '歩兵' }[type];
    const faction = preset.sideNames?.[side] ?? (side ? '朱' : '蒼');
    const name = faction + '・' + (d.name || role + number) + (d.elite ? '・精鋭' : '');
    const u = sim.spawn(name, side, x, y, n, cols, type, a, d.elite ? ELITE : undefined);
    if (d.wornCenter) {
      const wings = u.troops.slice(0, cols).map(s => s.l).filter(l => Math.abs(l) > cols * .15);
      const firstRank = u.troops[0].d, lastRank = u.troops.at(-1).d;
      let moved = 0;
      for (const s of u.troops) {
        if (Math.abs(s.l) > cols * .15) continue;
        if (s.d >= firstRank - 2) {
          s.energy *= .28; s.marchFatigue = .72; s.nerve *= .48; s.m *= .65;
        } else {
          s.l = wings[moved % wings.length]; s.d = lastRank - 1 - Math.floor(moved / wings.length);
          s.x = x + (Math.cos(a)*s.d - Math.sin(a)*s.l)*6.7;
          s.y = y + (Math.sin(a)*s.d + Math.cos(a)*s.l)*6.7;
          moved++;
        }
      }
    }
    if (d.gap) for (const soldier of u.troops) {
      const shift = (soldier.l < 0 ? -1 : 1) * d.gap;
      soldier.l += shift;
      soldier.x -= Math.sin(a) * shift * 6.7;
      soldier.y += Math.cos(a) * shift * 6.7;
      u.laneMax = Math.max(u.laneMax, Math.abs(soldier.l));
    }
    if (d.stay) u.stay = true;
    if (d.brace) braced.push(u.id);
    if (d.waitUntil) u.waitUntil = d.waitUntil;
    if (d.fatigue) for (const soldier of u.troops) {
      soldier.energy *= 1 - d.fatigue;
      soldier.marchFatigue = d.fatigue * .6;
    }
    u.retreat = side ? [1, 0] : [-1, 0];
  }));
  sim.refresh();
  if (preset.orders === 'cannae') setCannaeOrders(sim, scale);
  for (const id of braced) applyLabOrder(sim, { kind: 'brace', id });
  // 比較用の蒼は初手の命令を維持する。通常のプレイヤー操作でいつでも上書きできる。
  if (preset.blueAttacks !== undefined) {
    sim.setAI(0, false);
    const blue = sim.units.filter(u => u.side === 0), red = sim.units.filter(u => u.side === 1);
    for (const [from, to] of preset.blueAttacks) sim.order(blue[from].id, 'attack', 0, 0, red[to].id);
  }
  return sim;
}
