// 確認ページ（20人の動き）を組み立てる道具。動画は、先に用意しておく：ゲームの画面を撮る（Tools/puppet/film/film.mjs）→ 音を重ねる（Tools/puppet/film/sound.py。表紙の絵 .webp も、同じ場所へ写しておく）
// 使い方：python3 page/faces.py <ページを出す場所>（小さな絵。キャラの絵が変わったときも） → node page/make.mjs <esbuild と three が入った node_modules> <音つきの動画の場所> <直す前の動画の場所> <ページを出す場所>
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const [lib0, rec, was, out] = process.argv.slice(2).map(p => path.resolve(p)), here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, "../../../.."), req = createRequire(lib0 + "/"), tmp = path.join(out, ".all.cjs"); for (const d of ["r", "b"]) fs.mkdirSync(path.join(out, d), { recursive: true });
req("esbuild").buildSync({ stdin: { contents: 'export {ALL} from "./all.mjs";', resolveDir: path.join(here, "../src") }, bundle: true, format: "cjs", outfile: tmp, nodePaths: [lib0], legalComments: "none" });
const { ALL } = createRequire(import.meta.url)(tmp); fs.unlinkSync(tmp);
const json = f => JSON.parse(fs.readFileSync(f, "utf8")), info = Object.fromEntries(json(path.join(root, "data/characters.json")).characters.map(c => [c.id, c])), fin = json(path.join(here, "final.json")), rings = json(path.join(rec, "rings.json"));
const size = json(path.join(out, ".size.json")), tall = Math.max(...Object.values(size).map(s => s[0]));
const roles = { attack: "#5a2927", defense: "#25405f", support: "#46315f", heal: "#24493a", luck: "#5c4419" }, order = Object.keys(roles);
const KIND = { attack: "攻撃", magic: "魔法", guard: "防ぐ", damage: "ダメージ", idle: "待機", special: "特技", revive: "蘇生", herd: "番の終わり" }, BEAST = { 1: "狼", 2: "鷹", 3: "熊" };
const files = fs.readdirSync(rec).filter(f => f.endsWith(".mp4")).map(f => f.slice(0, -4)), sort = f => Object.keys(KIND).indexOf(f.replace(/\d$/, "")) * 10 + +(f.match(/\d$/)?.[0] ?? 0);
/** 動画1本の説明。f＝動画の名前（攻撃なら attack、待機の案なら idle1〜5、マリンの特技なら special1〜3）。ring＝鳴る音：[鳴り始め, いちばん大きい所, 音の呼び名] */
function moveOf(C, f) {
  const [, k, v] = f.match(/^([a-z]+)(\d?)$/), m = fin.extra[C.id + " " + f] ?? C.moves.find(q => q.k === k && (v ? q.v === +v : (q.v ?? 1) === 1)); if (!m) throw new Error(C.id + " の " + f + " の説明が無い");
  return { f, ...(m.alt ? { alt: true } : {}), kind: m.kind ?? KIND[k], ...(k === "special" && v ? { sub: BEAST[v] } : {}), name: m.name, say: fin.say[C.id + " " + k] ?? m.say, when: m.when ?? (k === "special" ? fin.when.special[C.id] : fin.when[k]), ring: (rings[C.id + "_" + f] ?? []).map(([a, b, n]) => { if (!fin.noise[n]) throw new Error("音の呼び名が無い：" + n); return [a, b, fin.noise[n]]; }) };
}
const people = [...ALL].sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role)).map(C => ({ id: C.id, name: C.name, c: roles[C.role], cm: C.cm, ih: +(size[C.id][0] / tall).toFixed(3), ix: size[C.id][1], trait: info[C.id].trait, moves: files.filter(f => f.startsWith(C.id + "_")).map(f => f.slice(C.id.length + 1)).sort((a, b) => sort(a) - sort(b)).map(f => moveOf(C, f)) }));
fs.copyFileSync(path.join(root, "src/client/art/bg_floor1.webp"), path.join(out, "img/bg.webp"));
// 直す前の動画（見くらべる用）。聞きくらべる質問（alts）には、付けない（「直す前のまま」が、案の中にある）
const old = [...new Set(fin.fix.flatMap(x => (x.moves ?? []).map(f => x.id + "_" + f)))].filter(f => fs.existsSync(path.join(was, f + ".mp4"))), none = []; let n = 0;
const copy = (from, to, f) => { for (const e of to === "b" ? [".mp4"] : [".mp4", ".webp"]) { if (!fs.existsSync(path.join(from, f + e))) { none.push(f + e); continue; } fs.copyFileSync(path.join(from, f + e), path.join(out, to, f + e)); n++; } };
for (const f of files) copy(rec, "r", f); for (const f of old) copy(was, "b", f);
const data = { people, fix: fin.fix, ask: fin.ask, idles: fin.idles, old };
fs.writeFileSync(path.join(out, "index.html"), fs.readFileSync(path.join(here, "page.html"), "utf8").replace("/*DATA*/null", () => JSON.stringify(data).replaceAll("<", "\\u003c")));
console.log(`${people.length}人 動画${files.length}本 直す前${old.length}本 ファイル${n}${none.length ? "　無い：" + none.join(" ") : ""}`);
