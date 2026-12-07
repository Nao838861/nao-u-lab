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
  return [[1250, 500, 1250], [800, 1400, 800]].map((counts, side) =>
    counts.map((n, i) => ({
      name: (side ? ['右翼', '中央（ペルシア・サカ）', '左翼'] : ['左翼（プラタイアを含む）', '中央', '右翼カリマコス'])[i], n,
      columns: deepRanks ? (n >= 1000 ? 52 : 60) : undefined, at: [0, (i - 1) * 395],
      forward: true, alignFront: true,
    })));
}

// ヘロドトス6.111–113。正面の勝敗が変われば、その翼の後半の命令も変わる。
function setMarathonOrders(sim, scale) {
  const greek = sim.units.filter(u => !u.side), persian = sim.units.filter(u => u.side);
  const spacing = Math.sqrt(scale);
  for (const [i, u] of greek.entries()) {
    const opposite = persian[i];
    const laneY = opposite.ay, inlandX = u.ax - 65 * spacing, persianLine = opposite.ax;
    let clashX, retiring = false, inland = false;
    let phase = 'approach';
    u.scenarioOrder = () => {
      if (phase === 'done') return false;
      if (phase === 'run' && !opposite.stats.good) { phase = 'done'; return false; }
      if (phase === 'approach') {
        sim.order(u.id, 'charge', 0, 0, opposite.id);
        phase = 'run';
      }
      if (phase === 'run' && u.stats.ties) {
        sim.order(u.id, 'attack', 0, 0, opposite.id);
        phase = 'line';
      }
      const leftLine = retiring && opposite.ax > clashX + 35 * spacing;
      if (phase === 'line' && (leftLine || !opposite.stats.good ||
          (opposite.firstBreak && opposite.stats.fall + opposite.stats.esc > opposite.stats.good))) {
        if (i === 1 || !persian[1].stats.good || u.stats.good < u.stats.fall) { phase = 'done'; return false; }
        sim.order(u.id, 'attack', 0, 0, persian[1].id);
        sim.note(u.name + 'が追撃を切り上げ、中央へ向き直る', [u.ax, u.ay]);
        phase = 'center';
      }
      if (phase === 'center' && (!persian[1].stats.good ||
          (Math.abs(u.ay - sim.H / 2) < .75 * Math.abs(laneY - sim.H / 2) &&
           u.troops.some(s => s.st < 2 && s.inContact && s.contactUnit === persian[1].id)))) phase = 'done';
      if (phase === 'line' && u.cmd.k === 'hold') phase = 'done';
      return phase !== 'done';
    };
    let received = false, released = false;
    opposite.scenarioOrder = () => {
      if (released) return false;
      if (!received && opposite.stats.ties) {
        sim.order(opposite.id, 'attack', 0, 0, u.id);
        clashX = opposite.ax;
        received = true;
      }
      if (received && i === 1 && !inland && (u.firstBreak || !u.stats.good)) {
        sim.order(opposite.id, 'move', inlandX, laneY);
        inland = true;
      }
      if (inland) {
        released = opposite.x <= inlandX + 15 * spacing;
        return !released;
      }
      if (received && i !== 1 && !retiring && !u.firstBreak && opposite.troops.some(s => s.withdraw && s.inContact)) {
        sim.order(opposite.id, 'move', Math.max(clashX, persianLine) + 95 * spacing, laneY);
        retiring = true;
      }
      if (retiring) {
        released = opposite.x >= opposite.cmd.x - 15 * spacing;
        return !released;
      }
      if (!u.stats.good || (received && opposite.cmd.k === 'hold')) released = true;
      return !released;
    };
  }
}

function rallyField(offset) {
  return [
    [{ name: '先陣', n: 120, stay: true, fatigue: .68, forward: true },
     { name: '後詰', n: 180, at: [-165, offset], stay: true, forward: true }],
    [{ name: '先手', n: 240, elite: true, forward: true }],
  ];
}

