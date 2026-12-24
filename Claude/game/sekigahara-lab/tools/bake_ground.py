"""関ヶ原 極・開発版の地表。元の版 sekigahara/tools/bake_texture.py をもとに、田と原の境を畦へそろえたもの。
1600年10月(旧暦9月)の地表を想定した地表色テクスチャを DEM から生成する。
  - 平地: 刈り入れ後の田(稲株の黄土色)・一部まだ緑・畦
  - 斜面: 里山の草地(薄)→森(杉檜の濃緑＋紅葉しはじめの広葉樹)
  - 川: DEMの流量累積(D8)から自動抽出
  - 街道: 手入力ポリライン(data/geo.json と同じ座標)
出力: data/ground.jpg と data/ground.js(base64)、地表材質マスクと data/geo.js
"""
import base64, io, json, math, os
import numpy as np
from PIL import Image, ImageFilter
from scipy.spatial import cKDTree
from scipy.ndimage import distance_transform_edt

HERE = os.path.dirname(os.path.abspath(__file__))
D = os.environ.get('SRC') or os.path.join(HERE, '..', '..', 'sekigahara', 'data')
OUT = os.environ.get('OUT') or os.path.join(HERE, '..', 'site', 'data')
m = json.load(open(os.path.join(D, 'dem.json'), encoding='utf-8'))
W, H = m['width'], m['height']
dem = np.frombuffer(open(os.path.join(D, 'dem.bin'), 'rb').read(), dtype='<u2').reshape(H, W).astype(np.float32) / 10
geo = json.load(open(os.path.join(D, 'geo.json'), encoding='utf-8'))
rng = np.random.default_rng(1600)
cell = m['meters_x'] / W  # ~7.8m

# ---- 窪地埋め (priority-flood + epsilon) → 平地でも川が途切れないように ----
import heapq
filled = dem.copy()
seen = np.zeros((H, W), bool)
pq = []
for x in range(W):
    for y in (0, H - 1):
        heapq.heappush(pq, (float(filled[y, x]), y, x)); seen[y, x] = True
for y in range(1, H - 1):
    for x in (0, W - 1):
        heapq.heappush(pq, (float(filled[y, x]), y, x)); seen[y, x] = True
EPS = 0.002
while pq:
    z, y, x = heapq.heappop(pq)
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            ny, nx = y + dy, x + dx
            if 0 <= ny < H and 0 <= nx < W and not seen[ny, nx]:
                seen[ny, nx] = True
                if filled[ny, nx] <= z:
                    filled[ny, nx] = z + EPS
                heapq.heappush(pq, (float(filled[ny, nx]), ny, nx))
dem_raw = dem
dem = filled
# ---- 流量累積 (D8) ----
order = np.argsort(dem, axis=None)[::-1]
acc = np.ones(H * W, np.float32)
flat = dem.ravel()
nbr = [(-1,-1),(-1,0),(-1,1),(0,-1),(0,1),(1,-1),(1,0),(1,1)]
# 低い方へ流す(最急勾配)
pad = np.pad(dem, 1, constant_values=1e4)
best = np.full((H, W), -1, np.int64); bestd = np.zeros((H, W), np.float32)
yy, xx = np.mgrid[0:H, 0:W]
for dy, dx in nbr:
    nb = pad[1+dy:1+dy+H, 1+dx:1+dx+W]
    drop = (dem - nb) / math.hypot(dy, dx)
    upd = drop > bestd
    bestd[upd] = drop[upd]
    tgt = (yy + dy) * W + (xx + dx)
    best[upd] = tgt[upd]
bf = best.ravel()
for i in order:
    t = bf[i]
    if t >= 0:
        acc[t] += acc[i]
acc = acc.reshape(H, W)
dem = dem_raw
river = acc > 14000   # 上流域 約0.85km2 以上を川とする

# ---- 出力解像度 ----
S = 3  # DEM 1px -> 3px (約2.6m/px)
OW, OH = W * S, H * S
def up(a):
    return np.array(Image.fromarray(a.astype(np.float32), mode='F').resize((OW, OH), Image.BICUBIC))
