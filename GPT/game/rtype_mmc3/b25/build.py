"""B24に対する描画差分。原本と比較用ROMは変更しない。"""

from pathlib import Path
import hashlib, subprocess
import numpy as np
from PIL import Image

p = bytearray(Path("b24.nes").read_bytes())
r = Path("ref.nes").read_bytes()
assert (
    hashlib.sha256(p).hexdigest()
    == "bca1373f1f0ccfc03b94022951bdea3b4cfbaf18f4da0afd407c0b395ff6eb2b"
)
assert (
    hashlib.sha256(r).hexdigest()
    == "a5f7ca633d9624f63366f4c151b101dfd0f4c9019bcb1f2c1d7e5ba1fae01c9d"
)


def at(b, a):
    return 16 + 8192 * b + (a & 8191)


def put(b, a, t):
    if isinstance(t, str):
        t = bytes.fromhex(t)
    assert (a & 8191) + len(t) <= 8192
    i = at(b, a)
    p[i : i + len(t)] = t


def asm(name, start, size):
    Path(name + ".cfg").write_text(
        "MEMORY { ROM: start=$%04x, size=$%04x, file=%%O; }\nSEGMENTS { CODE: load=ROM,type=ro; }\n"
        % (start, size)
    )
    subprocess.run(["ca65", name + ".s", "-o", name + ".o"], check=True)
    subprocess.run(
        ["ld65", "-C", name + ".cfg", name + ".o", "-o", name + ".bin"], check=True
    )
    return Path(name + ".bin").read_bytes()


def word(x):
    return int(x).to_bytes(2, "little")


def jsr(x):
    return bytes([32]) + word(x)


def jmp(x):
    return b"\x4c" + word(x)


chr3 = np.frombuffer(p, dtype="u1", offset=16 + 524288).reshape(256, 64, 16)


def tile(a):
    return np.packbits([(a & 1) > 0, (a & 2) > 0]).tobytes()


def pattern(data):
    a = np.unpackbits(np.frombuffer(data, dtype="u1")).reshape(2, 8, 8)
    return a[0] + 2 * a[1]


# B24の差分ストリームは位相43からの開始。全周期を一度回して初期値の偏りを除く。
def poses():
    d = at(4, 0)
    nt = bytearray(p[d + 0x2A8 : d + 0x6A8])
    pg = bytearray(p[d + 0x274 : d + 0x298])
    for k in range(314):
        i = k % 157
        t = at(p[d + 157 + i], p[d + 314 + i] + 256 * p[d + 471 + i])
        ad = 0
        while p[t] != 0x60:
            assert p[t] == 0xA9 and p[t + 2] == 0x8D
            v = p[t + 1]
            addr = p[t + 3] + 256 * p[t + 4]
            t += 5
            if addr == 0x2006:
                ad = ((ad << 8) | v) & 65535
            elif addr == 0x2007:
                nt[ad - 8192] = v
                ad += 1
            else:
                pg[addr - 0x600F] = v
        if k >= 157:
            yield bytes(nt), bytes(pg)


seq = list(poses())
nt = np.frombuffer(b"".join(v[0][:960] for v in seq), "u1").copy().reshape(157, 30, 32)
pg = np.frombuffer(b"".join(v[1] for v in seq), "u1").copy().reshape(157, 9, 4)
attr = bytearray(seq[0][0][960:])
band = np.searchsorted([4, 6, 10, 15, 18, 21, 25, 27], np.arange(30), side="right")


