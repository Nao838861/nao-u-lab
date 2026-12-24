const R = import.meta.url.replace(/hook\.mjs.*/, ''); const M = { three: 'three.mjs', './bodies.js': 'st.mjs', './motion.js': 'motion.mjs' };
export async function resolve(s, c, n) { if (M[s]) return { url: R + M[s], shortCircuit: true, format: 'module' }; return n(s, c); }
export async function load(u, c, n) { return n(u, { ...c, format: 'module' }); }
