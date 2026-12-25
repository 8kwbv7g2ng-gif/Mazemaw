// 見本の絵の部品を作る：art.js（筆とマーク）と rooms.webp（案2の地図）。使い方：node Tools/style-samples/settings-look/make-art.mjs
import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");
const dir = dirname(fileURLToPath(import.meta.url));

await build({ entryPoints: [dir + "/art.ts"], bundle: true, format: "iife", outfile: dir + "/art.js", charset: "utf8", banner: { js: "// art.ts から make-art.mjs が作る。直接書き直さない" }, logLevel: "error" });
const browser = await chromium.launch(), page = await browser.newPage();
await page.setContent('<div id="mapart"></div>');
await page.addScriptTag({ content: readFileSync(dir + "/art.js", "utf8") });
const url = await page.evaluate(() =>
{
    PEN.drawRooms();
    const from = document.querySelector("#mapart canvas"), k = from.width / 800, to = document.createElement("canvas");
    to.width = 984; to.height = 672;
    to.getContext("2d").drawImage(from, 154 * k, 66 * k, 492 * k, 336 * k, 0, 0, 984, 672);
    return to.toDataURL("image/webp", 0.86);
});
writeFileSync(dir + "/rooms.webp", Buffer.from(url.split(",")[1], "base64"));
await browser.close();
