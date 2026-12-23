// requests/*.md（Muse への依頼書。1回に1つ）を、sheets.js から作り直す道具 → node src/requests.mjs（build.mjs からも動く）
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const REPO = "8kwbv7g2ng-gif/mazemaw", BRANCH = "claude/sharp-babbage-f0cyud";      // ブランチが変わったら、ここと docs/muse-inbox.md を直して作り直す
const GUIDE = "Tools/pose-guides/yuno", SAVE = "Tools/character-src/yuno";
const out = path.dirname(path.dirname(fileURLToPath(import.meta.url))), raw = f => `https://raw.githubusercontent.com/${REPO}/${BRANCH}/${f}`;
const { SHEETS, PROMPT } = new Function(fs.readFileSync(out + "/sheets.js", "utf8") + ";return { SHEETS, PROMPT }")(), name = s => s.file.replace("guide_", "");

fs.rmSync(out + "/requests", { recursive: true, force: true }); fs.mkdirSync(out + "/requests");
SHEETS.forEach((s, i) => {
  const images = [["ユノの絵（the character）", GUIDE + "/0_yuno.png"], ["姿勢の見本（the pose guide）", `${GUIDE}/${s.file}.png`]];
  if (i) images.push(["1回目にできた絵（a finished sheet of the same character）", `${SAVE}/${name(SHEETS[0])}.png`]);
  fs.writeFileSync(`${out}/requests/${name(s)}.md`, `# ユノの絵 ${s.title}

<!-- src/requests.mjs が sheets.js から作る。直すときは sheets.js を直す -->

- できた絵の名前と置き場所（save the result as）：\`${SAVE}/${name(s)}.png\`
- ブランチ（branch）：\`${BRANCH}\`
- 人が入れるとき：[ここを開いて、絵を選ぶ](https://github.com/${REPO}/upload/${BRANCH}/${SAVE})（名前はそのままでよい）

## 添付する絵（images to attach, in this order）

${images.map(([t, f], n) => `${n + 1}. Image ${n + 1}：${t}\n   ${raw(f)}`).join("\n")}

${images.map(([, f], n) => `![Image ${n + 1}](${raw(f)})`).join("\n\n")}

## 依頼文（prompt）

\`\`\`text
${PROMPT(s)}
\`\`\`
`);
});
