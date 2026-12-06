import { ROUTE_VALUES, sampleRoute } from './fieldroute.js';

// 1刻みに計算する範囲を分け、結果の書き込みは全担当が終わってから行う。
// 各ブラウザの通常の Worker と転送可能バッファのみを使う。
export function createRoutePool(size) {
  const helpers = [];
  function dispose() {
    for (const helper of helpers) {
      helper.worker.terminate();
      helper.finish?.(null);
    }
    helpers.length = 0;
  }
  try {
    for (let i=0; i<size; i++) {
      const worker = new Worker(new URL('./fieldrouteworker.js', import.meta.url), { type: 'module' });
      const helper = { worker, buffer: null, finish: null, failed: false };
      const fail = () => {
        helper.failed = true;
        worker.terminate();
        helper.finish?.(null);
      };
      worker.onerror = e => { e.preventDefault(); fail(); };
      worker.onmessageerror = fail;
      worker.onmessage = ({ data }) => helper.finish?.(data);
      helpers.push(helper);
    }
  } catch { dispose(); }
  return {
    dispose,
    run(input, result) {
      const available = helpers.filter(h => !h.failed);
      if (!available.length || input.count < 4096) { sampleRoute(input, 0, input.count, result); return; }
      const cut = i => Math.floor(input.count * i / (available.length+1));
      const jobs = available.map((helper, i) => new Promise(resolve => {
        const from = cut(i+1), to = cut(i+2), length = (to-from)*ROUTE_VALUES;
        if (!helper.buffer || helper.buffer.byteLength < length*8) helper.buffer = new ArrayBuffer(length*8);
        helper.finish = buffer => {
          helper.finish = null;
          helper.buffer = buffer;
          if (buffer) result.set(new Float64Array(buffer, 0, length), from*ROUTE_VALUES);
          else sampleRoute(input, from, to, result, 0);
          resolve();
        };
        try {
          helper.worker.postMessage({ input, from, to, buffer: helper.buffer }, [helper.buffer]);
        } catch {
          helper.failed = true;
          helper.worker.terminate();
          helper.finish(null);
        }
      }));
      sampleRoute(input, 0, cut(1), result);
      return Promise.all(jobs);
    },
  };
}
