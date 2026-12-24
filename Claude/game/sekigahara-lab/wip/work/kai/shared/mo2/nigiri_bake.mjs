// 握り方の道筋を解いて js/nigiri.js に書く。動き（motion.js）を変えたら必ず流す： node tools/nigiri_bake.mjs [site/js のフォルダ]
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const dir = path.resolve(process.argv[2] ?? 'site/js'), file = path.join(dir, 'nigiri.js'); if (!fs.existsSync(file)) fs.writeFileSync(file, 'export const NIGIRI = {};\n');
const M = await import(pathToFileURL(path.join(dir, 'motion.js'))), o = {}; M._lab.nigiri(o); M.bake(); fs.writeFileSync(file, '// 握った手が柄のまわりのどこから来るか（前のコマとの差、1/500 rad）。tools/nigiri_bake.mjs が書く。手で書き換えない\nexport const NIGIRI = ' + JSON.stringify(o) + ';\n'); console.log(Object.keys(o).length, '本', (fs.statSync(file).size / 1024).toFixed(0) + 'KB');
