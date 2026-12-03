// 国の詳細画面（尾張）：3D地図の組み立て、評定・城下・合戦・表示のパネル。
import * as W from './world.js';
import * as K from './castles.js';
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
  VIEWS.fields = { name: '清洲の田（開墾）', v: W.view(c('kiyosu').x + 420, c('kiyosu').z + 520, 1500, 0.55, 0.9) };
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
}

// ───────── 城下 ─────────
const STAGES = [
  { name: '永禄三年（今）', s: { kaikon: 0.35, shogyo: 0.45, chisui: 0.3 }, v: { koku: 240000, shogyo: 45, chisui: 30, pop: 212000 } },
  { name: '内政を五年続けた城下', s: { kaikon: 0.72, shogyo: 0.75, chisui: 0.62 }, v: { koku: 268000, shogyo: 70, chisui: 62, pop: 236000 } },
  { name: '十年後', s: { kaikon: 1, shogyo: 1, chisui: 0.95 }, v: { koku: 296000, shogyo: 95, chisui: 90, pop: 262000 } },
];
let stage = 0;
function renderTown() {
  const el = $('tab-town');
  const counts = K.townCounts();
  const m = (k, v) => `<div class="meter"><span>${k}</span><span class="track"><i style="width:${Math.round(v * 100)}%"></i></span><span>${Math.round(v * 100)}</span></div>`;
  el.innerHTML = `<h3>発展の比較 <small>同じ構図で切り替える</small></h3>
    <div class="row">${STAGES.map((q, i) => `<button class="pill ${i === stage ? 'on' : ''}" data-stage="${i}">${q.name}</button>`).join('')}</div>
    <p class="note">基準カメラ（清洲の城・町・田・川が一画面に入る構図）のまま、田のまとまり・町並み・堤の変化を比べる。カメラは自由に動かしてもよい。</p>
    <h3>清洲の見た目に効く値</h3>
    ${m('開墾', K.STATE.kaikon)}${m('商業', K.STATE.shogyo)}${m('治水', K.STATE.chisui)}
    <h3>町の軒数 <small>描画上の目安</small></h3>
    <table class="unitlist">${[['kiyosu', '清洲'], ['atsuta', '熱田'], ['tsushima', '津島'], ['nagoya', '那古野'], ['inuyama', '犬山']].map(([k, n]) => `<tr><td>${n}</td><td class="n">${counts[k] ?? 0}軒</td></tr>`).join('')}</table>
    <p class="note">石高・人口は領内全体の値で、家や田の描画数とは一致させない。開墾は城に近い原野から、商業は大手道から町家が、治水は五条川の堤として現れる。普段の開墾でマスを選ぶ必要はない。</p>
    <h3>寄って見る</h3>
    <div class="row">${['fields', 'town', 'river'].map((k) => `<button class="pill" data-view="${k}">${VIEWS[k].name}</button>`).join('')}</div>`;
  el.querySelectorAll('[data-stage]').forEach((b) => b.onclick = () => setStage(+b.dataset.stage));
  el.querySelectorAll('[data-view]').forEach((b) => b.onclick = () => goView(b.dataset.view, 1.8));
}
function setStage(i) {
  stage = i;
  Object.assign(K.STATE, STAGES[i].s);
  Object.assign(S, STAGES[i].v);
  const ch = K.applyState(true);
  goView('kiyosu', 1.6);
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
    <h3>名札</h3>
    <label class="check"><input type="checkbox" id="lab-map" checked> 城・町・街道口・川</label>
    <label class="check"><input type="checkbox" id="lab-unit" checked> 合戦の隊</label>
    <h3>この地図について</h3>
    <p class="note">${GEO.note}</p>
    <p class="note">${W.META.source}。城・町家・兵は実寸で置き、街道の順番・分岐・渡河点・城の位置関係を保ったまま、何も起きない移動距離を縮めている。地図の広さは約${(W.SX / 1000).toFixed(1)}×${(W.SZ / 1000).toFixed(1)}km。</p>`;
  el.querySelectorAll('[data-grid]').forEach((b) => b.onclick = () => { gridMode = +b.dataset.grid; W.setGridMode(gridMode); renderShow(); renderGridLegend(); });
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

// ───────── タブ ─────────
const tabHooks = {};
export function onTab(name, fn) { tabHooks[name] = fn; }
function setupTabs() {
  document.querySelectorAll('.tabs button').forEach((b) => b.onclick = () => showTab(b.dataset.tab));
}
export function showTab(name) {
  document.querySelectorAll('.tabs button').forEach((q) => q.classList.toggle('on', q.dataset.tab === name));
  for (const t of ['hyojo', 'town', 'war', 'show']) $('tab-' + t).hidden = t !== name;
  tabHooks[name]?.();
}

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
  await step('村');
  W.buildVillages((x, z) => K.CASTLES.some((c) => Math.hypot(x - c.x, z - c.z) < c.town.r * 0.75) || GEO.towns.some((t) => Math.hypot(x - t.x, z - t.z) < 380));
  W.mount($('view'));
  W.setLabelRoot($('labels'));
  setupViews();
  setupLabels();
  setupTabs();
  initHyojo({ goView, note, updateBar, renderTown: () => renderTown() });
  W.onFrame(() => K.animateBuilds());
  const q = new URLSearchParams(location.search);
  W.jumpTo(VIEWS[q.get('view')]?.v || VIEWS.all.v);
  W.start();
  renderHyojo(); renderTown(); renderShow();
  updateBar();
  $('loading').hidden = true;
  P.ready = true;
  if (VIEWS[q.get('view')] == null) setTimeout(() => goView('kiyosu', 3.2), 600);
  if (q.has('grid')) { gridMode = +q.get('grid'); W.setGridMode(gridMode); renderShow(); renderGridLegend(); }
  if (q.has('stage')) setStage(+q.get('stage'));
}
export { VIEWS };
