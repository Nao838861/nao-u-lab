// 開発版の battle.js だけを Node で動かし、隊の強さを少し変えて同じ if を計算する。node run.mjs <seed0> <n> <amp> <out.jsonl> <if,if,…>
import fs from 'node:fs'; import vm from 'node:vm';
const R = 'D:/AI/Nao_u_BOT/GPT/.tmp/sekigahara-work/crowd2/w_n/site/', out = process.argv[2];
const ctx = { console, performance }; ctx.window = ctx; vm.createContext(ctx);
const src = fs.readFileSync(R + 'data/dem.js', 'utf8').replace(/^\s*window\.(?!DEM_META)\w+\s*=.*$/gm, '');
vm.runInContext(src, ctx); const M = ctx.DEM_META;
const body = fs.readFileSync(R + 'js/battle.js', 'utf8').replace(/^export /gm, '');
vm.runInContext('(()=>{' + body + '\n;window.B={UNITS,createSim,stepSim,prepare,makeBrain,retarget,PARAMS,DEFAULT_OPTS,scenarioUnits,Footsteps,isBroken};})()', ctx, { filename: 'battle.js' }); const B = ctx.B;
const CLON = (M.west + M.east) / 2, CLAT = (M.north + M.south) / 2, SX = M.meters_x, SY = M.meters_y, xz = (lon, lat) => [(lon - CLON) / (M.east - M.west) * SX, (CLAT - lat) / (M.north - M.south) * SY];
const hm = (t) => t == null ? null : `${Math.floor(t / 3600)}:${String(Math.floor(t % 3600 / 60)).padStart(2, '0')}`, rnd = (s) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const IF = { base: {}, neutral: { kobaya: 'neutral' }, west: { kobaya: 'west' }, early: { kobaya: 'early' }, mori: { kikkawa: 'open' }, both: { kobaya: 'west', kikkawa: 'open' } };

const o = { ...B.DEFAULT_OPTS }, S = B.prepare(B.createSim(B.scenarioUnits(B.UNITS, o), xz, B.PARAMS, { hx: SX / 2, hz: SY / 2 })); S.footwork = B.Footsteps.field(S.cohorts); S.retarget = B.retarget; S.fallen = []; S.cardHistory = []; const br = B.makeBrain(o), rows = [], ev = []; const pm = {}, ps = {};
console.log('隊', S.units.length, '組', S.cohorts.length, '人', S.units.reduce((a, u) => a + u.n, 0), 'group=' + [...new Set(S.units.map((u) => u.group ?? u.corps ?? ''))].join('/'));
const ids = S.units.map((u) => u.id);
while (!S.over && S.t < 15 * 3600) { B.stepSim(S, br); for (const u of S.units) { const d = u.morale - (pm[u.id] ?? u.morale); if (S.t > 12.9 * 3600 && d < -.025) ev.push([S.t, 'drop', u.id, +d.toFixed(3), +u.morale.toFixed(3)]); if (ps[u.id] !== undefined && ps[u.id] !== u.status && S.t > 12.9 * 3600) ev.push([S.t, ps[u.id] + '>' + u.status, u.id, Math.round(u.n), u.n0]); pm[u.id] = u.morale; ps[u.id] = u.status; }
  if (S.t % 10 === 0) rows.push([S.t, S.units.map((u) => [Math.round(u.x), Math.round(u.z), Math.round(u.n), +u.morale.toFixed(4), u.status])]); }
fs.writeFileSync(out, JSON.stringify({ ids, u: S.units.map((u) => ({ id: u.id, name: u.name, side: u.side, n0: u.n0, co: u.cohorts.length })), rows, ev }));