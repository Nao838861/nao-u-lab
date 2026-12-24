// 冒頭の説明に流す曲を作り、site/data/prelude.js に入れる。node tools/prelude.mjs [確かめ用の.wav]
// 予告編と同じ楽器と主題（自作）を使う。遠い太鼓と持続音から始め、手数を増やして高まり、解決しないまま張り詰めて本編を待つ。
// 47.7〜57.3秒の4小節は、ボタンが押されるまで繰り返す。64秒からは、押した時に鳴る一打。
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawnSync } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), js = path.join(root, 'site/js'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'prelude')); fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}'); for (const f of ['pvlist.js', 'pvaudio.js']) fs.copyFileSync(path.join(js, f), path.join(tmp, f));
const { makeAudio } = await import(pathToFileURL(path.join(tmp, 'pvaudio.js')).href), O = .3, HIT = 64; // O=頭の余白
const bar = (n) => O + n * 2.4;
function score({ B, M, TH, CH, S16, R, put, big, boom, taiko, odaiko, pon, drone, strings, brass, choir, koto, shaku, noh, biwa, spic, roar, crash, swell, shout, yo, heart, sing, chug, oh, sm, md, rif, riser }) {
  // 一（0〜3小節）：風と持続音。遠い大太鼓が、間を置いて近づいてくる
  drone(0, 21, .060, [26, 38], 1.1); drone(bar(4), 24, .045, [26, 33, 38], .5);
  put(odaiko, bar(0), .52, 0, 1.0, .82); put(boom, bar(0), .34, 0, .9); biwa(bar(0) + .3, [38, 45, 50, 57], .20);
  shaku(bar(0), [[1.5, 1.3, 69, -2.2], [2.9, .5, 67, -.6], [3.4, 1.5, 69, -.8, -.5], [5.7, .8, 74, -2.4], [6.5, .4, 75, -.5], [6.9, 1.9, 74, -.6, -1.2]], .16, -.1);
  put(odaiko, bar(1) + 1.2, .44, .2, 1.0, .84); put(odaiko, bar(2), .56, -.15, .9, .84); put(odaiko, bar(2) + 1.8, .36, .2, 1.0, .88); put(odaiko, bar(3), .62, 0, .8, .86); put(odaiko, bar(3) + .9, .40, .25, .8, .9); put(odaiko, bar(3) + 1.5, .48, -.25, .8, .9);
  put(pon, bar(1), .32, .3, .9); put(pon, bar(2) + 1.2, .36, .3, .9); yo(bar(3) + 1.0, .06); put(pon, bar(3) + 2.1, .42, .3, .9);
  strings(bar(2), 4.7, 45, .05, .3, { n: 6, trem: 8, att: 2.2, rel: .3, br: .4, sw: [.3, 1.5] }); strings(bar(3), 2.3, 57, .035, -.3, { n: 6, trem: 9, att: 1.2, rel: .2, br: .5, sw: [.3, 1.8] });
  // 二（4〜7小節）：鼓動が始まり、低い弦が刻む。主題の前半を、低い弦ひと組がつぶやくように
  for (let b = 4; b < 8; b++) { const i = b - 4, t = bar(b), k = i / 3; chug(i, t, M, .055 + .05 * k, .075 + .06 * k, 0, false); heart(t, .40 + .10 * k); heart(t + 1.2, .30 + .10 * k); put(odaiko, t, .50 + .10 * k, 0, .6, .9);
    sing(i, t, (a, d, n, p) => { strings(a, d, n - 12, .17 + .05 * k, .2, { n: 7, att: .12, br: .55, from: p && p - 12 }); if (i > 1) strings(a, d, n, .085, -.35, { n: 6, att: .14, br: .6, from: p }); }); if (i > 0) sm(t, ['', '....x.......x.x.', '..x.x...x.x.x.x.', 'x.x.x.xxx.x.xxxx'][i], .07 + .025 * i); if (i > 1) koto(t, CH[i][2] + 12, .10, -.4); }
  strings(bar(4), 9.4, 69, .022, -.4, { n: 6, trem: 10, att: 4, rel: .3, br: .8, sw: [.3, 2.2] }); swell(bar(7) + .9, 1.5, .13); yo(bar(7) + 1.1, .09, -.2);
  // 三（8〜11小節）：太鼓の歩みがそろい、三味線と金管が加わる。主題の後半を全員で
  crash(bar(8), .22); shout(bar(8), .13);
  for (let b = 8; b < 12; b++) { const i = b - 4, j = b - 8, t = bar(b), lv = .52 + .11 * j; rif(i, t, .13 + .012 * j); chug(i, t, M, .10 + .015 * j, .12 + .02 * j); oh(t, ['X.....x.X.......', 'X.....x.X...x...', 'X..x..x.X...x.x.', 'X..x..x.X.x.X.xx'][j], .56 + .08 * j); md(t, ['....x.......x...', '....x.....x.x...', '..x.x...x.x.x.x.', '..x.x.x.x.x.xxxx'][j], .15 + .03 * j); sm(t, S16, .08 + .02 * j);
    if (i < 7) sing(i, t, (a, d, n, p) => { strings(a, d, n, .19 * lv, -.3, { n: 9, br: 1, from: p, att: .07 }); strings(a, d, n - 12, .15 * lv, .15, { n: 6, br: .8, from: p && p - 12, att: .07 }); brass(a, d, n - 12, .20 * lv, .25, { n: 5, br: .7 + .4 * lv }); });
    else { strings(t, 2.3, 74, .13, -.3, { n: 9, br: 1, from: 76, sw: [.8, 1.4] }); brass(t, 2.3, 62, .16, .25, { n: 5, br: 1, sw: [.7, 1.5] }); }
    CH[i].slice(1, 4).forEach((n, k) => strings(t, M - .05, i === 7 && n === 66 ? 65 : n, .05 * lv, k * .35 - .35, { n: 5, att: .14, br: .5 })); }
  noh(bar(11) + 1.6, .8, 86, .07); swell(bar(11), 2.4, .20); riser(bar(10), 4.8, .10);
  // 四（12〜15小節）：頂へ。低音は「ラ」に居座り、上の和音だけが一段ずつせり上がる
  const UP = [[57, 60, 64, 69], [58, 62, 65, 70], [60, 64, 67, 72], [61, 64, 69, 73]];
  const climb = (t, i, lv) => { UP[i].forEach((n, k) => { strings(t, M - .04, n + 12, .060 * lv, k * .28 - .42, { n: 7, trem: k > 1 ? 12 : 0, att: .07, br: .9, sw: [.8, 1.25] }); if (k < 3) brass(t, M - .12, n, .085 * lv, .4 - k * .28, { n: 4, br: .9, att: .06, sw: [.75, 1.25] }); }); strings(t, M - .04, 33, .13 * lv, .3, { n: 6, br: .7, att: .05 }); brass(t, M - .1, 45, .10 * lv, .1, { n: 4, br: .8 }); choir(t, M - .1, UP[i][3], .050 * lv, -.1, [.7, 1.2]); };
  const walk = (t, i, lv) => { for (let q = 0; q < 16; q++) { const n = 45 + [0, 0, 12, 0, 13, 12, 7, 0, 0, 0, 12, 13, 15, 13, 12, 7][q]; spic(t + q * B / 4, n, (.13 + .03 * lv) * (q % 4 ? .72 : 1.1), .4); if (q % 2 === 0) spic(t + q * B / 4, 33, .13 * lv, .1); } };
  crash(bar(12), .30); shout(bar(12), .20);
  for (let b = 12; b < 16; b++) { const i = b - 12, t = bar(b), lv = .84 + .08 * i; climb(t, i, lv); walk(t, i, lv); oh(t, ['X.....x.X...x.x.', 'X..x..x.X...x.xx', 'X..x..x.X.x.X.xx', 'X.X.X.x.X.X.XxXX'][i], .74 + .07 * i); md(t, ['....x.....x.x...', '..x.x...x.x.x.x.', '..x.x.x.x.x.xxxx', 'x.x.xxx.x.xxxxxx'][i], .22 + .03 * i); sm(t, S16, .15 + .012 * i); if (i === 1 || i === 3) biwa(t, UP[i].map((n) => n - 12), .18); }
  roar(bar(13), 7.0, .05, 3, .4); swell(bar(15), 2.4, .26); riser(bar(14), 4.8, .13); shout(bar(15) + 1.8, .16);
  // 五（16〜23小節）：張り詰めたまま待つ。4小節を2回。2回目（20〜23）を繰り返しに使うので、同じものを置く
  for (let r = 0; r < 2; r++) { const o = 16 + r * 4; put(odaiko, bar(o), .9, 0, .7, .92); put(boom, bar(o), .55, 0, .8); for (let i = 0; i < 4; i++) { const t = bar(o + i); walk(t, i, .72); oh(t, ['X.....x.X.......', 'X.....x.X...x...', 'X..x..x.X...x.x.', 'X..x..x.X.x.X.xx'][i], .60 + .07 * i); md(t, ['............x...', '....x.......x.x.', '....x...x.x.x...', '..x.x.x.x.x.xxxx'][i], .18 + .03 * i); sm(t, S16, .11 + .018 * i); UP[i].forEach((n, k) => strings(t, M - .04, n + (k > 1 ? 12 : 0), .040 + .006 * i, k * .28 - .42, { n: 6, trem: k > 1 ? 11 : 0, att: .1, br: .7, sw: [.85, 1.2] })); strings(t, M - .04, 33, .09, .3, { n: 6, br: .6 }); if (i > 1) brass(t, M - .12, UP[i][0], .07, .3, { n: 4, br: .8, sw: [.6, 1.3] }); }
    shaku(bar(o), [[.6, .6, 69, -1.6], [1.2, 1.6, 76, -2, -.4], [3.0, .5, 74, -.4], [3.5, 1.9, 77, -.8, -1.0]], .11, -.15); yo(bar(o + 3) + 1.2, .08, -.2); }
  // 六：開戦の一打
  const h = HIT + .02; for (const [d, g] of [[0, 1.25]]) { put(odaiko, h + d, g, -.1, .6, .92); put(odaiko, h + d + .008, g * .7, .5, .6, .97); put(odaiko, h + d + .013, g * .7, -.6, .6, .88); } put(boom, h, 1.0, 0, .9); shout(h, .34); crash(h, .42); biwa(h, [38, 45, 50, 57, 62], .28); for (const [n, g] of [[26, .16], [38, .15], [50, .12], [57, .09], [62, .08]]) brass(h, 1.1, n, g, 0, { n: 5, br: 1.1, rel: 1.4, sw: [1, .4] }); roar(h + .05, 2.6, .10, .1, 1.6);
}
const t0 = Date.now(), { L, R, sr } = makeAudio({ total: 69, mix: [[0, .66], [bar(4), .80], [bar(8), .82], [bar(12), .80], [bar(16), .84], [HIT - 2, .84], [HIT, .9], [69, .9]], score }), n = L.length, db = (a, b) => { let s = 0; for (let i = a * sr | 0; i < b * sr; i++) s += (L[i] ** 2 + R[i] ** 2) / 2; return (10 * Math.log10(s / ((b - a) * sr) + 1e-9)).toFixed(1); };
console.log(`合成 ${((Date.now() - t0) / 1000).toFixed(1)}秒`, '4小節ごとの大きさ(dB)', [0, 4, 8, 12, 16, 20].map((b) => db(bar(b), bar(b + 4))).join(' '), '一打', db(HIT, HIT + 1));
{ let m = 0, e = 0; for (let i = 0; i < 9.6 * sr; i++) { const a = L[(bar(16) * sr | 0) + i], b = L[(bar(20) * sr | 0) + i]; e = Math.max(e, Math.abs(a - b)); m = Math.max(m, Math.abs(b)); } let j = 0; for (let i = 0; i < 480; i++) j = Math.max(j, Math.abs(L[(bar(24) * sr | 0) + i] - L[(bar(20) * sr | 0) + i])); console.log('最大', m.toFixed(2), '繰り返しの継ぎ目の差', j.toFixed(3)); }
{ // 継ぎ目：終わりの .12 秒で、繰り返しの頭の直前へなじませる
  const X = Math.round(.12 * sr), a = Math.round(bar(20) * sr), b = Math.round(bar(24) * sr); for (const C of [L, R]) for (let i = 0; i < X; i++) { const k = i / X; C[b - X + i] = C[b - X + i] * Math.cos(k * Math.PI / 2) ** 2 + C[a - X + i] * Math.sin(k * Math.PI / 2) ** 2; } }
const b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40); for (let i = 0; i < n; i++) { b.writeInt16LE(Math.max(-1, Math.min(1, L[i])) * 32000 | 0, 44 + i * 4); b.writeInt16LE(Math.max(-1, Math.min(1, R[i])) * 32000 | 0, 46 + i * 4); }
const wav = process.argv[2] ?? path.join(tmp, 'p.wav'), mp3 = path.join(tmp, 'p.mp3'); fs.writeFileSync(wav, b); const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '128k', mp3], { encoding: 'utf8' }); if (r.status) throw new Error(r.stderr ?? 'ffmpeg が見つからない');
const d = fs.readFileSync(mp3); fs.writeFileSync(path.join(root, 'site/data/prelude.js'), `window.PRELUDE={loop:[${bar(20)},${bar(24)}],hit:${HIT},src:"data:audio/mpeg;base64,${d.toString('base64')}"};\n`); console.log('site/data/prelude.js', (d.length / 1024 | 0) + 'KB');
