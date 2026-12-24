// ブラウザ版のビルド。fontsource の文字は、古い形式（.woff）の予備を外して、.woff2 だけを同梱する（大きさが半分で済む）。
import { build } from "esbuild";
import { readFileSync, copyFileSync, mkdirSync, readdirSync } from "node:fs";

const stripWoff = {
    name: "strip-woff",
    setup(b)
    {
        b.onLoad({ filter: /@fontsource[\\/].*\.css$/ }, args =>
        {
            const css = readFileSync(args.path, "utf-8").replace(/,\s*url\([^)]*\.woff\)\s*format\(['"]woff['"]\)/g, "");
            return { contents: css, loader: "css", resolveDir: args.path.replace(/[\\/][^\\/]*$/, "") };
        });
    },
};

await build({
    entryPoints: ["src/client/main.ts", "src/client/lobby.ts"],
    bundle: true, format: "esm", outdir: "dist",
    loader: { ".woff2": "file", ".webp": "file" }, assetNames: "assets/[name]-[hash]",
    plugins: [stripWoff], logLevel: "info",
});
mkdirSync("dist", { recursive: true });
for (const f of ["index.html", "lobby.html"]) copyFileSync("src/client/" + f, "dist/" + f);
// カードの絵は枚数が多いので、JS に名前を1枚ずつ書かず、フォルダごと写す（場所の決め方は src/client/cardart.ts）
mkdirSync("dist/assets/cards", { recursive: true });
for (const f of readdirSync("src/client/art/cards")) if (f.endsWith(".webp")) copyFileSync("src/client/art/cards/" + f, "dist/assets/cards/" + f);
