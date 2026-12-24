// 15人の案の絵（sheets/<id>.webp。左上から 構え1〜5、下の段に 攻撃・防御・ダメージ・倒れる）を、cast.js と doll.js から作り直す道具。ゲームには入らない
// 使い方：three@0.170.0 と esbuild が入ったフォルダを渡す → node src/build.mjs <node_modules の場所> [id,id…]
import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const lib = path.resolve(process.argv[2] ?? "node_modules"), only = process.argv[3]?.split(","), here = path.dirname(fileURLToPath(import.meta.url)), out = path.dirname(here);
let pw; for (const d of [lib + "/", import.meta.url, path.dirname(path.dirname(process.execPath)) + "/lib/node_modules/", "/opt/node-tools/"]) try { pw = createRequire(d)("playwright"); break; } catch { /* 次の場所を試す */ }
const { buildSync } = createRequire(lib + "/")("esbuild");
const js = buildSync({ stdin: { contents: 'import {Stage} from "./doll.js";import {CAST} from "./cast.js";window.S=new Stage();window.CAST=CAST;window.ok=1;', resolveDir: here }, bundle: true, write: false, format: "iife", nodePaths: [lib], legalComments: "none" }).outputFiles[0].text;
const CW = 420, CH = 400, SS = 2, b = await pw.chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
fs.mkdirSync(out + "/sheets", { recursive: true });
const p0 = await b.newPage(); await p0.setContent("<body></body>"); p0.on("pageerror", e => console.log("ERR", e.message)); await p0.addScriptTag({ content: js }); await p0.waitForFunction("window.ok");
// ページ：page.html の中の空の配列に、名前・文・色だけを入れる（姿勢の数値は入れない）
const words = await p0.evaluate(() => CAST.map(({ look, stands, moves, ...c }) => ({ ...c, stands: stands.map(({ n, d }) => ({ n, d })), moves: moves.map(({ n, d }) => ({ n, d })) })));
fs.writeFileSync(out + "/index.html", fs.readFileSync(here + "/page.html", "utf8").replace("/*CAST*/[]", () => "[\n" + words.map(c => JSON.stringify(c)).join(",\n") + "\n]"));
const ids = (await p0.evaluate(() => CAST.map(c => c.id))).filter(i => !only || only.includes(i)); await p0.close();
const work = async () => { const p = await b.newPage(); p.on("pageerror", e => console.log("ERR", e.message)); p.on("console", m => m.type() === "error" && console.log(m.text().slice(0, 600))); await p.setContent("<body></body>"); await p.addScriptTag({ content: js }); await p.waitForFunction("window.ok");
  for (let id; id = ids.shift();) { const url = await p.evaluate(([id, w, h, ss]) => { const c = CAST.find(c => c.id === id), o = document.createElement("canvas"), x = o.getContext("2d"); o.width = w * 5; o.height = h * 2; x.imageSmoothingQuality = "high"; [...c.stands, ...c.moves].forEach((m, i) => x.drawImage(S.draw(c.look, m.p, w * ss, h * ss), i % 5 * w, (i / 5 | 0) * h, w, h)); return o.toDataURL("image/webp", .86); }, [id, CW, CH, SS]); fs.writeFileSync(`${out}/sheets/${id}.webp`, Buffer.from(url.split(",")[1], "base64")); console.log(id, Math.round(url.length * .75 / 1024) + "KB"); } await p.close(); };
await Promise.all([work(), work(), work()]); await b.close();
