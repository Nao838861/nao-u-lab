"""入力だけで冒頭から再生し、実時間の全コマを記録する。"""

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
local sel,visits=0,0
emu.addMemoryCallback(function(a,v) sel=v&7 end,emu.callbackType.write,0x8000)
emu.addMemoryCallback(function(a,v)
 if sel>=6 and (v&63)==10 then visits=visits+1 end
end,emu.callbackType.write,0x8001)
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
    " if i==5800 then f:close();g:close();o:close();h:close();emu.stop(0) end", ""
)
lua = lua.replace(
    " if n>7500 then",
    " if n==6400 then frames:close();f:close();g:close();o:close();h:close();emu.stop(0) end\n if n>7500 then",
)
lua = lua.replace(
    "frames:close();",
    'local v=assert(io.open(dir.."bank10.txt","w"));v:write(visits);v:close();frames:close();',
)
Path("audit.lua").write_text(lua, "utf8")
runner = (
    (src / "audit.py")
    .read_text("utf-8-sig")
    .replace("timeout=110", "timeout=330")
    .replace("timeout=130", "timeout=350")
    .replace("Executor(3)", "Executor(4)")
)
Path("measure.py").write_text(runner, "utf8")
tags = sys.argv[1:] or ["b30", "b30pack", "pick", "pickpack"]
for route in ("best", "base"):
    subprocess.run([sys.executable, "measure.py", route, *tags], check=True)
