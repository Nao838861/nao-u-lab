"""通し検査で泡の軌道・コアの姿勢・被弾・ネームテーブルを記録する。"""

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
lua = lua.replace(
    "0x632d)},", "0x632d),r(0x6cd0),r(0x63f4),r(0x6cd1),r(0x63f0),r(0x3a),r(0x6cd9)},"
)
assert "r(0x63f4)" in lua
lua = (
    lua.replace(
        "local n,i,pad", 'local nt=assert(io.open(dir.."core.bin","wb"))\nlocal n,i,pad'
    )
    .replace(
        " local j=visible",
        """ local j=visible
 if j>=4376 and j<5800 then
   local addr=0x21d7
   nt:write(string.pack("<I2",j))
   for k=0,3 do nt:write(block(emu.memType.nesPpuMemory,addr+32*k,4)) end
 end""",
    )
    .replace("frames:close()", "nt:close();frames:close()")
)
Path("audit40.lua").write_text(lua, "utf8")
runner = (
    (src / "b25/audit.py")
    .read_text("utf-8-sig")
    .replace("audit.lua", "audit40.lua")
    .replace("timeout=110", "timeout=350")
    .replace("timeout=130", "timeout=380")
)
Path("measure40.py").write_text(runner, "utf8")
ps = [
    subprocess.Popen([sys.executable, "measure40.py", r, *sys.argv[2:]])
    for r in sys.argv[1].split("+")
]
assert [p.wait() for p in ps] == [0] * len(ps)
