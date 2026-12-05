// 実験室（HTML）と写し（js/labcore.js）を同じ状況・同じ乱数で回し、結果が一致するか比べる。
//   node tools/labcore_parity.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const html = fs.readFileSync(path.join(here, '..', '..', 'BATTLE_LAB_DOT_V6.html'), 'utf8');
const src = html.slice(html.indexOf('function battle('), html.indexOf("if(typeof module!=='undefined')"));
const lab = { exports: {} };
new Function('module', src + '\nmodule.exports={battle};')(lab);
const core = await import('../js/labcore.js');

const MODES = ['front', 'early', 'late', 'qualityEqual', 'quality', 'wedge', 'wedgeBrace', 'wedgeFracture', 'footCharge'];
const run = (battle, mode) => {
  const sim = battle(mode);
  for (let i = 0; i < 30 * 240 && !sim.finished; i++) sim.step();
  const st = sim.stats();
  return { end: +sim.time.toFixed(2), decision: st.decision, deaths: st.deaths.join('/'), wounded: st.wounded.join('/'), routed: st.routed.join('/'), escaped: st.escaped.join('/'), rotations: st.rotations.join('/') };
};
let ok = true;
for (const mode of MODES) {
  const a = run(lab.exports.battle, mode), b = run(core.battle, mode);
  const same = JSON.stringify(a) === JSON.stringify(b);
  ok &&= same;
  console.log(`${same ? '一致' : '不一致'}  ${mode.padEnd(14)} ${JSON.stringify(a)}${same ? '' : '\n                       ' + JSON.stringify(b)}`);
}
console.log(ok ? 'すべて一致' : '不一致あり');
if (!ok) process.exitCode = 1;
