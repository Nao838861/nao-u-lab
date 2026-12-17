"""B37を起点にPRG736の道中の表示順を実装。"""

import hashlib
import sys
from pathlib import Path

src = Path(__file__).resolve().parent
sys.path[:0] = [str(src.parent / d) for d in ("b31", "b30-pack")]
from edge import asm
from transfer import pos, tables

base = {
    "laser": "eb7586b2d97162456095461389365453365d525f9c1b8363f8e07f58f6312156",
    "uniform": "badea74edbc5f051528d9aa5b853ab612711e57079726e8e2a703dfc266192cf",
}


def build(raw, ref):
    p = bytearray(raw)

    def put(b, a, data):
        if isinstance(data, str):
            data = bytes.fromhex(data)
        i = pos(b, a)
        assert (a & 8191) + len(data) <= 8192
        p[i : i + len(data)] = data

    def load(name, b, a, end):
        code = asm("b38" + name, (src / (name + ".s")).read_text("utf8"), a)
        print(name, len(code), hex(a + len(code)))
        assert a + len(code) <= end
        if b in [29, 44, 52]:
            assert p[pos(b, a) : pos(b, a) + len(code)] == bytes([255]) * len(code)
        put(b, a, code)

    z = ref[pos(25, 0xB935) : pos(25, 0xBDB5)]
    assert z == bytes(i % n for n in range(2, 11) for i in range(128))
    Path("modulo38.bin").write_bytes(z)
    Path("items38.inc").write_text((src / "items.s").read_text("utf8"), "utf8")
    Path("items38.bin").write_bytes(ref[pos(60, 0xDF19) : pos(60, 0xDF8A)])
    original = Path("b24.nes").read_bytes()
    assert (
        hashlib.sha256(original).hexdigest()
        == "bca1373f1f0ccfc03b94022951bdea3b4cfbaf18f4da0afd407c0b395ff6eb2b"
    )
    load("safe", 29, 0x8B3E, 0x8C00)
    put(29, 0x8B31, "4c3e8b")
    put(29, 0x8AD8, "20548b 4ce58a")
    put(29, 0x8AFC, "20568b")
    assert (
        p[pos(29, 0x81F5) : pos(29, 0x827D)]
        == original[pos(29, 0x81F5) : pos(29, 0x827D)]
    )
    # B25で展開した12姿勢を、OAMが不足するときだけ元データから描画。
    start = 0x9BCA
    forms = original[pos(29, 0x8600) : pos(29, 0x8960)]
    dest = start + 13 + 24
    tab = original[pos(29, 0x8960) : pos(29, 0x8978)]
    addr = [a + b * 256 - 0x8600 + dest for a, b in zip(tab[:12], tab[12:])]
    assert dest + len(forms) <= 0xA000
    assert raw[pos(52, start) : pos(52, dest + len(forms))] == bytes([255]) * (
        dest + len(forms) - start
    )
    put(
        52,
        start,
        bytes.fromhex("b9d79b857eb9e39b857f4cffdd")
        + bytes(a & 255 for a in addr)
        + bytes(a >> 8 for a in addr)
        + forms,
    )
    load("order", 44, 0x96B0, 0x9EE4)
    load("carrier", 44, 0x9EE4, 0xA000)
    for a in [0xE08F, 0xE0A3]:
        assert raw[pos(63, a) : pos(63, a) + 3] == bytes.fromhex("4cffe0")
        put(63, a, "4ce49e")
    load("scan", 44, 0x912E, 0x9216)
    load("turret", 1, 0xB330, 0xB3AE)
    put(32, 0x85D0, "a63cea")
    load("fixed", 62, 0xCDEC, 0xCE6E)
    load("death", 62, 0xDD82, 0xDD95)
    load("switch", 62, 0xDF71, 0xDFA0)
    load("shots", 52, 0x9B30, start)
    # $89を使い切った優先描画はその場で戻り、通常描画は44番で次の候補へ。
    put(63, 0xE139, "c689 f00c 4cb396")
    # チャージ光と波動砲の描画を分離する。
    put(1, 0xB5F4, "863c 60")
    put(1, 0xB67B, "4c84df")
    assert [c for *_, c in tables(p)] == [c for *_, c in tables(raw)]
    assert len(p) == len(raw) and p[pos(64, 0) :] == raw[pos(64, 0) :]
    assert all(
        p[pos(b, 0) : pos(b + 1, 0)] == b"\xff" * 8192 for b in (10, 42, 43, 48, 49)
    )
    return p


if __name__ == "__main__":
    ref = Path("ref.nes").read_bytes()
    assert (
        hashlib.sha256(ref).hexdigest()
        == "a5f7ca633d9624f63366f4c151b101dfd0f4c9019bcb1f2c1d7e5ba1fae01c9d"
    )
    for tag, sha in base.items():
        p = Path("b37" + tag + ".nes").read_bytes()
        assert hashlib.sha256(p).hexdigest() == sha
        q = build(p, ref)
        Path("b38" + tag + ".nes").write_bytes(q)
        print(tag, hashlib.sha256(q).hexdigest())
