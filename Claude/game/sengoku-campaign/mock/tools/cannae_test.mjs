// node tools/cannae_test.mjs [兵数倍率] [乱数]。観戦と同じ入口で隊の実位置と接触を調べる。
import assert from 'node:assert/strict';
import { FIELD_PRESETS, fieldBattle } from '../js/fieldscenarios.js';

const scale = Number(process.argv[2] ?? 1), seed = Number(process.argv[3] ?? 13057);
const sim = fieldBattle(FIELD_PRESETS.cannae, scale, seed);
const [horse, north, center, south, , romanHorse, , legion] = sim.units;
let withdrawalX;
const events = {};
const mark = name => { events[name] ??= Math.round(sim.time * 10) / 10; };
for (let tick = 0; tick < 2400 && !sim.finished; tick++) {
  sim.step();
  if (tick % 6 !== 0) continue;
  if (center.cmd.facing === 0) withdrawalX ??= center.ax;
  if (center.stats.good > center.n / 2 && withdrawalX - center.ax > 85 * Math.sqrt(scale) &&
      center.ax < Math.min(north.ax, south.ax)) mark('中央後退');
  // 縦深のあるローマ隊のうち、戦える兵の一割以上が両翼の間へ実際に入ったか。
  if (events['中央後退'] && !events['ローマ前列進入']) {
    const inside = legion.troops.filter(s => s.st < 2 && s.x < Math.min(north.ax, south.ax) &&
      s.y > north.ay && s.y < south.ay);
    if (inside.length >= legion.n * .1) mark('ローマ前列進入');
  }
  if (romanHorse.firstBreak && romanHorse.stats.good <= romanHorse.n / 2) mark('対面騎兵壊走');
  if (events['対面騎兵壊走'] && horse.cmd.k === 'move' && horse.ax > legion.ax &&
      horse.ay >= legion.ay - 100 * Math.sqrt(scale)) mark('背後へ横断');
  if (events['背後へ横断'] && horse.cmd.k === 'charge' && horse.cmd.target === legion.id && horse.ax > legion.ax)
    mark('背後から突撃');
  if (events['背後から突撃']) {
    const contacts = horse.troops.filter(s => {
      const other = sim.units[s.contactUnit];
      return s.st < 2 && s.inContact && other?.side === legion.side && other.type === 'foot' && s.x > other.ax;
    });
    if (contacts.length >= 3) {
      mark('ローマ歩兵後方で接触');
      console.log('接触相手', [...new Set(contacts.map(s => sim.units[s.contactUnit].name))]);
      break;
    }
  }
}
console.log({ scale, seed, events });
for (const event of ['中央後退', 'ローマ前列進入', '対面騎兵壊走', '背後へ横断', '背後から突撃', 'ローマ歩兵後方で接触'])
  assert.ok(events[event], event);
