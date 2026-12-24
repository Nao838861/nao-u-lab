// 開発版の battle.js だけを Node で動かし、隊の強さを少し変えて同じ if を計算する。node run.mjs <seed0> <n> <amp> <out.jsonl> <if,if,…>
import fs from 'node:fs'; import vm from 'node:vm';
const R = 'D:/AI/Nao_u_BOT/Claude/game/sekigahara-lab/site/', [s0, n, amp, out, ifs] = [+process.argv[2], +process.argv[3], +process.argv[4], process.argv[5], process.argv[6].split(',')];
const ctx = { console, performance }; ctx.window = ctx; vm.createContext(ctx);
const src = fs.readFileSync(R + 'data/dem.js', 'utf8').replace(/^\s*window\.(?!DEM_META)\w+\s*=.*$/gm, '');
vm.runInContext(src, ctx); const M = ctx.DEM_META;
const body = fs.readFileSync(R + 'js/battle.js', 'utf8').replace(/^export /gm, '');
vm.runInContext('(()=>{' + body + '\n;window.B={UNITS,createSim,stepSim,prepare,makeBrain,retarget,PARAMS,DEFAULT_OPTS,scenarioUnits,Footsteps,isBroken};})()', ctx, { filename: 'battle.js' }); const B = ctx.B;
const CLON = (M.west + M.east) / 2, CLAT = (M.north + M.south) / 2, SX = M.meters_x, SY = M.meters_y, xz = (lon, lat) => [(lon - CLON) / (M.east - M.west) * SX, (CLAT - lat) / (M.north - M.south) * SY];
const hm = (t) => t == null ? null : `${Math.floor(t / 3600)}:${String(Math.floor(t % 3600 / 60)).padStart(2, '0')}`, rnd = (s) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const IF = { base: {}, neutral: { kobaya: 'neutral' }, west: { kobaya: 'west' }, early: { kobaya: 'early' }, mori: { kikkawa: 'open' }, both: { kobaya: 'west', kikkawa: 'open' } };
for (let k = s0; k < s0 + n; k++) for (const name of ifs) {
  const r = rnd(k * 7919 + 17), P = structuredClone(B.PARAMS); // 同じ seed なら、どの if でも同じ強さの組
  if (k > 0) for (const id of Object.keys(P)) for (const [key, d] of [['q', 1], ['fort', 1], ['msens', 1.6]]) { const v = P[id][key] ?? d; let x = v * Math.exp(amp * (2 * r() - 1)); if (key === 'fort' && v === 1) x = 1; P[id][key] = x; }
  const o = { ...B.DEFAULT_OPTS, ...IF[name] }, t0 = performance.now(), S = B.prepare(B.createSim(B.scenarioUnits(B.UNITS, o), xz, P, { hx: SX / 2, hz: SY / 2 })); S.footwork = B.Footsteps.field(S.cohorts); S.retarget = B.retarget; S.fallen = []; S.cardHistory = [];
  const br = B.makeBrain(o), T = {}; let st = 0; const w = ['konishi', 'ukita', 'otani', 'ishida', 'kobayakawa', 'ieyasu', 'fukushima', 'kuroda'];
  while (!S.over && S.t < 17 * 3600 && !(S.result && S.t > S.result.t + 60)) { B.stepSim(S, br); st++; for (const id of w) if (!T[id] && S.byId[id] && B.isBroken(S.byId[id])) T[id] = S.t; }
  const ev = (id) => S.log.find((e) => e.id === id)?.t ?? null;
  fs.appendFileSync(out, JSON.stringify({ k, name, win: S.result?.winner ?? null, at: hm(S.result?.t), rout: Object.fromEntries(Object.entries(T).map(([a, b]) => [a, hm(b)])), tr: T, betray: hm(ev('kobaya_betray')), steps: st, s: Math.round((performance.now() - t0) / 1000) }) + '\n');
}
