"""Headless native A/V capture, using Mesen's existing AVI recorder."""

import ctypes as c
from ctypes import (
    c_char_p as P,
    c_void_p as O,
    c_bool as B,
    c_uint32 as U,
    c_int32 as I,
)
from pathlib import Path
import os, sys, time, hashlib, json

tag = sys.argv[1]
d = Path("build") / ("native-" + tag)
d = d.resolve()
d.mkdir(exist_ok=True, parents=True)
mesen = Path(os.getenv("MESEN_HOME", "D:/HomeBrew/Mesen"))
core = mesen / "MesenCore.dll"
assert (
    hashlib.sha256(core.read_bytes()).hexdigest()
    == "65f69a7bdb25c35fdca77c9c73e71ef3e8ec233380204d94cfc0179933048c74"
), "MesenCore.dll のABIが異なります"
dll = c.WinDLL(str(core))


def api(n, args=(), r=None):
    f = getattr(dll, n)
    f.argtypes = list(args)
    f.restype = r
    return f


def s(p):
    return str(p).encode("utf-8")


class AviOptions(c.Structure):
    _fields_ = [("codec", I), ("compression", U), ("sysHud", B), ("inputHud", B)]


api("InitDll")()
print("Mesen", hex(api("GetMesenVersion", (), U)()), flush=True)
# Windows x64 aggregate ABI: returned config is written to hidden sret;
# passing it by value passes a pointer to a caller-supplied aligned copy.
nes = c.create_string_buffer(65536)
api("GetNesConfig", (O,), O)(c.addressof(nes))
# Port1.Keys is 4 x 123 uint16_t followed by uint32_t turbo speed.
assert U.from_buffer(nes, 988).value in (0, 6)
U.from_buffer(nes, 988).value = 6
# Keep playback defaults consistent with Mesen 2.1.1's GUI config.
assert U.from_buffer(nes, 12016).value == 241
assert U.from_buffer(nes, 14116).value == 100
U.from_buffer(nes, 11996).value = 1  # AllZeros

inks = json.loads((mesen / "settings.json").read_text("utf-8-sig"))["Nes"][
    "UserPalette"
]
assert len(inks) == 64
(U * 64).from_buffer(nes, 12024)[:] = inks
(U * 11).from_buffer(nes, 14072)[:] = [100] * 11
api("SetNesConfig", (O,))(c.addressof(nes))
api("InitializeEmu", (P, O, O, B, B, B, B))(s(d), None, None, True, True, True, True)
api("Pause")()
flag = api("SetEmulationFlag", (U, B))
flag(0x10, True)
rom = Path(tag + ".nes").resolve()
print(hashlib.sha256(rom.read_bytes()).hexdigest())
assert api("LoadRom", (P, P), B)(s(rom), b"")
lua = (
    Path("player.lua")
    .read_text("utf-8-sig")
    .replace("REF_BOOL", str(tag == "ref").lower())
    .replace("PAD_DATA", Path("max.pad").read_bytes().hex())
)
(d / "record.lua").write_text(lua, "utf8")
sid = api("LoadScript", (P, P, P, I), I)(b"record.lua", s(d), s(lua), -1)
print("script", sid, flush=True)
assert sid >= 0
speed = (U * 4)(100, 300, 100, 0)
api("SetEmulationConfig", (O,))(c.addressof(speed))
flag(4, False)
avi = Path(tag + ".avi").resolve()
api("AviRecord", (P, AviOptions))(s(avi), AviOptions(1, 1, False, False))
api("Resume")()
running = api("IsRunning", (), B)
start = time.monotonic()
t = start + 170
i = 0
log = c.create_string_buffer(100000)
get = api("GetScriptLog", (I, O, I), None)
while running() and time.monotonic() < t:
    time.sleep(0.05)
    i += 1
    if i % 10 == 0:
        get(sid, c.addressof(log), c.sizeof(log))
        v = log.value
        if v and v.splitlines()[-1] != getattr(log, "last", None):
            log.last = v.splitlines()[-1]
            print(v.splitlines()[-1].decode(errors="replace"), flush=True)

print("stopped", not running(), flush=True)
if running():
    api("Pause")()
api("AviStop")()
print("output", avi.stat().st_size, time.monotonic() - start, flush=True)
assert not running() and avi.is_file()
