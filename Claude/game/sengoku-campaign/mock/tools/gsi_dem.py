"""国土地理院 標高タイル(DEM10B)の取得と、経緯度での双一次補間。海など値のない画素は NaN。"""
import math, os, urllib.request
import numpy as np

CACHE = os.path.join(os.path.dirname(os.path.abspath(__file__)), '_cache')


def _tile(z, tx, ty):
    os.makedirs(CACHE, exist_ok=True)
    p = os.path.join(CACHE, f'dem_{z}_{tx}_{ty}.txt')
    if not os.path.exists(p):
        url = f'https://cyberjapandata.gsi.go.jp/xyz/dem/{z}/{tx}/{ty}.txt'
        req = urllib.request.Request(url, headers={'User-Agent': 'terrain-fetch/1.0'})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                data = r.read()
        except urllib.error.HTTPError as e:  # 海だけのタイルは 404
            if e.code != 404:
                raise
            data = b''
        with open(p, 'wb') as f:
            f.write(data)
    txt = open(p, encoding='utf-8').read().strip()
    if not txt:
        return np.full((256, 256), np.nan, np.float32)
    rows = [[float(v) if v != 'e' else np.nan for v in line.split(',')] for line in txt.splitlines()]
    return np.array(rows, np.float32)


def merc(lon, lat, z):
    n = 2 ** z * 256
    x = (np.asarray(lon) + 180) / 360 * n
    r = np.radians(np.asarray(lat))
    y = (1 - np.log(np.tan(r) + 1 / np.cos(r)) / math.pi) / 2 * n
    return x, y


class Dem:
    def __init__(self, z, west, south, east, north):
        self.z = z
        x0, y0 = merc(west, north, z)
        x1, y1 = merc(east, south, z)
        self.px0, self.py0 = int(x0) - 2, int(y0) - 2
        px1, py1 = int(x1) + 3, int(y1) + 3
        tx0, ty0, tx1, ty1 = self.px0 // 256, self.py0 // 256, px1 // 256, py1 // 256
        grid = np.full(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), np.nan, np.float32)
        for ty in range(ty0, ty1 + 1):
            for tx in range(tx0, tx1 + 1):
                grid[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = _tile(z, tx, ty)
        self.grid, self.ox, self.oy = grid, tx0 * 256, ty0 * 256

    def sample(self, lon, lat):
        x, y = merc(lon, lat, self.z)
        x = x - self.ox - 0.5
        y = y - self.oy - 0.5
        i, j = np.floor(x).astype(int), np.floor(y).astype(int)
        fx, fy = x - i, y - j
        g = self.grid
        a, b, c, d = g[j, i], g[j, i + 1], g[j + 1, i], g[j + 1, i + 1]
        return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy
