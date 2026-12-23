// strips/（姿勢の一覧の絵）と overview.png を、poses.js と mannequin.js から作り直す道具。ゲームには入らない
// 使い方：three@0.170.0 と playwright が入ったフォルダを渡す → node src/build.mjs <node_modules の場所>
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const lib = path.resolve(process.argv[2] ?? "node_modules"), out = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let pw; for (const d of [lib + "/", import.meta.url, path.dirname(path.dirname(process.execPath)) + "/lib/node_modules/"]) try { pw = createRequire(d)("playwright"); break; } catch { /* 次の場所を試す */ }
const page = `<meta charset=utf8><script type=importmap>{"imports":{"three":"/three/three.module.js"}}</script><body><script type=module>import * as M from "/src/mannequin.js";window.M=M;window.S=new M.Stage();window.ok=1</script>`;
const srv = http.createServer((q, s) => {
  if (q.url === "/") { s.setHeader("content-type", "text/html"); return s.end(page); }
  const f = q.url.startsWith("/three/") ? path.join(lib, "three/build", path.basename(q.url)) : path.join(out, "src", path.basename(q.url));
  if (!fs.existsSync(f)) { s.statusCode = 404; return s.end(); }
  s.setHeader("content-type", "text/javascript"); s.end(fs.readFileSync(f));
}).listen(0);
const b = await pw.chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] }), p = await b.newPage({ viewport: { width: 2240, height: 900 } });
await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => window.ok);
const data = await p.evaluate(() => M.MOTIONS.map((m, i) => {
  const l = m.keys.filter(k => k.name), c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = 392 * l.length; c.height = 280; g.imageSmoothingQuality = "high";
  l.forEach((k, n) => g.drawImage(S.draw(i, k.at + 1e-6, 784, 560), n * 392, 0, 392, 280));
  return { hit: m.hit, len: m.len, shots: l.map(k => [k.at, k.name]), name: m.name, img: c.toDataURL("image/webp", .85), check: M.inspect(i) };
}));
fs.mkdirSync(out + "/strips", { recursive: true });
data.forEach((d, i) => { fs.writeFileSync(`${out}/strips/${i + 1}.webp`, Buffer.from(d.img.split(",")[1], "base64")); console.log(JSON.stringify(d.check)); });
fs.writeFileSync(out + "/strips/shots.js", "// strips/*.webp に並ぶ姿勢の [秒, 名前]。src/poses.js から作る\nconst SHOTS = [\n" + data.map(({ hit, len, shots }) => " " + JSON.stringify({ hit, len, shots })).join(",\n") + "\n];\n");
await p.setContent(`<body style="margin:0;background:#1e1a24;font:20px IPAGothic,sans-serif;color:#efe6d0;width:2240px">` + data.map((d, i) => `<div style="background:#2f2838;color:#ffb85c;font-size:26px;padding:7px 12px">${i + 1}　${d.name}<span style="color:#b9b0a0;font-size:20px">　当たるまで ${d.hit.toFixed(2)}秒</span></div><div style="position:relative;height:200px"><img src="${d.img}" style="height:200px;display:block">${d.shots.map((s, n) => `<span style="position:absolute;top:6px;left:${n * 280 + 10}px">${s[1]}</span>`).join("")}</div>`).join(""));
await p.waitForTimeout(400); await p.locator("body").screenshot({ path: out + "/overview.png" });
await b.close(); srv.close();
