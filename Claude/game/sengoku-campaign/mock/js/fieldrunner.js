import { fieldBattle } from './fieldscenarios.js';
import { applyLabOrder } from './laborders.js';
import { FIELD_STRIDE, packFieldFrame, readFieldFrame } from './fieldframe.js';

// 同時に飛ばす依頼は一件。表示の遅れが計算キューとして積み上がらないようにする。
export function createFieldRunner(initial, options, playSide) {
  const { soldiers, units, ai, W, H, dt } = initial;
  let stats = initial.stats();
  const view = { soldiers, units, ai, W, H, dt, time: 0, finished: false,
    stats: () => stats, impacts: [], shots: [], log: initial.log };
  let buffer = new ArrayBuffer(soldiers.length * FIELD_STRIDE * 4);
  let worker, ready = false, busy = false, pending = null, credit = 0;
  const commands = [], history = [];
  let fallback, replayIndex = 0;
  const seen = new WeakSet();
  function recover() {
    worker?.terminate();
    worker = null; pending = null; busy = false;
    fallback = fieldBattle(options.preset, options.scale, options.seed);
    if (playSide >= 0) fallback.setAI(playSide, false);
    buffer = new ArrayBuffer(soldiers.length * FIELD_STRIDE * 4);
    ready = true;
  }
  try {
    worker = new Worker(new URL('./fieldworker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      if (data.failed) recover();
      else if (data.ready) ready = true;
      else pending = data;
    };
    worker.onerror = recover;
    worker.onmessageerror = recover;
    worker.postMessage({ kind: 'init', ...options, playSide });
  } catch { recover(); }

  function receive(frame) {
    readFieldFrame(view, frame);
    for (const key of ['time', 'finished', 'impacts', 'shots', 'log', 'contactAt']) view[key] = frame[key];
    stats = frame.stats;
    buffer = frame.buffer;
    busy = false;
  }
  return {
    view,
    order(command) { commands.push(command); },
    advance(elapsed) {
      credit = Math.min(dt * 40, credit + elapsed);
      let changed = false;
      if (pending) {
        const elapsedSim = pending.time - view.time;
        receive(pending); pending = null; changed = true;
        credit = Math.max(0, credit - elapsedSim);
      }
      if (!ready || busy || view.finished || credit < dt) return changed;
      const steps = Math.floor(credit / dt);
      if (fallback) {
        const start = performance.now();
        // Worker起動失敗・中断時は同じ乱数と受理済み命令から最後の表示時刻まで復元する。
        while (fallback.time < view.time) {
          while (replayIndex < history.length && history[replayIndex].time <= fallback.time)
            applyLabOrder(fallback, history[replayIndex++].command);
          fallback.step();
          if (performance.now() - start > 12) return changed;
        }
        while (replayIndex < history.length) applyLabOrder(fallback, history[replayIndex++].command);
        for (const command of commands.splice(0)) applyLabOrder(fallback, command);
        let contact = view.contactAt ?? null;
        for (let i = 0; i < steps && !fallback.finished; i++) {
          fallback.step(); credit -= dt;
          if (contact === null && fallback.units.some(u => u.stats.ties)) contact = fallback.time;
          if (performance.now() - start > 12) break;
        }
        const frame = packFieldFrame(fallback, buffer, seen);
        frame.contactAt = contact;
        receive(frame);
        return true;
      }
      const batch = commands.splice(0);
      for (const command of batch) history.push({ time: view.time, command });
      busy = true;
      worker.postMessage({ steps, commands: batch, buffer }, [buffer]);
      return changed;
    },
    dispose() { worker?.terminate(); },
  };
}
