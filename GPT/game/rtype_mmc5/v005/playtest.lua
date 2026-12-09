local frame, clear, replay, minX, maxX = 0, 0, 0, 255, 0
local function read(a) return emu.read(a,emu.memType.nesMemory) end
local function shot(name)
    local f=assert(io.open(name..'.png','wb'))
    f:write(emu.takeScreenshot()); f:close()
end
emu.addEventCallback(function()
    local x,y=read(0x642),read(0x643)
    local target=frame<240 and 130 or 50
    local p={left=x>target+1,right=x<target-1,up=y>124,down=y<122,
             a=frame%5==0,b=frame==4400,start=replay>=20 and replay<42}
    emu.setInput(p,0)
end,emu.eventType.inputPolled)
emu.addEventCallback(function()
    frame=frame+1
    if frame==720 then shot('stage') end
    if frame==4420 then shot('boss') end
    if frame>60 and frame<1000 then
        minX=math.min(minX,read(0x642)); maxX=math.max(maxX,read(0x642))
    end
    if read(0x6915)>0 then clear=clear+1 end
    if clear>185 then replay=replay+1 end
    if replay==70 then shot("restart") end
    if replay==5 then shot('result') end
    if replay==100 or frame==14000 then
        local f=assert(io.open('report.txt','w'))
        f:write(string.format('frames=%d clear=%d replay=%d movement=%d hp=%d camera=%d',
            frame,clear,replay,maxX-minX,read(0x6920),read(0x64c)+256*read(0x64d)));f:close()
        emu.stop(replay==100 and read(0x6915)==0 and maxX-minX>30 and 0 or 1)
    end
end,emu.eventType.endFrame)

