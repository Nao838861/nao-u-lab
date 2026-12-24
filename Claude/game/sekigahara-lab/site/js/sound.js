// 本編の音。音声ファイルは使わず、波形をすべてここで計算する。
// 戦場の音（銃声・剣戟・蹄・鬨の声・風）は距離と向きで鳴らし分け、曲は戦況の激しさに応じて太鼓と弦の手数を増やす。
const { sin, cos, PI, exp, min, max, abs, floor, tanh, hypot, pow } = Math, TAU = PI * 2, SR = 32000, clamp = (x, a, b) => max(a, min(b, x));
let seed = 1600; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, R = (a, b) => a + (b - a) * rnd(), nz = () => rnd() * 2 - 1, any = (L) => L[floor(Math.random() * L.length)];
const bq = (type, f, q) => { const w = TAU * min(f, SR * .45) / SR, a = sin(w) / (2 * q), c = cos(w), n = 1 / (1 + a); let b0, b1, b2; if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -1 - c; b2 = b0; } else { b0 = a; b1 = 0; b2 = -a; } let z1 = 0, z2 = 0; const A1 = -2 * c * n, A2 = (1 - a) * n; b0 *= n; b1 *= n; b2 *= n; return (x) => { const y = b0 * x + z1; z1 = b1 * x - A1 * y + z2; z2 = b2 * x - A2 * y; return y; }; };
const bake = (len, f) => { const b = new Float32Array(floor(len * SR)); for (let i = 0; i < b.length; i++) b[i] = f(i / SR) * min(1, (b.length - i) / (SR * .01)); return b; };
// 繰り返して鳴らす音。終わりを始めに重ね、継ぎ目を消す
const loop = (b, fade = .6) => { const n = floor(fade * SR), L = b.length - n, o = new Float32Array(L); for (let i = 0; i < L; i++) o[i] = b[i]; for (let i = 0; i < n; i++) { const k = i / n; o[i] = b[i] * Math.sqrt(k) + b[L + i] * Math.sqrt(1 - k); } return o; };
const mix = (b, s, t, g, rate = 1) => { const at = floor(t * SR), n = floor((s.length - 2) / rate); for (let i = 0; i < n; i++) { const j = at + i; if (j < 0) continue; if (j >= b.length) break; const p = i * rate, k = p | 0; b[j] += (s[k] + (s[k + 1] - s[k]) * (p - k)) * g; } };
const buf = (...ch) => { const b = new AudioBuffer({ length: ch[0].length, numberOfChannels: ch.length, sampleRate: SR }); ch.forEach((c, i) => b.copyToChannel(c, i)); return b; };

