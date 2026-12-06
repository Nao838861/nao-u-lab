// 国の詳細画面（尾張）：3D地図の組み立て、評定・城下・合戦・表示のパネル。
import * as W from './world.js';
import * as K from './castles.js';
import * as L from './life.js';
import { S, MONTHS, renderHyojo, initHyojo, yearName } from './hyojo.js';
export { S };

const $ = (id) => document.getElementById(id);
const GEO = W.GEO;
export const P = { ready: false };

// ───────── 視点 ─────────
const VIEWS = {};
function setupViews() {
  const c = (id) => K.CASTLES.find((q) => q.id === id), t = (id) => GEO.towns.find((q) => q.id === id);
  VIEWS.all = { name: '尾張全図', v: W.view(-900, 1800, 23500, 1.16, 0.1) };
  VIEWS.kiyosu = { name: '清洲城下', v: W.view(c('kiyosu').x + 120, c('kiyosu').z + 260, 1700, 0.62, 0.55) };
  VIEWS.nagoya = { name: '那古野城', v: W.view(c('nagoya').x, c('nagoya').z + 60, 900, 0.62, 0.35) };
  VIEWS.inuyama = { name: '犬山城と木曽川', v: W.view(c('inuyama').x, c('inuyama').z + 40, 1100, 0.5, 0.25) };
  VIEWS.atsuta = { name: '熱田と鳴海潟', v: W.view(t('atsuta').x + 200, t('atsuta').z + 300, 2600, 0.7, 0.4) };
  VIEWS.tsushima = { name: '津島湊', v: W.view(t('tsushima').x, t('tsushima').z, 1200, 0.6, 0.3) };
  VIEWS.fields = { name: '清洲まわりの田と原野（開墾）', v: W.view(c('kiyosu').x + 900, c('kiyosu').z + 1500, 5200, 0.62, 0.7) };
  VIEWS.river = { name: '五条川の堤（治水）', v: W.view(c('kiyosu').x - 200, c('kiyosu').z + 150, 900, 0.5, -0.4) };
  VIEWS.town = { name: '大手道の町並み（商業）', v: W.view(c('kiyosu').x + 40, c('kiyosu').z + 420, 650, 0.45, 0.25) };
  const box = $('views');
  box.innerHTML = '';
  for (const k of ['all', 'kiyosu', 'nagoya', 'inuyama', 'atsuta', 'tsushima']) {
    const b = document.createElement('button');
    b.textContent = VIEWS[k].name;
    b.onclick = () => { W.setFollow(null); W.flyTo(VIEWS[k].v, 2.2); };
    box.appendChild(b);
  }
}
export function goView(k, dur = 2.2) { W.setFollow(null); W.flyTo(VIEWS[k].v, dur); }

// ───────── 名札 ─────────
function setupLabels() {
  for (const c of K.CASTLES) {
    const y = c.H + 26;
    W.addLabel(`${c.name}<small>${c.role}・${c.lord}</small>`, 'castle', c.x, y, c.z, { onClick: () => goView(c.id) });
  }
  for (const t of GEO.towns) W.addLabel(t.name, 'town', t.x, W.heightAt(t.x, t.z) + 14, t.z, { max: t.kind === 'post' ? 7000 : 16000 });
  for (const e of GEO.entries) {
    const road = GEO.roads.find((r) => r.id === e.road), p = road.pts[road.pts.length - 1];
    W.addLabel(`${e.name}<small>${e.from}（${e.lord}）へ・${e.via}</small>`, 'entry', p[0], W.heightAt(p[0], p[1]) + 30, p[1]);
  }
  for (const f of GEO.fields) W.addLabel(`⚔ ${f.name}`, 'field', f.x, W.heightAt(f.x, f.z) + 20, f.z, { max: 14000 });
  for (const r of GEO.rivers) {
    const p = r.pts[Math.floor(r.pts.length * 0.45)];
    W.addLabel(r.name, 'river', p[0], W.heightAt(p[0], p[1]) + 6, p[1], { min: 800, max: r.hw > 20 ? 30000 : 9000 });
  }
}

