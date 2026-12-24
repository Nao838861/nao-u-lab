// 真上から。時刻は環境変数 HR。400m 四方
import { heightAt } from './dem.mjs';
export const at = (f) => ({ t: (+(process.env.HR ?? 9)) * 3600, rate: 2, p: [-2719, heightAt(-2719, -358) + 520, -357], l: [-2719, heightAt(-2719, -358), -358], fov: 45 });
