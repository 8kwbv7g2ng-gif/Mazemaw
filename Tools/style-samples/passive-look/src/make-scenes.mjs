// 見本の背景を作る。イベントの背景の道具（tools/make-event-art.mjs）に、このフォルダの場面を渡すだけ。
// 使い方（リポジトリの一番上で）：node Tools/style-samples/passive-look/src/make-scenes.mjs <出す場所> [場面:選んだ番号,…]   SCALE・SS は make-event-art.mjs と同じ
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
const [out = ".", want = "niche:1,niche:2,niche:3,hands:1,hands:2,hands:3,wall:0"] = process.argv.slice(2), here = new URL("./scenes/", import.meta.url), tool = new URL("../../../../tools/make-event-art.mjs", import.meta.url);
mkdirSync(".tmp/passive", { recursive: true });
const ids = want.split(",").map(w =>
{
    const [name, sel] = w.split(":"), id = name + sel, on = n => String(n === Number(sel) ? 1.15 : 0.07);
    writeFileSync(".tmp/passive/" + id + ".glsl", readFileSync(new URL(name + ".glsl", here), "utf-8").replace(/L([123])(?=,"#)/g, (_, n) => on(Number(n))).replaceAll("SEL", sel));
    return id;
});
const src = readFileSync(tool, "utf-8").replaceAll("import.meta.url", JSON.stringify(tool.href)).replace('read("scenes/" + id + ".glsl")', 'readFileSync(".tmp/passive/" + id + ".glsl", "utf-8")');
writeFileSync(".tmp/passive/run.mjs", src);
process.exit(spawnSync("node", [".tmp/passive/run.mjs"], { stdio: "inherit", env: { ...process.env, OUT: out, ID: ids.join(",") } }).status ?? 1);
