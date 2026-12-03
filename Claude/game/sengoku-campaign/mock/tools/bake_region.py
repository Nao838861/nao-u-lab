"""広域図（東海と周辺）の地形図と国のラスタを焼く。
  - 地形: 国土地理院 DEM10B z10 から段彩と陰影。
  - 国: 現在の都府県境（dataofjapan/land japan.geojson）を旧国へ手で分けた概形。境は概略。
出力: data/region.js（window.REGION = {meta, relief, labels, provinces}）
"""
import base64, io, json, math, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import gaussian_filter, distance_transform_edt, label as cc_label, binary_dilation
from gsi_dem import Dem

HERE = os.path.dirname(os.path.abspath(__file__))
D = os.path.join(HERE, '..', 'data')
W_, E_, S_, N_ = 135.70, 139.00, 34.20, 36.30
PX = 1500
MLAT = (S_ + N_) / 2
KX = 111320 * math.cos(math.radians(MLAT))
PH = int(round(PX * (N_ - S_) * 110940 / ((E_ - W_) * KX)))
print('size', PX, PH)
lon = W_ + (np.arange(PX) + .5) / PX * (E_ - W_)
lat = N_ - (np.arange(PH) + .5) / PH * (N_ - S_)
LON, LAT = np.meshgrid(lon, lat)
dem = Dem(10, W_ - .02, S_ - .02, E_ + .02, N_ + .02)
h = dem.sample(LON, LAT).astype(np.float32)
sea = np.isnan(h)
h[sea] = 0
# 小さな穴（ため池など）は陸に戻す
lab, n = cc_label(sea)
sizes = np.bincount(lab.ravel())
sea = sea & (sizes[lab] > 400)


def lake(seed_lon, seed_lat, tol):
    j = int((N_ - seed_lat) / (N_ - S_) * PH); i = int((seed_lon - W_) / (E_ - W_) * PX)
    level = h[j, i]
    m = np.abs(h - level) < tol
    lb, _ = cc_label(m)
    return lb == lb[j, i]


water_lake = lake(136.08, 35.25, 0.8) | lake(136.17, 35.36, 0.8) | lake(138.09, 36.05, 0.7)
hamana = lake(137.585, 34.75, 0.9) & (LON > 137.5) & (LON < 137.65) & (LAT > 34.68) & (LAT < 34.82)
water_lake |= hamana
water = sea | water_lake

# 1560年頃の伊勢湾奥：海抜0m地帯（江戸期以降の干拓地）は海として描く
from scipy.ndimage import binary_opening, binary_closing
bay = (LON > 136.62) & (LON < 136.97) & (LAT > 34.98) & (LAT < 35.14) & (h < 1.0)
bay = (gaussian_filter(bay.astype(np.float32), 4) > 0.55) & (LAT < 35.13)
water |= bay

# ───── 国 ─────
gj = json.load(open(os.path.join(HERE, '_cache', 'japan.geojson'), encoding='utf-8'))
PROV = [  # id, 名前, 収録
    ('owari', '尾張', 1), ('mino', '美濃', 1), ('mikawa', '三河', 1), ('totomi', '遠江', 1), ('suruga', '駿河', 1),
    ('ise', '伊勢', 1), ('omi', '近江', 1),
    ('hida', '飛騨', 0), ('shinano', '信濃', 0), ('iga', '伊賀', 0), ('shima', '志摩', 0), ('echizen', '越前', 0),
    ('wakasa', '若狭', 0), ('yamashiro', '山城', 0), ('yamato', '大和', 0), ('kii', '紀伊', 0), ('izu', '伊豆', 0),
    ('kai', '甲斐', 0), ('kaga', '加賀', 0), ('ecchu', '越中', 0), ('tanba', '丹波', 0), ('settsu', '摂津', 0),
    ('sagami', '相模', 0), ('kawachi', '河内', 0),
]
PID = {p[0]: i + 1 for i, p in enumerate(PROV)}
pref = np.zeros((PH, PX), np.int16)
names = {}
for k, f in enumerate(gj['features']):
    names[k + 1] = f['properties']['nam_ja']
    img = Image.new('I', (PX, PH), 0)
    dr = ImageDraw.Draw(img)
    g = f['geometry']
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    for poly in polys:
        for ri, ring in enumerate(poly):
            pts = [((x - W_) / (E_ - W_) * PX, (N_ - y) / (N_ - S_) * PH) for x, y in ring]
            if len(pts) > 2:
                dr.polygon(pts, fill=(k + 1) if ri == 0 else 0)
    a = np.array(img)
    pref[a > 0] = a[a > 0]
