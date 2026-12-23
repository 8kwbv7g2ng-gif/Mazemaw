// Muse への依頼文を、見本1枚につき1つ作る（貼るだけで通じる文。画像を付けなくてよい）。
// 使い方：node prompts.mjs <ブランチの名前>　→ docs/muse-prompts/vio/<見本の名前>.txt
// 1人ずつの説明は、見本の並び（左上から右へ、次に下の段）と同じ順。姿勢（poses.mjs・guides.mjs）を変えたら、ここも直す
import { mkdirSync, writeFileSync } from "node:fs";
import { SHEETS } from "./guides.mjs";

const branch = process.argv[2] ?? "claude/bold-heisenberg-zl0dn8", repo = "8kwbv7g2ng-gif/mazemaw";
const raw = `https://raw.githubusercontent.com/${repo}/${branch}/Tools/pose-guides/vio`;
const root = new URL("../../../../docs/muse-prompts/vio/", import.meta.url);

const POSES = {
 sheet1_idle: ["idle: thinking over a plan. Feet never move", [
  "Standing calmly. Near arm holds both maps under the arm at the waist, tilted up to the right. Far hand raised to the glasses, elbow out to the right.",
  "Same, but the far hand has left the glasses and is at cheek height. Head starts to tilt down.",
  "Far hand at collar height, elbow pointing down. Head a little lower.",
  "Far hand in front of the chest. Eyes on the maps.",
  "Far hand touches the end of the map rolls, index finger starting to point. The loose sheet hangs a little longer.",
  "Far index finger moves down onto the hanging sheet, next to the near hand.",
  "Far index finger traces the red route on the hanging sheet. Head at its lowest, feather swings up.",
  "Far hand is back beside the glasses, head almost up again. Nearly the same as figure 1."]],
 sheet2_attack: ["attack, first half: open the map and point at the enemy", [
  "Far hand pushes the glasses up at hat-brim height. Near arm holds the maps at the waist, tilted up to the right. Weight on the back leg.",
  "Almost the same as figure 1, body sinks a tiny bit.",
  "Almost the same, body starts to move forward to the right. Far hand still at the glasses.",
  "Near hand lifts the maps to chest height and the sheet starts to unroll. Far hand leaves the face, still at cheek height. Front foot lifts a little off the floor.",
  "Near arm swings back to the left and lifts the maps to head height behind the body; the sheet hangs half unrolled with a small roller at its lower end. Far index finger points straight up, elbow bent. Front foot in the air, toes up.",
  "Maps higher and further back, near arm almost straight; sheet three quarters unrolled. Far index finger points up and to the right. Front foot about to land, toes up.",
  "Sheet almost fully unrolled. Far arm opens to the right, forearm 45 degrees up, index finger pointing up-right. Front foot lands, body sinks into a lunge.",
  "KEY POSE. Deep lunge to the right. Far arm fully stretched to the right at shoulder height, index finger pointing at the enemy. Near arm holds the maps high behind, at hat height, sheet fully unrolled down to hip height. Back heel lifted, front foot flat."]],
 sheet3_attack: ["attack, second half: hold the pointing pose, then roll the map up again", [
  "Deep lunge to the right, far arm stretched to the right, index finger pointing. Near arm holds the maps high behind at hat height; the fully unrolled sheet swings to the left. Feather curls down behind the head.",
  "Same lunge and same pointing arm. The sheet hangs straight again, the feather flips up.",
  "Same lunge. Far arm bends a little, finger slightly up. Maps a little lower.",
  "Rising from the lunge. Far forearm 60 degrees up, finger pointing up-right. Maps drop to shoulder height, sheet half rolled up.",
  "Far index finger points straight up, elbow bent in front of the chest. Maps at chest height behind, only a short sheet hangs.",
  "Standing taller. Far hand closed, at chin height. Maps against the chest, very short sheet.",
  "Far hand moves toward the face. Maps slide down toward the waist.",
  "Far hand almost at the glasses. Maps under the near arm at the waist, tilted up to the right. Almost the calm standing pose."]],
 sheet4_guard: ["guard: use the bundle of maps as a shield. Feet stay where they are", [
  "Near forearm brings the two maps up in front of the chest, standing at 45 degrees, upper end to the right. Far hand still near the face, touching the upper end.",
  "Maps almost upright in front of the face. Near hand holds the lower part, far hand goes behind them. Knees bend.",
  "Maps upright, held out to the right like a shield with both hands (far hand hidden behind them). Upper body leans forward, head lowered.",
  "Full guard: same as figure 3, knees bent deeper, shield a little further to the right.",
  "IMPACT. The blow from the right pushes the body back to the left: upper body upright, elbows bent, the shield pressed back toward the face with its upper end leaning left. Toes of the front foot lift. Feather flies up.",
  "Almost the same as figure 5, feather at its highest.",
  "Recovering: the shield is vertical again, front foot flat, upper body comes forward, feather sinks.",
  "Full guard again, same as figure 4."]],
 sheet5_damage: ["taking a hit: jerk back and catch the hat", [
  "Hit from the right: upper body jerks back to the left. The hat pops up from the head, front brim tilted up. Far arm flung up, forearm vertical, open hand. Near arm clutches the maps to the chest. Toes of the front foot lift.",
  "Peak: a small gap between the hat and the head, front brim tilted up. Far arm flung out to the right, hand at brow height. Front foot on its heel.",
  "The hat drops back, level, just above the head. Far hand reaches up for it. Back foot steps back to the left.",
  "Far hand grabs the front brim, hat back on the head. Legs wide apart, knees bent.",
  "Curled forward: head down, far hand pulls the hat low over the eyes. Knees bent deeper, legs widest.",
  "Still holding the brim, rising a little.",
  "Far hand on the brim, body nearly upright, legs closer together.",
  "Far hand slides from the brim to the glasses. Almost the calm standing pose."]],
 sheet6_down: ["defeated, first half: the knees give way", [
  "Hit from the right: upper body jerks back to the left, front brim of the hat tilted up. Far arm flung out to the right, hand at brow height. Near arm clutches the maps. Toes of the front foot lift.",
  "Same, far arm flung out further.",
  "Body sways forward again. Hat level but loose. Far hand drops to shoulder height. Back heel starts to lift.",
  "Knees start to buckle. The loose hat tilts forward. Maps level at the waist. Far hand at chest height.",
  "Knees bent deeply, upper body leans forward, head drops. Hat slides forward. Maps tilt down to the right. Far hand at belly height.",
  "Back knee close to the floor. Hat slides off the front of the head. Maps slip out of the near hand.",
  "Back knee touches the floor. Hat falls in front of the face. Both maps fall in front of the thighs, separate from the hands.",
  "Kneeling on both knees, bare head bowed, arms hanging. The hat is in the air to the right, tilted. One map lands beside the knees, the other further to the right with its loose sheet."]],
 sheet7_down: ["defeated, second half: fall forward and lie still. The hat is off the head in all figures", [
  "Kneeling on both knees, bare head bowed, arms hanging. On the floor: one map beside the knees; to the right, the other map with the hat sitting on it.",
  "Same place, upper body tips forward to the right, hands hang toward the floor.",
  "Upper body bent forward 45 degrees, hands lower.",
  "Falling forward: hips move to the right, upper body lower, near hand reaching to the right toward the floor.",
  "Upper body almost level with the floor, near arm stretched out toward the hat.",
  "Lying flat and still, face down with the cheek on the floor, head on the right side, glasses still on, legs stretched out to the left. Near arm bent, hand close to the hat. Hat and one map on the right, the other map beside the hips."]],
};