// ポリュビオス第3巻の概数を1/10にした野戦参加兵。ローマの陣営に残った歩兵は除く。
const CANNAE_ARC_PITCH = 162;
function cannae() {
  const sector = (name, n, columns, forward, lateral, type = 'foot') => ({
    name, n, columns, type, at: [forward, lateral], forward: true, alignFront: true,
  });
  const arc = [270, 330, 395, 610, 395, 330, 270].map((n, i) => {
    const offset = i - 3, lateral = offset * CANNAE_ARC_PITCH;
    const name = offset ? (offset < 0 ? '左' : '右') + '弧' + Math.abs(offset) : '中央突出部';
    return { ...sector(name, n, 24, 145 - 14 * offset ** 2, lateral), arcOffset: offset };
  });
  const rows = [[760, 960, 760], [730, 840, 730], [720, 780, 720]].map((counts, row) =>
    counts.map((n, i) => ({ ...sector(['川側', '中央', '平野側'][i] + ['前列', '中列', '後列'][row],
      n, 54, -row * 148, (i - 1) * 367), romanRow: row, file: i })));
  return [[
    sector('ハスドルバル騎兵', 700, 30, 0, -900, 'horse'), sector('左翼重装歩兵', 700, 21, -60, -624),
    arc[3], sector('右翼重装歩兵', 700, 21, -60, 624), sector('ヌミディア騎兵', 300, 30, 0, 900, 'horse'),
    ...arc.filter(d => d.arcOffset !== 0),
  ], [
    { ...sector('川側騎兵', 250, 26, 0, -900, 'horse'), training: .12 }, ...rows[0],
    sector('平野側騎兵', 350, 30, 0, 900, 'horse'), ...rows[1], ...rows[2],
  ]];
}

