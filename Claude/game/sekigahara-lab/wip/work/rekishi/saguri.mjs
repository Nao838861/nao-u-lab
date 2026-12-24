// 場所さがし: コマ番号ごとに時刻とカメラを変えて静止画を撮る（1コマずつ warm は小さく）
import { heightAt, ll2xz } from './dem.mjs';
const [fx, fz] = ll2xz(136.4642, 35.3634), [ux, uz] = ll2xz(136.4580, 35.3640);
console.log('福島', fx.toFixed(0), fz.toFixed(0), '宇喜多', ux.toFixed(0), uz.toFixed(0), heightAt(fx, fz), heightAt(ux, uz));
const mx = (fx + ux) / 2, mz = (fz + uz) / 2;
const C = [[mx + 60, 90, mz + 330, mx, 0, mz - 40, 45], [mx + 140, 40, mz + 160, mx - 60, 0, mz - 40, 45], [fx - 90, 7, fz + 60, fx - 60, 1, fz - 60, 40], [fx - 60, 3, fz + 20, ux, 2, uz, 45]];
export const at = (f) => { const [x, h, z, lx, lh, lz, fov] = C[f % C.length]; return { t: 8 * 3600 + +(process.env.MIN ?? 0) * 60 + f * .1, rate: 2, p: [x, heightAt(x, z) + h, z], l: [lx, heightAt(lx, lz) + lh, lz], fov }; };
