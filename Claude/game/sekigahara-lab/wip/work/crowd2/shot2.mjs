// 大谷の備え 13:05、柵を抜ける兵の前後。node shot2.mjs <版> <出力>
import { up } from './base.mjs'; import fs from 'node:fs'; const [d, out] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true }); const { p, close } = await up(d, 'high', 1280, 720);
try { await p.evaluate(async () => { document.getElementById('start').hidden = true; const g = window.__g; g.controls.enableDamping = false; g.controls.maxDistance = 1e5; g.play.autoCam = false; await window.__seek(13.05 * 3600, false); g.setPlaying(true); g.play.speed = 60; });
  // 盆地の奥を見る位置から（検査の taisen と同じ）進め、そのあと柵のそばへ寄って撮る
  await p.evaluate(() => { const g = window.__g, X = -2511, Z = -219, y = g.heightAt(X, Z); for (let i = 0; i < 170; i++) { g.camera.position.set(X, y + 200, Z + 210); g.controls.target.set(X, y, Z); g.camera.lookAt(g.controls.target); window.__loop(); } });
  for (const [n, x, z, cx, cz, h] of [['otani_ue', -3252, 134, -3262, 100, 26], ['otani_yoko', -3254, 134, -3218, 104, 9]]) { await p.evaluate((x, z, cx, cz, h) => { const g = window.__g; g.setPlaying(false); for (let i = 0; i < 4; i++) { g.camera.position.set(cx, g.heightAt(cx, cz) + h, cz); g.controls.target.set(x, g.heightAt(x, z) + 1, z); g.camera.lookAt(g.controls.target); window.__loop(); } }, x, z, cx, cz, h); await p.screenshot({ path: `${out}/${n}.jpg`, type: 'jpeg', quality: 90 }); console.log(n); }
} finally { await close(); }