// ───────── 上の帯 ─────────
function fmt(n) { return n >= 10000 ? (n / 10000).toFixed(1) + '万' : n.toLocaleString(); }
export function updateBar() {
  $('date').textContent = yearName();
  const nextHarvest = (8 - S.month + 12) % 12 || 12;
  const need = Math.round(1400 * nextHarvest);
  const res = $('res');
  res.hidden = false;
  res.innerHTML = [
    ['石高', fmt(S.koku) + '<small>石</small>'], ['直轄', fmt(S.jiki) + '<small>石</small>'], ['人口', fmt(S.pop) + '<small>人</small>'],
    ['商業', S.shogyo], ['治水', S.chisui],
    ['米（蔵）', fmt(S.rice) + '<small>石</small>'], ['次の収穫まで', `${nextHarvest}<small>か月・要 ${fmt(need)}石</small>`],
    ['金', fmt(S.gold) + `<small>貫・月末 +${Math.round(200 + S.shogyo * 9)}</small>`],
  ].map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  const slot = $('slot');
  slot.hidden = false;
  slot.className = 'slot ' + (S.used ? 'used' : 'free');
  slot.textContent = S.used ? `今月の命令：使用済み（${S.usedFor}）` : '今月の命令：未使用（1件）';
  if (!battleDock && $('dock-ctx')) dockIdle();
}

// ───────── 城下 ─────────
const STAGES = [
  { name: '永禄三年（今）', s: { kaikon: 0.35, shogyo: 0.45, chisui: 0.3 }, v: { koku: 240000, shogyo: 45, chisui: 30, pop: 212000 } },
  { name: '一年後', s: { kaikon: 0.45, shogyo: 0.52, chisui: 0.38 }, v: { koku: 246000, shogyo: 51, chisui: 38, pop: 217000 } },
  { name: '三年後', s: { kaikon: 0.6, shogyo: 0.64, chisui: 0.5 }, v: { koku: 256000, shogyo: 60, chisui: 50, pop: 226000 } },
  { name: '五年後', s: { kaikon: 0.72, shogyo: 0.75, chisui: 0.62 }, v: { koku: 268000, shogyo: 70, chisui: 62, pop: 236000 } },
  { name: '十年後', s: { kaikon: 1, shogyo: 1, chisui: 0.95 }, v: { koku: 296000, shogyo: 95, chisui: 90, pop: 262000 } },
];
let stage = 0;
function renderTown() {
  const el = $('tab-town');
  const counts = K.townCounts();
  const m = (k, v) => `<div class="meter"><span>${k}</span><span class="track"><i style="width:${Math.round(v * 100)}%"></i></span><span>${Math.round(v * 100)}</span></div>`;
  el.innerHTML = `<h3>発展の比較 <small>同じ構図で切り替える</small></h3>
    <div class="row">${STAGES.map((q, i) => `<button class="pill ${i === stage ? 'on' : ''}" data-stage="${i}">${q.name}</button>`).join('')}</div>
    <p class="note">切り替えてもカメラは動かない。見ている場所のまま、田のまとまり・町並み・堤の変化を比べる。</p>
    <h3>清洲の見た目に効く値</h3>
    ${m('開墾', K.STATE.kaikon)}${m('商業', K.STATE.shogyo)}${m('治水', K.STATE.chisui)}
    <h3>町の軒数 <small>描画上の目安</small></h3>
    <table class="unitlist">${[['kiyosu', '清洲'], ['atsuta', '熱田'], ['tsushima', '津島'], ['nagoya', '那古野'], ['inuyama', '犬山']].map(([k, n]) => `<tr><td>${n}</td><td class="n">${counts[k] ?? 0}軒</td></tr>`).join('')}<tr><td>寺社の門前町</td><td class="n">${Object.entries(counts).filter(([k]) => k.startsWith('js_')).reduce((a, [, v]) => a + v, 0)}軒</td></tr></table>
    <p class="note">石高・人口は領内全体の値で、家や田の描画数とは一致させない。開墾は城・町・村に近い原野から田に変わり、商業は城から同心円に（街道沿いは少し先まで）町家が建ち、治水は五条川の堤と、台風の出水の少なさとして現れる。普段の開墾でマスを選ぶ必要はない。</p>
    <h3>寄って見る</h3>
    <div class="row">${['fields', 'town', 'river'].map((k) => `<button class="pill" data-view="${k}">${VIEWS[k].name}</button>`).join('')}</div>`;
  el.querySelectorAll('[data-stage]').forEach((b) => b.onclick = () => setStage(+b.dataset.stage));
  el.querySelectorAll('[data-view]').forEach((b) => b.onclick = () => goView(b.dataset.view, 1.8));
}
function setStage(i) {
  stage = i;
  Object.assign(K.STATE, STAGES[i].s);
  Object.assign(S, STAGES[i].v);
  K.applyState(true);   // カメラは動かさない（見ている場所のまま比べる）
  note(`${STAGES[i].name}：町家 ${K.townCounts().kiyosu}軒（清洲）`);
  updateBar(); renderTown();
}

