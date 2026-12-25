// 塗りかえた絵（make.py が作る）を読み、商人5人を描いて PNG にする。使い方：node draw.mjs <作業フォルダ>（make.py から呼ばれる）
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");

const dir = process.argv[2], browser = await chromium.launch(), page = await browser.newPage();
await page.setContent("<body></body>");
for (const file of ["ink.js", "people.js"]) await page.addScriptTag({ path: fileURLToPath(new URL(file, import.meta.url)) });
for (const name of ["c_bokka", "c_homura", "c_karan", "c_ito", "c_agito", "h_red", "h_silver", "h_dark", "a_ito"])
    await page.evaluate(async ([name, url]) => { const image = new Image(); image.src = url; await image.decode(); IM[name] = image; }, [name, "data:image/png;base64," + readFileSync(`${dir}/${name}.png`, "base64")]);
for (const id of ["bokka", "homura", "karan", "ito", "agito"])
{
    const url = await page.evaluate(id => { seed = 7; const g = mk(); PEOPLE[id](g); return g.canvas.toDataURL("image/png"); }, id);
    writeFileSync(`${dir}/m_${id}.png`, Buffer.from(url.split(",")[1], "base64"));
}
await browser.close();
