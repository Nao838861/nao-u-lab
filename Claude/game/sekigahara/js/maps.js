import { UNITS } from './units.js';
// 解説カードに添える地図（SVG）。座標は経緯度で書き、正距円筒で投影する。

function proj(b, w, h) {
  const k = Math.cos(((b.s + b.n) / 2) * Math.PI / 180);
  const sx = w / ((b.e - b.w) * k), sy = h / (b.n - b.s), s = Math.min(sx, sy);
  const ox = (w - (b.e - b.w) * k * s) / 2, oy = (h - (b.n - b.s) * s) / 2;
  return ([lon, lat]) => [ox + (lon - b.w) * k * s, oy + (b.n - lat) * s];
}
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const path = (P, pts) => pts.map((p, i) => (i ? 'L' : 'M') + P(p).map((v) => v.toFixed(1)).join(' ')).join('');

function frame(w, h, body, note, description) {
  return `<svg class="cardmap" ${description ? `role="img" aria-label="${esc(description)}"` : ''} viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">
  <defs><marker id="ar" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs>
  ${body}
  <g transform="translate(${description ? 17 : w - 34},26)"><path d="M0 -14L5 2L0 -2L-5 2z" fill="#3a3024"/><text y="14" text-anchor="middle" font-size="10" fill="#3a3024">北</text></g>
  ${note ? `<text x="8" y="${h - 7}" font-size="10" fill="#423a2d" paint-order="stroke" stroke="#f6f1e6" stroke-width="3" stroke-linejoin="round">${esc(note)}</text>` : ''}
</svg>`;
}
function dot(P, ll, label, o = {}) {
  const [x, y] = P(ll);
  const r = o.r || 4, dx = o.dx ?? 7, dy = o.dy ?? 4, anchor = o.anchor || 'start';
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${o.fill || '#2a2218'}" stroke="#fff" stroke-width="1.2"/>
  <text x="${x + dx}" y="${y + dy}" font-size="${o.size || 12}" text-anchor="${anchor}" fill="${o.color || '#1d1a16'}" font-weight="${o.bold ? 700 : 400}" paint-order="stroke" stroke="rgba(246,241,230,.85)" stroke-width="3">${esc(label)}</text>`;
}
function mtn(P, ll, label, o = {}) {
  const [x, y] = P(ll);
  return `<path d="M${x - 7} ${y + 5}L${x} ${y - 7}L${x + 7} ${y + 5}z" fill="#6b5a3a" stroke="#fff" stroke-width="1"/>
  <text x="${x + (o.dx ?? 9)}" y="${y + (o.dy ?? 4)}" font-size="${o.size || 11}" text-anchor="${o.anchor || 'start'}" fill="#2a2218" paint-order="stroke" stroke="rgba(246,241,230,.9)" stroke-width="3">${esc(label)}</text>`;
}
function route(P, pts, color, o = {}) {
  return `<path d="${path(P, pts)}" fill="none" stroke="${color}" stroke-width="${o.w || 3}" ${o.dash ? `stroke-dasharray="${o.dash}"` : ''} stroke-linecap="round" stroke-linejoin="round" ${o.arrow ? 'marker-end="url(#ar)"' : ''} opacity="${o.op || 1}"/>`;
}
function label(P, ll, text, o = {}) {
  const [x, y] = P(ll);
  return `<text x="${x}" y="${y}" font-size="${o.size || 11}" text-anchor="${o.anchor || 'middle'}" fill="${o.color || '#3a3024'}" font-style="${o.italic ? 'italic' : 'normal'}" font-weight="${o.bold ? 700 : 400}" paint-order="stroke" stroke="rgba(246,241,230,.85)" stroke-width="3">${esc(text)}</text>`;
}

const SEKI = [136.466, 35.364];
const mapBounds = {
  intro: { w: 136.42, e: 136.66, s: 35.315, n: 35.41 },
};
const mapTitles = {
  intro: '大垣から関ヶ原へ',
  fuwa: '関ヶ原で交わる三つの街道',
  hidetada: '海沿いを進む家康、信濃を回る秀忠',
  otsu: '大津城から関ヶ原へ続く湖東の街道',
};
// 地形画像の四隅に地図枠を合わせ、経路や城の位置も同じ投影で重ねる。
function reliefView(key) {
  const b = window.CARD_RELIEF[key], w = 460;
  const h = w * (b.n - b.s) / ((b.e - b.w) * Math.cos((b.n + b.s) * Math.PI / 360));
  return { w, h, P: proj(b, w, h) };
}
function casedRoute(P, pts, color, opts = {}) {
  return route(P, pts, '#fff8df', { w: (opts.w || 3) + 2, op: .85 })
    + route(P, pts, color, opts);
}
function relief(P, area) {
  const { w, e, s, n, url } = window.CARD_RELIEF[area];
  const [left, top] = P([w, n]), [right, bottom] = P([e, s]);
  return `<image href="${url}" x="${left}" y="${top}" width="${right-left}" height="${bottom-top}" preserveAspectRatio="none"/>`;
}
export function cardMaps(key) {
  if (CINE[key]) return CINE[key]();
  const region = '';
  const notes = {
    hidetada: '実線は東海道と上田までの進路、破線は上田合戦後に秀忠が木曽路へ向かった道筋。経路は概略。',
    otsu: '茶線は京と美濃を結ぶ街道の概略。青い二重丸は立花宗茂ら西軍が包囲した城。',
  };
  const note = notes[key] ? `<small class="route-note">${notes[key]}</small>` : '';
  const lakes = notes[key] ? '。湖岸は<a href="https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-W09-v2_2.html" target="_blank" rel="noopener">国土数値情報（2005年）</a>を加工' : '';
  const source = `<small class="relief-credit">緑は山地、淡い黄は平地。地形は<a href="https://maps.gsi.go.jp/development/ichiran.html" target="_blank" rel="noopener">国土地理院の標高タイル</a>を加工${lakes}</small>`;
  return `${region}<figure class="detail"><figcaption>${mapTitles[key]}</figcaption>${MAPS[key]()}${note}${source}</figure>`;
}

export const MAPS = {
  // 関ヶ原という土地（実際の地形の上に）
  fuwa() {
    const M = window.DEM_META, G = window.GEO, w = 420, h = 268;
    const b = { w: M.west, e: M.east, s: M.south, n: M.north };
    const P = proj(b, w, h);
    let body = relief(P, 'local');
    const col = { '中山道': '#b0331f', '北国脇往還': '#2f55b4', '伊勢街道': '#2f6a3a' };
    for (const r of G.roads) body += route(P, r.pts, col[r.name] || '#333', { w: 4, op: 0.9 });
    body += label(P, [136.4315, 35.3545], '← 京・大坂へ', { color: '#b0331f', bold: true, anchor: 'start' });
    body += label(P, [136.5435, 35.3765], '大垣・江戸へ →', { color: '#b0331f', bold: true, anchor: 'end' });
    body += label(P, [136.431, 35.3850], '← 北国方面', { color: '#2f55b4', bold: true, anchor: 'start' });
    body += label(P, [136.490, 35.3330], '伊勢へ ↓', { color: '#2f6a3a', bold: true, anchor: 'start' });
    body += label(P, [136.508, 35.3685], '中山道', { color: '#b0331f', size: 10 });
    body += label(P, [136.451, 35.3778], '北国脇往還', { color: '#2f55b4', size: 10, anchor: 'end' });
    body += label(P, [136.484, 35.3445], '伊勢街道', { color: '#2f6a3a', size: 10, anchor: 'start' });
    body += dot(P, [136.4565, 35.3612], '不破関跡', { fill: '#7a3a8a', dy: 14, dx: -2, anchor: 'end', bold: true });
    body += dot(P, SEKI, '関ヶ原', { fill: '#962f25', bold: true, size: 13, r: 5 });
    body += mtn(P, [136.4587, 35.3718], '笹尾山（三成）', { anchor: 'end', dx: -9, dy: -6 });
    body += mtn(P, [136.4541, 35.3464], '松尾山（小早川）', { dy: 14 });
    body += mtn(P, [136.5066, 35.3498], '南宮山（毛利）');
    body += mtn(P, [136.4884, 35.3654], '桃配山（家康）', { dy: 14 });
    return frame(w, h, body, '色線は三つの街道の概略');
  },
  // 宇都宮から小諸へ向かった秀忠と、江戸から東海道を進んだ家康。
  hidetada() {
    const { P, w, h } = reliefView('hidetada');
    const edo = [139.75,35.68], utsunomiya = [139.88,36.56], ueda = [138.25,36.40];
    const komoro = [138.42,36.33], akasaka = [136.57,35.39];
    const coastRoad = [edo,[139.73,35.54],[139.62,35.47],[139.53,35.40],[139.48,35.34],
      [139.30,35.33],[139.16,35.25],[139.02,35.20],[138.92,35.12],[138.86,35.13],
      [138.68,35.16],[138.63,35.12],[138.49,35.04],[138.38,34.98],[138.27,34.87],
      [138.18,34.87],[138.13,34.83],[138.02,34.78],[137.85,34.71],[137.73,34.71],
      [137.57,34.69],[137.49,34.70],[137.39,34.77],[137.32,34.84],[137.17,34.96],
      [137.08,35.00],[136.91,35.12],[136.84,35.21],[136.78,35.30],[136.76,35.41],
      [136.68,35.40],akasaka,[136.53,35.37],SEKI];
    const inland = [utsunomiya,[139.74,36.48],[139.53,36.31],[139.46,36.32],
      [139.33,36.29],[139.16,36.31],[139.01,36.32],[138.90,36.33],[138.80,36.32],
      [138.70,36.34],[138.64,36.36],[138.58,36.34],komoro,[138.33,36.36],ueda];
    const kiso = [komoro,[138.48,36.27],[138.46,36.18],[138.36,36.17],[138.27,36.15],
      [138.20,36.15],[138.14,36.10],[138.09,36.07],[138.02,36.12],[137.95,36.11],
      [137.90,36.08],[137.82,36.00],[137.78,35.97],[137.76,35.94],[137.70,35.88],
      [137.69,35.84],[137.63,35.79],[137.58,35.69],[137.61,35.60],[137.59,35.57],
      [137.57,35.53],[137.53,35.53],[137.50,35.49]];
    const gold = '#885118', red = '#9a3529';
    let body = relief(P, 'hidetada');
    body += casedRoute(P, coastRoad, gold, { w: 2.8 });
    body += casedRoute(P, inland, red, { w: 2.8 });
    body += casedRoute(P, kiso, red, { w: 2.4, dash: '4 4' });
    body += label(P, [138.1,35.52], '赤石山脈', { color: '#40583f', size: 11 });
    body += label(P, [136.05,35.44], '琵琶湖', { color: '#315b69', size: 10 });
    body += label(P, [138.76,34.76], '駿河湾', { color: '#315b69', size: 11 });
    body += label(P, [137.65,34.51], '家康 約3万・東海道', { color: gold, bold: true, size: 13 });
    body += label(P, [138.65,36.62], '秀忠 約3万8千', { color: red, bold: true, size: 13 });
    body += label(P, [137.43,35.87], '木曽路', { color: red, size: 11 });
    body += dot(P, edo, '江戸', { bold: true, dy: 15, dx: 1 });
    body += dot(P, utsunomiya, '宇都宮', { anchor: 'end', dx: -8, dy: -5, size: 11 });
    body += dot(P, komoro, '小諸', { dx: 8, dy: 15, size: 10, r: 2.8 });
    body += dot(P, ueda, '上田城', { fill: red, dx: -7, dy: 2, anchor: 'end', bold: true, size: 13 });
    body += dot(P, akasaka, '赤坂', { dx: 8, dy: 14, size: 10, r: 2.8 });
    body += dot(P, SEKI, '関ヶ原', { fill: '#842d24', bold: true, anchor: 'middle', dx: 0, dy: -10, size: 15 });
    return frame(w, h, body, '',
      '家康は江戸から東海道を西へ進み関ヶ原に到着。秀忠は宇都宮から小諸・上田へ向かい、木曽路を西へ進んだが決戦に間に合わなかった。');
  },
  // 大津城の籠城と、湖東の平地を北東へたどる京・美濃間の街道。
  otsu() {
    const { P, w, h } = reliefView('otsu');
    const otsu = [135.864,35.012], kyoto = [135.773,35.01], kusatsu = [135.96,35.017];
    const road = [kyoto,[135.79,35.005],[135.81,34.991],[135.823,34.99],
      [135.848,34.992],[135.858,35.003],otsu,[135.88,35.001],[135.897,34.978],
      [135.906,34.974],[135.925,34.987],kusatsu,[135.995,35.049],[136.023,35.069],
      [136.073,35.12],[136.116,35.146],[136.161,35.175],[136.199,35.21],
      [136.237,35.24],[136.27,35.28],[136.29,35.305],[136.318,35.319],
      [136.35,35.325],[136.369,35.343],[136.40,35.345],[136.436,35.355],SEKI];
    let body = relief(P, 'otsu');
    body += casedRoute(P, road, '#795837', { w: 2.3 });
    body += label(P, [136.10,35.37], '琵琶湖', { color: '#305564', bold: true, size: 15 });
    body += label(P, [135.88,35.25], '比良山地', { color: '#41593e', size: 11 });
    body += label(P, [136.43,35.10], '鈴鹿山脈', { color: '#41593e', size: 12 });
    body += label(P, [136.14,35.09], '中山道', { color: '#654426', size: 10 });
    body += dot(P, kyoto, '京', { dx: -6, anchor: 'end', dy: 5, size: 11, r: 3 });
    body += dot(P, kusatsu, '草津', { dx: 6, dy: 12, size: 10, r: 2.8 });
    body += dot(P, [136.271,35.279], '佐和山城', { dx: 8, dy: 9, size: 11, r: 3 });
    body += dot(P, SEKI, '関ヶ原', { fill: '#842d24', bold: true, dx: 8, size: 15, r: 4.5 });
    // 包囲の場所を示す。街道を西軍の実際の進軍線と混同させない。
    const [cx, cy] = P(otsu);
    body += `<circle cx="${cx}" cy="${cy}" r="7.5" fill="none" stroke="#fff8df" stroke-width="4"/>
      <circle cx="${cx}" cy="${cy}" r="7.5" fill="none" stroke="#364f83" stroke-width="2.4"/>`;
    body += dot(P, otsu, '大津城', { fill: '#364f83', color: '#253f76', bold: true, dx: -7, dy: 22, anchor: 'end', size: 15, r: 3 });
    body += label(P, [135.84,34.91], '9月15日 開城', { color: '#253f76', size: 11 });
    return frame(w, h, body, '',
      '大津城は琵琶湖の南端にあり、関ヶ原は湖の北東。京極高次が大津城に籠城し、立花宗茂ら西軍は関ヶ原に間に合わなかった。');
  },
};

// ───────────────── 導入の動く地図（大河ドラマのオープニングのように） ─────────────────
// 三枚の地形画像（広域・近江と美濃・関ヶ原周辺）を同じ投影で重ね、viewBox を動かして寄っていく。
// 町や軍勢の札は「画面上の大きさ」で描き、寄っても大きくならないよう毎フレーム縮める。
// 時間は data 属性で書く：data-t="出る 消える"、data-draw="描き始め 描き終わり"、data-move="道の id 出発 到着"、data-count="始め 終わり 0 最終値"
const CINE_ASPECT = 16 / 9;
function cineBase() {
  const b = window.CARD_RELIEF.hidetada, W = 2000;
  const H = W * (b.n - b.s) / ((b.e - b.w) * Math.cos((b.n + b.s) * Math.PI / 360));
  return { P: proj(b, W, H), W, H };
}
// 経度の幅 wd を、基準投影の幅に直す
const cineVB = (P, t, lon, lat, wd) => {
  const [x, y] = P([lon, lat]);
  return [t, +x.toFixed(1), +y.toFixed(1), +(P([lon + wd / 2, lat])[0] - P([lon - wd / 2, lat])[0]).toFixed(1)];
};
const cineImg = (P, key) => {
  const { w, e, s, n, url } = window.CARD_RELIEF[key];
  const [l, t] = P([w, n]), [r, b] = P([e, s]);
  return `<image href="${url}" x="${l}" y="${t}" width="${r - l}" height="${b - t}" preserveAspectRatio="none"/>`;
};
const cinePath = (P, pts) => pts.map((q, i) => (i ? 'L' : 'M') + P(q).map((v) => v.toFixed(1)).join(' ')).join('');
// 画面上の大きさで描く札。(0,0) が地点
function cinePin(P, ll, body, t = '0') {
  const [x, y] = P(ll);
  return `<g class="pin" data-at="${x.toFixed(1)} ${y.toFixed(1)}" data-t="${t}">${body}</g>`;
}
const cineTxt = (x, y, text, o = {}) => `<text x="${x}" y="${y}" font-size="${o.size || 14}" text-anchor="${o.anchor || 'middle'}" fill="${o.color || '#1d1a16'}" font-weight="700" paint-order="stroke" stroke="rgba(250,245,232,.92)" stroke-width="4" stroke-linejoin="round">${esc(text)}</text>`;
const cineDot = (color, r = 5) => `<circle r="${r}" fill="${color}" stroke="#fff" stroke-width="1.6"/>`;
// 軍勢の行進：太い帯（軍の色）を描き進め、先頭に札をつける
function cineArmy(P, id, pts, color, t0, t1, tag, w = 7, tagWidth = 60) {
  const d = cinePath(P, pts);
  return `<path id="${id}" d="${d}" fill="none" stroke="rgba(255,250,235,.9)" data-sw="${w + 4}" stroke-linecap="round" stroke-linejoin="round" data-draw="${t0} ${t1}"/>
    <path d="${d}" fill="none" stroke="${color}" data-sw="${w}" stroke-linecap="round" stroke-linejoin="round" data-draw="${t0} ${t1}"/>
    <g class="pin army" data-move="${id} ${t0} ${t1}" data-t="${t0} ${t1 + 1.4}"><circle r="9" fill="${color}" stroke="#fff" stroke-width="2.5"/>
      <g transform="translate(0,-17)"><rect x="${-tagWidth / 2}" y="-17" width="${tagWidth}" height="24" rx="4" fill="${color}" stroke="#fff" stroke-width="1.5"/>
      <text y="1" font-size="15" font-weight="700" fill="#fff" text-anchor="middle">${esc(tag)}</text></g></g>`;
}
// Shared stop marker: coloured bar at the historical location with a compact status label.
function cineHalt(P, ll, troops, place, color, t, dx, dy) {
  return cinePin(P, ll, `<rect x="-10" y="-4" width="20" height="8" rx="2" fill="${color}" stroke="#fff" stroke-width="2"/>
    <path d="M0 ${dy < 0 ? -4 : 4} L${dx / 2} ${dy < 0 ? dy + 26 : dy - 13}" fill="none" stroke="${color}" stroke-width="2"/>`
    + cineTxt(dx, dy, troops, { size: troops.length > 15 ? 15 : 17, color })
    + cineTxt(dx, dy + 18, place, { size: 13, color }), t);
}
function cineFigure(key, vbs, svgBody, overlays, label, end) {
  const [, x, y, w] = vbs[0], h = w / CINE_ASPECT;
  return `<figure class="cine-fig" data-cine="${key}" data-end="${end}"><svg class="cine" role="img" aria-label="${esc(label)}" viewBox="${x - w / 2} ${y - h / 2} ${w} ${h}" preserveAspectRatio="xMidYMid slice" data-vb='${JSON.stringify(vbs)}' xmlns="http://www.w3.org/2000/svg">
    ${svgBody}</svg>${overlays}</figure>`;
}
const sideTotal = (side) => UNITS.filter((u) => u.side === side && !u.hidden).reduce((a, u) => a + u.n, 0);
const faceSrc = (id) => { const u = UNITS.find((d) => d.id === id); return 'img/faces/' + (u.portrait ?? id + '.jpg'); };

const OSAKA = [135.526, 34.687], FUSHIMI = [135.77, 34.93], KUSATSU = [135.96, 35.017], SAWAYAMA = [136.271, 35.279];
const OGAKI = [136.612, 35.364], AKASAKA = [136.574, 35.391], KIYOSU = [136.84, 35.21], GIFU = [136.78, 35.433], EDO = [139.75, 35.68];
const CINE = {
  // 1ページ目：大坂と江戸から、美濃の一点へ
  opening() {
    const { P } = cineBase();
    const vbs = [cineVB(P, 0, 137.9, 35.55, 4.74), cineVB(P, 7.2, 137.9, 35.55, 4.74), cineVB(P, 9.6, 136.45, 35.27, 1.25),
      cineVB(P, 11.6, 136.45, 35.27, 1.25), cineVB(P, 13.6, 136.53, 35.37, 0.26), cineVB(P, 30, 136.53, 35.37, 0.23)];
    const east = [EDO, [139.62, 35.47], [139.30, 35.33], [139.02, 35.20], [138.86, 35.13], [138.63, 35.12], [138.38, 34.98],
      [138.18, 34.87], [137.85, 34.71], [137.57, 34.69], [137.32, 34.84], [137.08, 35.00], [136.91, 35.12], KIYOSU, GIFU, AKASAKA];
    const west = [OSAKA, FUSHIMI, KUSATSU, [136.073, 35.12], [136.199, 35.21], SAWAYAMA, [136.369, 35.343], [136.466, 35.364], [136.53, 35.37], OGAKI];
    const W = sideTotal('W'), E = sideTotal('E');
    let g = cineImg(P, 'hidetada') + cineImg(P, 'otsu') + cineImg(P, 'region') + cineImg(P, 'local');
    g += cineArmy(P, 'opE', east, '#c4511c', 1.4, 6.6, '東軍');
    g += cineArmy(P, 'opW', west, '#2f55b4', 1.4, 6.2, '西軍');
    g += cineHalt(P, [138.25, 36.4], '秀忠軍 38,000', '上田城で足止め', '#7a2219', '4.3 8.1', 0, 25);
    g += cineHalt(P, [135.864, 35.012], '西軍の精鋭 10,000人超', '大津城で足止め', '#253f76', '4.3 8.1', 88, -24);
    g += cinePin(P, EDO, cineDot('#c4511c', 6) + cineTxt(10, 5, '江戸', { anchor: 'start', size: 17 }), '0.4');
    g += cinePin(P, OSAKA, cineDot('#2f55b4', 6) + cineTxt(10, 20, '大坂', { anchor: 'start', size: 17 }), '0.4');
    g += cinePin(P, FUSHIMI, '<circle r="12" class="burst"/>' + cineTxt(14, -6, '伏見城 落城', { anchor: 'start', size: 13, color: '#24478a' }), '2.2 9');
    g += cinePin(P, GIFU, '<circle r="12" class="burst"/>' + cineTxt(12, -8, '岐阜城 落城', { anchor: 'start', size: 13, color: '#994019' }), '4.6 9');
    g += cinePin(P, OGAKI, cineDot('#2f55b4', 5) + cineTxt(10, 16, '大垣城', { anchor: 'start', size: 15, color: '#24478a' }), '8.4');
    g += cinePin(P, AKASAKA, cineDot('#c4511c', 5) + cineTxt(0, -12, '赤坂', { size: 15, color: '#994019' }), '8.4');
    g += cinePin(P, SEKI, '<circle r="16" class="target"/><circle r="6" fill="#a3261c" stroke="#fff" stroke-width="2"/>' + cineTxt(0, -24, '関ヶ原', { size: 26, color: '#7d1d15' }), '12.6');
    const ov = `<div class="cine-date" data-t="0.2 2.1">慶長5年（1600）夏</div>
      <div class="cine-date" data-t="2.1 4.5">8月1日　西軍、伏見城を落とす</div>
      <div class="cine-date" data-t="4.5 6.6">8月23日　東軍、岐阜城を落とす</div>
      <div class="cine-date" data-t="6.6 12">9月14日　家康、赤坂に着陣</div>
      <div class="cine-head" data-t="0.3 4.0"><small>豊臣秀吉の死から2年</small>天下は、二つに割れた</div>
      <div class="cine-cap" data-t="4.5 7.5">上田でも大津でも足止め。どちらも関ヶ原に間に合わず</div>
      <div class="cine-vs" data-t="8.6 12.4">
        <div class="vsW"><img src="${faceSrc('ishida')}" alt=""><b>西軍</b><span>石田三成</span><em data-count="8.8 10.6 0 ${W}">0</em></div>
        <div class="vsmark">対</div>
        <div class="vsE"><img src="${faceSrc('ieyasu')}" alt=""><b>東軍</b><span>徳川家康</span><em data-count="8.8 10.6 0 ${E}">0</em></div>
      </div>
      <div class="cine-head big" data-t="13.4"><small>慶長5年9月15日</small>決戦の地、関ヶ原</div>`;
    return cineFigure('opening', vbs, g, ov, '大坂から西軍、江戸から東軍が美濃へ進む。秀忠軍38,000は上田城で、西軍の精鋭10,000人超は大津城で足止めされ、どちらも関ヶ原に間に合わない。', 15);
  },
  // 2ページ目：雨の夜、両軍が関ヶ原へ入り、夜が明ける
  night() {
    const { P } = cineBase();
    const vbs = [cineVB(P, 0, 136.535, 35.355, 0.27), cineVB(P, 9, 136.515, 35.36, 0.25), cineVB(P, 14, 136.48, 35.362, 0.15), cineVB(P, 30, 136.478, 35.362, 0.14)];
    const west = [OGAKI, [136.566, 35.334], [136.544, 35.325], [136.536, 35.327], [136.527, 35.333], [136.503, 35.335], [136.486, 35.342], [136.476, 35.352], [136.462, 35.36]];
    const east = [AKASAKA, [136.53, 35.374], [136.505, 35.372], [136.49, 35.368]];
    let g = cineImg(P, 'local');
    g += cineArmy(P, 'ngW', west, '#2f55b4', 1.0, 6.4, '西軍', 6);
    g += cineArmy(P, 'ngE', east, '#c4511c', 4.4, 7.6, '東軍', 6);
    g += cinePin(P, OGAKI, cineDot('#2f55b4', 6) + cineTxt(10, 5, '大垣城', { anchor: 'start', size: 15, color: '#24478a' }), '0 9');
    g += cinePin(P, AKASAKA, cineDot('#c4511c', 6) + cineTxt(0, -12, '赤坂', { size: 15, color: '#994019' }), '0 9');
    g += cinePin(P, [136.5066, 35.3498], '<path d="M-8 6L0 -8L8 6z" fill="#6b5a3a" stroke="#fff"/>' + cineTxt(11, 5, '南宮山', { anchor: 'start', size: 13 }), '0');
    // 布陣：隊ごとに兵数に応じた大きさの印が順に現れる
    const units = UNITS.filter((u) => !u.hidden).sort((a, b) => (a.side === b.side ? 0 : a.side === 'W' ? -1 : 1));
    units.forEach((u, i) => {
      const r = Math.max(3.5, Math.sqrt(u.n) / 9);
      const col = u.side === 'W' ? '#2f55b4' : '#c4511c';
      g += cinePin(P, [u.lon, u.lat], `<circle r="${r.toFixed(1)}" fill="${col}" fill-opacity=".85" stroke="#fff" stroke-width="1.4" class="pop"/>`, (7.6 + i * 0.08).toFixed(2));
    });
    for (const [id, dx, dy, anchor] of [['ishida', -12, -6, 'end'], ['ukita', -14, 5, 'end'], ['kobayakawa', 0, 26, 'middle'], ['mori', 0, 28, 'middle'], ['ieyasu', 0, -18, 'middle'], ['fukushima', 14, 14, 'start']]) {
      const u = UNITS.find((d) => d.id === id);
      g += cinePin(P, [u.lon, u.lat], cineTxt(dx, dy, `${u.name} ${u.n.toLocaleString()}`, { anchor, size: 12, color: u.side === 'W' ? '#203f7c' : '#8a3a17' }), '10.6');
    }
    const W = sideTotal('W'), E = sideTotal('E');
    const ov = `<div class="cine-night" data-t="0 11.4"></div><div class="cine-rain" data-t="0 11"></div><div class="cine-fog" data-t="12"></div>
      <div class="cine-date" data-t="0.2 7.4">9月14日　夜　雨</div>
      <div class="cine-date" data-t="7.4 11.6">9月15日　未明</div>
      <div class="cine-date" data-t="11.6">9月15日　夜明け</div>
      <div class="cine-cap" data-t="1 4.4">西軍は雨の中、大垣城を出た。南宮山の南を回り、関ヶ原へ</div>
      <div class="cine-cap" data-t="4.6 7.6">東軍も赤坂を発ち、西へ向かう</div>
      <div class="cine-tally" data-t="7.8"><span class="W">西軍 <em data-count="7.8 10.6 0 ${W}">0</em></span><span class="E">東軍 <em data-count="7.8 10.6 0 ${E}">0</em></span></div>
      <div class="cine-head big" data-t="12.6"><small>両軍あわせて十数万</small>夜が明ける。だが、一面の霧——</div>`;
    return cineFigure('night', vbs, g, ov, '雨の夜、西軍は大垣城から南宮山の南を回って関ヶ原へ、東軍は赤坂から西へ進む。夜明けには両軍が布陣を終えている。', 14.4);
  },
  // なぜ関ヶ原なのか：山に挟まれた盆地へ寄り、三つの街道と陣所が浮かび上がる
  fuwa() {
    const { P } = cineBase();
    const vbs = [cineVB(P, 0, 136.5, 35.36, 0.95), cineVB(P, 3.2, 136.5, 35.36, 0.95), cineVB(P, 5.4, 136.484, 35.36, 0.2), cineVB(P, 30, 136.484, 35.36, 0.18)];
    const col = { '中山道': '#b0331f', '北国脇往還': '#2f55b4', '伊勢街道': '#2f6a3a' };
    let g = cineImg(P, 'hidetada') + cineImg(P, 'region') + cineImg(P, 'local');
    window.GEO.roads.forEach((r, i) => {
      g += `<path d="${cinePath(P, r.pts)}" fill="none" stroke="rgba(255,250,235,.9)" data-sw="8" stroke-linecap="round" data-draw="${5.4 + i * 0.5} ${7.6 + i * 0.5}"/>
        <path d="${cinePath(P, r.pts)}" fill="none" stroke="${col[r.name] || '#333'}" data-sw="5" stroke-linecap="round" data-draw="${5.4 + i * 0.5} ${7.6 + i * 0.5}"/>`;
    });
    g += cinePin(P, [136.44, 35.5], cineTxt(0, 0, '伊吹山地', { size: 20, color: '#2f4a36' }), '0.4 4.2');
    g += cinePin(P, [136.4, 35.2], cineTxt(0, 0, '鈴鹿山脈', { size: 20, color: '#2f4a36' }), '0.4 4.2');
    g += cinePin(P, [136.75, 35.33], cineTxt(0, 0, '濃尾平野', { size: 20, color: '#6b5532' }), '0.4 4.2');
    g += cinePin(P, [136.28, 35.33], cineTxt(0, 0, '近江', { size: 20, color: '#6b5532' }), '0.4 4.2');
    g += cinePin(P, [136.4315, 35.3545], cineTxt(0, 0, '← 京・大坂へ', { anchor: 'start', color: '#b0331f' }), '7');
    g += cinePin(P, [136.5435, 35.3765], cineTxt(0, 0, '大垣・江戸へ →', { anchor: 'end', color: '#b0331f' }), '7');
    g += cinePin(P, [136.431, 35.385], cineTxt(0, 0, '← 北国へ', { anchor: 'start', color: '#2f55b4' }), '7.5');
    g += cinePin(P, [136.497, 35.343], cineTxt(0, 0, '伊勢へ ↓', { anchor: 'start', color: '#2f6a3a' }), '8');
    g += cinePin(P, [136.4565, 35.3612], '<circle r="10" class="burst"/>' + cineDot('#7a3a8a', 5) + cineTxt(-9, 16, '不破関跡', { anchor: 'end', size: 13, color: '#5d2a6c' }), '8.6');
    const peak = (txt, dx = 11, dy = 5, anchor = 'start') => '<path d="M-8 6L0 -8L8 6z" fill="#6b5a3a" stroke="#fff" class="pop"/>' + cineTxt(dx, dy, txt, { anchor, size: 13 });
    g += cinePin(P, [136.4587, 35.3718], peak('笹尾山（三成）', -11, -6, 'end'), '9.2');
    g += cinePin(P, [136.4541, 35.3464], peak('松尾山（小早川）', 11, 14), '9.5');
    g += cinePin(P, [136.5066, 35.3498], peak('南宮山（毛利）'), '9.8');
    g += cinePin(P, [136.4884, 35.3654], peak('桃配山（家康）', 11, 14), '10.1');
    const ov = `<div class="cine-cap" data-t="0.5 4.6">北の伊吹山地と南の鈴鹿山脈。その間の、ただ一つの低い通り道</div>
      <div class="cine-cap" data-t="5.6 8.4">京へ、江戸へ、北国へ、伊勢へ。四方へ向かう道が、ここで交わる</div>
      <div class="cine-head" data-t="10.6"><small>古代には不破関が置かれた要の地</small>天下を分けるなら、ここ</div>`;
    return cineFigure('fuwa', vbs, g, ov, '伊吹山地と鈴鹿山脈の間の盆地で、中山道・北国脇往還・伊勢街道が交わる。', 11.8);
  },
  // 来ない3万8千：家康は東海道を、秀忠は中山道を。秀忠は上田城で止まる
  hidetada() {
    const { P } = cineBase();
    const vbs = [cineVB(P, 0, 137.9, 35.7, 4.6), cineVB(P, 30, 137.95, 35.72, 4.3)];
    const edo = [139.75, 35.68], utsunomiya = [139.88, 36.56], ueda = [138.25, 36.4], komoro = [138.42, 36.33];
    const coast = [edo, [139.62, 35.47], [139.30, 35.33], [139.02, 35.20], [138.86, 35.13], [138.63, 35.12], [138.38, 34.98],
      [138.18, 34.87], [137.85, 34.71], [137.57, 34.69], [137.32, 34.84], [137.08, 35.00], [136.91, 35.12], [136.78, 35.30], [136.76, 35.41], AKASAKA];
    const inland = [utsunomiya, [139.53, 36.31], [139.16, 36.31], [138.80, 36.32], [138.58, 36.34], komoro, ueda];
    const kiso = [ueda, komoro, [138.46, 36.18], [138.20, 36.15], [138.02, 36.12], [137.82, 36.0], [137.70, 35.88], [137.61, 35.6], [137.5, 35.49]];
    let g = cineImg(P, 'hidetada');
    g += cineArmy(P, 'hdE', coast, '#a8661c', 0.8, 5.2, '家康', 6);
    g += cineArmy(P, 'hdH', inland, '#9a3529', 0.8, 3.2, '秀忠軍 38,000', 6, 118);
    g += cineArmy(P, 'hdK', kiso, '#9a3529', 6.6, 10, '秀忠軍 38,000', 4, 118);
    g += cinePin(P, edo, cineDot('#a8661c', 5) + cineTxt(10, 16, '江戸', { anchor: 'start', size: 15 }), '0.2');
    g += cinePin(P, utsunomiya, cineDot('#9a3529', 5) + cineTxt(-10, -6, '宇都宮', { anchor: 'end', size: 15 }), '0.2');
    g += cinePin(P, ueda, '<circle r="14" class="burst"/>' + cineDot('#9a3529', 6) + cineTxt(-12, -8, '上田城', { anchor: 'end', size: 17, color: '#7a2219' }), '3.2');
    g += cinePin(P, ueda, cineTxt(-12, 14, '真田昌幸 わずか2千余', { anchor: 'end', size: 13, color: '#3a2a1a' }), '3.6');
    g += cineHalt(P, ueda, '秀忠軍 38,000', '上田城で足止め', '#7a2219', '4.65 6.6', 34, 23);
    g += cinePin(P, SEKI, '<circle r="14" class="target"/>' + cineDot('#a3261c', 6) + cineTxt(0, -18, '関ヶ原', { size: 18, color: '#7d1d15' }), '5');
    const ov = `<div class="cine-date" data-t="0.2 3.2">9月1日　家康、江戸を発つ</div>
      <div class="cine-date" data-t="3.2 6.4">9月6日　秀忠、上田城を攻める</div>
      <div class="cine-date" data-t="6.4">9月15日　秀忠、いまだ木曽路の山中</div>
      <div class="cine-cap" data-t="3.6 6.4">徳川の主力3万8千が、小城ひとつに足止めされる</div>
      <div class="cine-head" data-t="10.2"><small>徳川の主力</small>3万8千、間に合わず</div>`;
    return cineFigure('hidetada', vbs, g, ov, '家康は江戸から東海道を西へ進み関ヶ原に到着。秀忠は上田城で真田昌幸に足止めされ、木曽路を進んだが決戦に間に合わなかった。', 11.4);
  },
  // もう一つの戦場：大津城を囲む西軍の精鋭
  otsu() {
    const { P } = cineBase();
    const OTSU = [135.864, 35.012];
    const vbs = [cineVB(P, 0, 136.15, 35.2, 1.25), cineVB(P, 1.2, 136.15, 35.2, 1.25), cineVB(P, 3.2, 135.87, 35.0, 0.45),
      cineVB(P, 6.2, 135.87, 35.0, 0.45), cineVB(P, 8.4, 136.17, 35.15, 1.26), cineVB(P, 30, 136.17, 35.15, 1.22)];
    const road = [OTSU, [135.88, 35.001], [135.925, 34.987], KUSATSU, [136.023, 35.069], [136.073, 35.12], [136.161, 35.175],
      [136.237, 35.24], [136.29, 35.305], [136.35, 35.325], [136.40, 35.345], [136.436, 35.355], SEKI];
    let g = cineImg(P, 'hidetada') + cineImg(P, 'otsu') + cineImg(P, 'region');
    g += cinePin(P, OTSU, '<circle r="11" fill="none" stroke="#fff8df" stroke-width="5"/><circle r="11" fill="none" stroke="#364f83" stroke-width="2.6"/>' + cineTxt(-30, -14, '大津城', { anchor: 'end', size: 18, color: '#253f76' }), '0.4');
    g += cinePin(P, OTSU, cineTxt(-30, 4, '京極高次 3千で籠城', { anchor: 'end', size: 13, color: '#2a2218' }), '3.4 8');
    // 城を囲む西軍：輪の上に印が次々と現れる
    // 城は湖岸にあるので、囲みは陸側（北西から南東へ回る半円）だけに置く
    for (let i = 0; i < 14; i++) {
      const a = (100 + i * 14) * Math.PI / 180, r = 0.02;
      const ll = [OTSU[0] + Math.cos(a) * r * 1.2, OTSU[1] + Math.sin(a) * r];
      g += cinePin(P, ll, '<circle r="5" fill="#2f55b4" stroke="#fff" stroke-width="1.2" class="pop"/>', (3.3 + i * 0.07).toFixed(2) + ' 8.2');
    }
    g += `<path id="otR" d="${cinePath(P, road)}" fill="none" stroke="#795837" data-sw="4" stroke-dasharray="1 0" stroke-linecap="round" data-draw="8.4 10.4"/>`;
    g += cinePin(P, SEKI, '<circle r="14" class="target"/>' + cineDot('#a3261c', 6) + cineTxt(10, -12, '関ヶ原', { anchor: 'start', size: 18, color: '#7d1d15' }), '0.4');
    g += cineHalt(P, OTSU, '西軍の精鋭 10,000人超', '大津城で足止め', '#253f76', '3.6', 34, 28);
    g += cinePin(P, [136.18, 35.12], cineTxt(0, 0, '関ヶ原まで およそ80km', { size: 15, color: '#5a3c1e' }), '9.4');
    const ov = `<div class="cine-date" data-t="0.2 6.4">9月7日〜　大津城の攻防</div>
      <div class="cine-date" data-t="6.4 9.8">9月15日　大津城、開城</div>
      <div class="cine-cap" data-t="3.4 6.4">立花宗茂らが大津城を包囲。西軍は総勢約1万5千</div>
      <div class="cine-head top" data-t="10.4"><small>城は落ちた。だが、その日</small>精鋭は、関ヶ原に来られない</div>`;
    return cineFigure('otsu', vbs, g, ov, '大津城は琵琶湖の南端にあり、関ヶ原は湖の北東。京極高次が大津城に籠城し、立花宗茂ら西軍は関ヶ原に間に合わなかった。', 11.6);
  },
  // エンディング：夕暮れの関ヶ原から、武将たちの行く末、そして江戸の世へ
  finale() {
    const { P } = cineBase();
    const vbs = [cineVB(P, 0, 136.484, 35.362, 0.17), cineVB(P, 5.6, 136.484, 35.362, 0.15), cineVB(P, 44.4, 136.484, 35.362, 0.15),
      cineVB(P, 47.4, 137.88, 35.5, 4.7), cineVB(P, 80, 137.86, 35.5, 4.62)];
    let g = cineImg(P, 'hidetada') + cineImg(P, 'otsu') + cineImg(P, 'region') + cineImg(P, 'local');
    // 西軍の印が一つずつ色を失う。寝返った隊は東軍の色に変わる
    const units = UNITS.filter((u) => !u.hidden);
    let k = 0;
    for (const u of units) {
      const r = Math.max(3.5, Math.sqrt(u.n) / 9).toFixed(1), ll = [u.lon, u.lat];
      if (u.side === 'E') { g += cinePin(P, ll, `<circle r="${r}" fill="#c4511c" fill-opacity=".9" stroke="#fff" stroke-width="1.4"/>`, '0.2 44.4'); continue; }
      const t = (1.6 + k++ * 0.12).toFixed(2);
      g += cinePin(P, ll, `<circle r="${r}" fill="#2f55b4" fill-opacity=".9" stroke="#fff" stroke-width="1.4"/>`, `0.2 ${t}`);
      g += cinePin(P, ll, u.betray ? `<circle r="${r}" fill="#c4511c" fill-opacity=".9" stroke="#fff" stroke-width="1.4" class="pop"/>`
        : `<circle r="${r}" fill="#8b8478" fill-opacity=".55" stroke="#fff" stroke-opacity=".6" stroke-width="1"/>`, `${t} 44.4`);
    }
    const edoRoute = [SEKI, AKASAKA, [136.76, 35.41], [136.91, 35.12], [137.32, 34.84], [137.85, 34.71], [138.38, 34.98], [138.86, 35.13], [139.30, 35.33], EDO];
    g += `<path d="${cinePath(P, edoRoute)}" fill="none" stroke="#d2a21e" data-sw="6" stroke-linecap="round" stroke-linejoin="round" data-draw="47.6 50.2"/>`;
    g += cinePin(P, EDO, '<circle r="16" class="target"/>' + cineDot('#d2a21e', 7) + cineTxt(12, 22, '江戸', { anchor: 'start', size: 18, color: '#6b4c08' }), '49.8');
    g += cinePin(P, OSAKA, '<circle r="14" class="burst"/>' + cineDot('#5a5246', 6) + cineTxt(14, -8, '大坂城', { anchor: 'start', size: 16 }), '52.0');
    g += cinePin(P, SEKI, cineDot('#a3261c', 6) + cineTxt(0, -14, '関ヶ原', { size: 16, color: '#7d1d15' }), '46.8');
    // 武将の行く末（肖像に判を押すように）。三成はその前の場面で見せる
    const fates = [['konishi', '小西行長', '三成とともに斬首', 'f0'], ['ukita', '宇喜多秀家', '八丈島へ流罪\n84歳まで生きる', 'f2'],
      ['shimazu', '島津義弘', '領地を守り抜く', 'f5'], ['mori', '毛利秀元', '毛利家 120万石→37万石', 'f4'], ['kobayakawa', '小早川秀秋', '2年後、21歳で急死', 'f1']];
    const cards = fates.map(([id, name, fate, cls], i) => {
      const t = (35.2 + i * 1.3).toFixed(2);
      return `<div class="fate" data-t="${t}"><img src="${faceSrc(id)}" alt=""><b>${name}</b><i class="stamp ${cls}">${fate.replace('\n', '<br>')}</i></div>`;
    }).join('');
    const ov = `<div class="cine-dusk" data-t="0 44.8"></div>
      <div class="cine-date" data-t="0.2 5.6">慶長5年9月15日　夕刻</div>
      <div class="cine-cap" data-t="1.4 5.4">西軍、総崩れ。勝敗は、わずか半日で決した</div>
      <div class="cine-tally" data-t="2.4 5.6"><span class="W">西軍の死傷 約8千</span><span class="E">東軍の死傷 約4千</span></div>
      <div class="cine-mitsu" data-t="5.8 35">
        <div class="ms" data-t="5.8 11.9">
          <div class="mf"><figure class=""><img src="${faceSrc('ishida')}" alt=""><figcaption>石田三成</figcaption></figure></div>
          <div class="mt"><em>9月21日　近江・古橋村</em><h5>三成、捕らわる</h5>
            <p data-t="6.6">戦場を逃れた三成は、伊吹山の山中を6日間さまよった。</p>
            <p data-t="8.4">腹をこわし、やつれ果てたところを、追っ手の田中吉政の兵に見つけられる。</p>
            <p class="say" data-t="10.2"><b>三成</b>「……無念」</p></div>
        </div>
        <div class="ms" data-t="12 19.4">
          <div class="mf three"><figure class=""><img src="${faceSrc('ishida')}" alt=""><figcaption>石田三成</figcaption></figure><figure class=""><img src="${faceSrc('fukushima')}" alt=""><figcaption>福島正則</figcaption></figure><figure class=""><img src="${faceSrc('kuroda')}" alt=""><figcaption>黒田長政</figcaption></figure></div>
          <div class="mt"><em>9月下旬　大津城の門前</em><h5>縄をかけられ、晒される</h5>
            <p data-t="12.6">三成は縄をかけられ、大津城の門前に晒された。勝った東軍の大名たちが、その前を通っていく。</p>
            <p class="say" data-t="14.6"><b>福島正則</b>「そのざまは何だ」</p>
            <p class="say" data-t="16.0"><b>三成</b>「そなたを生け捕りにできなかったのが、残念だ」</p>
            <p data-t="17.6">黒田長政は黙って馬を下り、自分の羽織を三成の肩に着せかけた。</p></div>
        </div>
        <div class="ms" data-t="19.5 27.9">
          <div class="mf"><figure class=""><img src="${faceSrc('ishida')}" alt=""><figcaption>石田三成</figcaption></figure></div>
          <div class="mt"><em>10月1日　処刑場へ向かう道</em><h5>干し柿</h5>
            <p data-t="20.1">京の町を引き回される途中、三成は喉が渇いたと湯を求めた。湯はなく、代わりに干し柿が差し出された。</p>
            <p class="say" data-t="22.2"><b>三成</b>「柿は痰の毒だ。いらぬ」</p>
            <p class="say" data-t="23.8"><b>警固の者</b>「これから首を斬られる者が、毒を気にするのか」</p>
            <p class="say big" data-t="25.4"><b>三成</b>「大志ある者は、最期の時まで命を惜しむものだ」</p></div>
        </div>
        <div class="ms" data-t="28 35">
          <div class="mf"><figure><img src="${faceSrc('ishida')}" alt=""><figcaption>石田三成</figcaption><i class="stamp f0" data-t="33.2">斬首</i></figure></div>
          <div class="mt"><em>10月1日　京・六条河原</em><h5>最期</h5>
            <p data-t="28.5">三成は、小西行長・安国寺恵瓊とともに六条河原で斬られた。41歳だった。</p>
            <p class="poem" data-t="30.2"><small>辞世</small>筑摩江や　芦間に灯す　かがり火と　ともに消えゆく　我が身なりけり</p>
            <p class="note" data-t="31.8">筑摩江は、三成の居城・佐和山に近い琵琶湖の入り江。</p></div>
        </div>
      </div>
      <div class="cine-fates" data-t="35 44.4"><h3>それぞれの行く末</h3><div>${cards}</div></div>
      <div class="cine-date" data-t="47.8 51.8">1603年　家康、征夷大将軍に。江戸に幕府を開く</div>
      <div class="cine-date" data-t="51.8 54.6">1615年　大坂の陣。豊臣家、滅ぶ</div>
      <div class="cine-head" data-t="54.6 57.8"><small>天下は、ひとつになった</small>そして、260年の泰平へ</div>
      <div class="cine-end" data-t="58.0"><small>慶長5年9月15日</small>関ヶ原<span>天下分け目の一日</span></div>`;
    return cineFigure('finale', vbs, g, ov, '関ヶ原の戦いは半日で東軍の勝利に終わった。三成は捕らえられ六条河原で斬首、宇喜多秀家は八丈島へ流され、家康は1603年に江戸幕府を開いた。', 59.2);
  },
};

// カードに入れた動く地図を動かす。カードが消えたら止まる
export function runCardAnim(root) {
  const fig = root.querySelector('[data-cine]');
  if (!fig) return;
  const svg = fig.querySelector('svg'), vbs = JSON.parse(svg.dataset.vb);
  const num = (el, k) => el.dataset[k].split(' ').map(Number);
  const fades = [...fig.querySelectorAll('[data-t]')].map((el) => ({ el, a: num(el, 't') }));
  const draws = [...fig.querySelectorAll('[data-draw]')].map((el) => ({ el, a: num(el, 'draw'), len: el.getTotalLength() }));
  const pins = [...fig.querySelectorAll('[data-at]')].map((el) => ({ el, a: num(el, 'at') }));
  const movers = [...fig.querySelectorAll('[data-move]')].map((el) => {
    const [id, t0, t1] = el.dataset.move.split(' '), p = fig.querySelector('#' + id);
    return { el, p, len: p.getTotalLength(), t0: +t0, t1: +t1 };
  });
  const strokes = [...fig.querySelectorAll('[data-sw]')].map((el) => ({ el, w: +el.dataset.sw }));
  const counts = [...fig.querySelectorAll('[data-count]')].map((el) => ({ el, a: num(el, 'count') }));
  const clamp01 = (v) => Math.min(1, Math.max(0, v)), ease = (k) => k * k * (3 - 2 * k);
  for (const d of draws) d.el.style.strokeDasharray = `${d.len} ${d.len}`;
  const start = performance.now(), end = +fig.dataset.end || 0;
  let ended = false;
  function frame(now) {
    if (!fig.isConnected) return;
    const t = (now - start) / 1000;
    let i = 0;
    while (i < vbs.length - 2 && t >= vbs[i + 1][0]) i++;
    const A = vbs[i], B = vbs[i + 1] ?? A, k = ease(clamp01((t - A[0]) / Math.max(0.001, B[0] - A[0])));
    const x = A[1] + (B[1] - A[1]) * k, y = A[2] + (B[2] - A[2]) * k;
    const w = Math.exp(Math.log(A[3]) + (Math.log(B[3]) - Math.log(A[3])) * k), h = w / CINE_ASPECT;
    svg.setAttribute('viewBox', `${x - w / 2} ${y - h / 2} ${w} ${h}`);
    const s = w / Math.max(1, svg.clientWidth); // 画面上 1px にあたる地図上の長さ
    for (const d of strokes) d.el.setAttribute('stroke-width', d.w * s);
    for (const d of draws) d.el.style.strokeDashoffset = d.len * (1 - ease(clamp01((t - d.a[0]) / (d.a[1] - d.a[0]))));
    for (const d of pins) d.el.setAttribute('transform', `translate(${d.a[0]} ${d.a[1]}) scale(${s})`);
    for (const m of movers) {
      const q = m.p.getPointAtLength(m.len * ease(clamp01((t - m.t0) / (m.t1 - m.t0))));
      m.el.setAttribute('transform', `translate(${q.x} ${q.y}) scale(${s})`);
    }
    for (const f of fades) {
      const [a, b] = f.a, on = t >= a && !(b && t >= b + 0.6);
      f.el.style.opacity = on ? Math.min(clamp01((t - a) / 0.6), b ? clamp01((b + 0.6 - t) / 0.6) : 1) : 0;
      f.el.classList.toggle('on', on);
    }
    for (const c of counts) c.el.textContent = Math.round(c.a[3] * ease(clamp01((t - c.a[0]) / (c.a[1] - c.a[0])))).toLocaleString();
    if (!ended && t >= end) { ended = true; fig.dispatchEvent(new Event('cine-end')); } // 終わりを知らせる（ボタンを「次へ」に）
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
