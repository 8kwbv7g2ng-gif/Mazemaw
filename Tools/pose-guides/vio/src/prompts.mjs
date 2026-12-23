// Muse への依頼文を、見本1枚につき1つ作る。画像は付けず、リポジトリの画像を URL で読んでもらう。
// 使い方：node prompts.mjs <ブランチの名前>　→ docs/muse-prompts/vio/<見本の名前>.txt
// 姿勢は見本の画像で伝える。文は短くする（ユーザーの希望）。画像を開けないときは、描かずに止まってもらう（回数をむだにしない）
import { mkdirSync, writeFileSync } from "node:fs";
import { SHEETS } from "./guides.mjs";

const branch = process.argv[2] ?? "claude/bold-heisenberg-zl0dn8", repo = "8kwbv7g2ng-gif/mazemaw";
const raw = `https://raw.githubusercontent.com/${repo}/${branch}/Tools/pose-guides/vio`;
const root = new URL("../../../../docs/muse-prompts/vio/", import.meta.url);
// その見本だけの注意。手と足は、見本より元の絵の形に引っぱられやすいので、言葉でも書く
const STAND = "Legs close together and almost straight, both feet pointing right.";
// 地図が何枚で、どこから来た物かを書く。書かないと、別の地図が増える（2026-12-23 の点検）
const ONE = `There is exactly ONE open map: the old torn sheet that hangs under the 2 rolls in image 1. It is folded like a paper fan and opens sideways; its real size never changes. Same worn paper, thin brown map lines (ignore the mannequin's boxes and red line). Both hands are always visible, with natural fingers.`;
const NOTE = {
    sheet1a_idle: `${STAND}\nLeft hand (blue), always visible in front of the body: 1 at the glasses, 2 beside the cheek, 3 at the collar, 4 in front of the chest.`,
    sheet1b_map: `${STAND}\n${ONE}
1: the left hand grips the front corner of the hanging map, below the rolls. The right hand still holds the rolls.
2: the left hand has pulled the folded map forward, out from behind the rolls. Nothing hangs under the rolls any more.
3: the left hand lifts the folded map in front of the belly. The rolls stay tucked under the right arm while the right hand reaches forward to the map.
In all 3 the head is bowed and the eyes look down at the map, not at the enemy.`,
    sheet1c_map: `${STAND}\n${ONE}
The character holds the map in front of the chest with both hands and reads it. The near edge is at the chest; the far edge leans away toward the enemy, to the right, about 45 degrees. The drawn side faces up to the character's face. We see it from the side and a little below, so we see the BACK of the paper, with faint map lines showing through. The rolls stay tucked under the right arm, and nothing hangs under them.
Each hand holds one near corner of the map: right hand (orange) on our side, left hand (blue) on the far side, showing below the paper on the right.
1: the map is still folded and upright, hands close together. 2: the hands move apart, the map is half open and starts to lean to the right. 3: the map is wide open and leans 45 degrees to the right, the head bows toward it, reading.
In all 3 the eyes look at the map, not at the enemy. The map stays below the chin and never covers the face.`,
};

const OPEN = "Open these 2 images from my GitHub repo. If you can't open them, stop and tell me.";
const LOOK = "Background: flat green #00FF00. No shadows, no text, nothing cropped.";
const put = name => `Save it to GitHub ${repo}, branch ${branch}, as Tools/character-src/vio/${name}.png. If you can't, show it here.\n`;

mkdirSync(root, { recursive: true });
// 1枚目：敵の方を向いた立ち絵。元の絵は正面向きで、そのまま渡すと、体と足が正面向きのまま写されるため（2026-12-23）
writeFileSync(new URL("key.txt", root), `${OPEN}
1. Character design: ${raw}/0_vio.png
2. Body angle and pose: ${raw}/key.png

Make a NEW full-body drawing of this character, one person, portrait 9:16, highest resolution you can (4K if possible). Do not trace image 1: there the character faces the camera. Here the enemy stands to the right, outside the picture, and the character faces the enemy.
Turn the whole body to the right as in image 2 (three-quarter side view): face, chest, hips, knees and both feet point right. The coat buttons are near the right edge of the body, like the gold buttons on the mannequin. Neither foot points left or at the camera.
Legs close together and almost straight. Right arm (orange, near side) holds the map rolls, left hand (blue, far side) touches the glasses.
From image 1 take only the design: face, long dark hair, round glasses, hat with red feather, navy coat with gold stars, boots, maps, ink-and-color style. Clean sharp lines, fine detail, no roughness.
${LOOK}

${put("key")}`);
// 2枚目から：できた立ち絵を、キャラの元の絵として使う
for (const [name, { cells }] of Object.entries(SHEETS).filter(([n]) => n !== "key"))
    writeFileSync(new URL(`${name}.txt`, root), `${OPEN}
1. Character: ${raw.replace("pose-guides", "character-src")}/key.png
2. Pose guide: ${raw}/${name}.png

Redraw image 2 as one 16:9 picture in the highest resolution you can (4K if possible): replace all ${cells.length} mannequins with the character from image 1. Copy the pose, body angle, position and size from image 2 (orange = right arm and leg, blue = left).
Everyone faces the enemy on the right: chest, hips and feet point where the mannequin's gold buttons and toes point, never at the camera.
${NOTE[name] ?? "Both hands must be visible and in the same place as the mannequin's hands."}
They are frames of one animation, so face, clothes and size must be identical in all ${cells.length}. Clean sharp ink lines, smooth edges.
${LOOK}

${put(name)}`);
