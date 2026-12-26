// 確認ページ（20人の動き）を組み立てる道具。動画は render.mjs の video で先に作っておく
// 使い方：python3 page/faces.py <ページを出す場所>（小さな絵。最初の1回だけ） → node page/make.mjs <three と esbuild が入った node_modules> <動画の場所> <ページを出す場所>
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const [lib0, vid, out] = process.argv.slice(2).map(p => path.resolve(p)), here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, "../../../.."), req = createRequire(lib0 + "/"), tmp = path.join(out, ".all.cjs"); fs.mkdirSync(path.join(out, "v"), { recursive: true });
req("esbuild").buildSync({ stdin: { contents: 'export {ALL} from "./all.mjs";', resolveDir: path.join(here, "../src") }, bundle: true, format: "cjs", outfile: tmp, nodePaths: [lib0], legalComments: "none" });
const { ALL } = createRequire(import.meta.url)(tmp); fs.unlinkSync(tmp);
const info = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(root, "data/characters.json"), "utf8")).characters.map(c => [c.id, c]));
const size = JSON.parse(fs.readFileSync(path.join(out, ".size.json"), "utf8")), tall = Math.max(...Object.values(size).map(s => s[0]));
const roles = [["attack", "攻めの人たち", "#5a2927"], ["defense", "守りの人たち", "#25405f"], ["support", "補助の人たち", "#46315f"], ["heal", "回復の人たち", "#24493a"], ["luck", "運まかせの人たち", "#5c4419"]].map(([id, name, c]) => ({ id, name, c })), order = roles.map(r => r.id);
const people = [...ALL].sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role)).map(C => ({ id: C.id, name: C.name, role: C.role, cm: C.cm, ih: +(size[C.id][0] / tall).toFixed(3), ix: size[C.id][1], trait: info[C.id].trait, moves: C.moves.map(m => ({ k: m.k, nm: m.k + (m.v ?? ""), name: m.name, say: m.say })) }));
fs.copyFileSync(path.join(root, "src/client/art/bg_floor1.webp"), path.join(out, "img/bg.webp"));
const read = f => JSON.parse(fs.readFileSync(path.join(here, f), "utf8"));
const data = { kinds: { attack: "攻撃", magic: "魔法", guard: "防ぐ", damage: "ダメージ", idle: "待機", special: "特技", revive: "蘇生" }, roles, people, redo: read("redo.json"), go: read("go.json") };
fs.writeFileSync(path.join(out, "index.html"), fs.readFileSync(path.join(here, "page.html"), "utf8").replace("/*DATA*/null", () => JSON.stringify(data).replaceAll("<", "\\u003c")));
let n = 0; for (const p of people) for (const m of p.moves) for (const e of ["mp4", "webp"]) { const f = `${p.id}_${m.nm}.${e}`; if (!fs.existsSync(path.join(vid, f))) { console.log("無い：" + f); continue; } fs.copyFileSync(path.join(vid, f), path.join(out, "v", f)); n++; }
console.log(`${people.length}人 動画${people.reduce((a, p) => a + p.moves.length, 0)}本 作り直し${data.redo.moves.length}本 ファイル${n}`);
