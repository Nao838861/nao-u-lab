-- 電源投入から入力を与えて録画する。毎フレームPNG、音源レジスタ、描画まわりの書き込み（PPU/ExRAM/CHRバンク/IRQ）を記録。
-- Luaはパッド入力と読み取りだけ。ゲーム状態は書き換えない。@...@ は tools/record.py が置換
local out = @OUTDIR@
local MAXF, PNG = @MAXF@, @PNG@
local inputs = {}
for l in io.lines(@INPUTS@) do inputs[#inputs + 1] = tonumber(l) end
local A, B, SEL, STA, UP, DN, LF, RT = 1, 2, 4, 8, 16, 32, 64, 128
local frame = 0
local alog = assert(io.open(out .. '/apu.txt', 'w'))
local vlog = assert(io.open(out .. '/vid.txt', 'w'))
local flog = assert(io.open(out .. '/frames.jsonl', 'w'))
local function st()
  local s = emu.getState()
  return s['cpu.cycleCount'] or 0, s['ppu.scanline'] or -9
end
emu.addMemoryCallback(function(addr, value) local c = st(); alog:write(string.format('%d %04X %02X\n', c, addr, value)) end, emu.callbackType.write, 0x4000, 0x4017)
emu.addMemoryCallback(function(addr, value) local c = st(); alog:write(string.format('%d %04X %02X\n', c, addr, value)) end, emu.callbackType.write, 0x5000, 0x5015)
local function vw(addr, value) local c, sl = st(); vlog:write(string.format('%d %d %d %04X %02X\n', frame, c, sl, addr, value)) end
emu.addMemoryCallback(vw, emu.callbackType.write, 0x2000, 0x2007)
emu.addMemoryCallback(vw, emu.callbackType.write, 0x4014, 0x4014)
emu.addMemoryCallback(vw, emu.callbackType.write, 0x5100, 0x5130)
emu.addMemoryCallback(vw, emu.callbackType.write, 0x5200, 0x5206)
emu.addMemoryCallback(vw, emu.callbackType.write, 0x5C00, 0x5FFF)
emu.addEventCallback(function()
  local m = inputs[frame + 1] or 0
  emu.setInput({a = m & A ~= 0, b = m & B ~= 0, select = m & SEL ~= 0, start = m & STA ~= 0,
                up = m & UP ~= 0, down = m & DN ~= 0, left = m & LF ~= 0, right = m & RT ~= 0}, 0)
end, emu.eventType.inputPolled)
emu.addEventCallback(function() local c, sl = st(); vlog:write(string.format('%d %d %d NMI 00\n', frame, c, sl)) end, emu.eventType.nmi)
emu.addEventCallback(function() local c, sl = st(); vlog:write(string.format('%d %d %d IRQ 00\n', frame, c, sl)) end, emu.eventType.irq)
emu.addEventCallback(function()
  frame = frame + 1
  local c = st()
  flog:write(string.format('{"f":%d,"c":%d}\n', frame, c))
  if PNG and frame >= @PNGFROM@ then
    local p = assert(io.open(string.format('%s/png/%05d.png', out, frame), 'wb')); p:write(emu.takeScreenshot()); p:close()
  end
  if frame >= MAXF then alog:close(); vlog:close(); flog:close(); emu.stop(0) end
end, emu.eventType.endFrame)
