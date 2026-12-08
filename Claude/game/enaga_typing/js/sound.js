// 音。さえずり・効果音は Web Audio で合成（前作と同じ系統）。単語の発音は audio/ の mp3（Kokoro・アメリカ英語・女性の声）。
let AC = null;
export const snd = {muted: false, sfxVol: .8, voiceOn: true, voiceVol: 1};
export function ac() {
  if (!AC) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; AC = new C(); }
  if (AC.state === 'suspended') AC.resume();
  return AC;
}
function tone(f, dur, type = 'sine', vol = .2, when = 0, to = null) {
  if (snd.muted || !snd.sfxVol) return; const a = ac(); if (!a) return;
  const t = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
  vol *= snd.sfxVol;
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + .03);
}
export const sfx = {
  // 1打：短い「ピッ」。ボーナス中は 連続が のびるほど 少しずつ 高く
  pip(streak = 0, bonus = false) { const k = bonus ? Math.min(streak - 7, 24) : 0, f = 1500 * Math.pow(2, k / 24); tone(f, .045, 'sine', .11, 0, f * 1.25); },
  // 単語を 打ちおえた：短い 2音の ハモり
  word(streak = 0) { const k = Math.min(Math.floor(streak / 8), 5); const b = 880 * Math.pow(2, k / 12);
    tone(b, .12, 'triangle', .1, 0); tone(b * 1.25, .12, 'triangle', .08, 0); tone(b * 1.5, .16, 'triangle', .09, .08); tone(b * 1.875, .16, 'sine', .06, .08); },
  // ミス：低く 小さい「ぽ」。責める音に しない
  miss() { tone(330, .09, 'sine', .1, 0, 260); },
  level() { [0, 4, 7, 12].forEach((n, i) => tone(1046 * Math.pow(2, n / 12), .1, 'square', .04, i * .05)); },
  start() { tone(1318, .08, 'triangle', .1); tone(1760, .12, 'triangle', .1, .08); },
  timeup() { [0, 0].forEach((n, i) => tone(660, .08, 'square', .05, i * .12)); },
  end() { [12, 7, 4, 0].forEach((n, i) => tone(784 * Math.pow(2, n / 12), .14, 'triangle', .1, i * .09)); },
  title() { [0, 7, 12, 16].forEach((n, i) => tone(988 * Math.pow(2, n / 12), .18, 'triangle', .12, .1 + i * .09)); },
  fanfare() { [[0, .1], [4, .1], [7, .1], [12, .4]].reduce((t, [n, d]) => { tone(784 * Math.pow(2, n / 12), d + .05, 'square', .05, t); tone(392 * Math.pow(2, n / 12), d + .05, 'triangle', .1, t); return t + d; }, 0); },
  ime() { tone(600, .1, 'sine', .1); tone(600, .1, 'sine', .1, .15); },
};

// 単語の発音。ファイルが なければ ブラウザの読み上げ（女性の en-US を さがす）で代わりに
const cache = new Map();
let current = null;
export function say(word, slow = false) {
  if (!snd.voiceOn || snd.muted) return;
  (window.__said ||= []).push(word);   // テスト用：鳴らした 単語の 記録
  const key = word.toLowerCase(), src = `audio/${slow ? 'slow' : 'normal'}/${encodeURIComponent(key)}.mp3`;
  try { if (current) { current.pause(); current.currentTime = 0; } } catch (e) {}
  let a = cache.get(src);
  if (!a) { a = new Audio(src); a.preload = 'auto'; cache.set(src, a); a.addEventListener('error', () => { a.failed = true; }); }
  if (a.failed) return fallback(word, slow);
  a.volume = snd.voiceVol; current = a;
  const p = a.play(); if (p && p.catch) p.catch(() => fallback(word, slow));
}
export function preload(word) {
  const src = `audio/normal/${encodeURIComponent(word.toLowerCase())}.mp3`;
  if (!cache.has(src)) { const a = new Audio(src); a.preload = 'auto'; a.addEventListener('error', () => { a.failed = true; }); cache.set(src, a); }
}
function fallback(word, slow) {
  const S = window.speechSynthesis; if (!S) return;
  const u = new SpeechSynthesisUtterance(word); u.lang = 'en-US'; u.rate = slow ? .7 : .95; u.volume = snd.voiceVol;
  const v = S.getVoices().filter(v => v.lang === 'en-US'); u.voice = v.find(v => /female|aria|jenny|samantha|zira/i.test(v.name)) || v[0] || null;
  S.cancel(); S.speak(u);
}
