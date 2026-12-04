"""尾張一国マップの地形と地表を焼く。
  - 標高: 国土地理院 DEM10B(z13)。距離を compress 倍に縮め、城・町・兵は実寸で置く前提。
  - 海: 1560年頃の推定海岸線より海側で低い所。干潟の帯を残す。
  - 川: 手で写した川筋を DEM の谷底へ寄せ、現代の堤防を均して川床を掘る。
  - 土地利用: 海・干潟・川・葦原・田・畑・原野・森を 40m 格子で決め、地表画像は格子をなじませて描く。
  - 季節: 旧暦5月（田植えのころ）。水を張った田・若い稲・麦の刈り入れ。
出力: data/owari_terrain.js（標高と地表画像）、data/owari_geo.js（ゲーム座標の地理と土地利用格子）
"""
import base64, io, json, math, os
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates, binary_dilation
from scipy.spatial import cKDTree
from gsi_dem import Dem

HERE = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(HERE, '..', 'data')
G = json.load(open(os.path.join(D, 'owari_geo.json'), encoding='utf-8'))
E, C, VS = G['extent'], G['compress'], G['vscale']
MLAT = (E['south'] + E['north']) / 2
MX, MY = 111320 * math.cos(math.radians(MLAT)), 110940
SX, SZ = (E['east'] - E['west']) * MX / C, (E['north'] - E['south']) * MY / C
rng = np.random.default_rng(1560)


def to_game(lon, lat):
    return (np.asarray(lon) - E['west']) * MX / C - SX / 2, (E['north'] - np.asarray(lat)) * MY / C - SZ / 2


def to_geo(x, z):
    return E['west'] + (np.asarray(x) + SX / 2) * C / MX, E['north'] - (np.asarray(z) + SZ / 2) * C / MY


def gpts(pts):
    return np.array([to_game(lo, la) for lo, la in pts], np.float64)


def densify(p, step):
    out = [p[0]]
    for a, b in zip(p[:-1], p[1:]):
        n = max(1, int(np.hypot(*(b - a)) / step))
        for k in range(1, n + 1):
            out.append(a + (b - a) * k / n)
    return np.array(out)


# ───────── 標高（頂点格子） ─────────
DS = 14.0
DW, DH = int(round(SX / DS)) + 1, int(round(SZ / DS)) + 1
xs, zs = np.linspace(-SX / 2, SX / 2, DW), np.linspace(-SZ / 2, SZ / 2, DH)
VX, VZ = np.meshgrid(xs, zs)
dem = Dem(13, E['west'] - .01, E['south'] - .01, E['east'] + .01, E['north'] + .01)
lo, la = to_geo(VX, VZ)
h = dem.sample(lo, la).astype(np.float32)
nan = np.isnan(h)
h[nan] = -1.0
h = gaussian_filter(h, 0.9)
# 平野の細い盛土（現代の道路・鉄道の土手）を均す。幅の広い自然堤防や台地は残る
hs_wide = gaussian_filter(h, 3.0)
h = np.where(h < 25, np.clip(h, hs_wide - 0.6, hs_wide + 0.4), h).astype(np.float32)  # 細い掘割も埋める
print('grid', DW, DH, 'size', round(SX), round(SZ))


def raster_poly(poly_xz, w, hgt, sx, sz):
    """ゲーム座標の多角形を (hgt, w) の格子へ塗る。格子の画素中心は [-SX/2, SX/2] を等分。"""
    img = Image.new('L', (w, hgt), 0)
    pts = [((x + SX / 2) / sx, (z + SZ / 2) / sz) for x, z in poly_xz]
    ImageDraw.Draw(img).polygon(pts, fill=255)
    return np.array(img) > 127


