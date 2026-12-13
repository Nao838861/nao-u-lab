-- Mesen 2.1.1 / PRG736 専用。tape と out は verify.py が渡す。
local frame, reads, mismatches = 0, 0, 0
local function r(a) return emu.read(a, emu.memType.nesMemory) end
local function key(i) return tonumber(tape:sub(2*i-1,2*i),16) or 0 end
local log = assert(io.open(out.."/frames.csv","w"))
log:write("frame,reads,mismatch,tick,cam,x,y,pickups,deaths,inv,dying,force,weapon,bit,speed,missile,aa0,aa1,ray,boss,offset,bubbles,hp,clear,item0,item1,item2\n")

emu.addEventCallback(function()
    local t = key(reads+1)
    emu.setInput({a=t&128~=0, up=t&8~=0, down=t&4~=0, left=t&2~=0, right=t&1~=0},0)
end,emu.eventType.inputPolled)

-- パッド読取完了直後。処理落ち中は同じ入力を維持する。
emu.addMemoryCallback(function()
    reads = reads+1
    if r(0x0c)~=key(reads) then mismatches=mismatches+1 end
end,emu.callbackType.exec,0xe164)

emu.addEventCallback(function()
    frame = frame+1
    local bubbles = 0
    for j=0,8 do
        if r(0x7800+j)~=0 then bubbles=bubbles+1 end
    end
    log:write(table.concat({
        frame,reads,mismatches,r(0x6b2),r(0x6b8)+256*r(0x6b9),r(0x6ae),r(0x6af),
        r(0x6a36),r(0x6a37),r(0x6a2f),r(0x6a30),r(0x6a4b),r(0x6a32),
        r(0x6a33),r(0x6a3b),r(0x6a3c),r(0x6d3),r(0x6d9),r(0x6df),r(0x6b5),
        r(0x6b6),bubbles,r(0x6a39),r(0x6a2e),r(0x6b22),r(0x6b26),r(0x6b2a)
    },","),"\n")
    if samples[frame] then
        local file = assert(io.open(out.."/"..frame..".png","wb"))
        file:write(emu.takeScreenshot())
        file:close()
    end
    if frame==6100 then
        log:close()
        emu.stop(0)
    end
end,emu.eventType.endFrame)
