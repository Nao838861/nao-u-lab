// 筋書きテスト（採用した通説の流れが版の更新で崩れないかの検査。史料照合ではない）: node tools/sim_test.mjs [--if kobaya=neutral,...] [--trace]
import fs from 'node:fs';
// 開発版（lab）の battle.js に、35項目の筋書きの検査をそのまま当てる。検査の本文は sekigahara/tools/sim_test.mjs と同じ
import vm from 'node:vm';
const LAB = process.env.LAB ?? 'D:/AI/Nao_u_BOT/Claude/game/sekigahara-lab/site/js/battle.js';
const ctx = { console, performance }; ctx.window = ctx; vm.createContext(ctx);
vm.runInContext('(()=>{' + fs.readFileSync(LAB, 'utf8').replace(/^export /gm, '') + '\n;window.B={UNITS,createSim,stepSim,prepare,hhmm,sideTotals,isBroken,makeBrain,retarget,PARAMS,DEFAULT_OPTS,scenarioUnits,Footsteps};})()', ctx, { filename: 'battle.js' });
const { UNITS, createSim, stepSim, prepare, hhmm, sideTotals, isBroken, makeBrain, retarget, PARAMS, DEFAULT_OPTS, scenarioUnits, Footsteps } = ctx.B;
const M = JSON.parse(fs.readFileSync('D:/AI/Nao_u_BOT/Claude/game/sekigahara/data/dem.json'));
const elevations = fs.readFileSync('D:/AI/Nao_u_BOT/Claude/game/sekigahara/data/dem.bin');
function groundAtUnit(u) {
  const x = Math.round((u.x / M.meters_x + 0.5) * (M.width - 1));
  const y = Math.round((u.z / M.meters_y + 0.5) * (M.height - 1));
  return elevations.readUInt16LE(2 * (y * M.width + x)) / 10;
}
const CLON = (M.west + M.east) / 2, CLAT = (M.north + M.south) / 2;
const xz = (lon, lat) => [(lon - CLON) / (M.east - M.west) * M.meters_x, (CLAT - lat) / (M.north - M.south) * M.meters_y];