# 海：推定海岸線と南西の角で閉じた多角形の内側で、標高が低い所（笠寺・大高の台地は陸に残る）
coast = gpts(G['coast'])
sea_poly = list(map(tuple, coast)) + [(-SX / 2 - 50, SZ / 2 + 50), (-SX / 2 - 50, coast[0][1])]
inside_v = raster_poly(sea_poly, DW, DH, DS, DS)
# 海側にある陸のうち、海岸線の外の陸とつながらない島（現代の埋立地）は海に戻す
from scipy.ndimage import label as cc_label
land_in = inside_v & (h >= 3.2) & ~nan
lab, nl = cc_label(land_in)
touch = binary_dilation(~inside_v, iterations=2) & land_in
keep = np.isin(lab, np.unique(lab[touch])) & (lab > 0)
sea_v = inside_v & ~keep
dist_sea_v = distance_transform_edt(sea_v) * DS  # 海の中で岸からの距離
h = np.where(sea_v, -0.35 - np.clip((dist_sea_v - 260) / 900, 0, 1) * 3.2, h)
# 陸側：海の近くの低地はなめらかに 0 へ寄せる
near = (~sea_v) & (distance_transform_edt(~sea_v) * DS < 120)
h = np.where(near, np.maximum(h, 0.25), h)

# ───────── 川 ─────────
hs_big = gaussian_filter(h, 2.5)


def sample_v(arr, x, z):
    u = (np.asarray(x) + SX / 2) / DS
    v = (np.asarray(z) + SZ / 2) / DS
    return map_coordinates(arr, [v, u], order=1, mode='nearest')


rivers = []
for r in G['rivers']:
    p = densify(gpts(r['pts']), 20.0)
    hw = r['w'] / 2
    # 谷底（現在の河道の低い所）へ寄せる。寄せ幅は点の並びでなめらかにする。
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    nrm = np.stack([-t[:, 1], t[:, 0]], 1)
    offs = np.arange(-r['snap'], r['snap'] + 1, 8.0)
    best = np.zeros(len(p))
    for i in range(len(p)):
        q = p[i] + nrm[i] * offs[:, None]
        hv = sample_v(hs_big, q[:, 0], q[:, 1]) + np.abs(offs) * 0.004
        best[i] = offs[np.argmin(hv)]
    best = gaussian_filter(best, 6, mode='nearest')
    ramp = np.clip(np.minimum(np.arange(len(p)), np.arange(len(p))[::-1]) / 4, 0, 1)
    p = p + nrm * (best * ramp)[:, None]
    p = np.column_stack([gaussian_filter(p[:, 0], 2, mode='nearest'), gaussian_filter(p[:, 1], 2, mode='nearest')])
    # 両岸の外側の地面の高さを川の水準にする（現在の堤防の外で測る）。下流へ単調に下げる。
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True)
    nrm = np.stack([-t[:, 1], t[:, 0]], 1)
    reach = hw + r['band'] + 70
    a = sample_v(h, *(p + nrm * reach).T)
    b = sample_v(h, *(p - nrm * reach).T)
    lvl = np.minimum(a, b)
    lvl = gaussian_filter(lvl, 8, mode='nearest')
    lvl = np.minimum.accumulate(lvl)
    lvl = np.maximum(lvl, 0.0)
    rivers.append(dict(id=r['id'], name=r['name'], hw=hw, band=r['band'], p=p, lvl=lvl))

for rv in rivers:
    tree = cKDTree(rv['p'])
    lim = rv['hw'] + rv['band'] + 40
    d, k = tree.query(np.column_stack([VX.ravel(), VZ.ravel()]), distance_upper_bound=lim)
    hit = np.isfinite(d)
    d, k = d[hit], k[hit]
    lvl = rv['lvl'][k]
    hw = rv['hw']
    cur = h.ravel()[hit]
    bed = lvl - 0.9 - 0.5 * np.clip((hw - d) / 12, 0, 1)
    tt = np.clip((d - hw) / (rv['band'] + 40), 0, 1)
    plain = np.minimum(cur, lvl + 0.35 + 2.2 * tt * tt)
    blend = np.clip((tt - 0.75) / 0.25, 0, 1)
    plain = plain * (1 - blend) + cur * blend
    new = np.where(d < hw, np.minimum(bed, cur), plain)
    flat = h.ravel()
    flat[np.nonzero(hit)[0]] = new
    h = flat.reshape(DH, DW)

