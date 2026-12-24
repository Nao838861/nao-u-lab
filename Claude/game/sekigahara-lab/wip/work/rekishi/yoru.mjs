import { heightAt } from './dem.mjs';
const C = []; for (const z of [-606, -614, -622, -630]) for (const x of [-105, -140, -175]) C.push([x, z]);
export const at = (f) => { const [x, z] = C[f % C.length], lx = x - 40, lz = z - 26; return { t: 10.5 * 3600, rate: 0, p: [x, heightAt(x, z) + 2.5, z], l: [lx, heightAt(lx, lz) + 2, lz], fov: 38 }; };
