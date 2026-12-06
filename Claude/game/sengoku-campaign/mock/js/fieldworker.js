// 野戦の固定刻みを実行する。表示に必要な値だけを転送し、計算中のオブジェクトはここに残す。
import { fieldBattle } from './fieldscenarios.js';
import { applyLabOrder } from './laborders.js';
import { packFieldFrame } from './fieldframe.js';
import { createRoutePool } from './fieldroutepool.js';

let sim, pool, contactAt = null;
const seen = new WeakSet();
async function advance(data) {
  if (data.kind === 'init') {
    sim = fieldBattle(data.preset, data.scale, data.seed);
    const cores = navigator.hardwareConcurrency || 1;
    if (sim.soldiers.length >= 6000 && cores >= 4) pool = createRoutePool(cores >= 8 ? 2 : 1);
    if (data.playSide >= 0) sim.setAI(data.playSide, false);
    self.postMessage({ ready: true });
    return;
  }
  for (const command of data.commands) applyLabOrder(sim, command);
  const start = performance.now();
  for (let i = 0; i < data.steps && !sim.finished; i++) {
    const ready = sim.step(pool);
    if (ready) await ready;
    if (contactAt === null && sim.units.some(u => u.stats.ties)) contactAt = sim.time;
    if (performance.now() - start >= 20) break;
  }
  const frame = packFieldFrame(sim, data.buffer, seen);
  frame.contactAt = contactAt;
  self.postMessage(frame, [frame.buffer]);
}
self.onmessage = ({ data }) => {
  advance(data).catch(() => self.postMessage({ failed: true }));
};