// ───────── 表示 ─────────
let gridMode = 0;
function renderShow() {
  const el = $('tab-show');
  el.innerHTML = `<h3>グリッド <small>40m 四方（圧縮後の地図で）</small></h3>
    <div class="row">${['なし', '土地利用', '通行'].map((n, i) => `<button class="pill ${i === gridMode ? 'on' : ''}" data-grid="${i}">${n}</button>`).join('')}</div>
    <p class="note">土地利用・施設の占有・普請・大まかな通行をマスで持つ。見た目の田畑や道・川の形、門や橋の幅、兵の位置はマスに縛られない。通行は合戦の兵の歩きやすさに使う（堀・土塁・川は通れず、橋と門だけが口になる）。</p>
    <h3>UIの大きさ <small>4Kでは拡大する</small></h3>
    <div class="row">${[[0, '自動'], [1, '100%'], [1.25, '125%'], [1.5, '150%'], [2, '200%']].map(([v, n]) => `<button class="pill ${v === uiScale ? 'on' : ''}" data-ui="${v}">${n}</button>`).join('')}</div>
    <p class="note">操作は下中央（画面の切り替え・合戦の部隊と命令）、ミニマップと視点は右下、上の帯は資源だけ。読んで決める評定と合戦の準備は中央の窓で開く。</p>
    <h3>名札</h3>
    <label class="check"><input type="checkbox" id="lab-map" checked> 城・町・街道口・川</label>
    <label class="check"><input type="checkbox" id="lab-unit" checked> 合戦の隊</label>
    <h3>この地図について</h3>
    <p class="note">${GEO.note}</p>
    <p class="note">${W.META.source}。城・町家・兵は実寸で置き、街道の順番・分岐・渡河点・城の位置関係を保ったまま、何も起きない移動距離を縮めている。地図の広さは約${(W.SX / 1000).toFixed(1)}×${(W.SZ / 1000).toFixed(1)}km。</p>`;
  el.querySelectorAll('[data-grid]').forEach((b) => b.onclick = () => { gridMode = +b.dataset.grid; W.setGridMode(gridMode); renderShow(); renderGridLegend(); });
  el.querySelectorAll('[data-ui]').forEach((b) => b.onclick = () => { uiScale = +b.dataset.ui; try { localStorage.setItem('tokai-ui', String(uiScale)); } catch (e) { /* 保存できなくても今回は効く */ } applyScale(); renderShow(); });
  $('lab-map').onchange = (e) => W.showLabelGroup('map', e.target.checked);
  $('lab-unit').onchange = (e) => W.showLabelGroup('unit', e.target.checked);
}
function renderGridLegend() {
  const el = $('grid-legend');
  el.hidden = gridMode === 0;
  if (gridMode === 1) el.innerHTML = '<h4>土地利用</h4>' + W.GRID.kinds.map((k, i) => `<div><span class="chip" style="background:${W.GRID_LEGEND.land[i]}"></span>${k}</div>`).join('');
  if (gridMode === 2) el.innerHTML = '<h4>通行</h4>' + W.GRID_LEGEND.passNames.map((k, i) => `<div><span class="chip" style="background:${W.GRID_LEGEND.pass[i]}"></span>${k}</div>`).join('');
}

// ───────── お知らせ ─────────
let noteTimer;
export function note(text) {
  const el = $('notice');
  el.textContent = text; el.classList.add('on');
  clearTimeout(noteTimer); noteTimer = setTimeout(() => el.classList.remove('on'), 4200);
}

