"""同じパッド入力を再生し、表示画面・描画候補・転送リストを記録。"""

import subprocess
import sys
from pathlib import Path

src = Path(__file__).resolve().parent.parent / "b25"
lua = (src / "audit.lua").read_text("utf-8-sig")
a = lua.index("local shots=")
b = lua.index("emu.addEventCallback", a)
c = lua.index(" if shots[j]", b)
d = lua.index(" n=n+1", c)
lua = (
    """local frames=assert(io.open(dir.."frames.bin","wb"))
local beams=assert(io.open(dir.."beams.bin","wb"))
"""
    + lua[:a]
    + lua[b:c]
    + """
 local png=emu.takeScreenshot()
 frames:write(string.pack("<I4",#png),png)
"""
    + lua[d:]
)
lua = lua.replace(
    " if i==5800 then f:close();g:close();o:close();h:close();emu.stop(0) end",
    """
 if not ref then
  local m=emu.memType.nesMemory
  beams:write(string.char(r(0x1c),r(0x37),r(0x06),r(0x76f9),r(0x7ff8),r(0x6c05),r(0x632d),r(0xc8))..block(m,0x6206,288)..block(m,0x7000,96)..block(m,0x7100,96)..block(m,0x7200,96))
 end""",
)
lua = lua.replace(
    " if n>7500 then",
    " if n==6400 then frames:close();beams:close();f:close();g:close();o:close();h:close();emu.stop(0) end\n if n>7500 then",
)
if sys.argv[1] == "near":
    # 方向と発射だけを変え、ボス登場時に下の壁へ反射させる。
    pad = bytearray(Path("max.pad").read_bytes())
    pad[3920:4100] = bytes(180)
    pad[3969:3979] = bytes([2]) * 10
    pad[3980:3991] = bytes([4]) * 11
    pad[4011] = 128
    Path("near.pad").write_bytes(pad)
    lua = lua.replace("n==6400", "i>=4150").replace(
        "local png=emu.takeScreenshot()",
        'local png=i>=3900 and emu.takeScreenshot() or ""',
    )
Path("audit.lua").write_text(lua, "utf8")
runner = (
    (src / "audit.py")
    .read_text("utf-8-sig")
    .replace("timeout=110", "timeout=350")
    .replace("timeout=130", "timeout=380")
    .replace("Executor(3)", "Executor(4)")
)
runner = runner.replace(
    '"base": ("final0.pad", 5800)',
    '"base": ("final0.pad", 5800),"near":("near.pad",4200)',
)
Path("measure.py").write_text(runner, "utf8")
subprocess.run([sys.executable, "measure.py", *sys.argv[1:]], check=True)
