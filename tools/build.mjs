// ブラウザ版のビルド。fontsource の文字は、古い形式（.woff）の予備を外して、.woff2 だけを同梱する（大きさが半分で済む）。
import { build } from "esbuild";
import { execSync } from "node:child_process";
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

/** タイトルに出す版の番号。数字は手で上げるまで同じなので、公開のたびに変わる印（コミットの番号）も付ける。友だちと同じ版かを、これで見分ける */
function version()
{
    const v = JSON.parse(readFileSync("package.json", "utf-8")).version;
    try { return v + "（" + execSync("git rev-parse --short=7 HEAD", { stdio: ["ignore", "pipe", "ignore"] }).toString().trim() + "）"; } catch { return v; }      // git が無い所でも、ビルドは通す
}

await build({
    entryPoints: ["src/client/main.ts", "src/client/lobby.ts"],
    bundle: true, format: "esm", outdir: "dist",
    loader: { ".woff2": "file", ".webp": "file", ".mp3": "file" }, assetNames: "assets/[name]-[hash]",
    define: { APP_VERSION: JSON.stringify(version()) },
    plugins: [stripWoff], logLevel: "info",
});
mkdirSync("dist", { recursive: true });
for (const f of ["index.html", "lobby.html"]) copyFileSync("src/client/" + f, "dist/" + f);
// カードの絵は枚数が多いので、JS に名前を1枚ずつ書かず、フォルダごと写す（場所の決め方は src/client/cardart.ts）
mkdirSync("dist/assets/cards", { recursive: true });
for (const f of readdirSync("src/client/art/cards")) if (f.endsWith(".webp")) copyFileSync("src/client/art/cards/" + f, "dist/assets/cards/" + f);
// 戦闘で動く人の、部品の絵と動きの数字も同じ（場所の決め方は src/client/dolls.ts）
mkdirSync("dist/assets/puppet", { recursive: true });
for (const f of readdirSync("src/client/art/puppet")) if (f !== "index.json" && f !== "pets.json") copyFileSync("src/client/art/puppet/" + f, "dist/assets/puppet/" + f);
// 効果音も同じ（場所の決め方は src/client/sfx.ts）
mkdirSync("dist/assets/sfx", { recursive: true });
for (const f of readdirSync("src/client/sfx")) if (f.endsWith(".mp3")) copyFileSync("src/client/sfx/" + f, "dist/assets/sfx/" + f);
// パッシブの紋章も同じ（場所の決め方は src/client/crest.ts）
mkdirSync("dist/assets/crests", { recursive: true });
for (const f of readdirSync("src/client/art/crests")) if (f.endsWith(".webp")) copyFileSync("src/client/art/crests/" + f, "dist/assets/crests/" + f);
