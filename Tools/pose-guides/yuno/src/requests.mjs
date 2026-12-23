// requests/*.md（Muse への依頼書。1回に1つ）を、sheets.js から作り直す道具 → node src/requests.mjs（build.mjs からも動く）
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const REPO = "8kwbv7g2ng-gif/mazemaw", BRANCH = "claude/sharp-babbage-f0cyud";      // ブランチが変わったら、ここと docs/muse-inbox.md を直して作り直す
const GUIDE = "Tools/pose-guides/yuno", SAVE = "Tools/character-src/yuno";
const out = path.dirname(path.dirname(fileURLToPath(import.meta.url))), raw = f => `https://raw.githubusercontent.com/${REPO}/${BRANCH}/${f}`;
const { SHEETS, PROMPT } = new Function(fs.readFileSync(out + "/sheets.js", "utf8") + ";return { SHEETS, PROMPT }")(), name = s => s.file.replace("guide_", "");
const BASE = { "0_side": "", "1a_idle": "", "1b_idle": "1a_idle" }, base = n => BASE[n] ?? "1_idle_v1";      // 3枚目に添付する、顔と服の基準の絵（"" は無し）。横向きの立ち絵が決まったら、それに変える

fs.rmSync(out + "/requests", { recursive: true, force: true }); fs.mkdirSync(out + "/requests");
SHEETS.forEach(s => {
  const images = [["ユノの絵（the character）", GUIDE + "/0_yuno.png"], ["姿勢の見本（the pose guide）", `${GUIDE}/${s.file}.png`]];
  if (base(name(s))) images.push(["前にできた絵（a finished sheet of the same character）", `${SAVE}/${base(name(s))}.jpg`]);
  fs.writeFileSync(`${out}/requests/${name(s)}.md`, `# ユノの絵 ${s.title}

<!-- src/requests.mjs が sheets.js から作る。直すときは sheets.js を直す -->

- できた絵は、Claude のチャットに送る。Claude が \`${SAVE}/${name(s)}\` として、リポジトリに入れる

## 添付する絵（images to attach, in this order）

${images.map(([t, f], n) => `${n + 1}. Image ${n + 1}：${t}\n   ${raw(f)}`).join("\n")}

${images.map(([, f], n) => `![Image ${n + 1}](${raw(f)})`).join("\n\n")}

## 依頼文（prompt）

\`\`\`text
${PROMPT(s)}
\`\`\`
`);
});