def pages():
    return pg[np.arange(157)[:, None, None], band[None, :, None], nt // 64]


def blank():
    return ~chr3[pages(), nt % 64].any(axis=3)


def pal(a, y, x, v=None):
    k = y // 4 * 8 + x // 4
    s = (x & 2) + 2 * (y & 2)
    if v != None:
        a[k] = (a[k] & ~(3 << s)) | (v << s)
    return a[k] >> s & 3


def remap(k, slot, page):
    m = (nt // 64 == slot) & (band[None, :, None] == k)
    assert not np.any(~blank()[m])
    pg[:, k, slot] = page


# 画面帯ごとの使用枠を検査し、空いているCHRを左側の地形へ。
reserve = [116, 118, 120, 124, 125]
assert not set(reserve) & set(pg.flatten())
for page in reserve:
    chr3[page] = 0
remap(0, 0, 116)
remap(1, 3, 118)
remap(2, 3, 118)
remap(6, 1, 120)
remap(7, 1, 124)
remap(8, 1, 124)
# 2枚のネームテーブル。カメラ位置1130は部屋原点1334から左204。
left = np.zeros((30, 32), "u1")
empty = [128, 128, 128, 64, 64, 64, 192, 192, 192]
for y in range(30):
    left[y] = empty[band[y]]
la = bytearray(64)
for y in range(6, 24, 2):
    for x in range(0, 32, 2):
        pal(la, y, x, 1)


def inks(name):
    a = np.asarray(Image.open("baseref/" + str(name) + ".png").convert("RGB")).astype(
        int
    )
    colors = np.array([[0, 0, 0], [79, 79, 79], [173, 173, 173], [247, 216, 165]])
    return np.argmin(((a[:, :, None] - colors) ** 2).sum(axis=-1), axis=2).astype("u1")


for j, digest in [
    (3707, "d236265e181537fc2538003b7060849afa489d483b63cbdba3bb813f5d8f4be6"),
    (4376, "e090e04377fbf692fb8cdf5a3ee5a9e7ede928d0518f8f3be55ec781970375a0"),
]:
    assert (
        hashlib.sha256(Path(f"baseref/{j}.png").read_bytes()).hexdigest() == digest
    ), "基準画像が異なります"
scene = inks(3707)
wall = inks(4376)


def assign(page, pat, slots=range(1, 64)):
    if not pat.any():
        return 0
    data = tile(pat)
    for i in slots:
        if chr3[page, i].tobytes() == data:
            return i
    for i in slots:
        if not chr3[page, i].any():
            chr3[page, i] = np.frombuffer(data, "u1")
            return i
    return min(slots, key=lambda i: np.count_nonzero(pattern(chr3[page, i]) != pat))


for y in [2, 3, 4, 5, 6, 22, 23, 24, 25, 26, 27]:
    page, slot = {
        0: (116, 0),
        1: (118, 3),
        2: (118, 3),
        6: (120, 1),
        7: (124, 1),
        8: (124, 1),
    }[band[y]]
    for x in range(6, 32):
        sx = x * 8 - 52
        q = scene[y * 8 : y * 8 + 8, max(sx, 8) : max(sx, 8) + 8].copy()
        if y == 22:
            q[:6] = 0
        if q.any():
            left[y, x] = slot * 64 + assign(page, q)
            pal(la, y, x, 0)
# 保持すべき動的な尾の領域以外だけを置換する。
for y in [6, 22, 23]:
    page, slot = (118, 3) if y == 6 else (120, 1)
    for x in range(5):
        q = scene[8 * y : 8 * y + 8, 204 + x * 8 : 212 + x * 8].copy()
        if y == 22:
            q[:6] = 0
        if q.any() and blank()[:, y, x].all():
            nt[:, y, x] = slot * 64 + assign(page, q)
            pal(attr, y, x, 0)
for y in [4, 5, 24, 25]:
    for x in range(4, 14 if y < 6 else 10):
        q = wall[y * 8 : y * 8 + 8, x * 8 : x * 8 + 8]
        if not q.any() and np.ptp(nt[:, y, x]) == 0:
            nt[:, y, x] = empty[band[y]]
for y in [4, 24]:
    for x in range(4, 10 if y == 24 else 14, 2):
        if blank()[:, y : y + 2, x : x + 2].all():
            pal(attr, y, x, 1)
# 開始時とステージクリア時の画面。動的な帯切替値の更新も差し替える。
for i in range(157):
    t = at(p[at(4, 157 + i)], p[at(4, 314 + i)] + 256 * p[at(4, 471 + i)])
    while p[t] != 0x60:
        addr = p[t + 3] + 256 * p[t + 4]
        if 0x600F <= addr < 0x6033:
            p[t + 1] = pg[i].flat[addr - 0x600F]
        t += 5

# 背景タイルが空の時は帯内で同じ番号に統一。透明タイル同士の更新でレーザーが消えるのを防止。
for t in np.unique(nt[:, 10:21][nt[:, 10:21] >= 192]):
    chr3[125, t % 64] = chr3[135, t % 64]
pg[:, 3:6, 3] = 125
for y in range(4, 26):
    nt[:, y][blank()[:, y]] = empty[band[y]]


def deltas(phase):
    change = nt[phase] != nt[phase - 1]
    # 泡の通過する帯では尻尾を手前に再描画
    change[11:21, :22] |= ~isblank[phase, 11:21, :22]
    a = 0
    for i in np.flatnonzero(change):
        if a != 8192 + i:
            a = 8192 + i
            yield 0x2006, a >> 8
            yield 0x2006, a & 255
        yield 0x2007, int(nt[phase].flat[i])
        a += 1
    for i in np.flatnonzero(pg[phase] != pg[phase - 1]):
        yield 0x600F + i, int(pg[phase].flat[i])


def machine(ops):
    # A,X,Y の再利用。次に使うまでが最も長い値から解放。
    reg = [None] * 3
    z = bytearray()
    cost = 0
    use = [[] for _ in range(256)]
    for i, (_, v) in reversed(list(enumerate(ops))):
        use[v].append(i)
    for i, (a, v) in enumerate(ops):
        use[v].pop()
        if v not in reg:
            k = max(
                range(3),
                key=lambda j: (
                    use[reg[j]][-1] if reg[j] != None and use[reg[j]] else 65536
                ),
            )
            reg[k] = v
            z.extend([[0xA9, 0xA2, 0xA0][k], v])
            cost += 2
        z.append([0x8D, 0x8E, 0x8C][reg.index(v)])
        z += word(a)
        cost += 4
    return z + b"\x60", cost


isblank = blank()
regions = [[i, 0x8000] for i in range(5, 14)]


def slot_for(z):
    reg = next((a for a in regions if a[1] + len(z) <= 0xA000), None)
    if not reg:
        raise ValueError(len(z), regions)
    b, t = reg
    put(b, t, z)
    reg[1] += len(z)
    return b, t


costs = []
for i in range(157):
    z, c = machine(list(deltas(i)))
    costs.append(c)
    b, t = slot_for(z)
    for j, v in enumerate([b, t & 255, t >> 8]):
        p[at(4, (j + 1) * 157 + i)] = v
print("delta", max(costs), np.mean(costs), regions)

put(4, 0x8274, pg[1].tobytes())
put(4, 0x82A8, nt[1].tobytes() + attr)
put(4, 0x9000, left.tobytes() + la)
put(4, 0x8D30, asm("enter", 0x8D30, 0x2D0))
# 表示遷移だけを前倒しする。$37 は元の戦闘開始のまま。
put(1, 0xAC3C, "a5 06 cd d5 6c b0 10 ea")
put(1, 0xAA68, "ae")
put(1, 0xAFFD, "a986 8d0080 a904 8d0180 20308d 4c71b0")
put(1, 0xB0F7, jmp(0xB010))
put(1, 0xB010, asm("scroll", 0xB010, 0x60))
put(63, 0xFF46, "01")
put(1, 0xABD4, "06")

put(62, 0xDD4A, "8d")
# 反射レーザーの描画

code = asm("beam", 0x8000, 0x160)


def packed(mask):
    return np.packbits(mask[..., 4:26, :], axis=-1, bitorder="little").tobytes()


def allowed(a):
    return np.array([[bool(pal(a, y, x) & 1) for x in range(32)] for y in range(30)])


lm = packed((left == np.array(empty)[band, None]) & allowed(la))
rm = blank() & allowed(attr)
for b, i in [(60, 0), (61, 79)]:
    put(b, 0x8000, code)
    put(b, 0x8160, lm)
    put(
        b,
        0x81B8,
        bytes(((k % 8) * 32 - (32 if k < 32 else 0)) & 255 for k in range(64)),
    )
    put(b, 0x8200, bytes(1 << (k % 8) for k in range(64)))
    put(b, 0x82C0, bytes((k % 32) // 8 | (128 if k >= 32 else 0) for k in range(64)))
    put(b, 0x83C0, bytes(119 if 48 <= k < 56 else 120 + k // 8 for k in range(64)))
    put(b, 0x8400, packed(rm[i : i + 79]))
    put(b, 0x9F40, bytes((0x87AE - 18 * k) & 255 for k in range(96)))
    put(b, 0x9FA0, bytes((0x87AE - 18 * k) >> 8 for k in range(96)))


# 合成済みメタスプライトの同じ値をまとめて転送。OAM順と座標の加算は元のまま。
def compile_oam(rows, dx=0x80, dy=0x81):
    z = bytearray()
    for j, offset in [(0, dy), (3, dx), (1, None), (2, None)]:
        for val in sorted(set(t[j] for t in rows)):
            z.extend([0xA9, val])
            if offset is not None:
                z.extend([0x18, 0x65, offset])
            for i, t in enumerate(rows):
                if t[j] == val:
                    z.extend([0x9D, i * 4 + j, 2])
    z.extend([0x8A, 0x18, 0x69, 4 * len(rows), 0xAA, 0x60])
    return z


def read_oam(a):
    rows = []
    while p[a] < 128:
        rows.append(p[a : a + 4])
        a += 4
    return rows


def pointers(adr, n):
    return [at(29, p[adr + i] + 256 * p[adr + i + n]) for i in range(n)]


def pack():
    holes = [[0x8E10, 0xA000], [0x8600, 0x8960], [0x81F5, 0x827D]]
    for ptr, n in [(0x8960, 12), (0x827D, 8)]:
        adr = at(29, ptr)
        routines = [compile_oam(read_oam(k)) for k in pointers(adr, n)]
        for i, code in enumerate(routines):
            a = next(t for t in holes if t[0] + len(code) <= t[1])
            p[adr + i], p[adr + i + n] = word(a[0])
            put(29, a[0], code)
            a[0] += len(code)
    assert holes[1][0] <= 0x86B0


pack()
put(29, 0x8B3B, "6c 7e 00")
put(29, 0x8AE2, jsr(0x8B3B))
put(29, 0x8AFC, jsr(0x8B3B))


# MMC5と同じ軌道の各年齢で、8px単位のタイル列を生成する。中心を4px刻みに丸める。
regions.extend(
    [
        [30, 0x8000],
        [31, 0x8000],
        [56, 0x8660],
        [14, 0x8C00],
        [57, 0x8F60],
        [21, 0x9260],
        [41, 0x9000],
        [22, 0x9900],
        [36, 0x9820],
        [2, 0x98B0],
    ]
)
pool = [i for i in range(64) if not chr3[125, i].any()]
shapes = {}


def glyph(q):
    k = tile(q)
    if k not in shapes:
        if len(shapes) < len(pool):
            j = pool[len(shapes)]
            shapes[k] = j
            chr3[125, j] = np.frombuffer(k, "u1")
        else:
            return 192 + min(
                shapes.values(),
                key=lambda j: np.count_nonzero(q != pattern(chr3[125, j])),
            )
    return 192 + shapes[k]


dy, dx = np.indices((16, 16)) * 2 - 15
d = dx * dx + dy * dy
orb = np.where(
    (d >= 126) & (d <= 248),
    np.where(((dx < 0) & (dy < 7)) | ((dy > 0) & (dx > 0)), 3, 1),
    0,
).astype("u1")


def frame(path, age):
    pic = np.zeros((240, 256), "u1")
    for j in range(9):
        a = age - 2 - 5 * j
        if a < 0 or a >= 80:
            continue
        x = p[at(1, 0xA66E + a)]
        y = p[at(57, 0x8B5C + 81 * path + a)]
        if x > 164 or y > 160:
            continue
        x = ((x + 4) // 4) * 4
        y = ((y + 2) // 4) * 4
        L = max(0, x - 8)
        q = pic[y - 8 : y + 8, L : x + 8]
        np.maximum(q, orb[:, L - x + 8 :], out=q)
    tiles = {}
    for y, x in np.argwhere(pic.reshape(30, 8, 32, 8).any(axis=(1, 3))):
        assert 10 <= y < 21 and x < 22
        tiles[32 * y + x] = glyph(pic[8 * y : 8 * y + 8, 8 * x : 8 * x + 8])
    return tiles


def bubble_ops(previous, now):
    a = 0
    for pos in sorted(previous.keys() | now.keys()):
        if pos != a:
            yield 0x2006, 32 + pos // 256
            yield 0x2006, pos & 255
        yield 0x2007, now.get(pos, empty[band[pos // 32]])
        a = pos + 1


routines = {}
bcost = []
for path in (0, 3, 1, 2, 4):
    last = {}
    for age in range(122):
        if age == 121:
            now = {}
        else:
            now = frame(path, age)
        z, c = machine(list(bubble_ops(last, now)))
        bcost.append(c)
        last = now
        if bytes(z) not in routines:
            routines[bytes(z)] = slot_for(z)
        b, t = routines[bytes(z)]
        for j, v in enumerate((b, t & 255, t >> 8)):
            put(4, 0x9400 + 640 * j + 128 * path + age, bytes([v]))
    print(
        "bubbles",
        path,
        len(shapes),
        len(routines),
        max(bcost),
        sum(0xA000 - t for b, t in regions),
    )

# NMI 中の分岐先。軌道別の3つの表を同じXで引く
s = bytearray()
for j in range(5):
    s.extend([0xAD, 0xD0, 0x6C, 0xC9, j, 0xD0, 14])
    for v in (0x9680, 0x9900, 0x9400):
        s.append(0xBD)
        s += word(v + 128 * j)
        if v != 0x9400:
            s.extend([0x85, 0x15 if v == 0x9680 else 0x16])
    s.append(0x60)
put(4, 0x9C00, s)
put(1, 0xB038, asm("fluid", 0xB038, 0x39))
put(1, 0xAC70, jsr(0xB038))
# 口元または下段の泡のみ、元のOAMに渡す。
put(1, 0xA851, jmp(0xB058))
put(1, 0xB058, "c904 9011 c9a5 b00a b95500 c9a1 9006 b94c00 4c58a8 4c75a8")


# 口のアニメを固定データから転送コード化。上限・優先順位・点滅を保持。
z = bytearray()
ptr = []
for j in range(6):
    ptr.append(0x8F00 + len(z))
    a = at(1, p[at(1, 0xA500 + j)] + 256 * p[at(1, 0xA506 + j)])
    while p[a] != 255:
        x, y, t, c = p[a : a + 4]
        a += 4

        z += bytes([0xE0, 248, 0x90, 1, 0x60])
        for k, v in [(0, y + 113), (1, t), (3, x + 186)]:
            z += bytes([0xA9, v & 255, 0x9D, k, 2])
        z += bytes([0x98] if c == 1 else [0x98, 0xC9, 2, 0xF0, 2, 0xA9, c])
        z += bytes.fromhex("9d0202 8a18 6904 aa")
    z.append(0x60)
assert 0x8F00 + len(z) <= 0xA000
put(32, 0x8F00, z)
put(32, 0x8E50, bytes([t & 255 for t in ptr] + [t >> 8 for t in ptr]))
put(
    1,
    0xA87C,
    "a63c acf063 f025 88 a920 8501 8d0180 b9508e 85db b9568e 85dc a001 a53a f001 c8 20a9a8 a900 8501 8d0180 863c 60 6cdb00",
)


put(1, 0xA500, asm("lock", 0xA500, 0x16E))
# 最後の環が画面外に出てから背景スロットをレーザーに渡す。
put(1, 0xAB00, "a51c c93e b009 4c0cab")
put(3, 0x9F68, jmp(0x9F74))
put(40, 0x9E09, jmp(0x9E15))
put(40, 0x9E57, "23")
put(40, 0x9E5B, "22")


# ロック中に限り、スクロール加算とループを省いて同じ順に13個転送する。
def vents():
    z = bytearray()
    for i in range(13):
        z += bytes.fromhex("e0f8 9003 4c658c")
        for k in range(3):
            z += bytes([0xA9, p[at(29, 0x8D28 + i + 13 * k)], 0x9D, [3, 0, 1][k], 2])
        m = p[at(29, 0x8D61 + i)]
        if m:
            z += bytes([0xA5, 0x81, 0x29, m, 0xF0, 2, 0xA9, 32, 9, 3])
        else:
            z += bytes([0xA9, 3])
        z += bytes.fromhex("9d0202 8a 18 6904 aa")
    return z


# 元コード内の終了処理と追加パーツへ戻る
base = at(29, 0x8C00)
exitcode = p.index(bytes.fromhex("863c60"), base, base + 160) - base + 0x8C00
normal = p.index(bytes.fromhex("a581d003863c60"), base, base + 160) - base + 0x8C00
branch = p.index(bytes.fromhex("a5398580a8"), base, base + 160) - base + 0x8C00
put(29, branch - 2, jmp(0x86B0))

entry = (
    bytes.fromhex("d003") + jmp(branch + 2) + bytes.fromhex("a539 8580 a8 b96e8d 8581")
)
code = entry + vents().replace(jmp(0x8C65), jmp(exitcode)) + jmp(normal)
assert len(code) <= 0x8960 - 0x86B0
put(29, 0x86B0, code)
put(1, 0xA5F4, asm("shot", 0xA5F4, 0x7A))
put(1, 0xB222, jmp(0xA5F4))
put(1, 0xB22A, jmp(0xA5F4))
# 比較元と同様、左端8pxをマスク
put(1, 0xB105, "18")
put(1, 0xACFC, "18")

assert len(p) == 786448 and p[4:7] == bytes([32, 32, 0x41])
assert (
    hashlib.sha256(p).hexdigest()
    == "4f90f51c4e783fa567ed621d230783e74f610c90502f18d5c4f8c1d060f8e59c"
)
Path("b25.nes").write_bytes(p)
