"""今の地図（data/ground.js、dem.js、trees.js）を一切変えずに、その外側を作って data/outer.js に書く。

  継ぎ足し … 南へ 2,650m。今の地図と同じ細かさ（標高 15.6m、地表 2.6m/画素）。田の区画・道・川は境をまたいで続く
  遠景     … 21km 四方の色（10.4m/画素）と、110km 四方までの標高（47m から 1.5km までの四段）。すべて実際の地形
  木       … 継ぎ足しと、まわり 1km に木を立てる場所

標高は国土地理院の標高タイルの手元の控えだけを使う（z14、z12、z10）。新しく取りに行かない。
使い方: SRC=<元の版の data> CACHE=<元の版の tools/_cache> python tools/bake_outer.py
地表の作り方は bake_ground.py と同じ式。bake_ground.py を焼き直したら、こちらも焼き直す。
"""
import base64, heapq, io, json, math, os, re
import numpy as np
from numba import njit
from PIL import Image, ImageFilter
from scipy.ndimage import binary_dilation, distance_transform_edt, gaussian_filter
from scipy.spatial import cKDTree
from skimage.graph import route_through_array

Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__))
D = os.environ.get('SRC') or os.path.join(HERE, '..', '..', 'sekigahara', 'data')
CACHE = os.environ.get('CACHE') or os.path.join(HERE, '..', '..', 'sekigahara', 'tools', '_cache')
SITE = os.path.join(HERE, '..', 'site', 'data')
OUT = os.environ.get('OUT') or SITE
m = json.load(open(os.path.join(D, 'dem.json'), encoding='utf-8'))
geo = json.load(open(os.path.join(D, 'geo.json'), encoding='utf-8'))
W, H, SX, SY = m['width'], m['height'], m['meters_x'], m['meters_y']
cell, dy_m, S = SX / W, SY / H, 3
OW, OH, ROWS = W * S, H * S, 1024          # ROWS: 南へ継ぎ足す地表の行数
DWH, DHH, DADD = W // 2, H // 2, 170       # 描画用の標高の格子と、継ぎ足す行数（格子の間隔は今と同じ）
FX, FY, FN, FS = -2084, -2300, 2048, 4     # 遠景の色：左上（地表の画素）、一辺の画素数、1画素の大きさ
X0, Y0 = 20, 242                           # z14 のタイル 14401/6467 の左上から見た、今の地図の左上


# ───────── 標高 ─────────
@njit(cache=True)
def rs(A, oy, ox, ry, rx, y0, h, x0, w):
    """格子 A[添字-oy, 添字-ox] を c=(o+.5)*r-.5 の位置で引く（PIL の BICUBIC の拡大と同じ核）"""
    def k(t):
        t = abs(t)
        return 1.5 * t * t * t - 2.5 * t * t + 1 if t < 1 else (-.5 * t * t * t + 2.5 * t * t - 4 * t + 2 if t < 2 else 0.)
    Hh, Ww = A.shape
    out = np.empty((h, w), np.float32)
    for j in range(h):
        c = (y0 + j + .5) * ry - .5; b = math.floor(c); wy = [k(c - b - q) for q in (-1, 0, 1, 2)]
        for i in range(w):
            d = (x0 + i + .5) * rx - .5; a = math.floor(d); s = 0.
            for q in range(4):
                yy = min(Hh - 1, max(0, b - 1 + q - oy)); r = 0.
                for p in range(4):
                    r += A[yy, min(Ww - 1, max(0, a - 1 + p - ox))] * k(d - a - (p - 1))
                s += r * wy[q]
            out[j, i] = s
    return out


def png(z, xs, ys):
    o = np.zeros((len(ys) * 256, len(xs) * 256))
    for j, ty in enumerate(ys):
        for i, tx in enumerate(xs):
            p = os.path.join(CACHE, 'card_relief', f'{z}_{tx}_{ty}.png')
            if not os.path.exists(p):
                print('手元に無いタイル（0m とする）', z, tx, ty); continue
            q = np.array(Image.open(p).convert('RGB'), dtype=np.int64)
            c = q[..., 0] * 65536 + q[..., 1] * 256 + q[..., 2]
            d = np.where(c >= 2**23, c - 2**24, c) * .01; d[c == 2**23] = 0
            o[j * 256:j * 256 + 256, i * 256:i * 256 + 256] = d
    return o


z14 = np.zeros((1280, 1536))
for ty in range(5):
    for tx in range(6):
        rows = open(os.path.join(CACHE, f'14_{14401 + tx}_{6467 + ty}.txt'), encoding='utf-8').read().split()
        z14[ty * 256:ty * 256 + 256, tx * 256:tx * 256 + 256] = [[0. if v == 'e' else float(v) for v in l.split(',')] for l in rows]
z12, z10 = png(12, range(3599, 3604), range(1616, 1619)), png(10, range(896, 903), range(403, 408))
# 今の地図の左上を原点とする、z14 の画素（約7.8m）の標高。z14 の範囲の外は z12（約31m）を滑らかに引き伸ばす
BX, BY, BW, BH = -700, -772, 2744, 2744
big = rs(z12, 0, 0, .25, .25, BY - (1616 * 1024 - (6467 * 256 + Y0)), BH, BX - (3599 * 1024 - (14401 * 256 + X0)), BW).astype(np.float64)
e = np.minimum(np.minimum(np.arange(1536) + 1, np.arange(1536)[::-1] + 1)[None], np.minimum(np.arange(1280) + 1, np.arange(1280)[::-1] + 1)[:, None])
k14 = np.clip(e / 10, 0, 1); sl = (slice(-Y0 - BY, -Y0 - BY + 1280), slice(-X0 - BX, -X0 - BX + 1536))
big[sl] = big[sl] * (1 - k14) + z14 * k14
base_dem = np.frombuffer(open(os.path.join(D, 'dem.bin'), 'rb').read(), dtype='<u2').reshape(H, W) / 10
big[-BY:-BY + H, -BX:-BX + W] = base_dem
big = np.maximum(big, 0)


def at_px(py, px):
    """z14 の画素の位置での標高（双一次）"""
    a, b = np.clip(px - BX, 0, BW - 1.001), np.clip(py - BY, 0, BH - 1.001)
    i, j = np.floor(a).astype(int), np.floor(b).astype(int); u, v = a - i, b - j
    return (big[j, i] * (1 - u) + big[j, i + 1] * u) * (1 - v) + (big[j + 1, i] * (1 - u) + big[j + 1, i + 1] * u) * v


# ───────── 流路 ─────────
@njit(cache=True)
def flow(dem):
    """窪地を埋めて D8 で流し、上流域の画素数と流れる先を返す（bake_ground.py と同じ約束）"""
    Hh, Ww = dem.shape; f = dem.copy(); seen = np.zeros((Hh, Ww), np.bool_); pq = [(0., 0, 0)]; pq.pop()
    for y in range(Hh):
        for x in range(Ww):
            if y in (0, Hh - 1) or x in (0, Ww - 1): heapq.heappush(pq, (f[y, x], y, x)); seen[y, x] = True
    while pq:
        z, y, x = heapq.heappop(pq)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                a, b = y + dy, x + dx
                if 0 <= a < Hh and 0 <= b < Ww and not seen[a, b]:
                    seen[a, b] = True
                    if f[a, b] <= z: f[a, b] = z + .002
                    heapq.heappush(pq, (f[a, b], a, b))
    to = np.full(Hh * Ww, -1, np.int64)
    for y in range(Hh):
        for x in range(Ww):
            best = 0.
            for dy, dx in ((-1, -1), (-1, 0), (-1, 1), (0, -1), (0, 1), (1, -1), (1, 0), (1, 1)):
                a, b = y + dy, x + dx
                if 0 <= a < Hh and 0 <= b < Ww:
                    d = (f[y, x] - f[a, b]) / math.hypot(dy, dx)
                    if d > best: best = d; to[y * Ww + x] = a * Ww + b
    acc = np.ones(Hh * Ww); order = np.argsort(f.ravel())[::-1]
    for i in order:
        if to[i] >= 0: acc[to[i]] += acc[i]
    return acc, to


acc, to = flow(big)
baseacc, _ = flow(base_dem.astype(np.float64))
river = (acc > 14000).reshape(BH, BW); inside = np.zeros((BH, BW), bool); inside[-BY:-BY + H, -BX:-BX + W] = True
own = np.zeros((BH, BW), bool); own[-BY:-BY + H, -BX:-BX + W] = baseacc.reshape(H, W) > 14000
# 今の地図の中へ流れ込むのに、中では川になっていない筋は、外側でも川にしない（境で切れて見えるため）
near = binary_dilation(own, iterations=6); bad = np.zeros(BH * BW, bool); order = np.argsort(acc)[::-1]; fr = river.ravel(); ins = inside.ravel(); nr = near.ravel()
for i in order:
    if not fr[i]: break
    t = to[i]
    if t >= 0 and not ins[i] and (bad[t] and not ins[t] or ins[t] and not nr[t]): bad[i] = True
print('途切れる筋を外した画素', int(bad.sum()), '川の画素', int((river & ~inside).sum()))
river &= ~bad.reshape(BH, BW); allriver = np.where(inside, own, river)
river_dist_c = distance_transform_edt(~allriver, sampling=(dy_m, cell))

