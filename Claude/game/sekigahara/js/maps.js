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
function regionalMap() {
  const w = 322, h = 204;
  const P = proj({ w: 135.80, e: 137.10, s: 34.90, n: 35.60 }, w, h);
  // 番場・醒井・柏原・今須を経て、垂井・赤坂へ抜ける道筋の概略。
  const road = [[136.29,35.305],[136.318,35.319],[136.35,35.325],[136.369,35.343],
    [136.40,35.345],[136.425,35.348],[136.436,35.355],[136.45,35.357],SEKI,
    [136.49,35.366],[136.531,35.373],[136.549,35.381],[136.584,35.387]];
  return `<svg class="cardmap" role="img" aria-label="北の伊吹山地と南の鈴鹿山脈の間を、近江から濃尾平野へ向かう街道が通る。関ヶ原はその山あいにある。" viewBox="0 0 ${w} ${h}">
    ${relief(P, 'region')}
    ${route(P, road, '#fff9df', { w: 5 })}${route(P, road, '#8d3b24', { w: 2.5 })}
    ${label(P, [136.09,35.33], '琵琶湖', { color: '#284957', bold: true, size: 14 })}
    ${label(P, [136.44,35.52], '伊吹山地', { color: '#344d3c', size: 13 })}
    ${label(P, [136.38,35.16], '鈴鹿山脈', { color: '#344d3c', size: 13 })}
    ${label(P, [136.80,35.32], '濃尾平野', { color: '#695635', size: 14 })}
    ${dot(P, SEKI, '関ヶ原', { fill: '#962f25', color: '#81281f', bold: true, r: 4.5, size: 17, dx: 4, dy: -11 })}
    ${dot(P, [136.91,35.18], '名古屋', { anchor: 'end', dx: -7, dy: 7, size: 14 })}
    <g transform="translate(10,187)"><rect x="-4" y="-12" width="135" height="19" rx="3" fill="#fff9eb" opacity=".94"/><path d="M2 0h18" stroke="#8d3b24" stroke-width="3"/><text x="26" y="4" font-size="12" fill="#482d22">東西の街道（概略）</text></g>
  </svg>`;
}
export function cardMaps(key) {
  const region = key === 'intro'
    ? `<figure class="region"><figcaption>近江と濃尾平野をつなぐ関ヶ原</figcaption>${regionalMap()}</figure>` : '';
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
  // 前夜の移動（大垣から関ヶ原へ）
  intro() {
    const w = 420, h = 250;
    const P = proj(mapBounds.intro, w, h);
    let body = relief(P, 'local');
    // 西軍: 大垣から南宮山の南を回って関ヶ原へ（雨の夜）
    body += route(P, [[136.608, 35.357], [136.566, 35.334], [136.544, 35.325], [136.536, 35.327], [136.527, 35.333], [136.503, 35.335], [136.486, 35.342], [136.476, 35.352], [136.468, 35.358]], '#2f55b4', { w: 4, dash: '7 5', arrow: true });
    // 東軍: 赤坂から中山道を西へ
    body += route(P, [[136.572, 35.392], [136.53, 35.374], [136.505, 35.372], [136.49, 35.369]], '#c4511c', { w: 4, arrow: true });
    body += dot(P, [136.6118, 35.3635], '大垣城', { fill: '#2f55b4', dx: 8, dy: 5, bold: true, size: 14 });
    body += dot(P, [136.574, 35.391], '赤坂・岡山', { fill: '#c4511c', dy: -10, dx: 0, anchor: 'middle', bold: true, size: 14 });
    body += dot(P, SEKI, '関ヶ原', { fill: '#962f25', bold: true, size: 16, r: 5, dx: 0, dy: -10, anchor: 'middle' });
    body += mtn(P, [136.5066, 35.3498], '南宮山');
    body += label(P, [136.54, 35.3175], '西軍　大垣城から山の南を迂回', { color: '#24478a', bold: true, size: 13 });
    body += label(P, [136.531, 35.393], '東軍　赤坂から西へ', { color: '#994019', bold: true, size: 13, anchor: 'end' });
    return frame(w, h, body, '両軍の進路は通説に基づく概略');
  },
};
