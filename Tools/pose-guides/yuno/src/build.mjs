// strips/（ページに並べる姿勢の絵）・overview-*.png（一覧）・guide_*.png（Muse に渡す見本）を、poses.js と mannequin.js から作り直す道具。ゲームには入らない
// 使い方：three@0.170.0 と playwright が入ったフォルダを渡す → node src/build.mjs <node_modules の場所>
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const lib = path.resolve(process.argv[2] ?? "node_modules"), out = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
let pw; for (const d of [lib + "/", import.meta.url, path.dirname(path.dirname(process.execPath)) + "/lib/node_modules/"]) try { pw = createRequire(d)("playwright"); break; } catch { /* 次の場所を試す */ }
const page = `<meta charset=utf8><script type=importmap>{"imports":{"three":"/three/three.module.js"}}</script><body><script type=module>import * as M from "/src/mannequin.js";window.M=M;window.S=new M.Stage();window.G=new M.Stage({fx:false,foe:false,solid:true,floor:null,back:"#ececec"});Object.assign(G,{midX:.36,midY:1.42,high:3.15});window.ok=1</script>`;
const srv = http.createServer((q, s) => {
  if (q.url === "/") { s.setHeader("content-type", "text/html"); return s.end(page); }
  const f = q.url.startsWith("/three/") ? path.join(lib, "three/build", path.basename(q.url)) : path.join(out, "src", path.basename(q.url));
  if (!fs.existsSync(f)) { s.statusCode = 404; return s.end(); }
  s.setHeader("content-type", "text/javascript"); s.end(fs.readFileSync(f));
}).listen(0);
const b = await pw.chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader"] });
const open = async () => { const p = await b.newPage({ viewport: { width: 2240, height: 900 } }); await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction(() => window.ok); return p; };
const save = (f, url) => fs.writeFileSync(`${out}/${f}`, Buffer.from(url.split(",")[1], "base64"));

const overview = async (p, g) => {
  const cols = Math.max(...g.list.map(d => d.shots.length)), w = Math.min(280, 2240 / cols), h = w * 5 / 7;
  await p.setContent(`<body style="margin:0;background:#1e1a24;font:20px IPAGothic,sans-serif;color:#efe6d0;width:${Math.max(cols * w, 1400)}px">` + g.list.map((d, i) => `<div style="background:#2f2838;color:#ffb85c;font-size:26px;padding:7px 12px">${g.name}${i + 1}　${d.name}${i + 1 in g.decided ? `　（決定${g.decided[i + 1] && "："}${g.decided[i + 1]}）` : ""}</div><div style="position:relative;height:${h}px"><img src="${d.img}" style="height:${h}px;display:block">${d.shots.map((s, n) => `<span style="position:absolute;top:6px;left:${n * w + 10}px">${s[1]}</span>`).join("")}</div>`).join(""));
  await p.waitForTimeout(400); await p.locator("body").screenshot({ path: `${out}/overview-${g.id}.png` });
};
const drawGroup = async i => { const p = await open(), g = await p.evaluate(i => [M.GROUPS[i]].map(g => ({ id: g.id, name: g.name, decided: g.decided, list: g.list.map(m => {
  const l = m.keys.filter(k => k.name), c = document.createElement("canvas"), x = c.getContext("2d");
  c.width = 336 * l.length; c.height = 240; x.imageSmoothingQuality = "high";
  l.forEach((k, n) => x.drawImage(S.draw(m, k.at + 1e-6, 672, 480), n * 336, 0, 336, 240));
  return { hit: m.hit, len: m.len, still: m.still, shots: l.map(k => [k.at, k.name]), name: m.name, img: c.toDataURL("image/webp", .82) };
}) }))[0], i); await overview(p, g); await p.close(); return g; };

// Muse に渡す見本（1枚に2×2。左上→右上→左下→右下）。[種類, 案の番号, 秒]。待機は構えの絵を使うので、見本は無い
const SHEETS = {
  strike_A: [["attack", 3, 0], ["attack", 3, .18], ["attack", 3, .235], ["attack", 3, .285]], strike_B: [["attack", 3, .33], ["attack", 3, .42], ["attack", 3, .84], ["attack", 3, 1.08]],
  magic: [["attack", 2, .18], ["attack", 2, .245], ["attack", 2, .30], ["attack", 2, .66]],
  hurt: [["hurt", 3, .25], ["hurt", 3, .42], ["hurt", 3, .68], ["hurt", 3, .94]], guard_down: [["guard", 2, .30], ["down", 3, 1.05], ["down", 3, 1.50], ["down", 3, 1.95]],
};
const drawSheets = async () => { const p = await open(); for (const [name, list] of Object.entries(SHEETS)) save(`guide_${name}.png`, await p.evaluate(list => {
  const c = document.createElement("canvas"), x = c.getContext("2d"), pose = (id, i) => M.GROUPS.find(g => g.id === id).list[i - 1]; c.width = 2000; c.height = 1120;
  list.forEach(([id, i, t], n) => x.drawImage(G.draw(pose(id, i), t + 1e-6, 1000, 560), n % 2 * 1000, (n >> 1) * 560));
  return c.toDataURL("image/png");
}, list)); };

// 種類ごとに別のページで、同時に作る（1つずつより速い）
const [, ...groups] = await Promise.all([drawSheets(), ...[0, 1, 2, 3, 4].map(drawGroup)]);
fs.mkdirSync(out + "/strips", { recursive: true });
for (const g of groups) g.list.forEach((d, i) => save(`strips/${g.id}-${i + 1}.webp`, d.img));
fs.writeFileSync(out + "/strips/shots.js", "// strips/*.webp に並ぶ姿勢の [秒, 名前]。src/poses.js から作る\nconst SHOTS = {\n" + groups.map(g => ` ${g.id}: [\n` + g.list.map(({ name, hit, len, still, shots }) => "  " + JSON.stringify({ name, hit, len, still, shots })).join(",\n") + "\n ]").join(",\n") + "\n};\n");
await b.close(); srv.close();
