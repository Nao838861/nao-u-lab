"""容量削減版をMesenで再生し、分離と再装着を同じカメラで収録する。"""
import sys
from voice import ROOT, OUT

GPT=ROOT.parents[1]
V=GPT.parent/'Claude/video/rtype_mmc5'
R=GPT/'game/rtype_mmc3'
sys.path.insert(0,str(R/'experiments/transfer_probe'))
from run import run
d=OUT
a=list(map(int,(V/'rec/inputs_boss3.txt').read_text().split()))
# 元の入力でMAX装備にした後、Bで分離し、もう一度Bで呼び戻す。
inputs=a[:4304]+[0]*34+[2]*4+[0]*24+[2]*4+[0]*42
script="""local frame=0
local inputs={"""+','.join(map(str,inputs))+"""}
emu.addEventCallback(function()
  local m=inputs[frame+1] or 0
  emu.setInput({a=m&1~=0,b=m&2~=0,select=m&4~=0,start=m&8~=0,up=m&16~=0,down=m&32~=0,left=m&64~=0,right=m&128~=0},0)
end,emu.eventType.inputPolled)
emu.addEventCallback(function()
  frame=frame+1
  if frame==4343 or frame==4412 then
    local f=assert(io.open(string.format('%05d.png',frame),'wb'))
    f:write(emu.takeScreenshot())
    f:close()
  end
  if frame>=#inputs then emu.stop(0) end
end,emu.eventType.endFrame)
"""
run(d/'force_test',R/'baseline/R-Type-MMC5-PRG736-13p75Mbit.nes',script)
