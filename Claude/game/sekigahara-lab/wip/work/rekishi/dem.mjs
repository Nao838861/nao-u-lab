import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const w = {}; new Function('window', fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), 'v/0dfbd24a91/sekigahara/data/dem.js'), 'utf8'))(w);
const M = w.DEM_META, DW = M.width, DH = M.height, SX = M.meters_x, SY = M.meters_y, b = Buffer.from(w.DEM_B64, 'base64'), D = new Float32Array(DW * DH); for (let i = 0; i < D.length; i++) D[i] = b.readUInt16LE(i * 2) / 10;
const CLON = (M.west + M.east) / 2, CLAT = (M.north + M.south) / 2;
export const ll2xz = (lon, lat) => [(lon - CLON) / (M.east - M.west) * SX, (CLAT - lat) / (M.north - M.south) * SY];
export function heightAt(x, z) { const u = Math.min(Math.max((x / SX + .5) * (DW - 1), 0), DW - 1.001), v = Math.min(Math.max((z / SY + .5) * (DH - 1), 0), DH - 1.001), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j; return (D[j * DW + i] * (1 - fu) + D[j * DW + i + 1] * fu) * (1 - fv) + (D[(j + 1) * DW + i] * (1 - fu) + D[(j + 1) * DW + i + 1] * fu) * fv; }
