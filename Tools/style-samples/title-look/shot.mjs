// 見本を画像にする。使い方：node Tools/style-samples/title-look/shot.mjs <出す所>（playwright が入っている環境で）
import { build } from "esbuild";
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_PATH || "playwright");

const here = path.dirname(fileURLToPath(import.meta.url)), tmp = path.resolve(here, "../../../.tmp/title-look"), out = path.resolve(process.argv[2] || tmp);
mkdirSync(tmp, { recursive: true }); mkdirSync(out, { recursive: true });
await build({ entryPoints: [path.join(here, "mock.ts")], bundle: true, format: "iife", outdir: tmp, loader: { ".woff2": "file", ".woff": "empty", ".webp": "file" } });
writeFileSync(path.join(tmp, "index.html"), '<!DOCTYPE html><html lang="ja"><meta charset="utf-8"><link rel="stylesheet" href="mock.css"><body><script src="mock.js"></script></body></html>');
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: 800, height: 2350 }, deviceScaleFactor: 2 });
page.on("pageerror", e => { console.error(e.message); process.exitCode = 1; });
await page.goto(pathToFileURL(path.join(tmp, "index.html")).href);
await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(800);
for (let i = 1; i <= 5; i++) await page.locator("#s" + i).screenshot({ path: path.join(out, "title-" + i + ".png") });
await browser.close();