# 海岸の食い違いは最寄りの県で埋める
land = ~water
miss = land & (pref == 0)
idx = distance_transform_edt(pref == 0, return_distances=False, return_indices=True)
pref = pref[idx[0], idx[1]]
pref[water] = 0


def interp(line, v):
    a = np.array(line)
    return np.interp(v, a[:, 0], a[:, 1])


label = np.zeros((PH, PX), np.uint8)
inv = {v: k for k, v in names.items()}


def P(name):
    return pref == inv[name]


def inpoly(poly):
    img = Image.new('L', (PX, PH), 0)
    ImageDraw.Draw(img).polygon([((x - W_) / (E_ - W_) * PX, (N_ - y) / (N_ - S_) * PH) for x, y in poly], fill=255)
    return np.array(img) > 0


# 愛知：尾張 / 三河（境川から瀬戸の東へ）
om = [(34.5, 136.965), (34.95, 136.975), (35.0, 136.99), (35.05, 137.015), (35.10, 137.055), (35.15, 137.09), (35.20, 137.13), (35.25, 137.17), (35.45, 137.27)]
a = P('愛知県')
mikawa_side = LON > interp(om, LAT)
label[a & ~mikawa_side] = PID['owari']; label[a & mikawa_side] = PID['mikawa']
# 岐阜：美濃 / 飛騨
mh = [(136.2, 36.0), (136.75, 36.0), (136.9, 35.95), (137.05, 35.83), (137.15, 35.72), (137.25, 35.68), (137.4, 35.72), (137.6, 35.85), (137.8, 35.9)]
a = P('岐阜県')
hida_side = LAT > interp(mh, LON)
label[a & ~hida_side] = PID['mino']; label[a & hida_side] = PID['hida']
# 三重：伊勢・伊賀・志摩・紀伊
a = P('三重県')
label[a] = PID['ise']
label[a & inpoly([(136.0, 34.95), (136.2, 34.96), (136.27, 34.82), (136.24, 34.68), (136.2, 34.53), (136.05, 34.53), (135.97, 34.68)])] = PID['iga']
label[a & inpoly([(136.76, 34.56), (137.05, 34.56), (137.05, 34.15), (136.66, 34.15), (136.72, 34.38)])] = PID['shima']
label[a & (LAT < 34.27) & (LON < 136.55)] = PID['kii']
# 静岡：遠江・駿河・伊豆
ts = [(34.5, 138.22), (34.78, 138.23), (34.85, 138.17), (35.0, 138.12), (35.2, 138.08), (35.6, 138.1)]
a = P('静岡県')
east = LON > interp(ts, LAT)
label[a & ~east] = PID['totomi']; label[a & east] = PID['suruga']
label[a & (LON > 138.89) & (LAT < 35.2)] = PID['izu']
label[P('滋賀県')] = PID['omi']
label[P('長野県')] = PID['shinano']
label[P('山梨県')] = PID['kai']
a = P('福井県')
label[a] = PID['echizen']; label[a & (LON < 136.02)] = PID['wakasa']
a = P('京都府')
label[a] = PID['tanba']; label[a & (LAT < 35.08) & (LON > 135.65)] = PID['yamashiro']
label[P('奈良県')] = PID['yamato']
label[P('和歌山県')] = PID['kii']
a = P('大阪府')
label[a] = PID['settsu']; label[a & (LAT < 34.75)] = PID['kawachi']
label[P('兵庫県')] = PID['settsu']
label[P('石川県')] = PID['kaga']
label[P('富山県')] = PID['ecchu']
label[P('神奈川県')] = PID['sagami']
label[water] = 0
# 1560年の湾奥の海に入った分も 0
print('labels', np.unique(label))

