import { heightAt } from './dem.mjs';
const X = 110, Z = -560; export const at = (f) => ({ t: 10.5 * 3600, rate: 2, p: [X, heightAt(X, Z) + 900, Z + 1], l: [X, heightAt(X, Z), Z], fov: 45 });
