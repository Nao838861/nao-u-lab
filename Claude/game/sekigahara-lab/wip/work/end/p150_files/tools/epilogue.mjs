// 結びの映像と結果の画面に流す曲を作り、site/data/epilogue.js に入れる。node tools/epilogue.mjs [確かめ用の.wav]
// 予告編と同じ楽器と主題（自作）。大将の背中（0〜1小節）、旗（2〜3）、題字（4〜5）に合わせ、最後だけ長調で開く。6小節目からは結果の画面で、主題八小節を静かに繰り返す
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawnSync } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), js = path.join(root, 'site/js'), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'epilogue')); fs.writeFileSync(path.join(tmp, 'package.json'), '{"type":"module"}'); for (const f of ['pvlist.js', 'pvaudio.js']) fs.copyFileSync(path.join(js, f), path.join(tmp, f));
const { makeAudio } = await import(pathToFileURL(path.join(tmp, 'pvaudio.js')).href), M = 2.4, bar = (n) => n * M, IN = 1.5; // IN=繰り返しへつなぐ長さ
function score({ B, CH, put, boom, odaiko, pon, drone, strings, choir, koto, shaku, biwa, sing, pad, heart, crash }) {
  // 一：大将の背中。風、遠い大太鼓、尺八ひとり
  drone(0, bar(4), .045, [26, 38], 1.1); put(odaiko, .05, .50, 0, 1.0, .84); put(boom, .05, .30, 0, .9); biwa(.3, [38, 45, 50, 57], .18);
  shaku(0, [[.9, 1.2, 69, -2.2], [2.15, .45, 67, -.6], [2.6, 1.3, 69, -.8, -.4], [4.0, .75, 74, -2]], .15, -.1); put(pon, bar(1) + .6, .30, .3, .9); put(odaiko, bar(1) + 1.2, .30, .2, 1.0, .88);
  pad(0, bar(0) + .8, bar(2) - .9, .026, { sw: [.2, 1.2], att: 1.4 });
  // 二：旗。琴が主題の後半を弾き、低い弦が支える
  for (const [i, b] of [[4, 2], [5, 3]]) { const t = bar(b); pad(i, t, M + .3, .036, { sw: [.8, 1.1], att: .5 }); sing(i, t, (a, d, n) => { koto(a, n, .19, -.2, 3); koto(a + .012, n - 12, .09, .1, 3); }); heart(t, .24); }
  shaku(bar(2), [[1.3, .9, 77, -1.4, -.3], [3.0, 1.3, 81, -2, -.6]], .085, .2); put(pon, bar(3) + 1.8, .30, .3, .9); [57, 62, 66, 69, 74, 78].forEach((n, k) => koto(bar(4) - .30 + k * .10, n, .10, k * .16 - .4, 3));
  // 三：題字。長調の広い和音に、大太鼓を一つ
  put(odaiko, bar(4) + .6, .72, 0, .9, .86); put(boom, bar(4) + .6, .42, 0, .9); crash(bar(4) + .6, .07); drone(bar(4), bar(2), .034, [26, 38], .7);
  for (const [n, g, p] of [[38, .085, 0], [50, .075, .2], [57, .060, -.3], [62, .055, .35], [66, .050, -.15], [74, .036, .1]]) strings(bar(4) + .5, 3.6, n, g, p, { n: 7, att: .7, rel: 1.1, br: .55, sw: [1, .75] }); choir(bar(4) + .7, 3.2, 66, .030, -.2, [.7, 1]); choir(bar(4) + .7, 3.2, 62, .028, .25, [.7, 1]);
  shaku(bar(4), [[1.4, .8, 78, -2], [2.25, .4, 76, -.5], [2.7, 1.7, 74, -.8, -.4]], .13);
  // 四：結果の画面。主題の八小節を三回（つなぎ目の余韻をそろえるため、二回目と三回目の頭を繰り返しに使う）
  for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) { const t = bar(6 + r * 8 + i), end = i === 7; pad(i, t, M + .2, .030, { sw: [.9, 1], att: .45, br: .3 }); drone(t, M + .3, .012, [38], .8);
    sing(i, t, (a, d, n) => { koto(a, n, i % 4 === 3 ? .14 : .17, -.25, 3); }); [1, 2, 3, 2].forEach((c, k) => koto(t + k * B, CH[i][c], .062, .3, 2.4)); if (i % 2 === 0) { heart(t, .20); } if (i % 4 === 3) put(pon, t + 1.8, .24, .3, .9);
    if (i === 1 || i === 5) shaku(t, [[1.2, 1.1, i === 1 ? 69 : 72, -1.4, -.3]], .08, .15); if (i > 3 && !end) sing(i, t, (a, d, n, p) => strings(a, d, n, .040, -.3, { n: 6, att: .16, br: .4, from: p })); }
}
const { L, R, sr } = makeAudio({ total: bar(30) + 1, mix: [[0, 1.1], [bar(4), 1.05], [bar(6), 1.1], [bar(30), 1.1]], score });
// 一回目から二回目へ、IN 秒かけて移す。以後は二回目と三回目の頭なので、終わりと頭が同じ音になる
const a = Math.round(bar(6) * sr), P = Math.round(bar(8) * sr), X = Math.round(IN * sr), n = a + P + X; for (const C of [L, R]) { for (let i = a; i < n; i++) { const k = Math.min(1, (i - a) / X), w = Math.sin(k * Math.PI / 2) ** 2; C[i] = C[i] * (1 - w) + C[i + P] * w; } const F = Math.round(.03 * sr); for (let i = 0; i < F; i++) { const k = i / F, e = n - F + i; C[e] = C[e] * (1 - k) + C[e - P] * k; } }
const db = (x, y) => { let s = 0; for (let i = x * sr | 0; i < y * sr; i++) s += (L[i] ** 2 + R[i] ** 2) / 2; return (10 * Math.log10(s / ((y - x) * sr) + 1e-9)).toFixed(1); }; let pk = 0; for (let i = 0; i < n; i++) pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i]));
console.log('二小節ごとの大きさ(dB)', [0, 2, 4, 6, 8, 10, 12].map((b) => db(bar(b), bar(b + 2))).join(' '), '最大', pk.toFixed(2), '継ぎ目の差', Math.abs(L[n - 1] - L[n - P]).toFixed(4));
const b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(sr, 24); b.writeUInt32LE(sr * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40); for (let i = 0; i < n; i++) { b.writeInt16LE(Math.max(-1, Math.min(1, L[i])) * 32000 | 0, 44 + i * 4); b.writeInt16LE(Math.max(-1, Math.min(1, R[i])) * 32000 | 0, 46 + i * 4); }
const wav = process.argv[2] ?? path.join(tmp, 'e.wav'), mp3 = path.join(tmp, 'e.mp3'); fs.writeFileSync(wav, b); const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '96k', mp3], { encoding: 'utf8' }); if (r.status) throw new Error(r.stderr ?? 'ffmpeg が見つからない');
const d = fs.readFileSync(mp3); fs.writeFileSync(path.join(root, 'site/data/epilogue.js'), `export const MUSIC={skip:${bar(6)},loop:[${bar(6) + IN},${bar(14) + IN}],src:"data:audio/mpeg;base64,${d.toString('base64')}"};\n`); console.log('site/data/epilogue.js', (d.length * 4 / 3 / 1024 | 0) + 'KB', (n / sr).toFixed(1) + '秒');
