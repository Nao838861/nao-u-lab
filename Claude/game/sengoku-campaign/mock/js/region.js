// 広域図：東海と周辺の国。収録する七か国を大名の色で塗り、本拠・支城・国境をつなぐ街道を示す。
import { face } from './portraits.js';

const R = window.REGION, M = R.meta;
const $ = (id) => document.getElementById(id);
const px = (lon, lat) => [(lon - M.west) / (M.east - M.west) * M.w, (M.north - lat) / (M.north - M.south) * M.h];

export const DAIMYO = {
  oda: { name: '織田信長', house: '織田家', color: '#d1a82a' },
  saito: { name: '斎藤義龍', house: '斎藤家', color: '#4f7fb8' },
  imagawa: { name: '今川義元', house: '今川家', color: '#8f5bab' },
  kitabatake: { name: '北畠具教', house: '北畠家', color: '#4f9a62' },
  rokkaku: { name: '六角義賢', house: '六角家', color: '#c8673a' },
};
// 数値は画面確認用の仮置き
export const PROV = {
  owari: { owner: 'oda', koku: '24万石', troops: '4,200', castles: ['清洲（本拠）', '那古野', '犬山'], note: '織田信長が清洲を本拠とする。鳴海・大高は今川方の手にあり、犬山の織田信清は半ば自立している（モックでは犬山を支城として扱う）。' },
  mino: { owner: 'saito', koku: '45万石', troops: '6,000', castles: ['稲葉山（本拠）', '大垣', '墨俣'], note: '斎藤義龍の国。尾張へは美濃路（起の渡し）と、中山道の鵜沼から犬山へ渡る二つの道がある。' },
  mikawa: { owner: 'imagawa', koku: '29万石', troops: '3,800', castles: ['岡崎', '吉田'], note: '今川家の支配下。岡崎には松平元康。尾張へは鎌倉街道で沓掛から入る。' },
  totomi: { owner: 'imagawa', koku: '25万石', troops: '3,200', castles: ['曳馬', '掛川'], note: '今川家の国。' },
  suruga: { owner: 'imagawa', koku: '15万石', troops: '4,500', castles: ['駿府（本拠）'], note: '今川義元の本国。' },
  ise: { owner: 'kitabatake', koku: '38万石', troops: '4,000', castles: ['大河内（本拠）', '安濃津', '長島'], note: '南伊勢は北畠具教、北伊勢は国人衆が並び立つ（モックでは北畠家の色でまとめる）。尾張へは長島・津島を経る。' },
  omi: { owner: 'rokkaku', koku: '52万石', troops: '6,500', castles: ['観音寺（本拠）', '小谷'], note: '南近江は六角義賢、北近江は浅井家（モックでは六角家の色でまとめる）。' },
};
const CASTLES = [
  ['清洲', 136.843, 35.215, 'owari', 1], ['那古野', 136.900, 35.185, 'owari', 0], ['犬山', 136.944, 35.388, 'owari', 0],
  ['稲葉山', 136.782, 35.434, 'mino', 1], ['大垣', 136.613, 35.362, 'mino', 0],
  ['岡崎', 137.159, 34.957, 'mikawa', 0], ['吉田', 137.39, 34.77, 'mikawa', 0],
  ['曳馬', 137.725, 34.711, 'totomi', 0], ['掛川', 138.01, 34.775, 'totomi', 0], ['駿府', 138.383, 34.98, 'suruga', 1],
  ['大河内', 136.48, 34.53, 'ise', 1], ['安濃津', 136.51, 34.72, 'ise', 0], ['長島', 136.69, 35.09, 'ise', 0],
  ['観音寺', 136.155, 35.145, 'omi', 1], ['小谷', 136.276, 35.452, 'omi', 0],
];
const ROADS = [
  ['東海道', [[135.96, 35.02], [136.17, 34.97], [136.33, 34.88], [136.45, 34.85], [136.55, 34.95], [136.68, 35.07]]],
  ['海路', [[136.68, 35.07], [136.80, 35.09], [136.91, 35.125]], 'sea'],
  ['鎌倉街道', [[136.843, 35.215], [136.905, 35.15], [136.91, 35.125], [136.951, 35.081], [137.04, 35.07], [137.159, 34.957], [137.39, 34.77], [137.725, 34.711], [138.01, 34.775], [138.18, 34.83], [138.383, 34.98]]],
  ['中山道', [[135.96, 35.02], [136.155, 35.145], [136.33, 35.33], [136.47, 35.36], [136.58, 35.37], [136.70, 35.40], [136.782, 35.434], [136.90, 35.405], [137.2, 35.43], [137.5, 35.49], [137.7, 35.6]]],
  ['美濃路', [[136.613, 35.362], [136.69, 35.36], [136.757, 35.30], [136.843, 35.215]]],
  ['犬山道', [[136.843, 35.215], [136.87, 35.28], [136.944, 35.388], [136.90, 35.405]]],
  ['津島道', [[136.843, 35.215], [136.73, 35.178], [136.69, 35.09], [136.68, 35.07]]],
  ['伊勢参宮道', [[136.68, 35.07], [136.51, 34.72], [136.48, 34.53], [136.71, 34.49]]],
  ['北国街道', [[136.155, 35.145], [136.276, 35.452], [136.21, 35.6], [136.1, 35.8]]],
];
// 尾張の街道口（国マップの入口と同じ）
export const ENTRIES = [
  { id: 'mino', name: '美濃口', from: 'mino', lon: 136.735, lat: 35.305, src: [136.69, 35.36] },
  { id: 'unuma', name: '犬山口', from: 'mino', lon: 136.925, lat: 35.398, src: [136.90, 35.405] },
  { id: 'mikawa', name: '三河口', from: 'mikawa', lon: 137.035, lat: 35.07, src: [137.159, 34.957] },
  { id: 'ise', name: '伊勢口', from: 'ise', lon: 136.705, lat: 35.168, src: [136.69, 35.09] },
];