// ───── 音の素 ─────
async function bakeAll() {
  const K = {}, rest = () => new Promise((r) => setTimeout(r, 0)), saw = (p) => 2 * (p - floor(p)) - 1;
  const taiko = (f0, d, len, slap) => { const lp = bq('lp', 1700, .7), bp = bq('bp', f0 * 6, 1.1); let p = 0, p2 = 0, p3 = 0; return bake(len, (t) => { const f = f0 * (1 + .9 * exp(-t * 28)); p += TAU * f / SR; p2 += TAU * f * 1.59 / SR; p3 += TAU * f * 2.31 / SR; const n = nz(); return tanh(1.5 * (sin(p) * exp(-t * d) + .42 * sin(p2) * exp(-t * d * 2.4) + .22 * sin(p3) * exp(-t * d * 4.4) + lp(n) * .55 * slap * exp(-t * 62) + bp(n) * .6 * slap * exp(-t * 25))); }); };
  K.odo = buf(taiko(56, 1.8, 3, 1.1)); K.taiko = [buf(taiko(62, 2.8, 1.9, 1)), buf(taiko(64, 3.0, 1.9, .8))]; K.mid = [buf(taiko(122, 7, .8, .9)), buf(taiko(131, 7.6, .8, 1.1))]; await rest();
  { const f = () => { const a = bq('bp', 2300, 2.5), b = bq('bp', 1150, 3); return buf(bake(.16, (t) => { const n = nz(); return (a(n) * 1.5 + b(n) * 1.4) * exp(-t * 58); })); }; K.rim = [f(), f(), f()]; const s = () => { const a = bq('bp', 640, 1.6), b = bq('hp', 1800, .7); let p = 0; return buf(bake(.24, (t) => { p += TAU * (330 + 90 * exp(-t * 60)) / SR; const n = nz(); return tanh(sin(p) * .8 * exp(-t * 26) + a(n) * exp(-t * 40) + b(n) * .35 * exp(-t * 80)); })); }; K.shime = [s(), s(), s()]; }
  // 銃声：近くは鋭く、遠くは低い尾だけ
  K.gun = Array.from({ length: 5 }, () => { const hp = bq('hp', 500, .7), lp = bq('lp', 420, .8), l2 = bq('lp', 1500, .7), k = R(.85, 1.2); let p = 0; const b = bake(2.2, (t) => { const n = nz(); p += TAU * (62 + 70 * exp(-t * 30)) * k / SR; return tanh(2.2 * (hp(n) * exp(-t * 95) + l2(n) * 1.1 * exp(-t * 20) + lp(n) * 1.7 * exp(-t * 5.5) + sin(p) * .8 * exp(-t * 11))) * .8; }), c = b.slice(); for (const [d, a] of [[.29, .15], [.58, .10], [.97, .06]]) mix(c, b, d * R(.9, 1.1), a, .62); return buf(c); }); await rest();
  const clang = Array.from({ length: 9 }, () => { const f0 = R(1300, 2700), M = [1, 1.52, 2.13, 2.76, 3.61, 4.9].map((m) => [f0 * m * R(.98, 1.02), R(6, 18) * (1 + m * .25), R(.4, 1) / Math.sqrt(m), R(0, 6)]), hp = bq('hp', 3000, .7), kn = bq('bp', R(380, 700), 1.5); return bake(.6, (t) => { let v = 0; for (const [f, d, a, p] of M) v += sin(TAU * f * t + p) * a * exp(-t * d); const n = nz(); return tanh(v * .42 + hp(n) * 1.1 * exp(-t * 95) + kn(n) * 1.3 * exp(-t * 45)) * .7; }); }); K.clang = clang.map((b) => buf(b));
  // 槍の柄どうし：硬い木の音
  const wood = Array.from({ length: 6 }, () => { const f = R(420, 820), a = bq('bp', f, 9), b = bq('bp', f * 2.6, 8), c = bq('lp', 900, .7); return bake(.28, (t) => { const n = nz(); return tanh((a(n) * 5 * exp(-t * 34) + b(n) * 3 * exp(-t * 48) + c(n) * .8 * exp(-t * 70)) * 1.1) * .8; }); }); K.wood = wood.map((b) => buf(b));
  const thud = Array.from({ length: 4 }, () => { const lp = bq('lp', R(240, 420), .9), bp = bq('bp', R(700, 1100), 1); let p = 0; return bake(.22, (t) => { p += TAU * (70 + 40 * exp(-t * 40)) / SR; const n = nz(); return (lp(n) * 2.2 + bp(n) * .5) * exp(-t * 34) + sin(p) * .7 * exp(-t * 26); }); }); K.thud = thud.map((b) => buf(b));
  // 倒れる音：具足が地を打ち、少し遅れて小さく鳴る
  K.fall = Array.from({ length: 3 }, () => { const b = new Float32Array(floor(.9 * SR)); mix(b, any(thud), 0, 1, .72); mix(b, any(thud), R(.07, .13), .7, .9); for (let i = 0; i < 5; i++) mix(b, any(clang), R(.02, .32), R(.03, .08), R(1.3, 2)); return buf(b); }); await rest();
  const crowd = (len, voices, open) => { const b = new Float32Array(floor(len * SR)); for (let v = 0; v < voices; v++) { let on = R(-1.5, len), dur = R(.9, 2.6); const Q = [bq('bp', open ? R(620, 820) : R(420, 560), 7), bq('bp', open ? R(1050, 1350) : R(800, 1000), 9), bq('bp', R(2300, 2900), 10)], a = R(.5, 1); let f = R(120, 250), p = rnd(), dr = R(-.12, .28); for (let i = 0; i < b.length; i++) { const t = i / SR - on; if (t < 0) continue; if (t > dur) { on += dur + R(.1, 1.2); dur = R(.9, 2.6); f = R(120, 250); dr = R(-.12, .28); continue; } const k = t / dur, h = f * (1 + dr * k) * (1 + .02 * sin(TAU * 5.3 * t + v)); p += h / SR; p -= p | 0; const s = (p * 2 - 1) * .7 + nz() * .35, e = min(1, k * 8) * min(1, (1 - k) * 4) * a; b[i] += (Q[0](s) * 1.5 + Q[1](s) * 1.0 + Q[2](s) * .35) * e; } } const g = 1.5 / Math.sqrt(voices); for (let i = 0; i < b.length; i++) b[i] = tanh(b[i] * g); return b; };
  const rA = crowd(5.6, 20, true); await rest(); const rB = crowd(5.6, 20, true); await rest(); K.roar = buf(loop(rA), loop(rB)); const mA = crowd(5.2, 12, false); await rest(); const mB = crowd(5.2, 12, false); await rest(); K.murmur = buf(loop(mA), loop(mB));
  // 遠くで続く乱戦：たくさんの剣戟を敷き詰めたもの
  const din = () => { const b = new Float32Array(8.6 * SR | 0); for (let t = 0; t < 8.4; t += -Math.log(1 - rnd() * .999) / 13) { const g = rnd() < .16 ? R(.35, .6) : R(.05, .2); mix(b, rnd() < .5 ? wood[floor(rnd() * 6)] : clang[floor(rnd() * 9)], t, g, R(.8, 1.25)); if (rnd() < .4) mix(b, thud[floor(rnd() * 4)], t + R(0, .08), g, R(.7, 1.1)); } return loop(b); }; K.din = buf(din(), din()); await rest();
  const hoof = (n) => { const b = new Float32Array(7.6 * SR | 0); for (let h = 0; h < n; h++) { const per = R(.40, .47), a = R(.35, 1), r = R(.75, 1.2); for (let s = -rnd() * per; s < 7.5; s += per) for (const o of [0, .11, .22]) mix(b, thud[floor(rnd() * 4)], s + o + R(-.012, .012), .42 * a * (o === .22 ? 1.2 : .8), r * R(.92, 1.08)); } return loop(b); }; K.hoof = buf(hoof(7), hoof(7)); await rest();
  const wind = () => { const a = bq('bp', 420, .6), b = bq('lp', 900, .7), q = R(0, 6); return loop(bake(9, (t) => (a(nz()) * (.5 + .4 * sin(t * .8 + q)) + b(nz()) * .25) * .8), 1.2); }; K.wind = buf(wind(), wind()); await rest();
  // 弦の刻み（一音ずつ。高さは再生の速さで変える）と金管の一打
  const hz = (n) => 440 * pow(2, (n - 69) / 12);
  K.str = [38, 50].map((n) => [0, 1].map(() => { const D = Array.from({ length: 6 }, () => [rnd(), R(-.07, .07), R(0, .012)]), a = bq('lp', 1700 + n * 22, .7), b = bq('hp', 90, .7), c = bq('bp', 480, 1.1); return buf(bake(.42, (t) => { let v = 0; for (const d of D) { d[0] += hz(n + d[1]) / SR; if (t > d[2]) v += saw(d[0]); } const y = b(v * .16 + nz() * .10 * exp(-t * 32)); return (a(y) + c(y) * .5) * min(1, t / .009) * exp(-t * 8.5) * 1.5; })); }));
  K.brass = [0, 1].map(() => { const D = Array.from({ length: 5 }, () => [rnd(), R(-.05, .05)]), a = bq('lp', 1200, .8), b = bq('lp', 2600, .7); return buf(bake(1.9, (t) => { let v = 0; for (const d of D) { d[0] += hz(38 + d[1] - .7 * exp(-t * 38)) / SR; v += saw(d[0]); } const e = min(1, t / .05) * exp(-t * 1.5); return tanh((a(v * .22) + b(v * .12) * exp(-t * 4)) * 1.5) * e; })); }); await rest();
  // 篠笛・尺八ふうの一音
  K.flute = [74, 81].map((n) => { let p = 0; const bp = bq('bp', hz(n) * 2, 2.2), b2 = bq('bp', 3200, .8); return buf(bake(2.6, (s) => { const v = s > .5 ? sin(TAU * 5 * s) * min(1, (s - .5) * 1.6) * .26 : 0; p += TAU * hz(n + v - .9 * exp(-s * 10)) / SR; const e = min(1, s / .10) * min(1, (2.6 - s) / 1.1), q = nz(); return e * (sin(p) * .60 + .20 * sin(2 * p + .4) + .08 * sin(3 * p) + bp(q) * .5 + b2(q) * .10 * (1 + 4 * exp(-s * 14))) * .6; })); });
  const ir = () => { const a = bq('lp', 3400, .7); return bake(2.4, (t) => a(nz()) * exp(-t * 2.5) * min(1, t / .012)); }; K.ir = [ir(), ir()]; return K;
}

