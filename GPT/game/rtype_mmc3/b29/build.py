import hashlib
import shutil
import subprocess
from pathlib import Path

root = Path(__file__).resolve().parent
p = bytearray(Path("b28.nes").read_bytes())
assert (
    hashlib.sha256(p).hexdigest()
    == "1ce1e6067ef511c24f4d3acb3bf10071f935f996552bc6a75bff08ce7bab4d0c"
)
r = Path("ref.nes").read_bytes()


def at(b, a):
    return 16 + 8192 * b + (a & 8191)


def put(b, a, v):
    if isinstance(v, str):
        v = bytes.fromhex(v)
    i = at(b, a)
    assert (i - 16) % 8192 + len(v) <= 8192
    p[i : i + len(v)] = v


def asm(name, b, start, size, free=False):
    Path(name + ".cfg").write_text(
        f"MEMORY {{ ROM: start=${start:04x}, size=${size:04x}, file=%O; }}\nSEGMENTS {{ CODE: load=ROM,type=ro; }}\n"
    )
    shutil.copyfile(root / (name + ".s"), name + ".s")
    subprocess.run(["ca65", name + ".s", "-o", name + ".o"], check=True)
    subprocess.run(
        [
            "ld65",
            "-C",
            name + ".cfg",
            name + ".o",
            "-o",
            name + ".bin",
            "-Ln",
            name + ".lbl",
        ],
        check=True,
    )
    data = Path(name + ".bin").read_bytes()
    print(name, len(data))
    if free:
        assert set(p[at(b, start) : at(b, start) + len(data)]) == {255}
    put(b, start, data)
    return data


asm("irq", 1, 0xB10D, 79)
put(1, 0xB0ED, "1f")
put(1, 0xAFF6, "0f 1f 27 17 17 1f 0f")
asm("ring", 3, 0x9F7E, 111, True)
asm("beam", 3, 0x96EF, 0x9756 - 0x96EF)


# ボス固定後の13枚。空きが足りる場合は共有する座標・属性ごとにまとめて書く。
# 空きが少ない時は元のループに戻し、スプライトの順番と上限を維持する。
def vents():
    buf = bytearray.fromhex("e0c8 9003 4c2c8c")
    groups = {}
    for i in range(13):
        for j, k in enumerate([3, 0, 1, 2]):
            offset = [0x8D28, 0x8D35, 0x8D42, 0x8D61][j]
            v = p[at(29, offset + i)]
            key = (True, v) if k == 2 and v else (False, 3 if k == 2 else v)
            groups.setdefault(key, []).append(i * 4 + k)
    for (mask, value), indices in groups.items():
        if mask:
            buf.extend([0xA5, 0x81, 0x29, value, 0xF0, 2, 0xA9, 32, 9, 3])
        else:
            buf.extend([0xA9, value])
        for i in indices:
            buf.extend([0x9D, i, 2])
    buf.extend(bytes.fromhex("8a 18 69 34 aa 4c608c"))
    assert len(buf) <= 0x8882 - 0x86BF
    put(29, 0x86BF, buf)


vents()
import numpy as np
from PIL import Image


def wall(age):
    return np.asarray(Image.open(f"bestref/end{age}.png").convert("RGB"))


scene = np.zeros((240, 352, 3), "u1")
scene[:, :256] = wall(160)
scene[84:170, :120] = 0
scene[:, 256:348] = wall(404)[:, 164:]
assert set(np.unique(scene[:, :, 0])) == {0, 173, 247}
red = scene[:, :, 0]
tiles = (
    np.packbits(red == 247, axis=1).reshape(30, 8, 44).transpose(0, 2, 1),
    np.packbits(red != 0, axis=1).reshape(30, 8, 44).transpose(0, 2, 1),
)
tiles = np.concatenate(tiles, axis=2)
nt = np.zeros((32, 44), "u1")
chr3 = np.frombuffer(p, dtype="u1", offset=524304).reshape(256, 64, 16)
chr3[242:249] = 0
pool = {bytes(16): 0}
for lo, hi, page in [(6, 38, 0), (0, 6, 244), (38, 44, 246)]:
    local = {}
    for y in range(30):
        for x in range(lo, hi):
            key = tiles[y, x].tobytes()
            if page == 0 or key in pool:
                tid = pool.setdefault(key, len(pool))
                assert tid < 128
                chr3[242 + tid // 64, tid % 64] = tiles[y, x]
            else:
                tid = local.setdefault(key, 128 + len(local))
                assert tid < 256
                chr3[page + (tid - 128) // 64, tid % 64] = tiles[y, x]
            nt[y, x] = tid
put(4, 0x8800, nt[:, :32].tobytes())
Path("strip.bin").write_bytes(nt[:30, 32:].tobytes())
pos = 16 + 736 * 1024 + 112 * 4096 + 64 * 16
chr3[248, 1:22] = np.frombuffer(r[pos : pos + 21 * 16], "u1").reshape(-1, 16)
Path("words.bin").write_bytes(bytes(k - 63 for k in r[at(59, 0xAB38) : at(59, 0xAB52)]))
trace = np.fromfile("bestref/demo.bin", "u1").reshape(-1, 2407)
spin = trace[521:662:4, 358 + 404 : 358 + 409] - 63
assert spin.min() >= 1 and spin.max() <= 10
Path("spin.bin").write_bytes(spin.tobytes())
asm("gate", 1, 0xBFB1, 79)
asm("flight", 57, 0x8980, 0x1DC, True)
asm("demo", 51, 0x9808, 0x7F8, True)
put(1, 0xADA8, "4c b1 bf")
put(1, 0xBF30, "20 80 89")
put(4, 0x9C76, "4c d0 bf")
Path("b29.nes").write_bytes(p)
print(hashlib.sha256(p).hexdigest())