# ───── 地形図 ─────
hs = gaussian_filter(h, 0.6)
gy, gx = np.gradient(hs, 200.0)
light = np.array([-0.62, -0.55, 0.56])
light /= np.linalg.norm(light)
nx, ny, nz = -gx * 2.2, gy * 2.2, np.ones_like(gx)
nl = np.sqrt(nx * nx + ny * ny + nz * nz)
shade = (nx * light[0] + ny * light[1] + nz * light[2]) / nl
shade = np.clip(shade, 0, 1)
stops = [(0, (168, 172, 120)), (30, (150, 162, 104)), (120, (122, 142, 86)), (400, (96, 116, 70)), (900, (120, 114, 82)),
         (1600, (146, 132, 104)), (2400, (170, 160, 142)), (3200, (214, 210, 200))]
e = np.array([s[0] for s in stops], np.float32); cols = np.array([s[1] for s in stops], np.float32) / 255
hh = np.clip(hs, 0, 3200)
col = np.stack([np.interp(hh, e, cols[:, c]) for c in range(3)], -1)
rngn = np.random.default_rng(7)
grain = gaussian_filter(rngn.random((PH, PX)).astype(np.float32), 1.2)
col *= (0.82 + 0.38 * shade[..., None]) * (0.96 + 0.08 * grain[..., None])
# 海：岸から沖へ深く
dsea = distance_transform_edt(water) * 0.2  # km
shallow = np.array([96, 140, 150], np.float32) / 255
deep = np.array([40, 74, 96], np.float32) / 255
t = np.clip(dsea / 14, 0, 1)[..., None]
seac = shallow * (1 - t) + deep * t
seac *= (0.96 + 0.06 * grain[..., None])
lakec = np.array([84, 132, 146], np.float32) / 255
col = np.where(water[..., None], seac, col)
col = np.where(water_lake[..., None], lakec, col)
# 岸の明るい縁
coastline = binary_dilation(~water, iterations=1) & water
col[coastline] = col[coastline] * 0.5 + np.array([.92, .9, .82]) * 0.5
img = Image.fromarray((np.clip(col, 0, 1) * 255).astype(np.uint8))
img.save(os.path.join(HERE, '_cache', 'region_preview.jpg'), quality=88)

# 国ごとの重心と隣接
provs = []
for pid, (key, name, playable) in enumerate(PROV, start=1):
    m = label == pid
    if m.sum() < 50:
        continue
    # 内側にいちばん深い点を名前の位置にする
    dt = distance_transform_edt(m)
    j, i = np.unravel_index(np.argmax(dt), dt.shape)
    provs.append(dict(id=key, pid=pid, name=name, playable=bool(playable), lx=int(i), ly=int(j), area=int(m.sum())))
adj = set()
for dy, dx in [(0, 1), (1, 0)]:
    a = label[:PH - dy, :PX - dx]; b = label[dy:, dx:]
    m = (a != b) & (a > 0) & (b > 0)
    for p, q in set(zip(a[m].tolist(), b[m].tolist())):
        adj.add((min(p, q), max(p, q)))
key_of = {pid: k for pid, (k, _, _) in enumerate(PROV, start=1)}
for p in provs:
    p['adj'] = sorted(key_of[b] if a == p['pid'] else key_of[a] for a, b in adj if p['pid'] in (a, b))


def url(im, fmt, **o):
    buf = io.BytesIO(); im.save(buf, fmt, **o)
    return 'data:image/' + ('jpeg' if fmt == 'JPEG' else 'png') + ';base64,' + base64.b64encode(buf.getvalue()).decode()


meta = dict(west=W_, east=E_, south=S_, north=N_, w=PX, h=PH, source='国土地理院 標高タイル DEM10B z10 / 国境は都府県境から分けた概形')
out = dict(meta=meta, provinces=provs, relief=url(img, 'JPEG', quality=88), labels=url(Image.fromarray(label), 'PNG', optimize=True))
with open(os.path.join(D, 'region.js'), 'w', encoding='utf-8') as f:
    f.write('window.REGION=' + json.dumps(out, ensure_ascii=False) + ';\n')
print([(p['name'], p['adj']) for p in provs if p['playable']])
print('size', os.path.getsize(os.path.join(D, 'region.js')) // 1024, 'KB')
