// 確認ページ（20人の動き）を組み立てる道具。マネキンの動画は render.mjs の video で、ゲームの画面の動画は Tools/puppet/film/ で、先に作っておく
// 使い方：python3 page/faces.py <ページを出す場所>（小さな絵。最初の1回だけ） → node page/make.mjs <three と esbuild が入った node_modules> <マネキンの動画の場所> <ゲームの動画の場所> <ページを出す場所>
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const [lib0, vid, rec, out] = process.argv.slice(2).map(p => path.resolve(p)), here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, "../../../.."), req = createRequire(lib0 + "/"), tmp = path.join(out, ".all.cjs"); for (const d of ["v", "r"]) fs.mkdirSync(path.join(out, d), { recursive: true });
req("esbuild").buildSync({ stdin: { contents: 'export {ALL} from "./all.mjs";', resolveDir: path.join(here, "../src") }, bundle: true, format: "cjs", outfile: tmp, nodePaths: [lib0], legalComments: "none" });
const { ALL } = createRequire(import.meta.url)(tmp); fs.unlinkSync(tmp);
const info = Object.fromEntries(JSON.parse(fs.readFileSync(path.join(root, "data/characters.json"), "utf8")).characters.map(c => [c.id, c]));
const size = JSON.parse(fs.readFileSync(path.join(out, ".size.json"), "utf8")), tall = Math.max(...Object.values(size).map(s => s[0]));
const roles = [["attack", "攻めの人たち", "#5a2927"], ["defense", "守りの人たち", "#25405f"], ["support", "補助の人たち", "#46315f"], ["heal", "回復の人たち", "#24493a"], ["luck", "運まかせの人たち", "#5c4419"]].map(([id, name, c]) => ({ id, name, c })), order = roles.map(r => r.id);
const read = f => JSON.parse(fs.readFileSync(path.join(here, f), "utf8")), fin = read("final.json"), BEAST = { 1: "狼", 2: "鷹", 3: "熊" };
// 決まった案だけ（キリの蘇生は案1。マリンの特技は、3種類の獣のどれか）。f＝ゲームの動画の名前、d＝マネキンの動画の名前
const moveOf = (C, m) => ({ k: m.k, f: m.k + (C.id === "marin" ? m.v ?? "" : ""), d: m.k + (m.v ?? ""), ...(C.id === "marin" && m.v ? { sub: BEAST[m.v] } : {}), name: m.name, say: fin.say[C.id + " " + m.k] ?? m.say, when: m.k === "special" ? fin.when.special[C.id] : fin.when[m.k] });
const people = [...ALL].sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role)).map(C => ({ id: C.id, name: C.name, role: C.role, cm: C.cm, ih: +(size[C.id][0] / tall).toFixed(3), ix: size[C.id][1], trait: info[C.id].trait, moves: C.moves.filter(m => C.id === "marin" || (m.v ?? 1) === 1).map(m => moveOf(C, m)) }));
fs.copyFileSync(path.join(root, "src/client/art/bg_floor1.webp"), path.join(out, "img/bg.webp"));
const data = { kinds: { attack: "攻撃", magic: "魔法", guard: "防ぐ", damage: "ダメージ", idle: "待機", special: "特技", revive: "蘇生" }, roles, people, ask: fin.ask };
fs.writeFileSync(path.join(out, "index.html"), fs.readFileSync(path.join(here, "page.html"), "utf8").replace("/*DATA*/null", () => JSON.stringify(data).replaceAll("<", "\\u003c")));
// 1つのページに入れられるのは512個まで。マネキンの表紙は、1人1枚（待機＝どの動きの始まりとも同じ立ち姿）だけにする
let n = 0; const none = [];
for (const p of people) for (const m of p.moves) for (const [from, to, name] of [[vid, "v", m.d], [rec, "r", m.f]]) for (const e of ["mp4", "webp"]) { const f = `${p.id}_${name}.${e}`; if (to === "v" && e === "webp" && m.k !== "idle") continue; if (!fs.existsSync(path.join(from, f))) { none.push(f); continue; } fs.copyFileSync(path.join(from, f), path.join(out, to, f)); n++; }
console.log(`${people.length}人 動き${people.reduce((a, p) => a + p.moves.length, 0)}本 ファイル${n}${none.length ? "　無い：" + none.join(" ") : ""}`);
