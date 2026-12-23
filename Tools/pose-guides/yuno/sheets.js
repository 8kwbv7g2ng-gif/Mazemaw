// Muse に渡す見本と依頼文、できた絵を動かす順番。ページ（index.html）・道具（src/build.mjs）・README が、ここを正とする
// SHEETS：file＝見本の名前、cols＝横の人数（2段）、list＝[種類, 案の番号, 秒]（左上から右へ、次に下の段）、act＝表情と動き
const at = (id, n, ...times) => times.map(t => [id, n, t]);
// 待機：1周3.4秒を12に分ける。from＝.5 は、その間の12枚。2回分を交互に並べると24枚になる
const breeze = from => Array.from({ length: 12 }, (_, i) => ["idle", 1, (i + from) / 12 * 3.4]);
const BREEZE = more => `${more}The character stands still in a soft breeze. This is a seamless loop: after figure 12 comes figure 1 again.
BREATHING MUST BE VERY SHALLOW: the head stays level and at the same height in all 12 figures, and the shoulders rise and fall only by a hair. Never bend forward, never look down or up, never puff out the chest. The face is the same in all 12 figures: eyes open, calm, a little timid, looking to the right, mouth closed.
WHAT MOVES CLEARLY IS THE CLOTH: the robe hem, the wide sleeves, the ends of the scarf, the hair tips and the hanging crystal drop swing together, slowly and softly. Figure 1: hanging straight, starting to move to the right. Figure 4: farthest to the right. Figure 7: hanging straight again, moving to the left. Figure 10: farthest to the left. The other figures are evenly in between. The crystal drop always hangs downward and never tilts more than 25 degrees.
The feet stay in exactly the same place in every cell.`;
// 横向きの立ち絵（1枚に5人、向きちがい）。動きの依頼文（PROMPT）とは別の文を使う
const TURN = `Use the attached images.
Image 1: the character, a gentle young healer (short messy brown hair, blue eyes, white fur scarf, wide white sleeves with blue trim and fur cuffs, blue vest with a brown strap, long white robe with a blue hem, brown leather bag at the back of the waist, a gnarled wooden staff with a hooked top and one hanging purple crystal drop). Image 2: a guide with 5 wooden mannequins, showing how far the character is turned.

Make a character turnaround for a side-view battle game: ONE 16:9 image at the highest resolution available, with sharp clean lines, 1 row of exactly 5 full-body figures of the character from image 1, at the same positions, size and camera as the mannequins in image 2.

MOST IMPORTANT, THE DIRECTION: the enemy stands outside the picture on the right, and the character looks at the enemy, NOT at the viewer. In image 1 the character is turned toward the viewer. Do not copy that direction. Turn the whole character to the right: head, chest, hips, robe and shoes. Nobody looks at the viewer.
Side view means: only ONE eye is visible, the nose and lips form the outline of the face, the chest and the hands point to the right, the back and the bag are on the left side, the shoes point to the right.
Figure 1: exact side view (90 degrees), head and body.
Figure 2: head in exact side view (90 degrees), body turned only a little toward the viewer (75 degrees), so that some of the blue vest can be seen.
Figure 3: body in exact side view (90 degrees), head turned only a little toward the viewer (75 degrees): the far eye is just barely visible, still looking at the enemy.
Figure 4: head and body both turned only a little toward the viewer (75 degrees), still looking at the enemy.
Figure 5: exact side view (90 degrees), one foot forward, the upper body leaning slightly toward the enemy.
FACE: the same in all 5 figures: eyes open, calm, a little timid but brave, mouth closed.
POSE: standing, both hands hold the staff upright in front of the body, on the right side, where the mannequin's hands are. The staff never covers the face. Orange arm = the character's right arm (near side). Blue arm = the left arm (far side). These colors are only labels: do not copy them.
STAFF: exactly ONE staff per figure, as tall as in the guide, the same gnarled wood, the same hook opening to the right, and one purple crystal drop hanging straight down from the hook.
CHARACTER: apart from the direction, identical to image 1 in all 5 figures: same hair, same face and age, same head size, scarf, sleeves, vest, bag, robe, same proportions, same colors, same line art and shading. The scarf is wrapped around the neck, with no loose end flying behind. The robe hangs still and reaches the ground. Only the tips of the shoes show.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow, no light effects.
Do NOT draw: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms or legs, a second staff. Nothing cropped: the whole body and the whole staff inside the picture, figures must not touch each other.`;
const SHEETS = [
  { file: "guide_0_side", title: "0回目　横向きの立ち絵（向きちがいの5人）", cols: 5, rows: 1, zoom: 1.1, list: [1, 2, 3, 4, 5].map(n => ["side", n, 0]), prompt: TURN },
  { file: "guide_1a_idle", no: "1A", title: "1A　待機：浅い息と、ゆれる布（12枚）", cols: 6, zoom: 1.3, list: breeze(0), act: BREEZE("") },
  { file: "guide_1b_idle", no: "1B", title: "1B　待機：間の12枚", cols: 6, zoom: 1.3, list: breeze(.5),
    act: BREEZE("These are the in-between frames of image 3: figure 1 here comes between figures 1 and 2 of image 3, and so on. ") },
  { file: "guide_2_strike", title: "2回目　打撃：つえを振りかぶって、振り出すまで", cols: 4, list: at("attack", 3, .03, .06, .095, .13, .18, .21, .24, .27),
    act: `1 to 4: lifting the staff up and back, eyes open, getting scared. 5: staff highest behind the head, scared but determined, eyes wet with tears. 6 to 8: starting to swing the staff forward, both eyes squeezed tightly shut, teeth clenched.` },
  { file: "guide_3_strike", title: "3回目　打撃：叩く所", cols: 3, list: at("attack", 3, .30, .33, .39, .51, .615, .68),
    act: `In all 6 figures both eyes are squeezed tightly shut and the face is turned down. 1: swinging the staff down, teeth clenched. 2: the hit. 3: the staff bounces up a little. 4 and 5: holding still, afraid to look. 6: starting to lift the staff.` },
  { file: "guide_4_strike", title: "4回目　打撃：そっと見て、構えに戻る", cols: 4, list: at("attack", 3, .715, .745, .78, .85, .93, .99, 1.07, 1.19),
    act: `1 and 2: lifting the head, both eyes still shut. 3 to 5: timidly looking to the right with only one eye open, worried. 6 to 8: both eyes open, relieved, returning to a calm stance.` },
  { file: "guide_5_magic", title: "5回目　魔法：つえを持ち上げて、地面を突く", cols: 4, list: at("attack", 2, .03, .08, .18, .22, .25, .28, .435, .585),
    act: `1 and 2: lifting the staff, serious. 3: staff at its highest, looking up. 4 and 5: bringing the staff down fast. 6: the bottom tip of the staff hits the ground, firm eyes looking right. 7: eyes gently closing. 8: praying, eyes closed.` },
  { file: "guide_6_magic_guard", title: "6回目　上の段は魔法の終わり、下の段はガード", cols: 4, list: [...at("attack", 2, .725, .815, .925, 1.045), ...at("guard", 2, .04, .09, .18, .51)],
    act: `Top row is the end of a prayer. 1: eyes closed, head bowed. 2: rising, eyes half open. 3 and 4: standing up, eyes open, calm. Bottom row is a block. 5 and 6: pushing the staff out in front. 7: holding it firmly, brave, serious eyes looking right. 8: pushed back a little by a blow, teeth clenched. Do not draw any shield or light.` },
  { file: "guide_7_hurt", title: "7回目　被ダメージ", cols: 4, list: at("hurt", 3, .25, .325, .38, .515, .68, .785, .875, 1.015),
    act: `1: just hit, thrown backward, eyes squeezed shut in pain, mouth open. 2 and 3: stumbling, planting the staff on the ground to stop the fall, one eye shut. 4 and 5: clinging to the staff with both hands, head down, eyes shut, tears. 6 to 8: standing up again, eyes wet but looking at the enemy on the right.` },
  { file: "guide_8_down", title: "8回目　死亡", cols: 4, list: at("down", 3, .85, .96, 1.05, 1.22, 1.355, 1.515, 1.73, 1.95),
    act: `1 and 2: legs giving way, clinging to the staff, exhausted. 3: both knees on the ground, eyes half closed. 4 to 6: slowly sitting down on the heels, still holding the staff, eyes closing. 7: head hanging down, eyes closed. 8: no strength left, the crystal drop dark and dull. From 3 on, the robe spreads on the ground around the knees.` },
];

