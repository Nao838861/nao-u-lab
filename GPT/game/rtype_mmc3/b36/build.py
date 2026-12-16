"""B35両色に対して実行する。比較元はMMC5 PRG736。"""

import hashlib
from pathlib import Path
import sys

src = Path(__file__).resolve().parent
sys.path.insert(0, str(src.parent / "b31"))
from edge import asm
import head

BASES = {
    "laser": "8b2d9eb5a92769c4e49ba6b52c37a58032b318543828531cd6265aac840c2c44",
    "uniform": "b0a9152f64bb7b3325c5de888767cb46a35232fdb13e0f7dc46eceec252dd11c",
}


def at(b, a):
    return 16 + b * 8192 + (a & 8191)


def put(p, b, a, data):
    if isinstance(data, str):
        data = bytes.fromhex(data)
    assert (a & 8191) + len(data) <= 8192
    i = at(b, a)
    p[i : i + len(data)] = data


def code(name, addr, end, text=None):
    s = text or (src / (name + ".s")).read_text("utf8")
    data = asm("b36" + name, s, addr)
    assert len(data) <= end - addr, (name, len(data), end - addr)
    return data


def mark_edges(p, ref, table):
    # セルごとに有効な方向のうち番号が最大のものに補助ビットを割り当てる。
    # 元の3ビットの当たり判定は変更しない。
    z = p[at(36, 0x9000) : at(36, 0x9600)]
    for k in range(157):
        x, y, w, h, lo, hi = (z[k + j * 256] for j in range(6))
        start = at(59, lo + hi * 256)
        a = at(58, 0x8000 + 38 * k)
        pose = p[a : a + 38]
        for j in range(w * h):
            m = start + j // 2
            mask = (p[m] >> (3 * (j % 2))) & 7
            if not mask:
                continue
            flag = 1 << (mask.bit_length() - 1)
            dx = (x + j % w - 166) * 8 - 6
            dy = (y + j // w) * 8 - 16
            for u, v in zip(pose[::2], pose[1::2]):
                xx, yy = u - dx + 4, v - dy + 4
                if 0 <= xx < 16 and 0 <= yy < 17 and ref[table + yy * 16 + xx] & flag:
                    if u - dx >= 7:
                        p[m] |= 64 << (j % 2)
                    break
            else:
                raise AssertionError((k, j))
    put(p, 59, 0x8000, "b1db aa 2dd66c f002 38 60 18 60")


def install(p, ref):
    # $6cd4 はスクロール中も更新される。停止後だけの $39 とは役割が違う。
    put(p, 1, 0xAAAD, code("gate", 0xAAAD, 0xAB00))
    put(p, 1, 0xBFC8, "a570 9d4561 4c0fd5")
    left = at(58, 0x974E)
    put(p, 57, 0x89E2, bytes(min(114, v) for v in p[left : left + 157]))
    put(p, 57, 0x8F37, "8dd46c aa bde289 18 6dd16c 9002 a9ff 8dd86c 60")
    put(p, 58, 0x9AD9, "ad d5 6c f0 08 ad 7a 60 d0 03 4c 00 9b 18 60")
    c = code("contact", 0x9A74, 0x9AC5)
    put(p, 58, 0x9A74, c)
    spawn = 0x9A74 + c.index(bytes.fromhex("acdc6c"))
    tail = (src / "tail.s").read_text("utf8").replace("SPAWN", f"${spawn:04x}")
    put(p, 58, 0x9F8B, code("tail", 0x9F8B, 0xA000, tail))
    put(p, 1, 0xBF86, "85 01 8d 01 80 4c 74 9a")
    put(p, 36, 0x8D85, "4c3187")
    put(p, 36, 0x8731, code("ray", 0x8731, 0x8869))
    i = at(58, 0xB21D)
    mark_edges(p, ref, i)
    put(p, 36, 0x8F00, ref[i : i + 256])
    put(p, 36, 0x909D, ref[i + 256 : i + 272])
    # 自機を描いた後、他の弾・コアより先に着弾のOAMを確保する。
    put(p, 62, 0xCE21, "20aca8")
    put(p, 1, 0xA8AC, "addc6c f011 a939 8501 8d0180 20268e a900 8501 8d0180 4cd8bf")
    put(p, 57, 0x8E26, code("spark", 0x8E26, 0x8F00))
    i = 16 + 736 * 1024 + 987 * 1024 + 15 * 16
    for page in (3, 7):
        j = 16 + 512 * 1024 + page * 1024 + 19 * 16
        p[j : j + 48] = ref[i : i + 48]


def ceiling(p):
    # 砲台と移動敵が同時に重なる可能性があれば従来の個別処理を使う。
    for b, addr in enumerate((0x9312, 0x9312, 0x9312, 0x911C), 42):
        i = at(b, 0x8000)
        assert max(p[i + 0x14AB + 123 : i + 0x14AB + 145]) <= 6
        assert min(p[i + 0x15AB + 123 : i + 0x15AB + 145]) >= 15
        old = int.from_bytes(p[i + 0x130E : i + 0x1310], "little")
        s = (
            (src / "ceiling.s")
            .read_text("utf8")
            .replace("ORIGINAL", f"${old:04x}")
            .replace("ORIGIN", f"${addr:04x}")
        )
        data = code(f"ceiling{b}", addr, addr + 140, s)
        assert p[i + addr - 0x8000 : i + addr - 0x8000 + len(data)] == b"\xff" * len(
            data
        )
        put(p, b, addr, data)
        put(p, b, 0x930D, b"\x4c" + addr.to_bytes(2, "little"))
        put(p, b, 0x929C, "90ee")
        put(p, b, 0x928C, "4cb084")
        put(
            p,
            b,
            0x84B0,
            "c906 9012 c07b 900e c08b b00a a6d3 e01a b004 4ca392 ea 4cea92",
        )
        clip = p[i + 0x12E7 : i + 0x12E9]
        put(p, b, 0x92E6, "4ca686")
        put(p, b, 0x86A6, bytes.fromhex("a6d2 e00a b007 25d6 f003 4cea92 4c") + clip)


def entry(p):
    # ボス登場時のレーザー。列の和を保持して2回目の計算を省く。
    data = code("corridor", 0x8053, 0x80C6)
    for b in (60, 61):
        assert data[-10] == 0x98
        put(p, b, 0x8053, data + bytes.fromhex("4cc680"))
        put(p, b, 0x8146, "4cb780")


def build(raw, ref):
    p = bytearray(raw)
    install(p, ref)
    ceiling(p)
    entry(p)
    head.install(p, at, put, code)
    put(p, 3, 0x872E, code("pixel", 0x872E, 0x8788))
    return p


if __name__ == "__main__":
    ref = Path("ref.nes").read_bytes()
    assert (
        hashlib.sha256(ref).hexdigest()
        == "a5f7ca633d9624f63366f4c151b101dfd0f4c9019bcb1f2c1d7e5ba1fae01c9d"
    )
    for tag, sha in BASES.items():
        raw = Path(f"b35{tag}.nes").read_bytes()
        assert hashlib.sha256(raw).hexdigest() == sha
        p = build(raw, ref)
        assert len(p) == 786448 and p[:16] == raw[:16]
        Path(f"b36{tag}.nes").write_bytes(p)
        print(tag, hashlib.sha256(p).hexdigest())