export function makeSound() {
  const Z = { on: true, vol: .8, ready: false, level: 0, want: 0, bed: null, log: null }; let K = null, ctx = null, G = null, voices = 0, B = {}, dr = [];
  const lis = { x: 0, y: 0, z: 0, rx: 1, rz: 0, h: 0 };
  Z.load = async () => { if (K || Z.busy) return; Z.busy = true; K = await bakeAll(); Z.ready = true; if (ctx) wire(); };
  // 最初に画面へ触れた時に鳴らし始める（ブラウザの決まり）
  Z.wake = () => { if (!Z.on) return; if (!ctx) { try { ctx = Z.make ? Z.make() : new AudioContext(); } catch { return; } if (K) wire(); } else if (ctx.state === 'suspended' && !document.hidden) ctx.resume(); };
  function wire() {
    if (G) return; const g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; n.connect(to); return n; }, cp = ctx.createDynamicsCompressor(); cp.threshold.value = -15; cp.ratio.value = 4; cp.attack.value = .004; cp.release.value = .22; const lm = ctx.createDynamicsCompressor(); lm.threshold.value = -5; lm.knee.value = 2; lm.ratio.value = 20; lm.attack.value = .001; lm.release.value = .09; const out = g(0, ctx.destination), tr = g(.80, lm); lm.connect(out); cp.connect(tr);
    const rv = ctx.createConvolver(); rv.normalize = true; rv.buffer = room(); const rg = g(.9, cp); rv.connect(rg); const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 52; const sh = ctx.createBiquadFilter(); sh.type = 'lowshelf'; sh.frequency.value = 130; sh.gain.value = -5; hp.connect(sh); sh.connect(cp); G = { out, sfx: g(2.1, cp), mus: g(0, hp), rev: rv, g };
    for (const [k, b] of [['wind', K.wind], ['murmur', K.murmur], ['roar', K.roar], ['din', K.din], ['hoof', K.hoof]]) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), p = ctx.createStereoPanner(), n = g(0, G.sfx); s.buffer = b; s.loop = true; f.type = 'lowpass'; f.frequency.value = 6000; s.connect(f); f.connect(p); p.connect(n); s.start(0, Math.random() * 4); B[k] = { n: n.gain, f: f.frequency, p: p.pan, s }; }
    // 低く続く音。高さは和音に合わせて動かす
    { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; f.Q.value = .8; const n = g(0, G.mus); f.connect(n); n.connect(G.rev); for (const [st, a] of [[0, 1], [.06, 1], [7, .5], [12.04, .35]]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hzo(38 + st); const q = g(.10 * a, f); o.connect(q); o.start(); dr.push([o, st]); } B.drone = { n: n.gain, f: f.frequency }; }
    M.t = ctx.currentTime + .3; M.s = 0; }
  // 響きの元は、鳴らす側の刻みに合わせて作り直す
  function room() { const sr = ctx.sampleRate, n = floor(K.ir[0].length * sr / SR), b = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: sr }); K.ir.forEach((c, k) => { const o = b.getChannelData(k); for (let i = 0; i < n; i++) { const p = i * SR / sr, j = p | 0, u = c[j] ?? 0; o[i] = u + ((c[j + 1] ?? 0) - u) * (p - j); } }); return b; }
  const hzo = (n) => 440 * pow(2, (n - 69) / 12);
  const src = (b, t, g, { rate = 1, pan = 0, lp = 0, wet = 0, bus = G.sfx } = {}) => { const s = ctx.createBufferSource(), n = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = b; s.playbackRate.value = rate; n.gain.value = g; p.pan.value = clamp(pan, -1, 1); let o = s; if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; s.connect(f); o = f; } o.connect(p); p.connect(n); n.connect(bus); if (wet > .01) { const w = ctx.createGain(); w.gain.value = wet; n.connect(w); w.connect(G.rev); } voices++; s.onended = () => { voices--; n.disconnect(); }; s.start(max(ctx.currentTime, t)); Z.log?.push([t, g]); };
  // 戦場の一音。遠いほど小さく、こもり、音の速さの分だけ遅れて届く
  const REF = { gun: 26, big: 40, clang: 9, wood: 8, thud: 6, fall: 7, roar: 40 };
  Z.at = (kind, x, z, g = 1, delay = 0) => { if (!G || !Z.on || ctx.state !== 'running' || voices > 44) return; const dx = x - lis.x, dz = z - lis.z, d = hypot(dx, dz, lis.h), a = g / (1 + pow(d / REF[kind], 1.45)); if (a < .012) return; const pan = d < .5 ? 0 : (dx * lis.rx + dz * lis.rz) / max(d, 3) * .85, b = kind === 'big' ? K.gun : K[kind]; if (kind === 'roar') { const s = ctx.createBufferSource(), n = ctx.createGain(), t = ctx.currentTime; s.buffer = b; n.gain.setValueAtTime(0, t); n.gain.linearRampToValueAtTime(a * .8, t + .35); n.gain.setTargetAtTime(0, t + 2, .7); s.connect(n); n.connect(G.sfx); s.start(t, Math.random() * 3, 5); return; }
    src(any(b), ctx.currentTime + delay + d / 540, a * (kind === 'big' ? 1.5 : 1), { rate: (kind === 'big' ? .8 : 1) * (.9 + Math.random() * .22), pan, lp: clamp(15000 / (1 + d / 34), 380, 15000), wet: min(.6, .12 + d / 160) }); };

  // ───── 曲：一小節十六刻み。激しさが上がるほど、音量ではなく手数が増える ─────
  const BPM = 100, ST = 60 / BPM / 4, M = { t: 0, s: 0, lv: 0, bar: 0, mo: [] };
  const DRUM = [ // [大太鼓, 中太鼓, 締太鼓, 縁]
    ['5...............', '................', '................', '................'],
    ['8.....4.6.......', '............3...', '................', '................'],
    ['8..3..5.8...4...', '....4.......4..3', '4...3...4...3...', '................'],
    ['9..5..6.8..5.6..', '..4.4..4..4.4.43', '6.3.5.3.6.3.5.33', '....3.......3...'],
    ['9.69..6.9.6.9.66', '4.4.6.44.46.4.66', '7343634373436364', '..3...3...3...3.'] ];
  const ROOT = [0, 0, -4, -2, 0, 3, -5, -2], OST = [0, 0, 12, 0, 7, 0, 12, 0, 0, 0, 12, 0, 8, 0, 7, 0], SC = [0, 1, 5, 7, 8, 12];
  function step(s, t) {
    const i = s % 16, bar = floor(s / 16), root = ROOT[floor(bar / 2) % 8]; if (i === 0) { M.bar = bar; const w = Z.want; M.lv += clamp(w - M.lv, -1, 1.5); M.lv = clamp(M.lv, 0, 4); Z.level = M.lv; for (const [o, st] of dr) o.frequency.setTargetAtTime(hzo(38 + root + st), t, .12); }
    const L = min(4, floor(M.lv + .35)), D = DRUM[L], hum = () => (Math.random() - .5) * .012, mus = { bus: G.mus }; const v = (k) => (D[k][i] === '.' ? 0 : +D[k][i] / 9);
    const fill = L > 1 && bar % 4 === 3 && i > 7, odd = L === 0 && bar % 2 === 1; // 四小節ごとに、次へ押し出す連打を入れる
    if (v(0) && !odd) src(any(K.taiko), t + hum(), .50 * v(0), { ...mus, wet: .22, pan: -.08 }); if (v(1) || (fill && i % 2 === 1 && L > 2)) src(any(K.mid), t + hum(), .46 * (v(1) || .4), { ...mus, wet: .18, pan: .22, rate: i % 4 === 2 ? 1.12 : 1 }); if (v(2)) src(any(K.shime), t + hum(), .42 * v(2), { ...mus, wet: .1, pan: .35 }); if (v(3)) src(any(K.rim), t + hum(), .40 * v(3), { ...mus, wet: .2, pan: -.4 });
    if (fill) src(any(L > 2 ? K.taiko : K.mid), t + hum(), .12 + .30 * (i - 8) / 8, { ...mus, wet: .2, pan: -.2 }); if (i === 0 && bar % 4 === 0 && L > 1) src(K.odo, t, .5 + .1 * L, { ...mus, wet: .35 });
    if (L > 2 || (L === 2 && i % 2 === 0)) { const o = OST[i], hi = o >= 7, n = root + o - (hi ? 12 : 0), g = (i % 4 === 0 ? .62 : .42) * (L > 2 ? 1 : .8); src(any(K.str[hi ? 1 : 0]), t + hum() * .6, g, { ...mus, rate: pow(2, n / 12), pan: hi ? .3 : -.25, wet: .16 }); if (L > 3 && i % 4 === 0) src(any(K.str[1]), t, .42, { ...mus, rate: pow(2, (root + [7, 8, 7, 12][(i >> 2) % 4]) / 12), pan: .45, wet: .25 }); }
    if (L > 2 && i === 0 && bar % 2 === 0) { src(any(K.brass), t, .42 + .10 * (L - 3), { ...mus, rate: pow(2, root / 12), wet: .4 }); if (L > 3) src(any(K.brass), t, .18, { ...mus, rate: pow(2, (root + 7) / 12), pan: .3, wet: .4 }); } if (L > 3 && i === 10 && bar % 4 === 1) src(any(K.brass), t, .2, { ...mus, rate: pow(2, (root + 3) / 12), wet: .4 });
    // 静かな時は、笛が短い句をときどき吹く
    if (i === 0 && bar % 4 === 1 && L < 2) { M.mo = []; let p = 2 + floor(Math.random() * 3), at = 0; for (let n = 0; n < 3 + Math.random() * 2; n++) { M.mo.push([s + at, SC[p]]); at += [4, 6, 8, 3][floor(Math.random() * 4)]; p = clamp(p + any([-1, -1, 1, 1, -2, 2]), 0, 5); } } for (const m of M.mo) if (m[0] === s) { const up = m[1] > 6; src(K.flute[up ? 1 : 0], t, .15, { ...mus, rate: pow(2, (up ? m[1] - 7 : m[1]) / 12), wet: .8, pan: .15 }); } }

  // 冒頭の曲：札を読む間は張り詰めた四小節を繰り返し、開戦を選ぶと一打で切って落とす
  let P = null, pb = null, pq = 0; Z.pre = 0;
  Z.prelude = (on, hit) => {
    const D = globalThis.PRELUDE; if (!D || !ctx || !G || ctx.state !== 'running') return; if (!pb) { if (!pq) { pq = 1; const s = atob(D.src.split(',')[1]), a = new Uint8Array(s.length); for (let i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); ctx.decodeAudioData(a.buffer).then((b) => { pb = b; }, () => {}); } return; }
    const t = ctx.currentTime, node = (at, looped) => { const n = ctx.createGain(), b = ctx.createBufferSource(); n.connect(G.out); b.buffer = pb; b.connect(n); if (looped) { b.loop = true; [b.loopStart, b.loopEnd] = D.loop; } b.start(t, at); return { b, n }; };
    if (on) { if (!P) { P = node(0, true); P.n.gain.setValueAtTime(.9, t); Z.pre = 1; } return; }
    if (!P) return; P.n.gain.cancelScheduledValues(t); P.n.gain.setValueAtTime(P.n.gain.value, t); P.n.gain.setTargetAtTime(0, t, hit ? .05 : .35); P.b.stop(t + 2.5); P = null; Z.pre = 0; if (hit) { node(D.hit, false).n.gain.value = 1; Z.hit = t + 3.2; }
  };
  // 毎コマ：耳の位置、続く音の大きさ、曲の先読み。S = { run, mute, music, melee:[x,z,強さ], hoof:[…], roar, h }
  let quiet = 1; Z.tick = (dt, S) => { if (!G) return; const t = ctx.currentTime, set = (k, v, lp, pan) => { B[k].n.setTargetAtTime(v, t, .25); if (lp) B[k].f.setTargetAtTime(lp, t, .3); if (pan !== undefined) B[k].p.setTargetAtTime(clamp(pan, -.8, .8), t, .2); };
    G.out.gain.setTargetAtTime(Z.on && !S.mute ? Z.vol : 0, t, .12); quiet += ((S.run ? 1 : 0) - quiet) * min(1, dt * 4); if (S.mute) { M.t = 0; return; }
    Object.assign(lis, S.ear); const hi = lis.h; set('wind', .05 + .10 * clamp(hi / 300, 0, 1), 1400); set('din', S.din * .75 * quiet, S.lp, S.pan); set('roar', S.roar * .42 * quiet, S.lp, S.pan * .7); set('murmur', S.murmur * .30 * quiet, min(2600, S.lp)); set('hoof', S.hoof * .9 * quiet, S.hlp, S.hpan);
    G.mus.gain.setTargetAtTime((Z.pre || t < (Z.hit ?? 0) ? 0 : S.music * (S.talk ? .62 : 1)), t, .4); B.drone.n.setTargetAtTime(.30 + .07 * M.lv, t, .8); B.drone.f.setTargetAtTime(200 + 130 * M.lv, t, .8); Z.want = clamp(S.level, 0, 4);
    if (M.t < t - .2) { M.t = t + .12; } if (ctx.state === 'running') while (M.t < t + .28) { step(M.s++, M.t); M.t += ST; } };
  Z.set = (on, user) => { Z.on = on; if (on && user) Z.wake(); if (G) G.out.gain.setTargetAtTime(on ? Z.vol : 0, ctx.currentTime, .08); }; Z.hide = (h) => { if (ctx) h ? ctx.suspend() : Z.on && ctx.resume(); };
  Z.nodes = () => ({ G, B }); Z.ctx = () => ctx; Z.voices = () => voices; Z.kit = () => K; Z.stepAt = (s, t) => step(s, t); Z.M = M; return Z;
}
