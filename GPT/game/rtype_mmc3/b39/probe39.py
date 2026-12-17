"""B31の通し検査に泡の軌道と経過時間を加える。"""

import subprocess
import sys
from pathlib import Path

src = Path(__file__).resolve().parent.parent
lua = (src / "b25/audit.lua").read_text("utf-8-sig")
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
lua = lua.replace("0x632d)},", "0x632d),r(0x6cd0),r(0x63f4),r(0x6cd1)},")
assert "r(0x63f4)" in lua
Path("audit39.lua").write_text(lua, "utf8")
runner = (
    (src / "b25/audit.py")
    .read_text("utf-8-sig")
    .replace("audit.lua", "audit39.lua")
    .replace("timeout=110", "timeout=350")
    .replace("timeout=130", "timeout=380")
)
Path("measure39.py").write_text(runner, "utf8")
ps = [
    subprocess.Popen([sys.executable, "measure39.py", r, *sys.argv[1:]])
    for r in ["best", "base"]
]
assert [p.wait() for p in ps] == [0, 0]