export function run(opts = {}, trace = false) {
  const S = prepare(createSim(scenarioUnits(UNITS,opts), xz, PARAMS, { hx: M.meters_x / 2, hz: M.meters_y / 2 }));
  S.footwork = Footsteps.field(S.cohorts); S.retarget = retarget; S.fallen = []; S.cardHistory = [];
  const brain = makeBrain({ ...DEFAULT_OPTS, ...opts });
  const ev = [];
  const { ishida, shimazu, kobayakawa, otani, sakon, gamo } = S.byId;
  const foot = { maxHeight: 0, sakonFoughtKuroda: false, gamoFought: false, sakonFellBack: false };
  const ukita = S.byId.ukita;
  const formation = { attackingFront: false, partialRout: false, totalsMatch: true, maxWidth: 0,
    commandRoutTime: null, atCollapse: null };
  const guards = { explainedBeforeDrop: false, calls: [] };
  const defense = { inContactAtCard: false, retreats: 0 };
  const fromMatsuo = () => Math.hypot(kobayakawa.x - kobayakawa.def0x(), kobayakawa.z - kobayakawa.def0z());
  let retreatStart = null;
  let maxCampOffset = 0, atBreakout = null, fightingAtShimazu = false;
  S.listeners.push((e) => {
    if (e.id === 'shimazu_shoot') {
      const { konishi } = S.byId, enemy = S.byId[e.pursuer];
      fightingAtShimazu = !isBroken(konishi) && konishi.side === 'W' && enemy?.side === 'E' &&
        konishi.contacts.includes(enemy) && S.flags.campGroups.some(id => S.cohorts[id].n > 0 &&
          Math.hypot(S.cohorts[id].x - shimazu.x, S.cohorts[id].z - shimazu.z) < 110) &&
        konishi.cohorts.some(g => g.n && enemy.cohorts.some(h => h.n && Math.hypot(h.x-g.x, h.z-g.z) < 35));
    }
    if (e.id === 'sutegamari') guards.explainedBeforeDrop = !S.units.some(u => u.hidden && u.used);
    if (['sute_first','sute_again','chojuin'].includes(e.id)) {
      const guard = S.byId[e.speakerUnit];
      const g = S.cohorts[e.speakerGroup];
      guards.calls.push(guard.used && guard.cohorts.includes(g) && g.n > 0 &&
        g.x === e.place.x && g.z === e.place.z && Math.hypot(g.x - guard.hx, g.z - guard.hz) <= guard.r &&
        shimazu.cohorts.every(m => !m.n || Math.hypot(g.x - m.x, g.z - m.z) > shimazu.r) && e.speakerUnit === ({sute_first:'sute1', sute_again:'sute5', chojuin:'sute8'})[e.id]);
    }
    if (e.id === 'sakon') foot.woundedAt = e.t;
    if (e.id === 'ukita_flee') formation.atCollapse = {
      t: e.t, present: ukita.parts.filter(p => p.status !== 'gone').length,
    };
    if (e.id === 'ishida_isolated' && e.column) {
      const u = S.byId[e.column];
      formation.advance = { id: u.id, t: e.t, to: u.order.target, distance: Math.hypot(u.x - ishida.x, u.z - ishida.z) };
    }
    if (e.id === 'otani_push') defense.cardTime = e.t;
    if (e.id === 'breakout') atBreakout = {
      ishidaDispersed: ishida.status === 'gone' && ishida.n > 0,
      kobayaHolding: kobayakawa.order.type === 'hold',
      toShimazu: Math.hypot(kobayakawa.x - shimazu.x, kobayakawa.z - shimazu.z),
      toOtaniCamp: Math.hypot(kobayakawa.x - otani.def0x(), kobayakawa.z - otani.def0z()),
    };
  });
  S.listeners.push((e) => ev.push(`${hhmm(e.t)} ${e.id}${e.n !== undefined ? ' n=' + e.n : ''}`));
  let lastTrace = 0;
  while (!S.over && S.t < 17 * 3600 + 60) {
    stepSim(S, brain);
    const advance = formation.advance;
    if (advance && S.t === advance.t + 120) {
      const u = S.byId[advance.id];
      advance.closed = advance.distance - Math.hypot(u.x - ishida.x, u.z - ishida.z);
    }
    // カードを履歴から開き直したときにも描画される、ステップ完了時点を検査する。
    if (process.env.PROBE && S.t >= 43500 && S.t <= 47000 && S.t % 60 === 0) console.log('探', hhmm(S.t), 'dist', Math.round(Math.hypot(otani.x-kobayakawa.x,otani.z-kobayakawa.z)), 'fromMatsuo', Math.round(fromMatsuo()), kobayakawa.order.type, kobayakawa.side, 'n', Math.round(otani.n), Math.round(kobayakawa.n), 'kill', Math.round(otani.killed), Math.round(kobayakawa.killed), 'con', otani.contacts.map(u=>u.id).join('/'), '|', kobayakawa.contacts.map(u=>u.id).join('/'), 'brk', isBroken(otani), 'retreats', defense.retreats);
    if (S.t === defense.cardTime) defense.inContactAtCard = otani.contacts.includes(kobayakawa) &&
      kobayakawa.contacts.includes(otani) && otani.killed > 0 && kobayakawa.killed > 0 &&
      retreatStart !== null && retreatStart - fromMatsuo() > 35;
    if (kobayakawa.side === 'E' && kobayakawa.order.type === 'move') {
      if (retreatStart === null) retreatStart = fromMatsuo();
    } else if (retreatStart !== null) {
      if (retreatStart - fromMatsuo() > 50 && !isBroken(otani)) defense.retreats++;
      retreatStart = null;
    }
    const present = ukita.parts.filter(p => p.status !== 'gone');
    if (!isBroken(ukita)) {
      for (const [i, p] of present.entries()) for (const q of present.slice(i + 1)) {
        formation.maxWidth = Math.max(formation.maxWidth, Math.hypot(p.x - q.x, p.z - q.z));
      }
    }
    if (isBroken(ukita.flag) && formation.commandRoutTime === null) formation.commandRoutTime = S.t;
    if (ukita.parts.some(p => p.fighting) && ukita.flag.killed === 0 && !ukita.flag.fighting) formation.attackingFront = true;
    if (ukita.parts.some(isBroken) && ukita.parts.some(p => !isBroken(p)) && !isBroken(ukita)) formation.partialRout = true;
    if (Math.abs(ukita.n - present.reduce((sum, p) => sum + p.n, 0)) > 0.001) formation.totalsMatch = false;
    for (const u of [sakon, gamo]) {
      if (u.status !== 'gone') foot.maxHeight = Math.max(foot.maxHeight, groundAtUnit(u));
    }
    if (!S.fired.has('sakon') && sakon.contacts.includes(S.byId.kuroda)) foot.sakonFoughtKuroda = true;
    if (!isBroken(gamo) && gamo.fighting) foot.gamoFought = true;
    if (S.t === foot.woundedAt + 60) {
      const betweenPosts = (sakon.def0x() + gamo.def0x()) / 2;
      foot.sakonFellBack = sakon.n > 0 && sakon.order.type === 'hold' && sakon.x < gamo.def0x() &&
        sakon.cohorts.every(g => !g.n || g.x < betweenPosts);
    }
    if (!isBroken(ishida)) maxCampOffset = Math.max(maxCampOffset, Math.hypot(ishida.x - ishida.def0x(), ishida.z - ishida.def0z()));
    if (trace && S.t - lastTrace >= 1800) {
      lastTrace = S.t;
      console.log('--', hhmm(S.t), S.units.filter((u) => !['mori','kikkawa','ankokuji','natsuka','chosokabe','ikeda','asano','yamauchi','arima'].includes(u.id))
        .map((u) => `${u.name.slice(0, 4)}${u.side}:${Math.round(u.n)}/${u.morale.toFixed(2)}${u.status === 'rout' ? 'R' : u.status === 'gone' ? 'G' : ''}`).join(' '));
    }
  }
  return { S, ev, maxCampOffset, atBreakout, foot, formation, defense, guards, fightingAtShimazu };
}