// できた絵を見せる順番。[見せ始める秒, 種類, 案の番号, 絵の秒]。構え・被ダメージの絵は使い回し、ガードは逆の順で構えに戻る
const own = (id, n) => SHEETS.flatMap(s => s.list).filter(f => f[0] === id && f[1] === n).map(f => [f[2], ...f]);
const stance = t => [t, "idle", 1, 0], reel = [stance(0), [.19, "hurt", 3, .25], [.33, "hurt", 3, .325], [.40, "hurt", 3, .38], [.54, "hurt", 3, .515], [.72, "hurt", 3, .68]];
const G = (t, pic) => [t, "guard", 2, pic];
const PLAY = {
  "idle-1": own("idle", 1).sort((a, b) => a[0] - b[0]),      // 2回分（12枚＋間の12枚）を、秒の順に並べる
  "attack-3": [stance(0), ...own("attack", 3), stance(1.29)],
  "attack-2": [stance(0), ...own("attack", 2), stance(1.14)],
  "hurt-3": [...reel, ...own("hurt", 3).slice(5), stance(1.14)],
  "guard-2": [stance(0), ...own("guard", 2).slice(0, 3), G(.46, .51), G(.62, .18), G(.95, .09), G(1.04, .04), stance(1.12)],
  "down-3": [...reel, ...own("down", 3)],
};
// 増やす前の案（1枚に4人、5回分）。ページで見比べるためだけに残す
const BEFORE = {
  "idle-1": Array.from({ length: 8 }, (_, i) => [i * .425, "idle", 1, i * .425]),
  "attack-3": [stance(0), ...[.18, .235, .285, .33, .42, .84, 1.08].map(t => [t, "attack", 3, t])],
  "attack-2": [stance(0), ...[.18, .245, .30, .66].map(t => [t, "attack", 2, t]), [.92, "attack", 3, 1.08], stance(1.14)],
  "hurt-3": [stance(0), [.19, "hurt", 3, .25], ...[.42, .68, .94].map(t => [t, "hurt", 3, t]), stance(1.14)],
  "guard-2": [stance(0), G(.10, .18), stance(1.0)],
  "down-3": [stance(0), [.19, "hurt", 3, .25], [.46, "hurt", 3, .42], [.70, "hurt", 3, .68], ...[1.05, 1.50, 1.95].map(t => [t, "down", 3, t])],
};

