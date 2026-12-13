local n,i,pad=0,0,0
local function r(a) return emu.read(a,emu.memType.nesMemory) end
local function w(a) return r(a)+256*r(a+1) end
local f=assert(io.open(dir.."log.csv","w"))
local g=assert(io.open(dir.."ppu.csv","w"))
local z=ref and 0x6a2e or 0x607a
local x=ref and 0x6ae or 0x1f
local c=ref and 0x6b8 or 0x1a
local published,visible=0,0
local o=assert(io.open(dir.."oam.bin","wb"))
local h=assert(io.open(dir.."palette.bin","wb"))
local function block(t,a,count)
 local v={}
 for j=0,count-1 do v[j+1]=string.char(emu.read(a+j,t)) end
 return table.concat(v)
end
emu.addMemoryCallback(function() visible=published end,emu.callbackType.write,0x4014)
emu.addEventCallback(function()
 local t=tonumber(tape:sub(2*i+1,2*i+2),16) or 0
 emu.setInput({a=t&128~=0,b=t&64~=0,select=t&32~=0,start=t&16~=0,up=t&8~=0,down=t&4~=0,left=t&2~=0,right=t&1~=0},0)
end,emu.eventType.inputPolled)
emu.addMemoryCallback(function() i=i+1 end,emu.callbackType.exec,ref and 0xe151 or 0xaa20)
emu.addMemoryCallback(function() pad=r(ref and 12 or 0x21) end,emu.callbackType.exec,ref and 0xe164 or 0xaa33)
emu.addMemoryCallback(function()
 if i==0 then return end
 published=i
 o:write(block(emu.memType.nesMemory,0x200,256))
 f:write(table.concat({i,n,visible,pad,r(x),r(x+1),w(c),r(z+2),r(z+29),r(z+5),r(z+14),r(z+4),r(z+11),r(z),r(z+1),r(z+8),r(z+9),r(z+13),r(0x11),r(0x39),r(0x6cd4),r(0x76ff),r(0xc8),r(0x3c),r(ref and 0x6d3 or 0x6327),r(ref and 0x6d9 or 0x6328),r(ref and 0x6df or 0x632d)},','),string.char(10))
 if i==5800 then f:close();g:close();o:close();h:close();emu.stop(0) end
end,emu.callbackType.exec,ref and 0x958c or 0xaa18)
if not ref then
 emu.addMemoryCallback(function(a,v)
 if v==30 or v==24 then local s=emu.getState();g:write(table.concat({i,n,s["ppu.scanline"],s["ppu.cycle"],r(6),r(0x11)},','),string.char(10)) end
 end,emu.callbackType.write,0x2001)
end
local shots={}
for _,j in ipairs({101,132,297,312,400,800,1100,1422,1593,1620,1636,1650,1700,1812,2124,2250,2600,2810,2813,2880,3047,3100,3200,3400,3490,3500,3640,3705,3706,3707,3708,3709,3710,3800,3900,3950,4000,4004,4050,4100,4200,4300,4360,4376,4377,4378,4380,4400,4450,4482,4500,4530,4580,4600,4640,4700,4720,4800,4900,5000,5114,5200,5280,5400,5476,5477,5500,5700,5786,5794}) do shots[j]=true end
emu.addEventCallback(function()
 local j=visible
 h:write(string.pack("<I2I2I2",j,i,n)..block(emu.memType.nesPaletteRam,0,32))
 if shots[j] then local h=assert(io.open(dir..j..".png","wb"));h:write(emu.takeScreenshot());h:close() end
 n=n+1
 if n>7500 then f:close();g:close();o:close();h:close();emu.stop(1) end
end,emu.eventType.endFrame)