h = np.where(h > 0, h * VS, h).astype(np.float32)
print('height', float(h.min()), float(h.max()))

# ───────── 地表画像 ─────────
TP = 4.5
OW, OH = int(SX / TP), int(SZ / TP)
print('texture', OW, OH)
ty_, tx_ = np.mgrid[0:OH, 0:OW].astype(np.float32)
TX = (tx_ + 0.5) * TP - SX / 2
TZ = (ty_ + 0.5) * TP - SZ / 2
del tx_, ty_


def up(a, order=1):
    return map_coordinates(a, [(TZ + SZ / 2) / DS, (TX + SX / 2) / DS], order=order, mode='nearest').astype(np.float32)


ht = up(h, 3)
gz, gx = np.gradient(ht, TP)
slope = np.hypot(gx, gz)


def noise(scale, seed):
    r = np.random.default_rng(seed)
    small = r.random((OH // scale + 3, OW // scale + 3)).astype(np.float32)
    return np.array(Image.fromarray(small, mode='F').resize(((OW // scale + 3) * scale, (OH // scale + 3) * scale), Image.BICUBIC))[:OH, :OW]


n1, n2, n3 = noise(40, 1), noise(9, 2), noise(3, 3)
patch = noise(110, 41) * .7 + n1 * .3

sea_t = up(sea_v.astype(np.float32)) > 0.5
dist_sea_t = distance_transform_edt(sea_t) * TP
land_to_sea = distance_transform_edt(~sea_t) * TP
# 干潟：岸から 0〜(180〜320)m の海
flat_w = 180 + 140 * n1
tidal = sea_t & (dist_sea_t < flat_w)
sea_open = sea_t & ~tidal

# 川の岸までの符号付き距離（m）
seg_p, seg_w = [], []
for rv in rivers:
    seg_p.append(rv['p']); seg_w.append(np.full(len(rv['p']), rv['hw']))
seg_p = np.concatenate(seg_p); seg_w = np.concatenate(seg_w)
rtree = cKDTree(seg_p)
river_sd = np.full((OH, OW), 400.0, np.float32)
for y0 in range(0, OH, 256):
    sl = slice(y0, min(y0 + 256, OH))
    q = np.column_stack([TX[sl].ravel(), TZ[sl].ravel()])
    d, k = rtree.query(q, distance_upper_bound=420)
    sd = np.full(len(q), 400.0, np.float32)
    ok = np.isfinite(d)
    sd[ok] = d[ok] - seg_w[k[ok]]
    river_sd[sl] = sd.reshape(-1, OW)
river = river_sd < 0
# 河原：大河の岸の砂礫と草（川幅に応じて）
gravel_bar = (river_sd > 0) & (river_sd < 8 + 26 * n1) & (river_sd < 60)

# 地形の起伏（周囲より高い台地）
terrace = ht - gaussian_filter(ht, 60)
dist_road = np.full((OH, OW), 1e4, np.float32)
road_list = []
for r in G['roads']:
    p = densify(gpts(r['pts']), 6.0)
    road_list.append((r, p))
pts_all = np.concatenate([p for _, p in road_list])
w_all = np.concatenate([np.full(len(p), r['w'] / 2) for r, p in road_list])
road_tree = cKDTree(pts_all)
for y0 in range(0, OH, 256):
    sl = slice(y0, min(y0 + 256, OH))
    q = np.column_stack([TX[sl].ravel(), TZ[sl].ravel()])
    d, k = road_tree.query(q, distance_upper_bound=600)
    out = np.full(len(q), 1e4, np.float32)
    ok = np.isfinite(d)
    out[ok] = d[ok] - w_all[k[ok]]
    dist_road[sl] = out.reshape(-1, OW)

# 村：田のある平地に、街道と川の近くを好んで散らす。城下の近くは町が受け持つ。
castle_xz = np.array([to_game(c['lon'], c['lat']) for c in G['castles']])
town_xz = np.array([to_game(t['lon'], t['lat']) for t in G['towns']])
villages = []
cand = []
step = 330
for z in np.arange(-SZ / 2 + 200, SZ / 2 - 200, step):
    for x in np.arange(-SX / 2 + 200, SX / 2 - 200, step):
        jx, jz = x + rng.uniform(-.45, .45) * step, z + rng.uniform(-.45, .45) * step
        cand.append((jx, jz))
cand = np.array(cand)
hv = sample_v(h, cand[:, 0], cand[:, 1])
sea_c = sample_v(sea_v.astype(np.float32), cand[:, 0], cand[:, 1]) > 0.2
rd, _ = rtree.query(cand)
dr, _ = road_tree.query(cand)
dc = np.min(np.hypot(cand[:, None, 0] - castle_xz[None, :, 0], cand[:, None, 1] - castle_xz[None, :, 1]), 1)
dt = np.min(np.hypot(cand[:, None, 0] - town_xz[None, :, 0], cand[:, None, 1] - town_xz[None, :, 1]), 1)
gs = sample_v(np.hypot(*np.gradient(h, DS)), cand[:, 0], cand[:, 1])
for i, (x, z) in enumerate(cand):
    if sea_c[i] or rd[i] - 0 < 60 or gs[i] > 0.06 or hv[i] > 60 or dc[i] < 900 or dt[i] < 260:
        continue
    pref = 0.35 + 0.35 * (dr[i] < 250) + 0.25 * (rd[i] < 500)
    if rng.random() < pref:
        villages.append(dict(x=round(float(x), 1), z=round(float(z), 1), r=round(float(rng.uniform(32, 62)), 1),
                             n=int(rng.integers(5, 14)), seed=int(rng.integers(1, 1 << 30))))
vx = np.array([v['x'] for v in villages]); vz = np.array([v['z'] for v in villages]); vr = np.array([v['r'] for v in villages])
vtree = cKDTree(np.column_stack([vx, vz]))
village_d = np.full((OH, OW), 1e4, np.float32)
for y0 in range(0, OH, 256):
    sl = slice(y0, min(y0 + 256, OH))
    q = np.column_stack([TX[sl].ravel(), TZ[sl].ravel()])
    d, k = vtree.query(q, distance_upper_bound=900)
    out = np.full(len(q), 1e4, np.float32)
    ok = np.isfinite(d)
    out[ok] = d[ok] - vr[k[ok]]
    village_d[sl] = out.reshape(-1, OW)
print('villages', len(villages))

# 土地利用の重み
low_delta = (ht < 1.1) & (land_to_sea < 2600 + 1500 * n1)
marsh = (~sea_t) & (~river) & (((land_to_sea < 260 + 300 * n1) & (ht < 1.8)) | (low_delta & (patch < .42)))
w_forest = np.clip((slope - 0.075) / 0.06 + (n1 - .5) * 1.1, 0, 1) + np.clip((ht - 34) / 12 + (n1 - .5) * 1.4, 0, 1) * (slope > .02)
w_forest = np.clip(w_forest, 0, 1)
w_forest *= (dist_road > 6)
flatness = np.clip((0.06 - slope) / 0.03, 0, 1)
dry_up = np.clip((terrace - 1.2) / 2.0, 0, 1) * np.clip((ht - 5) / 4, 0, 1)
near_v = np.clip(1 - village_d / 900, 0, 1)
cultivation = np.clip((patch + .32 * near_v + .18 * (dist_road < 300) - .13) / .14, 0, 1)
w_crop = flatness * cultivation * (1 - w_forest) * (~marsh) * (~sea_t) * (river_sd > 4)
# 開墾の順番（0＝早い〜1＝遅い）：村・町・城に近く、川や道に沿った所から、まとまりで外へ広がる。
# 描画側は「開発度」より順番が後ろの耕地を原野として描き、内政で開発度が上がると原野が田に変わる。
def dist_to(points, cap):
    tr = cKDTree(points)
    out = np.empty((OH, OW), np.float32)
    for y0 in range(0, OH, 256):
        sl = slice(y0, min(y0 + 256, OH))
        d, _ = tr.query(np.column_stack([TX[sl].ravel(), TZ[sl].ravel()]), distance_upper_bound=cap)
        out[sl] = np.minimum(np.nan_to_num(d, posinf=cap), cap).reshape(-1, OW)
    return out
d_settle = np.minimum(village_d + 60, dist_to(np.concatenate([castle_xz, town_xz]), 9000) * 0.55)
clump = noise(70, 53) * .6 + noise(22, 59) * .4
order = (.08 + .55 * np.clip(d_settle / 1400, 0, 1) + .18 * np.clip(dist_road / 900, 0, 1) + .14 * np.clip(river_sd / 1200, 0, 1)
         + (clump - .5) * .42 + np.clip((ht - 6) / 40, 0, 1) * .12)
order = np.clip(order, 0.01, 0.97)
order = np.where(w_crop > 0.25, order, 1.0).astype(np.float32)
w_dry = w_crop * np.clip(dry_up + (n2 > .82) * .6, 0, 1)
w_paddy = w_crop - w_dry
w_wild = np.clip(1 - w_crop - w_forest, 0, 1) * (~sea_t)

# 区画（畦）— 関ヶ原の地表と同じ作り。中世の田は小さく不揃いにする。
def field_parcels():
    spacing = 170
    dx = TP
    sy, sx = np.mgrid[-1:int(OH * dx / spacing) + 2, -1:int(OW * dx / spacing) + 2]
    seeds = np.column_stack((sx.ravel(), sy.ravel())) * spacing
    seeds = seeds + rng.uniform(-0.45, 0.45, seeds.shape) * spacing
    tree = cKDTree(seeds)
    nreg = len(seeds)
    directions = rng.uniform(-0.92, 1.12, nreg)
    widths = rng.uniform(12, 30, nreg)
    lengths = rng.uniform(22, 70, nreg)
    split_of = lambda seed: (seed * 37 % 100) < 38
    merged_of = lambda seed, k: ((seed * 71 + k * 113) % 97) < 30
    J = 900
    js = np.arange(-J, J + 1, dtype=np.int64)
    m = 1 + split_of((js[None, :] * 7919 + np.arange(nreg, dtype=np.int64)[:, None] * 241) % 1009)
    strip_par = (np.concatenate((np.zeros((nreg, 1), np.int64), np.cumsum(m, axis=1)[:, :-1]), axis=1)) % 2
    PL = 1000
    ps = np.arange(-PL, PL + 1, dtype=np.int64)
    seeds_all = np.arange(1009 + 503, dtype=np.int64)[:, None]
    has_left = ~((ps % 2 == 1)[None, :] & merged_of(seeds_all, (ps - 1) // 2))
    plot_par = np.cumsum(has_left, axis=1) % 2
    angle = np.empty((OH, OW), np.float32)
    soil = np.empty((OH, OW), np.float32)
    fields = np.empty((OH, OW, 3), np.float32)
    xs = np.arange(OW, dtype=np.float32)[None, :] * dx
    for y0 in range(0, OH, 64):
        rows = slice(y0, min(y0 + 64, OH))
        ys = np.arange(rows.start, rows.stop, dtype=np.float32)[:, None] * dx
        x = xs + (n1[rows] - 0.5) * 13
        y = ys + (n2[rows] - 0.5) * 3 + (n1[rows] - 0.5) * 15
        dist, ids = tree.query(np.stack((x, y), axis=-1), k=2)
        region = ids[..., 0]
        a = directions[region]
        u = x * np.cos(a) + y * np.sin(a)
        v = -x * np.sin(a) + y * np.cos(a)
        width = widths[region]
        strip = np.floor(v / width).astype(np.int64)
        seed = (strip * 7919 + region * 241) % 1009
        lv = v - strip * width
        split = split_of(seed)
        half = split & (lv > width / 2)
        dv = np.minimum(lv, width - lv)
        dv = np.where(split, np.minimum(dv, abs(lv - width / 2)), dv)
        sv = 1 - 2 * ((strip_par[region, np.clip(strip + J, 0, 2 * J)] + half) % 2)
        seed = seed + half * 503
        length = lengths[region] * (0.55 + 0.9 * (seed * 193 % 997) / 997)
        along = u + (seed * 181 % 127)
        plot = np.floor(along / length).astype(np.int64)
        frac = along / length - plot
        k = plot // 2
        merged = merged_of(seed, k)
        pid = np.where(merged, k * 2, plot)
        crop = ((seed * 59 + pid * 139) % 251) / 250
        left_ok = ~((plot % 2 == 1) & merged_of(seed, (plot - 1) // 2))
        right_ok = ~((plot % 2 == 0) & merged)
        du = np.minimum(np.where(left_ok, frac, frac + 1), np.where(right_ok, 1 - frac, 2 - frac)) * length
        su = 1 - 2 * plot_par[seed, np.clip(plot + PL, 0, 2 * PL)]
        sr = np.where(ids[..., 0] < ids[..., 1], 1, -1)
        fields[rows] = np.stack((sv * dv, su * du, sr * (dist[..., 1] - dist[..., 0]) * 0.5), axis=-1)
        angle[rows] = (a + 1.0) / 2.2
        soil[rows] = crop
    return angle, soil, fields


angle, crop, levee_f = field_parcels()
print('parcels done')


def rgb(c):
    return np.array(c, np.float32) / 255


# 旧暦5月の田：水を張ったばかりの田、若い稲、少し育った稲、田植え前の代かき、休ませた田
paddy_kinds = [  # 上限, 色, 刈株描画の強さ, 水面
    (0.18, (114, 128, 112), 0.35, 1.0),
    (0.52, (104, 130, 80), 0.8, 0.5),
    (0.74, (92, 124, 62), 0.9, 0.25),
    (0.84, (126, 118, 94), 0.2, 0.75),
    (1.01, (118, 126, 76), 0.4, 0.0),
]
dry_kinds = [
    (0.36, (180, 156, 88), 0.9, 0),   # 麦（刈り入れ前）
    (0.58, (156, 134, 96), 0.7, 0),   # 麦を刈った後
    (0.84, (112, 128, 70), 0.6, 0),   # 豆・菜
    (1.01, (146, 124, 92), 0.3, 0),   # 起こした畑
]
pf = np.zeros((OH, OW, 3), np.float32); pdet = np.zeros((OH, OW), np.float32); pwet = np.zeros((OH, OW), np.float32)
df = np.zeros((OH, OW, 3), np.float32); ddet = np.zeros((OH, OW), np.float32)
lo_ = 0.0
for hi, col, det, wet in paddy_kinds:
    sel = (crop >= lo_) & (crop < hi)
    pf[sel] = rgb(col); pdet[sel] = det; pwet[sel] = wet
    lo_ = hi
lo_ = 0.0
crop2 = (crop * 3.7) % 1
for hi, col, det, _ in dry_kinds:
    sel = (crop2 >= lo_) & (crop2 < hi)
    df[sel] = rgb(col); ddet[sel] = det
    lo_ = hi
jit = 0.92 + 0.16 * ((crop * 997) % 1)
pf *= (jit * (0.90 + 0.12 * n1 + 0.08 * n2))[..., None]
df *= (jit * (0.90 + 0.12 * n1 + 0.08 * n2))[..., None]

grass = rgb((124, 134, 74)); grass2 = rgb((104, 118, 60))
gr = grass * (1 - n1[..., None]) + grass2 * n1[..., None]
gr *= (0.88 + 0.15 * n2 + 0.08 * n3)[..., None]
cedar = rgb((36, 56, 34)); broad = rgb((68, 96, 44))
mixA = np.clip((n2 - 0.35) * 3, 0, 1)[..., None]
fo = (cedar * (1 - mixA) + broad * mixA) * (0.72 + 0.5 * n3[..., None])
reed = rgb((100, 122, 70)) * (0.85 + 0.25 * n3[..., None])
pool = (noise(5, 77) > .72)
reed[pool] = rgb((74, 96, 92))
mud = rgb((118, 112, 94)) * (0.86 + 0.2 * n2[..., None])

img = (pf * w_paddy[..., None] + df * w_dry[..., None] + fo * w_forest[..., None] + gr * w_wild[..., None])
img[marsh] = reed[marsh]
# 村の屋敷地：土と庭木
yard = np.clip(1 - (village_d + 12) / 14, 0, 1) * (~sea_t) * (n2 > .35)
img = img * (1 - .7 * yard[..., None]) + rgb((126, 122, 88))[None, None] * .7 * yard[..., None]
# 海と干潟
img[tidal] = mud[tidal]
chan = tidal & (noise(6, 91) > .78)
img[chan] = rgb((86, 98, 96))
img[sea_open] = rgb((52, 78, 86))
# 河原の砂礫と水際の草
bar = gravel_bar & ~sea_t
img[bar] = img[bar] * 0.4 + rgb((156, 148, 124)) * 0.6
img[river] = rgb((60, 84, 84))

hsh = np.clip(0.78 + (-gx * 0.6 + gz * 0.4) * 0.9, 0.55, 1.18)
img *= hsh[..., None]

# 道（路肩を草地へなじませる）
road_cover = np.clip(0.5 - dist_road / TP, 0, 1)
road_cover[river] = 0
road_color = rgb((154, 132, 96)) * (0.92 + 0.14 * n2 + 0.05 * n3)[..., None]
img = img * (1 - road_cover[..., None]) + road_color * road_cover[..., None]

# 水の符号付き距離（川と海、±12m）。干潟は陸として扱う。
sea_sd = np.where(sea_open, -np.minimum(distance_transform_edt(sea_open) * TP, 12), np.minimum(distance_transform_edt(~sea_open) * TP, 12))
water_sd = np.minimum(np.clip(river_sd, -12, 12), sea_sd)
water_sd[marsh & pool] = np.minimum(water_sd[marsh & pool], -1.5)

field_cover = w_paddy * pdet + w_dry * ddet
field_cover[(water_sd < 0) | marsh | tidal] = 0
wetness = np.round(np.where(w_paddy > .5, pwet, 0) * 4) / 4
mask = np.stack((np.where(water_sd < 0, 0, 0.15 + 0.85 * field_cover),
                 np.where(field_cover > 0.05, angle, w_forest),
                 np.clip((dist_road + 4) / 14, 0, 1)), axis=2)
levee_f = np.where(((w_crop > 0.45) & (water_sd > 0))[..., None], levee_f, 8.0)

# 土地利用格子（40m）：0海 1干潟 2川 3葦原 4田 5畑 6原野 7森 8村
CELL = 40.0
GW, GH = int(SX // CELL), int(SZ // CELL)
cy = ((np.arange(GH) + .5) * CELL / TP).astype(int).clip(0, OH - 1)
cx = ((np.arange(GW) + .5) * CELL / TP).astype(int).clip(0, OW - 1)
CY, CX = np.meshgrid(cy, cx, indexing='ij')
lu = np.full((GH, GW), 6, np.uint8)
stack = np.stack([w_paddy[CY, CX], w_dry[CY, CX], w_wild[CY, CX], w_forest[CY, CX]])
lu = np.array([4, 5, 6, 7], np.uint8)[np.argmax(stack, 0)]
lu[marsh[CY, CX]] = 3
lu[village_d[CY, CX] < 6] = 8
lu[(river_sd[CY, CX] < 0)] = 2
lu[tidal[CY, CX]] = 1
lu[sea_open[CY, CX]] = 0
lu_order = np.round(np.clip(order[CY, CX], 0, 1) * 255).astype(np.uint8)


def data_url(image, fmt, **opt):
    buf = io.BytesIO()
    image.save(buf, fmt, **opt)
    return 'data:image/' + ('jpeg' if fmt == 'JPEG' else 'png') + ';base64,' + base64.b64encode(buf.getvalue()).decode()


ground = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
ground.save(os.path.join(HERE, '_cache', 'owari_ground_preview.jpg'), quality=80)
mask_img = Image.fromarray(np.round(np.clip(mask, 0, 1) * 255).astype(np.uint8), mode='RGB')
levee_img = Image.fromarray(np.round(np.clip((levee_f + 8) / 16, 0, 1) * 255).astype(np.uint8), mode='RGB')
water_img = Image.fromarray(np.stack([np.round((np.clip(water_sd, -12, 12) + 12) / 24 * 255), np.round(np.clip(wetness, 0, 1) * 255), np.round(order * 255)], 2).astype(np.uint8), mode='RGB')
hq = np.round(h * 10).astype('<i2')
meta = dict(SX=SX, SZ=SZ, DW=DW, DH=DH, DS=DS, TW=OW, TH=OH, TP=TP, compress=C, vscale=VS, extent=E,
            source='国土地理院 標高タイル DEM10B z13（距離を%.1f倍に圧縮）' % C)
with open(os.path.join(D, 'owari_terrain.js'), 'w', encoding='utf-8') as f:
    f.write('window.OW_META=' + json.dumps(meta, ensure_ascii=False) + ';\n')
    f.write('window.OW_DEM="' + base64.b64encode(hq.tobytes()).decode() + '";\n')
    f.write('window.OW_GROUND=' + json.dumps(data_url(ground, 'JPEG', quality=86)) + ';\n')
    f.write('window.OW_MASK=' + json.dumps(data_url(mask_img.resize((OW // 2, OH // 2), Image.BILINEAR), 'JPEG', quality=90)) + ';\n')
    f.write('window.OW_LEVEE=' + json.dumps(data_url(levee_img, 'JPEG', quality=84)) + ';\n')
    f.write('window.OW_WATER=' + json.dumps(data_url(water_img.resize((OW // 2, OH // 2), Image.BILINEAR), 'PNG', optimize=True)) + ';\n')

r2 = lambda a: [[round(float(x), 1), round(float(z), 1)] for x, z in a]
geo_out = dict(
    note=G['_note'], SX=SX, SZ=SZ,
    rivers=[dict(id=rv['id'], name=rv['name'], hw=rv['hw'], pts=r2(rv['p'][::3]), lvl=[round(float(v), 2) for v in rv['lvl'][::3]]) for rv in rivers],
    roads=[dict(id=r['id'], name=r['name'], w=r['w'], pts=r2(gpts(r['pts']))) for r in G['roads']],
    castles=[dict(c, x=round(float(to_game(c['lon'], c['lat'])[0]), 1), z=round(float(to_game(c['lon'], c['lat'])[1]), 1)) for c in G['castles']],
    towns=[dict(t, x=round(float(to_game(t['lon'], t['lat'])[0]), 1), z=round(float(to_game(t['lon'], t['lat'])[1]), 1)) for t in G['towns']],
    fields=[dict(t, x=round(float(to_game(t['lon'], t['lat'])[0]), 1), z=round(float(to_game(t['lon'], t['lat'])[1]), 1)) for t in G['fields']],
    entries=G['entries'],
    coast=r2(coast), villages=villages,
    grid=dict(cell=CELL, w=GW, h=GH, kinds=['海', '干潟', '川', '葦原', '田', '畑', '原野', '森', '村'], order=base64.b64encode(lu_order.tobytes()).decode(),
              data=base64.b64encode(lu.tobytes()).decode()),
)
with open(os.path.join(D, 'owari_geo.js'), 'w', encoding='utf-8') as f:
    f.write('window.OW_GEO=' + json.dumps(geo_out, ensure_ascii=False) + ';\n')
print('done', os.path.getsize(os.path.join(D, 'owari_terrain.js')) // 1024, 'KB')
