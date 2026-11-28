// 音：曲・効果音・環境音をすべて Web Audio で合成する（音声ファイルは使わない）。
// 曲は都節音階（主音・短2度・完全4度・完全5度・短6度）の箏・尺八・太鼓で、場面（mood）ごとに曲調を変える。
// ブラウザは利用者の操作があるまで音を出せないので、最初のクリックやキー入力で鳴り始める。
const AU_SCALE = [0, 1, 5, 7, 8];
const auHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const AU_TEMPO = { opening: 92, night: 60, calm: 64, battle: 112, tension: 136, after: 60, ending: 66 };

export function createAudio() {
  let ctx = null, master, musicBus, sfxBus, verbIn, noiseBuf, drone, amb;
  const st = { vol: 0.7, muted: false, mood: null, moodT: 0, battle: 0, rain: 0, running: false, timers: [] };
  try {
    const s = JSON.parse(localStorage.getItem('sekiAudio') || '{}');
    if (typeof s.vol === 'number') st.vol = s.vol;
    st.muted = !!s.muted;
  } catch { /* 保存できない環境では既定値のまま */ }
  const save = () => { try { localStorage.setItem('sekiAudio', JSON.stringify({ vol: st.vol, muted: st.muted })); } catch { /* 無視 */ } };
  const now = () => ctx.currentTime;
  const gainNode = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const filt = (type, f, q = 0.7) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
  const rnd = (a, b) => a + Math.random() * (b - a);

  function impulse(sec, decay) {
    const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }
  function init() {
    if (ctx) return true;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(ctx.destination);
    master = gainNode(0, comp);
    musicBus = gainNode(0.5, master);
    sfxBus = gainNode(0.85, master);
    const verb = ctx.createConvolver();
    verb.buffer = impulse(2.8, 2.4);
    verbIn = gainNode(1, verb);
    verb.connect(gainNode(0.32, master));
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = noiseBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    buildDrone(); buildAmbience(); applyVol();
    setInterval(schedule, 50);
    return true;
  }
  function applyVol() { if (ctx) master.gain.setTargetAtTime(st.muted ? 0 : st.vol, now(), 0.08); }
  function noise(loop = false) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = loop; return s; }
  function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  const send = (node, out, wet = 0.25) => { node.connect(out); if (wet) node.connect(gainNode(wet, verbIn)); };

  // ── 楽器 ──
  // 箏：Karplus-Strong で弦を弾いた音を作り、音高ごとに使い回す
  const ksCache = new Map();
  function ksBuffer(m) {
    if (ksCache.has(m)) return ksCache.get(m);
    const sr = ctx.sampleRate, n = Math.floor(sr * 2.6), N = Math.max(2, Math.round(sr / auHz(m)));
    const b = ctx.createBuffer(1, n, sr), out = b.getChannelData(0), ring = new Float32Array(N);
    for (let i = 0; i < N; i++) ring[i] = Math.random() * 2 - 1;
    const decay = m > 80 ? 0.992 : 0.996;
    for (let i = 0, k = 0; i < n; i++) { const c = ring[k], nx = ring[(k + 1) % N]; ring[k] = (c + nx) * 0.5 * decay; out[i] = c; k = (k + 1) % N; }
    ksCache.set(m, b);
    return b;
  }
  function koto(t, m, vel = 0.5) {
    const s = ctx.createBufferSource(); s.buffer = ksBuffer(m);
    const g = gainNode(vel * 0.5), f = filt('lowpass', 2600 + vel * 2500);
    s.connect(f); f.connect(g); send(g, musicBus, 0.3);
    s.start(t); s.stop(t + 2.6);
  }
  // 尺八：正弦波と息の雑音。出だしで少し下から当て、伸ばすほど揺らす
  function shaku(t, m, dur, vel = 0.4) {
    const f = auHz(m), o = ctx.createOscillator(), o2 = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = gainNode(0);
    o.type = 'sine'; o2.type = 'triangle';
    o.frequency.setValueAtTime(f * 0.94, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.18);
    o2.frequency.setValueAtTime(f * 2 * 0.94, t); o2.frequency.exponentialRampToValueAtTime(f * 2, t + 0.18);
    lfo.frequency.value = 5.2; lfo.connect(lg); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.012, t + dur);
    lg.connect(o.frequency);
    const g = gainNode(0), g2 = gainNode(0.12);
    o.connect(g); o2.connect(g2); g2.connect(g);
    const br = noise(true), bf = filt('bandpass', f * 2, 2.5), bg = gainNode(0.35);
    br.connect(bf); bf.connect(bg); bg.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vel * 0.32, t + 0.25);
    g.gain.setValueAtTime(vel * 0.32, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.4);
    send(g, musicBus, 0.45);
    for (const s of [o, o2, lfo, br]) { s.start(t); s.stop(t + dur + 0.5); }
  }
  // 太鼓：音程の下がる低い正弦波と、皮を打つ雑音
  function taiko(t, vel = 0.8, pitch = 1, bus = musicBus) {
    const o = ctx.createOscillator(), g = gainNode(0);
    o.frequency.setValueAtTime(120 * pitch, t); o.frequency.exponentialRampToValueAtTime(48 * pitch, t + 0.22);
    o.connect(g); env(g, t, 0.004, vel, 0.7 + 0.3 * pitch);
    const n = noise(), nf = filt('lowpass', 900 * pitch), ng = gainNode(0);
    n.connect(nf); nf.connect(ng); env(ng, t, 0.002, vel * 0.5, 0.09);
    send(g, bus, 0.35); send(ng, bus, 0.2);
    o.start(t); o.stop(t + 1.2); n.start(t, rnd(0, 1.5)); n.stop(t + 0.2);
  }
  // 持続音（静かな場面と緊迫した場面の下地）
  function buildDrone() {
    drone = { g: gainNode(0, musicBus), oscs: [] };
    const f = filt('lowpass', 500); f.connect(drone.g);
    for (const [m, type] of [[38, 'sawtooth'], [45, 'triangle'], [39, 'sine']]) {
      const o = ctx.createOscillator(); o.type = type; o.frequency.value = auHz(m);
      const og = gainNode(m === 39 ? 0 : 0.25, f); o.connect(og); o.start(); drone.oscs.push({ o, og, m });
    }
  }
  function setDrone(level, dissonant = false) {
    drone.g.gain.setTargetAtTime(level, now(), 1.2);
    drone.oscs[2].og.gain.setTargetAtTime(dissonant ? 0.2 : 0, now(), 1);
  }
  // 環境音：雨、戦場のどよめき、低いうなり、風
  function buildAmbience() {
    amb = {};
    const mk = (type, f, q) => { const s = noise(true), fl = filt(type, f, q), g = gainNode(0, master); s.connect(fl); fl.connect(g); s.start(0, rnd(0, 2)); return g; };
    amb.rain = mk('highpass', 1400, 0.5);
    amb.roar = mk('bandpass', 650, 0.6);
    amb.rumble = mk('lowpass', 220, 0.7);
    amb.wind = mk('bandpass', 380, 0.4);
  }

  // ── 効果音 ──
  function shot(t, dist = 0.3, vel = 0.7) {
    const n = noise(), bp = filt('bandpass', rnd(1400, 2600), 0.8), lp = filt('lowpass', 2500 + (1 - dist) * 7000), g = gainNode(0);
    n.connect(bp); bp.connect(lp); lp.connect(g); env(g, t, 0.002, vel * (1 - dist * 0.6), 0.12 + dist * 0.35);
    const o = ctx.createOscillator(), og = gainNode(0); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(50, t + 0.1);
    o.connect(og); env(og, t, 0.002, vel * 0.6 * (1 - dist * 0.7), 0.12);
    send(g, sfxBus, 0.3 + dist * 0.4); send(og, sfxBus, 0.2);
    n.start(t, rnd(0, 1.5)); n.stop(t + 0.6); o.start(t); o.stop(t + 0.3);
  }
  function volley(count = 14, spread = 0.9, dist = 0.25) { const t = now(); for (let i = 0; i < count; i++) shot(t + Math.pow(Math.random(), 1.6) * spread, Math.min(1, dist + rnd(0, 0.35)), rnd(0.5, 0.9)); }
  function cannon(dist = 0) {
    const t = now(), o = ctx.createOscillator(), g = gainNode(0);
    o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(26, t + 0.9);
    o.connect(g); env(g, t, 0.005, 1.1 * (1 - dist * 0.5), 1.6);
    const n = noise(), lp = filt('lowpass', 600 - dist * 300), ng = gainNode(0);
    n.connect(lp); lp.connect(ng); env(ng, t, 0.004, 0.9 * (1 - dist * 0.5), 2.2);
    send(g, sfxBus, 0.5); send(ng, sfxBus, 0.6);
    o.start(t); o.stop(t + 2); n.start(t); n.stop(t + 2.4);
  }
  // 法螺貝：鋸歯状波を口の形のように濾し、少し上ずってから落ち着く
  function conch(delay = 0, dur = 2.4, base = 55) {
    const t = now() + delay, g = gainNode(0), f1 = filt('bandpass', 620, 3), f2 = filt('bandpass', 1150, 4), lp = filt('lowpass', 1800);
    const mix = gainNode(1); f1.connect(mix); f2.connect(mix); mix.connect(lp); lp.connect(g);
    for (const det of [0, 4, -3]) {
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      const f = auHz(base) + det * 0.3;
      o.frequency.setValueAtTime(f * 0.92, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.3);
      o.frequency.setValueAtTime(f, t + dur - 0.5); o.frequency.exponentialRampToValueAtTime(f * 1.06, t + dur);
      const lfo = ctx.createOscillator(), lg = gainNode(f * 0.01); lfo.frequency.value = 5.5; lfo.connect(lg); lg.connect(o.frequency);
      o.connect(f1); o.connect(f2); o.start(t); o.stop(t + dur + 0.3); lfo.start(t); lfo.stop(t + dur + 0.3);
    }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.5, t + 0.35);
    g.gain.setValueAtTime(0.5, t + dur - 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.2);
    send(g, sfxBus, 0.6);
  }
  // 鬨の声（えい・えい・おう）：大勢の声を、母音の響きに濾した鋸歯状波の束で作る
  function warcry(delay = 0, big = 1) {
    const t0 = now() + delay;
    const parts = [[0, 0.42, 500, 1800], [0.62, 0.42, 500, 1800], [1.24, 1.3, 450, 800]];
    for (const [off, dur, fa, fb] of parts) {
      const t = t0 + off, g = gainNode(0), f1 = filt('bandpass', fa, 2), f2 = filt('bandpass', fb, 3), mix = gainNode(1);
      f1.connect(mix); f2.connect(mix); mix.connect(g);
      for (let i = 0; i < 16; i++) {
        const o = ctx.createOscillator(); o.type = 'sawtooth';
        const f = rnd(105, 190); o.frequency.setValueAtTime(f * 0.9, t); o.frequency.linearRampToValueAtTime(f, t + 0.12);
        if (dur > 1) o.frequency.linearRampToValueAtTime(f * 0.93, t + dur);
        o.connect(f1); o.connect(f2); const s = t + rnd(0, 0.06); o.start(s); o.stop(t + dur + 0.2);
      }
      const n = noise(), nf = filt('bandpass', 900, 0.8), ng = gainNode(0.4); n.connect(nf); nf.connect(ng); ng.connect(g); n.start(t, rnd(0, 1)); n.stop(t + dur + 0.2);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.16 * big, t + 0.08);
      g.gain.setValueAtTime(0.16 * big, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.15);
      send(g, sfxBus, 0.5);
    }
  }
  const sfx = {
    shot: () => shot(now(), 0.15, 0.9),
    volley: () => volley(16, 1.1, 0.2),
    distantVolley: () => volley(10, 1.4, 0.65),
    cannon: () => cannon(0),
    distantCannon: () => cannon(0.6),
    conch: () => conch(0),
    warcry: () => warcry(0, 1),
    charge: () => { conch(0, 1.8); warcry(1.6, 1.2); },
    taiko: () => taiko(now(), 1, 0.9, sfxBus),
    bigTaiko: () => { taiko(now(), 1.2, 0.7, sfxBus); taiko(now() + 0.45, 1.1, 0.7, sfxBus); },
    stamp: () => taiko(now(), 0.9, 1.3, sfxBus),
    card: () => { const t = now(); koto(t, 74, 0.35); koto(t + 0.07, 81, 0.3); },
    bubble: () => koto(now(), 79 + AU_SCALE[Math.floor(Math.random() * 5)], 0.18),
    next: () => koto(now(), 86, 0.3),
  };

  // ── 曲：16分音符ごとに先読みして鳴らす ──
  let nextT = 0, step = 0, mel = 5;
  const deg = (d, base) => base + 12 * Math.floor(d / 5) + AU_SCALE[((d % 5) + 5) % 5];
  const walk = (lo, hi) => { mel = Math.max(lo, Math.min(hi, mel + [-2, -1, -1, 1, 1, 2, 0][Math.floor(Math.random() * 7)])); return mel; };
  function playStep(t, s) {
    const m = st.mood, bar = Math.floor(s / 16), b = s % 16, beat = b % 4 === 0, I = st.battle;
    const age = (performance.now() - st.moodT) / 1000;
    if (m === 'opening') {
      const build = Math.min(1, age / 9);
      if ([0, 6, 8, 11, 12, 14].includes(b) && (b === 0 || Math.random() < 0.4 + build * 0.6)) taiko(t, b === 0 ? 0.9 : 0.5 + build * 0.3, b % 4 ? 1.2 : 0.9);
      if (b % 2 === 0) koto(t, deg([0, 2, 3, 4, 5, 4, 3, 2][b / 2], 50), 0.3 + build * 0.2);
      if (b === 0 && bar % 2 === 0) { shaku(t, deg(walk(5, 11), 62), 1.3); shaku(t + 1.4, deg(walk(5, 11), 62), 1.8); }
    } else if (m === 'battle') {
      const hits = [0, 4, 8, 12, ...(I > 0.3 ? [6, 10, 14] : []), ...(I > 0.65 ? [2, 3, 15] : [])];
      if (hits.includes(b)) taiko(t, b % 8 === 0 ? 0.85 : 0.45 + I * 0.3, b % 4 ? 1.35 : 0.9);
      if (b % 2 === 0) koto(t, deg([0, 0, 3, 0, 4, 0, 3, 2][b / 2], 50), 0.22 + I * 0.15);
      if (b === 0 && bar % 4 === 0) shaku(t, deg(walk(4, 10), 62), 2.6, 0.35);
    } else if (m === 'tension') {
      taiko(t, b % 4 === 0 ? 0.8 : 0.32, b % 4 === 0 ? 0.75 : 1.1);
      if (b % 2 === 0) koto(t, deg(b % 4 ? 1 : 0, 50), 0.3);
      if (b === 0 && bar % 2 === 0) shaku(t, deg(walk(6, 11), 62), 2.2, 0.38);
    } else if (m === 'ending') {
      if (beat) koto(t, deg([9, 7, 5, 4, 7, 5, 3, 2, 5, 4, 2, 0, 3, 2, 1, 0][(bar % 4) * 4 + b / 4], 50), 0.42);
      if (b === 0 && bar % 2 === 1) shaku(t, deg(walk(6, 10), 62), 3.4, 0.32);
    } else if (m === 'calm' || m === 'night' || m === 'after') {
      if (beat && Math.random() < 0.3) koto(t, deg(walk(3, 11), 50), 0.25);
      if (b === 0 && bar % 4 === 2 && Math.random() < 0.7) shaku(t, deg(walk(5, 9), 62), 3.6, 0.28);
    }
  }
  function schedule() {
    if (!ctx || ctx.state !== 'running' || st.muted) return;
    const tempo = AU_TEMPO[st.mood] || 60, dt = 60 / tempo / 4;
    if (nextT < now()) nextT = now() + 0.05;
    while (nextT < now() + 0.25) { if (st.mood) playStep(nextT, step); step++; nextT += dt; }
    // 合戦中は遠くの鉄砲が絶えず鳴る
    if (st.running && st.battle > 0 && Math.random() < st.battle * 0.35) shot(now() + rnd(0, 0.05), rnd(0.45, 1), rnd(0.25, 0.55));
  }
  function updateAmbience() {
    if (!ctx) return;
    const t = now(), B = st.running ? st.battle : st.battle * 0.25;
    amb.rain.gain.setTargetAtTime(st.rain * 0.16, t, 0.8);
    amb.roar.gain.setTargetAtTime(B * 0.09, t, 0.8);
    amb.rumble.gain.setTargetAtTime(B * 0.22, t, 0.8);
    const quiet = ['calm', 'night', 'after', 'ending'].includes(st.mood);
    amb.wind.gain.setTargetAtTime(quiet ? 0.035 : 0.01, t, 1.5);
    setDrone({ calm: 0.05, night: 0.05, after: 0.06, tension: 0.08, battle: 0.035, ending: 0.04 }[st.mood] ?? 0, st.mood === 'tension');
  }

  return {
    // 利用者の操作のたびに呼ぶ（最初の一回で音が使えるようになる）
    unlock() { if (init() && ctx.state === 'suspended') ctx.resume(); },
    get volume() { return st.vol; },
    get muted() { return st.muted; },
    setVolume(v) { st.vol = v; save(); applyVol(); },
    setMuted(m) { st.muted = m; save(); applyVol(); },
    mood(m) { if (m !== st.mood) { st.mood = m; st.moodT = performance.now(); mel = 5; updateAmbience(); } },
    setState({ running, battle, rain }) {
      const r = rain ?? st.rain;
      if (running === st.running && Math.abs(battle - st.battle) < 0.03 && r === st.rain) return;
      st.running = running; st.battle = battle; st.rain = r; updateAmbience();
    },
    sfx(name) { if (ctx && !st.muted && sfx[name]) sfx[name](); },
    // 動く地図の時間に合わせて効果音を予約する
    cine(key) {
      this.cancelCine();
      const at = (s, fn) => st.timers.push(setTimeout(() => { if (ctx && !st.muted) fn(); }, s * 1000));
      const plan = {
        opening: () => { at(0.3, sfx.bigTaiko); at(2.2, sfx.distantCannon); at(4.6, sfx.distantCannon); at(8.6, sfx.bigTaiko); at(9.4, () => conch(0, 2.2)); at(13.4, sfx.bigTaiko); at(13.9, sfx.cannon); },
        night: () => { st.rain = 1; updateAmbience(); at(7.8, sfx.taiko); at(9.0, sfx.taiko); at(11, () => { st.rain = 0; updateAmbience(); }); at(12.4, () => conch(0, 2.8, 50)); },
        fuwa: () => { at(8.6, sfx.stamp); at(10.6, sfx.bigTaiko); },
        hidetada: () => { at(3.2, sfx.distantCannon); at(3.8, sfx.distantVolley); at(10.2, sfx.bigTaiko); },
        otsu: () => { at(3.3, sfx.distantCannon); at(3.9, sfx.distantVolley); at(5, sfx.distantCannon); at(10.4, sfx.bigTaiko); },
        finale: () => { at(0.4, () => warcry(0, 1.3)); at(12.4, sfx.stamp); for (let i = 0; i < 5; i++) at(14.75 + i * 1.3, sfx.stamp); at(29, sfx.bigTaiko); at(31.2, sfx.distantCannon); at(37.2, () => { sfx.bigTaiko(); conch(0.6, 3); }); },
      }[key];
      if (plan) plan();
    },
    cancelCine() { for (const id of st.timers) clearTimeout(id); st.timers.length = 0; if (st.rain) { st.rain = 0; updateAmbience(); } },
  };
}
export const AUDIO = createAudio();