// ───────── 画面の切り替え（下中央のドック） ─────────
// 評定・合戦の準備は中央の窓、城下・表示はドックの上の小窓。もう一度押すか × で閉じて地図に戻る。
const tabHooks = {};
export function onTab(name, fn) { tabHooks[name] = fn; }
const WIN = { hyojo: ['評定', () => `${yearName()}・定時担当は自動で進み、命令は一国につき月１件`], war: ['合戦', () => '入口・操作する側・出す隊を選んで始める。始めたら窓を閉じて地図で指揮する'] };
let openTab = null, battleDock = false;
export function setBattleDock(on) { battleDock = on; $('dock').classList.toggle('battle', on); if (!on) dockIdle(); }
function setupTabs() {
  document.querySelectorAll('.modes button').forEach((b) => b.onclick = () => (openTab === b.dataset.tab ? closeTab() : showTab(b.dataset.tab)));
  $('win-close').onclick = closeTab;
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && openTab) closeTab(); });
}
export function showTab(name) {
  openTab = name;
  document.querySelectorAll('.modes button').forEach((q) => q.classList.toggle('on', q.dataset.tab === name));
  for (const t of ['hyojo', 'town', 'war', 'show']) $('tab-' + t).hidden = t !== name;
  const inWin = !!WIN[name];
  $('win').hidden = !inWin; $('pop').hidden = inWin;
  if (inWin) { $('win-title').textContent = WIN[name][0]; $('win-sub').textContent = WIN[name][1](); }
  tabHooks[name]?.();
}
export function closeTab() {
  openTab = null;
  document.querySelectorAll('.modes button').forEach((q) => q.classList.remove('on'));
  $('win').hidden = true; $('pop').hidden = true;
}
// 合戦中でないときのドック：今月の命令の状態
export function dockIdle() {
  const el = $('dock-ctx');
  el.innerHTML = `<div class="dock-hint"><span><b>${S.used ? '今月の命令：使用済み' : '今月の命令：未使用'}</b><br><small>${S.used ? S.usedFor + '・月を進めると次の評定' : '評定で一件選ぶか、見送って月を進める'}</small></span><button class="pill" id="dock-hyojo">評定を開く</button></div>`;
  $('dock-hyojo').onclick = () => showTab('hyojo');
}

// ───────── ミニマップ（右下） ─────────
const MM = { w: 220, h: 275, base: null, units: null };
export function setMiniUnits(fn) { MM.units = fn; }
function setupMinimap() {
  const cv = $('minimap'), ctx = cv.getContext('2d');
  // 地表と同じ土地利用の格子から描く（未開墾の耕地は原野の色）。陰影は標高から
  const PAL = { 0: [52, 78, 86], 1: [118, 112, 94], 2: [60, 84, 84], 3: [100, 122, 70], 4: [108, 128, 84], 5: [160, 142, 92], 6: [124, 132, 76],
    7: [44, 66, 38], 8: [126, 118, 88], 9: [150, 134, 102], 10: [150, 134, 102], 11: [150, 134, 102] };
  const WILD = [142, 126, 78];
  const drawBase = () => {
    const b = document.createElement('canvas'); b.width = MM.w; b.height = MM.h;
    const bx = b.getContext('2d'), im = bx.createImageData(MM.w, MM.h), lim = W.devU.value * 255;
    for (let v = 0; v < MM.h; v++) for (let u = 0; u < MM.w; u++) {
      const x = ((u + .5) / MM.w - .5) * W.SX, z = ((v + .5) / MM.h - .5) * W.SZ, i = W.gridIndex(x, z);
      const k = i < 0 ? 0 : W.shownKind(i);
      const c = (k === W.KIND.paddy || k === W.KIND.dry) && W.GRID.order[i] >= lim ? WILD : (PAL[k] || PAL[6]);
      const e = 34, sh = clamp(1 + ((W.heightAt(x - e, z) - W.heightAt(x + e, z)) * .6 + (W.heightAt(x, z - e) - W.heightAt(x, z + e)) * .35) * .025, .6, 1.3);
      const o = (v * MM.w + u) * 4;
      im.data[o] = c[0] * sh; im.data[o + 1] = c[1] * sh; im.data[o + 2] = c[2] * sh; im.data[o + 3] = 255;
    }
    bx.putImageData(im, 0, 0);
    bx.strokeStyle = '#3a6d9e'; bx.lineWidth = 1.2;
    for (const r of GEO.rivers) { bx.beginPath(); r.pts.forEach(([x, z], i) => { const [u, v] = toMM(x, z); i ? bx.lineTo(u, v) : bx.moveTo(u, v); }); bx.stroke(); }
    bx.strokeStyle = '#e8d6a8'; bx.lineWidth = 0.8;
    for (const r of GEO.roads) { bx.beginPath(); r.pts.forEach(([x, z], i) => { const [u, v] = toMM(x, z); i ? bx.lineTo(u, v) : bx.moveTo(u, v); }); bx.stroke(); }
    MM.base = b; MM.dev = W.devU.value;
  };
  drawBase();
  const toWorld = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) / r.width - .5) * W.SX, ((e.clientY - r.top) / r.height - .5) * W.SZ]; };
  cv.addEventListener('click', (e) => { const [x, z] = toWorld(e); W.setFollow(null); W.flyTo(W.view(x, z, Math.min(3000, Math.max(900, W.camera.position.distanceTo(W.controls.target))), 0.75, 0.35), 1.4); });
  let last = 0;
  W.onFrame(() => {
    const now = performance.now();
    if (now - last < 200 || !MM.base) return;
    last = now;
    if (Math.abs(MM.dev - W.devU.value) > 0.01) drawBase();
    ctx.drawImage(MM.base, 0, 0);
    for (const c of K.CASTLES) { const [u, v] = toMM(c.x, c.z); ctx.fillStyle = '#f7f1e2'; ctx.strokeStyle = '#2a241c'; ctx.lineWidth = 1.2; ctx.fillRect(u - 4, v - 4, 8, 8); ctx.strokeRect(u - 4, v - 4, 8, 8); }
    for (const e of GEO.entries) { const r = GEO.roads.find((q) => q.id === e.road), p = r.pts[r.pts.length - 1]; const [u, v] = toMM(p[0], p[1]); ctx.fillStyle = '#b23a24'; ctx.beginPath(); ctx.arc(clamp(u, 4, MM.w - 4), clamp(v, 4, MM.h - 4), 3.5, 0, 7); ctx.fill(); }
    if (MM.units) for (const d of MM.units()) { const [u, v] = toMM(d.x, d.z); ctx.fillStyle = d.color; ctx.strokeStyle = d.sel ? '#fff4c8' : '#0008'; ctx.lineWidth = d.sel ? 2 : 1; ctx.beginPath(); ctx.arc(u, v, d.r, 0, 7); ctx.fill(); ctx.stroke(); }
    // 視点：見ている場所と向き
    const t = W.controls.target, cam = W.camera.position, dist = cam.distanceTo(t);
    const [u, v] = toMM(t.x, t.z), half = Math.tan(W.camera.fov * Math.PI / 360) * dist / W.SX * MM.w;
    const yaw = Math.atan2(t.x - cam.x, t.z - cam.z);
    ctx.save(); ctx.translate(u, v); ctx.rotate(-yaw);
    ctx.strokeStyle = '#fff4c8'; ctx.lineWidth = 1.5; ctx.strokeRect(-half * W.camera.aspect, -half, half * 2 * W.camera.aspect, half * 2);
    ctx.restore();
  });
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const toMM = (x, z) => [(x / W.SX + .5) * MM.w, (z / W.SZ + .5) * MM.h];