let labels, W_, H_, tintCtx, tintData, borders, selected = 'owari', hover = null, onEnter = null, onWar = null;
const ID = {}; // pid -> key
for (const p of R.provinces) ID[p.pid] = p;

function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
function drawTint() {
  const d = tintData.data;
  const col = {};
  for (const p of R.provinces) {
    const info = PROV[p.id];
    col[p.pid] = info ? [...hexRgb(DAIMYO[info.owner].color), p.id === selected ? 150 : p.id === hover ? 125 : 92] : [120, 116, 104, 120];
  }
  for (let i = 0; i < labels.length; i++) {
    const l = labels[i], o = i * 4;
    if (!l || !ID[l]) { d[o + 3] = 0; continue; }
    const c = col[l];
    if (borders[i]) {
      const sel = ID[l].id === selected;
      d[o] = sel ? 150 : 52; d[o + 1] = sel ? 30 : 40; d[o + 2] = sel ? 16 : 30; d[o + 3] = sel ? 255 : 200;
    } else { d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = c[3]; }
  }
  tintCtx.putImageData(tintData, 0, 0);
}
function card() {
  const p = R.provinces.find((q) => q.id === selected), info = PROV[p.id];
  const el = $('prov-card');
  if (!info) {
    el.innerHTML = `<h2>${p.name}<small>収録外</small></h2><p>この国は広域図の背景として描くだけで、モックでは操作の対象にしない。</p>`;
    return;
  }
  const dm = DAIMYO[info.owner];
  const adj = p.adj.map((k) => R.provinces.find((q) => q.id === k)).filter(Boolean);
  let actions = '';
  if (p.id === 'owari') {
    actions = `<button class="btn primary" data-go="owari"><strong>尾張へ降りる</strong><small>城下・評定・合戦の国マップ</small></button>
      <h3>尾張の街道口</h3>${ENTRIES.map((e) => `<button class="btn war" data-war="${e.id}"><strong>${e.name}から攻め込まれる</strong><small>${PROV[e.from] ? R.provinces.find((q) => q.id === e.from).name + '・' + DAIMYO[PROV[e.from].owner].name : ''}</small></button>`).join('')}`;
  } else {
    const es = ENTRIES.filter((e) => e.from === p.id);
    if (es.length) actions = `<h3>尾張へ攻め込む</h3>${es.map((e) => `<button class="btn war" data-war="${e.id}"><strong>${e.name}から尾張へ</strong><small>入口が違えば、国マップで兵が入る場所と最初に当たる城が変わる</small></button>`).join('')}`;
  }
  el.innerHTML = `<h2>${p.name}<small>${p.id === 'owari' ? '詳細マップあり' : '国マップは尾張のみ'}</small></h2>
    <div class="lord"><span class="chip" style="background:${dm.color}"></span>${face(dm.name)}${dm.house}・${dm.name}</div>
    <dl><dt>石高</dt><dd>${info.koku}</dd><dt>兵</dt><dd>${info.troops}</dd><dt>城</dt><dd>${info.castles.join('・')}</dd>
      <dt>隣国</dt><dd>${adj.map((q) => q.name).join('・')}</dd></dl>
    <p>${info.note}</p>${actions}<p style="margin-top:12px">数値は画面確認用の仮置き。国境は現在の府県境を旧国に分けた概形。</p>`;
  el.querySelectorAll('[data-go]').forEach((b) => b.onclick = () => onEnter?.());
  el.querySelectorAll('[data-war]').forEach((b) => b.onclick = () => onWar?.(b.dataset.war));
  drawArrows();
}
function svgEl(tag, attrs, parent) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent?.appendChild(e);
  return e;
}
let arrowLayer;
function drawArrows() {
  arrowLayer.innerHTML = '';
  const es = selected === 'owari' ? [] : ENTRIES.filter((e) => e.from === selected);
  for (const e of es) {
    const [ax, ay] = px(...e.src), [bx, by] = px(e.lon, e.lat);
    const mx = (ax + bx) / 2 + (by - ay) * 0.25, my = (ay + by) / 2 - (bx - ax) * 0.25;
    svgEl('path', { d: `M${ax},${ay} Q${mx},${my} ${bx},${by}`, class: 'arrow' }, arrowLayer);
  }
}
function buildSvg() {
  const svg = $('map-svg');
  svg.setAttribute('width', W_); svg.setAttribute('height', H_); svg.setAttribute('viewBox', `0 0 ${W_} ${H_}`);
  svg.innerHTML = `<defs><marker id="arrowhead" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="#b23a24"/></marker>
    <symbol id="castle-ico" viewBox="-12 -16 24 20"><path d="M-10 4h20v-7h-4v-4h3l-4-5h-10l-4 5h3v4h-4z" fill="#f7f1e2" stroke="#2a241c" stroke-width="1.6" stroke-linejoin="round"/><path d="M-6-12l6-4 6 4" fill="#3a332b"/></symbol></defs>`;
  const roads = svgEl('g', {}, svg);
  for (const [name, pts, kind] of ROADS) {
    const d = pts.map((p, i) => (i ? 'L' : 'M') + px(...p).map((v) => v.toFixed(1)).join(',')).join('');
    if (kind !== 'sea') svgEl('path', { d, class: 'road-case' }, roads);
    svgEl('path', { d, class: 'road', style: kind === 'sea' ? 'stroke:#2f5f86;stroke-dasharray:3 6' : '' }, roads);
  }
  arrowLayer = svgEl('g', {}, svg);
  const names = svgEl('g', {}, svg);
  for (const p of R.provinces) {
    const info = PROV[p.id];
    const t = svgEl('text', { x: p.lx, y: p.ly, class: 'pname' + (info ? '' : ' out'), 'text-anchor': 'middle' }, names);
    t.textContent = p.name;
    if (info) { const d = svgEl('text', { x: p.lx, y: p.ly + 22, class: 'daimyo', 'text-anchor': 'middle' }, names); d.textContent = DAIMYO[info.owner].name; }
  }
  const cs = svgEl('g', {}, svg);
  for (const [name, lon, lat, prov, main] of CASTLES) {
    const [x, y] = px(lon, lat);
    const g = svgEl('g', { class: 'castle', transform: `translate(${x},${y})` }, cs);
    const s = main ? 1.25 : 0.9;
    svgEl('use', { href: '#castle-ico', x: -12 * s, y: -16 * s, width: 24 * s, height: 20 * s }, g);
    const t = svgEl('text', { x: 0, y: 18, class: 'castle-name', 'text-anchor': 'middle', style: main ? '' : 'font-size:13px' }, g);
    t.textContent = name;
    g.addEventListener('click', (e) => { e.stopPropagation(); select(prov); });
  }
  const en = svgEl('g', {}, svg);
  for (const e of ENTRIES) {
    const [x, y] = px(e.lon, e.lat);
    const g = svgEl('g', { class: 'entry', transform: `translate(${x},${y})`, style: 'cursor:pointer' }, en);
    svgEl('circle', { r: 6 }, g);
    const t = svgEl('text', { x: 9, y: -7 }, g);
    t.textContent = e.name;
    g.addEventListener('click', (ev) => { ev.stopPropagation(); onWar?.(e.id); });
  }
}
function legend() {
  $('map-legend').innerHTML = '<h4>大名（永禄三年）</h4>' + Object.values(DAIMYO).map((d) => `<div><span class="chip" style="background:${d.color}"></span>${face(d.name)}${d.house}・${d.name}</div>`).join('') +
    '<div><span class="chip" style="background:#78746888"></span>収録外の国</div><div style="margin-top:6px;color:#5b5143">赤丸：尾張の街道口（国マップの入口）</div>';
}

