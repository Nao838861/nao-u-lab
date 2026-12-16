if not ref then
 local af=assert(io.open(dir.."attr.csv","w"))
 emu.addEventCallback(function()
  if i<3706 or not af then return end
  if r(6)==2 and r(z)==0 then
   local function a(j) return emu.read(0x23c0+j,emu.memType.nesPpuMemory) end
   af:write(table.concat({i,n,r(0x11),a(29),a(43),a(52),a(35),a(36)},","),"\n")
  elseif r(z)==1 then af:close();af=nil end
 end,emu.eventType.endFrame)
end