// カンネーの観戦用の指揮。各局面は実際の接触・壊走・到着を待ち、兵は通常命令で動く。
function setCannaeOrders(sim, scale) {
  const [horse, north, center, south, numidians] = sim.units.filter(u => !u.side);
  const [romanHorse, , legion, , alliedHorse] = sim.units.filter(u => u.side);
  const rearLegion = sim.units.find(u => u.romanRow === 2 && u.file === 1);
  const romanFoot = sim.units.filter(u => u.romanRow != null);
  const spacing = Math.sqrt(scale);
  let centerPhase = 'advance', horsePhase = 'duel', waypoint;
  const note = (u, text) => sim.note(text, [u.ax, u.ay]);
  const attack = (u, v) => {
    if (u.cmd.k !== 'attack' || u.cmd.target !== v.id) sim.order(u.id, 'attack', 0, 0, v.id);
  };
  for (const u of sim.units.filter(v => v.arcOffset != null)) {
    let phase = 'advance';
    let contactTime, withdrawalX;
    const laneY = u.ay, advanceX = u.ax + 215;
    u.scenarioOrder = () => {
      if (phase === 'advance') {
        if (u.stats.ties) {
          applyLabOrder(sim, { kind: 'stop', id: u.id });
          contactTime = sim.time;
          withdrawalX = u.ax - (285 - 67 * Math.abs(u.arcOffset)) * spacing;
          phase = 'contact';
        } else if (u.cmd.k === 'hold') sim.order(u.id, 'move', advanceX, laneY);
        else if (u.ax >= advanceX - 15) return false;
      } else if (phase === 'contact' && sim.time - contactTime >= 2 && u.stats.ties) {
        applyLabOrder(sim, { kind: 'front', id: u.id, intent: 'yield' });
        phase = 'give';
        if (u === center) note(u, 'カルタゴ中央に、正面を保って後退する指示');
      } else if (phase === 'give' && (u.frontActing || !u.stats.ties) && sim.time - contactTime >= 5) {
        sim.order(u.id, 'move', withdrawalX, laneY);
        u.cmd.facing = 0;
        phase = 'yield';
      } else if (phase === 'yield' && u.ax <= u.cmd.x + 20 * spacing) {
        sim.order(u.id, 'brace', legion.ax, legion.ay);
        phase = 'hold';
      } else if (phase === 'hold' && (legion.firstBreak || !legion.stats.good)) phase = 'done';
      if (u === center) centerPhase = phase;
      return phase !== 'done';
    };
  }
  // ローマの後段は前段が進んで空いた場所を埋める。初手から同じ敵の一点を目指さない。
  const opposingFoot = sim.units.filter(v => v.side === center.side && v.type === 'foot');
  for (const u of sim.units.filter(v => v.romanRow != null)) {
    const ahead = sim.units.find(v => v.romanRow === u.romanRow - 1 && v.file === u.file);
    const laneY = u.ay, advanceX = u.ax - 300;
    let released = false;
    u.scenarioOrder = () => {
      if (ahead) {
        if (!released && ahead.cmd.k === 'hold' && !ahead.stats.ties && ahead.stats.good) return true;
        released = true;
        // 自分の列の正面を受け持つ。通りがかった騎兵への応戦は個々の兵に任せる。
        const current = sim.units[u.cmd.target];
        const score = v => Math.hypot(u.ax - v.ax, 1.5 * (laneY - v.ay)) - (v === current ? 45 * spacing : 0);
        let target;
        for (const v of opposingFoot) {
          if (v.stats.good && (!target || score(v) < score(target))) target = v;
        }
        if (!target) return false;
        if (!ahead.stats.ties && ahead.stats.good && u.ax - ahead.ax > 75 * spacing) {
          const x = ahead.ax + 58 * spacing;
          if (u.cmd.k !== 'move' || Math.abs(u.cmd.x - x) > 15 * spacing) sim.order(u.id, 'move', x, laneY);
        } else attack(u, target);
        return true;
      }
      if (released) return false;
      if (u.stats.ties || u.ax < advanceX + 18) { released = true; return false; }
      if (u.cmd.k === 'hold') sim.order(u.id, 'move', advanceX, laneY);
      return true;
    };
  }
  for (const wing of [north, south]) wing.scenarioOrder = () => {
    if (['advance', 'contact', 'give'].includes(centerPhase) && !wing.stats.ties) return true;
    if (centerPhase === 'done' || !legion.stats.good) return false;
    attack(wing, legion);
    return true;
  };
  // 平野側の前哨は間を置いて向き合う。川側の転進時、ローマは自翼へ退く命令を受ける。
  // 個人を壊走状態にはしない。交戦・離脱・再集結はその後の実際の接触で決まる。
  const screen = (u, direction) => {
    const x = u.mountedHome.x + direction * 116 * spacing;
    if (u.cmd.k !== 'move' || u.cmd.goalX !== x) sim.order(u.id, 'move', x, u.mountedHome.y);
    return true;
  };
  numidians.scenarioOrder = () => {
    if (!alliedHorse.stats.n) return false;
    if (horsePhase === 'duel' || horsePhase === 'outside') return screen(numidians, 1);
    attack(numidians, alliedHorse);
    return true;
  };
  let southRetired = false;
  alliedHorse.scenarioOrder = () => {
    if (southRetired || alliedHorse.firstBreak || !numidians.stats.good) return false;
    if (horsePhase === 'duel' || horsePhase === 'outside') return screen(alliedHorse, -1);
    if (alliedHorse.ax < alliedHorse.mountedHome.x + 82 * spacing) return screen(alliedHorse, 1);
    southRetired = true;
    return false;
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
      // 移動命令の目的地は隊の中心。先頭基準の突撃隊形を解き、元の持ち場に歩いて戻す。
      if (horse.wedge) sim.wedge(horse.id, false);
      moveHorse(Math.max(legion.ax + 160 * spacing, rearLegion.ax - 65 * spacing), horse.mountedHome.y);
      horsePhase = 'outside';
      note(horse, 'ハスドルバル騎兵が追撃を切り上げる');
    } else if ((horsePhase === 'outside' || horsePhase === 'cross') && horse.cmd !== waypoint) {
      moveHorse(waypoint.x, waypoint.y);
    } else if (horsePhase === 'outside' && arrived()) {
      moveHorse(waypoint.x, sim.H / 2 + 20 * spacing);
      horsePhase = 'cross';
    } else if (horsePhase === 'cross' && (arrived() ||
        (Math.abs(horse.ay - waypoint.y) < 110 * spacing && horse.ax > rearLegion.ax))) {
      // 中央の後退後、ローマ歩兵が味方と接触したところで観戦の次の局面へ進む。
      if (romanFoot.some(u => u.stats.good) && [north, center, south].some(u => u.stats.good)) {
        const pocket = center.ax < Math.min(north.ax, south.ax) || centerPhase === 'hold' || centerPhase === 'done';
        if (!pocket || !romanFoot.some(u => u.stats.ties)) {
          if (sim.time - waypoint.issued < 16) return true;
          horsePhase = 'done';
          return false;
        }
        const target = rearLegion.stats.good ? rearLegion : romanFoot.find(u => u.stats.good && u.file === 1) || romanFoot.find(u => u.stats.good);
        sim.order(horse.id, 'charge', 0, 0, target.id);
        note(horse, 'ハスドルバル騎兵がローマ歩兵の後方から突撃');
      }
      horsePhase = 'charge';
    } else if (horsePhase === 'charge') {
      if (horse.cmd.k === 'charge' && !horse.cmd.contact && !arrived() &&
          sim.units[horse.cmd.target]?.stats.good && sim.time - horse.cmd.issued < 18) return true;
      horsePhase = 'done';
    }
    return horsePhase !== 'done';
  };
  // 騎兵の最後の命令の後は通常の指揮へ。ローマの後列は歩兵戦が残る間その任務を続ける。
  for (const u of sim.units) {
    const orders = u.scenarioOrder;
    if (orders && u !== horse && !(u.romanRow > 0)) u.scenarioOrder = () => horsePhase !== 'done' && orders();
  }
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
  lineRelief: { group: 'big', compare: 'lineFront', name: '650対650・蒼の側面救援', text: '朱に挟まれた蒼の中央を、蒼の別働二隊が外側から救援する', units: wings(true, true) },
  lineGap: { group: 'big', compare: 'big', name: '500対500・中央に切れ目', text: '蒼の左右の列の間に隙間がある。同じ兵数のつながった横隊と比較', units: [[{ n: 500, gap: 15 }], [{ n: 500 }]] },
  wingTrialWait: { group: 'big', compare: 'wingTrialJoin', name: '650対800・別働隊が待機', text: '蒼の中央400と別働二隊各125。朱の三隊800人を迎える', openingHint: '下のカードで北の別働隊を選び、この表の「朱・北翼」を押す。南も同様。Spaceで再開。', blueAttacks: [], units: wings(true, true, 400, 200, [0, 265]) },
  wingTrialJoin: { group: 'big', compare: 'wingTrialWait', name: '650対800・別働隊が参加', text: '同じ盤面で蒼の別働二隊に攻撃命令を出して始める', openingHint: '別働二隊に攻撃命令が出ている。命令は変更可能。Spaceで再開。', blueAttacks: [[1, 1], [2, 2]], units: wings(true, true, 400, 200, [0, 265]) },
  bigGuns: { group: 'big', name: '鉄砲と槍 vs 槍', text: '蒼は鉄砲150と槍400、朱は槍600', units: [[{ n: 150, type: 'gun', at: [30, -220] }, { n: 400 }], [{ n: 600 }]] },
  ancient: { group: 'era', name: '古代・平原の会戦', text: '各軍二隊、合計1400人。同じ練度の歩兵が横に並ぶ', units: [0, 1].map(() => [{ name: '北の隊', n: 350, at: [0, -140] }, { name: '南の隊', n: 350, at: [0, 140] }]) },
  marathon: { group: 'era', compare: 'marathonAuto', orders: 'marathon', sideNames: ['ギリシャ', 'ペルシア'], name: 'マラトン見立て・中央と両翼', text: 'ギリシャ軍が前進し、ペルシア軍が迎える。対面の敵が退いたギリシャの翼は中央へ向き直る。各軍3000人。',
    units: marathon(true), viewDistance: 340, reportOrder: [0, 3, 1, 4, 2, 5] },
  marathonAuto: { group: 'era', compare: 'marathon', orders: 'marathon', sideNames: ['ギリシャ', 'ペルシア'], name: 'マラトン見立て・通常の隊形', text: '同じ兵数・練度・命令。人数の多い隊ほど横にも広がる通常の隊形と比べる',
    units: marathon(false), viewDistance: 340, reportOrder: [0, 3, 1, 4, 2, 5] },
  cannae: { group: 'era', name: 'カンネー見立て・兵数1/10', sideNames: ['カルタゴ', 'ローマ'], orders: 'cannae', text: 'カルタゴ5000人とローマ7600人。イベリア・ケルト歩兵の弧がローマ前列を受け、両端にはアフリカ重装歩兵が控える。',
    units: cannae(), viewDistance: 620, viewOffsetZ: 154, viewYaw: -Math.PI / 2 },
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
  const expansion = preset.orders === 'cannae' ? Math.max(1, Math.sqrt(scale)) : 1;
  const FW = Math.ceil(2600 * expansion), FH = Math.ceil((preset.orders === 'cannae' ? 2520 : 1800) * expansion);
  const bankY = preset.orders === 'cannae' ? FH / 2 - 1064 * Math.sqrt(scale) : undefined;
  const sim = battle('custom', {}, { W: FW, H: FH, seed, injuryScale: 0.45, cohesion: true, sideNames: preset.sideNames, bankY });
  sim.bankY = bankY;
  // マラトンは接敵直前の駆け足から観戦する。at は [前へ（敵側へ）, 横] のずれ（px）。
  const halfGap = preset.orders === 'marathon' ? 50 * Math.sqrt(scale) : 170;
  const braced = [];
  preset.units.forEach((list, side) => list.forEach((d, index) => {
    const n = Math.max(10, Math.round(d.n * scale)), sg = side ? 1 : -1, [fw, lat] = d.at || [0, 0];
    const spacing = d.forward ? Math.sqrt(scale) : 1;
    const type = d.type || 'foot';
    const cols = d.columns ? Math.max(1, Math.round(d.columns * Math.sqrt(scale)))
      : Math.round(Math.sqrt(n * (type === 'horse' ? 1.2 : 3.2)));
    const halfDepth = d.alignFront ? (Math.ceil(n / cols) - 1) * (type === 'horse' ? 8.5 : 6.7) / 2 : 0;
    const x = FW / 2 + sg * (halfGap - fw * spacing + halfDepth), y = FH / 2 + lat * spacing;
    const a = d.forward ? (side ? Math.PI : 0) : Math.atan2(FH / 2 - y, FW / 2 - x - sg * halfGap);
    const number = list.length > 1 && type === 'foot' ? ['一', '二', '三'][index] : '';
    const role = { horse: '騎馬', gun: '鉄砲', foot: '歩兵' }[type];
    const faction = preset.sideNames?.[side] ?? (side ? '朱' : '蒼');
    const name = faction + '・' + (d.name || role + number) + (d.elite ? '・精鋭' : '');
    const profile = d.elite ? { ...ELITE } : {};
    if (d.training != null) profile.training = d.training;
    const u = sim.spawn(name, side, x, y, n, cols, type, a, profile);
    if (d.romanRow != null) { u.romanRow = d.romanRow; u.file = d.file; }
    if (d.arcOffset != null) {
      u.arcOffset = d.arcOffset;
      // 隣の隊の前列につながる傾き。持ち場と初期実座標を同じ量だけずらす。
      for (const soldier of u.troops) {
        const offset = -28 / CANNAE_ARC_PITCH * d.arcOffset * soldier.l;
        soldier.d += offset;
        soldier.x += offset * 6.7;
      }
    }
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
  if (preset.orders === 'marathon') setMarathonOrders(sim, scale);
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