// 拡大縮小とドラッグ
let scale = 1, ox = 0, oy = 0;
function applyView() { $('map-stage').style.transform = `translate(${ox}px,${oy}px) scale(${scale})`; }
function fit() {
  const wrap = $('map-wrap'), w = wrap.clientWidth, h = wrap.clientHeight;
  // 尾張を少し左寄りの中心に、東海全体が入る倍率
  scale = Math.max(w / W_, h / H_) * 1.02;
  const [cx, cy] = px(137.15, 35.15);
  ox = w * (w > 900 ? 0.4 : 0.5) - cx * scale; oy = h * 0.5 - cy * scale;
  clampView(); applyView();
}
function clampView() {
  const wrap = $('map-wrap'), w = wrap.clientWidth, h = wrap.clientHeight;
  ox = Math.min(0, Math.max(w - W_ * scale, ox)); oy = Math.min(0, Math.max(h - H_ * scale, oy));
  if (W_ * scale < w) ox = (w - W_ * scale) / 2;
  if (H_ * scale < h) oy = (h - H_ * scale) / 2;
}
function pick(ev) {
  const r = $('map-stage').getBoundingClientRect();
  const x = Math.floor((ev.clientX - r.left) / scale), y = Math.floor((ev.clientY - r.top) / scale);
  if (x < 0 || y < 0 || x >= W_ || y >= H_) return null;
  const l = labels[y * W_ + x];
  return l && ID[l] ? ID[l].id : null;
}
function select(id) { if (!id) return; selected = id; drawTint(); card(); }

