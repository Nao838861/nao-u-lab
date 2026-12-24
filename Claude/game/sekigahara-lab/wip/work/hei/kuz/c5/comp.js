import * as Z from '/uij.js'; import { run } from '/tl.js'; import mk from '/ins5.js'; await import('/compk5/comp.js');
const x = document.getElementById('c').getContext('2d'), U = Z.makeUI(x, 1920, 1080), old = window.frame; window.ready = false;
export const SEG = await (await fetch('/tl_c5.json')).json(); await run({ x, U, SEG, old, INS: mk(x, U) });