const args = process.argv.slice(2);
const opt = {};
const i = args.indexOf('--if');
if (i >= 0) for (const kv of args[i + 1].split(',')) { const [k, v] = kv.split('='); opt[k] = v; }
const { S, ev, maxCampOffset, atBreakout, foot, formation, defense, guards, fightingAtShimazu } = run(opt, args.includes('--trace'));
console.log(ev.filter((e) => !e.includes('gone:')).join('\n'));
const T = sideTotals(S);
console.log(`結果: ${S.result?.winner} @${S.result ? hhmm(S.result.t) : '-'}  西軍損害 ${Math.round(T.W.killed)} / 東軍損害 ${Math.round(T.E.killed)}`);
if (!Object.keys(opt).length) {
  const t = (id) => { const e = S.log.find((x) => x.id === id); return e ? e.t / 3600 : null; };
  const stand = S.log.find(e => e.id === 'toyohisa_stand');
  const gap = stand && Math.hypot(stand.rear.x-stand.lead.x,stand.rear.z-stand.lead.z);
  const checks = [
    ['豊久が立ち止まるのは追手の組が最後尾から25m以内に達し、義弘がまだ離脱していない時', stand && gap <= 25 &&
      stand.t < S.flags.escapeAt && S.cohorts[stand.rearGroup].company.unit.id === 'toyohisa' &&
      S.cohorts[stand.leadGroup].company.unit.id === stand.pursuer],
    ['落馬・被弾の位置と向きを履歴に残す', ['honda_fall','ii_wound'].every(id => {
      const impact = S.log.find(e=>e.id===id)?.impact;
      return impact && [impact.x,impact.z,impact.yaw].every(Number.isFinite);
    })],
    [`宇喜多勢は局地的な後退も含めて一つの戦線に留まる（備の最大間隔 ${Math.round(formation.maxWidth)} m）`, formation.maxWidth < 550],
    ['総崩れの解説は六隊が戦場にいる本隊退却開始から1ステップ以内', formation.atCollapse?.present === 6 &&
      formation.commandRoutTime !== null && Math.abs(formation.atCollapse.t - formation.commandRoutTime) <= 2],
    ['撃退カードの時点で大谷本隊と小早川勢が交戦し、小早川は松尾山側へ下がっている', defense.inContactAtCard],
    ['大谷本隊が健在なうちに小早川勢の後退が二度起きる', defense.retreats === 2],
    ['宇喜多勢の六隊は各2,000〜3,000人で計17,000人、西軍総兵数にも一度だけ算入', S.byId.ukita.parts.length === 6 && S.byId.ukita.parts.every(p => p.n0 >= 2000 && p.n0 <= 3000) && S.byId.ukita.parts.reduce((n, p) => n + p.n0, 0) === 17000 && T.W.n0 === UNITS.filter(u => u.side === 'W' && !u.hidden).reduce((n, u) => n + u.n, 0)],
    ['宇喜多勢の前方の備が本隊より先に交戦し、一部が潰走しても他隊は戦闘を続ける', formation.attackingFront && formation.partialRout],
    ['宇喜多隊の表示用兵数は戦場に残る備の合計で、総崩れの解説は一度だけ', formation.totalsMatch && S.log.filter(e => e.id === 'ukita_flee').length === 1 && !S.log.some(e => e.unit?.startsWith('ukita_'))],
    [`蒲生・島の両隊は戦闘から離脱まで笹尾山の麓に収まる（最高 ${foot.maxHeight.toFixed(0)} m）`, foot.gamoFought && foot.maxHeight < 175],
    ['左近は黒田隊と交戦し、被弾から1分以内に前列も柵内へ戻って隊を立て直す', S.byId.sakon.def0x() > S.byId.gamo.def0x() && foot.sakonFoughtKuroda && foot.sakonFellBack],
    ['蒲生の残兵は麓を退いてから石田本隊に合流する', S.fired.has('gamo_merge') && S.fired.has('rule:gamo_joined') && S.byId.gamo.order.done && S.byId.gamo.n === 0],
    [`石田本隊は潰走まで笹尾山の本陣を維持（最大変位 ${maxCampOffset.toFixed(1)} m）`, maxCampOffset < 1],
    ['島津が動くまでに石田隊の残兵は戦場を離脱', atBreakout?.ishidaDispersed],
    [`退き口開始時、小早川は大谷陣跡付近で停止（大谷まで ${atBreakout?.toOtaniCamp.toFixed(0)} m、島津まで ${atBreakout?.toShimazu.toFixed(0)} m）`, atBreakout?.kobayaHolding && atBreakout.toOtaniCamp < 450 && atBreakout.toShimazu > 650],
    ['小早川寝返り 12:00±30分', Math.abs(t('kobaya_betray') - 12.1) <= 0.5],
    ['大谷吉継の自害 12:40〜13:50', t('yoshitsugu') >= 12.66 && t('yoshitsugu') <= 13.84],
    ['東軍勝利 13:00〜14:45', t('east_win') >= 13 && t('east_win') <= 14.75],
    ['三成の離脱、左近の最期、東軍の勝利、島津の退き口の順で描く', (() => {
      const ids = S.log.map(e => e.id);
      const order = ['mitsunari_flee', 'sakon_last', 'east_win', 'shimazu_alone'].map(id => ids.indexOf(id));
      return order[0] >= 0 && order.slice(1).every((i, n) => i > order[n]);
    })()],
    ['小西が先に退き、宇喜多の備の後退を挟んで15分以上後に総崩れになる',
      t('konishi_flee') < t('ukita_pressure') && t('ukita_pressure') < t('ukita_flee') &&
      t('ukita_flee') - t('konishi_flee') >= 15 / 60],
    ['宇喜多の総崩れの後、映す東軍が笹尾山への距離を実際に詰める',
      t('ishida_isolated') > t('ukita_flee') && formation.advance?.to === 'ishida' && formation.advance.closed > 50],
    ['石田隊は正午まで持ちこたえる', t('mitsunari_flee') >= 12.5],
    ['初回の捨て奸は説明・分遣・発話の順で、説明中は分遣兵がいない', guards.explainedBeforeDrop &&
      t('sutegamari') < t('sute:sute1') && t('sute:sute1') < t('sute_first')],
    ['最初の組・九組目・盛淳の声は、それぞれ本隊を離れた生存兵の位置に出る', guards.calls.length === 3 && guards.calls.every(Boolean)],
    ['小西の敗兵が島津に迫り、東軍と入り乱れている間に一度だけ義弘が号令する', fightingAtShimazu &&
      S.log.filter(e => e.id === 'shimazu_shoot').length === 1 && t('konishi_pressure') < t('shimazu_shoot') && t('shimazu_shoot') < t('konishi_flee') && t('ukita_pressure') < t('ukita_flee')],
    ['三成と左近の場面を終えてから島津の退き口に入り、戦後の家康へ続く', (() => {
      const scenes = ['mitsunari_flee', 'sakon_last', 'shimazu_alone', 'breakout', 'shimazu_escape', 'shimazu_legacy', 'kubi'];
      const order = S.log.filter(e => scenes.includes(e.id)).map(e => e.id);
      return order.join() === scenes.join();
    })()],
    ['島津の生還 30〜400', (() => { const e = S.log.find((x) => x.id === 'shimazu_escape'); return e && e.n >= 30 && e.n <= 400; })()],
    ['豊久討死', t('toyohisa_die') !== null],
    ['井伊負傷', t('ii_wound') !== null],
    ['南宮山の撤収は西軍主力が崩れてから島津の場面が始まるまでに一度だけ', S.log.filter(e=>e.id==='nangu_withdraw').length===1 &&
      t('nangu_withdraw') > t('ukita_flee') && t('nangu_withdraw') < t('shimazu_alone')],
    ['義弘と豊久の結末を見届けてから戦後へ進む', t('shimazu_legacy') >= t('toyohisa_die') &&
      t('kubi') > t('shimazu_legacy') && t('shimazu_legacy') > t('shimazu_escape')],
    ['南宮山は戦わず（毛利の損害0）', S.byId.mori.killed < 1],
    ['島左近は撃たれてから崩れる', t('sakon') !== null && t('sakon') <= (t('rout:sakon') ?? 99)],
    ['小西隊は小早川の寝返り後に崩れる', t('konishi_flee') >= t('kobaya_betray')],
    ['島津は退き口まで無傷に近い（9割以上）', (() => { const e = S.log.find((x) => x.id === 'breakout'); return e && e.shimazuN >= 0.9 * 900; })()],
  ];
  let ok = 0;
  for (const [name, pass] of checks) { console.log(pass ? 'PASS' : 'FAIL', name); if (pass) ok++; }
  console.log(`${ok}/${checks.length}`);
  process.exitCode = ok === checks.length ? 0 : 1;
}