const PROMPT = ({ cols, act, prompt }) => prompt ?? `Use the attached images.
Image 1: the character, a gentle young healer (short messy brown hair, blue eyes, white fur scarf, wide white sleeves with blue trim and fur cuffs, blue vest with a brown strap, long white robe with a blue hem, brown leather bag at the back of the waist, a gnarled wooden staff with a hooked top and one hanging purple crystal drop). Image 2: a pose guide with ${cols * 2} wooden mannequins holding the staff. Image 3 (only if attached): a finished sheet of the same character. Match its face, clothes, colors, line thickness and figure size exactly, but do not copy its poses.

Redraw image 2, replacing each mannequin with the character from image 1. Make ONE 16:9 image at the highest resolution available, with sharp clean lines and the same layout: ${cols} columns and 2 rows, exactly ${cols * 2} full-body figures, same positions, same size, same camera.

ANIMATION: the figures are consecutive frames of one smooth animation, numbered from left to right, top row first. Neighbouring figures differ only a little. Draw every small difference in pose, and keep everything else exactly the same from frame to frame.
POSE: copy each mannequin's pose exactly: body lean, twist, head direction, every elbow and hand, and the exact angle and height of the staff. Orange arm = the character's right arm (near side). Blue arm = the character's left arm (far side). These colors are only labels: do not copy them. All figures face right.
FACE AND ACTION: ${act}
STAFF: exactly ONE staff per figure, the same length as in the guide (as tall as the character), the same gnarled wood, the same hook, and one purple crystal drop hanging from the hook, at exactly the angle shown in the guide. Both hands grip the staff where the mannequin's hands are.
ROBE: the long robe reaches the ground and hides the legs, with the same outline as the white skirt in the guide. Only the tips of the shoes may show.
CHARACTER: identical in all ${cols * 2} figures and identical to image 1: same face, same head size, hair, scarf, sleeves, vest, bag, same proportions, same colors, same line art and shading. Hair, scarf, sleeves and robe swing only a little from one frame to the next.
BACKGROUND: flat pure green #00FF00 everywhere. No floor, no shadow, no glow, no light effects, no motion blur.
Do NOT draw: the mannequin, orange or blue limbs, text, numbers, borders, grid lines, extra arms or legs, a second staff. Nothing cropped: the whole body and the whole staff inside the picture, figures must not touch each other.`;
