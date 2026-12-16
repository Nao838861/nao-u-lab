"""通常の通し操作と溜め撃ち操作で、ゲーム更新後の自弾と尻尾の着弾を記録。"""

import sys
import subprocess
from pathlib import Path

base = Path(__file__).resolve().parent.parent / "b25"
lua = (base / "audit.lua").read_text("utf-8-sig")
lua = lua[: lua.index("local shots=")]
lua = lua.replace(
    "local published",
    """local shot=assert(io.open(dir.."shot.bin","wb"))
local published""",
).replace(
    " published=i",
    """ published=i
 local t=emu.memType.nesMemory
 shot:write(block(t, ref and 0x6af9 or 0x6145, 30)..block(t, ref and 0x799 or 0x6cda, 3))
 if i==5800 then shot:close() end""",
)
Path("audit.lua").write_text(lua, "utf8")
pad = bytearray(Path("max.pad").read_bytes())
for start in range(3830, 4800, 130):
    for j in range(130):
        pad[start + j] = (128 if j < 102 else 0) | (
            8 if start == 3830 and j < 14 else 4 if start == 4350 and j < 27 else 0
        )
Path("wave.pad").write_bytes(pad)
runner = (
    (base / "audit.py")
    .read_text("utf-8-sig")
    .replace(
        '"base": ("final0.pad", 5800), "best": ("max.pad", 5560)',
        '"tracebase": ("final0.pad", 5800), "tracebest": ("max.pad", 5477), "tracewave": ("wave.pad", 5200)',
    )
    .replace("timeout=110", "timeout=300")
    .replace("timeout=130", "timeout=330")
)
Path("trace36.py").write_text(runner, "utf8")
for route in sys.argv[1:] or ("best", "wave", "base"):
    subprocess.run(
        [sys.executable, "trace36.py", "trace" + route, "ref", "b35laser", "b36laser"],
        check=True,
    )