mkdirSync(root, { recursive: true });
for (const [name, { cols, cells }] of Object.entries(SHEETS))
{
    const [title, list] = POSES[name], n = cells.length;
    if (list.length !== n) throw new Error(`${name}：見本は${n}人、説明は${list.length}人`);
    writeFileSync(new URL(`${name}.txt`, root), `Draw one picture for my game: a sprite sheet with ${n} figures of the same character, ${cols} across x 2 down. They are ${n} consecutive frames of one smooth animation (${title}).

GET THE TWO REFERENCE PICTURES (open them yourself, I attach nothing)
1. Character: ${raw}/0_vio.png
2. Pose guide, ${n} wooden mannequins: ${raw}/${name}.png
They are also in the public GitHub repository ${repo}, branch ${branch}, folder Tools/pose-guides/vio.
If you can open them: redraw picture 2 with every mannequin replaced by the character of picture 1, copying each pose, position and size exactly. Orange limbs = right arm and leg (near side), blue limbs = left arm and leg (far side); do not copy these colors.
If you cannot open them: tell me so in one line, then draw from the text below.

CHARACTER (identical in all ${n} figures)
A tall, slim, calm strategist. Long straight dark hair past the shoulders, warm light skin, blue eyes, round glasses. Wide-brimmed navy hat with a gold star and a big ragged red feather sweeping back to the left. Long navy coat to the calves with gold piping and gold starburst ornaments, navy vest with brass buttons, brown belt with a pouch, dark brown trousers, tall laced brown boots. Carries two old rolled parchment maps; the lower one has a loose sheet with a torn edge and a red route drawn on it. Style: dark fantasy storybook, inked line art with hatching, thin golden edge light on the outlines.

LAYOUT
One 16:9 picture, 2048x1152 or larger, ${cols} equal columns x 2 equal rows, one figure per cell. Side view, everyone faces right, where the enemy is. Same camera and same scale in every cell: a standing figure with hat is 35% of the picture height. The floor line is at 45% of the picture height for the top row and 95% for the bottom row. "Near" = right arm or leg, closer to the viewer. "Far" = left arm or leg. The back leg is the near one (left in the picture), the front leg is the far one.

POSES (left to right, top row first)
${list.map((t, i) => `${i + 1}. ${t}`).join("\n")}

RULES
- The frames are played one after another, so it must look like one single drawing that moves: same head size, body height, line thickness, light direction and ornaments in every figure. Coat tails, hair and feather change only a little from frame to frame.
- Exactly one hat and two maps per figure, two arms, two legs, both boots visible.
- Background flat pure green #00FF00. No floor, no shadow, no glow, no light effects, no motion blur.
- No text, numbers, borders or grid lines. No mannequin parts. No blood, no wounds. Nothing cropped, figures do not touch each other.

SAVE THE RESULT
If you can write to GitHub: add the finished picture to ${repo}, branch ${branch}, as Tools/character-src/vio/${name}.png with the commit message "ヴィオの絵 ${name} (#40)". Change no other file, open no pull request. Then tell me it is saved.
If you cannot: show me the finished picture here.
`);
    console.log(name, n, "人");
}