// ───────── UIの大きさ（4K向け） ─────────
// OSの拡大なしの4Kでは CSS 上の画面幅が 3840px になり、UI が小さく見える。ウィンドウ幅で決める
function autoScale() { const w = innerWidth; return w >= 3200 ? 1.6 : w >= 2400 ? 1.3 : 1; }
addEventListener('resize', () => { if (!uiScale) applyScale(); });
let uiScale = (() => { try { const v = localStorage.getItem('tokai-ui'); if (v) return +v; } catch (e) { /* 保存できない環境では毎回自動 */ } return 0; })();
function applyScale() { const v = uiScale || autoScale(); document.documentElement.style.setProperty('--ui', String(v)); W.setLabelScale(v); }

// ───────── 初期化 ─────────
const step = (t) => { $('load-step').textContent = t; return new Promise((r) => setTimeout(r, 0)); };
export async function initProvince() {
  await step('城の敷地');
  K.buildAll();
  await step('地形と地表');
  W.buildTerrain();
  W.buildGridOverlay();
  await step('橋と渡し');
  W.buildCrossings();
  await step('城と城下');
  K.buildStructures();
  W.buildRoads();
  await step('村');
  L.buildLife((x, z) => K.CASTLES.some((c) => Math.hypot(x - c.x, z - c.z) < c.town.r * 0.75) || GEO.towns.some((t) => Math.hypot(x - t.x, z - t.z) < 380));
  W.mount($('view'));
  W.setLabelRoot($('labels'));
  setupViews();
  setupLabels();
  setupTabs();
  setupMinimap();
  applyScale();
  initHyojo({ goView, note, updateBar, renderTown: () => renderTown() });
  W.onFrame(() => K.animateBuilds());
  const q = new URLSearchParams(location.search);
  W.jumpTo(VIEWS[q.get('view')]?.v || VIEWS.all.v);
  W.start();
  renderHyojo(); renderTown(); renderShow();
  updateBar();
  dockIdle();
  $('loading').hidden = true;
  P.ready = true;
  if (!q.has('lab') && VIEWS[q.get('view')] == null) {
    setTimeout(() => { if (!battleDock) goView('kiyosu', 3.2); }, 600);
  }
  if (q.has('grid')) { gridMode = +q.get('grid'); W.setGridMode(gridMode); renderShow(); renderGridLegend(); }
  if (q.has('stage')) setStage(+q.get('stage'));
}
export { VIEWS };
