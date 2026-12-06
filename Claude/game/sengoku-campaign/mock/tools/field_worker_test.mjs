// 通常ブラウザの module Worker を使い、固定刻み・命令・障害時の復元を同期版と照合する。
import puppeteer from 'puppeteer';
const browser = await puppeteer.launch({ headless: true });
try {
  const page = await browser.newPage();
  await page.setRequestInterception(true);
  page.on('request', req => req.isNavigationRequest()
    ? req.respond({ contentType: 'text/html', body: '<!doctype html>' }) : req.continue());
  await page.goto('http://localhost:8001/sengoku-campaign/mock/');
  console.log(await page.evaluate(async () => {
    const { fieldBattle } = await import('./js/fieldscenarios.js');
    const { createFieldRunner } = await import('./js/fieldrunner.js');
    const { applyLabOrder } = await import('./js/laborders.js');
    const options = { preset: { units: [[{ n: 80 }], [{ n: 100 }]] }, scale: 1, seed: 823 };
    const next = () => new Promise(resolve => setTimeout(resolve, 1));
    const NativeWorker = window.Worker;
    let worker, delivered;
    window.Worker = class extends NativeWorker {
      constructor(...args) {
        super(...args); worker = this; delivered = 0;
        this.addEventListener('message', e => { if (e.data.buffer) delivered++; });
      }
    };
    for (const fail of [false, true]) {
      const reference = fieldBattle(options.preset, 1, options.seed);
      reference.setAI(0, false);
      const initial = fieldBattle(options.preset, 1, options.seed);
      initial.setAI(0, false);
      const runner = createFieldRunner(initial, options, 0);
      try {
        for (let tick = 0; tick < 4000 && !reference.finished; tick++) {
          if (tick === 0 || tick === 120) {
            const command = { kind: tick ? 'attack' : 'brace', id: 0, target: 1 };
            applyLabOrder(reference, command); runner.order(command);
          }
          if (fail && tick === 150) {
            if (delivered !== tick) throw Error('復元前にWorkerで進行していない');
            worker.dispatchEvent(new Event('error'));
          }
          reference.step();
          const deadline = performance.now() + 5000;
          let received = runner.advance(reference.dt + 1e-12);
          while (!received && performance.now() < deadline) { await next(); received = runner.advance(0); }
          const view = runner.view;
          if (!received || view.time !== reference.time || view.finished !== reference.finished)
            throw Error('固定刻みが同期版と不一致 ' + tick);
          if (tick % 30 === 0 || reference.finished) {
            if (JSON.stringify(view.stats()) !== JSON.stringify(reference.stats())) throw Error('集計の不一致');
            if (reference.units.some((u, i) => view.units[i].pursuing !== u.pursuing)) throw Error('追撃人数の不一致');
            if (reference.units.some((u, i) => view.units[i].a !== u.a || !!view.units[i].facingRout !== !!u.facingRout)) throw Error('部隊の向きの不一致');
            if (reference.units.some((u, i) => view.units[i].relieving !== u.relieving)) throw Error('後列交代の組数が不一致');
            for (const s of reference.soldiers) {
              const drawn = view.soldiers[s.id];
              if (!!drawn.chasing !== !!s.chasing) throw Error('追撃中の兵の転送値の不一致');
              if (!!drawn.regrouping !== !!s.regrouping) throw Error('再集結状態の転送値の不一致');
              for (const key of ['x', 'y', 'vx', 'vy', 'st', 'nerve', 'energy', 'm']) {
                if (drawn[key] !== Math.fround(s[key])) throw Error('兵の転送値の不一致 ' + [tick, s.id, key]);
              }
            }
          }
        }
        if (!reference.finished) throw Error('決着前に上限に達した');
        if (!fail && delivered !== Math.round(reference.time / reference.dt)) throw Error('Workerで終局に達していない');
      } finally { runner.dispose(); }
    }
    return 'Worker・途中の命令・同期版への復帰を終局まで照合';
  }));
} finally { await browser.close(); }