ry, rx = np.nonzero(river); rid = -np.ones(BH * BW, np.int64); rid[ry * BW + rx] = np.arange(len(ry))
pts = np.column_stack(((rx + BX + .5) * cell, (ry + BY + .5) * dy_m)); down = to[ry * BW + rx]; dn = np.where(down >= 0, rid[np.maximum(down, 0)], -1)
upc = np.bincount(dn[dn >= 0], minlength=len(ry)); up1 = -np.ones(len(ry), np.int64); up1[dn[dn >= 0]] = np.nonzero(dn >= 0)[0]
for _ in range(10):
    ok = (dn >= 0) & (upc == 1); nxt = pts.copy(); nxt[ok] = .5 * pts[ok] + .25 * (pts[dn[ok]] + pts[up1[ok]]); pts = nxt
half_w = np.clip(1.5 + 1.2 * np.log2(acc[ry * BW + rx] / 14000), 1.5, 5.)
sp, sw = [], []
for i in np.nonzero(dn >= 0)[0]:
    a, b = pts[i], pts[dn[i]]; n = max(2, int(np.hypot(*(b - a)) / .5) + 1); t = np.linspace(0, 1, n, endpoint=False)[:, None]
    sp.append(a + (b - a) * t); sw.append(half_w[i] + (half_w[dn[i]] - half_w[i]) * t[:, 0])
sp, sw = np.concatenate(sp), np.concatenate(sw); rtree = cKDTree(sp)

# ───────── 道の続き ─────────
# 緩い所を選んで谷をたどる。行き先だけを与える（一之瀬から上石津へ／赤坂へ／柏原へ／春照へ）
pxof = lambda p: ((p[0] - m['west']) / (m['east'] - m['west']) * (OW - 1), (m['north'] - p[1]) / (m['north'] - m['south']) * (OH - 1))
gy, gx = np.gradient(gaussian_filter(big, 1.5), dy_m, cell); slope_c = np.hypot(gx, gy)
cost = (1 + (slope_c * 22) ** 2 + 6 * np.exp(-(river_dist_c / 14) ** 2))[::2, ::2].copy()
cost[inside[::2, ::2]] = 1e4
roads = []
for name, goals in {'伊勢街道': [(440, 1560), (420, 1900)], '中山道': [(1500, 250), (1700, 180), (1980, 150)], '北国脇往還': [(-180, 40), (-480, -60)]}.items():
    r = next(r for r in geo['roads'] if r['name'] == name); P = [pxof(p) for p in r['pts']]; roads.append((r['width_m'], P)); a = P[-1]; line = [a]
    for g in goals:
        A = (int((line[-1][1] / 3 - BY) / 2), int((line[-1][0] / 3 - BX) / 2)); B = (int((g[1] - BY) / 2), int((g[0] - BX) / 2))
        q = np.array(route_through_array(cost, A, B, fully_connected=True, geometric=True)[0], float) * 2 + (BY, BX)
        q = np.column_stack((gaussian_filter(q[:, 1], 3, mode='nearest'), gaussian_filter(q[:, 0], 3, mode='nearest'))) * 3
        line += [tuple(p) for p in q[2::3]] + [tuple(q[-1])]
    roads.append((r['width_m'], line)); print(name, '続き', len(line))
r = next(r for r in geo['roads'] if r['name'] == '中山道'); P = [pxof(p) for p in r['pts']]; line = [P[0]]
for g in [(-190, 560), (-480, 700)]:
    A = (int((line[-1][1] / 3 - BY) / 2), int((line[-1][0] / 3 - BX) / 2)); B = (int((g[1] - BY) / 2), int((g[0] - BX) / 2))
    q = np.array(route_through_array(cost, A, B, fully_connected=True, geometric=True)[0], float) * 2 + (BY, BX)
    q = np.column_stack((gaussian_filter(q[:, 1], 3, mode='nearest'), gaussian_filter(q[:, 0], 3, mode='nearest'))) * 3; line += [tuple(p) for p in q[2::3]]
roads.append((r['width_m'], line))

