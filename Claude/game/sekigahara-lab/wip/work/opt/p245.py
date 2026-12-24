# p245（p240 の後に当てる）：内部解像度を場面で変える。寄り＝0.75 倍＋TAAU、引き＝1.0 倍（今までの TAA と同じ経路）。4K（縦 2000 以上）の時だけ働く
# 判断は、カメラにいちばん近い地面までの距離（画角で換算）。GPU の負荷では変えない。?taau=0 で切、?taau=1 で常に 0.75 倍、?taau=auto か指定なしで場面ごと
import sys; sys.path.insert(0,sys.argv[1]); from ed import *
e=J('engine')
e.R("this.freeBufs(this.b); this.b = this.makeBufs(Math.round(W * q), Math.round(H * q), W, H); U.uLodB.value = q < 1 ? Math.log2(q) - .3 : 0; U.uDK.value = q; this.fresh = 1;",
"for (const s of this.sets ?? []) if (s !== this.b) this.freeBufs(s, true); this.freeBufs(this.b); this.sets = null; this.qi = 0; this.b = this.makeBufs(Math.round(W * q), Math.round(H * q), W, H); if (q < 1 && this.taauAuto && H >= this.taauMinH) this.sets = this.taauSteps.map((v) => v === q ? this.b : this.makeBufs(Math.round(W * v), Math.round(H * v), W, H, this.b)); this.setPx(q); this.fresh = 1;")
e.R("  makeBufs(w, h, W = w, H = h) {","""  // 内部解像度に合わせる値：mip bias と画面微分の倍率。切り替えの後は少しずつ寄せる
  setPx(s) { this.sc = s; U.uLodB.value = s < 1 ? Math.log2(s) - 1.2 * (1 - s) : 0; U.uDK.value = s; this.pxH = this.sets ? this.b.H * s : undefined; }
  /** 内部解像度を選ぶ。境目には幅を持たせ、.4 秒続いた時だけ替える。場面の切り替わり（fresh）ではすぐ替える。履歴（TAA）は画面の解像度なので、替えてもそのまま使う */
  pickScale(near, cam) {
    const S = this.sets; if (!S) return; const g = near * Math.tan(cam.fov * Math.PI / 360) / .344 / (cam.zoom || 1), [lo, hi] = this.taauNear, now = performance.now(), n = S.length - 1, dt = Math.min(.1, (now - (this.pkT ?? now)) / 1000); this.pkT = now; this.gNear = g;
    let to = this.qForce ?? (g > (this.fresh ? Math.sqrt(lo * hi) : this.qTo ? lo : hi) ? n : 0); if (this.fresh) { this.qTo = to; this.qHold = 0; } else if (to !== (this.qTo ?? 0)) { this.qHold = (this.qHold ?? 0) + dt; if (this.qHold > .4) { this.qTo = to; this.qHold = 0; } } else this.qHold = 0;
    const i = this.fresh ? this.qTo ?? 0 : (this.qNext = (this.qNext ?? 0) - dt, this.qi !== (this.qTo ?? 0) && this.qNext <= 0) ? this.qi + Math.sign(this.qTo - this.qi) : this.qi; if (i !== this.qi) { const a = this.b, b = S[i]; b.hi = a.hi; this.b = b; this.qi = i; this.qNext = .15; }
    const s = this.taauSteps[this.qi]; this.setPx(this.fresh || Math.abs(s - this.sc) < .002 ? s : this.sc + (s - this.sc) * (1 - Math.exp(-dt / .15))); }
  makeBufs(w, h, W = w, H = h, out = null) {""")
e.R("hist: [rt(W, H), rt(W, H)], dof: rt(W, H), mb: rt(W, H), mips: [], ups: [], hi: 0 };","...(out ? { hist: out.hist, dof: out.dof, mb: out.mb, mips: out.mips, ups: out.ups } : { hist: [rt(W, H), rt(W, H)], dof: rt(W, H), mb: rt(W, H), mips: [], ups: [] }), hi: 0 }; if (out) { const k = this.r.getRenderTarget(); for (const t of [b.gb, b.ao, b.vol, b.hdr]) this.r.setRenderTarget(t); this.r.setRenderTarget(k); return b; } // out：積算から後ろの描画先は共用。先に確保しておき、替える時に止まらないようにする")
e.R("  freeBufs(b) { if (!b) return;","  freeBufs(b, inner = false) { if (!b) return;")
e.R("[b.ao, b.vol, b.hdr, ...b.hist, b.dof, b.mb, ...b.mips, ...b.ups].forEach((t) => t.dispose()); }","[b.ao, b.vol, b.hdr, ...(inner ? [] : [...b.hist, b.dof, b.mb, ...b.mips, ...b.ups])].forEach((t) => t.dispose()); }")
e.R("jit = new THREE.Vector2(); taau = 0;","jit = new THREE.Vector2(); taau = 0; taauAuto = false; taauSteps = [.75, 1]; taauNear = [7, 10]; taauMinH = 2000; sets = null; qi = 0; sc = 1;")
e.R("    const r = this.r, cam = this.camera, b = this.b, p = this.p, Q = this.Q; r.info.reset();","    this.pickScale(groundDist, this.camera); const r = this.r, cam = this.camera, b = this.b, p = this.p, Q = this.Q; r.info.reset();")
e.save()
m=J('main')
m.R("{ const v = Number(new URLSearchParams(location.search).get('taau')); if (v > 0) eng.taau = v >= 1 ? .75 : v; }","{ const s = new URLSearchParams(location.search).get('taau') ?? 'auto', v = Number(s); if (s === 'auto') { eng.taau = .75; eng.taauAuto = true; } else if (v > 0) eng.taau = v >= 1 ? .75 : v; }")
m.R("smoke.m.uniforms.uPx.value = eng.b.h /","smoke.m.uniforms.uPx.value = (eng.pxH ?? eng.b.h) /")
m.R("Math.tan(camera.fov * Math.PI / 360) / eng.b.h;","Math.tan(camera.fov * Math.PI / 360) / (eng.pxH ?? eng.b.h);")
m.save()
