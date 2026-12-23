// Muse への依頼文を、見本1枚につき1つ作る。画像は付けず、リポジトリの画像を URL で読んでもらう。
// 使い方：node prompts.mjs <ブランチの名前>　→ docs/muse-prompts/vio/<見本の名前>.txt
// 姿勢は見本の画像で伝える。文は短くする（ユーザーの希望）。画像を開けないときは、描かずに止まってもらう（回数をむだにしない）
import { mkdirSync, writeFileSync } from "node:fs";
import { SHEETS } from "./guides.mjs";

const branch = process.argv[2] ?? "claude/bold-heisenberg-zl0dn8", repo = "8kwbv7g2ng-gif/mazemaw";
const raw = `https://raw.githubusercontent.com/${repo}/${branch}/Tools/pose-guides/vio`;
const root = new URL("../../../../docs/muse-prompts/vio/", import.meta.url);
// その見本だけの注意。手と足は、見本より元の絵の形に引っぱられやすいので、言葉でも書く
const STAND = "Legs: standing relaxed, legs close together and almost straight, both feet pointing right. Not bow-legged, no wide stance.";
const NOTE = {
    sheet1a_idle: `${STAND}\nLeft hand (blue), always visible in front of the body: 1 at the glasses, 2 beside the cheek, 3 at the collar, 4 in front of the chest.`,
    sheet1b_idle: `${STAND}\nLeft hand (blue), always visible in front of the body: 1 touching the map rolls, 2 at the top of the hanging map, 3 index finger pointing at the hanging map, 4 back at the glasses.\nSame drawing of the character as the last picture you made.`,
};

mkdirSync(root, { recursive: true });
for (const [name, { cells }] of Object.entries(SHEETS))
    writeFileSync(new URL(`${name}.txt`, root), `Open these 2 images from my GitHub repo. If you can't open them, stop and tell me.
1. Character: ${raw}/0_vio.png
2. Pose guide: ${raw}/${name}.png

Redraw image 2 as one 16:9 picture in the highest resolution you can (4K if possible): replace all ${cells.length} mannequins with the character from image 1. Copy the pose, position and size from image 2, not from image 1 (orange = right arm and leg, blue = left).
${NOTE[name] ?? "Both hands must be visible and in the same place as the mannequin's hands."}
Quality: clean sharp ink lines, smooth edges, fine detail. Image 1 is small and rough: copy its design, not its roughness.
They are frames of one animation, so face, clothes and size must be identical in all ${cells.length}.
Background: flat green #00FF00. No shadows, no text, nothing cropped.

Save it to GitHub ${repo}, branch ${branch}, as Tools/character-src/vio/${name}.png. If you can't, show it here.
`);