# ───────── むら（今の地図の乱数の格子をそのまま使い、外側へ足す） ─────────
class Noise:
    def __init__(s, scale, seed):
        n = (OH // scale + 2, OW // scale + 2); a = np.random.default_rng(seed).random(n).astype(np.float32); p = int(6400 / scale) + 6
        s.o = -p; s.A = np.random.default_rng(seed + 9000).random((n[0] + 2 * p, n[1] + 2 * p)).astype(np.float32); s.A[p:p + n[0], p:p + n[1]] = a
        s.r = (n[0] / (OH + scale), n[1] / (OW + scale)); s.scale = scale
        # 今の絵は端で核が切れているので、境の一行だけ差を測っておき、継ぎ足しの側でなじませる
        org = np.array(Image.fromarray(a, mode='F').resize((OW + scale, OH + scale), Image.BICUBIC))[:OH, :OW]
        s.d = org[OH - 1] - s.raw(OH - 1, 1, 0, OW)[0]; print('むら', scale, '内側の差', float(abs(org[scale * 3:-scale * 3, scale * 3:-scale * 3] - s.raw(scale * 3, OH - scale * 6, scale * 3, OW - scale * 6)).max()))
    def raw(s, y0, h, x0, w): return rs(s.A, s.o, s.o, s.r[0], s.r[1], y0, h, x0, w)
    def __call__(s, y0, h, x0, w):
        o = s.raw(y0, h, x0, w); k = np.clip(1 - np.abs(np.arange(y0, y0 + h) - OH) / (s.scale * 1.5), 0, 1); a, b = max(0, x0), min(OW, x0 + w)
        if k.max() > 0 and b > a: o[:, a - x0:b - x0] += k[:, None] * s.d[a:b]
        return o
N1, N2, N3, NP = Noise(40, 1), Noise(9, 2), Noise(3, 3), Noise(104, 41)

# ───────── 田の区画（今の種と番号をそのまま使い、外側の種を後ろへ足す） ─────────
dx = cell / S; SPC = 190; rng = np.random.default_rng(1600); r2 = np.random.default_rng(1601)
ny0, nx0 = int(OH * dx / SPC) + 3, int(OW * dx / SPC) + 3
sy, sx = np.mgrid[-1:ny0 - 1, -1:nx0 - 1]; seeds = np.column_stack((sx.ravel(), sy.ravel())) * SPC; seeds = seeds + rng.uniform(-.45, .45, seeds.shape) * SPC
n0 = len(seeds); directions, widths, lengths = rng.uniform(-.92, 1.12, n0), rng.uniform(16, 42, n0), rng.uniform(26, 96, n0)
gx0, gy0, gx1, gy1 = [int(math.floor(v * dx / SPC)) for v in (FX, FY, FX + FN * FS, FY + FN * FS)]
sy, sx = np.mgrid[gy0 - 1:gy1 + 2, gx0 - 1:gx1 + 2]; new = ~((sy >= -1) & (sy < ny0 - 1) & (sx >= -1) & (sx < nx0 - 1)); more = np.column_stack((sx[new], sy[new])) * SPC
more = more + r2.uniform(-.45, .45, more.shape) * SPC; n1_ = len(more)
seeds = np.concatenate((seeds, more)); directions = np.concatenate((directions, r2.uniform(-.92, 1.12, n1_))); widths = np.concatenate((widths, r2.uniform(16, 42, n1_))); lengths = np.concatenate((lengths, r2.uniform(26, 96, n1_)))
tree = cKDTree(seeds); nreg = len(seeds)
split_of = lambda s: (s * 37 % 100) < 38
merged_of = lambda s, k: ((s * 71 + k * 113) % 97) < 30
J, PL = 900, 1000
js_ = np.arange(-J, J + 1, dtype=np.int64); mm = 1 + split_of((js_[None] * 7919 + np.arange(nreg, dtype=np.int64)[:, None] * 241) % 1009)
strip_par = np.concatenate((np.zeros((nreg, 1), np.int64), np.cumsum(mm, axis=1)[:, :-1]), axis=1) % 2
ps = np.arange(-PL, PL + 1, dtype=np.int64); sa = np.arange(1009 + 503, dtype=np.int64)[:, None]
plot_par = np.cumsum(~((ps % 2 == 1)[None] & merged_of(sa, (ps - 1) // 2)), axis=1) % 2


def parcels(y0, h, x0, w, n1, n2):
    x = np.arange(x0, x0 + w)[None] * dx + (n1 - .5) * 13; y = np.arange(y0, y0 + h)[:, None] * dx + (n2 - .5) * 3 + (n1 - .5) * 15
    dist, ids = tree.query(np.stack((x, y), axis=-1), k=2, workers=4); region = ids[..., 0]; a = directions[region]
    u, v = x * np.cos(a) + y * np.sin(a), -x * np.sin(a) + y * np.cos(a); width = widths[region]; strip = np.floor(v / width).astype(np.int64)
    seed = (strip * 7919 + region * 241) % 1009; lv = v - strip * width; split = split_of(seed); half = split & (lv > width / 2)
    dv = np.minimum(lv, width - lv); dv = np.where(split, np.minimum(dv, abs(lv - width / 2)), dv); sv = 1 - 2 * ((strip_par[region, np.clip(strip + J, 0, 2 * J)] + half) % 2)
    seed = seed + half * 503; length = lengths[region] * (.55 + .9 * (seed * 193 % 997) / 997); along = u + (seed * 181 % 127); plot = np.floor(along / length).astype(np.int64); frac = along / length - plot
    k = plot // 2; merged = merged_of(seed, k); pid = np.where(merged, k * 2, plot); crop = ((seed * 59 + pid * 139) % 251) / 250
    left, right = ~((plot % 2 == 1) & merged_of(seed, (plot - 1) // 2)), ~((plot % 2 == 0) & merged)
    du = np.minimum(np.where(left, frac, frac + 1), np.where(right, 1 - frac, 2 - frac)) * length; su = 1 - 2 * plot_par[seed, np.clip(plot + PL, 0, 2 * PL)]
    sr = np.where(ids[..., 0] < ids[..., 1], 1, -1); f = np.stack((sv * dv, su * du, sr * (dist[..., 1] - dist[..., 0]) * .5), axis=-1).astype(np.float32)
    uid = ((region.astype(np.int64) * 40000 + strip + 20000) * 2 + half) * 40000 + pid + 20000
    return (a + 1) / 2.2, crop, f, uid


rgb = lambda c: np.array(c, np.float32) / 255
grass, grass2, cedar, broad, autumn, autumn2, water = map(rgb, ((150, 140, 88), (122, 122, 72), (38, 56, 34), (72, 84, 44), (128, 92, 44), (140, 70, 40), (70, 92, 96)))
kinds = [(.40, (172, 146, 90), 1.), (.54, (188, 158, 74), .85), (.66, (138, 112, 78), .55), (.80, (150, 126, 80), .9), (.90, (128, 122, 80), .35), (1.01, (116, 110, 76), .45)]
ll2c = lambda lo, la: ((lo - m['west']) / (m['east'] - m['west']) * (W - 1), (m['north'] - la) / (m['north'] - m['south']) * (H - 1))
cyy, cxx = np.mgrid[BY:BY + BH, BX:BX + BW]; vd = np.full((BH, BW), np.inf, np.float32)
VIL = [ll2c(v['lon'], v['lat']) for v in geo['villages']]
for vx, vy in VIL: np.minimum(vd, np.hypot((cxx - vx) * cell, (cyy - vy) * dy_m), out=vd)
# 今の地図の外の里（描画では家を建てない。耕地のまとまりだけに使う）：一之瀬、上石津、赤坂、昼飯、青墓、柏原、春照、養老の麓
near_c = vd.copy()
for vx, vy in ((640, 985), (460, 1560), (420, 1800), (1560, 270), (1500, 60), (1700, 420), (1500, 620), (1700, 900), (1560, 1200), (1800, 1500), (1900, 200), (-430, 700), (-560, 300), (-420, 60)): np.minimum(near_c, np.hypot((cxx - vx) * cell, (cyy - vy) * dy_m), out=near_c)
ox_, oy_ = ll2c(136.4585, 35.3655); valley_c = np.exp(-((cxx - ox_) * cell / 440)**2 - ((cyy - oy_) * dy_m / 320)**2)
upc_ = lambda A, y0, h, x0, w: rs(A, BY, BX, 1 / 3, 1 / 3, y0, h, x0, w)
decided = {}


def ground(y0, h, x0, w, levee=True):
    """地表の画素 [x0,x0+w)×[y0,y0+h) を作る。bake_ground.py と同じ式"""
    P = 3; Y, HH, X, WW = y0 - P, h + 2 * P, x0 - P, w + 2 * P
    hh = upc_(big, Y, HH, X, WW); gy, gx = np.gradient(hh, cell / S); slope = np.hypot(gx, gy)
    n1, n2, n3, np_ = (n(Y, HH, X, WW) for n in (N1, N2, N3, NP)); angle, crop, lev, uid = parcels(Y, HH, X, WW, n1, n2)
    pf = np.zeros(hh.shape + (3,), np.float32); kd = np.zeros_like(hh); lo = 0.
    for hi, col, det in kinds: q = (crop >= lo) & (crop < hi); pf[q] = rgb(col); kd[q] = det; lo = hi
    pf *= (.92 + .16 * ((crop * 997) % 1) * 1).astype(np.float32)[..., None] * (.89 + .13 * n1 + .10 * n2)[..., None]
    gr = (grass * (1 - n1[..., None]) + grass2 * n1[..., None]) * (.89 + .15 * n2 + .08 * n3)[..., None]
    mix = np.clip((n2 - .35) * 3, 0, 1)[..., None]; fo = cedar * (1 - mix) + broad * mix
    aut = .35 * np.clip((n3 - .82) * 6, 0, 1)[..., None] * np.clip((n1 - .3) * 3, 0, 1)[..., None]
    fo = fo * (1 - aut) + (autumn * (n2[..., None] > .5) + autumn2 * (n2[..., None] <= .5)) * aut; fo = fo * (.7 + .5 * n3[..., None])
    rd, vdu, nvu = np.maximum(0, upc_(river_dist_c, Y, HH, X, WW)), upc_(np.minimum(vd, 3e4), Y, HH, X, WW), upc_(np.minimum(near_c, 3e4), Y, HH, X, WW)
    cult = np.clip((np_ * .74 + n1 * .26 + .25 * np.clip(1 - nvu / 1250, 0, 1) - .41) / .19, 0, 1); cult = np.maximum(cult, upc_(valley_c, Y, HH, X, WW) * np.clip(1 - rd / 420, 0, 1))
    shore = np.clip((rd - (5 + 14 * n1)) / (11 + 14 * n2), 0, 1); yards = np.clip((vdu - 22) / 32, 0, 1)
    wf = np.clip((.10 - slope) / .05, 0, 1) * np.clip((175 - hh) / 25, 0, 1) * np.clip((n1 - .08) * 6, 0, 1) * cult * shore * yards
    ids, inv = np.unique(uid, return_inverse=True); inv = inv.reshape(uid.shape); mean = np.bincount(inv.ravel(), wf.ravel()) / np.bincount(inv.ravel())
    yes = np.array([decided.get(int(i), v > .40) for i, v in zip(ids, mean)])
    wood0 = np.clip((slope - .16) / .12 + (n1 - .5) * 1.2, 0, 1); fld = yes[inv] & (shore * yards > .5) & (wood0 * (1 - wf) < .3)
    wf = np.array(Image.fromarray((fld * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.6)), np.float32) / 255; wo = wood0 * (1 - wf); wg = np.clip(1 - wf - wo, 0, 1)
    bk = ((1 - shore) * np.clip((n1 - .28) * 2, 0, 1))[..., None]; gr = gr * (1 - bk) + rgb((156, 144, 116)) * bk
    img = pf * wf[..., None] + fo * wo[..., None] + gr * wg[..., None]
    q = np.stack(np.meshgrid((np.arange(X, X + WW) + .5) * cell / S, (np.arange(Y, Y + HH) + .5) * dy_m / S), axis=-1).reshape(-1, 2); d, k = rtree.query(q, distance_upper_bound=20, workers=4)
    sd = np.full(len(q), 12., np.float32); hit = np.isfinite(d); sd[hit] = d[hit] - sw[k[hit]]; sd = np.clip(sd, -12, 12).reshape(HH, WW); riv = sd < 0; bank = (sd < 3) & ~riv
    img[bank] = img[bank] * .7 + rgb((90, 100, 60)) * .3; img[riv] = water; img = img * np.clip(.75 + (-gx * .6 + gy * .4) * .6, .55, 1.15)[..., None]
    mt = cell / S; re_ = np.full((HH, WW), 10., np.float32)
    for wid, L in roads:
        L = np.array(L) - (X, Y); rad = wid / 2; mg = int(np.ceil((rad + 10) / mt)) + 1
        for a, b in zip(L, L[1:]):
            lo_, hi_ = np.floor(np.minimum(a, b)).astype(int) - mg, np.ceil(np.maximum(a, b)).astype(int) + mg + 1; x1, y1 = np.maximum(0, lo_); x2, y2 = np.minimum([WW, HH], hi_)
            if x2 <= x1 or y2 <= y1: continue
            yy, xx = np.mgrid[y1:y2, x1:x2]; dl = b - a; al = np.clip(((xx - a[0]) * dl[0] + (yy - a[1]) * dl[1]) / max(1e-8, dl @ dl), 0, 1)
            r = re_[y1:y2, x1:x2]; np.minimum(r, np.hypot(xx - a[0] - al * dl[0], yy - a[1] - al * dl[1]) * mt - rad, out=r)
    re_[riv] = 10; rc = np.clip(.5 - re_ / mt, 0, 1)[..., None]; img = img * (1 - rc) + rgb((151, 127, 91)) * (.92 + .14 * n2 + .05 * n3)[..., None] * rc
    fc = wf * kd; fc[riv] = 0; mask = np.stack((np.where(riv, 0, .15 + .85 * fc), np.where(fc > .05, angle, wo), (re_ + 4) / 14), axis=2)
    lev = np.where((binary_dilation(fld, iterations=2) & ~riv & (rd > 6))[..., None], lev, 8.) if levee else None
    c = (slice(P, -P), slice(P, -P)); return [None if v is None else v[c] for v in (np.clip(img, 0, 1), mask, lev, sd, wo * (~riv) * (re_ > 1.5), fld, uid, wf)]


def grab(name, text): return Image.open(io.BytesIO(base64.b64decode(re.search(r'window\.' + name + r'="data:image/\w+;base64,([^"]+)"', text).group(1))))
def enc(im, fmt, **o):
    b = io.BytesIO(); im.save(b, fmt, **o); print(' ', fmt, im.size, len(b.getvalue()) // 1024, 'KB'); return 'data:image/' + fmt.lower() + ';base64,' + base64.b64encode(b.getvalue()).decode()
b64 = lambda a: base64.b64encode(a.tobytes()).decode()
u8 = lambda a: np.round(np.clip(a, 0, 1) * 255).astype(np.uint8)

if __name__ == '__main__':
    txt = open(os.path.join(SITE, 'ground.js'), encoding='utf-8').read(); gimg, gmask = np.array(grab('GROUND_JPG', txt).convert('RGB')), np.array(grab('GROUND_MASK', txt).convert('RGB'))
    # 境にかかる区画は、今の地図で田なら田、原なら原のまま続ける
    B = 60; r = ground(OH - B, B, 0, OW); isf = gmask[OH - B:, :, 0] > 60; ids, inv = np.unique(r[6], return_inverse=True); n = np.bincount(inv.ravel()); a = np.bincount(inv.ravel(), isf.ravel()) / n
    decided.update({int(i): bool(v > .5) for i, v, c in zip(ids, a, n) if c > 12})
    r = ground(OH - B, B, 0, OW); print('境の内側での一致：田', float((r[5] == isf).mean()), '色の差（中央値, 95%）', np.percentile(abs(r[0] * 255 - gimg[OH - B:]), [50, 95]), '材質の差', np.percentile(abs(r[1] * 255 - gmask[OH - B:]), [50, 95, 99]))
    img, mask, lev, sd, wo, fld, _, _ = ground(OH, ROWS, 0, OW)
    out = {'rows': ROWS, 'demRows': DADD}
    out['jpg'] = enc(Image.fromarray((img * 255).astype(np.uint8)), 'JPEG', quality=85); out['mask'] = enc(Image.fromarray(u8(mask)), 'PNG', optimize=True)
    out['levee'] = enc(Image.fromarray(u8((lev + 8) / 16)), 'PNG', optimize=True); out['water'] = enc(Image.fromarray(np.round((sd + 12) / 24 * 255).astype(np.uint8)), 'PNG', optimize=True)
    out['trees'] = enc(Image.fromarray((wo > .5)), 'PNG', optimize=True)
    # 遠景の色。A は森の濃さ（.5〜1 に詰める。薄い A は読み出しで色が荒れるため）
    far = np.zeros((FN, FN, 4), np.float32); TB = 256
    for j in range(0, FN, TB):
        for i in range(0, FN, TB):
            x0, y0, s = FX + i * FS, FY + j * FS, TB * FS
            if x0 >= 0 and x0 + s <= OW and y0 >= 0 and y0 + s <= OH: continue
            q = ground(y0, s, x0, s, False); c = np.concatenate((q[0], q[4][..., None]), axis=2); far[j:j + TB, i:i + TB] = c.reshape(TB, FS, TB, FS, 4).mean((1, 3))
        print('遠景', j, flush=True)
    whole = np.concatenate((gimg / 255, img), axis=0); wm = np.concatenate((np.where(gmask[..., 0] < 60, gmask[..., 1] / 255., 0), wo), axis=0); w2 = np.concatenate((whole, wm[..., None]), axis=2)
    jj, ii = np.arange(FN), np.arange(FN); iy, ix = (np.arange(FN * FS) + FY), (np.arange(FN * FS) + FX); full = np.zeros((FN * FS, OW // FS, 4), np.float32); oy = slice(-FY, -FY + OH + ROWS)
    full[oy] = w2.reshape(OH + ROWS, OW // FS, FS, 4).mean(2); cov = np.zeros((FN * FS, 1, 1), np.float32); cov[oy] = 1; f4 = full.reshape(FN, FS, OW // FS, 4).mean(1); c4 = cov.reshape(FN, FS, 1, 1).mean(1); a, b = -FX // FS, -FX // FS + OW // FS
    far[:, a:b] = np.where(c4 > .99, f4, far[:, a:b])
    out['far'] = enc(Image.fromarray(np.dstack((u8(far[..., :3]), np.round(127.5 + far[..., 3] * 127.5).astype(np.uint8))), 'RGBA'), 'WEBP', quality=82, method=6)
    out['farTrees'] = enc(Image.fromarray(far[..., 3] > .5), 'PNG', optimize=True); out['farBox'] = [FX * cell / S - SX / 2, FY * dy_m / S - SY / 2, FN * FS * cell / S, FN * FS * dy_m / S]
    # 標高。世界の x = i*間隔 - SX/2 が、z14 の画素 2i+.5 に当たる（今の地図と同じ約束）
    ii, jj = np.arange(DWH), np.arange(DHH, DHH + DADD); half = lambda j, i: big[np.ix_(j - BY, i - BX)]
    ext = sum(half(2 * jj + a, 2 * ii + b) for a in (0, 1) for b in (0, 1)) / 4; out['dem'] = b64(np.round(ext * 10).astype('<u2'))
    z10ox, z10oy = 896 * 4096 - (14401 * 256 + X0), 403 * 4096 - (6467 * 256 + Y0); out['rings'] = []
    c0 = [0, 0, (DWH - 1) // 3, (DHH + DADD - 1) // 3]; print('内側の格子', c0)
    for step, pad, last in ((3, (30, 31, 30, 31), 0), (6, (55, 55, 55, 55), 0), (24, (36, 37, 36, 36), 1), (96, (20, 20, 20, 20), 1)):  # 間隔（今の格子の何倍か）、左・右・上・下へ足す数
        if step > 3: k = step // prev; assert not any((c0[2] % k, c0[3] % k)); c0 = [0, 0, c0[2] // k, c0[3] // k]; o = (o[0] / k, o[1] / k)
        else: o = (0, 0)
        nx, nz = c0[2] + pad[0] + pad[1] + 1, c0[3] + pad[2] + pad[3] + 1; oi, oj = o[0] - pad[0], o[1] - pad[2]
        px, py = (np.arange(nx) + oi) * step * 2 + .5, (np.arange(nz) + oj) * step * 2 + .5; g = np.meshgrid(py, px, indexing='ij')
        if not last: src = gaussian_filter(big, step * .35) if step > 3 else big; keep, big = big, src; h = at_px(*g); big = keep
        else:
            z = gaussian_filter(z10, step / 24); a, b = np.clip((g[1] + .5 - z10ox) / 16 - .5, 0, z.shape[1] - 1.001), np.clip((g[0] + .5 - z10oy) / 16 - .5, 0, z.shape[0] - 1.001); i, j = a.astype(int), b.astype(int); u, v = a - i, b - j
            h = (z[j, i] * (1 - u) + z[j, i + 1] * u) * (1 - v) + (z[j + 1, i] * (1 - u) + z[j + 1, i + 1] * u) * v
        out['rings'].append({'step': step, 'i0': oi * step, 'j0': oj * step, 'nx': nx, 'nz': nz, 'in': [pad[0], pad[2], pad[0] + c0[2], pad[2] + c0[3]], 'h': b64(np.round(np.maximum(h, 0) * 10).astype('<u2'))})
        print('標高の輪', step, nx, nz, '範囲 m', oi * step * SX / 669 - SX / 2, (oi + nx - 1) * step * SX / 669 - SX / 2, oj * step * SY / 427 - SY / 2, (oj + nz - 1) * step * SY / 427 - SY / 2, '高さ', h.min(), h.max()); prev = step; c0 = [0, 0, nx - 1, nz - 1]; o = (oi, oj)
    # 稲むら：継ぎ足した田に積む。間隔は今の地図の平均に合わせる
    old = json.loads(re.search(r'WARA=(\[\[.*?\]\])', open(os.path.join(SITE, 'trees.js'), encoding='utf-8').read(), re.S).group(1)); area = (gmask[..., 0] > 60).sum(); r3 = np.random.default_rng(7); inner = distance_transform_edt(fld); yy, xx = np.nonzero(inner > 3); n = int(len(old) / area * fld.sum() / 3); wara = []
    for k in r3.choice(len(yy), min(n, len(yy)), replace=False):
        a = r3.uniform(0, 3.14)
        for q in range(r3.integers(2, 5)): wara.append([round((xx[k] + .5) * cell / S - SX / 2 + math.cos(a) * 2.6 * q, 2), round((yy[k] + OH + .5) * dy_m / S - SY / 2 + math.sin(a) * 2.6 * q, 2), round(r3.uniform(0, 6.28), 2), round(r3.uniform(.92, 1.14), 2)])
    out['wara'] = wara; print('稲むら', len(wara))
    os.makedirs(OUT, exist_ok=True); p = os.path.join(OUT, 'outer.js')
    with open(p, 'w', encoding='utf-8', newline='\n') as f: f.write('// 今の地図の外側（tools/bake_outer.py が作る。国土地理院の標高タイルを加工）\nwindow.OUTER=' + json.dumps(out, separators=(',', ':')) + ';\n')
    print('outer.js', os.path.getsize(p) // 1024, 'KB')
    if os.environ.get('SEE'):
        Image.fromarray(u8(np.concatenate((gimg[-300:] / 255., img)))).save(os.path.join(OUT, 'v_ext.jpg'), quality=88); Image.fromarray(u8(far[..., :3])).save(os.path.join(OUT, 'v_far.jpg'), quality=88)
        Image.fromarray(np.concatenate((gmask[-300:], u8(mask)))).save(os.path.join(OUT, 'v_mask.png'))