h = up(dem)
gy, gx = np.gradient(h, cell / S)
slope = np.hypot(gx, gy)
# ノイズ
def noise(scale, seed):
    r = np.random.default_rng(seed)
    small = r.random((OH // scale + 2, OW // scale + 2)).astype(np.float32)
    return np.array(Image.fromarray(small, mode='F').resize((OW + scale, OH + scale), Image.BICUBIC))[:OH, :OW]
n1, n2, n3 = noise(40, 1), noise(9, 2), noise(3, 3)

# 谷ごとに緩く向きが違う耕地区を作る。帯の幅・区画の長さを大きくばらつかせ、
# 一部の帯は二つに割り、一部の隣り合う区画は一枚にまとめて、同じ長方形が並ばないようにする。
# 畦は色に焼かず、畦をはさんで符号の変わる距離(m)を3系統で返す：帯の境、区画の境、耕地区の境。
# 符号付きの距離は畦の位置で直線的に0をまたぐので、粗い画素から補間しても畦が途切れない。
def field_parcels():
    spacing = 190
    dx = cell / S
    sy, sx = np.mgrid[-1:int(OH * dx / spacing) + 2, -1:int(OW * dx / spacing) + 2]
    seeds = np.column_stack((sx.ravel(), sy.ravel())) * spacing
    seeds = seeds + rng.uniform(-0.45, 0.45, seeds.shape) * spacing
    tree = cKDTree(seeds)
    nreg = len(seeds)
    directions = rng.uniform(-0.92, 1.12, nreg)
    widths = rng.uniform(16, 42, nreg)
    lengths = rng.uniform(26, 96, nreg)
    split_of = lambda seed: (seed * 37 % 100) < 38
    merged_of = lambda seed, k: ((seed * 71 + k * 113) % 97) < 30
    # 帯ごとの符号：耕地区ごとに、帯 j より手前の細帯(割った帯は2本)の数の偶奇
    J = 900
    js = np.arange(-J, J + 1, dtype=np.int64)
    m = 1 + split_of((js[None, :] * 7919 + np.arange(nreg, dtype=np.int64)[:, None] * 241) % 1009)
    strip_par = (np.concatenate((np.zeros((nreg, 1), np.int64), np.cumsum(m, axis=1)[:, :-1]), axis=1)) % 2
    # 区画ごとの符号：細帯の種ごとに、区画 p より手前にある畦の数の偶奇（まとめた組の中ほどには畦がない）
    PL = 1000
    ps = np.arange(-PL, PL + 1, dtype=np.int64)
    seeds_all = np.arange(1009 + 503, dtype=np.int64)[:, None]
    has_left = ~((ps % 2 == 1)[None, :] & merged_of(seeds_all, (ps - 1) // 2))
    plot_par = np.cumsum(has_left, axis=1) % 2
    angle = np.empty_like(h)
    soil = np.empty_like(h)
    uid = np.empty(h.shape, np.int64)
    fields = np.empty(h.shape + (3,), np.float32)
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
        # 整数で種を混ぜる。大きな座標を浮動小数でハッシュすると縞が生じる。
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
        uid[rows] = ((region.astype(np.int64) * 2000 + strip + 1000) * 2 + half) * 4000 + pid + 2000
    return angle, soil, fields, np.unique(uid, return_inverse=True)[1].reshape(h.shape)

angle, crop, levee_f, parcel = field_parcels()

def rgb(c): return np.array(c, np.float32) / 255
grass = rgb((150, 140, 88)); grass2 = rgb((122, 122, 72))
cedar = rgb((38, 56, 34)); broad = rgb((72, 84, 44)); autumn = rgb((128, 92, 44)); autumn2 = rgb((140, 70, 40))
water = rgb((70, 92, 96))

img = np.zeros((OH, OW, 3), np.float32)
# 田
# 旧暦9月15日(10月下旬)の田畑。刈り終えた田が多く、刈り残しの稲、麦を蒔くために起こした土、
# 休ませて草の伸びた区画が混じる。区画ごとの作物は景観上の仮定。
kinds = [  # (crop の上限, 色, 細部の強さ)
    (0.40, (172, 146, 90), 1.0),   # 刈田（稲株）
    (0.54, (188, 158, 74), 0.85),  # 刈り残しの稲（黄金色）
    (0.66, (138, 112, 78), 0.55),   # 麦蒔き前に起こした土
    (0.80, (150, 126, 80), 0.9),   # 刈田（干した藁の色が濃い）
    (0.90, (128, 122, 80), 0.35),  # 休ませた田（草）
    (1.01, (116, 110, 76), 0.45),  # ふけ田（湿った泥と草）
]
pf = np.zeros(h.shape + (3,), np.float32); kind_detail = np.zeros_like(h)
lo = 0.0
for hi, col, det in kinds:
    sel = (crop >= lo) & (crop < hi)
    pf[sel] = rgb(col); kind_detail[sel] = det
    lo = hi
# 区画ごとに明るさを少し変え、区画の中も土のむらで揺らす
jit = 0.92 + 0.16 * ((crop * 997) % 1)
pf *= (jit * (0.89 + 0.13 * n1 + 0.10 * n2))[..., None]
# 草地
gr = grass * (1 - n1[..., None]) + grass2 * n1[..., None]
gr *= (0.89 + 0.15 * n2 + 0.08 * n3)[..., None]
# 森
mixA = np.clip((n2 - 0.35) * 3, 0, 1)[..., None]
fo = cedar * (1 - mixA) + broad * mixA
# 紅葉は描画側で木冠ごとに散らす。地表画像には淡いむらだけを残す。
aut = 0.35 * np.clip((n3 - 0.82) * 6, 0, 1)[..., None] * np.clip((n1 - 0.3) * 3, 0, 1)[..., None]
fo = fo * (1 - aut) + (autumn * (n2[..., None] > 0.5) + autumn2 * (n2[..., None] <= 0.5)) * aut
fo = fo * (0.7 + 0.5 * n3[..., None])

# 『関ヶ原戦陣之図』に見える田・畑・ふけ田・原を土地利用の手掛かりとする。
# 個々の区画は推定。距離の計算は DEM 解像度で済ませ、色と材質を同じ重みで焼く。
river_dist = np.maximum(0, up(distance_transform_edt(~river, sampling=(m['meters_y']/H, cell))))
village_dist = np.full((H, W), np.inf, np.float32)
for village in geo['villages']:
    vx = (village['lon'] - m['west']) / (m['east'] - m['west']) * (W - 1)
    vy = (m['north'] - village['lat']) / (m['north'] - m['south']) * (H - 1)
    d = np.hypot((xx-vx) * cell, (yy-vy) * m['meters_y'] / H)
    np.minimum(village_dist, d, out=village_dist)
village_dist = up(village_dist)
patch = noise(104, 41) * .74 + n1 * .26
near_village = np.clip(1 - village_dist / 1250, 0, 1)
# 集落近くは耕地がまとまり、離れると平地にも開けた原が挟まる。
cultivation = np.clip((patch + .25 * near_village - .41) / .19, 0, 1)
# 慶長二年の検地帳に基づく町の保存管理計画が挙げる、開戦地付近の寺谷川沿いの田。
# 陣跡周辺の低地で耕地を残す重み。水際・斜面の制約は他の谷と共通にする。
opening_x = (136.4585 - m['west']) / (m['east'] - m['west']) * (W - 1)
opening_y = (m['north'] - 35.3655) / (m['north'] - m['south']) * (H - 1)
valley = np.exp(-((xx - opening_x) * cell / 440)**2 - ((yy - opening_y) * m['meters_y'] / H / 320)**2)
cultivation = np.maximum(cultivation, up(valley) * np.clip(1 - river_dist / 420, 0, 1))
shore = np.clip((river_dist - (5 + 14*n1)) / (11 + 14*n2), 0, 1)
yards = np.clip((village_dist - 22) / 32, 0, 1)
flatness = np.clip((0.10 - slope) / 0.05, 0, 1)
lowland = np.clip((175 - h) / 25, 0, 1) * np.clip((n1 - 0.08) * 6, 0, 1)
w_field = flatness * lowland * cultivation * shore * yards
# 田か原かは一枚ごとに決め、境を畦にそろえる。色が溶け合う境は、引いて見ると絵の具のにじみに見える
cnt = np.bincount(parcel.ravel()); mean = np.bincount(parcel.ravel(), w_field.ravel()) / cnt
wood0 = np.clip((slope - 0.16) / 0.12 + (n1 - 0.5) * 1.2, 0, 1) * (1 - w_field)
is_field = (mean[parcel] > 0.40) & (shore * yards > 0.5) & (wood0 < 0.3)
print('田の割合 前', float((w_field > .45).mean()), '後', float(is_field.mean()))
w_field = np.array(Image.fromarray((is_field * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6)), np.float32) / 255
w_forest = np.clip((slope - 0.16) / 0.12 + (n1 - 0.5) * 1.2, 0, 1) * (1 - w_field)
w_grass = 1 - w_field - w_forest
# 川沿いでは湿った草と砂礫の岸が入り交じる。樹林や水面は各々の色を保つ。
bank_gravel = (1 - shore) * np.clip((n1 - .28) * 2, 0, 1)
gr = gr * (1 - bank_gravel[..., None]) + rgb((156, 144, 116)) * bank_gravel[..., None]
img = pf * w_field[..., None] + fo * w_forest[..., None] + gr * np.clip(w_grass, 0, 1)[..., None]

# 川：DEM の格子(約8m)を伝う流路を線につなぎ、階段状の折れを均して曲線にする。
# 川幅は上流域の広さから半幅1.5〜5m。岸までの符号付き距離を焼き、描画側で水面と岸を鋭く描く。
dy_m = m['meters_y'] / H
ry, rx = np.nonzero(river)
rid = -np.ones(H * W, np.int64); rid[ry * W + rx] = np.arange(len(ry))
pts = np.column_stack(((rx + 0.5) * cell, (ry + 0.5) * dy_m))
down = bf[ry * W + rx]
dn = np.where(down >= 0, rid[np.maximum(down, 0)], -1)
upc = np.bincount(dn[dn >= 0], minlength=len(ry))
up1 = -np.ones(len(ry), np.int64); up1[dn[dn >= 0]] = np.nonzero(dn >= 0)[0]
for _ in range(10):  # 合流点と源頭は動かさず、一本道の点だけ前後の点へ寄せる
    ok = (dn >= 0) & (upc == 1)
    nxt = pts.copy()
    nxt[ok] = 0.5 * pts[ok] + 0.25 * (pts[dn[ok]] + pts[up1[ok]])
    pts = nxt
half_w = np.clip(1.5 + 1.2 * np.log2(acc[ry, rx] / 14000), 1.5, 5.0)
seg_p, seg_w = [], []
for i in np.nonzero(dn >= 0)[0]:
    a, b = pts[i], pts[dn[i]]
    n = max(2, int(np.hypot(*(b - a)) / 0.5) + 1)
    t = np.linspace(0, 1, n, endpoint=False)[:, None]
    seg_p.append(a + (b - a) * t); seg_w.append(half_w[i] + (half_w[dn[i]] - half_w[i]) * t[:, 0])
seg_p = np.concatenate(seg_p); seg_w = np.concatenate(seg_w)
rtree = cKDTree(seg_p)
water_sd = np.full((OH, OW), 12.0, np.float32)
txs = (np.arange(OW) + 0.5) * cell / S
for y0 in range(0, OH, 128):
    tys = (np.arange(y0, min(y0 + 128, OH)) + 0.5) * dy_m / S
    q = np.stack(np.meshgrid(txs, tys), axis=-1).reshape(-1, 2)
    d, k = rtree.query(q, distance_upper_bound=20)
    hit = np.isfinite(d)
    sd = np.full(len(q), 12.0, np.float32)
    sd[hit] = d[hit] - seg_w[k[hit]]
    water_sd[y0:y0 + 128] = np.clip(sd, -12, 12).reshape(-1, OW)
riv = water_sd < 0
bank = water_sd < 3.0
img[bank & ~riv] = img[bank & ~riv] * 0.7 + rgb((90, 100, 60)) * 0.3
img[riv] = water

# 陰影(細部)
hs = np.clip(0.75 + (-gx * 0.6 + gy * 0.4) * 0.6, 0.55, 1.15)
img = img * hs[..., None]

# 道の中心からの距離をメートルで求め、路肩を草地へなじませる。
meters = cell / S
road_edge = np.full((OH, OW), 10, np.float32)
for road in geo['roads']:
    line = np.array(road['pts'])
    points = np.column_stack(((line[:, 0] - m['west']) / (m['east'] - m['west']) * (OW - 1),
                              (m['north'] - line[:, 1]) / (m['north'] - m['south']) * (OH - 1)))
    radius = road['width_m'] / 2
    margin = int(np.ceil((radius + 10) / meters)) + 1
    for a, b in zip(points, points[1:]):
        xmin, ymin = np.maximum(0, np.floor(np.minimum(a, b)).astype(int) - margin)
        xmax, ymax = np.minimum([OW, OH], np.ceil(np.maximum(a, b)).astype(int) + margin + 1)
        yy, xx = np.mgrid[ymin:ymax, xmin:xmax]
        delta = b - a
        along = np.clip(((xx - a[0]) * delta[0] + (yy - a[1]) * delta[1]) / max(1e-8, delta @ delta), 0, 1)
        distance = np.hypot(xx - a[0] - along * delta[0], yy - a[1] - along * delta[1]) * meters
        region = road_edge[ymin:ymax, xmin:xmax]
        np.minimum(region, distance - radius, out=region)
# 写真素材を重ねる場所・向き・道の縁。川では土道と稲株を描かない。
road_edge[riv] = 10
road_cover = np.clip(0.5 - road_edge / meters, 0, 1)[..., None]
road_color = rgb((151, 127, 91)) * (0.92 + 0.14 * n2 + 0.05 * n3)[..., None]
img = img * (1 - road_cover) + road_color * road_cover
field_cover = w_field * kind_detail
field_cover[riv] = 0
# R=水面(0) / 陸(0.15)〜田(1)、G=田では田の向き・田でなければ森の濃さ、B=道の縁からの距離(-4〜10m)
mask = np.stack((np.where(riv, 0, 0.15 + 0.85 * field_cover), np.where(field_cover > 0.05, angle, w_forest),
                 (road_edge + 4) / 14), axis=2)

def encoded_image(image, fmt, **options):
    buf = io.BytesIO()
    image.save(buf, fmt, **options)
    mime = 'jpeg' if fmt == 'JPEG' else 'png'
    return 'data:image/' + mime + ';base64,' + base64.b64encode(buf.getvalue()).decode()

pil = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8))
if os.environ.get('OUT'): pil.save(os.path.join(OUT, 'ground_preview.jpg'), quality=85)
# 道の距離を正確に保つため、最終出力は原寸のまま可逆圧縮する。
mask_img = Image.fromarray(np.round(np.clip(mask, 0, 1) * 255).astype(np.uint8))
# 畦の符号付き距離(±8m)を RGB に入れる。田でない場所は畦なし(+8m)。描画側は3つの絶対値の最小を畦までの距離とする。
from scipy.ndimage import binary_dilation
levee_f = np.where((binary_dilation(is_field, iterations=2) & ~riv & (river_dist > 6))[..., None], levee_f, 8.0)  # 外周の畦も、外側の半分まで描く
levee_img = Image.fromarray(np.round(np.clip((levee_f + 8) / 16, 0, 1) * 255).astype(np.uint8), mode='RGB')
with open(os.path.join(OUT, 'ground.js'), 'w', encoding='utf-8') as f:
    f.write('window.GROUND_JPG=' + json.dumps(encoded_image(pil, 'JPEG', quality=85)) + ';\n')
    f.write('window.GROUND_MASK=' + json.dumps(encoded_image(mask_img, 'PNG')) + ';\n')
    f.write('window.GROUND_LEVEE=' + json.dumps(encoded_image(levee_img, 'PNG', optimize=True)) + ';\n')
    # 川岸までの符号付き距離(±12m、水中が負)
    water_img = Image.fromarray(np.round((water_sd + 12) / 24 * 255).astype(np.uint8), mode='L')
    f.write('window.GROUND_WATER=' + json.dumps(encoded_image(water_img, 'PNG', optimize=True)) + ';\n')
print(OW, OH)
