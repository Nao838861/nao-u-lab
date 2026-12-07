// node tools/cannae_test.mjs [兵数倍率] [乱数] [--training=0.52] [--finish]
import assert from 'node:assert/strict';
import { FIELD_PRESETS, fieldBattle } from '../js/fieldscenarios.js';

const args = process.argv.slice(2);
const [scale = 1, seed = 13057] = args.filter(arg => !arg.startsWith('--')).map(Number);
const preset = structuredClone(FIELD_PRESETS.cannae);
const trainingArg = args.find(arg => arg.startsWith('--training='));
if (trainingArg) {
  const value = Number(trainingArg.slice('--training='.length));
  assert.ok(Number.isFinite(value) && value >= 0 && value <= 1);
  preset.units[1][0].training = value;
}
const sim = fieldBattle(preset, scale, seed);
const blue = sim.units.filter(u => !u.side), red = sim.units.filter(u => u.side);
const [horse, north, center, south] = blue, [romanHorse, , legion] = red;
const frontX = u => Math.max(...u.troops.map(s => s.x));
const arc = blue.filter(u => u.arcOffset != null).sort((a,b) => a.arcOffset-b.arcOffset);
assert.equal(arc.length, 7);
for (let i = 0; i < 3; i++) {
  assert.ok(frontX(arc[i]) < frontX(arc[i+1]));
  assert.ok(frontX(arc[6-i]) < frontX(arc[5-i]));
}
assert.ok(frontX(north) < frontX(arc[0]) && frontX(south) < frontX(arc[6]));
assert.equal(red.filter(u => u.romanRow != null).length, 9);
assert.ok(horse.n > blue[4].n * 2);
const span = key => Math.max(...sim.soldiers.map(s => s[key])) - Math.min(...sim.soldiers.map(s => s[key]));
if (scale === 1) assert.ok(span('y') >= 1.95 * span('x'), '開幕の戦場は奥行きの約二倍の幅');
const reserves = red.filter(u => u.romanRow > 0);
const infantryContacts = new Map(reserves.map(u => [u.id, new Set()]));
let contactX;
const events = {};
const mark = name => { events[name] ??= Math.round(sim.time * 10) / 10; };
for (let tick = 0; tick < 2400 && !sim.finished; tick++) {
  sim.step();
  if (tick % 6 !== 0) continue;
  const riders = romanHorse.troops;
  if (riders.some(s => s.inContact)) mark('川側騎兵接触');
  const inFlight = riders.filter(s => s.st === 2 || s.st === 4).length;
  if (inFlight >= riders.length / 2) mark('川側騎兵の半数が壊走');
  if (inFlight >= riders.length * .8) mark('川側騎兵の八割が壊走');
  if (riders.every(s => s.st >= 3)) mark('川側騎兵の生存者が全員離脱');
  if (sim.time <= 40) for (const u of reserves) {
    if (blue.some(v => v.type === 'foot' && v.stats.good)) {
      assert.notEqual(sim.units[u.cmd.target]?.type, 'horse', u.name + 'が歩兵戦を離れて騎兵を目標にした');
    }
    for (const s of u.troops) {
      if (s.st < 2 && s.inContact && sim.units[s.contactUnit]?.type === 'foot') infantryContacts.get(u.id).add(s.id);
    }
  }
  if (center.stats.ties && contactX == null) { contactX = center.ax; mark('中央接触'); }
  if (center.cmd.frontOrder === 'yield' && center.frontActing > 0) mark('中央の兵が後退に応じる');
  if (contactX != null && center.stats.good > center.n / 2 && contactX - center.ax > 85 * Math.sqrt(scale) &&
      center.ax < Math.min(north.ax, south.ax)) mark('中央後退');
  // 縦深のあるローマ隊のうち、戦える兵の一割以上が両翼の間へ実際に入ったか。
  if (events['中央後退'] && !events['ローマ前列進入']) {
    const inside = legion.troops.filter(s => s.st < 2 && s.x < Math.min(north.ax, south.ax) &&
      s.y > north.ay && s.y < south.ay);
    if (inside.length >= legion.n * .1) mark('ローマ前列進入');
  }
  if (romanHorse.firstBreak && romanHorse.stats.good <= romanHorse.n / 2) mark('対面騎兵壊走');
  if (events['対面騎兵壊走'] && horse.cmd.k === 'move' && horse.ax > legion.ax &&
      horse.ay >= sim.H / 2 - 100 * Math.sqrt(scale)) mark('背後へ横断');
  if (events['背後へ横断'] && horse.cmd.k === 'charge' && red.some(v => v.id === horse.cmd.target && v.file === 1) && horse.ax > legion.ax)
    mark('背後から突撃');
  if (events['背後から突撃'] && !events['ローマ歩兵後方で接触']) {
    const contacts = horse.troops.filter(s => {
      const other = sim.units[s.contactUnit];
      return s.st < 2 && s.inContact && other?.side === legion.side && other.type === 'foot' && s.x > other.ax;
    });
    if (contacts.length >= 3) {
      mark('ローマ歩兵後方で接触');
      console.log('接触相手', [...new Set(contacts.map(s => sim.units[s.contactUnit].name))]);
    }
  }
  if (events['ローマ歩兵後方で接触'] && sim.time >= 40) break;
}
console.log({ scale, seed, events, reserveFootContacts: reserves.map(u => infantryContacts.get(u.id).size) });
console.log('川側騎兵', { training: romanHorse.training, rallied: romanHorse.rallied || 0,
  escaped: romanHorse.troops.filter(s => s.st === 4).length, casualties: romanHorse.troops.filter(s => s.st === 3).length });
if (!trainingArg && scale === 1 && seed === 13057) {
  assert.ok(events['川側騎兵の八割が壊走'] - events['川側騎兵接触'] < 7);
  assert.ok(events['川側騎兵の生存者が全員離脱'] < 40);
  assert.ok(romanHorse.troops.filter(s => s.st === 4).length >= romanHorse.n * .8);
  assert.equal(romanHorse.rallied || 0, 0);
}
for (const u of reserves) assert.ok(infantryContacts.get(u.id).size >= u.n * .05, u.name + 'の歩兵戦への参加');
for (const event of ['中央接触', '中央の兵が後退に応じる', '中央後退', 'ローマ前列進入'])
  assert.ok(events[event], event);
if (!trainingArg) {
  for (const event of ['対面騎兵壊走', '背後へ横断', '背後から突撃', 'ローマ歩兵後方で接触']) assert.ok(events[event], event);
}
assert.ok(events['中央接触'] < events['中央の兵が後退に応じる'] &&
  events['中央の兵が後退に応じる'] < events['中央後退']);
if (process.argv.includes('--finish')) {
  while (!sim.finished && sim.time < 300) sim.step();
  console.log({ time: Math.round(sim.time), finished: sim.finished, decision: sim.stats().decision,
    active: [blue, red].map(side => side.reduce((n, u) => n + u.stats.good, 0)),
    fleeing: [blue, red].map(side => side.reduce((n, u) => n + u.stats.fall, 0)) });
}