export function initRegion(enter, war) {
  onEnter = enter; onWar = war;
  W_ = M.w; H_ = M.h;
  const relief = $('map-relief'), tint = $('map-tint');
  for (const c of [relief, tint]) { c.width = W_; c.height = H_; }
  const img = new Image();
  img.onload = () => relief.getContext('2d').drawImage(img, 0, 0);
  img.src = R.relief;
  const lab = new Image();
  lab.onload = () => {
    const cv = document.createElement('canvas'); cv.width = W_; cv.height = H_;
    const cx = cv.getContext('2d'); cx.drawImage(lab, 0, 0);
    const d = cx.getImageData(0, 0, W_, H_).data;
    labels = new Uint8Array(W_ * H_);
    for (let i = 0; i < labels.length; i++) labels[i] = d[i * 4];
    borders = new Uint8Array(W_ * H_);
    for (let y = 1; y < H_ - 1; y++) for (let x = 1; x < W_ - 1; x++) {
      const i = y * W_ + x, l = labels[i];
      if (!l) continue;
      if (labels[i + 1] !== l && labels[i + 1] || labels[i - 1] !== l && labels[i - 1] || labels[i + W_] !== l && labels[i + W_] || labels[i - W_] !== l && labels[i - W_]) borders[i] = 1;
    }
    tintCtx = tint.getContext('2d');
    tintData = tintCtx.createImageData(W_, H_);
    drawTint();
  };
  lab.src = R.labels;
  buildSvg(); legend(); card();
  fit();
  addEventListener('resize', fit);
  const wrap = $('map-wrap');
  let drag = null, moved = 0;
  wrap.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY, ox, oy]; moved = 0; wrap.classList.add('drag'); wrap.setPointerCapture(e.pointerId); });
  wrap.addEventListener('pointermove', (e) => {
    if (drag) { ox = drag[2] + e.clientX - drag[0]; oy = drag[3] + e.clientY - drag[1]; moved += Math.abs(e.movementX) + Math.abs(e.movementY); clampView(); applyView(); return; }
    if (!labels) return;
    const h = pick(e);
    if (h !== hover) { hover = h; drawTint(); }
  });
  wrap.addEventListener('pointerup', (e) => { wrap.classList.remove('drag'); if (drag && moved < 6 && labels) select(pick(e)); drag = null; });
  wrap.addEventListener('wheel', (e) => {
    e.preventDefault();
    const r = wrap.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    const k = Math.exp(-e.deltaY * 0.0015), ns = Math.min(3, Math.max(Math.max(wrap.clientWidth / W_, wrap.clientHeight / H_), scale * k));
    ox = mx - (mx - ox) * ns / scale; oy = my - (my - oy) * ns / scale; scale = ns;
    clampView(); applyView();
  }, { passive: false });
}
