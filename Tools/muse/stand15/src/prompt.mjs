// Muse への依頼文を書き出す：ask/<シート>.txt（3人で1枚）と ask/one/<id>.txt（1人だけの描き直し）、README.md に貼る短い文
// 使い方：node Tools/muse/stand15/src/prompt.mjs [絵と文を置いたブランチ]   （ブランチを変えたら、URL が変わるので書き出し直す）
import fs from "node:fs"; import path from "node:path"; import { createHash } from "node:crypto"; import { fileURLToPath } from "node:url";
import { SHEETS, PEOPLE, GREEN } from "./people.mjs";
const out = path.dirname(path.dirname(fileURLToPath(import.meta.url))), branch = process.argv[2] ?? "claude/wonderful-curie-llec16";
// Muse は同じ URL の古い中身を見ることがあるので、中身から作った印を後ろに付ける
const url = f => `https://raw.githubusercontent.com/8kwbv7g2ng-gif/Mazemaw/${branch}/Tools/muse/stand15/${f}?v=${createHash("sha1").update(fs.readFileSync(`${out}/${f}`)).digest("hex").slice(0, 7)}`;
const spot = ["LEFT", "MIDDLE", "RIGHT"], cap = s => s[0].toUpperCase() + s.slice(1);
const body = (s, ids) => {
  const one = ids.length === 1, bg = s.bg === GREEN ? `flat pure green ${s.bg}` : `flat pure blue ${s.bg}`, n = one ? "ONE" : "THREE";
  return `Open these two image links and look at both images before drawing. If you cannot open them, stop and tell me which one failed; do not guess.
Image 1: ${url("style.jpg")}
Image 2: ${url(s.file + ".png")}

Image 1: the ART STYLE. Five finished heroes of my own game, in one shared style.
Image 2: simple 3D dolls that show only the pose, the direction, the held objects, the colors and the size of ${one ? "each new hero" : "three new heroes"}.

${one
    ? `Draw ONE new hero for the same game: the hero on the ${spot[s.ids.indexOf(ids[0])]} of image 2. Ignore the other two dolls. Make ONE image with ONE full-body figure, large, in the center.`
    : "Draw these three new heroes for the same game. Make ONE 16:9 image with THREE separate full-body figures side by side, in the same order, at the same places and with the same size differences as in image 2. Leave a clear empty gap between the figures; nothing of one figure touches or overlaps another."}

STYLE (most important): put next to image 1, ${one ? "the new hero" : "the new heroes"} must look like finished art in this same style, for the same game, at the same level of detail:
- fine dark ink outlines with changing thickness, thin inner lines for folds, seams, straps, buckles, cracks and strands of hair;
- painted anime-style coloring with soft gradients plus clear, darker cel shadows, light coming from the upper left, small highlights on metal, leather, hair and eyes;
- real, used materials: worn leather, scratched metal, cloth with weight and many folds, wood grain; slightly dark, rich, muted fantasy colors;
- the same natural adult body proportions (about 7 heads tall; children about 5.5 to 6 heads tall), the same finely drawn faces, eyes and hands with five fingers.
Do NOT copy the look of the dolls in image 2: no plain round shapes, no thick outline, no dot eyes, no flat colors, no ball hands, no empty surfaces.

DIRECTION: ${one ? "the hero faces" : "all three face"} RIGHT, toward an enemy who stands off the right edge of the picture. Almost a side view, like image 1: head, chest, hips and feet point to the right, and we see the hero's right side (the near side). The face is in near profile and is not hidden. Nobody looks at the viewer. No front view.

${ids.map(id => { const p = PEOPLE[id]; return `${one ? "THE HERO" : spot[s.ids.indexOf(id)] + " FIGURE"}: ${p.who}.
Look: ${cap(p.look)}
Pose (same as the doll): ${p.pose}`; }).join("\n\n")}

Clothes hide the body properly and fit a game for all ages. Every design is original: do not make anyone look like a character from an existing game, anime or manga.
BACKGROUND: ${bg} everywhere, also between arms, legs and hair. No floor, no shadow on the ground, no glow or light around the bodies. Do not use this ${s.bg === GREEN ? "green" : "blue"} on the heroes.
Do NOT draw: the dolls, the heroes of image 1, text, names, numbers, borders, frames, extra arms, legs, fingers or weapons, more than ${n} figure${one ? "" : "s"}. Nothing is cropped: every body, weapon and cloth end is completely inside the picture with some space around it.
`;
};
const short = f => `Read this request and make the image exactly as written: ${url(f)}\nIf you cannot open this link or the image links inside it, do not make anything. Tell me which link failed.`;
fs.mkdirSync(out + "/ask/one", { recursive: true });
for (const s of SHEETS) { fs.writeFileSync(`${out}/ask/${s.file}.txt`, body(s, s.ids)); for (const id of s.ids) fs.writeFileSync(`${out}/ask/one/${id}.txt`, body(s, [id])); }
const ja = id => PEOPLE[id].ja, fence = f => "```\n" + short(f) + "\n```";
const auto = `<!-- ここから下は src/prompt.mjs が書き出す -->

## 貼る文（5回）

${SHEETS.map((s, i) => `### ${i + 1}. ${s.name}：${s.ids.map(ja).join("・")}\n\n${fence(`ask/${s.file}.txt`)}\n\n![姿勢と色の見本](${s.file}.png)`).join("\n\n")}

## 1人だけ描き直すときに貼る文

${SHEETS.flatMap(s => s.ids).map(id => `**${ja(id)}**\n\n${fence(`ask/one/${id}.txt`)}`).join("\n\n")}
`;
const md = out + "/README.md", old = fs.readFileSync(md, "utf8"); fs.writeFileSync(md, old.split("<!-- ここから下は")[0] + auto);
console.log(SHEETS.map(s => `${s.name}\n${short(`ask/${s.file}.txt`)}`).join("\n\n"));
