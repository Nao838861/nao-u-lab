// 通常ブラウザの module Worker を使い、固定刻み・命令・障害時の復元を同期版と照合する。
import puppeteer from 'puppeteer';
const browser = await puppeteer.launch({ headless: true });
try {
  const page = await browser.newPage();
  // 同一オリジンの軽い文書から起動し、Workerのモジュール読み込みにも通常のHTTPを使う。
  await page.goto('http://localhost:8001/sengoku-campaign/mock/style.css');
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
          if (tick === 135 || tick === 210 || tick === 235) {
            const command = { kind: 'front', id: 0, intent: tick === 135 ? 'press' : tick === 210 ? 'yield' : 'normal' };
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
            throw Error('固定刻みが同期版と不一致 ' + JSON.stringify({
              tick, received, delivered, actual: view.time, expected: reference.time, fail,
            }));
          if (view.units[0].cmd.frontOrder !== reference.units[0].cmd.frontOrder ||
              view.units[0].frontActing !== reference.units[0].frontActing) throw Error('交戦方針または応じた人数の不一致');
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
    // カンネーと同じ補助Workerを実際に起動する。1本が計算中に失われてもその区間を回収する。
    const { FIELD_PRESETS } = await import('./js/fieldscenarios.js');
    const { createRoutePool } = await import('./js/fieldroutepool.js');
    const helpers = [];
    let replies = 0;
    window.Worker = class extends NativeWorker {
      constructor(...args) {
        super(...args);
        helpers.push(this);
        this.addEventListener('message', () => replies++);
      }
    };
    const pool = createRoutePool(2);
    try {
      const a = fieldBattle(FIELD_PRESETS.cannae, 1, 13057), b = fieldBattle(FIELD_PRESETS.cannae, 1, 13057);
      // 短い試験でも敵と逃走兵の寄与が発生するよう、同じ位置に接触中の小集団を置く。
      for (const sim of [a, b]) {
        const blue = sim.units.find(u => !u.side && u.type === 'foot').troops;
        const red = sim.units.find(u => u.side && u.type === 'foot').troops;
        for (let i=0; i<12; i++) {
          red[i].x = blue[i].x + 6;
          red[i].y = blue[i].y;
          if (i % 3 === 0) { red[i].st = 2; red[i].m = .15; }
        }
        sim.refresh();
      }
      for (let tick=1; tick<=12; tick++) {
        a.step();
        const ready = b.step(pool);
        if (tick === 8) helpers[0].dispatchEvent(new Event('error', { cancelable: true }));
        if (ready) await ready;
        if (JSON.stringify(a.stats()) !== JSON.stringify(b.stats())) throw Error('並列集計の不一致');
        for (const s of a.soldiers) for (const key of ['x','y','m','energy','nerve','localResult','localSupport','rankPressure','moraleEdge','frontForce']) {
          if (s[key] !== b.soldiers[s.id][key]) throw Error('補助Workerの計算値の不一致 ' + [tick,s.id,key]);
        }
      }
      if (helpers.length !== 2 || replies !== 4) throw Error('補助Workerの分担・障害時の継続を確認できない');
    } finally { pool.dispose(); window.Worker = NativeWorker; }
    return 'Worker・途中の命令・終局と、12600人の並列集計・補助Worker障害時の一致を確認';
  }));
} finally { await browser.close(); }
